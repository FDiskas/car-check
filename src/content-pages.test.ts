import { describe, expect, it } from 'bun:test'
import {
	CONTENT_PAGES,
	alternatesOf,
	findContentPage,
	pagePath,
	renderContentPage
} from './content-pages'
import { withHomeMeta } from './home-page'
import { DISCLAIMER, privacyPath } from './legal'
import { llmsTxt } from './llms-txt'

const siteUrl = 'https://car.coders.lt'
const SHELL =
	'<!doctype html><html lang="en"><head><title>car.coders.lt</title></head><body><div id="root"></div></body></html>'

describe('CONTENT_PAGES', () => {
	it('has a page in each language for every topic', () => {
		for (const page of CONTENT_PAGES) {
			expect(alternatesOf(page).map((p) => p.lang).sort()).toEqual([
				'en',
				'lt'
			])
		}
	})

	it('has unique paths', () => {
		const paths = CONTENT_PAGES.map(pagePath)
		expect(new Set(paths).size).toBe(paths.length)
	})

	it('finds a page by language and slug only', () => {
		const page = CONTENT_PAGES[0]!
		expect(findContentPage(page.lang, page.slug)).toBe(page)
		expect(findContentPage(page.lang === 'lt' ? 'en' : 'lt', page.slug)).toBe(
			undefined
		)
	})
})

describe('renderContentPage', () => {
	const page = CONTENT_PAGES[0]!
	const html = renderContentPage(page, siteUrl)

	it('puts the answer in the HTML itself, without scripts to run', () => {
		expect(html).toContain(`<h1>${page.title}</h1>`)
		expect(html.match(/<script(?![^>]*ld\+json)/g)).toBeNull()
	})

	it('sets the page language, canonical and hreflang alternates', () => {
		expect(html).toContain(`<html lang="${page.lang}">`)
		expect(html).toContain(
			`<link rel="canonical" href="${siteUrl}${pagePath(page)}">`
		)
		expect(html).toContain('hreflang="lt"')
		expect(html).toContain('hreflang="en"')
	})

	it('describes the FAQ as FAQPage structured data', () => {
		expect(html).toContain('"@type":"FAQPage"')
		expect(html).toContain('"@type":"Organization"')
	})

	it('stays indexable', () => {
		expect(html).not.toContain('noindex')
		expect(withHomeMeta(SHELL, { siteUrl })).not.toContain('noindex')
	})

	it('names the site the same way everywhere', () => {
		expect(html).toContain('| car.coders.lt</title>')
		expect(html).toContain('<meta property="og:site_name" content="car.coders.lt">')
		expect(html).not.toContain('CarApi')
	})
})

describe('withHomeMeta', () => {
	const html = withHomeMeta(SHELL, { siteUrl })

	it('puts crawlable text in the root element', () => {
		const text = html
			.replace(/<script[\s\S]*?<\/script>/g, '')
			.replace(/<[^>]+>/g, ' ')
			.split(/\s+/)
			.filter(Boolean)
		expect(text.length).toBeGreaterThan(150)
	})

	it('has a Lithuanian title, description and canonical', () => {
		expect(html).toContain('<html lang="lt"')
		expect(html).toContain('<title>Automobilio patikra pagal numerį')
		expect(html).toContain('<meta name="description"')
		expect(html).toContain(`<link rel="canonical" href="${siteUrl}/">`)
	})

	it('adds WebApplication structured data', () => {
		expect(html).toContain('"@type":"WebApplication"')
	})

	it('links to every answer page', () => {
		for (const page of CONTENT_PAGES) {
			expect(html).toContain(`href="${pagePath(page)}"`)
		}
	})
})

describe('llmsTxt', () => {
	const text = llmsTxt(siteUrl)

	it('starts with the site name and a summary', () => {
		expect(text).toStartWith('# car.coders.lt\n\n> ')
	})

	it('links the OpenAPI description and every answer page', () => {
		expect(text).toContain(`${siteUrl}/api/json`)
		for (const page of CONTENT_PAGES) {
			expect(text).toContain(`${siteUrl}${pagePath(page)}`)
		}
	})
})

describe('privacy policy and disclaimer', () => {
	it('exists at the path the app links to, in both languages', () => {
		for (const lang of ['lt', 'en'] as const) {
			const path = privacyPath(lang)
			expect(CONTENT_PAGES.some((page) => pagePath(page) === path)).toBe(true)
		}
	})

	it('puts the unofficial-tool disclaimer in the footer of every page and on the home page', () => {
		for (const page of CONTENT_PAGES) {
			expect(renderContentPage(page, siteUrl)).toContain(DISCLAIMER[page.lang])
		}
		const home = withHomeMeta(SHELL, { siteUrl })
		expect(home).toContain(DISCLAIMER.lt)
		expect(home).toContain(DISCLAIMER.en)
	})

	it('states the Lithuanian disclaimer in the required words', () => {
		expect(DISCLAIMER.lt).toBe(
			'Tai neoficialus, su VĮ „Regitra“ ir Lietuvos Respublikos transporto priemonių draudikų biuru (CAB) nesusijęs įrankis. Duomenys yra informacinio pobūdžio, už jų tikslumą neatsakome.'
		)
	})

	it('fills in the contact, and never leaves the placeholder', () => {
		for (const page of CONTENT_PAGES) {
			const html = renderContentPage(page, siteUrl, 'privacy@example.com')
			expect(html).not.toContain('{contact}')
			if (page.key === 'privacy') expect(html).toContain('privacy@example.com')
		}
	})

	it('links the contact: mailto for an email, a plain link for https, text otherwise', () => {
		const privacy = CONTENT_PAGES.find((page) => page.key === 'privacy')!
		const render = (contact: string) => renderContentPage(privacy, siteUrl, contact)
		expect(render('privacy@example.com')).toContain(
			'<a href="mailto:privacy@example.com">privacy@example.com</a>'
		)
		expect(render('mailto:privacy@example.com')).toContain(
			'<a href="mailto:privacy@example.com">privacy@example.com</a>'
		)
		expect(render('https://example.com/contact?a=1&b=2')).toContain(
			'<a href="https://example.com/contact?a=1&amp;b=2" rel="noopener">'
		)
		const unsafe = render('javascript:alert(1)')
		expect(unsafe).not.toContain('href="javascript')
		expect(unsafe).not.toContain('{contact}')
	})

	it('does not claim zero retention while results are cached', () => {
		const privacy = CONTENT_PAGES.filter((page) => page.key === 'privacy')
		for (const page of privacy) {
			const html = renderContentPage(page, siteUrl)
			expect(html).toMatch(/30/)
			expect(html).not.toMatch(/nekaupiami|not stored|no data is stored/i)
		}
	})
})
