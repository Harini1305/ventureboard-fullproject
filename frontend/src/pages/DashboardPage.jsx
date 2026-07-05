import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getReport, getReportPdf } from '../lib/api';
import Card from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';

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
      return () => {
        if (interval) clearInterval(interval);
      };
    }

    const stored = localStorage.getItem('ventureboard_report');
    if (stored) {
      setReport(JSON.parse(stored));
      setLoading(false);
      return;
    }

    const load = async () => {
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
        <div className="max-w-md w-full rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-2xl shadow-cyan-950/20 animate-fade-in">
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

  const scoreCards = [
    { label: 'Investment Score', value: report?.investment_score ?? 0, tone: 'text-cyan-300' },
    { label: 'Market Score', value: report?.market_analysis?.score ?? 0, tone: 'text-emerald-300' },
    { label: 'Finance Score', value: report?.finance_analysis?.score ?? 0, tone: 'text-amber-300' },
    { label: 'Technology Score', value: report?.technology_analysis?.score ?? 0, tone: 'text-violet-300' },
    { label: 'Competition Score', value: report?.competition_analysis?.score ?? 0, tone: 'text-sky-300' },
    { label: 'Risk Score', value: report?.risk_assessment?.overall_risk ? 72 : 0, tone: 'text-rose-300' }
  ];

  const greenFlags = report
    ? [
        ...(report.investment_committee?.swot_analysis?.strengths || []),
        ...(report.investment_committee?.swot_analysis?.opportunities || [])
      ].slice(0, 5)
    : [];

  const redFlags = report
    ? [
        ...(report.risk_assessment?.critical_risks || []),
        ...(report.investment_committee?.swot_analysis?.threats || []),
        ...(report.investment_committee?.swot_analysis?.weaknesses || [])
      ].slice(0, 5)
    : [];

  const agents = [
    {
      name: 'Proposal Summary Agent',
      status: report ? 'Completed' : 'Running',
      score: 'N/A',
      confidence: report ? '100%' : '0%',
      summary: report?.proposal_summary?.usp 
        ? `Identified key USP: ${report.proposal_summary.usp.substring(0, 60)}...` 
        : 'Summarizes value proposition, business model, and tech stack.'
    },
    {
      name: 'Research Agent',
      status: report ? 'Completed' : 'Running',
      score: 'N/A',
      confidence: report ? '100%' : '0%',
      summary: report?.research_summary?.industry_overview 
        ? `${report.research_summary.industry_overview.substring(0, 65)}...` 
        : 'Conducts real-time web research on target market and industry trends.'
    },
    {
      name: 'Market Agent',
      status: report ? 'Completed' : 'Running',
      score: report?.market_analysis?.score ? `${report.market_analysis.score}/100` : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '0%',
      summary: report?.market_analysis?.market_opportunity 
        ? `${report.market_analysis.market_opportunity.substring(0, 65)}...` 
        : 'Analyzes target addressable market size, growth, and customer demand.'
    },
    {
      name: 'Finance Agent',
      status: report ? 'Completed' : 'Running',
      score: report?.finance_analysis?.score ? `${report.finance_analysis.score}/100` : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '0%',
      summary: report?.finance_analysis?.revenue_analysis 
        ? `${report.finance_analysis.revenue_analysis.substring(0, 65)}...` 
        : 'Assesses financial sustainability, cash flow projections, and runway.'
    },
    {
      name: 'Technology Agent',
      status: report ? 'Completed' : 'Running',
      score: report?.technology_analysis?.score ? `${report.technology_analysis.score}/100` : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '0%',
      summary: report?.technology_analysis?.innovation 
        ? `${report.technology_analysis.innovation.substring(0, 65)}...` 
        : 'Evaluates codebase feasibility, technical innovation, and scalability.'
    },
    {
      name: 'Competition Agent',
      status: report ? 'Completed' : 'Running',
      score: report?.competition_analysis?.score ? `${report.competition_analysis.score}/100` : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '0%',
      summary: report?.competition_analysis?.competitive_advantage 
        ? `${report.competition_analysis.competitive_advantage.substring(0, 65)}...` 
        : 'Maps direct and indirect competitors, barrier to entry, and moat.'
    },
    {
      name: 'Risk Agent',
      status: report ? 'Completed' : 'Running',
      score: report?.risk_assessment?.overall_risk ? report.risk_assessment.overall_risk : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '0%',
      summary: report?.risk_assessment?.critical_risks?.[0] 
        ? `Critical Risk: ${report.risk_assessment.critical_risks[0].substring(0, 60)}...` 
        : 'Identifies core operational, compliance, and deployment vulnerabilities.'
    },
    {
      name: 'Investment Committee',
      status: report ? 'Completed' : 'Running',
      score: report?.investment_committee?.investment_score ? `${report.investment_committee.investment_score}/100` : '—',
      confidence: report?.investment_committee?.confidence_score ? `${report.investment_committee.confidence_score}%` : '—',
      summary: report?.investment_committee?.executive_summary 
        ? `${report.investment_committee.executive_summary.substring(0, 65)}...` 
        : 'Synthesizes agent reports into SWOT, recommendation, and action plan.'
    }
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
          <LoadingSpinner message="Loading intelligence snapshot…" />
        ) : (
          <>
            <Card>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {scoreCards.map((card) => (
                  <div key={card.label} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                    <div className={`text-4xl font-semibold ${card.tone}`}>{card.value}</div>
                    <div className="mt-2 text-sm text-slate-400">{card.label}</div>
                  </div>
                ))}
              </div>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Green Flags (Positive Findings) */}
              <div className="rounded-3xl border border-emerald-500/10 bg-emerald-950/5 p-6 backdrop-blur-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-emerald-500/5 blur-[80px] pointer-events-none" />
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-emerald-500">Green Flags</h2>
                    <p className="text-xs text-slate-400">Top positive findings from diligence</p>
                  </div>
                </div>
                {greenFlags.length > 0 ? (
                  <ul className="space-y-3.5">
                    {greenFlags.map((flag, index) => (
                      <li key={index} className="flex items-start gap-3 rounded-xl border border-emerald-500/5 bg-emerald-950/20 p-3.5 transition hover:bg-emerald-950/30">
                        <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs text-center leading-5">
                          ✓
                        </div>
                        <span className="text-sm font-medium text-emerald-100/90 leading-relaxed">{flag}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex flex-col items-center justify-center py-10 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/40 p-4">
                    <svg className="mb-3 h-10 w-10 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-sm text-slate-500 font-medium">No analysis data available</p>
                    <p className="mt-1 text-xs text-slate-600">Upload a pitch deck to extract Green Flags.</p>
                  </div>
                )}
              </div>

              {/* Red Flags (Critical Risks) */}
              <div className="rounded-3xl border border-rose-500/10 bg-rose-950/5 p-6 backdrop-blur-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-rose-500/5 blur-[80px] pointer-events-none" />
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-rose-500">Red Flags</h2>
                    <p className="text-xs text-slate-400">Top critical risks identified</p>
                  </div>
                </div>
                {redFlags.length > 0 ? (
                  <ul className="space-y-3.5">
                    {redFlags.map((flag, index) => (
                      <li key={index} className="flex items-start gap-3 rounded-xl border border-rose-500/5 bg-rose-950/20 p-3.5 transition hover:bg-rose-950/30">
                        <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-rose-400 font-bold text-xs text-center leading-5">
                          !
                        </div>
                        <span className="text-sm font-medium text-rose-100/90 leading-relaxed">{flag}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex flex-col items-center justify-center py-10 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-950/40 p-4">
                    <svg className="mb-3 h-10 w-10 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p className="text-sm text-slate-500 font-medium">No analysis data available</p>
                    <p className="mt-1 text-xs text-slate-600">Upload a pitch deck to extract Red Flags.</p>
                  </div>
                )}
              </div>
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

            {/* Agent Status Section */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6">
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-white">AI Diligence Agents Status</h2>
                <p className="text-xs text-slate-400 mt-1">Status, scores, and intelligence breakdown for each autonomous diligence agent</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {agents.map((agent) => (
                  <div key={agent.name} className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950/40 p-5 hover:border-slate-700/60 transition-all duration-300 relative group overflow-hidden">
                    <div className="absolute top-0 left-0 h-[2px] w-0 bg-cyan-500 group-hover:w-full transition-all duration-500" />
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <h3 className="text-sm font-semibold text-slate-200">{agent.name}</h3>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border ${
                          agent.status === 'Completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                            : 'bg-amber-500/10 text-amber-400 border-amber-500/25 animate-pulse'
                        }`}>
                          {agent.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs py-2 bg-slate-900/30 rounded-xl px-3 border border-slate-900 mb-3">
                        <div>
                          <span className="text-slate-500 block">Score</span>
                          <span className={`font-semibold ${agent.score === 'N/A' || agent.score === '—' ? 'text-slate-500' : 'text-cyan-400'}`}>{agent.score}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Confidence</span>
                          <span className="text-slate-300 font-semibold">{agent.confidence}</span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed italic group-hover:text-slate-300 transition-colors">
                      {agent.summary}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
