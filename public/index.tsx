import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Car, Search, Terminal, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

import './styles/global.css'

const VehicleServiceUI = () => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    registrationNo: '',
    vin: '',
    plateNo: ''
  });

  const handleFetch = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('http://localhost:3000/fetch-vehicle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      const data = await response.json();
      if (data.error) throw new Error(data.details || data.error);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100">
      {/* Header */}
      <header className="border-b bg-white px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <div className="bg-indigo-600 p-1.5 rounded-lg">
            <Car className="text-white w-5 h-5" />
          </div>
          <span>Regitra<span className="text-indigo-600">API</span></span>
        </div>
        <div className="flex items-center gap-4 text-sm font-medium text-slate-500">
          <span className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /> 
            Service Online
          </span>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto p-6 lg:p-10 grid lg:grid-cols-5 gap-10">
        {/* Input Section */}
        <section className="lg:col-span-2 space-y-8">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Vehicle Lookup</h1>
            <p className="mt-2 text-slate-500">
              Enter vehicle credentials to fetch verified registration data from the national database.
            </p>
          </div>

          <form onSubmit={handleFetch} className="space-y-4">
            {['registrationNo', 'vin', 'plateNo'].map((field) => (
              <div key={field} className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {field.replace(/([A-Z])/g, ' $1')}
                </label>
                <input
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-300"
                  placeholder={`Enter ${field}...`}
                  value={formData[field]}
                  onChange={(e) => setFormData({...formData, [field]: e.target.value})}
                />
              </div>
            ))}
            
            <button
              disabled={loading}
              className="w-full py-4 bg-slate-900 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-slate-800 disabled:opacity-50 transition-all shadow-xl shadow-slate-200"
            >
              {loading ? <Loader2 className="animate-spin" /> : <Search size={18} />}
              {loading ? 'Bypassing Captcha...' : 'Execute Request'}
            </button>
          </form>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-100 text-red-700 flex gap-3 text-sm">
              <AlertCircle className="shrink-0" />
              <p>{error}</p>
            </div>
          )}
        </section>

        {/* Results Section */}
        <section className="lg:col-span-3 flex flex-col min-h-[500px]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Terminal size={14} /> Output Console
            </h2>
            {result && (
              <span className="text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded flex items-center gap-1">
                <CheckCircle2 size={12} /> Success
              </span>
            )}
          </div>

          <div className="flex-1 rounded-2xl bg-[#0d1117] p-6 shadow-2xl relative overflow-hidden group">
            {!result && !loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 gap-3">
                <Terminal size={40} className="opacity-20" />
                <p className="text-sm">Awaiting execution...</p>
              </div>
            )}
            
            {result && (
              <pre className="text-sm text-blue-300 font-mono overflow-auto max-h-[600px] scrollbar-hide">
                {JSON.stringify(result, null, 2)}
              </pre>
            )}

            {loading && (
              <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
                  </div>
                  <p className="text-white font-medium animate-pulse">Running Stealth Logic...</p>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!)

root.render(<VehicleServiceUI />)