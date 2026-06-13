import { Elysia, t } from 'elysia'
import { staticPlugin } from '@elysiajs/static'
import { openapi, fromTypes } from '@elysiajs/openapi'
import indexHtml from '../public/index.html'
import { findCarImage } from './car-image-finder'
import { fetchInsurance } from './insurance-client'
import { PlateCache } from './plate-cache'
import { PlateLookup } from './plate-lookup'
import { PlateNumber } from './plate-number'
import { fetchVehicle } from './regitra-client'
import { decodeVin } from './vin-decoder'

const PLATE_CACHE_DIR = Bun.env.PLATE_CACHE_DIR ?? 'cache'
const PLATE_CACHE_TTL_MS = Number(
	Bun.env.PLATE_CACHE_TTL_MS ?? 24 * 60 * 60 * 1000
)

const plateLookup = new PlateLookup(
	new PlateCache(PLATE_CACHE_DIR, PLATE_CACHE_TTL_MS),
	{ fetchInsurance, fetchVehicle, decodeVin, findCarImage }
)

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
					version: '1.0.0'
				}
			}
		})
	)
	// --- AGGREGATE PLATE LOOKUP (file-cached for 24h, renewed on request) ---
	.get(
		'/api/plate/:plateNo',
		async ({ params, set }) => {
			const plate = PlateNumber.tryParse(params.plateNo)
			if (!plate) {
				set.status = 400
				return { error: `Invalid plate number: ${params.plateNo}` }
			}
			return plateLookup.run(plate)
		},
		{ params: t.Object({ plateNo: t.String() }) }
	)
	// --- REGITRA ENDPOINT ---
	.post('/api/fetch-vehicle', async ({ body }) => fetchVehicle(body), {
		body: t.Object({
			registrationNo: t.String(),
			vin: t.String(),
			plateNo: t.String()
		})
	})
	// --- VIN DECODE ENDPOINT (proxies api.auto.dev, keeps API key server-side) ---
	.post(
		'/api/decode-vin',
		async ({ body }) => {
			try {
				return await decodeVin(body.vin)
			} catch (error: any) {
				return { error: error.message }
			}
		},
		{ body: t.Object({ vin: t.String() }) }
	)
	// --- CAB INSURANCE ENDPOINT ---
	.post(
		'/api/fetch-insurance',
		async ({ body }) => {
			const plate = PlateNumber.tryParse(body.plateNo)
			if (!plate) {
				return {
					success: false,
					plate: body.plateNo,
					message: `Invalid plate number: ${body.plateNo}`
				}
			}

			try {
				return await fetchInsurance(plate)
			} catch (error: any) {
				return {
					success: false,
					plate: plate.toString(),
					message: error.message
				}
			}
		},
		{ body: t.Object({ plateNo: t.String() }) }
	)
	// --- SPA ROUTE: /HUD898 serves the UI, the client reads the plate from the URL ---
	.get('/:plate', indexHtml)
	.listen(3000)

console.log(
	`🚀 Service running at http://${app.server?.hostname}:${app.server?.port}`
)
