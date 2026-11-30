import type { CarImage, CarYear } from './plate-lookup'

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
// "2003", "June 2001", "July 5, 2003", "October&nbsp;2013"
const DATE_PATTERN =
	/(?:\b([a-z]{3,9})\.?(?:\s|&nbsp;)+(?:\d{1,2},?\s+)?)?\b((?:19|20)\d{2})\b/gi
const MONTH_NAMES = [
	'january',
	'february',
	'march',
	'april',
	'may',
	'june',
	'july',
	'august',
	'september',
	'october',
	'november',
	'december'
]
const MONTHS_PER_YEAR = 12
const MIN_MONTH_ABBREVIATION = 3
// Model year Y goes on sale in the summer of Y-1, e.g. a 2010 BMW 528i is an E60 built in 2009
const MODEL_YEAR_LEAD_YEARS = 0.5
const SAME_OVERLAP_TOLERANCE_YEARS = 1 / 365

export type PageCandidate = {
	title: string
	snippet: string
}

type SearchQuery = {
	make: string
	model: string
	year: string
}

/** Decimal years, end exclusive: all of 2010 is { from: 2010, to: 2011 } */
export type YearRange = {
	from: number
	to: number
}

export type DatedCandidate = PageCandidate & {
	production: YearRange | null
}

// NFD splits "Š" into "S" plus a combining mark, so "Škoda" still matches SKODA
const lettersAndDigits = (text: string): string =>
	text.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')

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

/** Article naming this make, e.g. not "Semi-trailer" for a KRONE */
const isAboutMake = (candidate: PageCandidate, query: SearchQuery): boolean =>
	lettersAndDigits(candidate.title).includes(lettersAndDigits(query.make))

/** Article about this make and model, e.g. not "Subaru Outback" for a Legacy */
const isAboutModel = (
	candidate: PageCandidate,
	query: SearchQuery
): boolean => {
	const title = candidate.title.toLowerCase()
	return (
		isAboutMake(candidate, query) &&
		modelTokens(query).some((token) => title.includes(token))
	)
}

const monthIndex = (word: string | undefined): number | null => {
	const name = word?.toLowerCase() ?? ''
	if (name.length < MIN_MONTH_ABBREVIATION) return null
	const index = MONTH_NAMES.findIndex((month) => month.startsWith(name))
	return index < 0 ? null : index
}

/**
 * Production period in the automobile infobox, e.g. "1998–2004" or
 * "September 2009–2016". A year without a month counts as the whole year.
 */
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

	const dates = [...primary.matchAll(DATE_PATTERN)].map(
		([, word, year]) => ({ year: Number(year), month: monthIndex(word) })
	)
	const starts = dates.map(
		({ year, month }) => year + (month ?? 0) / MONTHS_PER_YEAR
	)
	const ends = dates.map(({ year, month }) =>
		month === null ? year + 1 : year + (month + 1) / MONTHS_PER_YEAR
	)
	if (/present/i.test(primary)) ends.push(currentYear + 1)
	return { from: Math.min(...starts), to: Math.max(...ends) }
}

/** When a car of this year left the factory */
export const buildPeriod = ({ year, kind }: CarYear): YearRange => {
	const lead = kind === 'model' ? MODEL_YEAR_LEAD_YEARS : 0
	return { from: year - lead, to: year + 1 - lead }
}

const overlap = (a: YearRange, b: YearRange): number =>
	Math.min(a.to, b.to) - Math.max(a.from, b.from)

const span = (range: YearRange): number => range.to - range.from

/**
 * The generation whose production overlaps most of the car's build period.
 * Around a model change both generations may cover the year, so overlap
 * decides; on a tie the narrowest wins, as the model's main article covers
 * every generation.
 */
export const pickGeneration = (
	candidates: DatedCandidate[],
	built: YearRange
): DatedCandidate | null => {
	const fitsBetter = (candidate: YearRange, best: YearRange): boolean => {
		const difference = overlap(candidate, built) - overlap(best, built)
		if (Math.abs(difference) > SAME_OVERLAP_TOLERANCE_YEARS)
			return difference > 0
		return span(candidate) < span(best)
	}
	return candidates
		.filter(
			(candidate) =>
				candidate.production && overlap(candidate.production, built) > 0
		)
		.reduce<DatedCandidate | null>(
			(best, candidate) =>
				!best || fitsBetter(candidate.production!, best.production!)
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
	query: SearchQuery,
	year: CarYear | null
): Promise<PageCandidate[]> => {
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
	const generation = pickGeneration(dated, buildPeriod(year))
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
	year: CarYear | null
): Promise<CarImage | null> => {
	// A make alone finds the brand's logo at best and a namesake at worst
	if (!make.trim() || !model.trim()) return null

	const query = { make, model, year: year ? String(year.year) : '' }
	const term = [query.year, make, model].filter(Boolean).join(' ')
	const aboutMake = (await searchPages(term)).filter((candidate) =>
		isAboutMake(candidate, query)
	)
	const ranked = rankCandidates(aboutMake, query)
	const ordered = await withMatchingGenerationFirst(ranked, query, year)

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
