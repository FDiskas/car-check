import { describe, expect, it } from 'bun:test'
import { hasValidCheckDigit } from './vin-check-digit'

describe('hasValidCheckDigit', () => {
	it('accepts a North American-market VIN', () => {
		expect(hasValidCheckDigit('WBANV1C59AC158256')).toBe(true)
	})

	it('accepts a check digit of X', () => {
		expect(hasValidCheckDigit('1M8GDM9AXKP042788')).toBe(true)
	})

	it('rejects a European VIN whose 9th character is not a check digit', () => {
		expect(hasValidCheckDigit('JF1BE9LR52G020574')).toBe(false)
	})

	it('rejects the ZZZ filler used by European makers', () => {
		expect(hasValidCheckDigit('WAUZZZ8K9BA123456')).toBe(false)
	})

	it('reads lower-case VINs', () => {
		expect(hasValidCheckDigit('wbanv1c59ac158256')).toBe(true)
	})

	it('rejects VINs with letters that VINs never use', () => {
		expect(hasValidCheckDigit('WBANV1C59OC158256')).toBe(false)
	})

	it('rejects VINs that are not 17 characters', () => {
		expect(hasValidCheckDigit('WBANV1C59AC15825')).toBe(false)
	})
})
