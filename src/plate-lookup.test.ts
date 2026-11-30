import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PolicyNotFoundError } from './insurance-client'
import { PlateCache } from './plate-cache'
import {
	PlateLookup,
	type LookupCaches,
	type LookupSources
} from './plate-lookup'
import { PlateNumber } from './plate-number'

const DAY_MS = 24 * 60 * 60 * 1000

const plate = PlateNumber.tryParse('HUD898')!
const VIN = 'WAUZZZ8K9BA123456'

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
				vin: VIN,
				insurer: 'ERGO',
				insurerLogo: 'https://cab.lt/ergo.png'
			}
		},
		accidentStatus: async () => ({ status: 'none' }),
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
	let caches: LookupCaches

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), 'plate-lookup-'))
		caches = {
			results: new PlateCache(directory, DAY_MS),
			vins: new PlateCache(join(directory, 'vin'), 365 * DAY_MS)
		}
	})

	afterEach(async () => {
		await rm(directory, { recursive: true, force: true })
	})

	it('when cache is empty, fetches all sources and combines the result', async () => {
		const sources = stubSources()
		const result = await new PlateLookup(caches, sources).run(plate)

		expect(result).toMatchObject({
			vehicleMake: 'AUDI',
			vin: VIN,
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

		await new PlateLookup(caches, sources).run(plate)

		expect(received).toEqual(['AUDI', 'A4', { year: 2018, kind: 'model' }])
	})

	it('when Regitra gives a dash for the model, reports the model as unknown', async () => {
		const sources = stubSources({
			fetchVehicle: async () => ({
				vehicleMake: 'KRONE',
				vehicleCommercialName: '-'
			})
		})

		const result = await new PlateLookup(caches, sources).run(plate)

		expect(result).toMatchObject({ vehicleCommercialName: null })
	})

	it('when Regitra gives a dash for the model, takes the model from the CAB policy', async () => {
		const sources = stubSources({
			fetchInsurance: async () => ({
				success: true,
				plate: 'HUD898',
				vin: VIN,
				insurer: 'ERGO',
				vehicleBrand: 'KRONE',
				vehicleModel: 'SD'
			}),
			fetchVehicle: async () => ({ vehicleCommercialName: '-' })
		})

		const result = await new PlateLookup(caches, sources).run(plate)

		expect(result).toMatchObject({ vehicleCommercialName: 'SD' })
	})

	it('when the vehicle has no make, skips the car image search', async () => {
		const sources = stubSources({
			fetchVehicle: async () => ({ vehicleCommercialName: 'A4' })
		})

		const result = await new PlateLookup(caches, sources).run(plate)

		expect(result).toMatchObject({ carImage: null })
		expect(sources.calls).not.toContain('image')
	})

	it('when the car image search fails, still returns the lookup result', async () => {
		const sources = stubSources({
			findCarImage: async () => {
				throw new Error('Wikipedia is down')
			}
		})

		const result = await new PlateLookup(caches, sources).run(plate)

		expect(result).toMatchObject({ vehicleMake: 'AUDI', carImage: null })
	})

	it('when a fresh result is cached, returns it without calling any source', async () => {
		const sources = stubSources()
		await caches.results.set(plate, { vehicleMake: 'CACHED' })

		const result: unknown = await new PlateLookup(caches, sources).run(
			plate
		)

		expect(result).toEqual({
			vehicleMake: 'CACHED',
			accidents: { status: 'none' }
		})
		expect(sources.calls).toEqual([])
	})

	it('when cache is empty, stores the fresh result for the next request', async () => {
		const sources = stubSources()
		const lookup = new PlateLookup(caches, sources)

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

		const result = await new PlateLookup(caches, sources).run(plate)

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

		const result = await new PlateLookup(caches, sources).run(plate)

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

		await new PlateLookup(caches, sources).run(plate)

		expect(await caches.results.get(plate)).toBeNull()
	})

	it('when the vehicle source reports an error, does not cache the result', async () => {
		const sources = stubSources({
			fetchVehicle: async () => ({ error: 'Automation worker failed' })
		})

		await new PlateLookup(caches, sources).run(plate)

		expect(await caches.results.get(plate)).toBeNull()
	})

	it('includes the insurer contacts and policy numbers', async () => {
		const contact = {
			phone: '+370 5 249 1911',
			email: 'info@ergo.lt',
			website: 'https://www.ergo.lt',
			address: 'Vilnius'
		}
		const sources = stubSources({
			fetchInsurance: async () => ({
				success: true,
				vin: VIN,
				insurer: 'ERGO',
				policy: 'AKA 1',
				contractNo: '300 1',
				insurerContact: contact
			})
		})

		const result = await new PlateLookup(caches, sources).run(plate)

		expect(result.insurance).toMatchObject({
			policyNo: 'AKA 1',
			contractNo: '300 1',
			contact
		})
	})

	it('when the registry fails, takes make and model from the CAB policy', async () => {
		let imageQuery: unknown[] = []
		const sources = stubSources({
			fetchInsurance: async () => ({
				success: true,
				vin: VIN,
				insurer: 'ERGO',
				vehicleBrand: 'MERCEDES BENZ',
				vehicleModel: 'GLA 200'
			}),
			fetchVehicle: async () => ({ error: 'Automation worker failed' }),
			findCarImage: async (make, model) => {
				imageQuery = [make, model]
				return null
			}
		})

		const result = await new PlateLookup(caches, sources).run(plate)

		expect(result).toMatchObject({
			vehicleMake: 'MERCEDES BENZ',
			vehicleCommercialName: 'GLA 200'
		})
		expect(imageQuery).toEqual(['MERCEDES BENZ', 'GLA 200'])
	})

	describe('accident history', () => {
		const history = {
			known: true,
			count: 2,
			knownFrom: '2021-10-25',
			years: 5,
			firstInsuredInLt: null
		}

		it('attaches the accident status for the VIN', async () => {
			let askedVin = ''
			const sources = stubSources({
				accidentStatus: async (vin) => {
					askedVin = vin
					return { status: 'done', accidents: history }
				}
			})

			const result = await new PlateLookup(caches, sources).run(plate)

			expect(askedVin).toBe(VIN)
			expect(result.accidents).toEqual({
				status: 'done',
				accidents: history
			})
		})

		it('shows an accident result checked after the lookup was cached', async () => {
			let checked = false
			const sources = stubSources({
				accidentStatus: async () =>
					checked
						? { status: 'done', accidents: history }
						: { status: 'none' }
			})
			const lookup = new PlateLookup(caches, sources)

			await lookup.run(plate)
			checked = true
			const second = await lookup.run(plate)

			expect(second.accidents).toEqual({
				status: 'done',
				accidents: history
			})
			expect(sources.calls.filter((c) => c === 'insurance')).toHaveLength(
				1
			)
		})

		it('when the accident status cannot be read, reports it as not checked', async () => {
			const sources = stubSources({
				accidentStatus: async () => {
					throw new Error('disk error')
				}
			})

			const result = await new PlateLookup(caches, sources).run(plate)

			expect(result).toMatchObject({
				vehicleMake: 'AUDI',
				accidents: { status: 'none' }
			})
		})

		it('remembers the VIN of a looked-up plate for later accident checks', async () => {
			const lookup = new PlateLookup(caches, stubSources())

			expect(await lookup.knownVin(plate)).toBeNull()
			await lookup.run(plate)
			expect(await lookup.knownVin(plate)).toBe(VIN)
		})
	})

	describe('without a current policy', () => {
		const pastPolicy = {
			success: true,
			plate: 'HUD898',
			vin: VIN,
			insurer: 'BTA',
			insurerLogo: 'https://cab.lt/bta.svg'
		}

		it('takes the VIN from a policy valid at an earlier date', async () => {
			const queriedDays: number[] = []
			let registryVin = ''
			const sources = stubSources({
				fetchInsurance: async (_, at) => {
					if (!at)
						throw new PolicyNotFoundError(
							'No insurance policy found'
						)
					const days = Math.round(
						(Date.now() - at.getTime()) / DAY_MS
					)
					queriedDays.push(days)
					if (days < 365)
						throw new PolicyNotFoundError(
							'No insurance policy found'
						)
					return pastPolicy
				},
				fetchVehicle: async (request) => {
					registryVin = request.vin
					return { vehicleMake: 'AUDI' }
				}
			})

			const result = await new PlateLookup(caches, sources).run(plate)

			expect(queriedDays).toEqual([90, 365])
			expect(registryVin).toBe(VIN)
			expect(result).toMatchObject({
				vin: VIN,
				insurance: {
					found: false,
					lastKnown: {
						insurerName: 'BTA',
						logo: 'https://cab.lt/bta.svg'
					}
				}
			})
		})

		it('when CAB rejects the query, does not probe earlier dates', async () => {
			let queries = 0
			const sources = stubSources({
				fetchInsurance: async () => {
					queries += 1
					throw new Error(
						'the same host is quering for the same car more than 6 times a day'
					)
				}
			})

			await new PlateLookup(caches, sources).run(plate)

			expect(queries).toBe(1)
		})

		it('reuses a remembered VIN without probing earlier dates', async () => {
			let queries = 0
			const sources = stubSources({
				fetchInsurance: async () => {
					queries += 1
					throw new PolicyNotFoundError('No insurance policy found')
				}
			})
			await caches.vins.set(plate, {
				vin: VIN,
				insurerName: 'BTA',
				logo: null,
				asOf: '2025-01-01T00:00:00.000Z'
			})

			const result = await new PlateLookup(caches, sources).run(plate)

			expect(queries).toBe(1)
			expect(result).toMatchObject({
				vehicleMake: 'AUDI',
				insurance: {
					checked: true,
					lastKnown: {
						insurerName: 'BTA',
						asOf: '2025-01-01T00:00:00.000Z'
					}
				}
			})
		})

		it('when no earlier policy exists either, skips probing for a day', async () => {
			let queries = 0
			const sources = stubSources({
				fetchInsurance: async () => {
					queries += 1
					throw new PolicyNotFoundError('No insurance policy found')
				}
			})
			const lookup = new PlateLookup(caches, sources)

			await lookup.run(plate)
			await lookup.run(plate)

			// 1 current + 3 probes, then only the current query on the retry
			expect(queries).toBe(5)
		})

		it('when CAB rejects the query, uses the remembered VIN but does not cache the result', async () => {
			const sources = stubSources({
				fetchInsurance: async () => {
					throw new Error(
						'the same host is quering for the same car more than 6 times a day'
					)
				}
			})
			await caches.vins.set(plate, {
				vin: VIN,
				insurerName: 'BTA',
				logo: null,
				asOf: '2025-01-01T00:00:00.000Z'
			})

			const result = await new PlateLookup(caches, sources).run(plate)

			expect(result).toMatchObject({
				vehicleMake: 'AUDI',
				insurance: { checked: false, lastKnown: { insurerName: 'BTA' } }
			})
			expect(await caches.results.get(plate)).toBeNull()
		})
	})
})

