import { describe, expect, it } from 'bun:test'
import { RateLimiter, clientAddress } from './rate-limiter'

describe('RateLimiter', () => {
	it('allows up to the limit, then says when to retry', () => {
		let now = 0
		const limiter = new RateLimiter(2, 60_000, 100, () => now)
		expect(limiter.take('a').allowed).toBe(true)
		expect(limiter.take('a').allowed).toBe(true)
		now = 10_000
		expect(limiter.take('a')).toEqual({
			allowed: false,
			retryAfterSeconds: 50
		})
	})

	it('counts clients separately and starts a new window after it ends', () => {
		let now = 0
		const limiter = new RateLimiter(1, 1000, 100, () => now)
		expect(limiter.take('a').allowed).toBe(true)
		expect(limiter.take('b').allowed).toBe(true)
		expect(limiter.take('a').allowed).toBe(false)
		now = 1000
		expect(limiter.take('a').allowed).toBe(true)
	})

	it('forgets the oldest client instead of growing without bound', () => {
		const limiter = new RateLimiter(1, 60_000, 2, () => 0)
		limiter.take('a')
		limiter.take('b')
		limiter.take('c')
		expect(limiter.take('a').allowed).toBe(true)
		expect(limiter.take('c').allowed).toBe(false)
	})
})

describe('clientAddress', () => {
	const request = (headers: Record<string, string>) =>
		new Request('http://localhost/', { headers })

	it('prefers the proxy header over the socket address', () => {
		expect(
			clientAddress(
				request({ 'cf-connecting-ip': '203.0.113.9' }),
				'10.0.0.1',
				'cf-connecting-ip'
			)
		).toBe('203.0.113.9')
	})

	it('takes the first address of a list and falls back to the socket', () => {
		expect(
			clientAddress(
				request({ 'x-forwarded-for': '203.0.113.9, 10.0.0.2' }),
				'10.0.0.1',
				'x-forwarded-for'
			)
		).toBe('203.0.113.9')
		expect(clientAddress(request({}), '10.0.0.1', 'cf-connecting-ip')).toBe(
			'10.0.0.1'
		)
		expect(clientAddress(request({}), undefined, 'cf-connecting-ip')).toBe(
			'unknown'
		)
	})
})
