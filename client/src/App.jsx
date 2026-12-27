import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { useTheme } from './hooks/useTheme.js';
import Sidebar from './components/Sidebar.jsx';
import ChatWindow from './components/ChatWindow.jsx';
import Composer from './components/Composer.jsx';
import SettingsModal from './components/SettingsModal.jsx';

const SIDEBAR_KEY = 'chatai-jaff-sidebar-open';

export default function App() {
  const { theme, setTheme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_KEY);
    return saved === null ? true : saved === 'true';
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [settings, setSettings] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState(null);

  const abortRef = useRef(null);
  const scrollRef = useRef(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((text, type = 'info') => {
    setToast({ text, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const refreshConversations = useCallback(async () => {
    try {
      const { conversations: list } = await api.listConversations();
      setConversations(list);
      return list;
    } catch (err) {
      showToast(err.message, 'error');
      return [];
    }
  }, [showToast]);

  const loadConversation = useCallback(async (id) => {
    if (!id) {
      setActiveId(null);
      setMessages([]);
      return;
    }
    try {
      const { conversation, messages: list } = await api.getConversation(id);
      setActiveId(conversation.id);
      setMessages(list);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  // Initial load
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cfg, { conversations: list }] = await Promise.all([
          api.getSettings(),
          api.listConversations(),
        ]);
        if (cancelled) return;
        setSettings(cfg);
        setConversations(list);
        if (list.length) {
          const { conversation, messages: msgs } = await api.getConversation(list[0].id);
          if (!cancelled) {
            setActiveId(conversation.id);
            setMessages(msgs);
          }
        }
      } catch (err) {
        if (!cancelled) showToast(err.message, 'error');
      }
    })();
    return () => { cancelled = true; };
  }, [showToast]);

  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, String(sidebarOpen));
  }, [sidebarOpen]);

  // Auto-scroll only when the user is near the bottom, so reading history is not interrupted
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 180;
    if (nearBottom) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const stopGenerating = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setGenerating(false);
    const id = activeId;
    setTimeout(() => { if (id) loadConversation(id); }, 350);
  }, [activeId, loadConversation]);

  const sendMessage = useCallback(
    async (overrideText, { regenerate = false } = {}) => {
      if (generating) return;
      const text = (overrideText ?? input).trim();
      if (!regenerate && !text) return;

      const localUserId = `local-user-${Date.now()}`;
      const pendingId = `pending-${Date.now()}`;
      let assistantId = pendingId;

      setInput('');
      setGenerating(true);
      setMessages((prev) => {
        let next = prev;
        if (regenerate) {
          const lastAssistant = [...next].reverse().find((m) => m.role === 'assistant');
          if (lastAssistant) next = next.filter((m) => m.id !== lastAssistant.id);
        } else {
          next = [...next, {
            id: localUserId,
            role: 'user',
            content: text,
            createdAt: Date.now(),
          }];
        }
        return [...next, {
          id: pendingId,
          role: 'assistant',
          content: '',
          createdAt: Date.now(),
          pending: true,
        }];
      });

      const controller = new AbortController();
      abortRef.current = controller;

      const upsertConversation = (c) => {
        if (!c) return;
        setConversations((prev) => {
          const exists = prev.some((x) => x.id === c.id);
          const next = exists ? prev.map((x) => (x.id === c.id ? c : x)) : [c, ...prev];
          return next.sort((a, b) => b.updatedAt - a.updatedAt);
        });
      };

      try {
        await api.streamChat({
          conversationId: activeId,
          message: text,
          regenerate,
          signal: controller.signal,
          onMeta: ({ conversation, userMessage, assistantMessage }) => {
            setActiveId(conversation.id);
            upsertConversation(conversation);
            assistantId = assistantMessage?.id || pendingId;
            setMessages((prev) =>
              prev.map((m) => {
                if (userMessage && m.id === localUserId) return userMessage;
                if (m.id === pendingId) return assistantMessage || m;
                return m;
              })
            );
          },
          onDelta: ({ content }) => {
            setMessages((prev) =>
              prev.map((m) =>
                (m.id === assistantId || m.id === pendingId)
                  ? { ...m, content: m.content + content, pending: false }
                  : m
              )
            );
          },
          onDone: ({ message, conversation }) => {
            if (message) {
              setMessages((prev) => prev.map((m) => (m.id === assistantId ? message : m)));
            } else {
              setMessages((prev) => prev.filter((m) => m.id !== assistantId));
            }
            upsertConversation(conversation);
          },
          onError: ({ message, hint, partial }) => {
            setMessages((prev) =>
              prev.map((m) =>
                (m.id === assistantId || m.id === pendingId)
                  ? {
                      ...m,
                      content: partial ? `${m.content}\n\n---\n\n**Error:** ${message}` : message,
                      hint,
                      isError: !partial,
                      pending: false,
                    }
                  : m
              )
            );
          },
        });
      } catch (err) {
        setMessages((prev) =>
          prev.map((m) =>
            (m.id === assistantId || m.id === pendingId)
              ? { ...m, content: err.message, isError: true, pending: false }
              : m
          )
        );
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setGenerating(false);
        refreshConversations();
      }
    },
    [activeId, generating, input, refreshConversations]
  );

  const handleNewChat = useCallback(() => {
    if (generating) stopGenerating();
    setActiveId(null);
    setMessages([]);
    setInput('');
    setMobileOpen(false);
  }, [generating, stopGenerating]);

  const handleSelect = useCallback(
    (id) => {
      if (generating) stopGenerating();
      loadConversation(id);
    },
    [generating, loadConversation, stopGenerating]
  );

  const handleDelete = useCallback(
    async (id) => {
      if (generating && activeId === id) stopGenerating();
      try {
        await api.deleteConversation(id);
        const list = await refreshConversations();
        if (activeId === id) {
          if (list.length) loadConversation(list[0].id);
          else {
            setActiveId(null);
            setMessages([]);
          }
        }
        showToast('Conversation deleted');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [activeId, generating, loadConversation, refreshConversations, showToast, stopGenerating]
  );

  const handleRename = useCallback(
    async (id, title) => {
      try {
        const { conversation } = await api.renameConversation(id, title);
        setConversations((prev) => prev.map((c) => (c.id === id ? conversation : c)));
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  const handleClearCurrent = useCallback(async () => {
    if (!activeId) return;
    try {
      await api.clearConversation(activeId);
      setMessages([]);
      showToast('Conversation cleared');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [activeId, showToast]);

  const handleSaveSettings = useCallback(
    async (payload) => {
      try {
        const cfg = await api.updateSettings(payload);
        setSettings(cfg);
        setSettingsOpen(false);
        showToast('Settings saved');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  const handleClearAll = useCallback(async () => {
    try {
      await api.deleteAllConversations();
      setConversations([]);
      setActiveId(null);
      setMessages([]);
      setSettingsOpen(false);
      showToast('All conversations deleted');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  const handleExport = useCallback(async () => {
    try {
      const details = await Promise.all(conversations.map((c) => api.getConversation(c.id)));
      const blob = new Blob([JSON.stringify(details, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chatai-jaff-chats-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Conversations exported');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [conversations, showToast]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleNewChat();
      } else if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (mod && e.key === ',') {
        e.preventDefault();
        setSettingsOpen((v) => !v);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleClearCurrent();
      } else if (e.key === 'Escape' && generating && !settingsOpen) {
        stopGenerating();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [generating, handleClearCurrent, handleNewChat, settingsOpen, stopGenerating]);

  return (
    <div className="flex h-dvh w-full overflow-hidden" style={{ background: 'var(--bg)' }}>
      <Sidebar
        open={sidebarOpen}
        mobileOpen={mobileOpen}
        conversations={conversations}
        activeId={activeId}
        assistantName={settings?.assistantName || 'ChatAI jaff'}
        settings={settings}
        theme={theme}
        onNewChat={handleNewChat}
        onSelect={handleSelect}
        onRename={handleRename}
        onDelete={handleDelete}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleTheme={toggleTheme}
        onCollapse={() => setSidebarOpen(false)}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <ChatWindow
          messages={messages}
          assistantName={settings?.assistantName || 'ChatAI jaff'}
          settings={settings}
          generating={generating}
          onRegenerate={() => sendMessage(undefined, { regenerate: true })}
          onSuggestion={(prompt) => sendMessage(prompt)}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onExpandSidebar={() => setSidebarOpen(true)}
          sidebarOpen={sidebarOpen}
          onToast={showToast}
          scrollRef={scrollRef}
        />
        <Composer
          value={input}
          onChange={setInput}
          onSend={() => sendMessage()}
          onStop={stopGenerating}
          generating={generating}
          disabled={false}
        />
      </main>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        theme={theme}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onSetTheme={setTheme}
        onClearAll={handleClearAll}
        onExport={handleExport}
      />

      {toast && (
        <div
          role="status"
          className={`animate-pop-in fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2 text-xs font-medium shadow-lg ${
            toast.type === 'error' ? 'border-red-500/40 text-red-400' : ''
          }`}
          style={{
            background: 'var(--surface)',
            borderColor: toast.type === 'error' ? undefined : 'var(--border)',
            color: toast.type === 'error' ? undefined : 'var(--text)',
          }}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
