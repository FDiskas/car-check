import { describe, expect, it } from 'bun:test'
import { modelYearFromVin } from './vin-model-year'

const today = new Date('2026-11-30')

describe('modelYearFromVin', () => {
	it('decodes a digit code from the 2001–2009 range', () => {
		expect(modelYearFromVin('JF1BE9LR52G020574', today)).toBe(2002)
	})

	it('decodes a letter code to its most recent cycle', () => {
		expect(modelYearFromVin('WBANV1C59AC158256', today)).toBe(2010)
	})

	it("accepts next year's model year", () => {
		expect(modelYearFromVin('1HGCM8263VA000000', today)).toBe(2027)
	})

	it('when the code would be two years ahead, falls back a cycle', () => {
		expect(modelYearFromVin('1HGCM8263WA000000', today)).toBe(1998)
	})

	it('when the 10th character is not a year code, returns null', () => {
		expect(modelYearFromVin('WBAVJ910709C53804', today)).toBeNull()
	})

	it('when the VIN is not 17 characters, returns null', () => {
		expect(modelYearFromVin('JF1BE9LR52G', today)).toBeNull()
	})

	it('reads lower-case VINs', () => {
		expect(modelYearFromVin('jf1be9lr52g020574', today)).toBe(2002)
	})
})
