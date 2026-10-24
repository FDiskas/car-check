import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PlateCache } from './plate-cache'
import { PlateLookup, type LookupSources } from './plate-lookup'
import { PlateNumber } from './plate-number'

const DAY_MS = 24 * 60 * 60 * 1000

const plate = PlateNumber.tryParse('HUD898')!

const stubSources = (
	overrides: Partial<LookupSources> = {}
): LookupSources & {
	calls: string[]
} => {
	const calls: string[] = []
	return {
		calls,
		fetchInsurance: async () => {
			calls.push('insurance')
			return {
				success: true,
				plate: 'HUD898',
				vin: 'WAUZZZ123',
				insurer: 'ERGO',
				insurerLogo: 'https://cab.lt/ergo.png'
			}
		},
		fetchVehicle: async () => {
			calls.push('vehicle')
			return { vehicleMake: 'AUDI', vehicleCommercialName: 'A4' }
		},
		decodeVin: async () => {
			calls.push('vin')
			return { vehicle: { year: 2018 } }
		},
		findCarImage: async () => {
			calls.push('image')
			return {
				src: 'https://wiki.test/a4.jpg',
				pageUrl: 'https://en.wikipedia.org/wiki/Audi_A4'
			}
		},
		...overrides
	}
}

describe('PlateLookup.run', () => {
	let directory: string
	let cache: PlateCache

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), 'plate-lookup-'))
		cache = new PlateCache(directory, DAY_MS)
	})

	afterEach(async () => {
		await rm(directory, { recursive: true, force: true })
	})

	it('when cache is empty, fetches all sources and combines the result', async () => {
		const sources = stubSources()
		const result = await new PlateLookup(cache, sources).run(plate)

		expect(result).toMatchObject({
			vehicleMake: 'AUDI',
			vin: 'WAUZZZ123',
			insurance: {
				found: true,
				insurerName: 'ERGO',
				logo: 'https://cab.lt/ergo.png'
			},
			vinDecode: { vehicle: { year: 2018 } },
			carImage: {
				src: 'https://wiki.test/a4.jpg',
				pageUrl: 'https://en.wikipedia.org/wiki/Audi_A4'
			}
		})
		expect(new Date(result.updatedAt as string).getTime()).not.toBeNaN()
		expect(sources.calls).toEqual(['insurance', 'vehicle', 'vin', 'image'])
	})

	it('passes make, model and year to the car image search', async () => {
		let received: unknown[] = []
		const sources = stubSources({
			findCarImage: async (make, model, year) => {
				received = [make, model, year]
				return null
			}
		})

		await new PlateLookup(cache, sources).run(plate)

		expect(received).toEqual(['AUDI', 'A4', '2018'])
	})

	it('when the vehicle has no make, skips the car image search', async () => {
		const sources = stubSources({
			fetchVehicle: async () => ({ vehicleCommercialName: 'A4' })
		})

		const result = await new PlateLookup(cache, sources).run(plate)

		expect(result).toMatchObject({ carImage: null })
		expect(sources.calls).not.toContain('image')
	})

	it('when the car image search fails, still returns the lookup result', async () => {
		const sources = stubSources({
			findCarImage: async () => {
				throw new Error('Wikipedia is down')
			}
		})

		const result = await new PlateLookup(cache, sources).run(plate)

		expect(result).toMatchObject({ vehicleMake: 'AUDI', carImage: null })
	})

	it('when a fresh result is cached, returns it without calling any source', async () => {
		const sources = stubSources()
		await cache.set(plate, { vehicleMake: 'CACHED' })

		const result: unknown = await new PlateLookup(cache, sources).run(plate)

		expect(result).toEqual({ vehicleMake: 'CACHED' })
		expect(sources.calls).toEqual([])
	})

	it('when cache is empty, stores the fresh result for the next request', async () => {
		const sources = stubSources()
		const lookup = new PlateLookup(cache, sources)

		const first = await lookup.run(plate)
		const second = await lookup.run(plate)

		expect(second).toEqual(first)
		expect(sources.calls).toEqual(['insurance', 'vehicle', 'vin', 'image'])
	})

	it('when insurance lookup fails, reports the exact insurance error', async () => {
		const sources = stubSources({
			fetchInsurance: async () => {
				throw new Error(
					'the same host is quering for the same car more than 6 times a day'
				)
			}
		})

		const result = await new PlateLookup(cache, sources).run(plate)

		expect(result).toMatchObject({
			insurance: {
				found: false,
				insurerName: null,
				logo: null,
				error: 'the same host is quering for the same car more than 6 times a day'
			},
			vinDecode: null
		})
	})

	it('when no VIN is known, skips the vehicle registry and VIN decoding', async () => {
		const sources = stubSources({
			fetchInsurance: async () => {
				throw new Error('CAB is down')
			}
		})

		const result = await new PlateLookup(cache, sources).run(plate)

		expect(result).toMatchObject({
			error: 'Vehicle registration lookup skipped: VIN unknown',
			details: 'CAB is down',
			vin: null,
			vinDecode: null,
			carImage: null
		})
		expect(sources.calls).toEqual([])
	})

	it('when no VIN is known, does not cache the result', async () => {
		const sources = stubSources({
			fetchInsurance: async () => ({ success: false, plate: 'HUD898' })
		})

		await new PlateLookup(cache, sources).run(plate)

		expect(await cache.get(plate)).toBeNull()
	})

	it('when the vehicle source reports an error, does not cache the result', async () => {
		const sources = stubSources({
			fetchVehicle: async () => ({ error: 'Automation worker failed' })
		})

		await new PlateLookup(cache, sources).run(plate)

		expect(await cache.get(plate)).toBeNull()
	})
})
