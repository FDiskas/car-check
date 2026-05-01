import { Elysia, t } from 'elysia'
import puppeteer from 'puppeteer-extra'
import StealthPlugin from 'puppeteer-extra-plugin-stealth'
import { staticPlugin } from '@elysiajs/static'
import { openapi, fromTypes } from '@elysiajs/openapi'
import { CONFIG } from './config'

const DEBUG = false // Toggle this for verbose logs

puppeteer.use(StealthPlugin())

const MAX_BROWSER_CONCURRENCY = Number(
	Bun.env.MAX_BROWSER_CONCURRENCY ?? 2
)

class Semaphore {
	private active = 0
	private readonly queue: Array<() => void> = []

	constructor(private readonly max: number) {}

	async run<T>(task: () => Promise<T>): Promise<T> {
		if (this.active >= this.max) {
			await new Promise<void>((resolve) => this.queue.push(resolve))
		}

		this.active += 1
		try {
			return await task()
		} finally {
			this.active -= 1
			this.queue.shift()?.()
		}
	}
}

const browserSemaphore = new Semaphore(
	Math.max(1, MAX_BROWSER_CONCURRENCY)
)


const PAGE_URL =
	'https://www.eregitra.lt/services/vehicle-registration/data-search'
const API_URL =
	'https://www.eregitra.lt/clients-self-service-backend/public/vehicle/registration-data'

const CAB_CONFIG = {
	BASE_URL: 'https://www.cab.lt/draustumo-patikra/',
	AJAX_URL: 'https://www.cab.lt/wp-admin/admin-ajax.php',
	DEFAULT_COUNTRY: 'LT'
}

/**
 * HELPER FUNCTIONS
 */
const formatAccidentTime = (date: Date = new Date()): string =>
	date.toISOString().replace(/[-:T]/g, '').slice(0, 12)

const extractNonce = (html: string): string => {
	const match = html.match(/var\s+dropParam\s*=\s*({.*?});/s)
	if (!match) throw new Error('Could not find configuration block in HTML')
	try {
		const config = JSON.parse(match[1]!)
		if (config.nonce) return config.nonce
	} catch (e) {
		const nonceMatch = match[1]!.match(/"nonce":"([a-f0-9]+)"/)
		if (nonceMatch) return nonceMatch[1]!
	}
	throw new Error('Security token (nonce) missing in configuration')
}

const cabRequest = async (
	params: Record<string, string>,
	actionLabel: string
) => {
	const payload = new URLSearchParams(params)
	const response = await fetch(CAB_CONFIG.AJAX_URL, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'X-Requested-With': 'XMLHttpRequest'
		},
		body: payload
	})

	if (!response.ok) throw new Error(`HTTP Error: ${response.status}`)
	const json: any = await response.json()

	if (DEBUG) {
		console.log(`--- RAW CAB RESPONSE: ${actionLabel} ---`)
		console.dir(json, { depth: null })
	}

	return json
}

