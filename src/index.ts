import { join } from 'node:path'
import { Elysia, t, type Context } from 'elysia'
import { version } from '../package.json'
import { staticPlugin } from '@elysiajs/static'
import { openapi, fromTypes } from '@elysiajs/openapi'
import indexHtml from '../public/index.html'
import { AccidentChecker } from './accident-checker'
import { findCarImage } from './car-image-finder'
import { envNumber, envString, envUrl } from './env'
import { fetchAccidentHistory, fetchInsurance } from './insurance-client'
import { DOMAIN_CONTACT_URL } from './legal'
import { decodeWithNhtsa } from './nhtsa-vin-decoder'
import { PlateCache } from './plate-cache'
import { PlateLookup } from './plate-lookup'
import { PlateNumber } from './plate-number'
import { redactVins } from './privacy'
import { RateLimiter, clientAddress } from './rate-limiter'
import { turnstileConfig, verifyTurnstile } from './turnstile'
import { withPlateMeta } from './plate-page'
import { findContentPage, renderContentPage } from './content-pages'
import { withHomeMeta } from './home-page'
import { llmsTxt } from './llms-txt'
import { fetchVehicle } from './regitra-client'
import { robotsTxt, sitemapXml } from './sitemap'
import { VinDecoder, decodeWithAutoDev } from './vin-decoder'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

const SITE_URL = envUrl('SITE_URL', 'https://car.coders.lt')
const PLATE_CACHE_DIR = envString('PLATE_CACHE_DIR', 'cache')
// Shown on the privacy page; until it is set, the domain registry's contact form stands in
const CONTACT = envString('CONTACT_EMAIL', DOMAIN_CONTACT_URL)

// Per visitor and hour. Lookups cost registry quota and a headless Chrome run, so they are scarce
const LOOKUP_LIMIT = envNumber('RATE_LIMIT_LOOKUPS_PER_HOUR', 30)
const ACCIDENT_LIMIT = envNumber('RATE_LIMIT_ACCIDENTS_PER_HOUR', 10)
// Plate pages only read the cache, but their 200/404 tells which plates were looked up
const PAGE_LIMIT = envNumber('RATE_LIMIT_PAGES_PER_HOUR', 120)
// Cloudflare puts the visitor's address here; the socket only sees the proxy
const CLIENT_IP_HEADER = envString('CLIENT_IP_HEADER', 'cf-connecting-ip').toLowerCase()
const TURNSTILE = turnstileConfig(
	envString('TURNSTILE_SITE_KEY', ''),
	envString('TURNSTILE_SECRET_KEY', '')
)

// Every fresh lookup costs one of CAB's 6 daily queries per plate and a headless Chrome run
const PLATE_CACHE_TTL_MS = envNumber('PLATE_CACHE_TTL_MS', 30 * DAY_MS)

// The plate → VIN mapping rarely changes and saves cab.lt queries for uninsured cars
const VIN_CACHE_TTL_MS = envNumber('VIN_CACHE_TTL_MS', 365 * DAY_MS)
// CAB accident counts cover a sliding 5-year window, so a month is fresh enough
const ACCIDENT_CACHE_TTL_MS = envNumber('ACCIDENT_CACHE_TTL_MS', 30 * DAY_MS)

const plateCaches = {
	results: new PlateCache(PLATE_CACHE_DIR, PLATE_CACHE_TTL_MS),
	vins: new PlateCache(join(PLATE_CACHE_DIR, 'vin'), VIN_CACHE_TTL_MS),
	accidents: new PlateCache(
		join(PLATE_CACHE_DIR, 'accidents'),
		ACCIDENT_CACHE_TTL_MS
	)
}

// The privacy policy promises these entries are gone after their time to live, not just ignored
const purgeExpiredPlateData = () =>
	Promise.all(
		Object.values(plateCaches).map((cache) => cache.purgeExpired())
	).catch((e) => console.error('Cache purge failed:', e))
