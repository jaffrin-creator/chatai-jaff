import { Code2, Globe2, Lightbulb, PenLine, Sparkles } from 'lucide-react';

const SUGGESTIONS = [
  { icon: Lightbulb, title: 'Explain simply', prompt: 'Explain how neural networks work in simple terms with an analogy.' },
  { icon: Code2, title: 'Write code', prompt: 'Write a clean Python function to fetch JSON from an API with retry logic and error handling.' },
  { icon: Globe2, title: 'Translate', prompt: 'Translate "The best way to predict the future is to invent it" into French, Spanish, and Japanese.' },
  { icon: PenLine, title: 'Summarize', prompt: 'Give me a practical checklist for learning React in 30 days.' },
];

export default function EmptyState({ assistantName, providerLabel, model, onSuggestion }) {
  return (
    <div className="animate-fade-up mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-10">
      <div
        className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg"
        style={{ background: 'linear-gradient(135deg, #10a37f, #0b7a63)' }}
      >
        <Sparkles size={26} />
      </div>
      <h1 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
        How can I help you today?
      </h1>
      <p className="mt-2 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        I&apos;m {assistantName} · powered by {providerLabel} ({model})
      </p>

      <div className="mt-9 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        {SUGGESTIONS.map(({ icon: Icon, title, prompt }) => (
          <button
            key={title}
            type="button"
            onClick={() => onSuggestion(prompt)}
            className="group flex items-start gap-3 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ background: 'var(--surface-hover)', color: 'var(--color-brand-500)' }}
            >
              <Icon size={17} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium">{title}</div>
              <div className="mt-0.5 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {prompt}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
