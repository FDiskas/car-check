import { readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'

// Plate numbers and VINs, both validated alphanumeric — safe as file names
export type CacheKey = { toString(): string }

const SAFE_KEY_PATTERN = /^[A-Z0-9]+$/
const ENTRY_EXTENSION = '.json'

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

	/** Keys of every stored entry, expired ones included */
	async keys(): Promise<string[]> {
		const names = await this.fileNames()
		return names
			.filter((name) => name.endsWith(ENTRY_EXTENSION))
			.map((name) => name.slice(0, -ENTRY_EXTENSION.length))
			.filter((key) => SAFE_KEY_PATTERN.test(key))
	}

	/** Deletes entries past their time to live, so nothing outlives the retention stated in the privacy policy */
	async purgeExpired(): Promise<number> {
		let removed = 0
		for (const key of await this.keys()) {
			const entry = await this.read(key)
			// An unreadable entry can never be served again either
			if (entry && !this.isExpired(entry)) continue
			await unlink(this.filePath(key)).catch(() => {})
			removed += 1
		}
		return removed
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

	private async fileNames(): Promise<string[]> {
		try {
			return await readdir(this.directory)
		} catch (error: any) {
			// Nothing has been written yet
			if (error?.code === 'ENOENT') return []
			throw error
		}
	}

	private filePath(key: CacheKey): string {
		const name = key.toString()
		if (!SAFE_KEY_PATTERN.test(name))
			throw new Error(`Unsafe cache key: ${name}`)
		return join(this.directory, `${name}${ENTRY_EXTENSION}`)
	}
}
