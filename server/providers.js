import { getConfig } from './config.js';

export class ProviderError extends Error {
  constructor(message, { status = 0, hint = '' } = {}) {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
    this.hint = hint;
  }
}

function describeHttpError(status, bodyText, config) {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText);
    detail = parsed?.error?.message || parsed?.message || '';
  } catch {
    detail = (bodyText || '').slice(0, 300);
  }

  if (status === 401 || status === 403) {
    return new ProviderError(
      `Authentication failed (${status}). ${detail}`.trim(),
      {
        status,
        hint: `Check ${config.keyEnv || 'API_KEY'} in your .env file. ${
          config.keyUrl ? `Get a key at ${config.keyUrl}.` : ''
        } Restart the server after editing .env.`,
      }
    );
  }
  if (status === 404) {
    return new ProviderError(`Model or endpoint not found (404). ${detail}`.trim(), {
      status,
      hint: `Set MODEL= to a model supported by ${config.label} in .env and restart the server.`,
    });
  }
  if (status === 429) {
    return new ProviderError(`Rate limit or quota exceeded (429). ${detail}`.trim(), {
      status,
      hint: 'Wait a moment and try again, or switch to a free provider in .env (e.g. PROVIDER=gemini or PROVIDER=ollama).',
    });
  }
  return new ProviderError(`AI provider returned ${status}. ${detail}`.trim(), {
    status,
    hint: 'Verify PROVIDER, MODEL and BASE_URL in .env, then restart the server.',
  });
}

/**
 * Streams an OpenAI-compatible chat completion.
 * Calls onDelta(textChunk) for every token received. Returns the complete reply.
 * Never fabricates a response: failures always throw ProviderError.
 */
export async function streamChatCompletion({ messages, signal, onDelta }) {
  const config = getConfig();

  if (!config.baseUrl) {
    throw new ProviderError('No BASE_URL configured for the custom provider.', {
      hint: 'Set BASE_URL=https://your-api.example.com/v1 in .env and restart the server.',
    });
  }
  if (!config.model) {
    throw new ProviderError('No MODEL configured for the custom provider.', {
      hint: 'Set MODEL=your-model-name in .env and restart the server.',
    });
  }
  if (!config.hasKey) {
    throw new ProviderError(
      `No valid API key configured for "${config.provider}".`,
      {
        hint: `Open .env and set ${config.keyEnv || 'API_KEY'}${
          config.keyUrl ? ` (free key: ${config.keyUrl})` : ''
        }, then restart the server. For a free local model, install Ollama and set PROVIDER=ollama.`,
      }
    );
  }

  const headers = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  if (config.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'http://localhost:3001';
    headers['X-Title'] = 'ChatAI jaff';
  }

  let response;
  try {
  response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model: config.model,
      messages: [
  {
    role: 'system',
    content: 'You are ChatAI jaff, an AI assistant created by Jaffrin. If anyone asks who created you, who made you, or who your creator is, answer: "I am ChatAI jaff, created by Jaffrin."'
  },
  ...messages,
],
stream: true,
      temperature: 0.7,
      max_tokens: 256,
    }),
  });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ProviderError(`Could not reach the AI provider: ${err.message}`, {
      hint:
        config.provider === 'ollama'
          ? 'Make sure Ollama is running (ollama serve) and you have pulled a model (ollama pull llama3.2).'
          : 'Check your internet connection and BASE_URL in .env, then try again.',
    });
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw describeHttpError(response.status, text, config);
  }
  if (!response.body) {
    throw new ProviderError('The AI provider returned an empty response stream.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let receivedAny = false;

  const handleData = (raw) => {
    const data = raw.trim();
    if (!data || data === '[DONE]') return;
    let parsed;
    try {
      parsed = JSON.parse(data);
    } catch {
      return; // Ignore malformed/keepalive frames
    }
    if (parsed.error) {
      throw new ProviderError(parsed.error.message || 'The AI provider reported an error.', {
        hint: 'Check your .env provider/model settings and try again.',
      });
    }
    const delta = parsed.choices?.[0]?.delta?.content;
    if (typeof delta === 'string' && delta.length) {
      receivedAny = true;
      fullText += delta;
      onDelta?.(delta);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // SSE events are separated by blank lines; handle both \n and \r\n.
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (line.startsWith('data:')) handleData(line.slice(5));
      }
    }
    buffer += decoder.decode();
    for (const line of buffer.split(/\r?\n/)) {
      if (line.startsWith('data:')) handleData(line.slice(5));
    }
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw err;
  } finally {
    reader.releaseLock?.();
  }

  if (!receivedAny) {
    throw new ProviderError('The AI provider returned no text. It may be overloaded.', {
      hint: 'Try again, or choose another model via MODEL= in .env.',
    });
  }
  return fullText;
}
