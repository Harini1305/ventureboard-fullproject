import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { postChat, getReport } from '../lib/api';

const DEFAULT_WELCOME = 'I can answer questions using the proposal, research summary, and executive report context.';

export default function ChatPage() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: DEFAULT_WELCOME }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysisRunning, setAnalysisRunning] = useState(false);
  const sessionIdRef = useRef(localStorage.getItem('ventureboard_session_id') || '');

  useEffect(() => {
    let interval;

    const checkStatus = async () => {
      try {
        const response = await getReport();
        if (response?.data && response.data.proposal_summary && Object.keys(response.data).length > 5) {
          localStorage.removeItem('ventureboard_analysis_running');
          localStorage.setItem('ventureboard_report', JSON.stringify(response.data));
          setAnalysisRunning(false);
          
          const welcome = localStorage.getItem('ventureboard_chat_welcome') || DEFAULT_WELCOME;
          const freshHistory = [{ role: 'assistant', content: welcome }];
          setMessages(freshHistory);
          localStorage.setItem('ventureboard_chat_history', JSON.stringify(freshHistory));
          localStorage.removeItem('ventureboard_chat_welcome');
          sessionIdRef.current = localStorage.getItem('ventureboard_session_id') || '';
          
          if (interval) clearInterval(interval);
        }
      } catch (error) {
        console.error(error);
      }
    };

    const isRunning = localStorage.getItem('ventureboard_analysis_running') === 'true';
    if (isRunning) {
      setAnalysisRunning(true);
      setMessages([]);
      interval = setInterval(checkStatus, 3000);
      checkStatus();
      return () => {
        if (interval) clearInterval(interval);
      };
    }

    const welcome = localStorage.getItem('ventureboard_chat_welcome');
    if (welcome) {
      const freshHistory = [{ role: 'assistant', content: welcome }];
      setMessages(freshHistory);
      localStorage.setItem('ventureboard_chat_history', JSON.stringify(freshHistory));
      localStorage.removeItem('ventureboard_chat_welcome');
      sessionIdRef.current = localStorage.getItem('ventureboard_session_id') || '';
    } else {
      const stored = localStorage.getItem('ventureboard_chat_history');
      if (stored) {
        setMessages(JSON.parse(stored));
      }
    }
  }, []);

  if (analysisRunning) {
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

  const persist = (nextMessages) => {
    setMessages(nextMessages);
    localStorage.setItem('ventureboard_chat_history', JSON.stringify(nextMessages));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!input.trim()) return;

    const userMessage = { role: 'user', content: input };
    const nextMessages = [...messages, userMessage];
    persist(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const report = (() => {
        try { return JSON.parse(localStorage.getItem('ventureboard_report') || 'null'); }
        catch { return null; }
      })();

      const response = await postChat({
        message: input,
        history: messages,
        report: report || undefined,
        session_id: sessionIdRef.current || undefined,
      });

      const reply = response?.data?.reply || 'No response received.';

      // If the server returned an updated session_id, keep it in sync.
      if (response?.data?.session_id) {
        sessionIdRef.current = response.data.session_id;
        localStorage.setItem('ventureboard_session_id', response.data.session_id);
      }

      // If the server returned an updated audit_trail, keep it in sync.
      if (response?.data?.audit_trail && report) {
        const updatedReport = { ...report, audit_trail: response.data.audit_trail };
        localStorage.setItem('ventureboard_report', JSON.stringify(updatedReport));
      }

      persist([...nextMessages, { role: 'assistant', content: reply }]);
    } catch (error) {
      persist([...nextMessages, { role: 'assistant', content: 'The chat service is temporarily unavailable.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-100 lg:p-8">
      <div className="mx-auto flex max-w-5xl flex-col rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-cyan-950/20">
        <div className="mb-6">
          <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">Follow-up chat</p>
          <h1 className="text-3xl font-semibold">Ask questions about the diligence findings</h1>
        </div>

        <div className="mb-4 flex-1 space-y-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          {messages.map((message, index) => (
            <div key={`${message.role}-${index}`} className={`rounded-2xl px-4 py-3 ${message.role === 'user' ? 'ml-12 bg-cyan-500/15 text-cyan-100' : 'mr-12 bg-slate-800/80 text-slate-200'}`}>
              {message.content}
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <input value={input} onChange={(e) => setInput(e.target.value)} className="flex-1 rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-slate-100 outline-none" placeholder="Ask about the startup, the market, or the risk profile..." />
          <button type="submit" disabled={loading} className="rounded-2xl bg-cyan-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:bg-slate-700">
            {loading ? 'Thinking…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
