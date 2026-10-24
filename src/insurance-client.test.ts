import { afterEach, describe, expect, it } from 'bun:test'
import { fetchInsurance } from './insurance-client'
import { PlateNumber } from './plate-number'

const plate = PlateNumber.tryParse('KNS754')!
const originalFetch = globalThis.fetch

const stubCab = (ajaxResponse: unknown) => {
	globalThis.fetch = (async (url: string) =>
		String(url).includes('admin-ajax.php')
			? Response.json(ajaxResponse)
			: new Response(
					'<script>var dropParam = {"nonce":"abc123"};</script>'
				)) as typeof fetch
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

	it('when CAB rejects the query, throws its exact error message', async () => {
		stubCab({
			data: {
				main: {
					code: '3',
					error: 'the same host is quering for the same car more than 6 times a day'
				}
			}
		})

		expect(fetchInsurance(plate)).rejects.toThrow(
			'the same host is quering for the same car more than 6 times a day'
		)
	})

	it('when no policy and no error are returned, throws a not-found message', async () => {
		stubCab({ data: { main: {} } })

		expect(fetchInsurance(plate)).rejects.toThrow(
			'No insurance policy found for KNS754'
		)
	})
})
