import { useEffect, useState } from 'react';
import axios from 'axios';
import { getReport } from '../lib/api';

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

export default function ReportPage() {
  const [report, setReport] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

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

  const downloadPdf = async (reportData) => {
    try {
      let response;
      if (reportData && Object.keys(reportData).length > 0) {
        response = await axios.post('/api/report/pdf', reportData, {
          responseType: 'blob'
        });
      } else {
        response = await axios.get('/api/report/pdf', {
          responseType: 'blob'
        });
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
      
      if (error.response && error.response.data) {
        const data = error.response.data;
        if (data instanceof Blob) {
          try {
            const text = await data.text();
            const err = JSON.parse(text);
            errorMsg = err.detail || errorMsg;
          } catch (e) {
            // ignore
          }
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
    { label: 'Investment Score', value: report?.investment_score ?? 0, tone: 'text-cyan-300' },
    { label: 'Confidence Score', value: report?.confidence_score ?? 0, tone: 'text-emerald-300' },
    { label: 'Market Score', value: report?.market_analysis?.score ?? 0, tone: 'text-violet-300' }
  ];

  const renderValue = (value) => {
    if (Array.isArray(value)) return value.join(', ');
    if (typeof value === 'object' && value !== null) return JSON.stringify(value, null, 2);
    return value ?? '—';
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100 lg:p-8">
      <div className="mx-auto max-w-6xl rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">Executive report</p>
            <h1 className="text-3xl font-semibold">Investment Intelligence Report</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">Recommendation: {report?.investment_committee?.investment_recommendation || 'Pending'}</div>
            <button onClick={() => downloadJson(report)} className="rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-2 text-sm text-slate-200">Download JSON</button>
            <button onClick={() => downloadPdf(report)} className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-300">Download PDF</button>
          </div>
        </div>

        <div className="mb-8 grid gap-4 md:grid-cols-3">
          {scoreCards.map((card) => (
            <div key={card.label} className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <div className={`text-3xl font-semibold ${card.tone}`}>{card.value}</div>
              <div className="mt-2 text-sm text-slate-400">{card.label}</div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5 text-slate-400">
          <h2 className="text-xl font-semibold text-white">Executive Summary</h2>
          <p className="mt-3 leading-7">{report?.executive_summary || 'Upload a deck to generate the executive summary and unlock the PDF export.'}</p>
        </div>

        <div className="mt-6 space-y-4">
          {[
            ['Proposal Summary', report?.proposal_summary],
            ['Market Analysis', report?.market_analysis],
            ['Financial Analysis', report?.finance_analysis],
            ['Technology Analysis', report?.technology_analysis],
            ['Competition Analysis', report?.competition_analysis],
            ['Risk Assessment', report?.risk_assessment],
            ['SWOT', report?.investment_committee?.swot_analysis],
            ['Recommendations', report?.investment_committee?.action_plan],
            ['Action Plan', report?.investment_committee?.action_plan]
          ].map(([title, value]) => (
            <div key={title} className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
              <h2 className="text-xl font-semibold text-white">{title}</h2>
              <pre className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-400">{renderValue(value)}</pre>
            </div>
          ))}
        </div>
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-950/90 px-5 py-4 text-rose-200 shadow-2xl backdrop-blur-md transition-all duration-300">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-rose-400 font-bold">
              !
            </div>
            <div className="max-w-xs text-sm font-medium leading-5">{toast}</div>
            <button 
              onClick={() => setToast(null)} 
              className="ml-2 text-rose-400 hover:text-rose-200 transition-colors"
              aria-label="Close toast"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
