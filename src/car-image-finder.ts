import type { CarImage } from './plate-lookup'

const WIKI_API = 'https://en.wikipedia.org/w/api.php'

export type PageCandidate = {
	title: string
	snippet: string
}

type SearchQuery = {
	make: string
	model: string
	year: string
}

// Model tokens dominate (distinguish "Audi A4" from "Audi"), make confirms the
// brand, the year nudges towards the matching generation article.
const relevance = (candidate: PageCandidate, query: SearchQuery): number => {
	const title = candidate.title.toLowerCase()
	const modelTokens = query.model.toLowerCase().split(/\s+/).filter(Boolean)
	const modelScore =
		modelTokens.filter((token) => title.includes(token)).length * 3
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

const searchPages = async (term: string): Promise<PageCandidate[]> => {
	const url = `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(term)}&srlimit=5&format=json`
	const response = await fetch(url)
	if (!response.ok) return []

	const json: any = await response.json()
	return (json.query?.search ?? []).map((result: any) => ({
		title: result.title,
		snippet: result.snippet ?? ''
	}))
}

const fetchPageThumbnail = async (title: string): Promise<string | null> => {
	const url = `${WIKI_API}?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&pithumbsize=1200&format=json`
	const response = await fetch(url)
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

	const term = [year, make, model].filter(Boolean).join(' ')
	const candidates = await searchPages(term)
	const ranked = rankCandidates(candidates, { make, model, year })

	for (const candidate of ranked) {
		const src = await fetchPageThumbnail(candidate.title)
		if (!src) continue
		return {
			src,
			pageUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(candidate.title)}`
		}
	}
	return null
}
