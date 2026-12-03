import { useState, useCallback, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
    Radar, Search, Loader2, ChevronDown, ChevronRight,
    Car, Shield, Wrench, Calendar, AlertCircle, Terminal,
    CheckCircle2, XCircle, Info, Zap, Database, History,
    Phone, Mail, Globe, MapPin, FileText,
} from 'lucide-react'

import { version } from '../package.json'
import { PlateNumber } from '../src/plate-number'
import { translate, withParams, type LanguageCode } from './i18n/translate'
import { LANGUAGES, applyLanguage, getLanguage, getLocale } from './i18n/language'
import { captchaHeaders } from './captcha'
import { DOMAIN_CONTACT_URL, privacyPath } from '../src/legal'

// Manrope and JetBrains Mono are OFL fonts served from this site, so visitors' browsers don't contact a font host
import '@fontsource/manrope/latin-400.css'
import '@fontsource/manrope/latin-ext-400.css'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-ext-500.css'
import '@fontsource/manrope/latin-600.css'
import '@fontsource/manrope/latin-ext-600.css'
import '@fontsource/manrope/latin-700.css'
import '@fontsource/manrope/latin-ext-700.css'
import '@fontsource/manrope/latin-800.css'
import '@fontsource/manrope/latin-ext-800.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import '@fontsource/jetbrains-mono/latin-ext-500.css'
import '@fontsource/jetbrains-mono/latin-700.css'
import '@fontsource/jetbrains-mono/latin-ext-700.css'
import './styles/global.css'

// ── Constants ─────────────────────────────────────────────────────────────────

const CAR_IMAGES = [
    'https://pokaimg.me/2560x1080/car?notext',
    '/images/maddelena-1.webp',
    '/images/maddelena-2.webp',
]

// ── Helpers ───────────────────────────────────────────────────────────────────

type WikiCarImage = { src: string; pageUrl: string }

const formatDate = (iso: string | null | undefined) => {
    if (!iso) return '—'
    try {
        return new Date(iso).toLocaleDateString(getLocale(), {
            day: '2-digit', month: 'short', year: 'numeric',
        })
    } catch { return iso }
}

const REPOSITORY_URL = 'https://github.com/FDiskas/car-check'

// lucide-react v1 dropped brand icons, so the GitHub mark is inlined
const GitHubIcon = () => (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
        <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
)

const formatPlate = (raw: string) => raw.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 8)

// ── Parallax Hook ─────────────────────────────────────────────────────────────

const useParallax = (factor = 0.35) => {
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        let ticking = false
        const onScroll = () => {
            if (ticking) return
            ticking = true
            requestAnimationFrame(() => {
                if (ref.current) {
                    ref.current.style.transform = `translateY(${window.scrollY * factor}px)`
                }
                ticking = false
            })
        }
        window.addEventListener('scroll', onScroll, { passive: true })
        return () => window.removeEventListener('scroll', onScroll)
    }, [factor])
    return ref
}

// ── Toast ─────────────────────────────────────────────────────────────────────

const TOAST_STYLES: Record<string, string> = {
    error:   'border-[#FF3D00]/30 bg-[#0F1015]/95 text-[#FF3D00]',
    warning: 'border-[#FF9100]/30 bg-[#0F1015]/95 text-[#FF9100]',
    success: 'border-[#00E676]/30 bg-[#0F1015]/95 text-[#00E676]',
}
const TOAST_ICONS: Record<string, any> = {
    error: XCircle, warning: AlertCircle, success: CheckCircle2,
}

const Toast = ({ msg }: { msg: { type: string; title: string; desc?: string } | null }) => {
    if (!msg) return null
    const Icon = TOAST_ICONS[msg.type] ?? Info
    return (
        <div
            role="alert"
            aria-live="polite"
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-start gap-3 px-4 py-3 rounded-xl border ${TOAST_STYLES[msg.type]} animate-fade-in-up shadow-[0_24px_64px_rgba(0,0,0,0.85)] font-body text-sm max-w-sm w-[calc(100%-2rem)] backdrop-blur-xl`}
        >
            <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
                <span className="font-bold block">{msg.title}</span>
                {msg.desc && <span className="opacity-70 text-xs mt-0.5 block">{msg.desc}</span>}
            </div>
        </div>
    )
}

// ── Header ────────────────────────────────────────────────────────────────────

// Inline SVG flags: emoji flags don't render on Windows
const FlagLt = () => (
    <svg viewBox="0 0 5 3" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
        <rect width="5" height="1" fill="#FDB913" />
        <rect y="1" width="5" height="1" fill="#006A44" />
        <rect y="2" width="5" height="1" fill="#C1272D" />
    </svg>
)

const FlagGb = () => (
    <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
        <clipPath id="flag-gb-diagonals">
            <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
        </clipPath>
        <rect width="60" height="30" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#flag-gb-diagonals)" stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
)

const FLAGS: Record<LanguageCode, () => React.JSX.Element> = { en: FlagGb, lt: FlagLt }

const LanguageSwitcher = ({ language, onChange }: {
    language: LanguageCode; onChange: (language: LanguageCode) => void
}) => (
    <div
        role="group"
        aria-label={translate.languageSwitcherLabel}
        className="flex items-center gap-0.5 p-0.5 rounded-lg border border-white/8 bg-white/3"
    >
        {LANGUAGES.map(({ code, name }) => {
            const Flag = FLAGS[code]
            const active = code === language
            return (
                <button
                    key={code}
                    onClick={() => onChange(code)}
                    aria-pressed={active}
                    lang={code}
                    title={name}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[10.5px] font-display font-bold uppercase tracking-wider transition-colors duration-150 cursor-pointer ${
                        active ? 'bg-white/10 text-white' : 'text-white/35 hover:text-white/65'
                    }`}
                >
                    <span className={`w-4 h-3 rounded-[2px] overflow-hidden shrink-0 ${active ? '' : 'opacity-50'}`} aria-hidden="true">
                        <Flag />
                    </span>
                    {code}
                </button>
            )
        })}
    </div>
)

