import type {
	AccidentHistory,
	InsuranceContact,
	InsuranceResult
} from './plate-lookup'
import type { PlateNumber } from './plate-number'

const CAB_CONFIG = {
	BASE_URL: 'https://www.cab.lt/draustumo-patikra/',
	AJAX_URL: 'https://www.cab.lt/wp-admin/admin-ajax.php',
	DEFAULT_COUNTRY: 'LT',
	// Well under Cloudflare's 100 s origin timeout in front of this app
	TIMEOUT_MS: 20000
}

// CAB answers `main.result: "NR"` when the plate had no policy at the given time
export class PolicyNotFoundError extends Error {}

// CAB answers `rsp.code: "-6"` after 6 accident checks per day from one IP, across all VINs
export class DailyLimitError extends Error {}

const DAY_MS = 24 * 60 * 60 * 1000
// knownFrom sits on the window start (±a day) unless CAB first saw the VIN later
const WINDOW_START_SLACK_MS = 7 * DAY_MS

const formatAccidentTime = (date: Date = new Date()): string =>
	date.toISOString().replace(/[-:T]/g, '').slice(0, 12)

const extractNonce = (html: string): string => {
	const match = html.match(/var\s+dropParam\s*=\s*({.*?});/s)
	if (!match) throw new Error('Could not find configuration block in HTML')
	try {
		const config = JSON.parse(match[1]!)
		if (config.nonce) return config.nonce
	} catch (e) {
		const nonceMatch = match[1]!.match(/"nonce":"([a-f0-9]+)"/)
		if (nonceMatch) return nonceMatch[1]!
	}
	throw new Error('Security token (nonce) missing in configuration')
}

// CAB writes phones like "19111, +[370] (5) 249 1911"
const toContact = (subject: any): InsuranceContact | null => {
	if (!subject) return null
	const website = subject.www?.trim() || null
	return {
		phone: subject.phone?.replace(/\[(\d+)\]/g, '$1') || null,
		email: subject.email || null,
		website:
			website && !/^https?:\/\//i.test(website)
				? `https://${website}`
				: website,
		address:
			[subject.address1, subject.address2]
				.map((part?: string) => part?.trim().replace(/,$/, ''))
				.filter(Boolean)
				.join(', ') || null
	}
}

const cabRequest = async (params: Record<string, string>) => {
	const pageRes = await fetch(CAB_CONFIG.BASE_URL, {
		signal: AbortSignal.timeout(CAB_CONFIG.TIMEOUT_MS)
	})
	const nonce = extractNonce(await pageRes.text())

	const payload = new URLSearchParams({ ...params, nonce })
	const response = await fetch(CAB_CONFIG.AJAX_URL, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'X-Requested-With': 'XMLHttpRequest'
		},
		body: payload,
		signal: AbortSignal.timeout(CAB_CONFIG.TIMEOUT_MS)
	})

	if (!response.ok) throw new Error(`HTTP Error: ${response.status}`)
	// A block or challenge page comes back as HTML with status 200
	return response.json().catch(() => {
		throw new Error('CAB returned an unexpected (non-JSON) response')
	}) as Promise<any>
}

/**
 * Looks up the policy valid at `at`. CAB accepts past moments (it is meant
 * for accidents), so a past date reveals an earlier policy and its VIN.
 */
export const fetchInsurance = async (
	plate: PlateNumber,
	at: Date = new Date()
): Promise<InsuranceResult> => {
	const cleanPlate = plate.toString()

	const insuranceData = await cabRequest({
		action: 'handle_get_insurance',
		carplate: cleanPlate,
		registrationcountry: CAB_CONFIG.DEFAULT_COUNTRY,
		accidentcountry: CAB_CONFIG.DEFAULT_COUNTRY,
		accidenttime: formatAccidentTime(at),
		accidentPlateisEEE: 'T',
		accidentCountryisEEE: 'T'
	})

	const mainInfo = insuranceData?.data?.main
	if (!mainInfo?.policyNo) {
		// CAB reports failures (e.g. the 6 queries/plate/day limit) in data.main.error
		const error = mainInfo?.error || insuranceData?.data?.error
		if (error) throw new Error(error)
		throw new PolicyNotFoundError(
			`No insurance policy found for ${cleanPlate}`
		)
	}

	return {
		success: true,
		plate: cleanPlate,
		vin: mainInfo.vehicleVIN || null,
		policy: mainInfo.policyNo,
		contractNo: mainInfo.contractNo || null,
		greenCardNo: mainInfo.greenCardNo || null,
		insurer: mainInfo.insurerName,
		insurerLogo: mainInfo.logo,
		// subject type "D" is the insurer, type "B" is CAB itself
		insurerContact: toContact(
			insuranceData.data.subject?.find((s: any) => s.type === 'D')
		),
		vehicleBrand: mainInfo.vehicleBrand || null,
		vehicleModel: mainInfo.vehicleModel || null,
		vehicleType: mainInfo.vehicleType || null,
		raw: { ...insuranceData }
	}
}

/** knownFrom later than the window start is when the car was first insured in Lithuania */
const firstSeenDate = (
	knownFrom: string | undefined,
	years: number | null
): string | null => {
	if (!knownFrom || !years) return null
	const windowStart = new Date()
	windowStart.setFullYear(windowStart.getFullYear() - years)
	const seen = new Date(knownFrom).getTime()
	return seen - windowStart.getTime() > WINDOW_START_SLACK_MS
		? knownFrom
		: null
}

/** Count of insured accidents registered in Lithuania over CAB's fixed window (5 years) */
export const fetchAccidentHistory = async (
	vin: string
): Promise<AccidentHistory> => {
	const data = await cabRequest({ action: 'handle_get_vin', vin })
	const rsp = data?.rsp

	if (data?.status !== '1' || !rsp) {
		// -5: invalid VIN
		if (rsp?.code === '-6') {
			throw new DailyLimitError(
				'CAB allows only 6 accident checks per day — try again tomorrow'
			)
		}
		throw new Error(`CAB accident check failed (code ${rsp?.code ?? '?'})`)
	}

	// Without knownFrom CAB has never seen this VIN, so the count means nothing
	const known = !!rsp.knownFrom
	const years = Number(rsp.dataForYears) || null
	return {
		known,
		count: known ? Number(rsp.accidentCount) : null,
		knownFrom: rsp.knownFrom ?? null,
		years,
		firstInsuredInLt: firstSeenDate(rsp.knownFrom, years)
	}
}
