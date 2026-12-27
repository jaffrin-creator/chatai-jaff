import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

export const PROVIDER_PRESETS = {
  gemini: {
    label: 'Google Gemini (free tier)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    model: 'gemini-2.5-flash',
    keyEnv: 'GEMINI_API_KEY',
    keyUrl: 'https://aistudio.google.com/apikey',
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    keyEnv: 'OPENAI_API_KEY',
    keyUrl: 'https://platform.openai.com/api-keys',
  },
  groq: {
    label: 'Groq (free tier)',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    keyEnv: 'GROQ_API_KEY',
    keyUrl: 'https://console.groq.com/keys',
  },
  openrouter: {
    label: 'OpenRouter (free models)',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openrouter/free',
    keyEnv: 'OPENROUTER_API_KEY',
    keyUrl: 'https://openrouter.ai/keys',
  },
  ollama: {
    label: 'Ollama (local, free)',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.2',
    keyEnv: null,
    keyUrl: 'https://ollama.com/download',
  },
  custom: {
    label: 'Custom OpenAI-compatible API',
    baseUrl: '',
    model: '',
    keyEnv: 'API_KEY',
    keyUrl: null,
  },
};

const PLACEHOLDER_KEYS = new Set([
  '',
  'put_your_key_here',
  'your_api_key_here',
  'your-key-here',
  'replace_me',
  'changeme',
]);

export function isRealKey(key) {
  return Boolean(key) && !PLACEHOLDER_KEYS.has(key.trim().toLowerCase());
}

export function getConfig() {
  const provider = (process.env.PROVIDER || 'gemini').trim().toLowerCase();
  const preset = PROVIDER_PRESETS[provider] || PROVIDER_PRESETS.gemini;
  const resolvedProvider = PROVIDER_PRESETS[provider] ? provider : 'gemini';

  const baseUrl = (process.env.BASE_URL || preset.baseUrl || '').replace(/\/+$/, '');
  const model = process.env.MODEL || preset.model;
  const apiKey = process.env.API_KEY || (preset.keyEnv ? process.env[preset.keyEnv] : '');

  return {
    provider: resolvedProvider,
    label: preset.label,
    baseUrl,
    model,
    apiKey: isRealKey(apiKey) ? apiKey.trim() : '',
    keyEnv: preset.keyEnv,
    keyUrl: preset.keyUrl,
    hasKey: resolvedProvider === 'ollama' || isRealKey(apiKey),
    port: Number(process.env.PORT) || 3001,
    dbPath: process.env.DB_PATH
      ? path.resolve(ROOT_DIR, process.env.DB_PATH)
      : path.join(__dirname, 'data', 'chatai.db'),
    defaultAssistantName: process.env.ASSISTANT_NAME || 'ChatAI jaff',
    defaultSystemPrompt:
      process.env.SYSTEM_PROMPT ||
      'You are ChatAI jaff, a helpful, friendly, and highly capable AI assistant. ' +
        'Give clear, accurate, well-structured answers. Explain difficult topics simply, ' +
        'write clean code with brief explanations, and be honest when you are unsure.',
  };
}
