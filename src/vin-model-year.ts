// 10th VIN character: A=1980 … Y=2000, 1=2001 … 9=2009, then the cycle repeats every 30 years
const MODEL_YEAR_CODES = 'ABCDEFGHJKLMNPRSTVWXY123456789'
const FIRST_CYCLE_YEAR = 1980
const CYCLE_YEARS = MODEL_YEAR_CODES.length
const VIN_LENGTH = 17
const MODEL_YEAR_POSITION = 9

/**
 * Model year from the VIN, taking the latest matching cycle that is not in the
 * future. European makers aren't obliged to encode it, so treat it as a hint.
 */
export function modelYearFromVin(
	vin: string,
	today = new Date()
): number | null {
	if (vin.length !== VIN_LENGTH) return null
	const code = vin.toUpperCase()[MODEL_YEAR_POSITION]!
	const index = MODEL_YEAR_CODES.indexOf(code)
	if (index < 0) return null

	// Next year's models go on sale this year
	const latestPossible = today.getFullYear() + 1
	const firstCycle = FIRST_CYCLE_YEAR + index
	const cyclesSince = Math.floor((latestPossible - firstCycle) / CYCLE_YEARS)
	return firstCycle + cyclesSince * CYCLE_YEARS
}
