import { describe, expect, it } from 'bun:test'
import { CONTENT_PAGES } from './content-pages'
import { robotsTxt, sitemapXml } from './sitemap'

const siteUrl = 'https://car.coders.lt'

describe('sitemapXml', () => {
	it('with no answer pages, lists only the home page', () => {
		const xml = sitemapXml(siteUrl, [])
		expect(xml.match(/<url>/g)).toHaveLength(1)
		expect(xml).toContain('<loc>https://car.coders.lt/</loc>')
	})

	it('lists every answer page with its language versions', () => {
		const xml = sitemapXml(siteUrl)
		for (const page of CONTENT_PAGES) {
			expect(xml).toContain(
				`<loc>https://car.coders.lt/${page.lang}/${page.slug}</loc>`
			)
		}
		expect(xml).toContain('hreflang="lt"')
		expect(xml).toContain('hreflang="en"')
	})

	it('lists only the home page and the answer pages, never a plate', () => {
		const xml = sitemapXml(siteUrl)
		expect(xml.match(/<loc>/g)).toHaveLength(1 + CONTENT_PAGES.length)
	})

	it('declares the sitemap namespace', () => {
		expect(sitemapXml(siteUrl, [])).toContain(
			'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
		)
	})
})

describe('robotsTxt', () => {
	it('allows crawling the whole site', () => {
		expect(robotsTxt(siteUrl)).toContain('User-agent: *\nAllow: /')
	})

	it('keeps crawlers off the raw app shell', () => {
		expect(robotsTxt(siteUrl)).toContain('Disallow: /app-shell')
	})

	it('points crawlers to the sitemap', () => {
		expect(robotsTxt(siteUrl)).toContain(
			'Sitemap: https://car.coders.lt/sitemap.xml'
		)
	})
})
