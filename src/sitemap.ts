import { escapeMarkup } from './escape-markup'
import type { KnownPlate } from './plate-lookup'

const absoluteUrl = (path: string, siteUrl: string): string =>
	escapeMarkup(new URL(path, siteUrl).href)

const isValidDate = (value: string): boolean =>
	!Number.isNaN(new Date(value).getTime())

const urlEntry = (loc: string, lastmod: string | null): string => {
	const lastmodTag =
		lastmod && isValidDate(lastmod)
			? `<lastmod>${new Date(lastmod).toISOString()}</lastmod>`
			: ''
	return `\t<url><loc>${loc}</loc>${lastmodTag}</url>`
}

/** Home page plus every plate page that serves a vehicle (HTTP 200) */
export function sitemapXml(plates: KnownPlate[], siteUrl: string): string {
	const plateEntries = plates
		.map(({ plate, updatedAt }) => ({
			path: `/${plate.toString()}`,
			updatedAt
		}))
		.sort((a, b) => a.path.localeCompare(b.path))
		.map(({ path, updatedAt }) =>
			urlEntry(absoluteUrl(path, siteUrl), updatedAt)
		)
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		urlEntry(absoluteUrl('/', siteUrl), null),
		...plateEntries,
		'</urlset>',
		''
	].join('\n')
}

export function robotsTxt(siteUrl: string): string {
	return [
		'User-agent: *',
		'Allow: /',
		'',
		`Sitemap: ${new URL('/sitemap.xml', siteUrl).href}`,
		''
	].join('\n')
}
