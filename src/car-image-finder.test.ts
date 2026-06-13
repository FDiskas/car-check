import { describe, expect, it } from 'bun:test'
import { rankCandidates } from './car-image-finder'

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
