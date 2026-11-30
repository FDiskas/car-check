// prettier-ignore
const TRANSLITERATION: Record<string, number> = {
	A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
	J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
	S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9
}
const POSITION_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2]
const CHECK_DIGIT_POSITION = 8
const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/

const charValue = (char: string): number =>
	TRANSLITERATION[char] ?? Number(char)

/**
 * The 9th-position check digit is mandatory for the North American market
 * only, so a valid one hints that NHTSA has data for the VIN.
 */
export function hasValidCheckDigit(vin: string): boolean {
	const normalized = vin.toUpperCase()
	if (!VIN_PATTERN.test(normalized)) return false

	const sum = [...normalized].reduce(
		(total, char, index) =>
			total + charValue(char) * POSITION_WEIGHTS[index]!,
		0
	)
	const remainder = sum % 11
	const expected = remainder === 10 ? 'X' : String(remainder)
	return normalized[CHECK_DIGIT_POSITION] === expected
}
