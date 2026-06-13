import { describe, expect, it } from 'bun:test'
import { PlateNumber } from './plate-number'

describe('PlateNumber.tryParse', () => {
	it('when given "HUD898", returns plate "HUD898"', () => {
		expect(PlateNumber.tryParse('HUD898')?.toString()).toBe('HUD898')
	})

	it('when given lowercase with spaces "hud 898", normalizes to "HUD898"', () => {
		expect(PlateNumber.tryParse('hud 898')?.toString()).toBe('HUD898')
	})

	it('when given dashed "ev-1234", normalizes to "EV1234"', () => {
		expect(PlateNumber.tryParse('ev-1234')?.toString()).toBe('EV1234')
	})

	it.each(['T12345', 'P12345', '123AB', 'AB123', 'H1234', 'H12345', '123456'])(
		'when given valid format "%s", parses it',
		(raw) => {
			expect(PlateNumber.tryParse(raw)?.toString()).toBe(raw)
		}
	)

	it('when given empty string, returns null', () => {
		expect(PlateNumber.tryParse('')).toBeNull()
	})

	it('when given too-long input "ABCD1234", returns null', () => {
		expect(PlateNumber.tryParse('ABCD1234')).toBeNull()
	})

	it('when given path traversal "../etc", returns null', () => {
		expect(PlateNumber.tryParse('../etc')).toBeNull()
	})

	it('when given a file-looking name "index.tsx", returns null', () => {
		expect(PlateNumber.tryParse('index.tsx')).toBeNull()
	})
})
