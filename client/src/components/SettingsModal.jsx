import { useEffect, useState } from 'react';
import { Download, KeyRound, Moon, ShieldCheck, Sun, Trash2, X } from 'lucide-react';

const SHORTCUTS = [
  ['Ctrl / ⌘ + K', 'New chat'],
  ['Ctrl / ⌘ + B', 'Toggle sidebar'],
  ['Ctrl / ⌘ + ,', 'Open settings'],
  ['Ctrl / ⌘ + Shift + L', 'Clear current chat'],
  ['Enter', 'Send message'],
  ['Shift + Enter', 'New line'],
  ['Esc', 'Stop generating / close dialog'],
];

export default function SettingsModal({
  open,
  settings,
  theme,
  onClose,
  onSave,
  onSetTheme,
  onClearAll,
  onExport,
}) {
  const [name, setName] = useState(settings?.assistantName || 'ChatAI jaff');
  const [prompt, setPrompt] = useState(settings?.systemPrompt || '');
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (open && settings) {
      setName(settings.assistantName || 'ChatAI jaff');
      setPrompt(settings.systemPrompt || '');
      setConfirmClear(false);
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ assistantName: name, systemPrompt: prompt });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        className="animate-pop-in relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-base font-semibold">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 transition hover:opacity-70"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto px-5 py-5 text-sm">
          {/* Assistant personalization */}
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Assistant
              </h3>
              <label className="mb-1.5 block text-xs font-medium" htmlFor="assistant-name">
                Assistant name
              </label>
              <input
                id="assistant-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                required
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500/25"
                style={{ borderColor: 'var(--border)', background: 'var(--bg)', color: 'var(--text)' }}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium" htmlFor="system-prompt">
                System prompt / personality
              </label>
              <textarea
                id="system-prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                required
                className="w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:ring-2 focus:ring-brand-500/25"
                style={{ borderColor: 'var(--border)', background: 'var(--bg)', color: 'var(--text)' }}
              />
              <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Guides how the AI answers. Applied to new messages in every conversation.
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
              style={{ background: 'var(--color-brand-500)' }}
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </form>

          {/* Appearance */}
          <div className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Appearance
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'light', label: 'Light', icon: Sun },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSetTheme(id)}
                  className="flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-medium transition"
                  style={{
                    borderColor: theme === id ? 'var(--color-brand-500)' : 'var(--border)',
                    background: theme === id ? 'rgba(16, 163, 127, 0.10)' : 'var(--bg)',
                    color: theme === id ? 'var(--color-brand-500)' : 'var(--text)',
                  }}
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Provider status */}
          <div className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              AI provider (configured in .env)
            </h3>
            <div className="rounded-xl border p-3.5" style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}>
              <div className="flex items-start gap-2.5">
                {settings?.hasKey ? (
                  <ShieldCheck size={17} className="mt-0.5 shrink-0 text-brand-500" />
                ) : (
                  <KeyRound size={17} className="mt-0.5 shrink-0 text-amber-500" />
                )}
                <div className="min-w-0 space-y-1 text-xs">
                  <div className="font-semibold">
                    {settings?.providerLabel} · <span className="font-mono">{settings?.model}</span>
                  </div>
                  <div style={{ color: 'var(--text-muted)' }}>
                    {settings?.hasKey
                      ? 'API key is loaded securely on the server and is never sent to the browser.'
                      : `No valid key found. Set ${settings?.keyEnv || 'API_KEY'} in .env and restart the server${
                          settings?.keyUrl ? ` (get a free key at ${settings.keyUrl})` : ''
                        }.`}
                  </div>
                  <div style={{ color: 'var(--text-muted)' }}>
                    Switch providers anytime with <code className="font-mono">PROVIDER=</code> in <code className="font-mono">.env</code>.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Data */}
          <div className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Data
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExport}
                className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition hover:opacity-80"
                style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
              >
                <Download size={14} />
                Export conversations
              </button>
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                    }}
                    className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
                  >
                    Yes, delete all
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-xl border px-3.5 py-2 text-xs"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-500 transition hover:bg-red-500/20"
                >
                  <Trash2 size={14} />
                  Delete all conversations
                </button>
              )}
            </div>
          </div>

          {/* Shortcuts */}
          <div className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Keyboard shortcuts
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SHORTCUTS.map(([keys, label]) => (
                <div key={keys} className="flex items-center justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                  <kbd
                    className="rounded-md border px-1.5 py-0.5 font-mono text-[10px]"
                    style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
                  >
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
