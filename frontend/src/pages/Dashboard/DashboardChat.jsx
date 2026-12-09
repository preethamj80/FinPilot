import React, { useEffect, useRef, useState } from 'react';
import {
  LoaderCircle,
  Mic,
  MicOff,
  PieChart,
  RotateCcw,
  Send,
  Sparkles,
  Wallet,
  Wand2,
} from 'lucide-react';
import { api } from '../../api/client';
import { DEMO_MODE } from '../../demo/demoMode';
import { useFinance } from '../../context/FinanceContext';
import BrandLogo from '../../components/common/BrandLogo';

const SUGGESTIONS = [
  { label: 'How much can I spend today?', icon: Wallet },
  { label: 'Where did I spend most?', icon: PieChart },
  { label: 'Summarize this month', icon: Sparkles },
  { label: 'How can I save more?', icon: Wand2 },
];

function formatAssistantLine(line) {
  const cleaned = line.replace(/^\s*\*\s+/, '• ');
  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function AssistantMessageBody({ content }) {
  const lines = String(content || '').split('\n');
  return (
    <div className="space-y-1 text-[0.78rem] leading-relaxed">
      {lines.map((line, idx) => (
        <p key={idx} className="m-0">
          {formatAssistantLine(line)}
        </p>
      ))}
    </div>
  );
}

export default function DashboardChat() {
  const { notify } = useFinance();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const messageListRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const list = messageListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  async function sendMessage(value = draft) {
    const message = value.trim();
    if (!message || sending) return;

    const history = messages
      .filter((item) => !item.localError)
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

  function handleVoiceInput() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      notify('Voice input is not supported in this browser. Please type your question.', 'warning');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => {
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      notify('Could not start voice input.', 'warning');
    }
  }

  const hasConversation = messages.length > 0;

  return (
    <section className="paykey-card dashboard-chat-card" aria-label="FinPilot assistant">
      {!hasConversation ? (
        <div className="dashboard-chat-welcome">
          <div className="dashboard-chat-hero">
            <BrandLogo size={54} variant="circle" className="shadow-md" />
            <h2>
              I&apos;m here to help. What do
              <span>you <strong>need today?</strong></span>
            </h2>
            {DEMO_MODE && (
              <p className="dashboard-chat-demo-pill">
                <Sparkles aria-hidden="true" />
                <span>Demo AI · synthetic sample data</span>
              </p>
            )}
          </div>

          <ul className="dashboard-chat-suggestion-list" aria-label="Suggested questions">
            {SUGGESTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={() => sendMessage(item.label)}
                    disabled={sending}
                  >
                    <Icon aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="dashboard-chat-active">
          <div className="dashboard-chat-active__header">
            <div className="flex items-center gap-2 min-w-0">
              <BrandLogo size={30} variant="circle" />
              <div className="min-w-0">
                <strong className="text-xs font-bold text-[var(--color-text-primary)] block truncate">
                  FinPilot Assistant
                </strong>
                <span className="text-[11px] text-[var(--color-positive)] flex items-center gap-1">
                  <span className="dashboard-online-dot" aria-hidden="true" />
                  {sending ? 'Thinking…' : 'Ready'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError('');
              }}
              className="paykey-circle-arrow"
              title="New conversation"
              aria-label="Reset chat"
            >
              <RotateCcw aria-hidden="true" />
            </button>
          </div>

          <div
            className="dashboard-chat-messages"
            ref={messageListRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
          >
            {messages.map((item) => (
              <div key={item.id} className={`dashboard-chat-message is-${item.role}`}>
                {item.role === 'assistant' ? (
                  <AssistantMessageBody content={item.content} />
                ) : (
                  <p>{item.content}</p>
                )}
              </div>
            ))}
            {sending && (
              <div className="dashboard-chat-message is-assistant dashboard-chat-loading" aria-label="FinPilot is preparing a reply">
                <span /><span /><span />
              </div>
            )}
          </div>
        </div>
      )}

      {error && <p className="dashboard-chat-error" role="status">{error}</p>}

      <form className="dashboard-chat-composer-row" onSubmit={handleSubmit}>
        <div className="dashboard-chat-input-pill">
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            aria-label="Ask FinPilot a question"
            placeholder="Type a message..."
            maxLength={2000}
            disabled={sending}
          />
          <button
            type="button"
            onClick={handleVoiceInput}
            aria-label={listening ? 'Stop voice input' : 'Voice input'}
            title={listening ? 'Stop listening' : 'Voice input'}
            className={`dashboard-chat-mic${listening ? ' is-listening' : ''}`}
          >
            {listening ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
          </button>
        </div>
        <button
          type="submit"
          className="dashboard-chat-send"
          aria-label="Send message"
          title="Send message"
          disabled={sending || !draft.trim()}
        >
          {sending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
        </button>
      </form>
    </section>
  );
}
