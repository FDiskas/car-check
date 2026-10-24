import type { InsuranceResult } from './plate-lookup'
import type { PlateNumber } from './plate-number'

const CAB_CONFIG = {
	BASE_URL: 'https://www.cab.lt/draustumo-patikra/',
	AJAX_URL: 'https://www.cab.lt/wp-admin/admin-ajax.php',
	DEFAULT_COUNTRY: 'LT'
}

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

const cabRequest = async (params: Record<string, string>) => {
	const payload = new URLSearchParams(params)
	const response = await fetch(CAB_CONFIG.AJAX_URL, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'X-Requested-With': 'XMLHttpRequest'
		},
		body: payload
	})

	if (!response.ok) throw new Error(`HTTP Error: ${response.status}`)
	return response.json() as Promise<any>
}

export const fetchInsurance = async (
	plate: PlateNumber
): Promise<InsuranceResult> => {
	const cleanPlate = plate.toString()

	const pageRes = await fetch(CAB_CONFIG.BASE_URL)
	const nonce = extractNonce(await pageRes.text())

	const insuranceData = await cabRequest({
		action: 'handle_get_insurance',
		nonce,
		carplate: cleanPlate,
		registrationcountry: CAB_CONFIG.DEFAULT_COUNTRY,
		accidentcountry: CAB_CONFIG.DEFAULT_COUNTRY,
		accidenttime: formatAccidentTime(),
		accidentPlateisEEE: 'T',
		accidentCountryisEEE: 'T'
	})

	const mainInfo = insuranceData?.data?.main
	if (!mainInfo?.policyNo) {
		// CAB reports failures (e.g. the 6 queries/plate/day limit) in data.main.error
		throw new Error(
			mainInfo?.error ||
				insuranceData?.data?.error ||
				`No insurance policy found for ${cleanPlate}`
		)
	}

	return {
		success: true,
		plate: cleanPlate,
		vin: mainInfo.vehicleVIN || null,
		policy: mainInfo.policyNo,
		insurer: mainInfo.insurerName,
		insurerLogo: mainInfo.logo,
		raw: { ...insuranceData }
	}
}
