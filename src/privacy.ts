const VIN_TOKEN = /(?<![A-Za-z0-9])[A-HJ-NPR-Z0-9]{17}(?![A-Za-z0-9])/g
// Only the manufacturer code stays: the rest identifies one physical car
const VISIBLE_VIN_CHARS = 3

export function maskVin(vin: string): string {
	return (
		vin.slice(0, VISIBLE_VIN_CHARS) +
		'*'.repeat(Math.max(0, vin.length - VISIBLE_VIN_CHARS))
	)
}

const maskVinsInText = (text: string): string =>
	text.replace(VIN_TOKEN, (token) =>
		/\d/.test(token) ? maskVin(token) : token
	)

/**
 * Masks every VIN in a JSON-like value, wherever the registries put it
 * (`vin`, the decoder's `vehicle.vin`, error details). Full VINs stay on the
 * server: lookups and accident checks look them up by plate.
 */
export function redactVins<T>(value: T): T {
	if (typeof value === 'string') return maskVinsInText(value) as T
	if (Array.isArray(value)) return value.map(redactVins) as T
	if (value && typeof value === 'object') {
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [key, redactVins(item)])
		) as T
	}
	return value
}
