import { AlertCircle, Menu, PanelLeftOpen } from 'lucide-react';
import EmptyState from './EmptyState.jsx';
import Message from './Message.jsx';

export default function ChatWindow({
  messages,
  assistantName,
  settings,
  generating,
  onRegenerate,
  onSuggestion,
  onOpenMobileMenu,
  onExpandSidebar,
  sidebarOpen,
  onToast,
  scrollRef,
}) {
  const lastAssistantIndex = [...messages].reverse().findIndex((m) => m.role === 'assistant');
  const realLastAssistantIndex = lastAssistantIndex === -1 ? -1 : messages.length - 1 - lastAssistantIndex;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Top bar */}
      <header
        className="flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-5"
        style={{ borderColor: 'var(--border)' }}
      >
        {!sidebarOpen && (
          <button
            type="button"
            onClick={onExpandSidebar}
            className="hidden rounded-lg p-2 transition hover:opacity-70 md:inline-flex"
            style={{ color: 'var(--text-muted)' }}
            title="Show sidebar (Ctrl/Cmd + B)"
            aria-label="Show sidebar"
          >
            <PanelLeftOpen size={18} />
          </button>
        )}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 transition hover:opacity-70 md:hidden"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Open sidebar"
        >
          <Menu size={19} />
        </button>
        <div className="min-w-0 flex-1">
          <span className="truncate text-sm font-semibold">{assistantName}</span>
          {settings && (
            <span className="ml-2 hidden text-xs sm:inline" style={{ color: 'var(--text-muted)' }}>
              {settings.providerLabel} · {settings.model}
            </span>
          )}
        </div>
        {settings && !settings.hasKey && (
          <div
            className="flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-600 dark:text-amber-400"
            title={`Set ${settings.keyEnv} in .env`}
          >
            <AlertCircle size={13} />
            <span className="hidden sm:inline">API key missing</span>
            <span className="sm:hidden">No key</span>
          </div>
        )}
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex min-h-full flex-col">
            <EmptyState
              assistantName={assistantName}
              providerLabel={settings?.providerLabel || 'AI'}
              model={settings?.model || ''}
              onSuggestion={onSuggestion}
            />
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 py-6 pb-10">
            {messages.map((m, i) => {
              const isStreaming = generating && i === messages.length - 1 && m.role === 'assistant';
              return (
                <Message
                  key={m.id || `local-${i}`}
                  message={m}
                  assistantName={assistantName}
                  isLastAssistant={i === realLastAssistantIndex && !generating}
                  isStreaming={isStreaming}
                  isError={Boolean(m.isError)}
                  onRegenerate={onRegenerate}
                  onToast={onToast}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
