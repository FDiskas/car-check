import type { CarImage } from './plate-lookup'

import { version } from '../package.json'

const WIKI_API = 'https://en.wikipedia.org/w/api.php'
// Wikimedia throttles requests without an identifying User-Agent (HTTP 429)
const WIKI_HEADERS = {
	'User-Agent': `car-check/${version} (https://github.com/FDiskas/car-check)`
}
const SEARCH_LIMIT = 10
// Each candidate costs one infobox request
const MAX_GENERATION_CANDIDATES = 5
const YEAR_PATTERN = /\b(?:19|20)\d{2}\b/
const YEARS_PATTERN = new RegExp(YEAR_PATTERN.source, 'g')

export type PageCandidate = {
	title: string
	snippet: string
}

type SearchQuery = {
	make: string
	model: string
	year: string
}

export type YearRange = {
	from: number
	to: number
}

export type DatedCandidate = PageCandidate & {
	production: YearRange | null
}

const lettersAndDigits = (text: string): string =>
	text.toLowerCase().replace(/[^a-z0-9]/g, '')

const modelTokens = (query: SearchQuery): string[] =>
	query.model.toLowerCase().split(/\s+/).filter(Boolean)

// Model tokens dominate (distinguish "Audi A4" from "Audi"), make confirms the
// brand, the year nudges towards the matching generation article.
const relevance = (candidate: PageCandidate, query: SearchQuery): number => {
	const title = candidate.title.toLowerCase()
	const modelScore =
		modelTokens(query).filter((token) => title.includes(token)).length * 3
	const makeScore = title.includes(query.make.toLowerCase()) ? 2 : 0
	const yearScore = query.year
		? candidate.title.includes(query.year)
			? 2
			: candidate.snippet.includes(query.year)
				? 1
				: 0
		: 0
	return modelScore + makeScore + yearScore
}

export const rankCandidates = (
	candidates: PageCandidate[],
	query: SearchQuery
): PageCandidate[] =>
	candidates
		.map((candidate, index) => ({ candidate, index }))
		.sort(
			(a, b) =>
				relevance(b.candidate, query) - relevance(a.candidate, query) ||
				a.index - b.index
		)
		.map(({ candidate }) => candidate)

/** Article about this make and model, e.g. not "Subaru Outback" for a Legacy */
const isAboutModel = (
	candidate: PageCandidate,
	query: SearchQuery
): boolean => {
	const title = candidate.title.toLowerCase()
	return (
		lettersAndDigits(title).includes(lettersAndDigits(query.make)) &&
		modelTokens(query).some((token) => title.includes(token))
	)
}

/** Years in the automobile infobox `production` field, e.g. "1998–2004" */
export const parseProductionYears = (
	wikitext: string,
	currentYear: number
): YearRange | null => {
	const field = wikitext.match(/\|\s*production\s*=([^\n]*)/)?.[1] ?? ''
	// Later entries are body styles or other markets ("2011–2016 (cabriolet)")
	// that would stretch the range into the next generation
	const primary = field
		.split(/<br\s*\/?>|\|/)
		.find((entry) => YEAR_PATTERN.test(entry))
	if (!primary) return null

	const years = [...primary.matchAll(YEARS_PATTERN)].map(Number)
	if (/present/i.test(primary)) years.push(currentYear)
	return { from: Math.min(...years), to: Math.max(...years) }
}

/**
 * The model's main article covers every generation, so among the articles
 * whose production years include the car's year the narrowest one wins.
 */
export const pickGeneration = (
	candidates: DatedCandidate[],
	year: number
): DatedCandidate | null => {
	const span = (range: YearRange) => range.to - range.from
	const covering = candidates.filter(
		(candidate) =>
			candidate.production &&
			candidate.production.from <= year &&
			year <= candidate.production.to
	)
	return covering.reduce<DatedCandidate | null>(
		(best, candidate) =>
			!best || span(candidate.production!) < span(best.production!)
				? candidate
				: best,
		null
	)
}

const searchPages = async (term: string): Promise<PageCandidate[]> => {
	const url = `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(term)}&srlimit=${SEARCH_LIMIT}&format=json`
	const response = await fetch(url, { headers: WIKI_HEADERS })
	if (!response.ok) return []

	const json: any = await response.json()
	return (json.query?.search ?? []).map((result: any) => ({
		title: result.title,
		snippet: result.snippet ?? ''
	}))
}

const fetchProductionYears = async (
	title: string
): Promise<YearRange | null> => {
	const url = `${WIKI_API}?action=query&prop=revisions&rvprop=content&rvslots=main&rvsection=0&redirects=1&titles=${encodeURIComponent(title)}&format=json&formatversion=2`
	const response = await fetch(url, { headers: WIKI_HEADERS })
	if (!response.ok) return null

	const json: any = await response.json()
	const wikitext =
		json.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content
	if (typeof wikitext !== 'string') return null
	return parseProductionYears(wikitext, new Date().getFullYear())
}

const withMatchingGenerationFirst = async (
	ranked: PageCandidate[],
	query: SearchQuery
): Promise<PageCandidate[]> => {
	const year = Number(query.year)
	if (!year) return ranked

	const dated = await Promise.all(
		ranked
			.filter((candidate) => isAboutModel(candidate, query))
			.slice(0, MAX_GENERATION_CANDIDATES)
			.map(async (candidate) => ({
				...candidate,
				production: await fetchProductionYears(candidate.title).catch(
					() => null
				)
			}))
	)
	const generation = pickGeneration(dated, year)
	if (!generation) return ranked
	return [
		generation,
		...ranked.filter((candidate) => candidate.title !== generation.title)
	]
}

const fetchPageThumbnail = async (title: string): Promise<string | null> => {
	const url = `${WIKI_API}?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&pithumbsize=1200&format=json`
	const response = await fetch(url, { headers: WIKI_HEADERS })
	if (!response.ok) return null

	const json: any = await response.json()
	const pages = json.query?.pages
	if (!pages) return null

	const pageId = Object.keys(pages)[0]!
	return pages[pageId]?.thumbnail?.source ?? null
}

export const findCarImage = async (
	make: string,
	model: string,
	year: string
): Promise<CarImage | null> => {
	if (!make.trim()) return null

	const query = { make, model, year }
	const term = [year, make, model].filter(Boolean).join(' ')
	const ranked = rankCandidates(await searchPages(term), query)
	const ordered = await withMatchingGenerationFirst(ranked, query)

	for (const candidate of ordered) {
		const src = await fetchPageThumbnail(candidate.title)
		if (!src) continue
		return {
			src,
			pageUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(candidate.title)}`
		}
	}
	return null
}
