import { describe, expect, it } from 'bun:test'
import { PlateNumber } from './plate-number'
import { robotsTxt, sitemapXml } from './sitemap'

const siteUrl = 'https://car.coders.lt'
const known = (plate: string, updatedAt: string | null = null) => ({
	plate: PlateNumber.tryParse(plate)!,
	updatedAt
})

describe('sitemapXml', () => {
	it('with no known plates, lists only the home page', () => {
		const xml = sitemapXml([], siteUrl)
		expect(xml.match(/<url>/g)).toHaveLength(1)
	})

	it('lists the home page', () => {
		expect(sitemapXml([], siteUrl)).toContain(
			'<loc>https://car.coders.lt/</loc>'
		)
	})

	it('lists every known plate page', () => {
		const xml = sitemapXml([known('HUD898'), known('KNS754')], siteUrl)
		expect(xml).toContain('<loc>https://car.coders.lt/HUD898</loc>')
		expect(xml).toContain('<loc>https://car.coders.lt/KNS754</loc>')
	})

	it('sorts plates for a stable output', () => {
		const xml = sitemapXml([known('KNS754'), known('HUD898')], siteUrl)
		expect(xml.indexOf('HUD898')).toBeLessThan(xml.indexOf('KNS754'))
	})

	it('adds the data update time as lastmod', () => {
		const xml = sitemapXml(
			[known('HUD898', '2026-11-30T02:44:18.573Z')],
			siteUrl
		)
		expect(xml).toContain(
			'<loc>https://car.coders.lt/HUD898</loc><lastmod>2026-11-30T02:44:18.573Z</lastmod>'
		)
	})

	it('omits lastmod when the update time is unknown', () => {
		expect(sitemapXml([known('HUD898')], siteUrl)).not.toContain(
			'<lastmod>'
		)
	})

	it('omits lastmod when the update time is not a date', () => {
		expect(
			sitemapXml([known('HUD898', 'yesterday')], siteUrl)
		).not.toContain('<lastmod>')
	})

	it('declares the sitemap namespace', () => {
		expect(sitemapXml([], siteUrl)).toContain(
			'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
		)
	})
})

describe('robotsTxt', () => {
	it('allows crawling the whole site', () => {
		expect(robotsTxt(siteUrl)).toContain('User-agent: *\nAllow: /')
	})

	it('points crawlers to the sitemap', () => {
		expect(robotsTxt(siteUrl)).toContain(
			'Sitemap: https://car.coders.lt/sitemap.xml'
		)
	})
})
