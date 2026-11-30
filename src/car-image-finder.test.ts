import { describe, expect, it } from 'bun:test'
import {
	parseProductionYears,
	pickGeneration,
	rankCandidates
} from './car-image-finder'

const candidate = (title: string, snippet = '') => ({ title, snippet })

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

	it('reads a simple range', () => {
		expect(parseProductionYears(infobox('1998–2004'), 2026)).toEqual({
			from: 1998,
			to: 2004
		})
	})

	it('uses only the first entry, ignoring later body styles', () => {
		expect(
			parseProductionYears(
				infobox('2008–2013<br>2011–2016 (cabriolet)'),
				2026
			)
		).toEqual({ from: 2008, to: 2013 })
	})

	it('reads the first item of a list template', () => {
		expect(
			parseProductionYears(
				infobox('{{ubl|2003–2009|2005–2010 (USA)}}'),
				2026
			)
		).toEqual({ from: 2003, to: 2009 })
	})

	it('treats "present" as the current year', () => {
		expect(parseProductionYears(infobox('2019–present'), 2026)).toEqual({
			from: 2019,
			to: 2026
		})
	})

	it('reads a single production year', () => {
		expect(parseProductionYears(infobox('June 2001'), 2026)).toEqual({
			from: 2001,
			to: 2001
		})
	})

	it('when there is no production field, returns null', () => {
		expect(parseProductionYears('{{Infobox company}}', 2026)).toBeNull()
	})

	it('when the field has no years, returns null', () => {
		expect(parseProductionYears(infobox('unknown'), 2026)).toBeNull()
	})
})

describe('pickGeneration', () => {
	const dated = (title: string, from: number, to: number) => ({
		title,
		snippet: '',
		production: { from, to }
	})

	it('picks the narrowest article covering the year', () => {
		const picked = pickGeneration(
			[
				dated('Subaru Legacy', 1989, 2025),
				dated('Subaru Legacy (third generation)', 1998, 2004)
			],
			2002
		)
		expect(picked!.title).toBe('Subaru Legacy (third generation)')
	})

	it('ignores generations that do not cover the year', () => {
		const picked = pickGeneration(
			[
				dated('Subaru Legacy', 1989, 2025),
				dated('Subaru Legacy (fourth generation)', 2003, 2009)
			],
			2002
		)
		expect(picked!.title).toBe('Subaru Legacy')
	})

	it('includes both boundary years', () => {
		const generation = dated('Volkswagen Golf Mk7', 2012, 2020)
		expect(pickGeneration([generation], 2012)).toBe(generation)
		expect(pickGeneration([generation], 2020)).toBe(generation)
	})

	it('skips candidates without known production years', () => {
		const picked = pickGeneration(
			[{ title: 'Audi A4 (B9)', snippet: '', production: null }],
			2018
		)
		expect(picked).toBeNull()
	})

	it('when nothing covers the year, returns null', () => {
		expect(
			pickGeneration([dated('Audi A4 (B5)', 1994, 2001)], 2018)
		).toBeNull()
	})
})
