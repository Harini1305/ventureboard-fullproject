import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getReport, uploadPitchDeck } from '../lib/api';

const steps = [
  'PDF Uploaded',
  'Document Validation',
  'Text Extraction',
  'ChromaDB Retrieval',
  'Proposal Summary Agent',
  'Research Agent',
  'Market Analysis Agent',
  'Finance Analysis Agent',
  'Technology Analysis Agent',
  'Competition Analysis Agent',
  'Risk Analysis Agent',
  'Investment Committee',
  'Executive Report Generated'
];

export default function AnalysisPage() {
  const location = useLocation();
  const file = location.state?.file;
  
  const [report, setReport] = useState(null);
  const [activeStep, setActiveStep] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('ventureboard_report');
    const isRunning = localStorage.getItem('ventureboard_analysis_running') === 'true';

    if (file) {
      setLoading(true);
      setError('');
      setActiveStep(1); // Start at step 1 (Document Validation) since file is already selected/sent

      // Increment step index sequentially over time
      const interval = setInterval(() => {
        setActiveStep((prev) => {
          if (prev < 12) {
            return prev + 1;
          }
          return prev; // Hold at step 12 (Executive Report Generated) until API completes
        });
      }, 1000);

      const runAnalysis = async () => {
        try {
          // Immediately clear all previous proposal data from local storage
          localStorage.removeItem('ventureboard_report');
          localStorage.removeItem('ventureboard_last_uploaded');
          localStorage.removeItem('ventureboard_chat_history');
          localStorage.removeItem('ventureboard_session_id');
          localStorage.removeItem('ventureboard_chat_welcome');
          localStorage.setItem('ventureboard_analysis_running', 'true');
          
          setReport(null); // Reset report state
          
          const response = await uploadPitchDeck(file);
          if (response?.data?.ok) {
            const rep = response.data.report;
            localStorage.setItem('ventureboard_report', JSON.stringify(rep));
            localStorage.setItem('ventureboard_last_uploaded', file.name);

            localStorage.removeItem('ventureboard_chat_history');
            localStorage.setItem('ventureboard_session_id', response.data.session_id || '');
            localStorage.setItem(
              'ventureboard_chat_welcome',
              response.data.chat_welcome ||
                'New proposal loaded successfully. The previous chat session has been cleared. You can now ask questions about the current startup proposal.'
            );
            localStorage.removeItem('ventureboard_analysis_running');

            setActiveStep(13); // Mark all steps completed (including step 12)
            setReport(rep);
          } else {
            setError('The analysis could not be completed.');
            localStorage.removeItem('ventureboard_analysis_running');
          }
        } catch (err) {
          setError(err?.response?.data?.detail || 'Upload and analysis failed.');
          localStorage.removeItem('ventureboard_analysis_running');
        } finally {
          clearInterval(interval);
          setLoading(false);
        }
      };

      runAnalysis();
      return () => clearInterval(interval);
    } else if (isRunning) {
      setLoading(true);
      setError('');
      setActiveStep(12); // Hold at step 12 until API completes

      const checkStatus = async () => {
        try {
          const response = await getReport();
          if (response?.data && response.data.proposal_summary && Object.keys(response.data).length > 5) {
            localStorage.removeItem('ventureboard_analysis_running');
            localStorage.setItem('ventureboard_report', JSON.stringify(response.data));
            setReport(response.data);
            setActiveStep(13);
            setLoading(false);
            clearInterval(pollingInterval);
          }
        } catch (err) {
          console.error(err);
        }
      };

      const pollingInterval = setInterval(checkStatus, 3000);
      checkStatus(); // Check immediately
      return () => clearInterval(pollingInterval);
    } else {
      // Normal view: read from storage or fetch existing
      if (stored) {
        setReport(JSON.parse(stored));
        setActiveStep(13); // All complete
      } else {
        const load = async () => {
          try {
            const response = await getReport();
            if (response?.data && Object.keys(response.data).length > 5) {
              setReport(response.data);
              setActiveStep(13);
            }
          } catch (err) {
            console.error(err);
          }
        };
        load();
      }
    }
  }, [file]);

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100 lg:p-8">
      <div className="mx-auto max-w-4xl rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl shadow-cyan-950/10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">Analysis workflow</p>
            <h1 className="text-3xl font-semibold">Agent pipeline status</h1>
          </div>
          <div className="flex gap-3">
            <Link to="/report" className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:border-slate-500 transition">Open Report</Link>
            <Link to="/chat" className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-cyan-400 transition">Open Chat</Link>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
            {error}
          </div>
        )}

        <div className="relative pl-8 space-y-4 border-l border-slate-800/85 ml-4">
          {steps.map((step, index) => {
            const isCompleted = index < activeStep;
            const isActive = index === activeStep;

            return (
              <div key={step} className="relative flex items-center gap-4 transition-all duration-300">
                {/* Timeline connector dot */}
                <div className="absolute -left-[45px] flex h-8 w-8 items-center justify-center bg-slate-900 rounded-full">
                  {isCompleted ? (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  ) : isActive ? (
                    <div className="relative flex h-7 w-7 items-center justify-center rounded-full bg-cyan-950 text-cyan-400 border border-cyan-500/30">
                      <div className="absolute inset-0 rounded-full border-2 border-t-cyan-400 border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                      <div className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                    </div>
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-950 text-slate-600 border border-slate-800">
                      <div className="h-1.5 w-1.5 rounded-full bg-slate-800" />
                    </div>
                  )}
                </div>

                <div className={`flex flex-col rounded-2xl border px-5 py-3 w-full transition-all duration-300 ${
                  isCompleted
                    ? 'border-emerald-500/10 bg-emerald-950/5 text-slate-300'
                    : isActive
                    ? 'border-cyan-500/30 bg-cyan-950/10 text-white shadow-lg shadow-cyan-950/10'
                    : 'border-slate-900 bg-slate-950/20 text-slate-600'
                }`}>
                  <span className={`text-sm font-semibold tracking-wide ${isActive ? 'text-cyan-400' : isCompleted ? 'text-emerald-400' : ''}`}>
                    {step}
                  </span>
                  <span className="text-xs text-slate-500 mt-0.5">
                    {isCompleted ? 'Step completed' : isActive ? 'Processing...' : 'Awaiting previous step'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-950/70 p-6 text-slate-400">
          {report ? (
            <>
              <div className="text-lg font-semibold text-white">Analysis complete</div>
              <p className="mt-2">The proposal summary, research summary, and investment committee output are now available for review.</p>
              <div className="mt-4 flex gap-3">
                <Link to="/dashboard" className="rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-medium text-slate-950 hover:bg-cyan-400 transition">Go to Dashboard</Link>
              </div>
            </>
          ) : loading ? (
            <>
              <div className="text-lg font-semibold text-white">Analyzing Proposal...</div>
              <p className="mt-2">Running autonomous diligence agents to evaluate pitch deck narrative, financials, technology stack, and market conditions.</p>
            </>
          ) : (
            <>
              <div className="text-lg font-semibold text-white">Awaiting analysis</div>
              <p className="mt-2">Upload a PDF to trigger the full diligence pipeline and populate the report.</p>
              <div className="mt-4">
                <Link to="/upload" className="rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-medium text-slate-950 hover:bg-cyan-400 transition">Upload Pitch Deck</Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
