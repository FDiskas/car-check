import { CONTENT_PAGES, pagePath } from './content-pages'
import { SITE_NAME, absoluteUrl } from './site'

/** llms.txt: a short Markdown map of the site for AI assistants and agents. */
export function llmsTxt(siteUrl: string): string {
	const guides = (lang: 'lt' | 'en') =>
		CONTENT_PAGES.filter((page) => page.lang === lang).map(
			(page) =>
				`- [${page.title}](${absoluteUrl(pagePath(page), siteUrl)}): ${page.description}`
		)
	return [
		`# ${SITE_NAME}`,
		'',
		'> Free Lithuanian vehicle check by licence plate: mandatory insurance (MTPL), technical inspection, registration data and the number of insured accidents, in one lookup. Data comes from the Lithuanian Motor Insurers’ Bureau (cab.lt) and Regitra. No VIN is needed. Results can be up to 30 days old, so confirm important decisions in the official sources. Not an official registry; the full VIN is never shown. Privacy policy: see the guides below.',
		'',
		'## Guides (Lithuanian)',
		...guides('lt'),
		'',
		'## Guides (English)',
		...guides('en'),
		'',
		'## API',
		`- [OpenAPI description](${absoluteUrl('/api/json', siteUrl)}): machine-readable spec of the public JSON API`,
		`- [Interactive documentation](${absoluteUrl('/api', siteUrl)}): Swagger UI`,
		`- \`GET ${absoluteUrl('/api/plate/{plateNo}', siteUrl)}\`: full lookup for one licence plate, e.g. ABC123. Upstream registries limit the request rate, so repeated lookups are served from a cache.`,
		''
	].join('\n')
}