const Header = ({ language, onLanguageChange, onHome }: {
    language: LanguageCode; onLanguageChange: (language: LanguageCode) => void; onHome: () => void
}) => (
    <header className="sticky top-0 z-40 bg-[#0B0C10]/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12 h-14 flex items-center justify-between">
            <a
                href="/"
                onClick={(e) => {
                    // Let modified clicks (new tab/window) use the plain link
                    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                    e.preventDefault()
                    onHome()
                }}
                className="flex items-center gap-3"
            >
                <div className="w-8 h-8 rounded-md bg-[#F4D03F] flex items-center justify-center shrink-0">
                    <Radar className="w-4.5 h-4.5 text-black" strokeWidth={2.5} aria-hidden="true" />
                </div>
                <div className="leading-none">
                    <p className="font-display font-black text-white text-[15px] tracking-tight">
                        car<span className="text-[#F4D03F]">.coders.lt</span>
                    </p>
                    <p className="text-[9px] uppercase tracking-[0.2em] text-white/30 mt-px">{translate.headerTagline}</p>
                </div>
            </a>
            <div className="flex items-center gap-5">
                <div className="hidden md:flex items-center gap-2 text-[11px] text-white/35 font-body">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00E676] shadow-[0_0_8px_#00E676]" aria-hidden="true" />
                    {translate.headerLive}
                </div>
                <LanguageSwitcher language={language} onChange={onLanguageChange} />
            </div>
        </div>
    </header>
)

// ── Terms notice ──────────────────────────────────────────────────────────────

// Asked again on every new visit (a new tab or browser session), not on every page load
const TERMS_KEY = 'termsAccepted'

const readTermsAccepted = () => {
    try { return sessionStorage.getItem(TERMS_KEY) === '1' } catch { return false }
}

const rememberTermsAccepted = () => {
    try { sessionStorage.setItem(TERMS_KEY, '1') } catch {}
}

const TermsGate = ({ language, onLanguageChange, onAccept }: {
    language: LanguageCode; onLanguageChange: (language: LanguageCode) => void; onAccept: () => void
}) => {
    const acceptRef = useRef<HTMLButtonElement>(null)
    useEffect(() => { acceptRef.current?.focus() }, [])

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="terms-title"
                className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#13151C] border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl"
            >
                <div className="flex items-start justify-between gap-4 mb-4">
                    <h2 id="terms-title" className="font-display font-black text-xl text-white">{translate.termsTitle}</h2>
                    <LanguageSwitcher language={language} onChange={onLanguageChange} />
                </div>
                <p className="text-white/55 font-body text-sm mb-4">{translate.termsLead}</p>
                <ul className="space-y-3 text-white/70 font-body text-[13px] leading-relaxed list-disc pl-5 marker:text-[#F4D03F]">
                    <li>{translate.disclaimerUnofficial}</li>
                    <li>{translate.termsPointData}</li>
                    <li>{translate.termsPointUse}</li>
                </ul>
                <a
                    href={privacyPath(language)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-4 text-[12px] text-[#F4D03F]/70 hover:text-[#F4D03F] underline underline-offset-2 font-body"
                >
                    {translate.termsReadPrivacy}
                </a>
                <button
                    ref={acceptRef}
                    onClick={onAccept}
                    className="mt-6 w-full px-5 py-3 rounded-xl bg-[#F4D03F] text-black text-sm font-display font-bold uppercase tracking-wider hover:bg-[#F7DB6A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4D03F] transition-colors duration-150 cursor-pointer"
                >
                    {translate.termsAccept}
                </button>
            </div>
        </div>
    )
}

// ── Sale Banner ───────────────────────────────────────────────────────────────

const SaleBanner = () => (
    <div role="note" className="bg-[#F4D03F] text-black font-body text-[13px] leading-snug">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12 py-2 flex flex-wrap items-center justify-center gap-x-1.5 text-center">
            <Info className="w-4 h-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
            <strong className="font-semibold">{translate.saleBannerTitle}</strong>
            <span>
                {translate.saleBannerOffers}{' '}
                <a
                    href={DOMAIN_CONTACT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 font-semibold hover:no-underline focus-visible:outline-2 focus-visible:outline-black"
                >
                    {translate.saleBannerContactLink}
                </a>
            </span>
        </div>
    </div>
)

// ── Plate Input ───────────────────────────────────────────────────────────────

const EuStars = () => (
    <svg viewBox="-12 -12 24 24" className="w-7 h-7 sm:w-9 sm:h-9" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => {
            const angle = (i * 30 * Math.PI) / 180
            return (
                <path
                    key={i}
                    d="M0-1.9 .55-.6 1.9-.5 .85.35 1.2 1.7 0 .95-1.2 1.7-.85.35-1.9-.5-.55-.6Z"
                    transform={`translate(${(9 * Math.sin(angle)).toFixed(2)} ${(-9 * Math.cos(angle)).toFixed(2)}) scale(1.35)`}
                    fill="#FFD700"
                />
            )
        })}
    </svg>
)

const PlateInput = ({ value, onChange, onSubmit, loading }: {
    value: string; onChange: (v: string) => void; onSubmit: () => void; loading: boolean
}) => {
    const [focused, setFocused] = useState(false)
    return (
        <div className="w-full max-w-2xl mx-auto">
            <div className="flex items-stretch gap-3">
                {/* Licence plate */}
                <div className={`lt-plate flex-1 min-w-0 flex items-stretch overflow-hidden rounded-lg transition-shadow duration-300 ${
                    focused ? 'lt-plate-focused' : ''
                }`}>
                    <div className="lt-plate-strip shrink-0 flex flex-col items-center justify-between px-2.5 sm:px-3.5 py-1.5 sm:py-2 select-none">
                        <EuStars />
                        <span className="text-sm sm:text-lg font-extrabold leading-none text-white font-display">LT</span>
                    </div>

                    <input
                        type="text"
                        value={value}
                        onChange={(e) => onChange(formatPlate(e.target.value))}
                        onKeyDown={(e) => e.key === 'Enter' && onSubmit()}
                        onFocus={() => setFocused(true)}
                        onBlur={() => setFocused(false)}
                        placeholder="ABC 123"
                        autoFocus
                        maxLength={8}
                        autoCapitalize="characters"
                        autoComplete="off"
                        spellCheck={false}
                        aria-label={translate.plateInputLabel}
                        className="lt-plate-input flex-1 min-w-0 w-full bg-transparent border-0 outline-none text-center font-display text-[2.25rem] sm:text-[3.5rem] font-extrabold uppercase text-[#0b0b0d] placeholder:text-black/15 px-2 sm:px-4 py-2 sm:py-3"
                    />
                </div>

                <button
                    onClick={onSubmit}
                    disabled={loading}
                    aria-label={loading ? translate.plateButtonLoadingLabel : translate.plateButtonLabel}
                    className="bg-[#F4D03F] hover:bg-[#F1C40F] active:bg-[#DDB600] disabled:opacity-50 disabled:cursor-not-allowed text-black font-display font-black px-5 sm:px-8 rounded-lg shrink-0 transition-colors duration-150 flex items-center justify-center gap-2 text-sm cursor-pointer shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
                >
                    {loading
                        ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                        : <Search className="w-4.5 h-4.5" aria-hidden="true" />
                    }
                    <span className="hidden sm:inline">{loading ? translate.plateButtonLoading : translate.plateButton}</span>
                </button>
            </div>

            <p className="text-[11px] text-white/30 mt-3 text-center font-body">
                {translate.plateExamplePrefix}{' '}
                <span className="font-mono-plate text-white/50">ABC 123</span>
                {', '}
                <span className="font-mono-plate text-white/50">EV 1234</span>
                {', '}
                <span className="font-mono-plate text-white/50">T 12345</span>
            </p>
        </div>
    )
}

