import { afterEach, describe, expect, it, spyOn } from 'bun:test'
import {
	buildPeriod,
	findCarImage,
	parseProductionYears,
	pickGeneration,
	rankCandidates
} from './car-image-finder'

const candidate = (title: string, snippet = '') => ({ title, snippet })

describe('findCarImage', () => {
	const COIN_IMAGE = 'https://upload.wikimedia.org/coin.jpg'

	/** Wikipedia that finds only the given titles, each with a thumbnail */
	const stubWikipedia = (titles: string[]) =>
		spyOn(globalThis, 'fetch').mockImplementation((async (
			input: string | URL | Request
		) => {
			const url = new URL(String(input))
			const body =
				url.searchParams.get('list') === 'search'
					? { query: { search: titles.map((title) => ({ title })) } }
					: { query: { pages: { 1: { thumbnail: { source: COIN_IMAGE } } } } }
			return Response.json(body)
		}) as typeof fetch)

	afterEach(() => {
		;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
	})

	it('without a model, returns null without searching', async () => {
		const wikipedia = stubWikipedia(['Krone (company)'])

		expect(await findCarImage('KRONE', '', null)).toBeNull()
		expect(wikipedia).not.toHaveBeenCalled()
	})

	it('when no article mentions the make, returns null', async () => {
		stubWikipedia(['Semi-trailer', 'Crown (currency)'])

		expect(await findCarImage('KRONE', 'SD', null)).toBeNull()
	})

	it('matches a make spelled with diacritics in the article title', async () => {
		stubWikipedia(['Škoda Octavia'])

		expect(await findCarImage('SKODA', 'OCTAVIA', null)).toMatchObject({
			src: COIN_IMAGE
		})
	})
})

describe('rankCandidates', () => {
	it('when given no candidates, returns an empty list', () => {
		expect(
			rankCandidates([], { make: 'AUDI', model: 'A4', year: '2018' })
		).toEqual([])
	})

	it('prefers a title containing the model over an unrelated one', () => {
		const ranked = rankCandidates(
			[candidate('Audi'), candidate('Audi A4 (B9)')],
			{ make: 'AUDI', model: 'A4', year: '' }
		)
		expect(ranked[0]!.title).toBe('Audi A4 (B9)')
	})

	it('among model matches, prefers the one mentioning the year', () => {
		const ranked = rankCandidates(
			[
				candidate('Audi A4 (B5)', 'produced from 1994 to 2001'),
				candidate('Audi A4 (B9)', 'introduced in 2015, facelift 2018')
			],
			{ make: 'AUDI', model: 'A4', year: '2018' }
		)
		expect(ranked[0]!.title).toBe('Audi A4 (B9)')
	})

	it('matches model tokens partially when the model has several words', () => {
		const ranked = rankCandidates(
			[candidate('Volkswagen'), candidate('Volkswagen Golf Mk7')],
			{ make: 'VW', model: 'GOLF VARIANT', year: '' }
		)
		expect(ranked[0]!.title).toBe('Volkswagen Golf Mk7')
	})

	it('keeps the search-engine order when scores are tied', () => {
		const ranked = rankCandidates(
			[candidate('Audi A4 (B8)'), candidate('Audi A4 (B9)')],
			{ make: 'AUDI', model: 'A4', year: '' }
		)
		expect(ranked.map((r) => r.title)).toEqual([
			'Audi A4 (B8)',
			'Audi A4 (B9)'
		])
	})

	it('compares titles case-insensitively', () => {
		const ranked = rankCandidates(
			[candidate('Some Page'), candidate('audi a4')],
			{ make: 'AUDI', model: 'A4', year: '' }
		)
		expect(ranked[0]!.title).toBe('audi a4')
	})
})

