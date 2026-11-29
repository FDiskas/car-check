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

const BROWSER_CLOSE_TIMEOUT_MS = 5000
const SIGNAL_EXIT_CODES = { SIGTERM: 143, SIGINT: 130, SIGHUP: 129 } as const

puppeteer.use(StealthPlugin())

let activeBrowser: any = null

// Puppeteer starts Chrome detached, so it leads its own process group;
// killing the group also takes down renderer, GPU and zygote helpers.
const killChromeProcessGroup = (browser: any) => {
	const chrome = browser?.process?.()
	if (!chrome?.pid || chrome.exitCode !== null) return
	try {
		process.kill(-chrome.pid, 'SIGKILL')
	} catch {
		chrome.kill('SIGKILL')
	}
}

const closeBrowser = async (browser: any) => {
	const closed = browser.close().then(
		() => true,
		() => false
	)
	const timedOut = Bun.sleep(BROWSER_CLOSE_TIMEOUT_MS).then(() => false)
	if (!(await Promise.race([closed, timedOut]))) killChromeProcessGroup(browser)
}

// Puppeteer's own SIGTERM handler closes Chrome but never exits, which left
// timed-out workers spinning forever, so signals are handled here instead.
for (const [signal, exitCode] of Object.entries(SIGNAL_EXIT_CODES)) {
	process.on(signal, () => {
		killChromeProcessGroup(activeBrowser)
		process.exit(exitCode)
	})
}

const runRegitraTask = async (body: FetchVehicleBody) => {
	const { registrationNo, vin, plateNo } = body
	let browser: any = null
	let context: any = null
	let page: any = null

	try {
		browser = await puppeteer.launch({
			headless: true,
			args: CONFIG.browserLaunchArgs,
			handleSIGINT: false,
			handleSIGTERM: false,
			handleSIGHUP: false
		})
		activeBrowser = browser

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
		if (browser) await closeBrowser(browser)
		activeBrowser = null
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

	await Bun.write(Bun.stdout, JSON.stringify(result))
	process.exit(0)
}

main().catch((error: any) => {
	killChromeProcessGroup(activeBrowser)
	process.stderr.write(error?.message || 'Regitra worker crashed')
	process.exit(1)
})
