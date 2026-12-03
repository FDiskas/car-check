import { escapeMarkup as esc } from './escape-markup'
import {
	SITE_NAME,
	absoluteUrl,
	jsonLdScript,
	metaTags,
	siteGraph,
	type SiteLanguage
} from './site'

/**
 * Plain, server-rendered answer pages. They exist so that a crawler or an AI
 * assistant that does not run JavaScript still finds text that answers
 * "how do I check a car by its plate number" in Lithuanian and English.
 */

type Section = {
	heading: string
	paragraphs?: string[]
	list?: string[]
	ordered?: boolean
}

export type ContentPage = {
	/** Shared by the LT and EN version of the same page */
	key: string
	lang: SiteLanguage
	slug: string
	title: string
	description: string
	intro: string
	sections: Section[]
	faq: { question: string; answer: string }[]
}

/** Last time the texts were reviewed against the data sources */
const UPDATED = '2026-12-03'

export const CONTENT_PAGES: ContentPage[] = [
	{
		key: 'insurance',
		lang: 'lt',
		slug: 'kaip-patikrinti-draudima-pagal-numeri',
		title: 'Kaip patikrinti automobilio draudimą pagal numerį',
		description:
			'Nemokamai patikrinkite, ar automobilis turi galiojantį privalomąjį civilinės atsakomybės draudimą (TPVCA). Reikia tik valstybinio numerio, duomenys iš Lietuvos draudikų biuro.',
		intro:
			'Ar automobilis apdraustas, galima sužinoti žinant tik jo valstybinį numerį. Tai svarbu pirkėjui, nuomotojui ir kiekvienam, kuris nori įsitikinti, kad automobilis gali važiuoti legaliai.',
		sections: [
			{
				heading: 'Kaip patikrinti',
				list: [
					`Pagrindiniame ${SITE_NAME} puslapyje įveskite valstybinį numerį, pvz., ABC123.`,
					'Svetainė pasiteirauja Lietuvos draudikų biuro (cab.lt) duomenų bazėje.',
					'Gaunate atsakymą, ar yra galiojantis privalomasis draudimas, kas yra draudikas ir koks poliso numeris.'
				],
				ordered: true
			},
			{
				heading: 'Ką parodo rezultatas',
				list: [
					'ar automobilis turi galiojantį privalomąjį civilinės atsakomybės draudimą (TPVCA);',
					'draudiko pavadinimą ir poliso numerį;',
					'draudiko kontaktus, jei jie yra Lietuvos draudikų biuro duomenyse.'
				]
			},
			{
				heading: 'Ko rezultatas nepasako',
				paragraphs: [
					'Tikrinamas tik privalomasis TPVCA draudimas. Savanoriško draudimo (pavyzdžiui, kasko) ir draudimo sumos čia nematysite. Rezultatas gali būti saugomas serveryje iki 30 dienų, todėl prieš pirkdami ar atiduodami automobilį patikrinkite jį ir tiesiogiai cab.lt.'
				]
			}
		],
		faq: [
			{
				question: 'Ar draudimo patikra nemokama?',
				answer: 'Taip. Nereikia registruotis ar mokėti.'
			},
			{
				question: 'Ar reikia žinoti VIN kodą?',
				answer: 'Ne. Pakanka valstybinio numerio.'
			},
			{
				question: 'Iš kur imami duomenys?',
				answer:
					'Iš Lietuvos draudikų biuro (cab.lt) duomenų bazės. Tai oficialus privalomojo draudimo duomenų šaltinis.'
			},
			{
				question: 'Ką daryti, jei sakoma, kad draudimo nėra?',
				answer:
					'Pasitikslinkite pas savininką ar draudiką ir pakartokite patikrą cab.lt. Polisas galėjo būti sudarytas visai neseniai, o čia rodomas rezultatas gali būti senesnis.'
			}
		]
	},
	{
		key: 'insurance',
		lang: 'en',
		slug: 'check-insurance-by-plate-number',
		title: 'How to check a car’s insurance by plate number in Lithuania',
		description:
			'Check for free whether a car has valid mandatory third-party liability insurance (MTPL). You only need the licence plate; the data comes from the Lithuanian Motor Insurers’ Bureau.',
		intro:
			'You can find out whether a car is insured knowing only its licence plate. This matters to buyers, renters and anyone who wants to be sure a car is legal to drive.',
		sections: [
			{
				heading: 'How to check',
				list: [
					`Enter the licence plate, for example ABC123, on the ${SITE_NAME} home page.`,
					'The site queries the database of the Lithuanian Motor Insurers’ Bureau (cab.lt).',
					'You get the answer: whether a valid mandatory policy exists, who the insurer is and the policy number.'
				],
				ordered: true
			},
			{
				heading: 'What the result shows',
				list: [
					'whether the car has valid mandatory third-party liability insurance (MTPL);',
					'the insurer’s name and the policy number;',
					'the insurer’s contact details, when they are in the Bureau’s data.'
				]
			},
			{
				heading: 'What the result does not tell you',
				paragraphs: [
					'Only the mandatory MTPL policy is checked. Voluntary insurance (such as comprehensive cover) and the sum insured are not shown. A result may be kept on the server for up to 30 days, so before buying or handing over a car also check cab.lt directly.'
				]
			}
		],
		faq: [
			{
				question: 'Is the insurance check free?',
				answer: 'Yes. There is no sign-up and no payment.'
			},
			{
				question: 'Do I need the VIN?',
				answer: 'No. The licence plate is enough.'
			},
			{
				question: 'Where does the data come from?',
				answer:
					'From the database of the Lithuanian Motor Insurers’ Bureau (cab.lt), the official source for mandatory insurance data.'
			},
			{
				question: 'What if the result says there is no insurance?',
				answer:
					'Ask the owner or the insurer and repeat the check on cab.lt. The policy may have been issued very recently, while the result here may be older.'
			}
		]
	},
	{
		key: 'inspection',
		lang: 'lt',
		slug: 'technine-apziura-pagal-numeri',
		title: 'Techninė apžiūra pagal numerį: kaip patikrinti, ar galioja',
		description:
			'Sužinokite, ar automobilio techninė apžiūra galioja ir iki kada, žinodami tik valstybinį numerį. VIN kodo nereikia, duomenys iš Regitros registro.',
		intro:
			'Oficialiai techninės apžiūros galiojimą tikrinti reikia nurodyti ne tik numerį, bet ir VIN kodą arba registracijos liudijimo numerį, o patikrą dar saugo paveikslėlio captcha. Šiame puslapyje paaiškinta, kaip tai galima padaryti žinant tik numerį.',
		sections: [
			{
				heading: 'Kaip tai veikia',
				paragraphs: [
					`${SITE_NAME} VIN kodą suranda Lietuvos draudikų biuro polisų duomenyse, o tada Regitros registre patikrina techninės apžiūros duomenis. Jums pakanka įvesti valstybinį numerį.`
				]
			},
			{
				heading: 'Ką parodo rezultatas',
				list: [
					'ar techninė apžiūra galioja;',
					'techninės apžiūros galiojimo pabaigos datą;',
					'registracijos duomenis: markę, modelį ir kitus Regitros registro laukus.'
				]
			},
			{
				heading: 'Kada duomenų gali nebūti',
				paragraphs: [
					'Jei automobilio VIN kodo nepavyksta rasti, pavyzdžiui, dėl seniai nesudaryto draudimo, techninės apžiūros duomenų parodyti negalime. Rezultatas gali būti saugomas serveryje iki 30 dienų, todėl svarbiems sprendimams patikrinkite jį oficialiuose šaltiniuose.'
				]
			}
		],
		faq: [
			{
				question: 'Ar galiu patikrinti techninę apžiūrą be VIN?',
				answer:
					'Taip. Įveskite valstybinį numerį, o VIN svetainė suranda pati.'
			},
			{
				question: 'Iš kur imami techninės apžiūros duomenys?',
				answer: 'Iš Regitros valstybės registro.'
			},
			{
				question: 'Ar patikra nemokama?',
				answer: 'Taip, be registracijos.'
			}
		]
	},
	{
		key: 'inspection',
		lang: 'en',
		slug: 'technical-inspection-by-plate-number',
		title: 'Technical inspection by plate number: how to check it is valid',
		description:
			'Find out whether a car’s technical inspection is valid and until when, knowing only the licence plate. No VIN needed; the data comes from the Regitra registry.',
		intro:
			'The official technical inspection check asks for the plate and also the VIN or the registration certificate number, and it is protected by an image captcha. This page explains how to do it with the plate alone.',
		sections: [
			{
				heading: 'How it works',
				paragraphs: [
					`${SITE_NAME} finds the VIN in the Lithuanian Motor Insurers’ Bureau policy data and then reads the technical inspection data from the Regitra registry. You only enter the licence plate.`
				]
			},
			{
				heading: 'What the result shows',
				list: [
					'whether the technical inspection is valid;',
					'the date the inspection expires;',
					'registration data: make, model and other Regitra registry fields.'
				]
			},
			{
				heading: 'When data may be missing',
				paragraphs: [
					'If the car’s VIN cannot be found, for example because it has had no insurance for a long time, the inspection data cannot be shown. A result may be kept on the server for up to 30 days, so for important decisions confirm it in the official sources.'
				]
			}
		],
		faq: [
			{
				question: 'Can I check the technical inspection without the VIN?',
				answer: 'Yes. Enter the licence plate and the site finds the VIN itself.'
			},
			{
				question: 'Where does the inspection data come from?',
				answer: 'From the Regitra state registry.'
			},
			{
				question: 'Is the check free?',
				answer: 'Yes, with no sign-up.'
			}
		]
	},
	{
		key: 'used-car',
		lang: 'lt',
		slug: 'naudoto-automobilio-patikra',
		title: 'Naudoto automobilio patikra Lietuvoje: ką tikrinti prieš pirkimą',
		description:
			'Naudoto automobilio patikros sąrašas: draudimas, techninė apžiūra, draustų eismo įvykių skaičius ir VIN. Pirmuosius žingsnius galima atlikti nemokamai pagal valstybinį numerį.',
		intro:
			'Prieš pirkdami naudotą automobilį iš skelbimo, pirmiausia patikrinkite tai, ką galima sužinoti iš valstybinio numerio. Tai užtrunka kelias sekundes ir kainuoja nieko.',
		sections: [
			{
				heading: 'Ką patikrinti pagal numerį',
				list: [
					'Draudimas: ar yra galiojantis privalomasis TPVCA polisas ir kas draudikas.',
					'Techninė apžiūra: ar ji galioja ir kada baigiasi.',
					'Eismo įvykiai: kiek draustų eismo įvykių Lietuvos draudikų biuras užregistravo per pastaruosius 5 metus. Rodomas tik skaičius, be datų ir žalos sumų.',
					'Registracija: ar markė ir modelis sutampa su skelbimu.',
					'VIN: ar jis sutampa su registracijos dokumentais ir su ženklinimu ant automobilio.'
				],
				ordered: true
			},
			{
				heading: 'Ko ši patikra neapima',
				paragraphs: [
					'Patikra neparodo ridos istorijos, areštų ar įkeitimo, vagystės ir tikrosios techninės būklės. Šiems dalykams naudokite atitinkamus oficialius šaltinius, o patį automobilį apžiūrėkite servise.'
				]
			}
		],
		faq: [
			{
				question: 'Ar užtenka patikrinti pagal numerį?',
				answer:
					'Ne. Patikra pagal numerį yra pirmas filtras: ji padeda iškart atmesti neapdraustą ar be galiojančios apžiūros automobilį, bet neatstoja apžiūros ir dokumentų patikrinimo.'
			},
			{
				question: 'Ar rodomi visi eismo įvykiai?',
				answer:
					'Rodomas tik draustų eismo įvykių skaičius, kurį Lietuvos draudikų biuras turi per 5 metų laikotarpį. Datų, žalos dydžio ar aplinkybių nėra.'
			},
			{
				question: 'Kiek tai kainuoja?',
				answer: 'Nieko. Svetainė nemokama ir nereikalauja registracijos.'
			}
		]
	},
	{
		key: 'used-car',
		lang: 'en',
		slug: 'used-car-check-lithuania',
		title: 'Used car check in Lithuania: what to verify before you buy',
		description:
			'A used-car checklist: insurance, technical inspection, number of insured accidents and the VIN. The first steps are free using only the licence plate.',
		intro:
			'Before you buy a used car from an advert, first check what the licence plate alone can tell you. It takes a few seconds and costs nothing.',
		sections: [
			{
				heading: 'What to check by plate',
				list: [
					'Insurance: is there a valid mandatory MTPL policy, and who is the insurer.',
					'Technical inspection: is it valid and when does it expire.',
					'Accidents: how many insured accidents the Lithuanian Motor Insurers’ Bureau recorded in the past 5 years. Only the count is shown, with no dates or damage amounts.',
					'Registration: do the make and model match the advert.',
					'VIN: does it match the registration documents and the plate on the car.'
				],
				ordered: true
			},
			{
				heading: 'What this check does not cover',
				paragraphs: [
					'It does not show mileage history, arrests or liens, theft or the real technical condition. Use the relevant official sources for those, and have the car inspected at a workshop.'
				]
			}
		],
		faq: [
			{
				question: 'Is a plate check enough?',
				answer:
					'No. It is a first filter: it quickly rules out a car with no insurance or no valid inspection, but it does not replace inspecting the car and its documents.'
			},
			{
				question: 'Are all accidents shown?',
				answer:
					'Only the number of insured accidents that the Lithuanian Motor Insurers’ Bureau has over a 5-year period. There are no dates, damage amounts or circumstances.'
			},
			{
				question: 'How much does it cost?',
				answer: 'Nothing. The site is free and needs no sign-up.'
			}
		]
	},
	{
		key: 'sources',
		lang: 'lt',
		slug: 'car-coders-lt-regitra-ir-cab',
		title: `${SITE_NAME}, Regitra ir CAB: kuo skiriasi`,
		description: `${SITE_NAME} vienu numeriu paklausia Lietuvos draudikų biuro ir Regitros duomenų bazių vietoj kelių atskirų patikrų. Paaiškiname, iš ko sudaryta kiekviena dalis.`,
		intro: `Oficialūs šaltiniai tikrina skirtingus dalykus, todėl pirkėjui tenka lankytis keliose svetainėse. ${SITE_NAME} yra tarpininkas: vienu valstybiniu numeriu paklausia kelių registrų ir sudeda atsakymą į vieną puslapį. Tai nėra oficialus registras.`,
		sections: [
			{
				heading: 'Kas ką tikrina',
				list: [
					'Lietuvos draudikų biuras (cab.lt): privalomasis draudimas ir draustų eismo įvykių skaičius.',
					'Regitra: registracijos duomenys ir techninės apžiūros duomenys.',
					`${SITE_NAME}: tuos pačius duomenis suranda vienu numeriu ir sudeda į vieną vietą.`
				]
			},
			{
				heading: 'Kada pasirinkti oficialų šaltinį',
				paragraphs: [
					`${SITE_NAME} saugo rezultatus iki 30 dienų, kad nereikėtų kiekvieną kartą klausti registrų iš naujo. Todėl sprendimams, nuo kurių priklauso pinigai ar teisinė atsakomybė, galutinį atsakymą visada patikrinkite oficialioje Regitros ar Lietuvos draudikų biuro svetainėje.`
				]
			}
		],
		faq: [
			{
				question: `Ar ${SITE_NAME} yra oficialus registras?`,
				answer:
					'Ne. Tai nepriklausoma nemokama paslauga, kuri rodo duomenis iš oficialių registrų.'
			},
			{
				question: 'Kuo tai skiriasi nuo Regitros ar cab.lt?',
				answer:
					'Regitra ir cab.lt turi autoritetingus, bet atskirus duomenis. Čia jie pateikiami kartu vienu numeriu, o VIN kodo vesti nereikia.'
			},
			{
				question: 'Ar yra API?',
				answer: `Taip. Viešas JSON API aprašytas OpenAPI formatu: ${SITE_NAME}/api.`
			}
		]
	},
	{
		key: 'sources',
		lang: 'en',
		slug: 'car-coders-lt-vs-regitra-and-cab',
		title: `${SITE_NAME} vs Regitra and CAB: what is the difference`,
		description: `${SITE_NAME} queries the Lithuanian Motor Insurers’ Bureau and Regitra with one licence plate instead of several separate checks. Here is what each part is made of.`,
		intro: `The official sources check different things, so a buyer ends up visiting several sites. ${SITE_NAME} is an intermediary: it queries several registries with one licence plate and puts the answer on one page. It is not an official registry.`,
		sections: [
			{
				heading: 'Who checks what',
				list: [
					'Lithuanian Motor Insurers’ Bureau (cab.lt): mandatory insurance and the number of insured accidents.',
					'Regitra: registration data and technical inspection data.',
					`${SITE_NAME}: finds the same data with one plate and puts it in one place.`
				]
			},
			{
				heading: 'When to prefer an official source',
				paragraphs: [
					`${SITE_NAME} keeps results for up to 30 days so it does not have to query the registries every time. For decisions that involve money or legal responsibility, always confirm the final answer on the official Regitra or Motor Insurers’ Bureau site.`
				]
			}
		],
		faq: [
			{
				question: `Is ${SITE_NAME} an official registry?`,
				answer:
					'No. It is an independent free service that shows data from official registries.'
			},
			{
				question: 'How is it different from Regitra or cab.lt?',
				answer:
					'Regitra and cab.lt hold authoritative but separate data. Here they are shown together from one plate, and you do not have to enter a VIN.'
			},
			{
				question: 'Is there an API?',
				answer: `Yes. A public JSON API is described in OpenAPI format: ${SITE_NAME}/api.`
			}
		]
	}
]

