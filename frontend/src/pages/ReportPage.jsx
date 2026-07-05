import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { getReport } from '../lib/api';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';

function downloadJson(report) {
  const payload = JSON.stringify(report || {}, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ventureboard-report.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Renders a single value (string, array, or object) in a clean, readable format
function SectionContent({ value }) {
  if (!value) return <p className="text-slate-500 italic">No data available.</p>;

  if (typeof value === 'string') {
    return <p className="text-slate-300 leading-7 text-sm">{value}</p>;
  }

  if (Array.isArray(value)) {
    return (
      <ul className="space-y-2 mt-1">
        {value.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 flex-shrink-0" />
            {typeof item === 'object' ? JSON.stringify(item) : item}
          </li>
        ))}
      </ul>
    );
  }

  if (typeof value === 'object') {
    return (
      <div className="space-y-4">
        {Object.entries(value).map(([key, val]) => {
          const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
          if (val === null || val === undefined) return null;
          return (
            <div key={key}>
              <p className="text-xs font-semibold uppercase tracking-widest text-cyan-500 mb-1">{label}</p>
              {Array.isArray(val) ? (
                <ul className="space-y-1.5">
                  {val.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 flex-shrink-0" />
                      {typeof item === 'object' ? JSON.stringify(item) : item}
                    </li>
                  ))}
                </ul>
              ) : typeof val === 'object' ? (
                <SectionContent value={val} />
              ) : (
                <p className="text-sm text-slate-300 leading-7">{String(val)}</p>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return <p className="text-slate-300 text-sm">{String(value)}</p>;
}

export default function ReportPage() {
  const [report, setReport] = useState(null);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    let interval;

    const checkStatus = async () => {
      try {
        const response = await getReport();
        if (response?.data && response.data.proposal_summary && Object.keys(response.data).length > 5) {
          localStorage.removeItem('ventureboard_analysis_running');
          localStorage.setItem('ventureboard_report', JSON.stringify(response.data));
          setReport(response.data);
          setLoading(false);
          if (interval) clearInterval(interval);
        }
      } catch (error) {
        console.error(error);
      }
    };

    const isRunning = localStorage.getItem('ventureboard_analysis_running') === 'true';
    if (isRunning) {
      setReport(null);
      setLoading(true);
      interval = setInterval(checkStatus, 3000);
      checkStatus();
      return () => { if (interval) clearInterval(interval); };
    }

    const stored = localStorage.getItem('ventureboard_report');
    if (stored) {
      setReport(JSON.parse(stored));
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      try {
        const response = await getReport();
        if (response?.data && response.data.proposal_summary && Object.keys(response.data).length > 5) {
          setReport(response.data);
        } else {
          setReport(null);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const isAnalysisRunning = localStorage.getItem('ventureboard_analysis_running') === 'true';

  if (isAnalysisRunning) {
    return (
      <div className="min-h-screen bg-slate-950 p-6 text-slate-100 lg:p-8 flex items-center justify-center">
        <div className="max-w-md w-full rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-2xl shadow-cyan-950/20">
          <div className="relative flex h-20 w-20 mx-auto items-center justify-center rounded-full bg-cyan-950 text-cyan-400 border border-cyan-500/30 mb-6">
            <div className="absolute inset-0 rounded-full border-4 border-t-cyan-400 border-r-transparent border-b-transparent border-l-transparent animate-spin" />
            <div className="h-4 w-4 rounded-full bg-cyan-400 animate-pulse" />
          </div>
          <h1 className="text-2xl font-semibold text-white mb-3">Analysis in Progress</h1>
          <p className="text-slate-400 text-sm leading-relaxed mb-6">
            Running autonomous diligence agents to evaluate pitch deck narrative, financials, technology stack, and market conditions.
          </p>
          <Link to="/analysis" className="inline-block rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-medium text-slate-950 hover:bg-cyan-400 transition">
            View Pipeline Status
          </Link>
        </div>
      </div>
    );
  }

  const downloadPdf = async (reportData) => {
    try {
      let response;
      if (reportData && Object.keys(reportData).length > 0) {
        response = await axios.post('/api/report/pdf', reportData, { responseType: 'blob' });
      } else {
        response = await axios.get('/api/report/pdf', { responseType: 'blob' });
      }
      const blob = response.data;
      if (blob.type === 'application/json') {
        const text = await blob.text();
        const err = JSON.parse(text);
        throw new Error(err.detail || 'Failed to generate PDF');
      }
      if (blob.type !== 'application/pdf') {
        throw new Error('Response is not a valid PDF document.');
      }
      const pdfBlob = new Blob([blob], { type: 'application/pdf' });
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Investment_Report.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      let errorMsg = 'Failed to download PDF report. Please verify that the server is running.';
      if (error.response?.data) {
        const data = error.response.data;
        if (data instanceof Blob) {
          try { const t = await data.text(); errorMsg = JSON.parse(t).detail || errorMsg; } catch (_) {}
        } else if (typeof data === 'object' && data.detail) {
          errorMsg = data.detail;
        } else if (typeof data === 'string') {
          errorMsg = data;
        }
      } else if (error.message) {
        errorMsg = error.message;
      }
      setToast(errorMsg);
    }
  };

  const scoreCards = [
    {
      label: 'Investment Score',
      value: report?.investment_score ?? report?.investment_committee?.investment_score ?? 0,
      suffix: '/100',
      tone: 'text-cyan-300',
      bg: 'border-cyan-500/20 bg-cyan-950/10',
    },
    {
      label: 'Confidence',
      value: report?.confidence_score ?? report?.investment_committee?.confidence_score ?? 0,
      suffix: '%',
      tone: 'text-emerald-300',
      bg: 'border-emerald-500/20 bg-emerald-950/10',
    },
    {
      label: 'Market Score',
      value: report?.market_analysis?.score ?? 0,
      suffix: '/100',
      tone: 'text-violet-300',
      bg: 'border-violet-500/20 bg-violet-950/10',
    },
  ];

  const sections = [
    { title: 'Proposal Summary', value: report?.proposal_summary, icon: '📋' },
    { title: 'Market Analysis', value: report?.market_analysis, icon: '📈' },
    { title: 'Financial Analysis', value: report?.finance_analysis, icon: '💰' },
    { title: 'Technology Analysis', value: report?.technology_analysis, icon: '⚙️' },
    { title: 'Competition Analysis', value: report?.competition_analysis, icon: '🏆' },
    { title: 'Risk Assessment', value: report?.risk_assessment, icon: '⚠️' },
    { title: 'SWOT Analysis', value: report?.investment_committee?.swot_analysis, icon: '🔍' },
    { title: 'Action Plan', value: report?.investment_committee?.action_plan, icon: '🗺️' },
  ];

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-cyan-400 mb-1">Executive Report</p>
            <h1 className="text-3xl font-semibold text-white">Investment Intelligence Report</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300 font-medium">
              {report?.investment_committee?.investment_recommendation || 'Recommendation Pending'}
            </div>
            <button
              onClick={() => downloadJson(report)}
              className="rounded-2xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 transition"
            >
              Download JSON
            </button>
            <button
              onClick={() => downloadPdf(report)}
              className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-300 hover:bg-cyan-500/20 transition"
            >
              Download PDF
            </button>
          </div>
        </div>

        {/* Score Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          {scoreCards.map((card) => (
            <div key={card.label} className={`rounded-2xl border p-5 ${card.bg}`}>
              <p className="text-sm text-slate-400 mb-1">{card.label}</p>
              <p className={`text-3xl font-bold ${card.tone}`}>
                {card.value}<span className="text-lg font-medium">{card.suffix}</span>
              </p>
            </div>
          ))}
        </div>

        {/* Executive Summary */}
        {loading ? (
          <LoadingSpinner message="Loading report..." />
        ) : (
          <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-6">
            <p className="text-xs uppercase tracking-widest text-cyan-400 mb-2">Executive Summary</p>
            <h2 className="text-xl font-semibold text-white mb-3">
              {report?.investment_committee?.executive_summary
                ? 'AI Committee Recommendation'
                : 'No Report Available'}
            </h2>
            <p className="text-slate-300 leading-7 text-sm">
              {report?.executive_summary
                || report?.investment_committee?.executive_summary
                || 'Upload a pitch deck to generate the executive summary and unlock PDF export.'}
            </p>
          </div>
        )}

        {/* Report Sections */}
        {!loading && report && (
          <div className="space-y-4">
            {sections.map(({ title, value, icon }) => (
              <details key={title} className="group rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
                <summary className="flex cursor-pointer items-center justify-between p-5 hover:bg-slate-800/40 transition">
                  <div className="flex items-center gap-3">
                    <span className="text-lg">{icon}</span>
                    <h2 className="text-base font-semibold text-white">{title}</h2>
                  </div>
                  <svg
                    className="h-5 w-5 text-slate-400 transition-transform group-open:rotate-180"
                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </summary>
                <div className="border-t border-slate-800 p-5">
                  <SectionContent value={value} />
                </div>
              </details>
            ))}
          </div>
        )}

        {/* Toast / Error */}
        {toast && (
          <ErrorBanner message={toast} onClose={() => setToast(null)} />
        )}
      </div>
    </div>
  );
}
