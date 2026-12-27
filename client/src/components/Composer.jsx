import { useEffect, useRef } from 'react';
import { ArrowUp, Square } from 'lucide-react';

export default function Composer({ value, onChange, onSend, onStop, generating, disabled }) {
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [value]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!generating && value.trim()) onSend();
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-3 pb-3 sm:px-6 sm:pb-5">
      <div
        className="flex items-end gap-2 rounded-2xl border p-2 shadow-sm transition focus-within:ring-2 focus-within:ring-brand-500/25"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)', boxShadow: 'var(--shadow)' }}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message ChatAI jaff…"
          aria-label="Message input"
          className="max-h-[220px] min-h-[42px] flex-1 resize-none bg-transparent px-3 py-2.5 text-[0.95rem] leading-relaxed outline-none placeholder:opacity-55 disabled:opacity-50"
          style={{ color: 'var(--text)' }}
        />
        {generating ? (
          <button
            type="button"
            onClick={onStop}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition active:scale-95"
            style={{ background: 'var(--text)' }}
            title="Stop generating (Esc)"
            aria-label="Stop generating"
          >
            <Square size={14} fill="currentColor" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSend}
            disabled={!value.trim() || disabled}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
            style={{ background: 'var(--color-brand-500)' }}
            title="Send message (Enter)"
            aria-label="Send message"
          >
            <ArrowUp size={19} strokeWidth={2.4} />
          </button>
        )}
      </div>
      <p className="mt-2 text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
        Enter to send · Shift + Enter for a new line · AI responses may contain mistakes
      </p>
    </div>
  );
}
