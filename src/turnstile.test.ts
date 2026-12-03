import { describe, expect, it } from 'bun:test'
import { turnstileConfig, verifyTurnstile } from './turnstile'

const answering = (body: unknown, seen: FormData[] = []) =>
	(async (_url: any, init: any) => {
		seen.push(init.body)
		return new Response(JSON.stringify(body))
	}) as unknown as typeof fetch

describe('turnstileConfig', () => {
	it('is on only when both keys are set', () => {
		expect(turnstileConfig('site', 'secret')).toEqual({
			siteKey: 'site',
			secretKey: 'secret'
		})
		expect(turnstileConfig('site', '')).toBeNull()
		expect(turnstileConfig('', 'secret')).toBeNull()
	})
})

describe('verifyTurnstile', () => {
	it('sends the secret, token and address to Cloudflare and accepts success', async () => {
		const seen: FormData[] = []
		expect(
			await verifyTurnstile(
				'tok',
				'sec',
				'203.0.113.9',
				answering({ success: true }, seen)
			)
		).toBe(true)
		expect(seen[0]!.get('secret')).toBe('sec')
		expect(seen[0]!.get('response')).toBe('tok')
		expect(seen[0]!.get('remoteip')).toBe('203.0.113.9')
	})

	it('rejects a failed check', async () => {
		expect(
			await verifyTurnstile(
				'tok',
				'sec',
				null,
				answering({ success: false })
			)
		).toBe(false)
	})

	it('rejects when Cloudflare cannot be reached', async () => {
		const down = (async () => {
			throw new Error('offline')
		}) as unknown as typeof fetch
		expect(await verifyTurnstile('tok', 'sec', null, down)).toBe(false)
	})
})
