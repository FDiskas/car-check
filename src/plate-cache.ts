import { join } from 'node:path'

// Plate numbers and VINs, both validated alphanumeric — safe as file names
export type CacheKey = { toString(): string }

type CacheEntry = {
	cachedAt: string
	data: unknown
}

export class PlateCache {
	constructor(
		private readonly directory: string,
		private readonly timeToLiveMs: number
	) {}

	async get(key: CacheKey): Promise<unknown | null> {
		const entry = await this.read(key)
		if (!entry || this.isExpired(entry)) return null
		return entry.data
	}

	/** Data of any age, for callers that only need to know it once existed */
	async getIgnoringExpiry(key: CacheKey): Promise<unknown | null> {
		return (await this.read(key))?.data ?? null
	}

	async set(key: CacheKey, data: unknown): Promise<void> {
		const entry: CacheEntry = {
			cachedAt: new Date().toISOString(),
			data
		}
		await Bun.write(this.filePath(key), JSON.stringify(entry, null, '\t'))
	}

	private async read(key: CacheKey): Promise<CacheEntry | null> {
		const file = Bun.file(this.filePath(key))
		if (!(await file.exists())) return null

		try {
			return (await file.json()) as CacheEntry
		} catch {
			return null
		}
	}

	private isExpired(entry: CacheEntry): boolean {
		const ageMs = Date.now() - new Date(entry.cachedAt).getTime()
		if (Number.isNaN(ageMs)) return true
		return ageMs >= this.timeToLiveMs
	}

	private filePath(key: CacheKey): string {
		const name = key.toString()
		if (!/^[A-Z0-9]+$/.test(name))
			throw new Error(`Unsafe cache key: ${name}`)
		return join(this.directory, `${name}.json`)
	}
}
