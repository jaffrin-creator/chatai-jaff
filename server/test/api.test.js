import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const srv = http.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });

const startMockProvider = () =>
  new Promise((resolve) => {
    let callCount = 0;
    const srv = http.createServer(async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk;
      const payload = JSON.parse(body || '{}');
      const lastUser = [...(payload.messages || [])].reverse().find((m) => m.role === 'user');
      const text = lastUser?.content || '';
      callCount += 1;

      if (text.includes('SIMULATE_401')) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Invalid API key' } }));
        return;
      }
      if (text.includes('SIMULATE_EMPTY')) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.end('data: [DONE]\n\n');
        return;
      }

      const pieces = callCount > 1
        ? ['Regenerated ', 'answer.']
        : ['Hello ', 'from ', 'the ', 'mock ', 'LLM!'];
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      for (const piece of pieces) {
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
    });
    srv.listen(0, '127.0.0.1', () => resolve({ server: srv, port: srv.address().port }));
  });

const waitForServer = async (url, tries = 60) => {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      /* not ready */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Server failed to start');
};

const parseSSE = (raw) => {
  const events = [];
  for (const block of raw.split(/\n\n/)) {
    let event = 'message';
    const data = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      if (line.startsWith('data:')) data.push(line.slice(5).trim());
    }
    if (data.length) events.push({ event, data: JSON.parse(data.join('\n')) });
  }
  return events;
};

let mock;
let proc;
let base;
let dbFile;

test.before(async () => {
  mock = await startMockProvider();
  const port = await getFreePort();
  base = `http://127.0.0.1:${port}`;
  dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chatai-test-')), 'test.db');

  proc = spawn(process.execPath, ['server/index.js'], {
    cwd: path.resolve(process.cwd(), '..'),
    env: {
      ...process.env,
      PORT: String(port),
      PROVIDER: 'custom',
      BASE_URL: `http://127.0.0.1:${mock.port}/v1`,
      MODEL: 'mock-model',
      API_KEY: 'test-key',
      DB_PATH: dbFile,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await waitForServer(`${base}/api/health`);
});

test.after(() => {
  proc?.kill();
  mock?.server.close();
});

test('health and settings expose safe config without API keys', async () => {
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.ready, true);
  assert.equal(health.model, 'mock-model');

  const settings = await (await fetch(`${base}/api/settings`)).json();
  assert.equal(settings.hasKey, true);
  assert.equal(settings.apiKey, undefined);
  assert.equal(settings.key, undefined);
  assert.equal(typeof settings.keyEnv, 'string');
  assert.equal(settings.assistantName, 'ChatAI jaff');

  const updated = await (
    await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assistantName: 'Test Buddy' }),
    })
  ).json();
  assert.equal(updated.assistantName, 'Test Buddy');
});

test('conversation CRUD and streaming chat with memory', async () => {
  const { conversation } = await (
    await fetch(`${base}/api/conversations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
  ).json();
  assert.equal(conversation.title, 'New chat');

  const chatRes = await fetch(`${base}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ conversationId: conversation.id, message: 'Hi there' }),
  });
  assert.equal(chatRes.status, 200);
  const events = parseSSE(await chatRes.text());
  assert.equal(events[0].event, 'meta');
  assert.equal(events.at(-1).event, 'done');
  const reply = events.filter((e) => e.event === 'delta').map((e) => e.data.content).join('');
  assert.equal(reply, 'Hello from the mock LLM!');
  assert.equal(events[0].data.conversation.title, 'Hi there');

  const detail = await (await fetch(`${base}/api/conversations/${conversation.id}`)).json();
  assert.equal(detail.messages.length, 2);
  assert.equal(detail.messages[0].role, 'user');
  assert.equal(detail.messages[1].content, 'Hello from the mock LLM!');

  // Regenerate replaces the last assistant reply
  const regenRes = await fetch(`${base}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ conversationId: conversation.id, regenerate: true }),
  });
  const regenEvents = parseSSE(await regenRes.text());
  const regenText = regenEvents.filter((e) => e.event === 'delta').map((e) => e.data.content).join('');
  assert.equal(regenText, 'Regenerated answer.');

  const afterRegen = await (await fetch(`${base}/api/conversations/${conversation.id}`)).json();
  assert.equal(afterRegen.messages.length, 2);
  assert.equal(afterRegen.messages[1].content, 'Regenerated answer.');

  // Rename, clear, delete
  const renamed = await (
    await fetch(`${base}/api/conversations/${conversation.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Renamed' }),
    })
  ).json();
  assert.equal(renamed.conversation.title, 'Renamed');

  await fetch(`${base}/api/conversations/${conversation.id}/messages`, { method: 'DELETE' });
  const cleared = await (await fetch(`${base}/api/conversations/${conversation.id}`)).json();
  assert.equal(cleared.messages.length, 0);

  const del = await fetch(`${base}/api/conversations/${conversation.id}`, { method: 'DELETE' });
  assert.equal(del.status, 200);
  assert.equal((await fetch(`${base}/api/conversations/${conversation.id}`)).status, 404);
});

test('provider failures produce helpful errors and no fake response', async () => {
  const res = await fetch(`${base}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'SIMULATE_401' }),
  });
  const events = parseSSE(await res.text());
  const error = events.find((e) => e.event === 'error');
  assert.ok(error, 'expected an error event');
  assert.match(error.data.message, /Authentication failed/);
  assert.match(error.data.hint, /API_KEY/);
  assert.equal(error.data.partial, false);

  const emptyRes = await fetch(`${base}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'SIMULATE_EMPTY' }),
  });
  const emptyEvents = parseSSE(await emptyRes.text());
  assert.ok(emptyEvents.find((e) => e.event === 'error'));
});