void purgeExpiredPlateData()
setInterval(purgeExpiredPlateData, 6 * HOUR_MS)

const accidentChecker = new AccidentChecker(
	plateCaches.accidents,
	join(PLATE_CACHE_DIR, 'accident-queue.json'),
	fetchAccidentHistory
)
// Works through checks queued while CAB's daily limit was reached
setInterval(
	() => accidentChecker.processQueue().catch((e) => console.error(e)),
	30 * 60 * 1000
)

// A VIN always decodes to the same car, so decoded VINs never expire
const vinDecoder = new VinDecoder(
	new PlateCache(
		join(PLATE_CACHE_DIR, 'vin-decode'),
		Number.POSITIVE_INFINITY
	),
	{ nhtsa: decodeWithNhtsa, autoDev: decodeWithAutoDev }
)

const plateLookup = new PlateLookup(
	{ results: plateCaches.results, vins: plateCaches.vins },
	{
		fetchInsurance,
		accidentStatus: (vin) => accidentChecker.status(vin),
		fetchVehicle,
		decodeVin: (vin) => vinDecoder.decode(vin),
		findCarImage
	}
)

const lookupLimiter = new RateLimiter(LOOKUP_LIMIT, HOUR_MS)
const accidentLimiter = new RateLimiter(ACCIDENT_LIMIT, HOUR_MS)
const pageLimiter = new RateLimiter(PAGE_LIMIT, HOUR_MS)

type RequestContext = Pick<Context, 'request' | 'server' | 'set'>

const visitorAddress = ({ request, server }: RequestContext): string =>
	clientAddress(request, server?.requestIP(request)?.address, CLIENT_IP_HEADER)

/** beforeHandle hook: answers 429 once a visitor has used up the hourly allowance */
const rateLimit = (limiter: RateLimiter) => (context: RequestContext) => {
	const decision = limiter.take(visitorAddress(context))
	if (decision.allowed) return
	context.set.status = 429
	context.set.headers['retry-after'] = String(decision.retryAfterSeconds)
	return {
		error:
			'Per daug užklausų. Bandykite vėliau. / Too many requests, try again later.'
	}
}

/** beforeHandle hook: with Turnstile configured, a request needs a fresh token from the page */
const requireHuman = async (context: RequestContext) => {
	if (!TURNSTILE) return
	const token = context.request.headers.get('x-turnstile-token')
	const verified =
		!!token &&
		(await verifyTurnstile(
			token,
			TURNSTILE.secretKey,
			visitorAddress(context)
		))
	if (verified) return
	context.set.status = 403
	return {
		error:
			'Nepavyko patvirtinti, kad nesate robotas. / Could not verify that you are not a robot.'
	}
}

