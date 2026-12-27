import { useState } from 'react';
import { Check, Copy, RefreshCw, Sparkles, User, AlertTriangle } from 'lucide-react';
import Markdown from './Markdown.jsx';
import { formatTime } from '../utils/time.js';

export default function Message({
  message,
  assistantName,
  isLastAssistant,
  isStreaming,
  isError,
  onRegenerate,
  onToast,
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content || '');
      setCopied(true);
      onToast?.('Copied to clipboard');
      setTimeout(() => setCopied(false), 1600);
    } catch {
      onToast?.('Could not access clipboard', 'error');
    }
  };

  return (
    <div className={`animate-fade-up group flex gap-3 px-3 sm:gap-4 sm:px-6 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div
          className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
          style={{ background: 'linear-gradient(135deg, #10a37f, #0d7a68)' }}
          aria-hidden="true"
        >
          <Sparkles size={16} />
        </div>
      )}

      <div className={`flex min-w-0 flex-col ${isUser ? 'max-w-[85%] items-end sm:max-w-[75%]' : 'flex-1 items-start'}`}>
        <div className="mb-1 flex items-center gap-2 px-1 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
          {isUser ? 'You' : assistantName}
          <span className="opacity-60">·</span>
          <time dateTime={new Date(message.createdAt).toISOString()}>{formatTime(message.createdAt)}</time>
          {message.stopped && !isStreaming && (
            <span className="rounded px-1.5 py-0.5 text-[10px]" style={{ background: 'var(--surface-hover)' }}>
              stopped
            </span>
          )}
        </div>

        {isError ? (
          <div
            className="w-full max-w-2xl rounded-2xl border px-4 py-3.5 text-sm"
            style={{ borderColor: 'rgba(239, 68, 68, 0.35)', background: 'rgba(239, 68, 68, 0.08)' }}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={17} className="mt-0.5 shrink-0 text-red-500" />
              <div className="space-y-1.5">
                <p className="font-semibold text-red-500">AI provider error</p>
                <p className="whitespace-pre-wrap" style={{ color: 'var(--text)' }}>{message.content}</p>
                {message.hint && (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>{message.hint}</p>
                )}
              </div>
            </div>
          </div>
        ) : isUser ? (
          <div
            className="whitespace-pre-wrap break-words rounded-2xl rounded-tr-md px-4 py-2.5 text-[0.95rem] leading-relaxed shadow-sm"
            style={{ background: 'var(--user-bubble)', color: 'var(--user-text)' }}
          >
            {message.content}
          </div>
        ) : (
          <div className="w-full max-w-3xl">
            {message.pending ? (
              <div className="flex items-center gap-1.5 py-2.5" aria-label="AI is thinking">
                <span className="dot-1 h-2 w-2 rounded-full bg-brand-500" />
                <span className="dot-2 h-2 w-2 rounded-full bg-brand-500" />
                <span className="dot-3 h-2 w-2 rounded-full bg-brand-500" />
              </div>
            ) : (
              <Markdown content={message.content || ''} streaming={isStreaming} />
            )}
          </div>
        )}

        {!isUser && !message.pending && !isStreaming && (
          <div className="mt-1.5 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition"
              style={{ color: 'var(--text-muted)' }}
              title="Copy response"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            {isLastAssistant && !isError && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition"
                style={{ color: 'var(--text-muted)' }}
                title="Regenerate response"
              >
                <RefreshCw size={13} />
                Regenerate
              </button>
            )}
          </div>
        )}
      </div>

      {isUser && (
        <div
          className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
          style={{ background: 'var(--surface-hover)', color: 'var(--text-muted)' }}
          aria-hidden="true"
        >
          <User size={15} />
        </div>
      )}
    </div>
  );
}
