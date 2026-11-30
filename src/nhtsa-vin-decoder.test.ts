import { describe, expect, it } from 'bun:test'
import { fromNhtsaValues } from './nhtsa-vin-decoder'

const BMW_528I = {
	VIN: 'WBANV1C59AC158256',
	Make: 'BMW',
	Manufacturer: 'BMW AG',
	Model: '528i',
	Series: '5-Series',
	Trim: 'xDrive',
	ModelYear: '2010',
	DisplacementL: '3.0',
	EngineCylinders: '6',
	EngineHP: '230',
	DriveType: 'AWD/All-Wheel Drive',
	VehicleType: 'PASSENGER CAR',
	BodyClass: 'Sedan/Saloon',
	PlantCountry: 'GERMANY',
	TransmissionStyle: '',
	TransmissionSpeeds: ''
}

describe('fromNhtsaValues', () => {
	it('reads the model year into vehicle.year', () => {
		expect(fromNhtsaValues(BMW_528I)!.vehicle.year).toBe(2010)
	})

	it('uses a "Series" line as the model, as Wikipedia names it', () => {
		expect(fromNhtsaValues(BMW_528I)!.vehicle.model).toBe('5 Series')
	})

	it('uses Model when Series is a trim level', () => {
		const decoded = fromNhtsaValues({
			...BMW_528I,
			Make: 'TOYOTA',
			Model: 'Camry',
			Series: 'SE'
		})
		expect(decoded!.vehicle.model).toBe('Camry')
	})

	it('describes the engine from displacement, cylinders and power', () => {
		expect(fromNhtsaValues(BMW_528I)!.engine).toBe('3.0L 6 cyl 230hp')
	})

	it('without engine data, leaves the engine empty', () => {
		const decoded = fromNhtsaValues({
			...BMW_528I,
			DisplacementL: '',
			EngineCylinders: '',
			EngineHP: ''
		})
		expect(decoded!.engine).toBeNull()
	})

	it('combines transmission speeds and style', () => {
		const decoded = fromNhtsaValues({
			...BMW_528I,
			TransmissionStyle: 'Automatic',
			TransmissionSpeeds: '6'
		})
		expect(decoded!.transmission).toBe('6-Speed Automatic')
	})

	it('title-cases the upper-case type and origin', () => {
		const decoded = fromNhtsaValues(BMW_528I)!
		expect([decoded.type, decoded.origin]).toEqual([
			'Passenger Car',
			'Germany'
		])
	})

	it('marks NHTSA as the source', () => {
		expect(fromNhtsaValues(BMW_528I)!.source).toBe('NHTSA vPIC')
	})

	it('when NHTSA knows no model, returns null', () => {
		expect(
			fromNhtsaValues({
				Make: 'SUBARU',
				Model: '',
				Series: '',
				ModelYear: '2002'
			})
		).toBeNull()
	})
})