const app = new Elysia()
	.use(await staticPlugin({ prefix: '/' }))
	.use(
		openapi({
			path: '/api',
			references: fromTypes(),
			exclude: { paths: ['/*'] },
			documentation: {
				info: {
					title: 'Vehicle Data API',
					description:
						'API to fetch vehicle registration and insurance data from official sources.',
					version
				}
			}
		})
	)
	// --- AGGREGATE PLATE LOOKUP (file-cached for PLATE_CACHE_TTL_MS, renewed on request) ---
	.get(
		'/api/plate/:plateNo',
		async ({ params, set }) => {
			const plate = PlateNumber.tryParse(params.plateNo)
			if (!plate) {
				set.status = 400
				return { error: `Invalid plate number: ${params.plateNo}` }
			}
			// The full VIN stays on the server; the API shows only its manufacturer code
			return redactVins(await plateLookup.run(plate))
		},
		{
			params: t.Object({ plateNo: t.String() }),
			beforeHandle: [rateLimit(lookupLimiter), requireHuman]
		}
	)
	// --- ACCIDENT CHECK (on request; queued while CAB's 6/day limit is reached) ---
	.post(
		'/api/plate/:plateNo/accidents',
		async ({ params, set }) => {
			const plate = PlateNumber.tryParse(params.plateNo)
			if (!plate) {
				set.status = 400
				return { error: `Invalid plate number: ${params.plateNo}` }
			}
			// Only VINs from earlier lookups, so the endpoint can't be used to burn the quota on arbitrary VINs
			const vin = await plateLookup.knownVin(plate)
			if (!vin) {
				set.status = 404
				return { error: 'Look up this plate first' }
			}
			try {
				return redactVins(await accidentChecker.check(vin))
			} catch (error: any) {
				// No plate in the log: it would tie a visitor's lookup to a car
				console.error('Accident check failed:', error)
				// Not 502/504: Cloudflare replaces those with its own HTML page
				set.status = 503
				return { error: redactVins(error.message) }
			}
		},
		{
			params: t.Object({ plateNo: t.String() }),
			beforeHandle: [rateLimit(accidentLimiter), requireHuman]
		}
	)
	// The browser needs the public Turnstile key to ask for a token; null while the check is off
	.get('/api/config', () => ({ turnstileSiteKey: TURNSTILE?.siteKey ?? null }), {
		detail: { hide: true }
	})
	// The raw SPA shell. `/` and the plate pages are built from it; robots.txt keeps crawlers off it
	.get('/app-shell', indexHtml)
	// Home page: the shell plus meta tags, structured data and text for crawlers without JavaScript
	.get('/', async () =>
		htmlResponse(
			withHomeMeta(await fetchAppShell(), { siteUrl: SITE_URL }),
			200
		)
	)
	// Answer pages in Lithuanian and English: plain HTML, readable without JavaScript
	.get('/lt/:slug', ({ params }) => contentPageResponse('lt', params.slug))
	.get('/en/:slug', ({ params }) => contentPageResponse('en', params.slug))
	.get('/llms.txt', () =>
		textResponse(llmsTxt(SITE_URL), 'text/plain;charset=utf-8')
	)
	// The OpenAPI description is generated at /api/json; crawlers and agents look for /openapi.json
	.get('/openapi.json', ({ redirect }) => redirect('/api/json', 308))
	.get('/robots.txt', () =>
		textResponse(robotsTxt(SITE_URL), 'text/plain;charset=utf-8')
	)
	// Plate pages are not listed: they come from visitors' lookups
	.get('/sitemap.xml', () =>
		textResponse(sitemapXml(SITE_URL), 'application/xml;charset=utf-8')
	)
	// --- SPA ROUTE: /HUD898 serves the UI, the client reads the plate from the URL ---
	// Plates never looked up successfully get 404 so Google skips them; the page still works for people
	.get('/:plate', async ({ params }) => {
		const shell = await fetchAppShell()
		const plate = PlateNumber.tryParse(params.plate)
		const vehicle = plate ? await plateLookup.knownVehicle(plate) : null
		if (!plate || !vehicle) return htmlResponse(shell, 404)
		return htmlResponse(
			withPlateMeta(shell, { plate, vehicle, siteUrl: SITE_URL }),
			200
		)
	}, { beforeHandle: rateLimit(pageLimiter) })
	.listen(3000)

// Bun bundles the HTML import only for native routes, so read the built page back from `/app-shell`
async function fetchAppShell(): Promise<string> {
	const response = await fetch(new URL('/app-shell', app.server!.url))
	return response.text()
}

function contentPageResponse(lang: 'lt' | 'en', slug: string): Response {
	const page = findContentPage(lang, slug)
	if (!page) return htmlResponse('<!doctype html><title>404</title>Not found', 404)
	return htmlResponse(renderContentPage(page, SITE_URL, CONTACT), 200)
}

function htmlResponse(html: string, status: number): Response {
	return textResponse(html, 'text/html;charset=utf-8', status)
}

function textResponse(
	body: string,
	contentType: string,
	status = 200
): Response {
	return new Response(body, {
		status,
		headers: { 'Content-Type': contentType }
	})
}

console.log(
	`🚀 Service running at http://${app.server?.hostname}:${app.server?.port}`
)
