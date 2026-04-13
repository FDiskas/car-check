import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Car, Search, Terminal, AlertCircle, Loader2, ShieldCheck, Calendar, Info } from 'lucide-react';

import './styles/global.css';

const VehicleServiceUI = () => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [plateNo, setPlateNo] = useState('');

  const handleCheck = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      // 1. Fetch Insurance Data
      const insRes = await fetch('/api/fetch-insurance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plateNo }),
      });
      const insData = await insRes.json();
      
      if (insData.success === false) throw new Error("Insurance data not found");

      const { vin: vehicleVIN, plate: vehiclePlateNo, insurer: insurerName, insurerLogo: logo } = insData;

      // 2. Fetch Vehicle Technical Data
      const vehRes = await fetch('/api/fetch-vehicle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationNo: '',
          vin: vehicleVIN,
          plateNo: vehiclePlateNo
        }),
      });
      const vehData = await vehRes.json();

      // Combine Data
      setResult({
        ...vehData,
        insurance: { insurerName, logo }
      });

    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100">
      <header className="border-b bg-white px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <div className="bg-indigo-600 p-1.5 rounded-lg">
            <Car className="text-white w-5 h-5" />
          </div>
          <span>Car<span className="text-indigo-600">API</span></span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 lg:p-10 grid lg:grid-cols-5 gap-10">
        {/* Left: Search */}
        <section className="lg:col-span-2 space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Vehicle Check</h1>
            <p className="mt-2 text-slate-500">Fast insurance and technical inspection verification.</p>
          </div>

          <form onSubmit={handleCheck} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">License Plate Number</label>
              <input
                required
                className="w-full px-4 py-4 rounded-xl border-2 border-slate-200 bg-white focus:border-indigo-500 outline-none transition-all text-lg font-mono uppercase tracking-widest"
                placeholder="KNS123"
                value={plateNo}
                onChange={(e) => setPlateNo(e.target.value)}
              />
            </div>
            
            <button
              disabled={loading}
              className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 disabled:opacity-50 transition-all shadow-lg shadow-indigo-200"
            >
              {loading ? <Loader2 className="animate-spin" /> : <Search size={18} />}
              {loading ? 'Processing...' : 'Check Vehicle'}
            </button>
          </form>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-100 text-red-700 flex gap-3 text-sm animate-in fade-in slide-in-from-top-1">
              <AlertCircle className="shrink-0" />
              <p>{error}</p>
            </div>
          )}
        </section>

        {/* Right: Results */}
        <section className="lg:col-span-3">
          {!result && !loading && (
            <div className="h-full min-h-[400px] border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center text-slate-400 gap-4">
              <Info size={48} className="opacity-20" />
              <p className="font-medium text-slate-500">Enter a plate number to start</p>
            </div>
          )}

          {loading && (
            <div className="h-full min-h-[400px] flex flex-col items-center justify-center gap-4">
              <div className="w-12 h-12 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
              <p className="text-slate-500 font-medium animate-pulse">Syncing with national databases...</p>
            </div>
          )}

          {result && (
            <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
              {/* Main Info Card */}
              <div className="bg-white rounded-3xl p-8 shadow-xl shadow-slate-200 border border-slate-100 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6">
                   <img src={result.insurance.logo} alt={result.insurance.insurerName} className="h-10 opacity-80 grayscale hover:grayscale-0 transition-all" />
                </div>

                <div className="mb-8">
                  <span className="text-xs font-bold uppercase tracking-widest text-indigo-500 bg-indigo-50 px-3 py-1 rounded-full">Report Verified</span>
                  <h2 className="text-4xl font-black mt-4 text-slate-900">{result.vehicleMake} <span className="text-indigo-600">{result.vehicleCommercialName}</span></h2>
                  <p className="text-slate-400 font-mono mt-1">{result.vin}</p>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2 text-slate-500 text-xs font-bold uppercase mb-2">
                        <Calendar size={14} className="text-indigo-500" /> Technical Inspection
                      </div>
                      <p className={`text-lg font-bold ${result.technicalInspectionValid ? 'text-emerald-600' : 'text-red-500'}`}>
                        Until {new Date(result.technicalInspectionValidUntil).toLocaleDateString()}
                      </p>
                    </div>
                    
                    {/* Google Calendar Link */}
                    <a
                      href={`https://www.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
                        `Technical Inspection Expiry: ${result.vehicleMake} ${result.vehicleCommercialName}`
                      )}&dates=${
                        new Date(result.technicalInspectionValidUntil)
                          .toISOString()
                          .replace(/-|:|\.\d\d\d/g, "") // Formats to YYYYMMDDTHHMMSSZ
                      }/${
                        new Date(result.technicalInspectionValidUntil)
                          .toISOString()
                          .replace(/-|:|\.\d\d\d/g, "")
                      }&details=${encodeURIComponent(
                        `Plate: ${result.plateNo}\nVIN: ${result.vin}\nInsurer: ${result.insurance.insurerName}`
                      )}&sf=true&output=xml`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-indigo-600 transition-colors shadow-sm"
                      title="Add to Google Calendar"
                    >
                      <Calendar size={18} />
                    </a>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="flex items-center gap-2 text-slate-500 text-xs font-bold uppercase mb-2">
                      <ShieldCheck size={14} className="text-indigo-500" /> Insurance Status
                    </div>
                    <p className="text-lg font-bold text-slate-800">{result.insurance.insurerName}</p>
                  </div>
                </div>

                <div className="mt-8 pt-8 border-t border-slate-100 grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-400 uppercase">Engine</p>
                    <p className="font-bold">{result.engineCapacity} cc • {result.maxNetPower} kW</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400 uppercase">Fuel Type</p>
                    <p className="font-bold">{result.interfaceNameLt}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400 uppercase">Color</p>
                    <p className="font-bold">{result.colorEn}</p>
                  </div>
                </div>
              </div>

              {/* Raw Data Toggle */}
              <details className="group">
                <summary className="cursor-pointer text-xs font-bold text-slate-400 uppercase tracking-widest list-none flex items-center gap-2 justify-center py-4 hover:text-slate-600 transition-colors">
                  <Terminal size={14} /> View Raw System Response
                </summary>
                <div className="mt-4 bg-[#0d1117] rounded-2xl p-6 overflow-auto max-h-60 scrollbar-hide shadow-inner">
                  <pre className="text-xs text-blue-300 font-mono">
                    {JSON.stringify(result, null, 2)}
                  </pre>
                </div>
              </details>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<VehicleServiceUI />);