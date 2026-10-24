import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AccidentChecker } from './accident-checker'
import { DailyLimitError } from './insurance-client'
import { PlateCache } from './plate-cache'
import type { AccidentHistory } from './plate-lookup'

const DAY_MS = 24 * 60 * 60 * 1000
const VIN_A = 'WBANV1C59AC158256'
const VIN_B = 'W1N4N8HB4TJ847876'

const history: AccidentHistory = {
	known: true,
	count: 1,
	knownFrom: '2026-08-21',
	years: 5,
	firstInsuredInLt: '2026-08-21'
}

describe('AccidentChecker', () => {
	let directory: string
	let stateFile: string
	let cache: PlateCache
	let queried: string[]
	let limited: boolean

	const checker = () =>
		new AccidentChecker(cache, stateFile, async (vin) => {
			queried.push(vin)
			if (limited) throw new DailyLimitError('limit')
			return history
		})

	const expireBlock = async () => {
		const state = await Bun.file(stateFile).json()
		state.blockedUntil = new Date(Date.now() - 1000).toISOString()
		await Bun.write(stateFile, JSON.stringify(state))
	}

	beforeEach(async () => {
		directory = await mkdtemp(join(tmpdir(), 'accident-checker-'))
		stateFile = join(directory, 'queue.json')
		cache = new PlateCache(join(directory, 'accidents'), 30 * DAY_MS)
		queried = []
		limited = false
	})

	afterEach(async () => {
		await rm(directory, { recursive: true, force: true })
	})

	it('checks CAB on request and caches the result', async () => {
		const result = await checker().check(VIN_A.toLowerCase())
		const again = await checker().check(VIN_A)

		expect(result).toEqual({ status: 'done', accidents: history })
		expect(again).toEqual(result)
		expect(queried).toEqual([VIN_A])
	})

	it('reports status from the cache without querying CAB', async () => {
		expect(await checker().status(VIN_A)).toEqual({ status: 'none' })

		await checker().check(VIN_A)
		queried = []

		expect(await checker().status(VIN_A)).toEqual({
			status: 'done',
			accidents: history
		})
		expect(queried).toEqual([])
	})

	it('when the daily limit is reached, queues the VIN and stops querying CAB', async () => {
		limited = true

		const first = await checker().check(VIN_A)
		const second = await checker().check(VIN_B)

		expect(first.status).toBe('queued')
		expect(second.status).toBe('queued')
		expect(queried).toEqual([VIN_A])
		expect((await checker().status(VIN_B)).status).toBe('queued')
	})

	it('queues the same VIN only once', async () => {
		limited = true

		const first = await checker().check(VIN_A)
		const second = await checker().check(VIN_A)

		expect(second).toEqual(first)
		expect((await Bun.file(stateFile).json()).queue).toHaveLength(1)
	})

	it('does not process the queue while blocked', async () => {
		limited = true
		await checker().check(VIN_A)
		limited = false
		queried = []

		await checker().processQueue()

		expect(queried).toEqual([])
	})

	it('once the block expires, processes queued VINs and caches them', async () => {
		limited = true
		await checker().check(VIN_A)
		await checker().check(VIN_B)
		limited = false
		await expireBlock()

		await checker().processQueue()

		expect(await checker().status(VIN_A)).toEqual({
			status: 'done',
			accidents: history
		})
		expect(await checker().status(VIN_B)).toEqual({
			status: 'done',
			accidents: history
		})
		expect((await Bun.file(stateFile).json()).queue).toEqual([])
	})

	it('when the limit is hit again while processing, keeps the rest queued', async () => {
		limited = true
		await checker().check(VIN_A)
		await checker().check(VIN_B)
		await expireBlock()
		queried = []

		await checker().processQueue()

		expect(queried).toEqual([VIN_A])
		expect((await checker().status(VIN_A)).status).toBe('queued')
		expect((await checker().status(VIN_B)).status).toBe('queued')
	})

	it('drops a queued VIN after repeated non-limit failures', async () => {
		limited = true
		await checker().check(VIN_A)
		await expireBlock()
		const failing = new AccidentChecker(cache, stateFile, async () => {
			throw new Error('CAB accident check failed (code -5)')
		})

		for (let i = 0; i < 3; i++) await failing.processQueue()

		expect(await checker().status(VIN_A)).toEqual({ status: 'none' })
	})

	it('throws errors other than the daily limit', async () => {
		const failing = new AccidentChecker(cache, stateFile, async () => {
			throw new Error('CAB accident check failed (code -5)')
		})

		expect(failing.check(VIN_A)).rejects.toThrow(
			'CAB accident check failed (code -5)'
		)
	})

	it('rejects malformed VINs without querying CAB', async () => {
		expect(checker().check('NOT-A-VIN')).rejects.toThrow('Invalid VIN')
		expect(queried).toEqual([])
	})
})
