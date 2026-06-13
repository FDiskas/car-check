import { useState, useCallback, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
    Radar, Search, Loader2, ChevronDown, ChevronRight,
    Car, Shield, Wrench, Calendar, AlertCircle, Terminal,
    CheckCircle2, XCircle, Info, Zap, Database, Lock,
} from 'lucide-react'

import './styles/global.css'

// ── Constants ─────────────────────────────────────────────────────────────────

const CAR_IMAGES = [
    'https://pokaimg.me/2560x1080/car?notext',
    '/images/maddelena-1.webp',
    '/images/maddelena-2.webp',
]

// ── Helpers ───────────────────────────────────────────────────────────────────

type WikiCarImage = { src: string; pageUrl: string }

async function fetchCarImage(mark: string, model: string, year: string): Promise<WikiCarImage | null> {
    const searchQuery = `${year} ${mark} ${model}`
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(searchQuery)}&format=json&origin=*`
    try {
        const searchRes = await fetch(searchUrl)
        const searchData = await searchRes.json()
        const exactTitle = searchData.query?.search?.[0]?.title
        if (!exactTitle) return null

        const imageUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(exactTitle)}&prop=pageimages&pithumbsize=1200&format=json&origin=*`
        const imageRes = await fetch(imageUrl)
        const imageData = await imageRes.json()
        const pages = imageData.query?.pages
        if (!pages) return null

        const pageId = Object.keys(pages)[0]
        const src = pages[pageId]?.thumbnail?.source
        if (!src) return null

        return { src, pageUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(exactTitle)}` }
    } catch {
        return null
    }
}

const formatDate = (iso: string | null | undefined) => {
    if (!iso) return '—'
    try {
        return new Date(iso).toLocaleDateString('en-GB', {
            day: '2-digit', month: 'short', year: 'numeric',
        })
    } catch { return iso }
}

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

const Header = () => (
    <header className="sticky top-0 z-40 bg-[#0B0C10]/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12 h-14 flex items-center justify-between">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-md bg-[#F4D03F] flex items-center justify-center shrink-0">
                    <Radar className="w-4.5 h-4.5 text-black" strokeWidth={2.5} aria-hidden="true" />
                </div>
                <div className="leading-none">
                    <p className="font-display font-black text-white text-[15px] tracking-tight">
                        CAR<span className="text-[#F4D03F]">API</span>
                    </p>
                    <p className="text-[9px] uppercase tracking-[0.2em] text-white/30 mt-px">Vehicle Registry</p>
                </div>
            </div>
            <div className="hidden md:flex items-center gap-2 text-[11px] text-white/35 font-body">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00E676] shadow-[0_0_8px_#00E676]" aria-hidden="true" />
                Live registry data
            </div>
        </div>
    </header>
)

// ── Plate Input ───────────────────────────────────────────────────────────────

const PlateInput = ({ value, onChange, onSubmit, loading }: {
    value: string; onChange: (v: string) => void; onSubmit: () => void; loading: boolean
}) => {
    const [focused, setFocused] = useState(false)
    return (
        <div className="w-full max-w-2xl mx-auto">
            <div className={`flex items-stretch bg-[#0E1014]/90 backdrop-blur-xl border rounded-2xl overflow-hidden transition-all duration-300 ${
                focused
                    ? 'border-[#F4D03F]/45 shadow-[0_0_0_4px_rgba(244,208,63,0.08),0_24px_72px_rgba(0,0,0,0.7)]'
                    : 'border-white/10 shadow-[0_12px_48px_rgba(0,0,0,0.6)]'
            }`}>
                {/* LT strip */}
                <div className="lt-plate-strip shrink-0 flex flex-col items-center justify-center px-3 sm:px-4 gap-0.5 select-none">
                    <span className="text-[8px] font-bold leading-none tracking-wider opacity-90">EU</span>
                    <span className="text-[11px] font-black leading-none tracking-wider">LT</span>
                </div>
                <div className="w-px bg-white/7 self-stretch my-3" />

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
                    aria-label="Vehicle plate number"
                    className="flex-1 min-w-0 bg-transparent border-0 outline-none font-mono-plate text-3xl sm:text-[2.5rem] font-bold uppercase tracking-widest text-white placeholder:text-white/18 px-4 sm:px-6 py-4 sm:py-5"
                />

                <button
                    onClick={onSubmit}
                    disabled={loading}
                    aria-label={loading ? 'Looking up vehicle…' : 'Check vehicle'}
                    className="bg-[#F4D03F] hover:bg-[#F1C40F] active:bg-[#DDB600] disabled:opacity-50 disabled:cursor-not-allowed text-black font-display font-black px-5 sm:px-8 shrink-0 transition-colors duration-150 flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                    {loading
                        ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                        : <Search className="w-4.5 h-4.5" aria-hidden="true" />
                    }
                    <span className="hidden sm:inline">{loading ? 'Looking up…' : 'Check'}</span>
                </button>
            </div>

            <p className="text-[11px] text-white/30 mt-3 text-center font-body">
                e.g.{' '}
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
                                Vehicle intelligence · Lithuania
                            </p>
                        </div>

                        {/* Headline */}
                        <div className="animate-fade-in-up max-w-4xl mx-auto mb-6" style={{ animationDelay: '60ms' }}>
                            <h1 className="font-display font-black text-white tracking-tight text-4xl sm:text-5xl lg:text-[64px] leading-[1.03]">
                                Enter a plate.{' '}
                                <span
                                    className="text-[#F4D03F]"
                                    style={{ textShadow: '0 0 56px rgba(244,208,63,0.25)' }}
                                >
                                    Know everything.
                                </span>
                            </h1>
                            <p className="text-white/45 mt-4 text-base md:text-lg max-w-md mx-auto font-body leading-relaxed">
                                Instant insurance status and technical inspection data — pulled live from official Lithuanian registries.
                            </p>
                        </div>

                        {/* Trust bar */}
                        <div className="animate-fade-in-up mb-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2" style={{ animationDelay: '120ms' }}>
                            {[
                                { icon: Zap, label: 'Instant results' },
                                { icon: Database, label: 'Official sources' },
                                { icon: Lock, label: 'No data stored' },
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
                { value: 'Real-time', label: 'Registry data' },
                { value: 'Regitra', label: 'Technical source' },
                { value: 'CAB', label: 'Insurance source' },
                { value: 'LT only', label: 'Coverage' },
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
            <p className="text-[11px] uppercase tracking-[0.2em] text-white/25 font-body mb-6">What we check</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FeatureCard
                    icon={Shield}
                    title="Insurance Status"
                    desc="Live mandatory civil liability (MTPL) coverage check from the CAB database. Includes insurer name and active policy verification."
                    accent="#00E676"
                />
                <FeatureCard
                    icon={Wrench}
                    title="Technical Inspection"
                    desc="Validity and expiry date of the vehicle's roadworthiness test, sourced directly from the Regitra state registry."
                    accent="#F4D03F"
                />
                <FeatureCard
                    icon={Car}
                    title="Vehicle Details"
                    desc="Make, model, year, engine, fuel type, transmission and more — decoded from the VIN and cross-referenced with registry data."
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

const StatusPill = ({ label, valid }: { label: string; valid: boolean }) => (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-display font-bold uppercase tracking-wider border ${
        valid
            ? 'bg-[#00E676]/[0.07] border-[#00E676]/20 text-[#00E676]'
            : 'bg-[#FF3D00]/[0.07] border-[#FF3D00]/20 text-[#FF3D00]'
    }`}>
        <span className={`w-1.5 h-1.5 rounded-full ${valid ? 'bg-[#00E676]' : 'bg-[#FF3D00]'}`} />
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
            <StatusPill label="Insured" valid={result.insurance.found} />
            <StatusPill label="Inspection" valid={result.technicalInspectionValid} />
        </div>
    </div>
)

