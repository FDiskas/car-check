import { escapeMarkup } from './escape-markup'

/** One brand everywhere: page titles, og:site_name, structured data, header. */
export const SITE_NAME = 'car.coders.lt'

export type SiteLanguage = 'lt' | 'en'

/** JSON-LD inside a <script>: `<` is escaped so no value can close the tag. */
export const jsonLdScript = (data: unknown): string =>
	`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`

export const absoluteUrl = (path: string, siteUrl: string): string =>
	new URL(path, siteUrl).href

/** Organization + WebSite shared by every page, so the name maps to the domain. */
export const siteGraph = (siteUrl: string) => [
	{
		'@type': 'Organization',
		'@id': absoluteUrl('/#organization', siteUrl),
		name: SITE_NAME,
		url: absoluteUrl('/', siteUrl)
	},
	{
		'@type': 'WebSite',
		'@id': absoluteUrl('/#website', siteUrl),
		name: SITE_NAME,
		url: absoluteUrl('/', siteUrl),
		inLanguage: ['lt', 'en'],
		publisher: { '@id': absoluteUrl('/#organization', siteUrl) }
	}
]

export const metaTags = (tags: {
	title: string
	description: string
	canonical: string
	type?: string
	lang?: SiteLanguage
	imageUrl?: string | null
	noindex?: boolean
}): string[] => {
	const title = escapeMarkup(tags.title)
	const description = escapeMarkup(tags.description)
	const canonical = escapeMarkup(tags.canonical)
	return [
		`<title>${title}</title>`,
		`<meta name="description" content="${description}">`,
		`<link rel="canonical" href="${canonical}">`,
		...(tags.noindex ? ['<meta name="robots" content="noindex">'] : []),
		`<meta property="og:type" content="${tags.type ?? 'website'}">`,
		`<meta property="og:site_name" content="${escapeMarkup(SITE_NAME)}">`,
		`<meta property="og:title" content="${title}">`,
		`<meta property="og:description" content="${description}">`,
		`<meta property="og:url" content="${canonical}">`,
		...(tags.lang
			? [
					`<meta property="og:locale" content="${tags.lang === 'lt' ? 'lt_LT' : 'en_GB'}">`
				]
			: []),
		...(tags.imageUrl
			? [
					`<meta property="og:image" content="${escapeMarkup(tags.imageUrl)}">`,
					`<meta name="twitter:card" content="summary_large_image">`
				]
			: [])
	]
}
