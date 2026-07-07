import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getReport, getReportPdf, runSimulation, getAuditTrail, getObservability, syncReport } from '../lib/api';
import Card from '../components/Card';
import LoadingSpinner from '../components/LoadingSpinner';
import ChartCard from '../components/ChartCard';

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
  const [activeTab, setActiveTab] = useState('overview');

  // Scenario Simulator state hooks
  const [simulations, setSimulations] = useState([]);
  const [selectedSimId, setSelectedSimId] = useState(null);
  const [scenarioType, setScenarioType] = useState('Increase Funding');
  const [scenarioValue, setScenarioValue] = useState('');
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState('');
  const [auditTrail, setAuditTrail] = useState([]);
  const [observabilityStats, setObservabilityStats] = useState(null);
  const [loadingObservability, setLoadingObservability] = useState(false);

  const sessionId = localStorage.getItem('ventureboard_session_id') || 'default';

  useEffect(() => {
    const storedSims = localStorage.getItem(`ventureboard_simulations_${sessionId}`);
    if (storedSims) {
      try {
        const parsed = JSON.parse(storedSims);
        setSimulations(parsed);
        if (parsed.length > 0) {
          setSelectedSimId(parsed[parsed.length - 1].id);
        }
      } catch (e) {
        console.error(e);
      }
    } else {
      setSimulations([]);
      setSelectedSimId(null);
    }
  }, [report, sessionId]);

  const handleRunSimulation = async (e) => {
    e.preventDefault();
    if (!scenarioType) return;
    setSimulating(true);
    setSimError('');

    try {
      const response = await runSimulation({
        report: report || undefined,
        scenario_type: scenarioType,
        value: scenarioValue || undefined,
        session_id: sessionId || undefined
      });

      if (response?.data?.ok && response.data.simulation) {
        const newSim = response.data.simulation;
        const updatedSims = [...simulations, newSim];
        setSimulations(updatedSims);
        localStorage.setItem(`ventureboard_simulations_${sessionId}`, JSON.stringify(updatedSims));
        setSelectedSimId(newSim.id);
        setScenarioValue('');

        // Also update report with audit_trail if returned
        if (response.data.audit_trail) {
          setAuditTrail(response.data.audit_trail);
          if (report) {
            const updatedReport = { ...report, audit_trail: response.data.audit_trail };
            setReport(updatedReport);
            localStorage.setItem('ventureboard_report', JSON.stringify(updatedReport));
          }
        }
      } else {
        setSimError('Failed to run simulation.');
      }
    } catch (err) {
      console.error(err);
      setSimError(err?.response?.data?.detail || 'Simulation run failed. Please try again.');
    } finally {
      setSimulating(false);
    }
  };

  const handleDeleteSimulation = (simId) => {
    const updatedSims = simulations.filter(s => s.id !== simId);
    setSimulations(updatedSims);
    localStorage.setItem(`ventureboard_simulations_${sessionId}`, JSON.stringify(updatedSims));
    if (selectedSimId === simId) {
      setSelectedSimId(updatedSims.length > 0 ? updatedSims[updatedSims.length - 1].id : null);
    }
  };

  const handleClearAllSimulations = () => {
    if (window.confirm('Are you sure you want to delete all simulations for this proposal?')) {
      setSimulations([]);
      setSelectedSimId(null);
      localStorage.removeItem(`ventureboard_simulations_${sessionId}`);
    }
  };

  const handleDownloadReport = async () => {
    await downloadReport(report);
    // After downloading, fetch the audit trail to log "PDF Generation"
    try {
      const response = await getAuditTrail();
      if (response?.data?.audit_trail && response.data.audit_trail.length > 0) {
        setAuditTrail(response.data.audit_trail);
        if (report) {
          const updatedReport = { ...report, audit_trail: response.data.audit_trail };
          setReport(updatedReport);
          localStorage.setItem('ventureboard_report', JSON.stringify(updatedReport));
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchObservabilityStats = async () => {
    setLoadingObservability(true);
    try {
      const response = await getObservability();
      if (response?.data) {
        setObservabilityStats(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch observability stats:', error);
    } finally {
      setLoadingObservability(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'observability') {
      fetchObservabilityStats();
    }
  }, [activeTab, report, auditTrail]);

  useEffect(() => {
    if (report?.audit_trail) {
      setAuditTrail(report.audit_trail);
    }
  }, [report]);

  useEffect(() => {
    if (activeTab === 'audit_trail') {
      const fetchAuditTrail = async () => {
        try {
          const response = await getAuditTrail();
          if (response?.data?.audit_trail && response.data.audit_trail.length > 0) {
            setAuditTrail(response.data.audit_trail);
            if (report) {
              const updatedReport = { ...report, audit_trail: response.data.audit_trail };
              setReport(updatedReport);
              localStorage.setItem('ventureboard_report', JSON.stringify(updatedReport));
            }
          }
        } catch (error) {
          console.error('Failed to fetch audit trail:', error);
        }
      };
      fetchAuditTrail();
    }
  }, [activeTab, report]);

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
      const parsedReport = JSON.parse(stored);
      setReport(parsedReport);
      setLoading(false);

      const syncWithBackend = async () => {
        try {
          const sessionId = localStorage.getItem('ventureboard_session_id') || '';
          await syncReport(parsedReport, sessionId);
          // Re-fetch observability and audit trail to update graphs/stats
          const responseObs = await getObservability();
          if (responseObs?.data) {
            setObservabilityStats(responseObs.data);
          }
          const responseAudit = await getAuditTrail();
          if (responseAudit?.data?.audit_trail && responseAudit.data.audit_trail.length > 0) {
            setAuditTrail(responseAudit.data.audit_trail);
          }
        } catch (err) {
          console.error('Failed to sync report with backend:', err);
        }
      };
      syncWithBackend();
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
      status: report ? 'Completed' : 'Pending',
      score: 'N/A',
      confidence: report ? '100%' : '—',
      summary: report?.proposal_summary?.usp 
        ? `Identified key USP: ${report.proposal_summary.usp.substring(0, 60)}...` 
        : 'Summarizes value proposition, business model, and tech stack.'
    },
    {
      name: 'Research Agent',
      status: report ? 'Completed' : 'Pending',
      score: 'N/A',
      confidence: report ? '100%' : '—',
      summary: report?.research_summary?.industry_overview 
        ? `${report.research_summary.industry_overview.substring(0, 65)}...` 
        : 'Conducts real-time web research on target market and industry trends.'
    },
    {
      name: 'Market Agent',
      status: report ? 'Completed' : 'Pending',
      score: report?.market_analysis?.score ? `${report.market_analysis.score}/100` : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '—',
      summary: report?.market_analysis?.market_opportunity 
        ? `${report.market_analysis.market_opportunity.substring(0, 65)}...` 
        : 'Analyzes target addressable market size, growth, and customer demand.'
    },
    {
      name: 'Finance Agent',
      status: report ? 'Completed' : 'Pending',
      score: report?.finance_analysis?.score ? `${report.finance_analysis.score}/100` : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '—',
      summary: report?.finance_analysis?.revenue_analysis 
        ? `${report.finance_analysis.revenue_analysis.substring(0, 65)}...` 
        : 'Assesses financial sustainability, cash flow projections, and runway.'
    },
    {
      name: 'Technology Agent',
      status: report ? 'Completed' : 'Pending',
      score: report?.technology_analysis?.score ? `${report.technology_analysis.score}/100` : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '—',
      summary: report?.technology_analysis?.innovation 
        ? `${report.technology_analysis.innovation.substring(0, 65)}...` 
        : 'Evaluates codebase feasibility, technical innovation, and scalability.'
    },
    {
      name: 'Competition Agent',
      status: report ? 'Completed' : 'Pending',
      score: report?.competition_analysis?.score ? `${report.competition_analysis.score}/100` : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '—',
      summary: report?.competition_analysis?.competitive_advantage 
        ? `${report.competition_analysis.competitive_advantage.substring(0, 65)}...` 
        : 'Maps direct and indirect competitors, barrier to entry, and moat.'
    },
    {
      name: 'Risk Agent',
      status: report ? 'Completed' : 'Pending',
      score: report?.risk_assessment?.overall_risk ? report.risk_assessment.overall_risk : '—',
      confidence: report ? `${report.investment_committee?.confidence_score ?? 80}%` : '—',
      summary: report?.risk_assessment?.critical_risks?.[0] 
        ? `Critical Risk: ${report.risk_assessment.critical_risks[0].substring(0, 60)}...` 
        : 'Identifies core operational, compliance, and deployment vulnerabilities.'
    },
    {
      name: 'Investment Committee',
      status: report ? 'Completed' : 'Pending',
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
            <button onClick={handleDownloadReport} className="rounded-xl border border-slate-700 px-4 py-2 font-medium text-slate-200">Download PDF</button>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading intelligence snapshot…" />
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-800 gap-6 mt-2 mb-6">
              <button
                onClick={() => setActiveTab('overview')}
                className={`pb-3 text-sm font-semibold transition-all relative ${
                  activeTab === 'overview'
                    ? 'text-cyan-400 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Diligence Overview
                {activeTab === 'overview' && (
                  <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-cyan-400" />
                )}
              </button>
              <button
                onClick={() => setActiveTab('simulator')}
                className={`pb-3 text-sm font-semibold transition-all relative ${
                  activeTab === 'simulator'
                    ? 'text-cyan-400 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Scenario Simulator
                {activeTab === 'simulator' && (
                  <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-cyan-400" />
                )}
              </button>
              <button
                onClick={() => setActiveTab('audit_trail')}
                className={`pb-3 text-sm font-semibold transition-all relative ${
                  activeTab === 'audit_trail'
                    ? 'text-cyan-400 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Audit Trail
                {activeTab === 'audit_trail' && (
                  <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-cyan-400" />
                )}
              </button>
              <button
                onClick={() => setActiveTab('observability')}
                className={`pb-3 text-sm font-semibold transition-all relative ${
                  activeTab === 'observability'
                    ? 'text-cyan-400 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Observability
                {activeTab === 'observability' && (
                  <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-cyan-400" />
                )}
              </button>
            </div>

            {activeTab === 'overview' ? (
              <div className="space-y-6 animate-fade-in">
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
                            : agent.status === 'Pending'
                            ? 'bg-slate-800/40 text-slate-500 border-slate-700/60'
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
          </div>
        ) : activeTab === 'simulator' ? (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-6 animate-fade-in">
              <div>
                <h2 className="text-xl font-semibold text-white">Investment Scenario Simulator</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Evaluate how hypothetical business decisions, funding shifts, or market growth assumptions impact the startup's core metrics, risk profile, and investment rating.
                </p>
              </div>

              <div className="grid gap-6 lg:grid-cols-[1fr_2.2fr]">
                {/* Left Controller Column */}
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-800/80 bg-slate-950/40 p-5 space-y-4">
                    <h3 className="text-sm font-semibold text-slate-200">Configure Simulation</h3>
                    <form onSubmit={handleRunSimulation} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Scenario Type</label>
                        <select
                          value={scenarioType}
                          onChange={(e) => setScenarioType(e.target.value)}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-200 focus:border-cyan-500 outline-none"
                        >
                          <option value="Increase Funding">Increase Funding</option>
                          <option value="Decrease Funding">Decrease Funding</option>
                          <option value="Increase Revenue">Increase Revenue</option>
                          <option value="Reduce Customer Acquisition Cost">Reduce Customer Acquisition Cost</option>
                          <option value="Expand to New Market">Expand to New Market</option>
                          <option value="Add Strategic Partnership">Add Strategic Partnership</option>
                          <option value="Reduce Operating Costs">Reduce Operating Costs</option>
                          <option value="Improve Team Experience">Improve Team Experience</option>
                          <option value="Launch New Product">Launch New Product</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-400 mb-1.5">Value / Detail Input</label>
                        <input
                          type="text"
                          value={scenarioValue}
                          onChange={(e) => setScenarioValue(e.target.value)}
                          placeholder="e.g. +$5M, 20% reduction, seasoned COO"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:border-cyan-500 outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={simulating}
                        className="w-full rounded-xl bg-cyan-500 px-4 py-2.5 font-medium text-slate-950 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition duration-200 flex items-center justify-center gap-2"
                      >
                        {simulating ? (
                          <>
                            <div className="h-4 w-4 rounded-full border-2 border-t-slate-950 border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                            <span>Running Diligence Simulation...</span>
                          </>
                        ) : (
                          <span>Run Simulation</span>
                        )}
                      </button>
                    </form>

                    {simError && (
                      <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-400 leading-relaxed">
                        {simError}
                      </div>
                    )}
                  </div>

                  {/* History List */}
                  <div className="rounded-2xl border border-slate-800/80 bg-slate-950/40 p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-200">Simulation Run History</h3>
                      {simulations.length > 0 && (
                        <button
                          onClick={handleClearAllSimulations}
                          className="text-xs text-slate-500 hover:text-rose-400 transition"
                        >
                          Clear All
                        </button>
                      )}
                    </div>

                    {simulations.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-600 border border-dashed border-slate-900 rounded-xl">
                        No simulation runs stored.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {simulations.map((sim) => {
                          const isActive = selectedSimId === sim.id;
                          return (
                            <div
                              key={sim.id}
                              onClick={() => setSelectedSimId(sim.id)}
                              className={`group flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                                isActive
                                  ? 'border-cyan-500/40 bg-cyan-950/20 text-cyan-200'
                                  : 'border-slate-800/60 bg-slate-900/30 text-slate-400 hover:border-slate-700/60'
                              }`}
                            >
                              <div className="flex flex-col text-left truncate flex-1 min-w-0 pr-2">
                                <span className={`text-xs font-semibold truncate ${isActive ? 'text-cyan-300' : 'text-slate-300'}`}>
                                  {sim.scenario_type}
                                </span>
                                <span className="text-[10px] text-slate-500 mt-0.5 truncate">
                                  {sim.value || 'Default value'}
                                </span>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteSimulation(sim.id);
                                }}
                                className="opacity-0 group-hover:opacity-100 hover:text-rose-400 text-slate-500 p-1 text-xs transition-opacity"
                                title="Delete simulation"
                              >
                                ✕
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Output Column */}
                <div className="rounded-2xl border border-slate-800/80 bg-slate-950/20 p-6 flex flex-col justify-center min-h-[400px]">
                  {selectedSimId && simulations.find(s => s.id === selectedSimId) ? (
                    (() => {
                      const sim = simulations.find(s => s.id === selectedSimId);
                      const result = sim.result;
                      const origScore = report?.investment_score ?? report?.investment_committee?.investment_score ?? 0;
                      const simScore = result.investment_score;
                      const scoreDiff = simScore - origScore;

                      const origRec = report?.investment_committee?.investment_recommendation || 'Pending';
                      const simRec = result.investment_recommendation;

                      const origRisk = report?.risk_assessment?.overall_risk || 'Pending';
                      const simRisk = result.overall_risk;

                      const origConf = report?.confidence_score ?? report?.investment_committee?.confidence_score ?? 0;
                      const simConf = result.confidence_score;

                      return (
                        <div className="space-y-6 text-left animate-fade-in">
                          {/* Top Comparison Panel */}
                          <div className="grid gap-4 md:grid-cols-2">
                            {/* Score comparison card */}
                            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-center items-center text-center relative overflow-hidden">
                              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-3">Investment Score</span>
                              
                              <div className="flex flex-col items-center gap-1.5 my-2">
                                <div className="text-slate-500 text-xs">Original Investment Score</div>
                                <div className="text-3xl font-bold text-slate-400">{origScore}</div>
                                
                                <div className="text-cyan-400 text-2xl font-extrabold my-1 select-none animate-bounce">↓</div>
                                
                                <div className="text-slate-300 text-xs">Scenario Investment Score</div>
                                <div className="text-5xl font-extrabold text-cyan-300">{simScore}</div>
                              </div>
                              
                              <div className="mt-4 pt-3 border-t border-slate-800/80 w-full">
                                <span className="text-[10px] text-slate-500 block uppercase tracking-wider">Difference</span>
                                <span className={`text-xl font-bold block mt-1 ${
                                  scoreDiff > 0
                                    ? 'text-emerald-400'
                                    : scoreDiff < 0
                                    ? 'text-rose-400'
                                    : 'text-slate-400'
                                }`}>
                                  {scoreDiff > 0 ? `+${scoreDiff} points` : scoreDiff < 0 ? `${scoreDiff} points` : 'No Change'}
                                </span>
                              </div>
                            </div>

                            {/* Recommendation Changes card */}
                            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between">
                              <div>
                                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-4">Recommendation Changes</span>
                                <div className="flex items-center gap-2 mb-3 select-none flex-wrap">
                                  <span className="text-xs font-semibold text-slate-400 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">{origRec}</span>
                                  <span className="text-slate-500">➔</span>
                                  <span className={`text-xs font-bold bg-slate-950 px-2.5 py-1 rounded-lg border ${
                                    simRec === 'Proceed'
                                      ? 'text-emerald-400 border-emerald-500/20 bg-emerald-950/10'
                                      : simRec === 'Proceed with caution'
                                      ? 'text-amber-400 border-amber-500/20 bg-amber-950/10'
                                      : 'text-rose-400 border-rose-500/20 bg-rose-950/10'
                                  }`}>
                                    {simRec}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-300 leading-relaxed font-light mt-3 bg-slate-950/40 p-2.5 rounded-xl border border-slate-900/80">
                                  {result.recommendation_changes || "Stance remains unchanged."}
                                </p>
                              </div>

                              <div className="mt-6 pt-4 border-t border-slate-800/80 grid grid-cols-2 divide-x divide-slate-800">
                                <div className="pr-2">
                                  <span className="text-[9px] text-slate-500 block uppercase tracking-wider">New Risk Level</span>
                                  <span className={`text-base font-bold block mt-0.5 ${
                                    simRisk === 'Low'
                                      ? 'text-emerald-400'
                                      : simRisk === 'Moderate'
                                      ? 'text-cyan-400'
                                      : simRisk === 'High'
                                      ? 'text-amber-400'
                                      : 'text-rose-400'
                                  }`}>{simRisk}</span>
                                </div>
                                <div className="pl-4">
                                  <span className="text-[9px] text-slate-500 block uppercase tracking-wider">Confidence Score</span>
                                  <span className="text-base font-bold text-slate-300 block mt-0.5">{simConf}%</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Executive Summary Block */}
                          <div className="p-4 rounded-xl border border-slate-800/80 bg-slate-900/20">
                            <span className="text-xs uppercase tracking-wider text-cyan-400 block font-semibold mb-1">Simulated Impact Summary</span>
                            <p className="text-sm text-slate-300 leading-relaxed font-light">
                              {result.executive_summary}
                            </p>
                          </div>

                          {/* Why did the score change */}
                          <div className="rounded-xl border border-cyan-500/10 bg-cyan-950/5 p-4.5">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                              <span>Why did the score change?</span>
                            </h4>
                            <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                              {result.why_score_changed}
                            </p>
                          </div>

                          {/* Benefits and Risks Grid */}
                          <div className="grid gap-4 md:grid-cols-2">
                            {/* Key Benefits */}
                            <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
                              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400 block mb-2 flex items-center gap-1">
                                <span>Key Benefits</span>
                              </span>
                              <ul className="space-y-1.5 text-xs text-slate-300">
                                {result.key_benefits && result.key_benefits.map((benefit, i) => (
                                  <li key={i} className="flex items-start gap-1.5">
                                    <span className="text-emerald-500 font-bold shrink-0">✓</span>
                                    <span>{benefit}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            {/* New Risks */}
                            <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
                              <span className="text-xs font-semibold uppercase tracking-wider text-rose-400 block mb-2 flex items-center gap-1">
                                <span>New Risks</span>
                              </span>
                              <ul className="space-y-1.5 text-xs text-slate-300">
                                {result.new_risks && result.new_risks.map((risk, i) => (
                                  <li key={i} className="flex items-start gap-1.5">
                                    <span className="text-rose-500 font-bold shrink-0">!</span>
                                    <span>{risk}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="text-center py-12 max-w-sm mx-auto space-y-4">
                      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-slate-500 border border-slate-800/85">
                        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-slate-300">Awaiting Simulation Scenario</h4>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          Configure a business model shift, funding change, or GTM scaling assumptions and run the model to view full comparative venture diligence analysis.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeTab === 'audit_trail' ? (
            <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-6 animate-fade-in">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                  <h2 className="text-xl font-semibold text-white">System Audit Trail</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Immutable ledger of agent executions, workflow tasks, and client-side interactions for the active session.
                  </p>
                </div>
                <button
                  onClick={async () => {
                    try {
                      const response = await getAuditTrail();
                      if (response?.data?.audit_trail) {
                        setAuditTrail(response.data.audit_trail);
                      }
                    } catch (e) {
                      console.error(e);
                    }
                  }}
                  className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-900 hover:border-slate-700 transition"
                >
                  Refresh Log
                </button>
              </div>

              {auditTrail.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-slate-800/80 rounded-2xl bg-slate-950/30 p-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-slate-500 border border-slate-800 mb-4">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-300">No Logs Found</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
                    No execution logs have been generated for this session yet. Upload a startup pitch deck to start tracking autonomous agent execution.
                  </p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/50">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 bg-slate-950 text-xs font-semibold uppercase tracking-wider text-slate-400">
                          <th className="py-4 px-6">Timestamp</th>
                          <th className="py-4 px-6">Agent / Process Name</th>
                          <th className="py-4 px-6">Execution Time</th>
                          <th className="py-4 px-6 text-center">Status</th>
                          <th className="py-4 px-6 text-center">Outcome</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 text-sm">
                        {auditTrail.map((log, idx) => {
                          const isSuccess = log.success;
                          const dateStr = log.timestamp
                            ? new Date(log.timestamp).toLocaleString()
                            : '—';
                          
                          let icon = (
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          );
                          if (log.agent_name.includes('Upload')) {
                            icon = (
                              <svg className="h-4 w-4 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                              </svg>
                            );
                          } else if (log.agent_name.includes('Agent') || log.agent_name.includes('Committee')) {
                            icon = (
                              <svg className="h-4 w-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                              </svg>
                            );
                          } else if (log.agent_name.includes('PDF')) {
                            icon = (
                              <svg className="h-4 w-4 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                              </svg>
                            );
                          } else if (log.agent_name.includes('Simulator')) {
                            icon = (
                              <svg className="h-4 w-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                              </svg>
                            );
                          } else if (log.agent_name.includes('Chat')) {
                            icon = (
                              <svg className="h-4 w-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                              </svg>
                            );
                          }

                          return (
                            <tr key={idx} className="hover:bg-slate-905 transition-colors border-b border-slate-900 last:border-0">
                              <td className="py-4 px-6 text-xs text-slate-500 font-mono">{dateStr}</td>
                              <td className="py-4 px-6 font-medium text-slate-200">
                                <div className="flex items-center gap-3">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 border border-slate-800">
                                    {icon}
                                  </span>
                                  <span>{log.agent_name}</span>
                                </div>
                              </td>
                              <td className="py-4 px-6 text-xs text-slate-400 font-mono">
                                <div className="flex items-center gap-1.5">
                                  <svg className="h-3.5 w-3.5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  </svg>
                                  <span>{log.execution_time}</span>
                                </div>
                              </td>
                              <td className="py-4 px-6 text-center">
                                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                                  log.status === 'Completed'
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : log.status === 'Failed'
                                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                    : 'bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse'
                                }`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${
                                    log.status === 'Completed'
                                      ? 'bg-emerald-400'
                                      : log.status === 'Failed'
                                      ? 'bg-rose-400'
                                      : 'bg-amber-400'
                                  }`} />
                                  {log.status}
                                </span>
                              </td>
                              <td className="py-4 px-6 text-center">
                                <span className={`inline-flex items-center rounded-xl px-2.5 py-1 text-xs font-bold leading-none ${
                                  isSuccess
                                    ? 'bg-emerald-950/20 text-emerald-400 border border-emerald-500/15'
                                    : 'bg-rose-950/20 text-rose-400 border border-rose-500/15'
                                }`}>
                                  {isSuccess ? 'Success' : 'Failure'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-6 animate-fade-in">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                  <h2 className="text-xl font-semibold text-white">System Observability</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Real-time monitoring of LLM metrics, token retrieval, embeddings database, and agent performance.
                  </p>
                </div>
                <button
                  onClick={fetchObservabilityStats}
                  disabled={loadingObservability}
                  className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-900 hover:border-slate-700 transition disabled:opacity-50"
                >
                  {loadingObservability ? 'Refreshing...' : 'Refresh Metrics'}
                </button>
              </div>

              {!observabilityStats ? (
                <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-slate-800/80 rounded-2xl bg-slate-950/30 p-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-slate-500 border border-slate-800 mb-4 animate-pulse">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z" />
                    </svg>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-300">Awaiting Diligence Session</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
                    No observability metrics are active. Upload a pitch deck to trigger agent execution and generate telemetry data.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* LLM & Performance Grid */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {/* LLM Provider */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">LLM Provider</span>
                      <span className="text-xl font-bold text-indigo-400 mt-2 block">{observabilityStats.llm_provider}</span>
                      <span className="text-[10px] text-slate-600 block mt-1">API Integration</span>
                    </div>

                    {/* Active Model */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Active Model</span>
                      <span className="text-sm font-bold text-slate-300 mt-3.5 block truncate" title={observabilityStats.active_model}>
                        {observabilityStats.active_model}
                      </span>
                      <span className="text-[10px] text-slate-600 block mt-1.5">Context Window: 8k</span>
                    </div>

                    {/* Success Rate */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Success Rate</span>
                      <span className="text-xl font-bold text-emerald-400 mt-2 block">{observabilityStats.success_rate}</span>
                      <span className="text-[10px] text-slate-600 block mt-1">{observabilityStats.total_requests - observabilityStats.failed_requests} / {observabilityStats.total_requests} requests</span>
                    </div>

                    {/* Failed Requests */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Failed Requests</span>
                      <span className={`text-xl font-bold mt-2 block ${observabilityStats.failed_requests > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                        {observabilityStats.failed_requests}
                      </span>
                      <span className="text-[10px] text-slate-600 block mt-1">Errors logged</span>
                    </div>
                  </div>

                  {/* Vector DB / Retrieval Info */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Retrieved Chunks */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Retrieved Chunks</span>
                      <span className="text-xl font-bold text-cyan-400 mt-2 block">{observabilityStats.retrieved_chunks}</span>
                      <span className="text-[10px] text-slate-600 block mt-1">Search queries executed</span>
                    </div>

                    {/* Embeddings / DB Chunks */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Number of Embeddings</span>
                      <span className="text-xl font-bold text-violet-400 mt-2 block">{observabilityStats.embeddings_count}</span>
                      <span className="text-[10px] text-slate-600 block mt-1">Total vector DB chunks</span>
                    </div>

                    {/* Documents */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Number of Documents</span>
                      <span className="text-xl font-bold text-sky-400 mt-2 block">{observabilityStats.documents_count}</span>
                      <span className="text-[10px] text-slate-600 block mt-1">Source PDFs loaded</span>
                    </div>

                    {/* Last Analysis Time */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Last Analysis Time</span>
                      <span className="text-[11px] font-bold text-amber-300 mt-4 block truncate" title={observabilityStats.last_analysis_time}>
                        {observabilityStats.last_analysis_time !== 'N/A'
                          ? new Date(observabilityStats.last_analysis_time).toLocaleString()
                          : 'N/A'}
                      </span>
                      <span className="text-[10px] text-slate-600 block mt-1">Pipeline trigger</span>
                    </div>
                  </div>

                  {/* Vector Store Information Section */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-6 space-y-4">
                    <h3 className="text-base font-semibold text-slate-200">Vector Store Information</h3>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Vector Database</span>
                        <span className="text-sm font-semibold text-slate-300 block">{observabilityStats.vector_db || 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Embedding Model</span>
                        <span className="text-sm font-semibold text-slate-300 block">{observabilityStats.embedding_model || 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Current Proposal</span>
                        <span className="text-sm font-semibold text-slate-300 block truncate" title={observabilityStats.current_proposal}>{observabilityStats.current_proposal || 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Documents Indexed</span>
                        <span className="text-sm font-semibold text-slate-300 block">{observabilityStats.documents_indexed !== undefined ? observabilityStats.documents_indexed : 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Total Chunks</span>
                        <span className="text-sm font-semibold text-slate-300 block">{observabilityStats.total_chunks !== undefined ? observabilityStats.total_chunks : 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Chunk Size</span>
                        <span className="text-sm font-semibold text-slate-300 block">{observabilityStats.chunk_size || 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Chunk Overlap</span>
                        <span className="text-sm font-semibold text-slate-300 block">{observabilityStats.chunk_overlap || 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Retrieved Chunks</span>
                        <span className="text-sm font-semibold text-slate-300 block">{observabilityStats.retrieved_chunks !== undefined ? observabilityStats.retrieved_chunks : 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Similarity Threshold</span>
                        <span className="text-sm font-semibold text-slate-300 block truncate" title={observabilityStats.similarity_threshold}>{observabilityStats.similarity_threshold || 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Embedding Time</span>
                        <span className="text-sm font-semibold text-slate-300 block">{observabilityStats.embedding_time || 'N/A'}</span>
                      </div>
                      <div className="rounded-xl border border-slate-900 bg-slate-950/20 p-3.5 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">Retrieval Time</span>
                        <span className="text-sm font-semibold text-slate-300 block">{observabilityStats.retrieval_time || 'N/A'}</span>
                      </div>
                    </div>
                  </div>

                  {/* AI System Quality Section */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-6 space-y-6">
                    <div>
                      <h3 className="text-base font-semibold text-slate-200">AI System Quality</h3>
                      <p className="text-xs text-slate-400 mt-1">
                        Evaluates the intelligence, alignment, and performance of the AI system itself, distinct from the startup proposal score.
                      </p>
                    </div>

                    <div className="grid gap-6 md:grid-cols-3">
                      {/* Overall AI Quality Hero Card */}
                      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 flex flex-col justify-center items-center text-center">
                        <span className="text-xs tracking-wider text-slate-400 uppercase font-semibold">Overall AI Quality</span>
                        <div className="relative mt-4 flex items-center justify-center">
                          <div className="text-4xl font-extrabold text-indigo-400">
                            {observabilityStats.ai_quality?.overall_ai_quality || 0}%
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-500 mt-2">Weighted average quality index</span>
                      </div>

                      {/* Detailed Progress Bars Card */}
                      <div className="md:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/20 p-6 space-y-4">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">System Performance Metrics</h4>
                        <div className="space-y-3">
                          {/* Proposal Parsing Accuracy */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold text-slate-300">
                              <span>Proposal Parsing Accuracy</span>
                              <span>{observabilityStats.ai_quality?.parsing_accuracy || 0}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-500"
                                style={{ width: `${observabilityStats.ai_quality?.parsing_accuracy || 0}%` }}
                              />
                            </div>
                          </div>

                          {/* Context Utilization */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold text-slate-300">
                              <span>Context Utilization</span>
                              <span>{observabilityStats.ai_quality?.context_utilization || 0}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-500"
                                style={{ width: `${observabilityStats.ai_quality?.context_utilization || 0}%` }}
                              />
                            </div>
                          </div>

                          {/* Response Completeness */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold text-slate-300">
                              <span>Response Completeness</span>
                              <span>{observabilityStats.ai_quality?.response_completeness || 0}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-500"
                                style={{ width: `${observabilityStats.ai_quality?.response_completeness || 0}%` }}
                              />
                            </div>
                          </div>

                          {/* Response Consistency */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold text-slate-300">
                              <span>Response Consistency</span>
                              <span>{observabilityStats.ai_quality?.response_consistency || 0}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-500"
                                style={{ width: `${observabilityStats.ai_quality?.response_consistency || 0}%` }}
                              />
                            </div>
                          </div>

                          {/* Groundedness */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold text-slate-300">
                              <span>Groundedness</span>
                              <span>{observabilityStats.ai_quality?.groundedness || 0}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-500"
                                style={{ width: `${observabilityStats.ai_quality?.groundedness || 0}%` }}
                              />
                            </div>
                          </div>

                          {/* Hallucination Risk */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold text-slate-300">
                              <span>Hallucination Risk</span>
                              <span className={(observabilityStats.ai_quality?.hallucination_risk || 0) > 15 ? "text-rose-400" : "text-emerald-400"}>
                                {observabilityStats.ai_quality?.hallucination_risk || 0}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-500 ${
                                  (observabilityStats.ai_quality?.hallucination_risk || 0) > 15
                                    ? "bg-rose-500"
                                    : "bg-emerald-500"
                                }`}
                                style={{ width: `${observabilityStats.ai_quality?.hallucination_risk || 0}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Response & Agent Times Area */}
                  <div className="grid gap-6 md:grid-cols-2">
                    {/* Response Time Breakdown Card */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-6 flex flex-col justify-between">
                      <div>
                        <h3 className="text-base font-semibold text-slate-200 mb-4">Response Time Telemetry</h3>
                        <div className="space-y-4">
                          <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                            <span className="text-xs text-slate-400">Last Request Response Time</span>
                            <span className="text-sm font-mono text-cyan-400 font-bold">{observabilityStats.last_response_time}</span>
                          </div>
                          <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                            <span className="text-xs text-slate-400">Average Response Time (All Operations)</span>
                            <span className="text-sm font-mono text-cyan-400 font-bold">{observabilityStats.average_response_time}</span>
                          </div>
                          <div className="flex justify-between items-center pb-1">
                            <span className="text-xs text-slate-400">Total Agent Pipeline Execution Time</span>
                            <span className="text-sm font-mono text-violet-400 font-bold">{observabilityStats.total_agent_execution_time}</span>
                          </div>
                        </div>
                      </div>
                      <div className="mt-6 pt-4 border-t border-slate-900 text-xs text-slate-500 leading-relaxed font-light">
                        Response times represent roundtrip duration including model processing and network latencies.
                      </div>
                    </div>

                    {/* Agent Execution Time Chart */}
                    {Object.keys(observabilityStats.agent_execution_times || {}).length > 0 ? (
                      <ChartCard
                        title="Agent Pipeline Execution Times (seconds)"
                        type="bar"
                        data={{
                          labels: Object.keys(observabilityStats.agent_execution_times).map(name => name.replace(' Agent', '')),
                          datasets: [
                            {
                              label: 'Execution Time (s)',
                              data: Object.values(observabilityStats.agent_execution_times).map(val => parseFloat(val.replace('s', ''))),
                              backgroundColor: 'rgba(99, 102, 241, 0.25)',
                              borderColor: 'rgba(99, 102, 241, 0.85)',
                              borderWidth: 1.5,
                              borderRadius: 6,
                            }
                          ]
                        }}
                        options={{
                          responsive: true,
                          indexAxis: 'y',
                          scales: {
                            x: {
                              grid: { color: 'rgba(255, 255, 255, 0.05)' },
                              ticks: { color: '#64748B', font: { size: 10 } }
                            },
                            y: {
                              grid: { display: false },
                              ticks: { color: '#E2E8F0', font: { size: 10 } }
                            }
                          },
                          plugins: {
                            legend: { display: false }
                          }
                        }}
                      />
                    ) : (
                      <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-6 flex flex-col justify-center items-center text-center">
                        <span className="text-xs text-slate-500">No agent execution time metrics available. Run a proposal analysis first.</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
        )}
      </div>
    </div>
  );
}