// ── Hero ──────────────────────────────────────────────────────────────────────

const Hero = ({ plate, onChange, onSubmit, loading, compact, heroImg }: {
    plate: string; onChange: (v: string) => void; onSubmit: () => void
    loading: boolean; compact: boolean; heroImg: string
}) => {
    const parallaxRef = useParallax(compact ? 0 : 0.35)

    return (
        <section className={`relative w-full overflow-hidden transition-all duration-700 ease-in-out ${
            compact ? 'min-h-55 sm:min-h-65' : 'min-h-[92vh]'
        }`}>
            {/* Parallax background image */}
            <div
                ref={parallaxRef}
                className="absolute inset-0 w-full"
                style={{ height: compact ? '100%' : '120%', top: '-10%' }}
                aria-hidden="true"
            >
                <img
                    src={heroImg}
                    alt=""
                    className="w-full h-full object-cover"
                    style={{ opacity: compact ? 0.18 : 0.38 }}
                />
            </div>

            {/* Gradient overlays */}
            <div className="absolute inset-0 bg-linear-to-b from-[#0B0C10]/55 via-[#0B0C10]/75 to-[#0B0C10]" aria-hidden="true" />
            <div
                className="absolute inset-0 pointer-events-none"
                style={{ background: 'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(244,208,63,0.08) 0%, transparent 60%)' }}
                aria-hidden="true"
            />
            {/* Grid texture */}
            <div
                className="absolute inset-0 opacity-[0.025] pointer-events-none"
                style={{
                    backgroundImage: 'linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)',
                    backgroundSize: '56px 56px',
                }}
                aria-hidden="true"
            />

            {/* Content */}
            <div className="relative h-full flex flex-col items-center justify-center text-center px-5 sm:px-8 md:px-12 py-16">
                {!compact && (
                    <>
                        {/* Badge */}
                        <div className="animate-fade-in-up mb-7" style={{ animationDelay: '0ms' }}>
                            <p className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-white/9 bg-white/4 text-[10px] uppercase tracking-[0.22em] text-white/50 font-body">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#F4D03F]" />
                                {translate.heroBadge}
                            </p>
                        </div>

                        {/* Headline */}
                        <div className="animate-fade-in-up max-w-4xl mx-auto mb-6" style={{ animationDelay: '60ms' }}>
                            <h1 className="font-display font-black text-white tracking-tight text-4xl sm:text-5xl lg:text-[64px] leading-[1.03]">
                                {translate.heroTitleLead}{' '}
                                <span
                                    className="text-[#F4D03F]"
                                    style={{ textShadow: '0 0 56px rgba(244,208,63,0.25)' }}
                                >
                                    {translate.heroTitleAccent}
                                </span>
                            </h1>
                            <p className="text-white/45 mt-4 text-base md:text-lg max-w-md mx-auto font-body leading-relaxed">
                                {translate.heroSubtitle}
                            </p>
                        </div>

                        {/* Trust bar */}
                        <div className="animate-fade-in-up mb-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2" style={{ animationDelay: '120ms' }}>
                            {[
                                { icon: Zap, label: translate.trustInstant },
                                { icon: Database, label: translate.trustOfficial },
                                { icon: CheckCircle2, label: translate.trustFree },
                            ].map(({ icon: Icon, label }) => (
                                <div key={label} className="flex items-center gap-1.5 text-[11px] text-white/35 font-body">
                                    <Icon className="w-3 h-3 text-[#F4D03F]/60" aria-hidden="true" />
                                    {label}
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {/* Plate input */}
                <div className={`w-full animate-fade-in-up ${compact ? '' : ''}`} style={{ animationDelay: compact ? '0ms' : '160ms' }}>
                    <PlateInput value={plate} onChange={onChange} onSubmit={onSubmit} loading={loading} />
                </div>

                {/* Scroll indicator */}
                {!compact && (
                    <div className="absolute bottom-7 left-1/2 -translate-x-1/2 text-white/20 animate-bounce" aria-hidden="true">
                        <ChevronDown className="w-5 h-5" />
                    </div>
                )}
            </div>
        </section>
    )
}

// ── Welcome Feature Cards ─────────────────────────────────────────────────────

const FeatureCard = ({ icon: Icon, title, desc, accent }: {
    icon: any; title: string; desc: string; accent: string
}) => (
    <div className="group bg-[#13151C] border border-white/6 rounded-2xl p-6 hover:border-white/12 transition-all duration-300 animate-fade-in-up">
        <div
            className="w-10 h-10 rounded-xl flex items-center justify-center mb-4 border"
            style={{ background: `${accent}12`, borderColor: `${accent}25` }}
        >
            <Icon className="w-5 h-5" style={{ color: accent }} aria-hidden="true" />
        </div>
        <h3 className="font-display font-bold text-white text-base mb-1.5">{title}</h3>
        <p className="text-white/40 text-sm font-body leading-relaxed">{desc}</p>
    </div>
)

const WelcomeSection = () => (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12 py-12 md:py-16">
        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-12">
            {[
                { value: translate.statRealtime, label: translate.statRegistryData },
                { value: 'Regitra', label: translate.statTechnicalSource },
                { value: 'CAB', label: translate.statInsuranceSource },
                { value: translate.statLtOnly, label: translate.statCoverage },
            ].map(({ value, label }) => (
                <div
                    key={label}
                    className="flex flex-col items-center justify-center py-5 px-3 bg-[#13151C] border border-white/6 rounded-2xl text-center animate-fade-in-up"
                >
                    <span className="font-display font-black text-xl text-white tracking-tight">{value}</span>
                    <span className="text-[11px] text-white/35 font-body mt-1 uppercase tracking-wider">{label}</span>
                </div>
            ))}
        </div>

        {/* Feature cards */}
        <div className="mb-4">
            <p className="text-[11px] uppercase tracking-[0.2em] text-white/25 font-body mb-6">{translate.welcomeWhatWeCheck}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FeatureCard
                    icon={Shield}
                    title={translate.insuranceStatus}
                    desc={translate.featureInsuranceDesc}
                    accent="#00E676"
                />
                <FeatureCard
                    icon={Wrench}
                    title={translate.technicalInspection}
                    desc={translate.featureInspectionDesc}
                    accent="#F4D03F"
                />
                <FeatureCard
                    icon={Car}
                    title={translate.vehicleDetails}
                    desc={translate.featureVehicleDesc}
                    accent="#60A5FA"
                />
            </div>
        </div>
    </section>
)

// ── Shared primitives ─────────────────────────────────────────────────────────

const DataCard = ({ icon: Icon, title, children, className = '' }: {
    icon?: any; title: string; children: React.ReactNode; className?: string
}) => (
    <div className={`bg-[#13151C] border border-white/6 rounded-2xl p-6 transition-colors duration-200 hover:border-white/11 ${className}`}>
        <div className="flex items-center gap-2.5 mb-5">
            {Icon && (
                <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/8 flex items-center justify-center">
                    <Icon className="w-3.5 h-3.5 text-white/40" aria-hidden="true" />
                </div>
            )}
            <h3 className="font-display font-bold text-white/55 text-[10.5px] tracking-[0.16em] uppercase">{title}</h3>
        </div>
        {children}
    </div>
)

const Field = ({ label, value, mono = false }: { label: string; value?: string | null; mono?: boolean }) => (
    <div className="flex items-baseline justify-between gap-4 py-2 border-b border-white/5 last:border-0">
        <span className="text-[11px] uppercase tracking-wider text-white/30 font-body font-medium shrink-0">{label}</span>
        <span className={`text-sm text-right break-all ${mono ? 'font-mono-plate font-bold text-white/75' : 'font-body font-semibold text-white/70'}`}>
            {value ?? '—'}
        </span>
    </div>
)

// ── Quick Summary Bar ─────────────────────────────────────────────────────────

type CheckStatus = 'valid' | 'invalid' | 'unknown'

// A missing answer means the registry could not be reached, not that the check failed
const toCheckStatus = (valid: boolean | null | undefined): CheckStatus =>
    valid == null ? 'unknown' : valid ? 'valid' : 'invalid'

const CHECK_STATUS_STYLES: Record<CheckStatus, { pill: string; banner: string; dot: string; text: string }> = {
    valid: {
        pill: 'bg-[#00E676]/[0.07] border-[#00E676]/20 text-[#00E676]',
        banner: 'bg-[#00E676]/6 border-[#00E676]/15',
        dot: 'bg-[#00E676] shadow-[0_0_8px_#00E676]',
        text: 'text-[#00E676]',
    },
    invalid: {
        pill: 'bg-[#FF3D00]/[0.07] border-[#FF3D00]/20 text-[#FF3D00]',
        banner: 'bg-[#FF3D00]/6 border-[#FF3D00]/15',
        dot: 'bg-[#FF3D00] shadow-[0_0_8px_#FF3D00]',
        text: 'text-[#FF3D00]',
    },
    unknown: {
        pill: 'bg-white/[0.04] border-white/10 text-white/45',
        banner: 'bg-white/[0.03] border-white/10',
        dot: 'bg-white/35',
        text: 'text-white/55',
    },
}

const StatusPill = ({ label, status }: { label: string; status: CheckStatus }) => (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-display font-bold uppercase tracking-wider border ${CHECK_STATUS_STYLES[status].pill}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${CHECK_STATUS_STYLES[status].dot}`} />
        {label}
    </span>
)

const QuickSummary = ({ result, plate }: { result: any; plate: string }) => (
    <div className="flex flex-wrap items-center gap-3 px-5 py-4 bg-[#13151C] border border-white/6 rounded-2xl">
        <span className="font-mono-plate font-bold text-white text-sm tracking-widest">{plate}</span>
        {(result.vehicleMake || result.vehicleCommercialName) && (
            <>
                <span className="w-px h-3.5 bg-white/10 hidden sm:block" />
                <span className="text-white/40 font-body text-sm">
                    {[result.vehicleMake, result.vehicleCommercialName].filter(Boolean).join(' ')}
                </span>
            </>
        )}
        <div className="flex-1" />
        <div className="flex items-center gap-2 flex-wrap">
            <StatusPill
                label={translate.statusInsured}
                status={toCheckStatus(result.insurance.checked ? result.insurance.found : null)}
            />
            <StatusPill label={translate.statusInspection} status={toCheckStatus(result.technicalInspectionValid)} />
        </div>
    </div>
)

// ── Vehicle Card ──────────────────────────────────────────────────────────────

const VehicleCard = ({ result, carImg }: { result: any; carImg: WikiCarImage | null }) => (
    <DataCard icon={Car} title={translate.vehicleCardTitle} className="col-span-full">
        {carImg && (
            <div className="mb-6 -mx-6 -mt-1">
                <img
                    src={carImg.src}
                    alt={[result.vehicleMake, result.vehicleCommercialName].filter(Boolean).join(' ')}
                    className="w-full h-52 object-cover opacity-80"
                />
                <div className="px-1 pt-1.5">
                    <a
                        href={carImg.pageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-white/25 hover:text-white/50 font-body transition-colors duration-150"
                    >
                        {translate.vehicleImageSource}
                    </a>
                </div>
            </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-6 lg:gap-10">
            {/* Make / Model */}
            <div className="lg:border-r lg:border-white/5 lg:pr-10 flex flex-col gap-4">
                <div>
                    <p className="text-[10px] uppercase tracking-[0.18em] text-white/28 mb-2 font-body">{translate.vehicleMakeModel}</p>
                    <p className="font-display font-black text-3xl sm:text-4xl text-white tracking-tight leading-none">
                        {result.vehicleMake || '—'}
                    </p>
                    <p className="font-display font-black text-3xl sm:text-4xl tracking-tight leading-none mt-1"
                        style={{ color: '#F4D03F', textShadow: '0 0 32px rgba(244,208,63,0.2)' }}>
                        {result.vehicleCommercialName || ''}
                    </p>
                    {result.vinDecode?.vehicle?.year && (
                        <p className="mt-2 text-white/35 font-body text-sm">{result.vinDecode.vehicle.year}</p>
                    )}
                </div>
                {result.vin && (
                    <div className="inline-block px-3 py-2.5 bg-white/3 rounded-xl border border-white/6">
                        <p className="text-[9px] uppercase tracking-[0.2em] text-white/22 mb-1.5 font-body">VIN</p>
                        <p className="font-mono-plate text-xs font-bold text-white/55 tracking-wider">{result.vin}</p>
                        <p className="text-[9px] text-white/22 mt-1.5 font-body">{translate.vinMaskedHint}</p>
                    </div>
                )}
            </div>

            {/* Specs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 content-start">
                <div>
                    <Field label={translate.fieldColor} value={(getLanguage() === 'lt' && result.colorLt) || result.colorEn} />
                    <Field label={translate.fieldFuel} value={result.interfaceNameLt} />
                    <Field label={translate.fieldEngine} value={result.vinDecode?.engine ?? (result.engineCapacity ? `${result.engineCapacity} cc` : null)} />
                    <Field label={translate.fieldPower} value={result.maxNetPower ? `${result.maxNetPower} kW` : null} />
                </div>
                <div>
                    {result.vinDecode?.transmission && <Field label={translate.fieldTransmission} value={result.vinDecode.transmission} />}
                    {result.vinDecode?.drive && <Field label={translate.fieldDrive} value={result.vinDecode.drive} />}
                    {result.vinDecode?.trim && <Field label={translate.fieldTrim} value={result.vinDecode.trim} />}
                    <Field label={translate.fieldType} value={result.vinDecode?.type ?? result.typeName ?? null} />
                    {result.vinDecode?.origin && <Field label={translate.fieldOrigin} value={result.vinDecode.origin} />}
                </div>
            </div>
        </div>
        <p className="mt-6 pt-4 border-t border-white/5 text-[9.5px] text-white/18 font-body uppercase tracking-[0.16em]">
            {translate.vehicleDisclaimer}
        </p>
    </DataCard>
)

// ── Insurer Contact ───────────────────────────────────────────────────────────

const ContactRow = ({ icon: Icon, children }: { icon: any; children: React.ReactNode }) => (
    <div className="flex items-start gap-2.5 py-1.5 text-sm font-body text-white/60">
        <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-white/25" aria-hidden="true" />
        <div className="min-w-0 break-words">{children}</div>
    </div>
)

const linkClass = 'hover:text-[#F4D03F] transition-colors duration-150'

// CAB lists several numbers in one field, e.g. "19111, +370 (5) 249 1911"
const InsurerContact = ({ contact }: { contact: any }) => {
    if (!contact) return null
    const phones = (contact.phone ?? '').split(',').map((p: string) => p.trim()).filter(Boolean)
    return (
        <div className="mt-4 pt-3 border-t border-white/5">
            <p className="text-[11px] uppercase tracking-wider text-white/30 font-body font-medium mb-1">{translate.insurerContacts}</p>
            {phones.length > 0 && (
                <ContactRow icon={Phone}>
                    {phones.map((phone: string, i: number) => (
                        <span key={phone}>
                            {i > 0 && ', '}
                            <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={linkClass}>{phone}</a>
                        </span>
                    ))}
                </ContactRow>
            )}
            {contact.email && (
                <ContactRow icon={Mail}>
                    <a href={`mailto:${contact.email}`} className={linkClass}>{contact.email}</a>
                </ContactRow>
            )}
            {contact.website && (
                <ContactRow icon={Globe}>
                    <a href={contact.website} target="_blank" rel="noreferrer" className={linkClass}>
                        {contact.website.replace(/^https?:\/\//, '')}
                    </a>
                </ContactRow>
            )}
            {contact.address && <ContactRow icon={MapPin}>{contact.address}</ContactRow>}
        </div>
    )
}

// ── Insurance Card ────────────────────────────────────────────────────────────

const InsuranceCard = ({ insurance }: { insurance: any }) => (
    <DataCard icon={Shield} title={translate.insuranceCardTitle}>
        {insurance.found ? (
            <div className="space-y-1">
                {insurance.logo && (
                    <div className="mb-4 pb-4 border-b border-white/5">
                        <img
                            src={insurance.logo}
                            alt={insurance.insurerName ?? translate.insurerLogoAlt}
                            className="h-7 opacity-60 grayscale hover:grayscale-0 hover:opacity-90 transition-all duration-300"
                        />
                    </div>
                )}
                <Field label={translate.fieldInsurer} value={insurance.insurerName} />
                {insurance.policyNo && <Field label={translate.fieldPolicyNo} value={insurance.policyNo} mono />}
                {insurance.contractNo && <Field label={translate.fieldContractNo} value={insurance.contractNo} mono />}
                <div className="mt-4 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00E676] shadow-[0_0_6px_#00E676]" />
                    <span className="text-[11px] text-[#00E676] font-display font-bold uppercase tracking-wider">{translate.insuranceActive}</span>
                </div>
                <InsurerContact contact={insurance.contact} />
                <a
                    href="https://www.cab.lt/el-deklaravimas/"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-[#F4D03F]/55 hover:text-[#F4D03F] font-body transition-colors duration-150"
                >
                    <FileText className="w-3 h-3" aria-hidden="true" />
                    {translate.insuranceDeclareAccident}
                </a>
            </div>
        ) : insurance.lastKnown ? (
            <div className="space-y-1">
                <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl mb-4 border bg-[#FF9100]/6 border-[#FF9100]/15">
                    <span className="w-2 h-2 rounded-full bg-[#FF9100] shadow-[0_0_8px_#FF9100]" />
                    <span className="font-display font-bold text-sm text-[#FF9100]">
                        {insurance.checked ? translate.insuranceNoActivePolicy : translate.insurancePolicyUnknown}
                    </span>
                </div>
                <Field label={translate.fieldLastKnownInsurer} value={insurance.lastKnown.insurerName} />
                <Field label={translate.fieldInsuredOn} value={formatDate(insurance.lastKnown.asOf)} />
                <p className="mt-3 text-[11px] text-white/24 font-body leading-relaxed">
                    {insurance.checked
                        ? translate.insuranceEarlierPolicyNote
                        : insurance.error}
                </p>
            </div>
        ) : (
            <div className="flex flex-col items-center text-center py-5 gap-3.5">
                <div className="w-11 h-11 rounded-full bg-[#FF9100]/[0.07] border border-[#FF9100]/15 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-[#FF9100]/50" aria-hidden="true" />
                </div>
                <div>
                    <p className="text-sm font-display font-bold text-white/38">{translate.insuranceNoRecord}</p>
                    <p className="text-[11px] text-white/24 font-body mt-1.5 leading-relaxed max-w-45 mx-auto">
                        {translate.insuranceNoRecordDesc}
                    </p>
                </div>
            </div>
        )}
    </DataCard>
)

// ── Technical Inspection Card ─────────────────────────────────────────────────

const InspectionCard = ({ result }: { result: any }) => {
    const status = toCheckStatus(result.technicalInspectionValid)
    const statusLabel = {
        valid: translate.inspectionValid,
        invalid: translate.inspectionExpired,
        unknown: translate.inspectionUnknown,
    }[status]
    const tiIso = result.technicalInspectionValidUntil
        ? new Date(result.technicalInspectionValidUntil).toISOString().replace(/[-:]|\.\d{3}/g, '')
        : null
    const calendarHref = tiIso
        ? `https://www.google.com/calendar/render?action=TEMPLATE` +
          `&text=${encodeURIComponent(withParams(translate.calendarEventTitle, { vehicle: `${result.vehicleMake} ${result.vehicleCommercialName}` }))}` +
          `&dates=${tiIso}/${tiIso}` +
          `&details=${encodeURIComponent(withParams(translate.calendarEventDetails, { plate: result.plateNo }))}` +
          `&sf=true&output=xml`
        : null

    return (
        <DataCard icon={Wrench} title={translate.technicalInspection}>
            <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl mb-4 border ${CHECK_STATUS_STYLES[status].banner}`}>
                <span className={`w-2 h-2 rounded-full ${CHECK_STATUS_STYLES[status].dot}`} />
                <span className={`font-display font-bold text-sm ${CHECK_STATUS_STYLES[status].text}`}>
                    {statusLabel}
                </span>
            </div>
            <Field label={translate.fieldValidUntil} value={formatDate(result.technicalInspectionValidUntil)} />
            {calendarHref && (
                <div className="mt-4">
                    <a
                        href={calendarHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[11px] text-[#F4D03F]/55 hover:text-[#F4D03F] font-body transition-colors duration-150"
                    >
                        <Calendar className="w-3 h-3" aria-hidden="true" />
                        {translate.inspectionCalendarLink}
                    </a>
                </div>
            )}
        </DataCard>
    )
}

// ── Accident History Card ─────────────────────────────────────────────────────

const CAB_VIN_CHECK_URL = 'https://www.cab.lt/planuojantiems-isigyti-automobili/'

// cab.lt can't be queried from this page (no CORS, no framing); the visitor enters the VIN there from the registration certificate,
// because the full VIN is never sent to the browser
const CabCheckLink = () => (
    <div className="mt-3">
        <a
            href={CAB_VIN_CHECK_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[11px] text-[#F4D03F]/55 hover:text-[#F4D03F] font-body transition-colors duration-150"
        >
            <Globe className="w-3 h-3" aria-hidden="true" />
            {translate.accidentsCheckOnCab}
        </a>
    </div>
)

const AccidentsCard = ({ plate, initial }: { plate: string; initial: any }) => {
    const [state, setState] = useState<any>(initial ?? { status: 'none' })
    const [checking, setChecking] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const check = async () => {
        setChecking(true)
        setError(null)
        try {
            const response = await fetch(`/api/plate/${plate}/accidents`, { method: 'POST', headers: await captchaHeaders() })
            // A proxy error page (e.g. Cloudflare) arrives as HTML, not JSON
            const body = await response.json().catch(() => null)
            if (!response.ok || !body) throw new Error(body?.error ?? withParams(translate.accidentsCheckFailed, { status: response.status }))
            setState(body)
        } catch (err: any) {
            setError(err.message)
        } finally {
            setChecking(false)
        }
    }

    if (state.status === 'done') return <AccidentResult accidents={state.accidents} />

    return (
        <DataCard icon={History} title={translate.accidentsCardTitle}>
            {state.status === 'queued' ? (
                <>
                    <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl mb-3 border bg-[#FF9100]/6 border-[#FF9100]/15">
                        <span className="w-2 h-2 rounded-full bg-[#FF9100] shadow-[0_0_8px_#FF9100]" />
                        <span className="font-display font-bold text-sm text-[#FF9100]">{translate.accidentsScheduled}</span>
                    </div>
                    <p className="text-[11px] text-white/30 font-body leading-relaxed">
                        {translate.accidentsScheduledDesc}
                    </p>
                </>
            ) : (
                <>
                    <p className="text-[11px] text-white/30 font-body leading-relaxed mb-4">
                        {translate.accidentsIntro}
                    </p>
                    <button
                        onClick={check}
                        disabled={checking}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4D03F]/10 border border-[#F4D03F]/25 text-[#F4D03F] text-xs font-display font-bold uppercase tracking-wider hover:bg-[#F4D03F]/15 disabled:opacity-50 disabled:cursor-wait transition-colors duration-150 cursor-pointer"
                    >
                        {checking
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            : <History className="w-3.5 h-3.5" aria-hidden="true" />}
                        {checking ? translate.accidentsChecking : translate.accidentsCheckButton}
                    </button>
                    {error && <p className="text-[11px] text-[#FF3D00]/70 font-body mt-3">{error}</p>}
                </>
            )}
            {(state.status === 'queued' || error) && <CabCheckLink />}
        </DataCard>
    )
}

const AccidentResult = ({ accidents }: { accidents: any }) => {
    const years = accidents.years ?? 5
    const clean = accidents.known && accidents.count === 0
    const tone = !accidents.known ? 'white' : clean ? 'green' : 'red'
    const styles = {
        white: { box: 'bg-white/4 border-white/8', dot: 'bg-white/40', text: 'text-white/55' },
        green: { box: 'bg-[#00E676]/6 border-[#00E676]/15', dot: 'bg-[#00E676] shadow-[0_0_8px_#00E676]', text: 'text-[#00E676]' },
        red:   { box: 'bg-[#FF3D00]/6 border-[#FF3D00]/15', dot: 'bg-[#FF3D00] shadow-[0_0_8px_#FF3D00]', text: 'text-[#FF3D00]' },
    }[tone]
    const label = !accidents.known
        ? translate.accidentsNoCabRecords
        : clean
            ? translate.accidentsNone
            : withParams(translate.accidentsCount(accidents.count), { count: accidents.count })

    return (
        <DataCard icon={History} title={translate.accidentsCardTitle}>
            <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl mb-4 border ${styles.box}`}>
                <span className={`w-2 h-2 rounded-full ${styles.dot}`} />
                <span className={`font-display font-bold text-sm ${styles.text}`}>{label}</span>
            </div>
            <Field label={translate.fieldPeriod} value={withParams(translate.periodLastYears, { years })} />
            {accidents.firstInsuredInLt
                ? <Field label={translate.fieldFirstInsuredInLt} value={formatDate(accidents.firstInsuredInLt)} />
                : accidents.known && <Field label={translate.fieldRecordsSince} value={formatDate(accidents.knownFrom)} />}
            <p className="mt-3 text-[11px] text-white/24 font-body leading-relaxed">
                {accidents.firstInsuredInLt
                    ? translate.accidentsFirstInsuredNote
                    : accidents.known
                    ? translate.accidentsKnownNote
                    : translate.accidentsUnknownNote}
            </p>
        </DataCard>
    )
}

// ── Raw Data Collapsible ──────────────────────────────────────────────────────

const RawDataCollapsible = ({ data }: { data: any }) => {
    const [open, setOpen] = useState(false)
    if (!data) return null
    return (
        <div className="border border-white/6 rounded-2xl overflow-hidden">
            <button
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                className="w-full flex items-center justify-between px-5 py-3.5 bg-[#13151C] hover:bg-[#161820] transition-colors duration-150 text-left cursor-pointer"
            >
                <div className="flex items-center gap-2.5">
                    <Terminal className="w-3.5 h-3.5 text-white/22" aria-hidden="true" />
                    <span className="text-[10.5px] font-display font-bold uppercase tracking-[0.16em] text-white/32">{translate.rawVinData}</span>
                </div>
                <ChevronRight className={`w-4 h-4 text-white/20 transition-transform duration-200 ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
            </button>
            {open && (
                <div className="bg-[#0B0C10] border-t border-white/5 px-5 py-4">
                    <pre className="text-[11px] text-blue-400/65 font-mono-plate whitespace-pre-wrap break-all max-h-64 overflow-auto leading-relaxed">
                        {JSON.stringify(data, null, 2)}
                    </pre>
                </div>
            )}
        </div>
    )
}

// ── Skeletons ─────────────────────────────────────────────────────────────────

const ResultsSkeleton = () => (
    <div className="space-y-4">
        <div className="skeleton h-14 rounded-2xl" />
        <div className="skeleton h-60 rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="skeleton h-44 rounded-2xl" />
            <div className="skeleton h-44 rounded-2xl" />
        </div>
    </div>
)

// ── Results ───────────────────────────────────────────────────────────────────

const Results = ({ result, plate, carImg }: { result: any; plate: string; carImg: WikiCarImage | null }) => (
    <div className="space-y-4 animate-fade-in-up">
        <QuickSummary result={result} plate={plate} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <VehicleCard result={result} carImg={carImg} />
            <InsuranceCard insurance={result.insurance} />
            <InspectionCard result={result} />
            {result.vin && (
                <AccidentsCard key={result.vin} plate={plate} initial={result.accidents} />
            )}
        </div>
        <RawDataCollapsible data={result.vinDecode} />
    </div>
)

// ── App ───────────────────────────────────────────────────────────────────────

const VehicleServiceUI = () => {
    const [loading, setLoading]   = useState(false)
    const [result, setResult]     = useState<any>(null)
    const [error, setError]       = useState<string | null>(null)
    const [plateNo, setPlateNo]   = useState('')
    const [toast, setToast]       = useState<{ type: string; title: string; desc?: string } | null>(null)
    const [searchedPlate, setSearchedPlate] = useState('')

    const [heroImg, setHeroImg] = useState(
        () => CAR_IMAGES[Math.floor(Math.random() * CAR_IMAGES.length)]!
    )
    const [wikiImg, setWikiImg] = useState<WikiCarImage | null>(null)
    const [language, setLanguage] = useState(getLanguage)
    const [accepted, setAccepted] = useState(readTermsAccepted)
    // Bumped per lookup and on "home", so a stale response never overwrites the current view
    const lookupId = useRef(0)

    const acceptTerms = useCallback(() => {
        rememberTermsAccepted()
        setAccepted(true)
    }, [])

    // Components read `translate` while rendering, so changing state here re-renders the whole tree
    const changeLanguage = useCallback((next: LanguageCode) => {
        applyLanguage(next)
        setLanguage(next)
    }, [])

    const notify = useCallback((type: string, title: string, desc = '') => {
        setToast({ type, title, desc })
        setTimeout(() => setToast(null), 4000)
    }, [])

    const runLookup = useCallback(async (rawPlate: string, updateHistory = true) => {
        if (!rawPlate.trim()) { notify('error', translate.toastEnterPlate); return }

        const plate = PlateNumber.tryParse(rawPlate)
        if (!plate) {
            notify('error', translate.toastInvalidPlate, translate.toastInvalidPlateDesc)
            return
        }
        const cleaned = plate.toString()

        if (updateHistory && window.location.pathname !== `/${cleaned}`) {
            window.history.pushState({ plate: cleaned }, '', `/${cleaned}`)
        }

        const myLookup = ++lookupId.current
        setLoading(true)
        setError(null)
        setResult(null)
        setWikiImg(null)
        setSearchedPlate(cleaned)

        try {
            const response = await fetch(`/api/plate/${cleaned}`, { headers: await captchaHeaders() })
            const lookup = await response.json()
            if (myLookup !== lookupId.current) return
            if (!response.ok) {
                throw new Error(lookup?.error ?? withParams(translate.lookupFailedStatus, { status: response.status }))
            }

            setResult(lookup)

            // The server picks the photo of the matching generation
            const carImage: WikiCarImage | null = lookup.carImage ?? null
            if (carImage) {
                setHeroImg(carImage.src)
                setWikiImg(carImage)
            }

            if (!lookup.insurance?.found) {
                notify(
                    'warning',
                    translate.toastInsuranceNotFound,
                    lookup.insurance?.lastKnown && lookup.insurance?.checked
                        ? translate.toastNoActivePolicy
                        : lookup.insurance?.error ?? translate.toastShowingAvailable,
                )
            }
        } catch (err: any) {
            if (myLookup !== lookupId.current) return
            const msg = err.message || translate.unexpectedError
            setError(msg)
            notify('error', translate.lookupFailed, msg)
        } finally {
            if (myLookup === lookupId.current) setLoading(false)
        }
    }, [notify])

    // Deep links like /HUD898 trigger a lookup on load, but only after the terms are accepted; back/forward stay in sync
    useEffect(() => {
        if (!accepted) return
        const lookupFromPath = () => {
            const plate = PlateNumber.tryParse(window.location.pathname.slice(1))
            if (!plate) {
                setResult(null)
                setError(null)
                return
            }
            setPlateNo(plate.toString())
            runLookup(plate.toString(), false)
        }
        lookupFromPath()
        window.addEventListener('popstate', lookupFromPath)
        return () => window.removeEventListener('popstate', lookupFromPath)
    }, [runLookup, accepted])

    // Logo click: back to the start page without a reload
    const goHome = useCallback(() => {
        lookupId.current++
        if (window.location.pathname !== '/') window.history.pushState({}, '', '/')
        setResult(null)
        setError(null)
        setLoading(false)
        setPlateNo('')
        setSearchedPlate('')
        setWikiImg(null)
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }, [])

    const hasResult = !!result
    const showWelcome = !loading && !hasResult && !error

    return (
        <>
        {!accepted && <TermsGate language={language} onLanguageChange={changeLanguage} onAccept={acceptTerms} />}
        {/* inert keeps keyboard and screen readers out of the page until the terms are accepted */}
        <div inert={!accepted} className="min-h-dvh bg-[#0B0C10] text-white">
            <Toast msg={toast} />
            <SaleBanner />
            <Header language={language} onLanguageChange={changeLanguage} onHome={goHome} />

            <Hero
                plate={plateNo}
                onChange={setPlateNo}
                onSubmit={() => runLookup(plateNo)}
                loading={loading}
                compact={hasResult || loading}
                heroImg={heroImg}
            />

            {/* Welcome section — visible before any search */}
            {showWelcome && <WelcomeSection />}

            {/* Results / loading / error */}
            <main className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12 pb-20">
                {loading && <ResultsSkeleton />}

                {!loading && result && <Results result={result} plate={searchedPlate} carImg={wikiImg} />}

                {!loading && error && (
                    <div className="bg-[#13151C] border border-[#FF3D00]/20 rounded-2xl p-10 text-center max-w-xl mx-auto animate-fade-in-up">
                        <div className="w-12 h-12 mx-auto mb-5 rounded-full bg-[#FF3D00]/[0.07] border border-[#FF3D00]/15 flex items-center justify-center">
                            <AlertCircle className="w-6 h-6 text-[#FF3D00]" aria-hidden="true" />
                        </div>
                        <h2 className="font-display font-black text-xl text-white mb-2">{translate.lookupFailed}</h2>
                        <p className="text-white/45 font-body text-sm leading-relaxed">{error}</p>
                        <button
                            onClick={() => setError(null)}
                            className="mt-6 px-5 py-2 rounded-xl border border-white/8 text-white/40 hover:text-white/65 hover:border-white/15 font-body text-xs transition-colors duration-150 cursor-pointer"
                        >
                            {translate.dismiss}
                        </button>
                    </div>
                )}
            </main>

            <footer className="border-t border-white/5">
                <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12 pt-8 text-[11px] leading-relaxed text-white/30 font-body">
                    <p>{translate.disclaimerUnofficial}</p>
                </div>
                <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-white/22 font-body">
                    <p>
                        <span className="font-display font-bold text-white/45">CARAPI</span>
                        <span className="mx-2 text-white/10">·</span>
                        {translate.footerDataFrom}{' '}
                        <span className="text-white/38">Regitra</span>
                        {` ${translate.footerAnd} `}
                        <span className="text-white/38">CAB</span>
                        {` ${translate.footerDisclaimer}`}
                    </p>
                    <div className="flex items-center gap-4">
                        <a
                            href={privacyPath(getLanguage())}
                            className="text-white/38 hover:text-white/70 transition-colors"
                        >
                            {translate.footerPrivacy}
                        </a>
                        <a
                            href={REPOSITORY_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={translate.footerSourceCode}
                            className="flex items-center gap-1.5 text-white/38 hover:text-white/70 transition-colors"
                        >
                            <GitHubIcon />
                            <span>GitHub</span>
                        </a>
                        <p className="font-mono-plate uppercase tracking-widest">LT · v{version}</p>
                    </div>
                </div>
            </footer>
        </div>
        </>
    )
}

const root = createRoot(document.getElementById('root')!)
root.render(<VehicleServiceUI />)
