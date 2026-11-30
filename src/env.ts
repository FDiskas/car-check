// Deploy dashboards often keep a variable with an empty value; treat that as unset
const configured = (name: string): string | null =>
	Bun.env[name]?.trim() || null

export function envString(name: string, fallback: string): string {
	return configured(name) ?? fallback
}

/** A positive number; anything else falls back, since 0 would disable caches and timeouts */
export function envNumber(name: string, fallback: number): number {
	const raw = configured(name)
	if (raw === null) return fallback

	const value = Number(raw)
	if (Number.isFinite(value) && value > 0) return value
	console.warn(`${name}="${raw}" is not a positive number, using ${fallback}`)
	return fallback
}

export function envUrl(name: string, fallback: string): string {
	const raw = configured(name)
	if (raw === null) return fallback
	if (URL.canParse(raw)) return raw
	console.warn(`${name}="${raw}" is not a valid URL, using ${fallback}`)
	return fallback
}
