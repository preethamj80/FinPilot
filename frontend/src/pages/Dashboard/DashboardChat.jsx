import React, { useEffect, useRef, useState } from 'react';
import { Bot, LoaderCircle, Send, Sparkles } from 'lucide-react';
import { api } from '../../api/client';
import { DEMO_MODE } from '../../demo/demoMode';

const SUGGESTIONS = [
  'How much can I spend today?',
  'Where did I spend most?',
  'Summarize this month',
  'How can I save more?',
];

const INITIAL_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content: "I'm here to help. What do you need today?",
};

export default function DashboardChat() {
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const messageListRef = useRef(null);

  useEffect(() => {
    const list = messageListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, sending]);

  async function sendMessage(value = draft) {
    const message = value.trim();
    if (!message || sending) return;

    const history = messages
      .filter((item) => item.id !== 'welcome' && !item.localError)
      .map(({ role, content }) => ({ role, content }))
      .slice(-20);
    const userMessage = { id: `user-${Date.now()}`, role: 'user', content: message };

    setMessages((current) => [...current, userMessage]);
    setDraft('');
    setError('');
    setSending(true);

    try {
      const result = await api.post('/api/chat', { message, history });
      const reply = typeof result?.reply === 'string' && result.reply.trim()
        ? result.reply.trim()
        : 'I could not prepare a reply just now. Please try again.';
      setMessages((current) => [...current, { id: `assistant-${Date.now()}`, role: 'assistant', content: reply }]);
    } catch (requestError) {
      setError(requestError?.message || 'The assistant could not reply just now. Please try again.');
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage();
  }

  return (
    <section className="dashboard-panel dashboard-chat-card" aria-label="FinPilot assistant">
      <div className="dashboard-panel-heading">
        <div className="dashboard-chat-title">
          <span className="dashboard-chat-avatar"><Bot aria-hidden="true" /></span>
          <span>
            <p className="dashboard-eyebrow">FinPilot assistant</p>
            <h2>What do you need today?</h2>
          </span>
        </div>
        <span className={`dashboard-chat-status${sending ? ' is-busy' : ''}`} title={sending ? 'Preparing a reply' : 'Assistant ready'}>
          {sending ? <LoaderCircle aria-hidden="true" /> : <span className="dashboard-online-dot" aria-hidden="true" />}
          <span className="sr-only">{sending ? 'Assistant is responding' : 'Assistant ready'}</span>
        </span>
      </div>

      {DEMO_MODE && <p className="dashboard-chat-demo-label"><Sparkles aria-hidden="true" /> Illustrative demo replies · synthetic data only</p>}

      <div className="dashboard-chat-messages" ref={messageListRef} role="log" aria-live="polite" aria-relevant="additions text">
        {messages.map((item) => (
          <div key={item.id} className={`dashboard-chat-message is-${item.role}${item.localError ? ' is-error' : ''}`}>
            <p>{item.content}</p>
          </div>
        ))}
        {sending && (
          <div className="dashboard-chat-message is-assistant dashboard-chat-loading" aria-label="FinPilot is preparing a reply">
            <span /><span /><span />
          </div>
        )}
      </div>

      {error && <p className="dashboard-chat-error" role="status">{error}</p>}

      <div className="dashboard-chat-suggestions" aria-label="Suggested questions">
        {SUGGESTIONS.map((suggestion) => (
          <button key={suggestion} type="button" onClick={() => sendMessage(suggestion)} disabled={sending}>
            {suggestion}
          </button>
        ))}
      </div>

      <form className="dashboard-chat-composer" onSubmit={handleSubmit}>
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          aria-label="Ask FinPilot a question"
          placeholder="Ask about your finances…"
          maxLength={2000}
          disabled={sending}
        />
        <button type="submit" aria-label="Send message" title="Send message" disabled={sending || !draft.trim()}>
          <Send aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
