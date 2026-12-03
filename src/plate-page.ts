import type { VehicleIdentity } from './plate-lookup'
import type { PlateNumber } from './plate-number'
import { SITE_NAME, absoluteUrl, metaTags } from './site'

export type PlatePageMeta = {
	plate: PlateNumber
	vehicle: VehicleIdentity
	siteUrl: string
}

/**
 * Every plate URL serves the same SPA shell, so without a per-plate title and
 * canonical Google treats the pages as duplicates of each other.
 */
export function withPlateMeta(shell: string, meta: PlatePageMeta): string {
	const plate = meta.plate.toString()
	const vehicleName = [meta.vehicle.make, meta.vehicle.model]
		.filter(Boolean)
		.join(' ')
	const tags = metaTags({
		title: `${plate} – ${vehicleName} | ${SITE_NAME}`,
		description: `${vehicleName} (${plate}): insurance, registration, technical inspection and accident history in Lithuania.`,
		canonical: absoluteUrl(`/${plate}`, meta.siteUrl),
		imageUrl: meta.vehicle.imageUrl,
		// A plate can identify a person, so these pages stay out of search results
		noindex: true
	})
	return shell.replace(/<title>[^<]*<\/title>/, tags.join('\n\t'))
}
