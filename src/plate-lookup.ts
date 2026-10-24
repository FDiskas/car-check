import type { PlateCache } from './plate-cache'
import type { PlateNumber } from './plate-number'

export type InsuranceResult = {
	success?: boolean
	plate?: string
	vin?: string | null
	insurer?: string | null
	insurerLogo?: string | null
	[key: string]: unknown
}

export type VehicleRequest = {
	registrationNo: string
	vin: string
	plateNo: string
}

export type CarImage = {
	src: string
	pageUrl: string
}

export type LookupSources = {
	fetchInsurance(plate: PlateNumber): Promise<InsuranceResult>
	fetchVehicle(request: VehicleRequest): Promise<Record<string, unknown>>
	decodeVin(vin: string): Promise<unknown>
	findCarImage(
		make: string,
		model: string,
		year: string
	): Promise<CarImage | null>
}

export type PlateLookupResult = Record<string, unknown> & {
	insurance: {
		found: boolean
		insurerName: string | null
		logo: string | null
		error: string | null
	}
	vinDecode: unknown
	carImage: CarImage | null
	updatedAt: string
}

export class PlateLookup {
	constructor(
		private readonly cache: PlateCache,
		private readonly sources: LookupSources
	) {}

	async run(plate: PlateNumber): Promise<PlateLookupResult> {
		const cached = await this.cache.get(plate)
		if (cached) return cached as PlateLookupResult

		const fresh = await this.fetchFresh(plate)
		if (this.isCacheable(fresh)) await this.cache.set(plate, fresh)
		return fresh
	}

	private async fetchFresh(plate: PlateNumber): Promise<PlateLookupResult> {
		let insuranceError: string | null = null
		const insurance = await this.sources
			.fetchInsurance(plate)
			.catch((error: Error) => {
				insuranceError = error.message
				return null
			})

		const vin = insurance?.vin ?? ''
		// Regitra rejects requests without a VIN (HTTP 400), so don't waste a browser run
		const [vehicle, vinDecode]: [Record<string, unknown>, unknown] =
			await Promise.all([
				vin
					? this.sources.fetchVehicle({
							registrationNo: '',
							vin,
							plateNo: insurance?.plate ?? plate.toString()
						})
					: {
							error: 'Vehicle registration lookup skipped: VIN unknown',
							details:
								insuranceError ?? insurance?.message ?? null
						},
				vin ? this.sources.decodeVin(vin).catch(() => null) : null
			])

		return {
			...vehicle,
			vin: vehicle.vin ?? (vin || null),
			insurance: {
				found: insurance?.success !== false && !!insurance?.insurer,
				insurerName: insurance?.insurer ?? null,
				logo: insurance?.insurerLogo ?? null,
				error: insuranceError ?? (insurance?.message as string) ?? null
			},
			vinDecode,
			carImage: await this.findCarImage(vehicle, vinDecode),
			updatedAt: new Date().toISOString()
		}
	}

	private async findCarImage(
		vehicle: Record<string, unknown>,
		vinDecode: unknown
	): Promise<CarImage | null> {
		const make = vehicle.vehicleMake
		if (!make) return null

		const model = vehicle.vehicleCommercialName ?? ''
		const year = (vinDecode as any)?.vehicle?.year ?? ''
		return this.sources
			.findCarImage(String(make), String(model), String(year))
			.catch(() => null)
	}

	private isCacheable(result: PlateLookupResult): boolean {
		return !Object.hasOwn(result, 'error')
	}
}
