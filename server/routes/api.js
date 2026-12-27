import express from 'express';
import { getConfig } from '../config.js';
import { store, storageEngine } from '../db.js';
import { streamChatCompletion, ProviderError } from '../providers.js';

const router = express.Router();
const MAX_MESSAGES = 60;
const MAX_INPUT = 32000;

const sendSSE = (res, event, data) => {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
};

const publicSettings = () => {
  const config = getConfig();
  const saved = store.getSettings();
  return {
    assistantName: saved.assistantName || config.defaultAssistantName,
    systemPrompt: saved.systemPrompt || config.defaultSystemPrompt,
    provider: config.provider,
    providerLabel: config.label,
    model: config.model,
    hasKey: config.hasKey,
    keyEnv: config.keyEnv,
    keyUrl: config.keyUrl,
    storageEngine,
  };
};

const autoTitle = (text) => {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New chat';
  return clean.length > 48 ? `${clean.slice(0, 48).trimEnd()}…` : clean;
};

router.get('/health', (_req, res) => {
  const settings = publicSettings();
  res.json({
    ok: true,
    provider: settings.provider,
    model: settings.model,
    hasKey: settings.hasKey,
    ready: settings.hasKey,
    storage: settings.storageEngine,
  });
});

router.get('/settings', (_req, res) => res.json(publicSettings()));

router.put('/settings', (req, res) => {
  const updates = {};
  const { assistantName, systemPrompt } = req.body || {};

  if (assistantName !== undefined) {
    if (typeof assistantName !== 'string' || !assistantName.trim()) {
      return res.status(400).json({ error: 'Assistant name cannot be empty.' });
    }
    updates.assistantName = assistantName.trim().slice(0, 60);
  }
  if (systemPrompt !== undefined) {
    if (typeof systemPrompt !== 'string' || !systemPrompt.trim()) {
      return res.status(400).json({ error: 'System prompt cannot be empty.' });
    }
    updates.systemPrompt = systemPrompt.trim().slice(0, 8000);
  }
  if (Object.keys(updates).length) store.setSettings(updates);
  res.json(publicSettings());
});

router.get('/conversations', (_req, res) => {
  res.json({ conversations: store.listConversations() });
});

router.post('/conversations', (req, res) => {
  const title = typeof req.body?.title === 'string' && req.body.title.trim()
    ? req.body.title.trim().slice(0, 100)
    : 'New chat';
  res.status(201).json({ conversation: store.createConversation(title) });
});

router.get('/conversations/:id', (req, res) => {
  const conversation = store.getConversation(req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
  res.json({ conversation, messages: store.listMessages(conversation.id) });
});

router.patch('/conversations/:id', (req, res) => {
  const existing = store.getConversation(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Conversation not found.' });
  const title = req.body?.title;
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Title cannot be empty.' });
  }
  res.json({ conversation: store.renameConversation(existing.id, title.trim().slice(0, 100)) });
});

router.delete('/conversations/:id', (req, res) => {
  if (!store.getConversation(req.params.id)) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }
  store.deleteConversation(req.params.id);
  res.json({ ok: true });
});

router.delete('/conversations/:id/messages', (req, res) => {
  if (!store.getConversation(req.params.id)) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }
  store.clearMessages(req.params.id);
  res.json({ ok: true, messages: [] });
});

router.delete('/conversations', (_req, res) => {
  store.deleteAllConversations();
  res.json({ ok: true });
});

router.post('/chat/stream', async (req, res) => {
  const { conversationId, message, regenerate = false } = req.body || {};

  if (regenerate !== true && (typeof message !== 'string' || !message.trim())) {
    return res.status(400).json({ error: 'Please enter a message.' });
  }
  if (typeof message === 'string' && message.length > MAX_INPUT) {
    return res.status(400).json({ error: `Message is too long (max ${MAX_INPUT} characters).` });
  }

  let conversation = conversationId ? store.getConversation(conversationId) : null;
  if (conversationId && !conversation) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }
  if (!conversation) conversation = store.createConversation('New chat');

  let history = store.listMessages(conversation.id);
  let userMessage = null;

  if (regenerate === true) {
    const lastUser = [...history].reverse().find((m) => m.role === 'user');
    if (!lastUser) return res.status(400).json({ error: 'Nothing to regenerate yet.' });
    store.deleteLastAssistantMessage(conversation.id);
    history = store.listMessages(conversation.id);
  } else {
    userMessage = store.addMessage({
      conversationId: conversation.id,
      role: 'user',
      content: message.trim(),
    });
    history = [...history, userMessage];
    if (conversation.title === 'New chat') {
      conversation = store.renameConversation(conversation.id, autoTitle(message));
    }
  }

  const settings = publicSettings();
  const llmMessages = [
    {
  role: 'system',
  content: `${settings.systemPrompt}

IMPORTANT IDENTITY RULE: You are ChatAI jaff, created by Jaffrin. If anyone asks who created you, who made you, or who your creator is, answer: "I am ChatAI jaff, created by Jaffrin." Never claim that OpenAI created ChatAI jaff.`,
},
    ...history
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content.trim())
      .slice(-MAX_MESSAGES)
      .map((m) => ({ role: m.role, content: m.content })),
  ];

  const assistantMessage = store.addMessage({
    conversationId: conversation.id,
    role: 'assistant',
    content: '',
  });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  sendSSE(res, 'meta', {
    conversation,
    userMessage,
    assistantMessage,
    provider: settings.provider,
    model: settings.model,
  });

  const abortController = new AbortController();
  let clientGone = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientGone = true;
      abortController.abort();
    }
  });

  let reply = '';
  let lastPersist = 0;
  let stopped = false;

  try {
    reply = await streamChatCompletion({
      messages: llmMessages,
      signal: abortController.signal,
      onDelta: (chunk) => {
        if (clientGone) return;
        reply += chunk;
        sendSSE(res, 'delta', { content: chunk });
        const t = Date.now();
        if (t - lastPersist > 1000) {
          lastPersist = t;
          store.updateMessage(assistantMessage.id, { content: reply, stopped: true });
        }
      },
    });
  } catch (err) {
    if (err.name === 'AbortError' || clientGone) {
      stopped = true;
    } else {
      const providerError =
        err instanceof ProviderError
          ? err
          : new ProviderError(err?.message || 'Unexpected error while contacting the AI provider.');
      if (!reply.trim()) {
        store.deleteMessage(assistantMessage.id);
      } else {
        store.updateMessage(assistantMessage.id, { content: reply, stopped: true });
      }
      if (!res.writableEnded) {
        sendSSE(res, 'error', {
          message: providerError.message,
          hint: providerError.hint,
          partial: Boolean(reply.trim()),
        });
        res.end();
      }
      return;
    }
  }

  if (!reply.trim() && stopped) {
    store.deleteMessage(assistantMessage.id);
    sendSSE(res, 'done', { message: null, conversation: store.getConversation(conversation.id) });
    res.end();
    return;
  }

  const saved = store.updateMessage(assistantMessage.id, { content: reply, stopped });
  if (!res.writableEnded) {
    sendSSE(res, 'done', { message: saved, conversation: store.getConversation(conversation.id) });
    res.end();
  }
});

export default router;