// ── Vehicle Card ──────────────────────────────────────────────────────────────

const VehicleCard = ({ result, carImg }: { result: any; carImg: WikiCarImage | null }) => (
    <DataCard icon={Car} title="Vehicle" className="col-span-full">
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
                        Image source: Wikipedia
                    </a>
                </div>
            </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-6 lg:gap-10">
            {/* Make / Model */}
            <div className="lg:border-r lg:border-white/5 lg:pr-10 flex flex-col gap-4">
                <div>
                    <p className="text-[10px] uppercase tracking-[0.18em] text-white/28 mb-2 font-body">Make / Model</p>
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
                    </div>
                )}
            </div>

            {/* Specs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 content-start">
                <div>
                    <Field label="Color" value={result.colorEn} />
                    <Field label="Fuel" value={result.interfaceNameLt} />
                    <Field label="Engine" value={result.vinDecode?.engine ?? (result.engineCapacity ? `${result.engineCapacity} cc` : null)} />
                    <Field label="Power" value={result.maxNetPower ? `${result.maxNetPower} kW` : null} />
                </div>
                <div>
                    {result.vinDecode?.transmission && <Field label="Transmission" value={result.vinDecode.transmission} />}
                    {result.vinDecode?.drive && <Field label="Drive" value={result.vinDecode.drive} />}
                    {result.vinDecode?.trim && <Field label="Trim" value={result.vinDecode.trim} />}
                    <Field label="Type" value={result.vinDecode?.type ?? result.typeName ?? null} />
                    {result.vinDecode?.origin && <Field label="Origin" value={result.vinDecode.origin} />}
                </div>
            </div>
        </div>
        <p className="mt-6 pt-4 border-t border-white/5 text-[9.5px] text-white/18 font-body uppercase tracking-[0.16em]">
            Some details may be inaccurate — verify with official registries
        </p>
    </DataCard>
)

// ── Insurance Card ────────────────────────────────────────────────────────────

const InsuranceCard = ({ insurance }: { insurance: any }) => (
    <DataCard icon={Shield} title="Insurance">
        {insurance.found ? (
            <div className="space-y-1">
                {insurance.logo && (
                    <div className="mb-4 pb-4 border-b border-white/5">
                        <img
                            src={insurance.logo}
                            alt={insurance.insurerName ?? 'Insurer logo'}
                            className="h-7 opacity-60 grayscale hover:grayscale-0 hover:opacity-90 transition-all duration-300"
                        />
                    </div>
                )}
                <Field label="Insurer" value={insurance.insurerName} />
                <div className="mt-4 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00E676] shadow-[0_0_6px_#00E676]" />
                    <span className="text-[11px] text-[#00E676] font-display font-bold uppercase tracking-wider">Active coverage</span>
                </div>
            </div>
        ) : (
            <div className="flex flex-col items-center text-center py-5 gap-3.5">
                <div className="w-11 h-11 rounded-full bg-[#FF9100]/[0.07] border border-[#FF9100]/15 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-[#FF9100]/50" aria-hidden="true" />
                </div>
                <div>
                    <p className="text-sm font-display font-bold text-white/38">No record found</p>
                    <p className="text-[11px] text-white/24 font-body mt-1.5 leading-relaxed max-w-45 mx-auto">
                        Not in the CAB registry — may be exempt or unregistered
                    </p>
                </div>
            </div>
        )}
    </DataCard>
)

// ── Technical Inspection Card ─────────────────────────────────────────────────

const InspectionCard = ({ result }: { result: any }) => {
    const valid = result.technicalInspectionValid
    const tiIso = result.technicalInspectionValidUntil
        ? new Date(result.technicalInspectionValidUntil).toISOString().replace(/[-:]|\.\d{3}/g, '')
        : null
    const calendarHref = tiIso
        ? `https://www.google.com/calendar/render?action=TEMPLATE` +
          `&text=${encodeURIComponent(`Technical Inspection: ${result.vehicleMake} ${result.vehicleCommercialName}`)}` +
          `&dates=${tiIso}/${tiIso}` +
          `&details=${encodeURIComponent(`Plate: ${result.plateNo}\nVIN: ${result.vin ?? ''}`)}` +
          `&sf=true&output=xml`
        : null

    return (
        <DataCard icon={Wrench} title="Technical Inspection">
            <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl mb-4 border ${
                valid
                    ? 'bg-[#00E676]/6 border-[#00E676]/15'
                    : 'bg-[#FF3D00]/6 border-[#FF3D00]/15'
            }`}>
                <span className={`w-2 h-2 rounded-full ${valid ? 'bg-[#00E676] shadow-[0_0_8px_#00E676]' : 'bg-[#FF3D00] shadow-[0_0_8px_#FF3D00]'}`} />
                <span className={`font-display font-bold text-sm ${valid ? 'text-[#00E676]' : 'text-[#FF3D00]'}`}>
                    {valid ? 'Valid' : 'Expired'}
                </span>
            </div>
            <Field label="Valid until" value={formatDate(result.technicalInspectionValidUntil)} />
            {calendarHref && (
                <div className="mt-4">
                    <a
                        href={calendarHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[11px] text-[#F4D03F]/55 hover:text-[#F4D03F] font-body transition-colors duration-150"
                    >
                        <Calendar className="w-3 h-3" aria-hidden="true" />
                        Add reminder to Google Calendar
                    </a>
                </div>
            )}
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
                    <span className="text-[10.5px] font-display font-bold uppercase tracking-[0.16em] text-white/32">Raw VIN Data</span>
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

    const notify = useCallback((type: string, title: string, desc = '') => {
        setToast({ type, title, desc })
        setTimeout(() => setToast(null), 4000)
    }, [])

    const runLookup = useCallback(async () => {
        const cleaned = plateNo.replace(/[\s\-]/g, '').toUpperCase()
        if (!cleaned) { notify('error', 'Enter a plate number'); return }

        // Lithuanian plate patterns: ABC123, EV1234, T12345, P12345, 123AB, AB123, H1234, 123456
        const plateRegex = /^([A-Z]{3}\d{3}|E[A-Z]\d{4}|T\d{5}|P\d{5}|\d{3}[A-Z]{2}|[A-Z]{2}\d{3}|H\d{4,5}|\d{6})$/
        if (!plateRegex.test(cleaned)) {
            notify('error', 'Invalid plate format', 'Supported: ABC 123, EV 1234, T 12345, P 12345, etc.')
            return
        }

        setLoading(true)
        setError(null)
        setResult(null)
        setWikiImg(null)
        setSearchedPlate(cleaned)

        try {
            // Insurance is non-blocking — a missing record should not stop the lookup
            const insData = await fetch('/api/fetch-insurance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ plateNo: cleaned }),
            }).then((r) => r.json()).catch(() => null)

            const insuranceFound = insData?.success !== false && !!insData?.insurer
            const vehicleVIN: string = insData?.vin ?? ''
            const vehiclePlateNo: string = insData?.plate ?? cleaned

            const [vehData, vinDecode] = await Promise.all([
                fetch('/api/fetch-vehicle', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ registrationNo: '', vin: vehicleVIN, plateNo: vehiclePlateNo }),
                }).then((r) => r.json()),
                vehicleVIN
                    ? fetch('/api/decode-vin', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ vin: vehicleVIN }),
                      }).then((r) => r.json()).catch(() => null)
                    : Promise.resolve(null),
            ])

            setResult({
                ...vehData,
                insurance: {
                    found: insuranceFound,
                    insurerName: insData?.insurer ?? null,
                    logo: insData?.insurerLogo ?? null,
                },
                vinDecode,
            })

            const fetchedImg = await fetchCarImage(
                vehData.vehicleMake ?? '',
                vehData.vehicleCommercialName ?? '',
                vinDecode?.vehicle?.year ?? '',
            )
            if (fetchedImg) {
                setHeroImg(fetchedImg.src)
                setWikiImg(fetchedImg)
            }

            if (!insuranceFound) {
                notify('warning', 'Insurance data not found', 'Showing available vehicle information')
            }
        } catch (err: any) {
            const msg = err.message || 'An unexpected error occurred'
            setError(msg)
            notify('error', 'Lookup failed', msg)
        } finally {
            setLoading(false)
        }
    }, [plateNo, notify])

    const hasResult = !!result
    const showWelcome = !loading && !hasResult && !error

    return (
        <div className="min-h-dvh bg-[#0B0C10] text-white">
            <Toast msg={toast} />
            <Header />

            <Hero
                plate={plateNo}
                onChange={setPlateNo}
                onSubmit={runLookup}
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
                        <h2 className="font-display font-black text-xl text-white mb-2">Lookup failed</h2>
                        <p className="text-white/45 font-body text-sm leading-relaxed">{error}</p>
                        <button
                            onClick={() => setError(null)}
                            className="mt-6 px-5 py-2 rounded-xl border border-white/8 text-white/40 hover:text-white/65 hover:border-white/15 font-body text-xs transition-colors duration-150 cursor-pointer"
                        >
                            Dismiss
                        </button>
                    </div>
                )}
            </main>

            <footer className="border-t border-white/5">
                <div className="max-w-7xl mx-auto px-5 sm:px-8 md:px-12 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-white/22 font-body">
                    <p>
                        <span className="font-display font-bold text-white/45">CARAPI</span>
                        <span className="mx-2 text-white/10">·</span>
                        Data from{' '}
                        <span className="text-white/38">Regitra</span>
                        {' & '}
                        <span className="text-white/38">CAB</span>
                        {' official registries · For informational purposes only'}
                    </p>
                    <p className="font-mono-plate uppercase tracking-widest">LT · v1.0</p>
                </div>
            </footer>
        </div>
    )
}

const root = createRoot(document.getElementById('root')!)
root.render(<VehicleServiceUI />)
