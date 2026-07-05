import { Link } from 'react-router-dom';

const metrics = [
  { label: 'AI Agents', value: '8+' },
  { label: 'Research Coverage', value: '24/7' },
  { label: 'Decision Confidence', value: '94%' }
];

const highlights = [
  'Proposal summarization and structured extraction',
  'Market and competitor research synthesis',
  'Investment committee scoring and action planning',
  'Interactive analyst chat over report context'
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-8">
        <div className="text-xl font-semibold tracking-wide">VentureBoard AI</div>
        <nav className="flex gap-4 text-sm text-slate-400">
          <Link to="/dashboard" className="transition hover:text-white">Dashboard</Link>
          <Link to="/upload" className="transition hover:text-white">Upload</Link>
          <Link to="/report" className="transition hover:text-white">Report</Link>
        </nav>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-16 px-6 py-10 lg:px-8 lg:py-16">
        <section className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div className="space-y-6">
            <span className="inline-flex rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-sm text-cyan-300">
              Multi-Agent Startup Due Diligence Platform
            </span>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Evaluate startups with enterprise-grade AI diligence.
            </h1>
            <p className="max-w-2xl text-lg text-slate-400">
              VentureBoard AI combines proposal parsing, market research, financial analysis, technology review, and investment committee synthesis into one polished operating surface.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link to="/upload" className="rounded-xl bg-cyan-500 px-5 py-3 font-medium text-slate-950 transition hover:bg-cyan-400">
                Start Due Diligence
              </Link>
              <Link to="/dashboard" className="rounded-xl border border-slate-700 px-5 py-3 font-medium text-slate-200 transition hover:border-cyan-500">
                Explore Workflow
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl shadow-cyan-950/20">
            <div className="space-y-4">
              {metrics.map((item) => (
                <div key={item.label} className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                  <div className="text-3xl font-semibold text-white">{item.value}</div>
                  <div className="text-sm text-slate-400">{item.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {highlights.map((item) => (
            <div key={item} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 text-sm leading-7 text-slate-400">
              {item}
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
