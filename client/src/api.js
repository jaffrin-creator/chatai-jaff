const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const jsonRequest = async (url, options = {}) => {
  const response = await fetch(`${API_BASE_URL}${url}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
};

export const api = {
  health: () => jsonRequest('/api/health'),
  getSettings: () => jsonRequest('/api/settings'),
  updateSettings: (payload) =>
    jsonRequest('/api/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  listConversations: () => jsonRequest('/api/conversations'),
  createConversation: (title) =>
    jsonRequest('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  getConversation: (id) => jsonRequest(`/api/conversations/${encodeURIComponent(id)}`),
  renameConversation: (id, title) =>
    jsonRequest(`/api/conversations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),
  deleteConversation: (id) =>
    jsonRequest(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  clearConversation: (id) =>
    jsonRequest(`/api/conversations/${encodeURIComponent(id)}/messages`, { method: 'DELETE' }),
  deleteAllConversations: () => jsonRequest('/api/conversations', { method: 'DELETE' }),

  /**
   * Streams an AI response over Server-Sent Events.
   * Calls handlers with parsed event payloads. Resolves when the stream completes.
   */
  async streamChat({ conversationId, message, regenerate = false, onMeta, onDelta, onDone, onError }, signal) {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId, message, regenerate }),
        signal,
      });
    } catch (err) {
      if (err.name === 'AbortError') return;
      throw new Error(
        'Cannot connect to the ChatAI jaff server. Make sure the backend is running on port 3001.'
      );
    }

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || `Chat request failed (${response.status})`);
    }
    if (!response.body) throw new Error('The server did not return a response stream.');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let streamError = null;

    const processEvent = (block) => {
      let event = 'message';
      const dataLines = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
      }
      if (!dataLines.length) return;
      let payload;
      try {
        payload = JSON.parse(dataLines.join('\n'));
      } catch {
        return;
      }
      if (event === 'meta') onMeta?.(payload);
      else if (event === 'delta') onDelta?.(payload);
      else if (event === 'done') onDone?.(payload);
      else if (event === 'error') {
        streamError = new Error(payload.message || 'The AI provider returned an error.');
        streamError.hint = payload.hint;
        onError?.(payload);
      }
    };

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\n\n/);
        buffer = blocks.pop() || '';
        for (const block of blocks) processEvent(block);
      }
      buffer += decoder.decode();
      if (buffer.trim()) processEvent(buffer);
    } finally {
      reader.releaseLock?.();
    }

    if (streamError) throw streamError;
  },
};
