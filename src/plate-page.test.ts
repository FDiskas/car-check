import { describe, expect, it } from 'bun:test'
import { withPlateMeta } from './plate-page'
import { PlateNumber } from './plate-number'

const SHELL =
	'<html><head>\n\t<title>CarApi</title>\n</head><body></body></html>'
const plate = PlateNumber.tryParse('HUD898')!
const siteUrl = 'https://car.coders.lt'

const render = (make: string, model: string | null) =>
	withPlateMeta(SHELL, {
		plate,
		vehicle: { make, model, imageUrl: null },
		siteUrl
	})

describe('withPlateMeta', () => {
	it('replaces the title with plate, make and model', () => {
		expect(render('BMW', 'X4')).toContain(
			'<title>HUD898 – BMW X4 | car.coders.lt</title>'
		)
	})

	it('when the model is unknown, the title names the make only', () => {
		expect(render('BMW', null)).toContain(
			'<title>HUD898 – BMW | car.coders.lt</title>'
		)
	})

	it('adds a canonical link to the plate page', () => {
		expect(render('BMW', 'X4')).toContain(
			'<link rel="canonical" href="https://car.coders.lt/HUD898">'
		)
	})

	it('keeps the page out of search results', () => {
		expect(render('BMW', 'X4')).toContain(
			'<meta name="robots" content="noindex">'
		)
	})

	it('adds a description naming the vehicle', () => {
		expect(render('BMW', 'X4')).toMatch(
			/<meta name="description" content="BMW X4 \(HUD898\): [^"]+">/
		)
	})

	it('escapes HTML in vehicle names', () => {
		expect(render('<script>"', null)).not.toContain('<script>')
	})

	it('leaves the rest of the shell untouched', () => {
		expect(render('BMW', 'X4')).toEndWith('</head><body></body></html>')
	})
})

describe('withPlateMeta Open Graph', () => {
	const renderWithImage = (imageUrl: string | null) =>
		withPlateMeta(SHELL, {
			plate,
			vehicle: { make: 'BMW', model: 'X4', imageUrl },
			siteUrl
		})

	it('adds the car photo as og:image', () => {
		expect(
			renderWithImage('https://upload.wikimedia.org/x4.jpg')
		).toContain(
			'<meta property="og:image" content="https://upload.wikimedia.org/x4.jpg">'
		)
	})

	it('without a photo, leaves out og:image', () => {
		expect(renderWithImage(null)).not.toContain('og:image')
	})

	it('points og:url at the canonical plate page', () => {
		expect(renderWithImage(null)).toContain(
			'<meta property="og:url" content="https://car.coders.lt/HUD898">'
		)
	})

	it('escapes ampersands in the photo URL', () => {
		expect(renderWithImage('https://img.test/a.jpg?w=1&h=2')).toContain(
			'content="https://img.test/a.jpg?w=1&amp;h=2"'
		)
	})
})
