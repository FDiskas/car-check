import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DecodedVin } from './nhtsa-vin-decoder'
import { PlateCache } from './plate-cache'
import {
	AutoDevQuotaError,
	VinDecoder,
	type VinDecodeSources
} from './vin-decoder'

const US_MARKET_VIN = 'WBANV1C59AC158256'
const EU_MARKET_VIN = 'JF1BE9LR52G020574'
const NHTSA_ANSWER = { source: 'NHTSA vPIC' } as DecodedVin
const AUTO_DEV_ANSWER = { source: 'auto.dev' }

const stubSources = (
	overrides: Partial<VinDecodeSources> = {}
): VinDecodeSources & { calls: string[] } => {
	const calls: string[] = []
	return {
		calls,
		nhtsa: async () => {
			calls.push('nhtsa')
			return NHTSA_ANSWER
		},
		autoDev: async () => {
			calls.push('autoDev')
			return AUTO_DEV_ANSWER
		},
		...overrides
	}
}

describe('VinDecoder', () => {
	let directory: string
	let cache: PlateCache

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), 'vin-decoder-'))
		cache = new PlateCache(directory, Number.POSITIVE_INFINITY)
	})

	afterEach(async () => {
		await rm(directory, { recursive: true, force: true })
	})

	it('for a North American-market VIN, answers from NHTSA', async () => {
		const decoder = new VinDecoder(cache, stubSources())
		expect(await decoder.decode(US_MARKET_VIN)).toBe(NHTSA_ANSWER)
	})

	it('when NHTSA answers, does not spend the auto.dev quota', async () => {
		const sources = stubSources()
		await new VinDecoder(cache, sources).decode(US_MARKET_VIN)
		expect(sources.calls).toEqual(['nhtsa'])
	})

	it('when NHTSA knows no model, falls back to auto.dev', async () => {
		const sources = stubSources({ nhtsa: async () => null })
		expect(await new VinDecoder(cache, sources).decode(US_MARKET_VIN)).toBe(
			AUTO_DEV_ANSWER
		)
	})

	it('when NHTSA fails, falls back to auto.dev', async () => {
		const sources = stubSources({
			nhtsa: async () => {
				throw new Error('NHTSA is down')
			}
		})
		expect(await new VinDecoder(cache, sources).decode(US_MARKET_VIN)).toBe(
			AUTO_DEV_ANSWER
		)
	})

	it('for a European-market VIN, skips NHTSA', async () => {
		const sources = stubSources()
		await new VinDecoder(cache, sources).decode(EU_MARKET_VIN)
		expect(sources.calls).toEqual(['autoDev'])
	})

	it('serves a decoded VIN from the cache without calling any source', async () => {
		await new VinDecoder(cache, stubSources()).decode(EU_MARKET_VIN)
		const sources = stubSources()
		await new VinDecoder(cache, sources).decode(EU_MARKET_VIN)
		expect(sources.calls).toEqual([])
	})

	it('normalises the VIN before looking it up', async () => {
		await new VinDecoder(cache, stubSources()).decode(EU_MARKET_VIN)
		const sources = stubSources()
		await new VinDecoder(cache, sources).decode(
			` ${EU_MARKET_VIN.toLowerCase()} `
		)
		expect(sources.calls).toEqual([])
	})

	it('when every source fails, caches nothing', async () => {
		const failing = stubSources({
			autoDev: async () => {
				throw new Error('auto.dev is down')
			}
		})
		await new VinDecoder(cache, failing)
			.decode(EU_MARKET_VIN)
			.catch(() => {})
		expect(await cache.get(EU_MARKET_VIN)).toBeNull()
	})

	it('after the auto.dev quota runs out, stops calling it', async () => {
		const sources = stubSources({
			autoDev: async () => {
				sources.calls.push('autoDev')
				throw new AutoDevQuotaError()
			}
		})
		const decoder = new VinDecoder(cache, sources)
		await decoder.decode(EU_MARKET_VIN).catch(() => {})
		await decoder.decode(EU_MARKET_VIN).catch(() => {})
		expect(sources.calls).toEqual(['autoDev'])
	})

	it('while the auto.dev quota is out, still answers US VINs from NHTSA', async () => {
		const sources = stubSources({
			autoDev: async () => {
				throw new AutoDevQuotaError()
			}
		})
		const decoder = new VinDecoder(cache, sources)
		await decoder.decode(EU_MARKET_VIN).catch(() => {})
		expect(await decoder.decode(US_MARKET_VIN)).toBe(NHTSA_ANSWER)
	})

	it('rejects strings that are not VINs', async () => {
		const decoder = new VinDecoder(cache, stubSources())
		expect(decoder.decode('../etc/passwd')).rejects.toThrow('Invalid VIN')
	})
})