describe('PlateLookup.knownVehicle', () => {
	let directory: string
	let caches: LookupCaches

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), 'plate-lookup-'))
		caches = {
			results: new PlateCache(directory, DAY_MS),
			vins: new PlateCache(join(directory, 'vin'), 365 * DAY_MS)
		}
	})

	afterEach(async () => {
		await rm(directory, { recursive: true, force: true })
	})

	const writeResultAgedMs = async (ageMs: number, data: unknown) => {
		const cachedAt = new Date(Date.now() - ageMs).toISOString()
		await Bun.write(
			join(directory, 'HUD898.json'),
			JSON.stringify({ cachedAt, data })
		)
	}

	it('when the plate was never looked up, returns null', async () => {
		const lookup = new PlateLookup(caches, stubSources())
		expect(await lookup.knownVehicle(plate)).toBeNull()
	})

	it('returns make, model and photo from the cached result', async () => {
		const lookup = new PlateLookup(caches, stubSources())
		await lookup.run(plate)
		expect(await lookup.knownVehicle(plate)).toEqual({
			make: 'AUDI',
			model: 'A4',
			imageUrl: 'https://wiki.test/a4.jpg'
		})
	})

	it('when the cached result is expired, still returns the vehicle', async () => {
		await writeResultAgedMs(30 * DAY_MS, { vehicleMake: 'BMW' })
		const lookup = new PlateLookup(caches, stubSources())
		expect(await lookup.knownVehicle(plate)).toEqual({
			make: 'BMW',
			model: null,
			imageUrl: null
		})
	})

	it('when the cached model is a Regitra dash, returns no model', async () => {
		await writeResultAgedMs(0, {
			vehicleMake: 'KRONE',
			vehicleCommercialName: '-'
		})
		const lookup = new PlateLookup(caches, stubSources())
		expect(await lookup.knownVehicle(plate)).toMatchObject({ model: null })
	})

	it('when the cached result has no make, returns null', async () => {
		await writeResultAgedMs(0, { vehicleMake: null })
		const lookup = new PlateLookup(caches, stubSources())
		expect(await lookup.knownVehicle(plate)).toBeNull()
	})

	it('does not query any source', async () => {
		const sources = stubSources()
		await new PlateLookup(caches, sources).knownVehicle(plate)
		expect(sources.calls).toEqual([])
	})
})

