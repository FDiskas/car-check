import type { VehicleIdentity } from './plate-lookup'
import type { PlateNumber } from './plate-number'

export type PlatePageMeta = {
	plate: PlateNumber
	vehicle: VehicleIdentity
	siteUrl: string
}

const HTML_ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
}

const escapeHtml = (text: string): string =>
	text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]!)

/**
 * Every plate URL serves the same SPA shell, so without a per-plate title and
 * canonical Google treats the pages as duplicates of each other.
 */
export function withPlateMeta(shell: string, meta: PlatePageMeta): string {
	const plate = meta.plate.toString()
	const vehicleName = [meta.vehicle.make, meta.vehicle.model]
		.filter(Boolean)
		.join(' ')
	const title = escapeHtml(`${plate} – ${vehicleName} | CarApi`)
	const description = escapeHtml(
		`${vehicleName} (${plate}): insurance, registration, technical inspection and accident history in Lithuania.`
	)
	const canonical = escapeHtml(new URL(`/${plate}`, meta.siteUrl).href)
	const imageUrl = meta.vehicle.imageUrl

	const tags = [
		`<title>${title}</title>`,
		`<meta name="description" content="${description}">`,
		`<link rel="canonical" href="${canonical}">`,
		`<meta property="og:type" content="website">`,
		`<meta property="og:title" content="${title}">`,
		`<meta property="og:description" content="${description}">`,
		`<meta property="og:url" content="${canonical}">`,
		...(imageUrl
			? [
					`<meta property="og:image" content="${escapeHtml(imageUrl)}">`,
					`<meta name="twitter:card" content="summary_large_image">`
				]
			: [])
	]
	return shell.replace(/<title>[^<]*<\/title>/, tags.join('\n\t'))
}
