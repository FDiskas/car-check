import type { DecodedVin } from './nhtsa-vin-decoder'
import type { PlateCache } from './plate-cache'
import { hasValidCheckDigit } from './vin-check-digit'

const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/
const HTTP_TOO_MANY_REQUESTS = 429

export class AutoDevQuotaError extends Error {
	constructor() {
		super('auto.dev monthly quota exceeded')
	}
}

export const decodeWithAutoDev = async (vin: string): Promise<unknown> => {
	const apiKey = Bun.env.AUTO_DEV_API_KEY
	if (!apiKey) throw new Error('AUTO_DEV_API_KEY not configured')

	const res = await fetch(
		`https://api.auto.dev/vin/${encodeURIComponent(vin)}?apiKey=${apiKey}`,
		{ headers: { Accept: 'application/json' } }
	)
	if (res.status === HTTP_TOO_MANY_REQUESTS) throw new AutoDevQuotaError()
	if (!res.ok) throw new Error(`VIN decode failed: ${res.status}`)

	const {
		api,
		links,
		examples,
		photos,
		discover,
		actions,
		user,
		...carData
	} = await res.json()
	return carData
}

export type VinDecodeSources = {
	/** Free, but knows little beyond make and year for European-market cars */
	nhtsa(vin: string): Promise<DecodedVin | null>
	/** Throws AutoDevQuotaError once the monthly quota is used up */
	autoDev(vin: string): Promise<unknown>
}

const startOfNextMonthUtc = (now: Date): Date =>
	new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))

/**
 * A VIN always describes the same car, so answers are cached for good. NHTSA
 * goes first for North American-market VINs, sparing the auto.dev quota.
 */
export class VinDecoder {
	private autoDevBlockedUntil = 0

	constructor(
		private readonly cache: PlateCache,
		private readonly sources: VinDecodeSources
	) {}

	async decode(rawVin: string): Promise<unknown> {
		const vin = rawVin.trim().toUpperCase()
		if (!VIN_PATTERN.test(vin)) throw new Error(`Invalid VIN: ${rawVin}`)

		const cached = await this.cache.get(vin)
		if (cached) return cached

		const decoded =
			(await this.fromNhtsa(vin)) ?? (await this.fromAutoDev(vin))
		await this.cache.set(vin, decoded)
		return decoded
	}

	private async fromNhtsa(vin: string): Promise<DecodedVin | null> {
		if (!hasValidCheckDigit(vin)) return null
		return this.sources.nhtsa(vin).catch(() => null)
	}

	private async fromAutoDev(vin: string): Promise<unknown> {
		if (Date.now() < this.autoDevBlockedUntil) {
			throw new AutoDevQuotaError()
		}
		try {
			return await this.sources.autoDev(vin)
		} catch (error) {
			if (error instanceof AutoDevQuotaError) {
				this.autoDevBlockedUntil = startOfNextMonthUtc(
					new Date()
				).getTime()
			}
			throw error
		}
	}
}
