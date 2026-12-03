import { afterEach, describe, expect, it } from 'bun:test'
import {
	DailyLimitError,
	fetchAccidentHistory,
	fetchInsurance,
	PolicyNotFoundError
} from './insurance-client'
import { PlateNumber } from './plate-number'

const plate = PlateNumber.tryParse('KNS754')!
const yearsAgo = (years: number, extraDays = 0) => {
	const date = new Date()
	date.setFullYear(date.getFullYear() - years)
	date.setDate(date.getDate() + extraDays)
	return date.toISOString().slice(0, 10)
}
const originalFetch = globalThis.fetch

const stubCab = (ajaxResponse: unknown) => {
	const bodies: URLSearchParams[] = []
	globalThis.fetch = (async (url: string, init?: RequestInit) => {
		if (!String(url).includes('admin-ajax.php')) {
			return new Response(
				'<script>var dropParam = {"nonce":"abc123"};</script>'
			)
		}
		bodies.push(init!.body as URLSearchParams)
		return Response.json(ajaxResponse)
	}) as typeof fetch
	return bodies
}

describe('fetchInsurance', () => {
	afterEach(() => {
		globalThis.fetch = originalFetch
	})

	it('returns insurer and VIN when a policy is found', async () => {
		stubCab({
			data: {
				main: {
					policyNo: 'P-1',
					vehicleVIN: 'WBANV1C59AC158256',
					insurerName: 'ADB GJENSIDIGE',
					logo: 'https://cab.lt/g.svg'
				}
			}
		})

		const result = await fetchInsurance(plate)

		expect(result).toMatchObject({
			success: true,
			plate: 'KNS754',
			vin: 'WBANV1C59AC158256',
			insurer: 'ADB GJENSIDIGE'
		})
	})

	it('returns the insurer contacts, policy numbers and vehicle identity', async () => {
		stubCab({
			data: {
				main: {
					policyNo: 'AKA 4589709',
					contractNo: '300 4053902',
					vehicleBrand: 'MERCEDES BENZ',
					vehicleModel: 'GLA 200',
					vehicleType: 'CAR',
					insurerName: 'ADB COMPENSA VIENNA INSURANCE GROUP'
				},
				subject: [
					{
						type: 'D',
						address1: 'Ukmergės g. 280',
						address2: 'LT-06115, Vilnius',
						phone: '19111, +[370] (5) 249 1911',
						email: 'info@compensa.lt',
						www: 'www.compensa.lt'
					},
					{ type: 'B', email: 'biuras@cab.lt' }
				]
			}
		})

		const result = await fetchInsurance(plate)

		expect(result).toMatchObject({
			policy: 'AKA 4589709',
			contractNo: '300 4053902',
			vehicleBrand: 'MERCEDES BENZ',
			vehicleModel: 'GLA 200',
			insurerContact: {
				phone: '19111, +370 (5) 249 1911',
				email: 'info@compensa.lt',
				website: 'https://www.compensa.lt',
				address: 'Ukmergės g. 280, LT-06115, Vilnius'
			}
		})
	})

	it('asks CAB about the policy valid at the given moment', async () => {
		const bodies = stubCab({ data: { main: { policyNo: 'P-1' } } })

		await fetchInsurance(plate, new Date('2023-10-24T08:00:00Z'))

		expect(bodies[0]!.get('accidenttime')).toBe('202310240800')
		expect(bodies[0]!.get('nonce')).toBe('abc123')
	})

	it('when CAB rejects the query, throws its exact error message', async () => {
		stubCab({
			data: {
				main: {
					code: '3',
					error: 'the same host is quering for the same car more than 6 times a day'
				}
			}
		})

		const rejection = expect(fetchInsurance(plate)).rejects
		await rejection.toThrow(
			'the same host is quering for the same car more than 6 times a day'
		)
		await rejection.not.toBeInstanceOf(PolicyNotFoundError)
	})

	it('when CAB has no policy for the plate, throws PolicyNotFoundError', async () => {
		stubCab({ status: '1', data: { main: { result: 'NR' } } })

		const rejection = expect(fetchInsurance(plate)).rejects
		await rejection.toThrow('No insurance policy found for KNS754')
		await rejection.toBeInstanceOf(PolicyNotFoundError)
	})
})

describe('fetchAccidentHistory', () => {
	afterEach(() => {
		globalThis.fetch = originalFetch
	})

	it('returns the accident count and the period CAB knows about', async () => {
		const bodies = stubCab({
			status: '1',
			rsp: {
				vin: 'WBANV1C59AC158256',
				accidentCount: '2',
				knownFrom: yearsAgo(5, 1),
				dataForYears: '5'
			}
		})

		const history = await fetchAccidentHistory('WBANV1C59AC158256')

		expect(history).toEqual({
			known: true,
			count: 2,
			knownFrom: yearsAgo(5, 1),
			years: 5,
			firstInsuredInLt: null
		})
		expect(bodies[0]!.get('action')).toBe('handle_get_vin')
		expect(bodies[0]!.get('vin')).toBe('WBANV1C59AC158256')
	})

	it('when CAB has never seen the VIN, reports the count as unknown', async () => {
		stubCab({
			status: '1',
			rsp: {
				vin: 'WBANV1C59AC158256',
				accidentCount: '0',
				dataForYears: '5'
			}
		})

		const history = await fetchAccidentHistory('WBANV1C59AC158256')

		expect(history).toEqual({
			known: false,
			count: null,
			knownFrom: null,
			years: 5,
			firstInsuredInLt: null
		})
	})

	it('when CAB first saw the VIN inside the window, reports it as first insured in LT', async () => {
		stubCab({
			status: '1',
			rsp: {
				vin: 'W1N4N8HB4TJ847876',
				accidentCount: '1',
				knownFrom: yearsAgo(0, -60),
				dataForYears: '5'
			}
		})

		const history = await fetchAccidentHistory('W1N4N8HB4TJ847876')

		expect(history.firstInsuredInLt).toBe(yearsAgo(0, -60))
	})

	it('when CAB answers with an HTML page, throws a clear error', async () => {
		globalThis.fetch = (async () =>
			new Response(
				'<!DOCTYPE html><script>var dropParam = {"nonce":"abc123"};</script>'
			)) as unknown as typeof fetch

		await expect(fetchAccidentHistory('WBANV1C59AC158256')).rejects.toThrow(
			'CAB returned an unexpected (non-JSON) response'
		)
	})

	it('when the daily limit is reached, says so', async () => {
		stubCab({ status: '0', rsp: { code: '-6' } })

		const rejection = expect(
			fetchAccidentHistory('WBANV1C59AC158256')
		).rejects
		await rejection.toThrow(
			'CAB allows only 6 accident checks per day — try again tomorrow'
		)
		await rejection.toBeInstanceOf(DailyLimitError)
	})

	it('when CAB refuses the query for another reason, throws with its error code', async () => {
		stubCab({ status: '0', rsp: { code: '-5' } })

		expect(fetchAccidentHistory('WBANV1C59AC158256')).rejects.toThrow(
			'CAB accident check failed (code -5)'
		)
	})
})
