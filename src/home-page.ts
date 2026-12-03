import { escapeMarkup as esc } from './escape-markup'
import { CONTENT_PAGES, pagePath } from './content-pages'
import { DISCLAIMER, privacyPath } from './legal'
import { SITE_NAME, absoluteUrl, jsonLdScript, metaTags, siteGraph } from './site'

const TITLE = `Automobilio patikra pagal numerį: draudimas, techninė apžiūra, eismo įvykiai | ${SITE_NAME}`
const DESCRIPTION =
	'Nemokama automobilio patikra pagal valstybinį numerį: privalomasis draudimas, techninė apžiūra, registracijos duomenys ir draustų eismo įvykių skaičius. Duomenys iš oficialių Lietuvos registrų.'

const guideLinks = (lang: 'lt' | 'en'): string =>
	CONTENT_PAGES.filter((page) => page.lang === lang)
		.map(
			(page) =>
				`<li><a href="${esc(pagePath(page))}">${esc(page.title)}</a></li>`
		)
		.join('')

/**
 * What a crawler without JavaScript reads on the home page. React replaces it
 * as soon as the app starts, so people see only the app.
 */
const staticContent = (): string => `<main style="max-width:46rem;margin:2rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;line-height:1.6;color:#e8e8ea">
<section lang="lt">
<h1>Automobilio patikra pagal numerį</h1>
<p>${esc(SITE_NAME)} yra nemokama Lietuvos automobilių patikra: įveskite valstybinį numerį ir vienoje vietoje pamatysite draudimo būklę, techninę apžiūrą, registracijos duomenis ir draustų eismo įvykių skaičių. Duomenys imami iš Lietuvos draudikų biuro (cab.lt) ir Regitros registrų. VIN kodo vesti nereikia.</p>
<h2>Ką tikriname</h2>
<ul>
<li>Privalomasis draudimas (TPVCA): ar galioja, draudikas, poliso numeris.</li>
<li>Techninė apžiūra: ar galioja ir kada baigiasi.</li>
<li>Registracijos duomenys: markė, modelis, techniniai duomenys. VIN kodas paslėptas.</li>
<li>Draustų eismo įvykių skaičius per 5 metus.</li>
</ul>
<h2>Straipsniai</h2>
<ul>${guideLinks('lt')}</ul>
<p>${esc(DISCLAIMER.lt)} <a href="${esc(privacyPath('lt'))}">Privatumo politika</a></p>
</section>
<section lang="en">
<h2>Lithuanian car check by plate number</h2>
<p>${esc(SITE_NAME)} is a free Lithuanian vehicle check: enter a licence plate and see insurance status, technical inspection, registration data and the number of insured accidents in one place. Data comes from the Lithuanian Motor Insurers’ Bureau (cab.lt) and the Regitra registry. No VIN needed.</p>
<ul>${guideLinks('en')}</ul>
<p>${esc(DISCLAIMER.en)} <a href="${esc(privacyPath('en'))}">Privacy policy</a></p>
</section>
</main>`

export type HomePageMeta = { siteUrl: string }

/** Meta tags, structured data and crawlable text for the home page. */
export function withHomeMeta(shell: string, meta: HomePageMeta): string {
	const url = absoluteUrl('/', meta.siteUrl)
	const tags = [
		...metaTags({
			title: TITLE,
			description: DESCRIPTION,
			canonical: url,
			lang: 'lt'
		}),
		jsonLdScript({
			'@context': 'https://schema.org',
			'@graph': [
				...siteGraph(meta.siteUrl),
				{
					'@type': 'WebApplication',
					name: SITE_NAME,
					url,
					description: DESCRIPTION,
					applicationCategory: 'UtilitiesApplication',
					operatingSystem: 'Any',
					inLanguage: ['lt', 'en'],
					offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
					publisher: { '@id': absoluteUrl('/#organization', meta.siteUrl) }
				}
			]
		})
	]
	return shell
		.replace(/<title>[^<]*<\/title>/, tags.join('\n\t'))
		.replace(/<html lang="[^"]*"/, '<html lang="lt"')
		.replace('<div id="root"></div>', `<div id="root">${staticContent()}</div>`)
}
