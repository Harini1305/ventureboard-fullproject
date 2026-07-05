import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadPitchDeck } from '../lib/api';

export default function UploadPage() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!file) {
      setError('Please choose a PDF pitch deck.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError('The file is too large. Please choose a PDF under 20MB.');
      return;
    }

    // Immediately clear all previous proposal data from local storage to start a clean session
    localStorage.removeItem('ventureboard_report');
    localStorage.removeItem('ventureboard_last_uploaded');
    localStorage.removeItem('ventureboard_chat_history');
    localStorage.removeItem('ventureboard_session_id');
    localStorage.removeItem('ventureboard_chat_welcome');
    localStorage.setItem('ventureboard_analysis_running', 'true');

    navigate('/analysis', { state: { file } });
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100 lg:p-8">
      <div className="mx-auto max-w-5xl rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl shadow-cyan-950/20">
        <div className="mb-8">
          <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">Upload deck</p>
          <h1 className="text-3xl font-semibold">Analyze a startup pitch deck</h1>
          <p className="mt-3 max-w-2xl text-slate-400">Drop in a PDF deck and VentureBoard AI will extract the narrative, build embeddings, and run agent-based diligence.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-slate-700 bg-slate-950/70 p-10 text-center">
            <input type="file" accept="application/pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <div className="text-4xl font-semibold text-cyan-300">{file ? file.name : 'Choose PDF'}</div>
            <div className="mt-2 text-sm text-slate-400">Accepted format: PDF up to 20MB</div>
          </label>

          {loading ? (
            <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/10 p-4 text-sm text-cyan-300">
              Processing the deck with the diligence pipeline…
            </div>
          ) : null}

          {error ? <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div> : null}

          <button type="submit" disabled={loading} className="w-full rounded-2xl bg-cyan-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-700">
            {loading ? 'Analyzing…' : 'Run Analysis'}
          </button>
        </form>
      </div>
    </div>
  );
}