describe('parseProductionYears', () => {
	const infobox = (production: string) =>
		`{{Infobox automobile\n| name = Car\n| production = ${production}\n| assembly = Japan\n}}`

	it('reads a simple range, including the whole last year', () => {
		expect(parseProductionYears(infobox('1998–2004'), 2026)).toEqual({
			from: 1998,
			to: 2005
		})
	})

	it('uses only the first entry, ignoring later body styles', () => {
		expect(
			parseProductionYears(
				infobox('2008–2013<br>2011–2016 (cabriolet)'),
				2026
			)
		).toEqual({ from: 2008, to: 2014 })
	})

	it('reads the first item of a list template', () => {
		expect(
			parseProductionYears(
				infobox('{{ubl|2003–2009|2005–2010 (USA)}}'),
				2026
			)
		).toEqual({ from: 2003, to: 2010 })
	})

	it('treats "present" as the whole current year', () => {
		expect(parseProductionYears(infobox('2019–present'), 2026)).toEqual({
			from: 2019,
			to: 2027
		})
	})

	it('reads a single production year', () => {
		expect(parseProductionYears(infobox('2001'), 2026)).toEqual({
			from: 2001,
			to: 2002
		})
	})

	it('starts a range at the beginning of its start month', () => {
		const range = parseProductionYears(infobox('September 2009–2016'), 2026)
		expect(range!.from).toBeCloseTo(2009 + 8 / 12)
	})

	it('ends a range at the end of its end month', () => {
		const range = parseProductionYears(
			infobox('December 2004 – October&nbsp;2013'),
			2026
		)
		expect(range!.to).toBeCloseTo(2013 + 10 / 12)
	})

	it('reads a month written before a day of the month', () => {
		const range = parseProductionYears(infobox('July 5, 2003 – 2010'), 2026)
		expect(range).toEqual({ from: 2003.5, to: 2011 })
	})

	it('reads abbreviated month names', () => {
		const range = parseProductionYears(infobox('Sept. 2009–2016'), 2026)
		expect(range!.from).toBeCloseTo(2009 + 8 / 12)
	})

	it('ignores words before a year that are not months', () => {
		expect(parseProductionYears(infobox('since 2003'), 2026)).toEqual({
			from: 2003,
			to: 2004
		})
	})

	it('when there is no production field, returns null', () => {
		expect(parseProductionYears('{{Infobox company}}', 2026)).toBeNull()
	})

	it('when the field has no years, returns null', () => {
		expect(parseProductionYears(infobox('unknown'), 2026)).toBeNull()
	})
})

describe('buildPeriod', () => {
	it('covers the whole calendar year for a production year', () => {
		expect(buildPeriod({ year: 2010, kind: 'production' })).toEqual({
			from: 2010,
			to: 2011
		})
	})

	it('starts a model year in the middle of the previous year', () => {
		expect(buildPeriod({ year: 2010, kind: 'model' })).toEqual({
			from: 2009.5,
			to: 2010.5
		})
	})
})

describe('pickGeneration', () => {
	const dated = (title: string, from: number, to: number) => ({
		title,
		snippet: '',
		production: { from, to }
	})
	const builtIn = (year: number) => buildPeriod({ year, kind: 'production' })
	const modelYear = (year: number) => buildPeriod({ year, kind: 'model' })

	it('picks the narrowest article covering the year', () => {
		const picked = pickGeneration(
			[
				dated('Subaru Legacy', 1989, 2026),
				dated('Subaru Legacy (third generation)', 1998, 2005)
			],
			builtIn(2002)
		)
		expect(picked!.title).toBe('Subaru Legacy (third generation)')
	})

	it('ignores generations that do not cover the year', () => {
		const picked = pickGeneration(
			[
				dated('Subaru Legacy', 1989, 2026),
				dated('Subaru Legacy (fourth generation)', 2003, 2010)
			],
			builtIn(2002)
		)
		expect(picked!.title).toBe('Subaru Legacy')
	})

	it('includes the first production year', () => {
		const generation = dated('Volkswagen Golf Mk7', 2012, 2021)
		expect(pickGeneration([generation], builtIn(2012))).toBe(generation)
	})

	it('includes the last production year', () => {
		const generation = dated('Volkswagen Golf Mk7', 2012, 2021)
		expect(pickGeneration([generation], builtIn(2020))).toBe(generation)
	})

	it('at a model change, picks the generation that built most of the model year', () => {
		const picked = pickGeneration(
			[
				dated('BMW 5 Series (F10)', 2009 + 8 / 12, 2017),
				dated('BMW 5 Series (E60)', 2003.5, 2011),
				dated('BMW 5 Series', 1972, 2027)
			],
			modelYear(2010)
		)
		expect(picked!.title).toBe('BMW 5 Series (E60)')
	})

	it('picks the new generation for the first model year it alone was built in', () => {
		const picked = pickGeneration(
			[
				dated('BMW 5 Series (E60)', 2003.5, 2011),
				dated('BMW 5 Series (F10)', 2009 + 8 / 12, 2017)
			],
			modelYear(2011)
		)
		expect(picked!.title).toBe('BMW 5 Series (F10)')
	})

	it('skips candidates without known production years', () => {
		const picked = pickGeneration(
			[{ title: 'Audi A4 (B9)', snippet: '', production: null }],
			builtIn(2018)
		)
		expect(picked).toBeNull()
	})

	it('when nothing covers the year, returns null', () => {
		expect(
			pickGeneration([dated('Audi A4 (B5)', 1994, 2002)], builtIn(2018))
		).toBeNull()
	})
})
