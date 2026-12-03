import { translate } from './i18n/translate'

// Cloudflare Turnstile, only when the server has keys for it (GET /api/config)
type TurnstileApi = {
	render(
		container: HTMLElement,
		options: {
			sitekey: string
			appearance: 'interaction-only'
			callback: (token: string) => void
			'error-callback': () => void
			'expired-callback': () => void
		}
	): string
	remove(widgetId: string): void
}

declare global {
	interface Window {
		turnstile?: TurnstileApi
	}
}

const SCRIPT_URL =
	'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let siteKey: Promise<string | null> | undefined
let script: Promise<void> | undefined

const loadSiteKey = (): Promise<string | null> =>
	(siteKey ??= fetch('/api/config')
		.then((response) => response.json())
		.then((config) => (config.turnstileSiteKey as string | null) ?? null)
		.catch(() => null))

const loadScript = (): Promise<void> =>
	(script ??= new Promise((resolve, reject) => {
		const element = document.createElement('script')
		element.src = SCRIPT_URL
		element.async = true
		element.onload = () => resolve()
		element.onerror = () => {
			script = undefined
			reject(new Error(translate.captchaFailed))
		}
		document.head.append(element)
	}))

/** Headers proving the visitor is human: empty while the check is off, otherwise a fresh single-use token */
export async function captchaHeaders(): Promise<Record<string, string>> {
	const key = await loadSiteKey()
	if (!key) return {}
	await loadScript()

	const token = await new Promise<string>((resolve, reject) => {
		// Stays invisible unless Cloudflare needs the visitor to do something
		const container = document.createElement('div')
		container.style.cssText = 'position:fixed;right:1rem;bottom:1rem;z-index:60'
		document.body.append(container)
		const done = (widgetId: string | undefined) => {
			if (widgetId) window.turnstile?.remove(widgetId)
			container.remove()
		}
		let widgetId: string | undefined
		const fail = () => {
			done(widgetId)
			reject(new Error(translate.captchaFailed))
		}
		widgetId = window.turnstile!.render(container, {
			sitekey: key,
			appearance: 'interaction-only',
			callback: (value) => {
				done(widgetId)
				resolve(value)
			},
			'error-callback': fail,
			'expired-callback': fail
		})
	})
	return { 'X-Turnstile-Token': token }
}
