import { join } from 'node:path'
import type { PlateNumber } from './plate-number'

type CacheEntry = {
	cachedAt: string
	data: unknown
}

export class PlateCache {
	constructor(
		private readonly directory: string,
		private readonly timeToLiveMs: number
	) {}

	async get(plate: PlateNumber): Promise<unknown | null> {
		const file = Bun.file(this.filePath(plate))
		if (!(await file.exists())) return null

		try {
			const entry = (await file.json()) as CacheEntry
			if (this.isExpired(entry)) return null
			return entry.data
		} catch {
			return null
		}
	}

	async set(plate: PlateNumber, data: unknown): Promise<void> {
		const entry: CacheEntry = {
			cachedAt: new Date().toISOString(),
			data
		}
		await Bun.write(this.filePath(plate), JSON.stringify(entry, null, '\t'))
	}

	private isExpired(entry: CacheEntry): boolean {
		const ageMs = Date.now() - new Date(entry.cachedAt).getTime()
		if (Number.isNaN(ageMs)) return true
		return ageMs >= this.timeToLiveMs
	}

	private filePath(plate: PlateNumber): string {
		// PlateNumber is validated alphanumeric — safe as a file name.
		return join(this.directory, `${plate}.json`)
	}
}
