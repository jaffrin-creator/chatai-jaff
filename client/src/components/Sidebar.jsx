import { useMemo, useState } from 'react';
import {
  Check,
  MessageSquare,
  Moon,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { groupConversations } from '../utils/time.js';

export default function Sidebar({
  open,
  mobileOpen,
  conversations,
  activeId,
  assistantName,
  settings,
  theme,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
  onOpenSettings,
  onToggleTheme,
  onCollapse,
  onCloseMobile,
}) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? conversations.filter((c) => c.title.toLowerCase().includes(q)) : conversations;
  }, [conversations, search]);
  const groups = useMemo(() => groupConversations(filtered), [filtered]);

  const startRename = (c) => {
    setEditingId(c.id);
    setEditTitle(c.title);
  };
  const commitRename = () => {
    if (editingId && editTitle.trim()) onRename(editingId, editTitle.trim());
    setEditingId(null);
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col border-r transition-transform duration-200 md:static md:z-auto md:shrink-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } ${open ? 'md:w-[272px]' : 'md:hidden'}`}
        style={{ background: 'var(--sidebar)', borderColor: 'var(--border)' }}
      >
        {/* Header */}
        <div className="flex h-14 items-center justify-between px-3.5">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
              style={{ background: 'linear-gradient(135deg, #10a37f, #0b7a63)' }}
            >
              <Sparkles size={17} />
            </div>
            <span className="truncate text-[15px] font-semibold tracking-tight">{assistantName}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onCollapse}
              className="hidden rounded-lg p-1.5 transition hover:opacity-80 md:inline-flex"
              style={{ color: 'var(--text-muted)' }}
              title="Collapse sidebar (Ctrl/Cmd + B)"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose size={18} />
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 transition hover:opacity-80 md:hidden"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* New chat */}
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-medium transition hover:shadow-sm active:scale-[0.99]"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <Plus size={17} style={{ color: 'var(--color-brand-500)' }} />
            New chat
            <span className="ml-auto text-[10px] font-normal opacity-55">Ctrl K</span>
          </button>
        </div>

        {/* Search */}
        <div className="px-3 pb-2">
          <div
            className="flex items-center gap-2 rounded-xl px-3 py-2"
            style={{ background: 'var(--surface-hover)' }}
          >
            <Search size={14} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats…"
              className="w-full bg-transparent text-xs outline-none placeholder:opacity-60"
              aria-label="Search conversations"
            />
          </div>
        </div>

        {/* Conversations */}
        <nav className="flex-1 overflow-y-auto px-2 pb-3" aria-label="Chat history">
          {groups.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              {search ? 'No matching chats' : 'Your conversations will appear here'}
            </p>
          ) : (
            groups.map(([label, items]) => (
              <div key={label} className="mb-3">
                <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {label}
                </div>
                {items.map((c) => {
                  const active = c.id === activeId;
                  return (
                    <div
                      key={c.id}
                      className="group relative flex items-center rounded-xl transition"
                      style={{ background: active ? 'var(--surface-hover)' : 'transparent' }}
                    >
                      {editingId === c.id ? (
                        <div className="flex w-full items-center gap-1 px-2 py-1">
                          <input
                            autoFocus
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename();
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            onBlur={commitRename}
                            className="min-w-0 flex-1 rounded-md border px-2 py-1 text-xs outline-none"
                            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
                          />
                          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={commitRename} className="p-1" title="Save">
                            <Check size={14} style={{ color: 'var(--color-brand-500)' }} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onSelect(c.id);
                              onCloseMobile();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2.5 py-2 pl-3 pr-12 text-left text-[13px]"
                          >
                            <MessageSquare size={14} className="shrink-0 opacity-60" />
                            <span className={`truncate ${active ? 'font-medium' : ''}`}>{c.title}</span>
                          </button>
                          <div className="absolute right-1.5 flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                            <button
                              type="button"
                              onClick={() => startRename(c)}
                              className="rounded-md p-1.5 transition hover:opacity-70"
                              style={{ color: 'var(--text-muted)' }}
                              title="Rename chat"
                              aria-label="Rename chat"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(c.id)}
                              className="rounded-md p-1.5 transition hover:text-red-500"
                              style={{ color: 'var(--text-muted)' }}
                              title="Delete chat"
                              aria-label="Delete chat"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </nav>

        {/* Footer */}
        <div className="border-t p-3" style={{ borderColor: 'var(--border)' }}>
          <div className="mb-2 flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${settings?.hasKey ? 'bg-brand-500' : 'bg-amber-500'}`}
              title={settings?.hasKey ? 'API key configured' : 'API key missing'}
            />
            <span className="truncate">
              {settings?.hasKey ? `${settings.provider} · ${settings.model}` : 'API key needed — Settings'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition hover:opacity-80"
              style={{ background: 'var(--surface-hover)' }}
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition hover:opacity-80"
              style={{ background: 'var(--surface-hover)' }}
              title="Settings (Ctrl/Cmd + ,)"
            >
              <Settings size={15} />
              Settings
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
