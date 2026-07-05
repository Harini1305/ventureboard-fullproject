import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getReport, getReportPdf } from '../lib/api';

const timeline = ['Uploading PDF', 'Extracting Text', 'Creating Embeddings', 'Researching Market', 'Running AI Agents', 'Generating Report', 'Completed'];

async function downloadReport(report) {
  try {
    const response = await getReportPdf(report);
    
    // Check if the response is actually JSON error data
    const contentType = response.headers['content-type'];
    if (contentType && contentType.includes('application/json')) {
      const text = await response.data.text();
      const err = JSON.parse(text);
      alert(`PDF Generation Failed: ${err.detail || 'Unknown error'}`);
      return;
    }

    const blob = response.data;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Investment_Report.pdf';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error(error);
    if (error.response && error.response.data) {
      const data = error.response.data;
      if (data instanceof Blob) {
        try {
          const text = await data.text();
          const err = JSON.parse(text);
          alert(`PDF Generation Failed: ${err.detail || 'Unknown error'}`);
          return;
        } catch (e) {
          // Fallback
        }
      } else if (typeof data === 'object') {
        alert(`PDF Generation Failed: ${data.detail || 'Unknown error'}`);
        return;
      }
    }
    alert('Failed to download PDF report. Please verify that the server is running and try again.');
  }
}


export default function DashboardPage() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('ventureboard_report');
    if (stored) {
      setReport(JSON.parse(stored));
      setLoading(false);
      return;
    }

    const load = async () => {
      try {
        const response = await getReport();
        setReport(response?.data || null);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const scoreCards = [
    { label: 'Investment Score', value: report?.investment_score ?? 0, tone: 'text-cyan-300' },
    { label: 'Market Score', value: report?.market_analysis?.score ?? 0, tone: 'text-emerald-300' },
    { label: 'Finance Score', value: report?.finance_analysis?.score ?? 0, tone: 'text-amber-300' },
    { label: 'Technology Score', value: report?.technology_analysis?.score ?? 0, tone: 'text-violet-300' },
    { label: 'Competition Score', value: report?.competition_analysis?.score ?? 0, tone: 'text-sky-300' },
    { label: 'Risk Score', value: report?.risk_assessment?.overall_risk ? 72 : 0, tone: 'text-rose-300' }
  ];

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100 lg:p-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">Investor workspace</p>
            <h1 className="text-3xl font-semibold">VentureBoard AI Dashboard</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/upload" className="rounded-xl bg-cyan-500 px-4 py-2 font-medium text-slate-950">Analyze New Deck</Link>
            <button onClick={() => downloadReport(report)} className="rounded-xl border border-slate-700 px-4 py-2 font-medium text-slate-200">Download PDF</button>
          </div>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-slate-400">Loading intelligence snapshot…</div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {scoreCards.map((card) => (
                <div key={card.label} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                  <div className={`text-4xl font-semibold ${card.tone}`}>{card.value}</div>
                  <div className="mt-2 text-sm text-slate-400">{card.label}</div>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6">
                <h2 className="mb-4 text-xl font-semibold">Executive recommendation</h2>
                <p className="text-slate-400">{report?.investment_committee?.executive_summary || 'Upload a deck to generate a full due diligence recommendation.'}</p>
                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="text-sm text-slate-400">Confidence</div>
                    <div className="mt-1 text-2xl font-semibold text-emerald-300">{report?.investment_committee?.confidence_score ?? 0}%</div>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="text-sm text-slate-400">Recommendation</div>
                    <div className="mt-1 text-2xl font-semibold text-cyan-300">{report?.investment_committee?.investment_recommendation || 'Pending'}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="text-sm text-slate-400">Risk Level</div>
                    <div className="mt-1 text-2xl font-semibold text-amber-300">{report?.risk_assessment?.overall_risk || 'Pending'}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6">
                <h2 className="mb-4 text-xl font-semibold">Processing timeline</h2>
                <div className="space-y-3">
                  {timeline.map((step, index) => (
                    <div key={step} className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-3">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-full ${report ? 'bg-emerald-500/20 text-emerald-300' : 'bg-cyan-500/20 text-cyan-300'}`}>
                        {index + 1}
                      </div>
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
