import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PlateCache } from './plate-cache'
import { PlateNumber } from './plate-number'

const DAY_MS = 24 * 60 * 60 * 1000

const plate = PlateNumber.tryParse('HUD898')!

describe('PlateCache', () => {
	let directory: string
	let cache: PlateCache

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), 'plate-cache-'))
		cache = new PlateCache(directory, DAY_MS)
	})

	afterEach(async () => {
		await rm(directory, { recursive: true, force: true })
	})

	const writeEntryAgedMs = async (ageMs: number, data: unknown) => {
		const cachedAt = new Date(Date.now() - ageMs).toISOString()
		await Bun.write(
			join(directory, 'HUD898.json'),
			JSON.stringify({ cachedAt, data })
		)
	}

	it('when nothing was cached, get returns null', async () => {
		expect(await cache.get(plate)).toBeNull()
	})

	it('when set then get, returns the stored data', async () => {
		await cache.set(plate, { vehicleMake: 'AUDI' })
		expect(await cache.get(plate)).toEqual({ vehicleMake: 'AUDI' })
	})

	it('stores the entry as JSON in a file named after the plate', async () => {
		await cache.set(plate, { vehicleMake: 'AUDI' })
		const entry = await Bun.file(join(directory, 'HUD898.json')).json()
		expect(entry.data).toEqual({ vehicleMake: 'AUDI' })
		expect(new Date(entry.cachedAt).getTime()).not.toBeNaN()
	})

	it('when the entry is 23h old, get returns the data', async () => {
		await writeEntryAgedMs(23 * 60 * 60 * 1000, { vehicleMake: 'AUDI' })
		expect(await cache.get(plate)).toEqual({ vehicleMake: 'AUDI' })
	})

	it('when the entry is 25h old, get returns null', async () => {
		await writeEntryAgedMs(25 * 60 * 60 * 1000, { vehicleMake: 'AUDI' })
		expect(await cache.get(plate)).toBeNull()
	})

	it('when an expired entry is set again, get returns the fresh data', async () => {
		await writeEntryAgedMs(25 * 60 * 60 * 1000, { vehicleMake: 'OLD' })
		await cache.set(plate, { vehicleMake: 'FRESH' })
		expect(await cache.get(plate)).toEqual({ vehicleMake: 'FRESH' })
	})

	it('when the cache file is corrupted, get returns null', async () => {
		await Bun.write(join(directory, 'HUD898.json'), 'not-json{{')
		expect(await cache.get(plate)).toBeNull()
	})
})

describe('PlateCache.getIgnoringExpiry', () => {
	let directory: string
	let cache: PlateCache

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), 'plate-cache-'))
		cache = new PlateCache(directory, DAY_MS)
	})

	afterEach(async () => {
		await rm(directory, { recursive: true, force: true })
	})

	it('when nothing was cached, returns null', async () => {
		expect(await cache.getIgnoringExpiry(plate)).toBeNull()
	})

	it('when the entry is expired, still returns the data', async () => {
		const cachedAt = new Date(Date.now() - 400 * DAY_MS).toISOString()
		await Bun.write(
			join(directory, 'HUD898.json'),
			JSON.stringify({ cachedAt, data: { vehicleMake: 'AUDI' } })
		)
		expect(await cache.getIgnoringExpiry(plate)).toEqual({
			vehicleMake: 'AUDI'
		})
	})

	it('when the cache file is corrupted, returns null', async () => {
		await Bun.write(join(directory, 'HUD898.json'), 'not-json{{')
		expect(await cache.getIgnoringExpiry(plate)).toBeNull()
	})
})
