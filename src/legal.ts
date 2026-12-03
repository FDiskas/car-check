import translations from '../public/i18n/translations.json'
import type { SiteLanguage } from './site'

/** The one disclaimer text, kept in the UI translations so the app and the server pages can't drift apart. */
export const DISCLAIMER: Record<SiteLanguage, string> =
	translations.disclaimerUnofficial

export const PRIVACY_SLUG: Record<SiteLanguage, string> = {
	lt: 'privatumo-politika',
	en: 'privacy-policy'
}

export const privacyPath = (lang: SiteLanguage): string =>
	`/${lang}/${PRIVACY_SLUG[lang]}`

/** Shown as the controller's contact until CONTACT_EMAIL is configured */
export const DOMAIN_CONTACT_URL =
	'https://www.domreg.lt/paslaugos/whois-contact/?cname=coders.lt'
