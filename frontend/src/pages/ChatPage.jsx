import { useEffect, useRef, useState } from 'react';
import { postChat } from '../lib/api';

const DEFAULT_WELCOME = 'I can answer questions using the proposal, research summary, and executive report context.';

export default function ChatPage() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: DEFAULT_WELCOME }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  // Track the active session so we can detect when a new upload has happened.
  const sessionIdRef = useRef(localStorage.getItem('ventureboard_session_id') || '');

  useEffect(() => {
    // Check whether a new proposal was just uploaded.
    const welcome = localStorage.getItem('ventureboard_chat_welcome');
    if (welcome) {
      // New upload detected — start a completely fresh session with the welcome message.
      const freshHistory = [{ role: 'assistant', content: welcome }];
      setMessages(freshHistory);
      localStorage.setItem('ventureboard_chat_history', JSON.stringify(freshHistory));
      // Consume the welcome flag so it only fires once per upload.
      localStorage.removeItem('ventureboard_chat_welcome');
      // Update sessionIdRef to the latest session.
      sessionIdRef.current = localStorage.getItem('ventureboard_session_id') || '';
    } else {
      // Restore the existing session history (same proposal, page reload).
      const stored = localStorage.getItem('ventureboard_chat_history');
      if (stored) {
        setMessages(JSON.parse(stored));
      }
    }
  }, []);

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
