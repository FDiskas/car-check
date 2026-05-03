import { useState, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import {
    Radar, Search, Loader2, ChevronDown,
    Car, Shield, Wrench, Calendar, AlertCircle, Terminal,
} from 'lucide-react'

import './styles/global.css'

const HERO_BG =
    'https://pokaimg.me/2560x1080/car?notext'

// ── Helpers ───────────────────────────────────────────────────────────────────

const formatDate = (iso: string | null | undefined) => {
    if (!iso) return '—'
    try {
        return new Date(iso).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        })
    } catch {
        return iso
    }
}

// Formats raw user input (allows alphanumeric and space, max 8 chars to prevent cursor jump)
const formatPlate = (raw: string) => {
    return raw.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 8)
}

// ── Toast ─────────────────────────────────────────────────────────────────────

const Toast = ({ msg }: { msg: { type: string; title: string; desc?: string } | null }) => {
    if (!msg) return null
    const colors: Record<string, string> = {
        error: 'border-[#FF3D00]/40 bg-[#FF3D00]/10 text-[#FF3D00]',
        warning: 'border-[#FF9100]/40 bg-[#FF9100]/10 text-[#FF9100]',
        success: 'border-[#00E676]/40 bg-[#00E676]/10 text-[#00E676]',
    }
    return (
        <div
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-1 px-4 py-3 rounded-md border ${colors[msg.type]} animate-fade-in-up shadow-[0_8px_32px_rgba(0,0,0,0.6)] font-body text-sm max-w-sm w-full`}
        >
            <span className="font-bold">{msg.title}</span>
            {msg.desc && <span className="opacity-80 text-xs">{msg.desc}</span>}
        </div>
    )
}

// ── Header ────────────────────────────────────────────────────────────────────

const Header = () => (
    <header className="sticky top-0 z-40 bg-[#0B0C10]/70 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-sm bg-[#F4D03F] flex items-center justify-center">
                    <Radar className="w-5 h-5 text-black" strokeWidth={2.5} />
                </div>
                <div className="leading-none">
                    <p className="font-display font-black text-white text-lg tracking-tight">
                        CAR<span className="text-[#F4D03F]">API</span>
                    </p>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mt-0.5">
                        Vehicle Registry
                    </p>
                </div>
            </div>
            <div className="hidden md:flex items-center gap-2 text-xs text-white/40 font-body">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00E676] shadow-[0_0_8px_#00E676]" />
                Live registry data
            </div>
        </div>
    </header>
)

// ── Plate Input ───────────────────────────────────────────────────────────────

const PlateInput = ({ value, onChange, onSubmit, loading }: {
    value: string
    onChange: (v: string) => void
    onSubmit: () => void
    loading: boolean
}) => {
    const handleKey = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') onSubmit()
    }

    return (
        <div className="w-full max-w-3xl mx-auto">
            <div className="flex items-stretch gap-3 bg-white/5 backdrop-blur-xl border border-white/10 rounded-md p-2 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
                <div className="lt-plate-strip shrink-0 flex flex-col items-center justify-center px-3 rounded-sm font-mono-plate text-xs font-bold tracking-widest select-none">
                    <span className="text-[10px] leading-none">EU</span>
                    <span className="leading-none mt-1">LT</span>
                </div>
                <input
                    type="text"
                    value={value}
                    onChange={(e) => onChange(formatPlate(e.target.value))}
                    onKeyDown={handleKey}
                    placeholder="ABC 123, EV 1234..."
                    autoFocus
                    maxLength={8}
                    className="flex-1 w-full min-w-0 bg-transparent border-0 outline-none font-mono-plate text-2xl md:text-4xl font-bold uppercase tracking-wider text-white placeholder:text-white/25 px-2"
                />
                <button
                    onClick={onSubmit}
                    disabled={loading}
                    className="bg-[#F4D03F] hover:bg-[#F1C40F] disabled:opacity-60 disabled:cursor-not-allowed text-black font-display font-bold tracking-tight px-4 md:px-8 shrink-0 rounded-sm transition-colors flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(244,208,63,0.25)]"
                >
                    {loading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                        <Search className="w-5 h-5" />
                    )}
                    <span className="hidden sm:inline">{loading ? 'Looking up' : 'Check'}</span>
                </button>
            </div>
            <p className="text-xs text-white/40 mt-3 ml-1 font-body">
                Enter a Lithuanian plate · e.g.{' '}
                <span className="font-mono-plate text-white/60">ABC 123</span>,{' '}
                <span className="font-mono-plate text-white/60">EV 1234</span>
            </p>
        </div>
    )
}

// ── Hero ──────────────────────────────────────────────────────────────────────

const Hero = ({ plate, onChange, onSubmit, loading, compact }: {
    plate: string
    onChange: (v: string) => void
    onSubmit: () => void
    loading: boolean
    compact: boolean
}) => (
    <section
        className={`relative w-full overflow-hidden transition-all duration-700 ${compact ? 'min-h-[40vh] py-12' : 'min-h-[88vh] py-20'}`}
    >
        <div
            className="absolute inset-0 bg-cover bg-center opacity-40"
            style={{ backgroundImage: `url(${HERO_BG})` }}
        />
        <div className="absolute inset-0 bg-linear-to-b from-[#0B0C10]/60 via-[#0B0C10]/80 to-[#0B0C10]" />
        <div
            className="absolute inset-0 opacity-[0.03]"
            style={{
                backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
            }}
        />

        <div className="relative max-w-7xl mx-auto px-6 md:px-12 flex flex-col items-center justify-center min-h-[inherit]">
            {!compact && (
                <div className="text-center mb-10 animate-fade-in-up">
                    <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-[11px] uppercase tracking-[0.2em] text-white/60 font-body mb-6">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F4D03F]" />
                        Vehicle intelligence · Lithuania
                    </p>
                    <h1 className="font-display font-black text-white tracking-tight text-4xl sm:text-5xl lg:text-6xl leading-[1.05] max-w-4xl mx-auto">
                        Enter a plate.{' '}
                        <span className="text-[#F4D03F]">Check the vehicle.</span>
                    </h1>
                    <p className="text-white/60 mt-5 text-base md:text-lg max-w-xl mx-auto font-body">
                        Insurance status and technical inspection — instant verification
                        for any Lithuanian car plate.
                    </p>
                </div>
            )}

            <div className="w-full animate-fade-in-up" style={{ animationDelay: '100ms' }}>
                <PlateInput
                    value={plate}
                    onChange={onChange}
                    onSubmit={onSubmit}
                    loading={loading}
                />
            </div>

            {!compact && (
                <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-white/30 animate-bounce">
                    <ChevronDown className="w-6 h-6" />
                </div>
            )}
        </div>
    </section>
)

// ── Shared Card Components ────────────────────────────────────────────────────

const DataCard = ({ icon: Icon, title, children, className = '' }: any) => (
    <div
        className={`group bg-[#1A1C23] border border-white/5 rounded-md p-6 transition-all duration-300 hover:border-white/20 hover:-translate-y-1 hover:shadow-[0_12px_40px_rgba(0,0,0,0.5)] ${className}`}
    >
        <div className="flex items-center gap-3 mb-5">
            {Icon && (
                <div className="w-9 h-9 rounded-sm bg-[#F4D03F]/10 border border-[#F4D03F]/20 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-[#F4D03F]" />
                </div>
            )}
            <h3 className="font-display font-bold text-white text-base tracking-tight uppercase">
                {title}
            </h3>
        </div>
        {children}
    </div>
)

const Field = ({ label, value, mono = false }: any) => (
    <div className="flex items-baseline justify-between gap-3 py-2 border-b border-white/5 last:border-0">
        <span className="text-xs uppercase tracking-wider text-white/40 font-body font-medium">
            {label}
        </span>
        <span
            className={`text-sm text-white text-right ${mono ? 'font-mono-plate font-bold' : 'font-body font-semibold'}`}
        >
            {value ?? '—'}
        </span>
    </div>
)

const StatusBadge = ({ valid }: { valid: boolean }) => {
    const s = valid
        ? {
              bg: 'bg-[#00E676]/10',
              border: 'border-[#00E676]/30',
              text: 'text-[#00E676]',
              dot: 'bg-[#00E676] shadow-[0_0_8px_#00E676]',
              label: 'Valid',
          }
        : {
              bg: 'bg-[#FF3D00]/10',
              border: 'border-[#FF3D00]/30',
              text: 'text-[#FF3D00]',
              dot: 'bg-[#FF3D00] shadow-[0_0_8px_#FF3D00]',
              label: 'Expired',
          }
    return (
        <span
            className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-sm border ${s.bg} ${s.border} ${s.text} text-xs font-display font-bold uppercase tracking-wider`}
        >
            <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
            {s.label}
        </span>
    )
}

// ── Results ───────────────────────────────────────────────────────────────────

const ResultsSkeleton = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`skeleton h-56 rounded-md ${i === 0 ? 'lg:col-span-2' : ''}`} />
        ))}
    </div>
)

const Results = ({ result }: { result: any }) => {
    const tiIso = result.technicalInspectionValidUntil
        ? new Date(result.technicalInspectionValidUntil)
              .toISOString()
              .replace(/[-:]|\.\d{3}/g, '')
        : null

    const calendarHref = tiIso
        ? `https://www.google.com/calendar/render?action=TEMPLATE` +
          `&text=${encodeURIComponent(`Technical Inspection: ${result.vehicleMake} ${result.vehicleCommercialName}`)}` +
          `&dates=${tiIso}/${tiIso}` +
          `&details=${encodeURIComponent(`Plate: ${result.plateNo}\nVIN: ${result.vin}`)}` +
          `&sf=true&output=xml`
        : null

    return (
        <div className="space-y-6 animate-fade-in-up">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

                {/* Vehicle */}
                <DataCard icon={Car} title="Vehicle" className="lg:col-span-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                        <div>
                            <div className="mb-4">
                                <p className="text-xs uppercase tracking-wider text-white/40 mb-1">
                                    Make / Model
                                </p>
                                <p className="font-display font-black text-2xl md:text-3xl text-white tracking-tight">
                                    {result.vehicleMake}{' '}
                                    <span className="text-[#F4D03F]">
                                        {result.vehicleCommercialName}
                                    </span>
                                </p>
                            </div>
                            <Field label="VIN" value={result.vin} mono />
                            <Field label="Color" value={result.colorEn} />
                        </div>
                        <div>
                            <Field label="Year" value={result.vinDecode?.vehicle?.year ?? '—'} />
                            <Field label="Fuel" value={result.interfaceNameLt} />
                            <Field
                                label="Engine"
                                value={result.vinDecode?.engine ?? (result.engineCapacity ? `${result.engineCapacity} cc` : '—')}
                            />
                            <Field
                                label="Power"
                                value={result.maxNetPower ? `${result.maxNetPower} kW` : '—'}
                            />
                            {result.vinDecode?.transmission && (
                                <Field label="Transmission" value={result.vinDecode.transmission} />
                            )}
                            {result.vinDecode?.drive && (
                                <Field label="Drive" value={result.vinDecode.drive} />
                            )}
                            {result.vinDecode?.trim && (
                                <Field label="Trim" value={result.vinDecode.trim} />
                            )}
                            <Field label="Type" value={result.vinDecode?.type ?? '—'} />
                            <Field label="Origin" value={result.vinDecode?.origin ?? '—'} />
                        </div>
                    </div>
                    <p className="mt-5 text-[10px] text-white/25 font-body uppercase tracking-widest">
                        Some details may be inaccurate — verify with official sources
                    </p>
                </DataCard>

                {/* Insurance */}
                <DataCard icon={Shield} title="Insurance">
                    {result.insurance.found ? (
                        <>
                            {result.insurance.logo && (
                                <img
                                    src={result.insurance.logo}
                                    alt={result.insurance.insurerName}
                                    className="h-8 mb-4 opacity-80 grayscale hover:grayscale-0 transition-all"
                                />
                            )}
                            <Field label="Insurer" value={result.insurance.insurerName} />
                        </>
                    ) : (
                        <div className="flex items-center gap-2.5 py-2">
                            <AlertCircle className="w-4 h-4 text-[#FF9100] shrink-0" />
                            <span className="text-xs text-white/50 font-body">
                                No insurance record found
                            </span>
                        </div>
                    )}
                </DataCard>

                {/* Technical Inspection */}
                <DataCard icon={Wrench} title="Technical Inspection">
                    <div className="mb-3">
                        <StatusBadge valid={result.technicalInspectionValid} />
                    </div>
                    <Field
                        label="Valid to"
                        value={formatDate(result.technicalInspectionValidUntil)}
                    />
                    {calendarHref && (
                        <div className="mt-4 pt-2">
                            <a
                                href={calendarHref}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 text-xs text-[#F4D03F] hover:text-[#F1C40F] font-body transition-colors"
                            >
                                <Calendar className="w-3.5 h-3.5" />
                                Add to Google Calendar
                            </a>
                        </div>
                    )}
                </DataCard>

                {/* Raw Response */}
                <DataCard icon={Terminal} title="Raw Response" className="md:col-span-2">
                    <div className="bg-[#0B0C10] rounded-sm p-4 overflow-auto max-h-52">
                        <pre className="text-xs text-blue-300 font-mono-plate whitespace-pre-wrap break-all">
                            {JSON.stringify(result.vinDecode ?? null, null, 2)}
                        </pre>
                    </div>
                </DataCard>

            </div>
        </div>
    )
}

// ── App ───────────────────────────────────────────────────────────────────────

const VehicleServiceUI = () => {
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState<any>(null)
    const [error, setError] = useState<string | null>(null)
    const [plateNo, setPlateNo] = useState('')
    const [toast, setToast] = useState<{ type: string; title: string; desc?: string } | null>(null)

    const notify = useCallback((type: string, title: string, desc = '') => {
        setToast({ type, title, desc })
        setTimeout(() => setToast(null), 4000)
    }, [])

    const runLookup = useCallback(async () => {
        const cleaned = plateNo.replace(/[\s\-]/g, '').toUpperCase()

        if (!cleaned) {
            notify('error', 'Enter a plate number')
            return
        }
        // Lithuanian Plate Patterns:
        // 1. ABC123 (Standard)
        // 2. E[A-Z]1234 (Electric)
        // 3. T12345 (Taxi)
        // 4. P12345 (Temporary)
        // 5. 123AB (Motorcycle)
        // 6. AB123 (Trailer)
        // 7. H12345 (Vintage)
        // 8. 123456 (Diplomatic)
        const plateRegex = /^([A-Z]{3}\d{3}|E[A-Z]\d{4}|T\d{5}|P\d{5}|\d{3}[A-Z]{2}|[A-Z]{2}\d{3}|H\d{4,5}|\d{6})$/
        if (!plateRegex.test(cleaned)) {
            notify('error', 'Invalid plate format', 'Supported: ABC 123, EV 1234, T 12345, P 12345, etc.')
            return
        }

        setLoading(true)
        setError(null)
        setResult(null)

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

    return (
        <div className="min-h-screen bg-[#0B0C10] text-white">
            <Toast msg={toast} />
            <Header />
            <Hero
                plate={plateNo}
                onChange={setPlateNo}
                onSubmit={runLookup}
                loading={loading}
                compact={!!result || loading}
            />

            <main className="max-w-7xl mx-auto px-6 md:px-12 py-12 md:py-16">
                {loading && <ResultsSkeleton />}

                {!loading && result && <Results result={result} />}

                {!loading && !result && !error && (
                    <div className="text-center text-white/30 text-sm font-body uppercase tracking-widest">
                        Awaiting plate input
                    </div>
                )}

                {!loading && error && (
                    <div className="bg-[#1A1C23] border border-[#FF3D00]/30 rounded-md p-10 text-center max-w-2xl mx-auto animate-fade-in-up">
                        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-[#FF3D00]/10 border border-[#FF3D00]/30 flex items-center justify-center">
                            <AlertCircle className="w-7 h-7 text-[#FF3D00]" />
                        </div>
                        <h2 className="font-display font-black text-2xl text-white mb-2">
                            Lookup failed
                        </h2>
                        <p className="text-white/60 font-body">{error}</p>
                    </div>
                )}
            </main>

            <footer className="border-t border-white/5 mt-16">
                <div className="max-w-7xl mx-auto px-6 md:px-12 py-8 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-white/40 font-body">
                    <p>
                        <span className="font-display font-bold text-white">CARAPI</span> · live
                        registry · Lithuanian vehicles
                    </p>
                    <p className="font-mono-plate uppercase tracking-widest">v1.0 · LT</p>
                </div>
            </footer>
        </div>
    )
}

const root = createRoot(document.getElementById('root')!)
root.render(<VehicleServiceUI />)
