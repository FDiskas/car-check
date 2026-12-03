type Window = { count: number; resetAt: number }

export type RateLimitDecision = { allowed: boolean; retryAfterSeconds: number }

/**
 * Fixed-window counter per client, kept in memory only: nothing about who
 * asked is written to disk and a restart clears it.
 */
export class RateLimiter {
	private readonly windows = new Map<string, Window>()

	constructor(
		private readonly maxRequests: number,
		private readonly windowMs: number,
		private readonly maxClients = 10_000,
		private readonly now: () => number = Date.now
	) {}

	take(client: string): RateLimitDecision {
		const now = this.now()
		const current = this.windows.get(client)
		if (!current || current.resetAt <= now) {
			this.makeRoom()
			this.windows.set(client, { count: 1, resetAt: now + this.windowMs })
			return { allowed: true, retryAfterSeconds: 0 }
		}
		if (current.count >= this.maxRequests) {
			return {
				allowed: false,
				retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000)
			}
		}
		current.count += 1
		return { allowed: true, retryAfterSeconds: 0 }
	}

	// A flood of fake clients must not grow memory without bound or lock real ones out
	private makeRoom(): void {
		if (this.windows.size < this.maxClients) return
		const now = this.now()
		for (const [client, window] of this.windows) {
			if (window.resetAt <= now) this.windows.delete(client)
		}
		while (this.windows.size >= this.maxClients) {
			const oldest = this.windows.keys().next().value
			if (oldest === undefined) break
			this.windows.delete(oldest)
		}
	}
}

/**
 * The address of the visitor. Behind Cloudflare the socket peer is always the
 * proxy, so the configured header (default CF-Connecting-IP) comes first.
 */
export function clientAddress(
	request: Request,
	socketAddress: string | null | undefined,
	header: string
): string {
	const forwarded = request.headers.get(header)?.split(',')[0]?.trim()
	return forwarded || socketAddress || 'unknown'
}