describe('PlateLookup.knownPlates', () => {
	let directory: string
	let caches: LookupCaches

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), 'plate-lookup-'))
		caches = {
			results: new PlateCache(directory, DAY_MS),
			vins: new PlateCache(join(directory, 'vin'), 365 * DAY_MS)
		}
	})

	afterEach(async () => {
		await rm(directory, { recursive: true, force: true })
	})

	const knownPlateNames = async () => {
		const known = await new PlateLookup(caches, stubSources()).knownPlates()
		return known.map(({ plate }) => plate.toString())
	}

	it('when nothing was looked up, returns no plates', async () => {
		expect(await knownPlateNames()).toEqual([])
	})

	it('returns plates whose cached result names a vehicle', async () => {
		await caches.results.set(plate, { vehicleMake: 'BMW' })
		expect(await knownPlateNames()).toEqual(['HUD898'])
	})

	it('skips plates whose cached result has no vehicle', async () => {
		await caches.results.set(plate, { vehicleMake: null })
		expect(await knownPlateNames()).toEqual([])
	})

	it('returns the update time of the cached result', async () => {
		await caches.results.set(plate, {
			vehicleMake: 'BMW',
			updatedAt: '2026-11-30T02:44:18.573Z'
		})
		const [known] = await new PlateLookup(
			caches,
			stubSources()
		).knownPlates()
		expect(known!.updatedAt).toBe('2026-11-30T02:44:18.573Z')
	})

	it('does not query any source', async () => {
		await caches.results.set(plate, { vehicleMake: 'BMW' })
		const sources = stubSources()
		await new PlateLookup(caches, sources).knownPlates()
		expect(sources.calls).toEqual([])
	})
})

