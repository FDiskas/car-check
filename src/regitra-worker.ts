import puppeteer from 'puppeteer-extra'
import StealthPlugin from 'puppeteer-extra-plugin-stealth'
import { CONFIG } from './config'

type FetchVehicleBody = {
	registrationNo: string
	vin: string
	plateNo: string
}

const PAGE_URL =
	'https://www.eregitra.lt/services/vehicle-registration/data-search'
const API_URL =
	'https://www.eregitra.lt/clients-self-service-backend/public/vehicle/registration-data'

puppeteer.use(StealthPlugin())

const runRegitraTask = async (body: FetchVehicleBody) => {
	const { registrationNo, vin, plateNo } = body
	let browser: any = null
	let context: any = null
	let page: any = null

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
						const t = await grecaptcha.execute(siteKey, {
							action: 'submit'
						})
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
		if (!response.ok) throw new Error(`Backend Error ${response.status}`)

		return JSON.parse(responseText)
	} catch (error: any) {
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
	}
}

const main = async () => {
	const encodedPayload = Bun.argv[2]
	if (!encodedPayload) throw new Error('Missing worker payload')

	const decodedPayload = Buffer.from(encodedPayload, 'base64').toString(
		'utf8'
	)
	const body = JSON.parse(decodedPayload) as FetchVehicleBody
	const result = await runRegitraTask(body)

	process.stdout.write(JSON.stringify(result))
}

main().catch((error: any) => {
	process.stderr.write(error?.message || 'Regitra worker crashed')
	process.exit(1)
})