export const pagePath = (page: ContentPage): string =>
	`/${page.lang}/${page.slug}`

export const findContentPage = (
	lang: string,
	slug: string
): ContentPage | undefined =>
	CONTENT_PAGES.find((page) => page.lang === lang && page.slug === slug)

/** The same page in the other language, plus itself, for hreflang */
export const alternatesOf = (page: ContentPage): ContentPage[] =>
	CONTENT_PAGES.filter((other) => other.key === page.key)

const UI: Record<
	SiteLanguage,
	{ home: string; cta: string; guides: string; note: string; locale: string }
> = {
	lt: {
		home: 'Pradžia',
		cta: 'Patikrinti automobilį pagal numerį',
		guides: 'Kiti puslapiai',
		note: 'Duomenys imami iš oficialių Lietuvos registrų ir gali būti iki 30 dienų seni. Svarbiems sprendimams patikrinkite juos oficialiuose šaltiniuose.',
		locale: 'lt-LT'
	},
	en: {
		home: 'Home',
		cta: 'Check a car by plate number',
		guides: 'More pages',
		note: 'Data comes from official Lithuanian registries and may be up to 30 days old. For important decisions confirm it in the official sources.',
		locale: 'en-GB'
	}
}

const STYLE = `
:root{color-scheme:dark light}
body{margin:0;font:16px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif;background:#0b0c10;color:#e8e8ea}
a{color:#f4d03f}
main,header,footer{max-width:46rem;margin:0 auto;padding:0 1.25rem}
header{display:flex;justify-content:space-between;align-items:center;padding-top:1rem;padding-bottom:1rem;border-bottom:1px solid #ffffff1a}
header .brand{font-weight:800;color:#fff;text-decoration:none}
h1{font-size:2rem;line-height:1.2;margin:2rem 0 1rem}
h2{font-size:1.25rem;margin:2rem 0 .5rem}
.cta{display:inline-block;margin:1rem 0;padding:.7rem 1.2rem;background:#f4d03f;color:#000;border-radius:.5rem;font-weight:700;text-decoration:none}
dt{font-weight:700;margin-top:1rem}
dd{margin:.25rem 0 0}
footer{margin-top:3rem;padding-bottom:3rem;border-top:1px solid #ffffff1a;font-size:.9rem;color:#a8a8b0}
@media (prefers-color-scheme:light){body{background:#fff;color:#1a1a1a}header .brand{color:#000}a{color:#8a6d00}footer{color:#555}}
`