describe('PlateLookup car image query', () => {
	let directory: string
	let caches: LookupCaches

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), 'plate-lookup-'))
		caches = {
			results: new PlateCache(directory, DAY_MS),
			vins: new PlateCache(join(directory, 'vin'), 365 * DAY_MS)
		}
	})

	afterEach(async () => {
		await rm(directory, { recursive: true, force: true })
	})

	const imageQueryFor = async (overrides: Partial<LookupSources>) => {
		let query: unknown[] = []
		const sources = stubSources({
			...overrides,
			findCarImage: async (make, model, year) => {
				query = [make, model, year]
				return null
			}
		})
		await new PlateLookup(caches, sources).run(plate)
		return query
	}

	it('prefers the decoded model line over the Regitra trim name', async () => {
		const query = await imageQueryFor({
			decodeVin: async () => ({
				vehicle: { year: 2010, model: '5 Series' }
			})
		})
		expect(query[1]).toBe('5 Series')
	})

	it('without a decoded year, uses the Regitra production year', async () => {
		const query = await imageQueryFor({
			decodeVin: async () => null,
			fetchVehicle: async () => ({
				vehicleMake: 'AUDI',
				yearProduced: 2009
			})
		})
		expect(query[2]).toEqual({ year: 2009, kind: 'production' })
	})

	it('without a production year, uses the first registration year', async () => {
		const query = await imageQueryFor({
			decodeVin: async () => null,
			fetchVehicle: async () => ({
				vehicleMake: 'AUDI',
				firstRegDate: '2012-03-04'
			})
		})
		expect(query[2]).toEqual({ year: 2012, kind: 'production' })
	})

	it('without any registry date, falls back to the VIN model-year code', async () => {
		const query = await imageQueryFor({
			decodeVin: async () => null,
			fetchVehicle: async () => ({ vehicleMake: 'AUDI' })
		})
		expect(query[2]).toEqual({ year: 2011, kind: 'model' })
	})
})
