import type { AccidentStatus } from './accident-checker'
import { PolicyNotFoundError } from './insurance-client'
import type { PlateCache } from './plate-cache'
import { PlateNumber } from './plate-number'
import { modelYearFromVin } from './vin-model-year'

const DAY_MS = 24 * 60 * 60 * 1000
// Each probe is one more cab.lt query, and CAB allows only 6 per plate per day
const HISTORY_PROBE_DAYS = [90, 365, 3 * 365]

export type InsuranceResult = {
	success?: boolean
	plate?: string
	vin?: string | null
	insurer?: string | null
	insurerLogo?: string | null
	insurerContact?: InsuranceContact | null
	policy?: string
	contractNo?: string | null
	vehicleBrand?: string | null
	vehicleModel?: string | null
	[key: string]: unknown
}

export type InsuranceContact = {
	phone: string | null
	email: string | null
	website: string | null
	address: string | null
}

export type AccidentHistory = {
	known: boolean
	count: number | null
	knownFrom: string | null
	years: number | null
	/** Set when CAB first saw the VIN inside the window — usually the import date */
	firstInsuredInLt: string | null
}

/** Plate → VIN mapping; `vin: null` remembers that no policy was found as of `asOf` */
export type KnownVin = {
	vin: string | null
	insurerName: string | null
	logo: string | null
	asOf: string
	vehicleBrand?: string | null
	vehicleModel?: string | null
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

// Regitra fills an unknown commercial name, common for trailers, with a dash
const REGITRA_EMPTY_VALUE = '-'

const commercialName = (vehicle: Record<string, unknown>): string | null => {
	const name = vehicle.vehicleCommercialName
	if (typeof name !== 'string') return null
	const trimmed = name.trim()
	return trimmed && trimmed !== REGITRA_EMPTY_VALUE ? trimmed : null
}

/** VIN decoders give the model year, which runs ahead of the production year */
export type CarYear = {
	year: number
	kind: 'model' | 'production'
}

export type VehicleIdentity = {
	make: string
	model: string | null
	imageUrl: string | null
}

/** A plate whose page shows a vehicle */
export type KnownPlate = {
	plate: PlateNumber
	updatedAt: string | null
}

export type LookupSources = {
	fetchInsurance(plate: PlateNumber, at?: Date): Promise<InsuranceResult>
	/** Cached accident result or queue position — must not query CAB */
	accidentStatus(vin: string): Promise<AccidentStatus>
	fetchVehicle(request: VehicleRequest): Promise<Record<string, unknown>>
	decodeVin(vin: string): Promise<unknown>
	findCarImage(
		make: string,
		model: string,
		year: CarYear | null
	): Promise<CarImage | null>
}

export type LookupCaches = {
	/** Whole lookup result per plate */
	results: PlateCache
	/** KnownVin per plate — kept long so uninsured cars still resolve */
	vins: PlateCache
}

/** What gets cached per plate */
type LookupData = Record<string, unknown> & {
	insurance: {
		found: boolean
		/** CAB gave a definite answer; false when the check failed (rate limit, outage) */
		checked: boolean
		insurerName: string | null
		logo: string | null
		policyNo: string | null
		contractNo: string | null
		contact: InsuranceContact | null
		error: string | null
		lastKnown: Pick<KnownVin, 'insurerName' | 'logo' | 'asOf'> | null
	}
	vinDecode: unknown
	carImage: CarImage | null
	updatedAt: string
}

export type PlateLookupResult = LookupData & {
	/** Checked on request only (CAB allows 6 per day), so usually starts as none */
	accidents: AccidentStatus
}

export class PlateLookup {
	constructor(
		private readonly caches: LookupCaches,
		private readonly sources: LookupSources
	) {}

	async run(plate: PlateNumber): Promise<PlateLookupResult> {
		const cached = await this.caches.results.get(plate)
		if (cached) return this.withAccidents(cached as LookupData)

		const fresh = await this.fetchFresh(plate)
		if (this.isCacheable(fresh)) await this.caches.results.set(plate, fresh)
		return this.withAccidents(fresh)
	}

	/** VIN for a plate seen in an earlier lookup; accident checks only accept those */
	async knownVin(plate: PlateNumber): Promise<string | null> {
		const known = (await this.caches.vins.get(plate)) as KnownVin | null
		return known?.vin ?? null
	}

	/** Make, model and photo from any earlier successful lookup, however old */
	async knownVehicle(plate: PlateNumber): Promise<VehicleIdentity | null> {
		const cached = await this.resultWithVehicle(plate)
		if (!cached) return null
		return {
			make: cached.vehicleMake,
			model: commercialName(cached),
			imageUrl: cached.carImage?.src ?? null
		}
	}

	/** Every plate `knownVehicle` recognises, without querying any source */
	async knownPlates(): Promise<KnownPlate[]> {
		const keys = await this.caches.results.keys()
		const plates = await Promise.all(keys.map((key) => this.knownPlate(key)))
		return plates.filter((known) => known !== null)
	}

	private async knownPlate(key: string): Promise<KnownPlate | null> {
		const plate = PlateNumber.tryParse(key)
		const cached = plate ? await this.resultWithVehicle(plate) : null
		if (!plate || !cached) return null
		return { plate, updatedAt: cached.updatedAt ?? null }
	}

	private async resultWithVehicle(
		plate: PlateNumber
	): Promise<(LookupData & { vehicleMake: string }) | null> {
		const cached = (await this.caches.results.getIgnoringExpiry(
			plate
		)) as LookupData | null
		if (typeof cached?.vehicleMake !== 'string') return null
		return cached as LookupData & { vehicleMake: string }
	}

	private async fetchFresh(plate: PlateNumber): Promise<LookupData> {
		const { result: insurance, error: insuranceError } = await this.sources
			.fetchInsurance(plate)
			.then(
				(result) => ({ result, error: null }),
				(error: Error) => ({ result: null, error })
			)

		const known = await this.resolveVin(plate, insurance, insuranceError)
		const vin = known?.vin ?? ''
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
								insuranceError?.message ??
								insurance?.message ??
								null
						},
				vin ? this.sources.decodeVin(vin).catch(() => null) : null
			])

		const identified = this.withCabIdentity(
			{ ...vehicle, vehicleCommercialName: commercialName(vehicle) },
			insurance ?? known
		)
		return {
			...identified,
			vin: vehicle.vin ?? (vin || null),
			insurance: {
				found: insurance?.success !== false && !!insurance?.insurer,
				checked:
					!!insurance ||
					insuranceError instanceof PolicyNotFoundError,
				insurerName: insurance?.insurer ?? null,
				logo: insurance?.insurerLogo ?? null,
				policyNo: insurance?.policy ?? null,
				contractNo: insurance?.contractNo ?? null,
				contact: insurance?.insurerContact ?? null,
				error:
					insuranceError?.message ??
					(insurance?.message as string) ??
					null,
				// Without a current policy, show the policy the VIN came from
				lastKnown:
					!insurance && known?.vin
						? {
								insurerName: known.insurerName,
								logo: known.logo,
								asOf: known.asOf
							}
						: null
			},
			vinDecode,
			carImage: await this.findCarImage(identified, vinDecode, vin),
			updatedAt: new Date().toISOString()
		}
	}

	/**
	 * The VIN normally comes from the current policy. Without one, fall back to
	 * the remembered VIN, then to policies valid at earlier dates.
	 */
	private async resolveVin(
		plate: PlateNumber,
		insurance: InsuranceResult | null,
		insuranceError: Error | null
	): Promise<KnownVin | null> {
		if (insurance?.vin) {
			return this.rememberVin(plate, insurance, new Date())
		}

		const cached = (await this.caches.vins.get(plate)) as KnownVin | null
		if (cached?.vin) return cached
		if (cached && Date.now() - new Date(cached.asOf).getTime() < DAY_MS) {
			return null
		}

		// Rate limits and outages say nothing about history; don't burn more queries
		if (!(insuranceError instanceof PolicyNotFoundError)) return null

		for (const days of HISTORY_PROBE_DAYS) {
			const at = new Date(Date.now() - days * DAY_MS)
			try {
				const past = await this.sources.fetchInsurance(plate, at)
				if (past.vin) return this.rememberVin(plate, past, at)
			} catch (error) {
				if (!(error instanceof PolicyNotFoundError)) return null
			}
		}

		await this.caches.vins.set(plate, {
			vin: null,
			insurerName: null,
			logo: null,
			asOf: new Date().toISOString()
		} satisfies KnownVin)
		return null
	}

	private async rememberVin(
		plate: PlateNumber,
		insurance: InsuranceResult,
		asOf: Date
	): Promise<KnownVin> {
		const known: KnownVin = {
			vin: insurance.vin!,
			insurerName: insurance.insurer ?? null,
			logo: insurance.insurerLogo ?? null,
			asOf: asOf.toISOString(),
			vehicleBrand: insurance.vehicleBrand ?? null,
			vehicleModel: insurance.vehicleModel ?? null
		}
		await this.caches.vins.set(plate, known)
		return known
	}

	/** CAB knows make and model too, which covers a failed Regitra lookup */
	private withCabIdentity(
		vehicle: Record<string, unknown>,
		cab: Pick<KnownVin, 'vehicleBrand' | 'vehicleModel'> | null
	): Record<string, unknown> {
		if (vehicle.vehicleMake || !cab?.vehicleBrand) return vehicle
		return {
			...vehicle,
			vehicleMake: cab.vehicleBrand,
			vehicleCommercialName:
				vehicle.vehicleCommercialName ?? cab.vehicleModel ?? null
		}
	}

	// Accident results live in their own cache, so the stored result may be stale
	private async withAccidents(
		result: LookupData
	): Promise<PlateLookupResult> {
		const vin = typeof result.vin === 'string' ? result.vin : null
		const accidents: AccidentStatus = vin
			? await this.sources
					.accidentStatus(vin)
					.catch(() => ({ status: 'none' }) as const)
			: { status: 'none' }
		return { ...result, accidents }
	}

	private async findCarImage(
		vehicle: Record<string, unknown>,
		vinDecode: unknown,
		vin: string
	): Promise<CarImage | null> {
		const make = vehicle.vehicleMake
		if (!make) return null

		const decoded = (vinDecode as any)?.vehicle
		// The decoder names the model line ("5 Series"), Regitra the trim ("528i xDrive")
		const model = decoded?.model ?? vehicle.vehicleCommercialName ?? ''
		const decodedYear = Number(decoded?.year)
		const year: CarYear | null = decodedYear
			? { year: decodedYear, kind: 'model' }
			: this.undecodedYear(vehicle, vin)
		return this.sources
			.findCarImage(String(make), String(model), year)
			.catch(() => null)
	}

	/** Without a decoded VIN, Regitra dates or the VIN's model-year code pick the generation */
	private undecodedYear(
		vehicle: Record<string, unknown>,
		vin: string
	): CarYear | null {
		const produced = Number(vehicle.yearProduced)
		if (produced) return { year: produced, kind: 'production' }
		const firstReg = String(vehicle.firstRegDate ?? '').match(/^\d{4}/)
		if (firstReg) return { year: Number(firstReg[0]), kind: 'production' }
		const modelYear = modelYearFromVin(vin)
		return modelYear ? { year: modelYear, kind: 'model' } : null
	}

	private isCacheable(result: LookupData): boolean {
		// An unanswered insurance check would otherwise stick for the whole TTL
		return !Object.hasOwn(result, 'error') && result.insurance.checked
	}
}
