import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getConfig } from './config.js';

// Uses Node's built-in SQLite (node:sqlite, Node 22.5+) when available.
// Falls back to a JSON file store on older Node versions. No native addons needed.
let DatabaseSync = null;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch {
  DatabaseSync = null;
}

const newId = () => crypto.randomUUID();
const now = () => Date.now();

class SqliteStore {
  constructor(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        stopped INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_messages_conversation
        ON messages(conversation_id, created_at);
    `);
  }

  getSettings() {
    const rows = this.db.prepare('SELECT key, value FROM settings').all();
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  setSettings(entries) {
    const stmt = this.db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    for (const [key, value] of Object.entries(entries)) stmt.run(key, String(value));
  }

  listConversations() {
    return this.db
      .prepare('SELECT * FROM conversations ORDER BY updated_at DESC')
      .all()
      .map((c) => ({
        id: c.id,
        title: c.title,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      }));
  }

  getConversation(id) {
    const c = this.db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
    return c
      ? { id: c.id, title: c.title, createdAt: c.created_at, updatedAt: c.updated_at }
      : null;
  }

  createConversation(title = 'New chat') {
    const id = newId();
    const t = now();
    this.db
      .prepare('INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run(id, title, t, t);
    return this.getConversation(id);
  }

  renameConversation(id, title) {
    this.db
      .prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?')
      .run(title, now(), id);
    return this.getConversation(id);
  }

  touchConversation(id) {
    this.db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now(), id);
  }

  deleteConversation(id) {
    this.db.prepare('DELETE FROM conversations WHERE id = ?').run(id);
  }

  deleteAllConversations() {
    this.db.exec('DELETE FROM conversations;');
  }

  listMessages(conversationId) {
    return this.db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
      .all(conversationId)
      .map((m) => ({
        id: m.id,
        conversationId: m.conversation_id,
        role: m.role,
        content: m.content,
        createdAt: m.created_at,
        stopped: Boolean(m.stopped),
      }));
  }

  addMessage({ conversationId, role, content = '', stopped = false }) {
    const id = newId();
    const t = now();
    this.db
      .prepare(
        'INSERT INTO messages (id, conversation_id, role, content, created_at, stopped) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(id, conversationId, role, content, t, stopped ? 1 : 0);
    this.touchConversation(conversationId);
    return this.getMessage(id);
  }

  getMessage(id) {
    const m = this.db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
    return m
      ? {
          id: m.id,
          conversationId: m.conversation_id,
          role: m.role,
          content: m.content,
          createdAt: m.created_at,
          stopped: Boolean(m.stopped),
        }
      : null;
  }

  updateMessage(id, { content, stopped }) {
    const current = this.getMessage(id);
    if (!current) return null;
    this.db
      .prepare('UPDATE messages SET content = ?, stopped = ? WHERE id = ?')
      .run(
        content !== undefined ? content : current.content,
        stopped !== undefined ? (stopped ? 1 : 0) : current.stopped ? 1 : 0,
        id
      );
    return this.getMessage(id);
  }

  deleteMessage(id) {
    this.db.prepare('DELETE FROM messages WHERE id = ?').run(id);
  }

  deleteLastAssistantMessage(conversationId) {
    const row = this.db
      .prepare(
        'SELECT id FROM messages WHERE conversation_id = ? AND role = ? ORDER BY created_at DESC, rowid DESC LIMIT 1'
      )
      .get(conversationId, 'assistant');
    if (row) this.deleteMessage(row.id);
    return Boolean(row);
  }

  clearMessages(conversationId) {
    this.db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(conversationId);
    this.touchConversation(conversationId);
  }
}

class JsonStore {
  constructor(file) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.data = fs.existsSync(file)
      ? JSON.parse(fs.readFileSync(file, 'utf8'))
      : { settings: {}, conversations: [], messages: [] };
    this.save();
  }

  save() {
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
  }

  getSettings() {
    return { ...this.data.settings };
  }

  setSettings(entries) {
    Object.assign(this.data.settings, entries);
    this.save();
  }

  listConversations() {
    return [...this.data.conversations].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  getConversation(id) {
    return this.data.conversations.find((c) => c.id === id) || null;
  }

  createConversation(title = 'New chat') {
    const t = now();
    const c = { id: newId(), title, createdAt: t, updatedAt: t };
    this.data.conversations.push(c);
    this.save();
    return c;
  }

  renameConversation(id, title) {
    const c = this.getConversation(id);
    if (c) {
      c.title = title;
      c.updatedAt = now();
      this.save();
    }
    return c;
  }

  touchConversation(id) {
    const c = this.getConversation(id);
    if (c) {
      c.updatedAt = now();
      this.save();
    }
  }

  deleteConversation(id) {
    this.data.conversations = this.data.conversations.filter((c) => c.id !== id);
    this.data.messages = this.data.messages.filter((m) => m.conversationId !== id);
    this.save();
  }

  deleteAllConversations() {
    this.data.conversations = [];
    this.data.messages = [];
    this.save();
  }

  listMessages(conversationId) {
    return this.data.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  addMessage({ conversationId, role, content = '', stopped = false }) {
    const m = {
      id: newId(),
      conversationId,
      role,
      content,
      createdAt: now(),
      stopped: Boolean(stopped),
    };
    this.data.messages.push(m);
    this.touchConversation(conversationId);
    this.save();
    return m;
  }

  getMessage(id) {
    return this.data.messages.find((m) => m.id === id) || null;
  }

  updateMessage(id, { content, stopped }) {
    const m = this.getMessage(id);
    if (!m) return null;
    if (content !== undefined) m.content = content;
    if (stopped !== undefined) m.stopped = Boolean(stopped);
    this.save();
    return m;
  }

  deleteMessage(id) {
    this.data.messages = this.data.messages.filter((m) => m.id !== id);
    this.save();
  }

  deleteLastAssistantMessage(conversationId) {
    const list = this.listMessages(conversationId);
    const last = [...list].reverse().find((m) => m.role === 'assistant');
    if (!last) return false;
    this.deleteMessage(last.id);
    return true;
  }

  clearMessages(conversationId) {
    this.data.messages = this.data.messages.filter((m) => m.conversationId !== conversationId);
    this.touchConversation(conversationId);
    this.save();
  }
}

const config = getConfig();
export const store = DatabaseSync ? new SqliteStore(config.dbPath) : new JsonStore(
  config.dbPath.replace(/\.db$/i, '.json')
);
export const storageEngine = DatabaseSync ? 'sqlite' : 'json';
