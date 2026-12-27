import { useRef, useState } from 'react';
import { Bot, Send, User } from 'lucide-react';
import api from '../services/api.js';
import { useMatch } from '../context/MatchContext.jsx';

const SUGGESTIONS = [
  'Who is the top scorer?',
  'What is the current run rate?',
  'How many wickets have fallen?',
  'Summarize the last over.',
  'Who scored the most sixes?',
];

export default function AskAIPage() {
  const { matchId, match } = useMatch();
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask me anything about this live match. I answer using recorded match statistics and never guess unavailable facts.',
      source: null,
    },
  ]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  async function askQuestion(q) {
    const clean = q.trim();
    if (!clean || loading) return;

    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: clean }]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await api.post(`/matches/${matchId}/ask`, { question: clean });
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.data.answer,
          source: res.data.source || null,
          isError: false,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: err.friendlyMessage || 'Could not retrieve an answer right now. Please try again.',
          source: null,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-4xl flex-col px-4 pb-2 pt-5 sm:px-6 lg:h-[calc(100vh-4.5rem)] lg:pb-6">
      <div className="mb-3">
        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
          AI Assistant
        </h1>
        <p className="text-xs text-gray-400">
          {match?.title || 'Live Match'} · Grounded answers from live match data
        </p>
      </div>

      {/* Suggested questions */}
      <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Suggested questions">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => askQuestion(s)}
            className="rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-gray-300 transition-colors hover:border-cricket/50 hover:text-white disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Conversation container */}
      <div className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5"
          role="log"
          aria-live="polite"
          aria-label="AI conversation"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                  m.role === 'user'
                    ? 'border-sky-500/30 bg-sky-500/15 text-sky-300'
                    : m.isError
                      ? 'border-red-500/30 bg-red-500/15 text-red-300'
                      : 'border-cricket/30 bg-cricket-soft text-cricket-hover'
                }`}
                aria-hidden="true"
              >
                {m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </span>
              <div
                className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'border border-sky-500/30 bg-sky-500/10 text-sky-50'
                    : m.isError
                      ? 'border border-red-500/30 bg-red-500/10 text-red-200'
                      : 'border border-line bg-surface-elevated text-gray-100'
                }`}
              >
                <p>{m.text}</p>
                {m.source && (
                  <p className="mt-1.5 text-[11px] font-medium text-gray-400">
                    Source: {m.source === 'GEMINI' ? 'Gemini AI' : 'Match Database'}
                  </p>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2.5" role="status" aria-label="Assistant is typing">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cricket/30 bg-cricket-soft text-cricket-hover">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="flex items-center gap-1.5 rounded-xl border border-line bg-surface-elevated px-4 py-3">
                <span className="h-1.5 w-1.5 rounded-full bg-gray-400 animate-bounce" />
                <span className="h-1.5 w-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:120ms]" />
                <span className="h-1.5 w-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:240ms]" />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="flex items-center gap-2 border-t border-line bg-surface-muted p-3"
        >
          <label htmlFor="ask-ai-input" className="sr-only">
            Ask a question about the match
          </label>
          <input
            id="ask-ai-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about top scorer, wickets, run rate..."
            maxLength={400}
            className="input-field flex-1"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="btn-primary shrink-0 px-4"
            aria-label="Send question"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
