import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, ShieldAlert } from 'lucide-react';
import api from '../services/api.js';
import { useMatch } from '../context/MatchContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState } from '../components/FeedbackStates.jsx';

export default function FanChatPage() {
  const { matchId, match, chatMessages, setChatMessages, appendChatMessage } = useMatch();
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [errorType, setErrorType] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .get(`/matches/${matchId}/chat`)
      .then((res) => {
        if (active) setChatMessages(res.data.messages || []);
      })
      .catch((err) => {
        if (active) setError(err.friendlyMessage || 'Could not load chat history.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchId, setChatMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setError('');
    setErrorType('');
    setSending(true);
    try {
      const res = await api.post(`/matches/${matchId}/chat`, { text: trimmed });
      if (res.data?.message) {
        appendChatMessage(res.data.message);
      }
      setText('');
    } catch (err) {
      const status = err.response?.status;
      if (status === 422) {
        setErrorType('moderation');
        setError('Message blocked by moderation. Please keep chat respectful.');
      } else if (status === 429) {
        setErrorType('ratelimit');
        setError('Too many messages. Limit is 5 messages every 10 seconds.');
      } else {
        setErrorType('error');
        setError(err.friendlyMessage || 'Could not send message.');
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-4xl flex-col px-4 pb-2 pt-5 sm:px-6 lg:h-[calc(100vh-4.5rem)] lg:pb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Fan Zone</h1>
          <p className="text-xs text-gray-400">
            {match?.title || 'Live Match'} · Moderated chat · 5 msgs / 10s limit
          </p>
        </div>
      </div>

      <div className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5"
          role="log"
          aria-live="polite"
          aria-label="Fan chat messages"
        >
          {loading ? (
            <div className="flex h-full items-center justify-center text-gray-400">
              <Loader2 className="h-6 w-6 animate-spin text-cricket" aria-label="Loading chat" />
            </div>
          ) : chatMessages.length === 0 ? (
            <EmptyState
              title="No messages yet"
              description="Start the conversation and cheer for your team."
            />
          ) : (
            chatMessages.map((msg) => {
              const isMine = msg.userId === user?.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div className="mb-1 flex items-center gap-2 px-1 text-[11px] text-gray-400">
                    <span className="font-semibold text-gray-300">
                      {isMine ? 'You' : msg.userName}
                    </span>
                    <time dateTime={msg.createdAt}>
                      {msg.createdAt
                        ? new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''}
                    </time>
                  </div>
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2 text-sm leading-relaxed sm:max-w-[70%] ${
                      isMine
                        ? 'bg-cricket font-medium text-canvas'
                        : 'border border-line bg-surface-elevated text-gray-100'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        <div className="border-t border-line bg-surface-muted p-3">
          {error && (
            <div
              role="alert"
              className={`mb-2.5 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                errorType === 'moderation' || errorType === 'error'
                  ? 'border-red-500/40 bg-red-500/15 text-red-200'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
              }`}
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSend} className="flex items-center gap-2">
            <label htmlFor="fan-chat-input" className="sr-only">
              Chat message
            </label>
            <input
              id="fan-chat-input"
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="Write a message..."
              className="input-field flex-1"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="btn-primary shrink-0 px-4"
              aria-label="Send message"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
