const NHTSA_API = 'https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues'

/** Subset of NHTSA vPIC's flat answer; empty strings mean "no data" */
export type NhtsaValues = Record<string, string | undefined>

/** Same shape as the auto.dev fields the UI and image search read */
export type DecodedVin = {
	source: string
	vin: string
	make: string | null
	model: string | null
	trim: string | null
	engine: string | null
	transmission: string | null
	drive: string | null
	type: string | null
	body: string | null
	origin: string | null
	years: number[]
	vehicle: {
		vin: string
		year: number | null
		make: string | null
		model: string | null
		manufacturer: string | null
	}
}

const present = (value: string | undefined): string | null =>
	value?.trim() || null

const joined = (...parts: (string | null)[]): string | null =>
	parts.filter(Boolean).join(' ') || null

const titleCase = (value: string | null): string | null =>
	value?.toLowerCase().replace(/\b\p{L}/gu, (char) => char.toUpperCase()) ??
	null

/**
 * BMW reports the model line as Series ("5-Series") and the variant as Model
 * ("528i"); Wikipedia names articles after the line.
 */
const modelLine = (values: NhtsaValues): string | null => {
	const series = present(values.Series)
	if (series && /series|class/i.test(series)) return series.replace('-', ' ')
	return present(values.Model)
}

const engineDescription = (values: NhtsaValues): string | null => {
	const litres = present(values.DisplacementL)
	const cylinders = present(values.EngineCylinders)
	const horsepower = present(values.EngineHP)
	return joined(
		litres && `${Number(litres).toFixed(1)}L`,
		cylinders && `${cylinders} cyl`,
		horsepower && `${Math.round(Number(horsepower))}hp`
	)
}

/** Null when NHTSA doesn't know the model, as for most European-market cars */
export const fromNhtsaValues = (values: NhtsaValues): DecodedVin | null => {
	const model = modelLine(values)
	if (!model) return null

	const vin = present(values.VIN) ?? ''
	const make = present(values.Make)
	const year = Number(values.ModelYear) || null
	const speeds = present(values.TransmissionSpeeds)
	return {
		source: 'NHTSA vPIC',
		vin,
		make,
		model,
		trim: joined(present(values.Trim), present(values.Trim2)),
		engine: engineDescription(values),
		transmission: joined(
			speeds && `${speeds}-Speed`,
			present(values.TransmissionStyle)
		),
		drive: present(values.DriveType),
		type: titleCase(present(values.VehicleType)),
		body: present(values.BodyClass),
		origin: titleCase(present(values.PlantCountry)),
		years: year ? [year] : [],
		vehicle: {
			vin,
			year,
			make,
			model,
			manufacturer: present(values.Manufacturer)
		}
	}
}

export const decodeWithNhtsa = async (
	vin: string
): Promise<DecodedVin | null> => {
	const response = await fetch(
		`${NHTSA_API}/${encodeURIComponent(vin)}?format=json`
	)
	if (!response.ok)
		throw new Error(`NHTSA VIN decode failed: ${response.status}`)

	const json: any = await response.json()
	const values: NhtsaValues | undefined = json.Results?.[0]
	return values ? fromNhtsaValues(values) : null
}
