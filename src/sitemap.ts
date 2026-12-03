import { escapeMarkup } from './escape-markup'
import { CONTENT_PAGES, alternatesOf, pagePath, type ContentPage } from './content-pages'

const absoluteUrl = (path: string, siteUrl: string): string =>
	escapeMarkup(new URL(path, siteUrl).href)

/** Each language version lists all its versions, as Google requires for hreflang */
const contentEntry = (page: ContentPage, siteUrl: string): string => {
	const links = alternatesOf(page)
		.map(
			(alt) =>
				`<xhtml:link rel="alternate" hreflang="${alt.lang}" href="${absoluteUrl(pagePath(alt), siteUrl)}"/>`
		)
		.join('')
	return `\t<url><loc>${absoluteUrl(pagePath(page), siteUrl)}</loc>${links}</url>`
}

/**
 * Home page and the answer pages. Plate pages are deliberately not listed:
 * they come from what visitors looked up, and a plate can identify a person.
 */
export function sitemapXml(
	siteUrl: string,
	contentPages: ContentPage[] = CONTENT_PAGES
): string {
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
		`\t<url><loc>${absoluteUrl('/', siteUrl)}</loc></url>`,
		...contentPages.map((page) => contentEntry(page, siteUrl)),
		'</urlset>',
		''
	].join('\n')
}

export function robotsTxt(siteUrl: string): string {
	return [
		'User-agent: *',
		'Allow: /',
		'Disallow: /app-shell',
		'',
		`Sitemap: ${new URL('/sitemap.xml', siteUrl).href}`,
		''
	].join('\n')
}