const app = new Elysia()
	.use(await staticPlugin({ prefix: '/' }))
	.use(
		openapi({
			path: '/api',
			references: fromTypes(),
			exclude: { paths: ['/*'] },
			documentation: {
				info: {
					title: 'Vehicle Data API',
					description:
						'API to fetch vehicle registration and insurance data from official sources.',
					version: '1.0.0'
				}
			}
		})
	)
	// --- REGITRA ENDPOINT ---
	.post(
		'/api/fetch-vehicle',
		async ({ body }) => {
			return browserSemaphore.run(async () => {
				const { registrationNo, vin, plateNo } = body
				let browser: any = null
				let context: any = null
				let page: any = null

				if (DEBUG) {
					console.group(`\n🚀 Processing Regitra Request: ${plateNo}`)
				}

				try {
					browser = await puppeteer.launch({
						headless: true,
						args: CONFIG.browserLaunchArgs
					})
					context = await browser.createBrowserContext()
					page = await context.newPage()
					await page.setUserAgent(CONFIG.browserUserAgent)

					await page.goto(PAGE_URL, {
						waitUntil: 'networkidle2',
						timeout: 60000
					})

					await page.waitForFunction(
						() =>
							typeof (window as any).grecaptcha !== 'undefined' &&
							typeof (window as any).grecaptcha.ready === 'function',
						{ timeout: 15000 }
					)

					const token = await page.evaluate(async (siteKey: string) => {
						return new Promise((resolve, reject) => {
							const grecaptcha = (window as any).grecaptcha
							grecaptcha.ready(async () => {
								try {
									const t = await grecaptcha.execute(
										siteKey,
										{ action: 'submit' }
									)
									resolve(t)
								} catch (err: any) {
									reject(err.message)
								}
							})
							setTimeout(() => reject('reCAPTCHA timeout'), 10000)
						})
					}, CONFIG.reCaptchaSiteKey)

					const cookies = await page.cookies()
					const cookieHeader = cookies
						.map((c: { name: string; value: string }) => `${c.name}=${c.value}`)
						.join('; ')

					await page.close()
					page = null
					await context.close()
					context = null

					const response = await fetch(API_URL, {
						method: 'POST',
						headers: {
							'Content-Type': 'application/json',
							Accept: 'application/json',
							Referer: PAGE_URL,
							Origin: 'https://www.eregitra.lt',
							Cookie: cookieHeader,
							'User-Agent': CONFIG.browserUserAgent
						},
						body: JSON.stringify({
							registrationNo,
							vin,
							plateNo,
							technicalInspectionChecked: true,
							civilInsuranceChecked: true,
							wantedChecked: false,
							googleRecaptchaToken: token
						})
					})

					const responseText = await response.text()
					if (!response.ok)
						throw new Error(`Backend Error ${response.status}`)

					return JSON.parse(responseText)
				} catch (error: any) {
					if (DEBUG)
						console.error('❌ Regitra Task Failed:', error.message)
					return { error: 'Automation failed', details: error.message }
				} finally {
					if (page) await page.close().catch(() => {})
					if (context) await context.close().catch(() => {})
					if (browser) {
						await browser.close().catch(() => {
							const proc = browser.process?.()
							if (proc && !proc.killed) proc.kill('SIGKILL')
						})
					}
					if (DEBUG) console.groupEnd()
				}
			})
		},
		{
			body: t.Object({
				registrationNo: t.String(),
				vin: t.String(),
				plateNo: t.String()
			})
		}
	)
	// --- VIN DECODE ENDPOINT (proxies api.auto.dev, keeps API key server-side) ---
	.post(
		'/api/decode-vin',
		async ({ body }) => {
			const apiKey = Bun.env.AUTO_DEV_API_KEY
			if (!apiKey) return { error: 'AUTO_DEV_API_KEY not configured' }

			const vin = body.vin.trim().toUpperCase()
			if (!vin) return { error: 'VIN is required' }

			try {
				const res = await fetch(
					`https://api.auto.dev/vin/${encodeURIComponent(vin)}?apiKey=${apiKey}`,
					{ headers: { Accept: 'application/json' } }
				)
				if (!res.ok) return { error: `VIN decode failed: ${res.status}` }
				const { api, links, examples, photos, discover, actions, user, ...carData } =
					await res.json()
				return carData
			} catch (err: any) {
				return { error: err.message }
			}
		},
		{ body: t.Object({ vin: t.String() }) }
	)
	// --- CAB INSURANCE ENDPOINT ---
	.post(
		'/api/fetch-insurance',
		async ({ body }) => {
			const cleanPlate = body.plateNo.toUpperCase().trim()
			const accidentTime = formatAccidentTime()

			if (DEBUG)
				console.group(`\n🛡️ Processing CAB Request: ${cleanPlate}`)

			try {
				// 1. Get session and nonce
				const pageRes = await fetch(CAB_CONFIG.BASE_URL)
				const nonce = extractNonce(await pageRes.text())

				// 2. Primary Insurance Check
				const insuranceData = await cabRequest(
					{
						action: 'handle_get_insurance',
						nonce,
						carplate: cleanPlate,
						registrationcountry: CAB_CONFIG.DEFAULT_COUNTRY,
						accidentcountry: CAB_CONFIG.DEFAULT_COUNTRY,
						accidenttime: accidentTime,
						accidentPlateisEEE: 'T',
						accidentCountryisEEE: 'T'
					},
					'handle_get_insurance'
				)

				const mainInfo = insuranceData?.data?.main
				if (!mainInfo?.policyNo) {
					throw new Error(
						insuranceData?.data?.error ||
						`No insurance policy found for ${cleanPlate}`
					)
				}

				// 3. Detailed Company Info (not working)
				// const companyData = await cabRequest(
				// 	{
				// 		action: 'handle_get_insurance_company',
				// 		nonce,
				// 		policyno: mainInfo.contractNo, // Extract policy number without country code
				// 		insurancecompany: mainInfo.insurer,
				// 		accidenttime: accidentTime
				// 	},
				// 	'handle_get_insurance_company'
				// )

				return {
					success: true,
					plate: cleanPlate,
					vin: insuranceData?.data?.main?.vehicleVIN || null,
					policy: mainInfo.policyNo,
					insurer: mainInfo.insurerName,
					insurerLogo: mainInfo.logo,
					raw: {
						...insuranceData
						// details: companyData
					}
				}
			} catch (error: any) {
				if (DEBUG) console.error('❌ CAB Task Failed:', error.message)
				return {
					success: false,
					plate: cleanPlate,
					message: error.message
				}
			} finally {
				if (DEBUG) console.groupEnd()
			}
		},
		{
			body: t.Object({
				plateNo: t.String()
			})
		}
	)
	.listen(3000)

console.log(
	`🚀 Service running at http://${app.server?.hostname}:${app.server?.port}`
)