export function renderContentPage(page: ContentPage, siteUrl: string): string {
	const ui = UI[page.lang]
	const url = absoluteUrl(pagePath(page), siteUrl)
	const alternates = alternatesOf(page)
	const sections = page.sections
		.map((section) => {
			const tag = section.ordered ? 'ol' : 'ul'
			return [
				`<h2>${esc(section.heading)}</h2>`,
				...(section.paragraphs ?? []).map((p) => `<p>${esc(p)}</p>`),
				...(section.list
					? [
							`<${tag}>${section.list
								.map((item) => `<li>${esc(item)}</li>`)
								.join('')}</${tag}>`
						]
					: [])
			].join('\n')
		})
		.join('\n')
	const faqTitle = page.lang === 'lt' ? 'Dažniausi klausimai' : 'FAQ'
	const faq = page.faq
		.map(
			(item) =>
				`<dt>${esc(item.question)}</dt><dd>${esc(item.answer)}</dd>`
		)
		.join('\n')
	const others = CONTENT_PAGES.filter(
		(other) => other.lang === page.lang && other.key !== page.key
	)
		.map(
			(other) =>
				`<li><a href="${esc(pagePath(other))}">${esc(other.title)}</a></li>`
		)
		.join('')
	const head = [
		...metaTags({
			title: `${page.title} | ${SITE_NAME}`,
			description: page.description,
			canonical: url,
			type: 'article',
			lang: page.lang
		}),
		...alternates.map(
			(alt) =>
				`<link rel="alternate" hreflang="${alt.lang}" href="${esc(absoluteUrl(pagePath(alt), siteUrl))}">`
		),
		jsonLdScript({
			'@context': 'https://schema.org',
			'@graph': [
				...siteGraph(siteUrl),
				{
					'@type': 'Article',
					headline: page.title,
					description: page.description,
					url,
					inLanguage: page.lang,
					dateModified: UPDATED,
					author: { '@id': absoluteUrl('/#organization', siteUrl) },
					publisher: { '@id': absoluteUrl('/#organization', siteUrl) },
					isPartOf: { '@id': absoluteUrl('/#website', siteUrl) }
				},
				{
					'@type': 'FAQPage',
					inLanguage: page.lang,
					mainEntity: page.faq.map((item) => ({
						'@type': 'Question',
						name: item.question,
						acceptedAnswer: { '@type': 'Answer', text: item.answer }
					}))
				}
			]
		})
	]
	const switcher = alternates
		.filter((alt) => alt.lang !== page.lang)
		.map(
			(alt) =>
				`<a href="${esc(pagePath(alt))}" hreflang="${alt.lang}" lang="${alt.lang}">${alt.lang.toUpperCase()}</a>`
		)
		.join(' ')
	return `<!doctype html>
<html lang="${page.lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${head.join('\n')}
<style>${STYLE}</style>
</head>
<body>
<header><a class="brand" href="/">${esc(SITE_NAME)}</a><nav>${switcher}</nav></header>
<main>
<h1>${esc(page.title)}</h1>
<p>${esc(page.intro)}</p>
<a class="cta" href="/">${esc(ui.cta)}</a>
${sections}
<h2>${faqTitle}</h2>
<dl>
${faq}
</dl>
<a class="cta" href="/">${esc(ui.cta)}</a>
</main>
<footer>
<p>${esc(ui.note)}</p>
<p>${esc(ui.guides)}:</p>
<ul>${others}</ul>
</footer>
</body>
</html>
`
}
