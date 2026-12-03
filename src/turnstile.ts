const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const VERIFY_TIMEOUT_MS = 5000

export type TurnstileConfig = { siteKey: string; secretKey: string }

/** Both keys or none: with only one of them the check stays off */
export function turnstileConfig(
	siteKey: string,
	secretKey: string
): TurnstileConfig | null {
	return siteKey && secretKey ? { siteKey, secretKey } : null
}

/** Cloudflare Turnstile token check; any failure, including an outage, counts as "not verified". */
export async function verifyTurnstile(
	token: string,
	secretKey: string,
	remoteIp: string | null,
	fetcher: typeof fetch = fetch
): Promise<boolean> {
	const form = new FormData()
	form.set('secret', secretKey)
	form.set('response', token)
	if (remoteIp) form.set('remoteip', remoteIp)
	try {
		const response = await fetcher(VERIFY_URL, {
			method: 'POST',
			body: form,
			signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS)
		})
		const body = (await response.json()) as { success?: boolean }
		return body.success === true
	} catch {
		return false
	}
}
