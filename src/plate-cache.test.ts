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

	it('keys lists the stored keys', async () => {
		await cache.set(plate, {})
		await cache.set(PlateNumber.tryParse('KNS754')!, {})
		expect((await cache.keys()).sort()).toEqual(['HUD898', 'KNS754'])
	})

	it('keys includes expired entries', async () => {
		await writeEntryAgedMs(400 * DAY_MS, {})
		expect(await cache.keys()).toEqual(['HUD898'])
	})

	it('keys skips files and folders that are not cache entries', async () => {
		await Bun.write(join(directory, 'accident-queue.json'), '[]')
		await Bun.write(join(directory, 'vin', 'HUD898.json'), '{}')
		expect(await cache.keys()).toEqual([])
	})

	it('when the cache folder does not exist yet, keys is empty', async () => {
		const missing = new PlateCache(join(directory, 'missing'), DAY_MS)
		expect(await missing.keys()).toEqual([])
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

	it('purgeExpired deletes expired and unreadable entries and keeps fresh ones', async () => {
		await writeEntryAgedMs(2 * DAY_MS, { old: true })
		await cache.set(PlateNumber.tryParse('KNS754')!, { fresh: true })
		await Bun.write(join(directory, 'BAD111.json'), 'not json')

		expect(await cache.purgeExpired()).toBe(2)
		expect(await cache.keys()).toEqual(['KNS754'])
	})

	it('purgeExpired leaves files that are not cache entries alone', async () => {
		await Bun.write(join(directory, 'accident-queue.json'), '{}')
		await cache.purgeExpired()
		expect(
			await Bun.file(join(directory, 'accident-queue.json')).exists()
		).toBe(true)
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
