import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getReport } from '../lib/api';

const steps = [
  'Validating PDF',
  'Extracting text',
  'Building retrieval context',
  'Gathering market research',
  'Running AI diligence agents',
  'Preparing investment report'
];

export default function AnalysisPage() {
  const [report, setReport] = useState(null);

  useEffect(() => {
    const stored = localStorage.getItem('ventureboard_report');
    if (stored) {
      setReport(JSON.parse(stored));
      return;
    }

    const load = async () => {
      try {
        const response = await getReport();
        setReport(response?.data || null);
      } catch (error) {
        console.error(error);
      }
    };

    load();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100 lg:p-8">
      <div className="mx-auto max-w-5xl rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">Analysis workflow</p>
            <h1 className="text-3xl font-semibold">Agent pipeline status</h1>
          </div>
          <div className="flex gap-3">
            <Link to="/report" className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200">Open Report</Link>
            <Link to="/chat" className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-medium text-slate-950">Open Chat</Link>
          </div>
        </div>

        <div className="space-y-3">
          {steps.map((step, index) => (
            <div key={step} className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <div className={`flex h-8 w-8 items-center justify-center rounded-full ${report ? 'bg-emerald-500/20 text-emerald-300' : 'bg-cyan-500/20 text-cyan-300'}`}>
                {index + 1}
              </div>
              <div>{step}</div>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/70 p-5 text-slate-400">
          {report ? (
            <>
              <div className="text-lg font-semibold text-white">Analysis complete</div>
              <p className="mt-2">The proposal summary, research summary, and investment committee output are now available for review.</p>
            </>
          ) : (
            <>
              <div className="text-lg font-semibold text-white">Awaiting analysis</div>
              <p className="mt-2">Upload a PDF to trigger the full diligence pipeline and populate the report.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
