import { setTranslateLanguage, type LanguageCode } from './translate'

export const LANGUAGES: { code: LanguageCode; name: string; locale: string }[] = [
    { code: 'en', name: 'English', locale: 'en-GB' },
    { code: 'lt', name: 'Lietuvių', locale: 'lt-LT' },
]

const STORAGE_KEY = 'language'

const isLanguage = (value: unknown): value is LanguageCode =>
    LANGUAGES.some((l) => l.code === value)

// Saved choice first, then the browser language; storage can throw in private mode
const detectLanguage = (): LanguageCode => {
    try {
        const saved = localStorage.getItem(STORAGE_KEY)
        if (isLanguage(saved)) return saved
    } catch {}
    return navigator.language?.toLowerCase().startsWith('lt') ? 'lt' : 'en'
}

let current: LanguageCode = 'en'

export const getLanguage = () => current

export const getLocale = () => LANGUAGES.find((l) => l.code === current)!.locale

// `translate` is mutated in place, so callers must re-render after this
export const applyLanguage = (language: LanguageCode, persist = true) => {
    current = language
    setTranslateLanguage(language)
    document.documentElement.lang = language
    if (!persist) return
    try { localStorage.setItem(STORAGE_KEY, language) } catch {}
}

applyLanguage(detectLanguage(), false)
