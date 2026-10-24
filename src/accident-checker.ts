import { DailyLimitError } from './insurance-client'
import type { PlateCache } from './plate-cache'
import type { AccidentHistory } from './plate-lookup'

const HOUR_MS = 60 * 60 * 1000
// CAB doesn't say whether "per day" is a calendar day or a rolling 24h, so retry every few hours
const RETRY_AFTER_LIMIT_MS = 3 * HOUR_MS
const MAX_QUEUE_LENGTH = 500
const MAX_ATTEMPTS = 3
const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/

export type AccidentStatus =
	| { status: 'done'; accidents: AccidentHistory }
	| { status: 'queued'; queuedAt: string }
	| { status: 'none' }

type QueueItem = { vin: string; queuedAt: string; attempts: number }

type QueueState = {
	/** Set after CAB answered "6 checks per day" — no CAB calls until then */
	blockedUntil: string | null
	queue: QueueItem[]
}

/**
 * CAB allows 6 accident checks per day per IP across all VINs. Checks run only
 * on request; once the limit is hit, requests wait in a persisted queue that
 * `processQueue` works through when CAB accepts queries again.
 */
export class AccidentChecker {
	private lock: Promise<unknown> = Promise.resolve()

	constructor(
		private readonly cache: PlateCache,
		private readonly stateFile: string,
		private readonly fetchHistory: (vin: string) => Promise<AccidentHistory>
	) {}

	/** Known result or queue position — never calls CAB */
	async status(vin: string): Promise<AccidentStatus> {
		const key = normalize(vin)
		if (!key) return { status: 'none' }

		const cached = await this.cache.get(key)
		if (cached)
			return { status: 'done', accidents: cached as AccidentHistory }

		const item = (await this.readState()).queue.find((i) => i.vin === key)
		return item
			? { status: 'queued', queuedAt: item.queuedAt }
			: { status: 'none' }
	}

	/** Checks now if CAB allows it, otherwise queues; other CAB errors are thrown */
	async check(vin: string): Promise<AccidentStatus> {
		const key = normalize(vin)
		if (!key) throw new Error(`Invalid VIN: ${vin}`)

		const known = await this.status(key)
		if (known.status !== 'none') return known

		return this.exclusive(async () => {
			const state = await this.readState()
			if (isBlocked(state)) return this.enqueue(state, key)

			try {
				return {
					status: 'done',
					accidents: await this.fetchAndCache(key)
				}
			} catch (error) {
				if (!(error instanceof DailyLimitError)) throw error
				block(state)
				return this.enqueue(state, key)
			}
		})
	}

	async processQueue(): Promise<void> {
		await this.exclusive(async () => {
			const state = await this.readState()
			if (isBlocked(state) || state.queue.length === 0) return

			state.blockedUntil = null
			while (state.queue.length > 0) {
				const item = state.queue[0]!
				try {
					await this.fetchAndCache(item.vin)
					state.queue.shift()
				} catch (error) {
					if (error instanceof DailyLimitError) {
						block(state)
						break
					}
					// Invalid VINs and repeated outages shouldn't block the queue forever
					item.attempts += 1
					state.queue.shift()
					if (item.attempts < MAX_ATTEMPTS) state.queue.push(item)
					break
				}
			}
			await this.writeState(state)
		})
	}

	private async fetchAndCache(vin: string): Promise<AccidentHistory> {
		const history = await this.fetchHistory(vin)
		await this.cache.set(vin, history)
		return history
	}

	private async enqueue(
		state: QueueState,
		vin: string
	): Promise<AccidentStatus> {
		const existing = state.queue.find((i) => i.vin === vin)
		const item = existing ?? {
			vin,
			queuedAt: new Date().toISOString(),
			attempts: 0
		}
		if (!existing) {
			if (state.queue.length >= MAX_QUEUE_LENGTH) {
				throw new Error(
					'Accident check queue is full — try again tomorrow'
				)
			}
			state.queue.push(item)
		}
		await this.writeState(state)
		return { status: 'queued', queuedAt: item.queuedAt }
	}

	// Serializes read-modify-write of the state file across concurrent requests
	private exclusive<T>(task: () => Promise<T>): Promise<T> {
		const run = this.lock.then(task, task)
		this.lock = run.catch(() => {})
		return run
	}

	private async readState(): Promise<QueueState> {
		try {
			return (await Bun.file(this.stateFile).json()) as QueueState
		} catch {
			return { blockedUntil: null, queue: [] }
		}
	}

	private async writeState(state: QueueState): Promise<void> {
		await Bun.write(this.stateFile, JSON.stringify(state, null, '\t'))
	}
}

const normalize = (vin: string): string | null => {
	const key = vin.trim().toUpperCase()
	return VIN_PATTERN.test(key) ? key : null
}

const isBlocked = (state: QueueState): boolean =>
	!!state.blockedUntil && Date.now() < new Date(state.blockedUntil).getTime()

const block = (state: QueueState): void => {
	state.blockedUntil = new Date(
		Date.now() + RETRY_AFTER_LIMIT_MS
	).toISOString()
}
