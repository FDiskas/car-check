import { describe, expect, it } from 'bun:test'
import { maskVin, redactVins } from './privacy'

const VIN = 'WBA5A5C50FD123456'

describe('maskVin', () => {
	it('keeps only the manufacturer and model codes', () => {
		expect(maskVin(VIN)).toBe('WBA5A5C5*********')
		expect(maskVin(VIN)).toHaveLength(VIN.length)
	})
})

describe('redactVins', () => {
	it('masks a VIN in any field, nested or in text', () => {
		const result = redactVins({
			vin: VIN,
			vinDecode: { vin: VIN, vehicle: { vin: VIN, year: 2015 } },
			list: [VIN],
			details: `no match for ${VIN}.`
		})
		expect(JSON.stringify(result)).not.toContain(VIN)
		expect(result.vinDecode.vehicle.year).toBe(2015)
		expect(result.vin).toBe('WBA5A5C5*********')
	})

	it('leaves plates, dates, numbers and null alone', () => {
		const value = {
			plate: 'HUD898',
			date: '2026-12-03T00:00:00.000Z',
			count: 3,
			none: null,
			word: 'INTERNATIONALCORP',
			photo: 'https://upload.wikimedia.org/BMW_5_Series_F10_front_20100101.jpg'
		}
		expect(redactVins(value)).toEqual(value)
	})
})
