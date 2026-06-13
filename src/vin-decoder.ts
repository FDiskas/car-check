export const decodeVin = async (vin: string): Promise<unknown> => {
	const apiKey = Bun.env.AUTO_DEV_API_KEY
	if (!apiKey) throw new Error('AUTO_DEV_API_KEY not configured')

	const cleanVin = vin.trim().toUpperCase()
	if (!cleanVin) throw new Error('VIN is required')

	const res = await fetch(
		`https://api.auto.dev/vin/${encodeURIComponent(cleanVin)}?apiKey=${apiKey}`,
		{ headers: { Accept: 'application/json' } }
	)
	if (!res.ok) throw new Error(`VIN decode failed: ${res.status}`)

	const { api, links, examples, photos, discover, actions, user, ...carData } =
		await res.json()
	return carData
}
