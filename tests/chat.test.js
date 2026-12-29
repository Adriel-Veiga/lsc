import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config.js';
import { createRateLimiter } from '../src/middleware/rateLimit.js';
import { validateChatPayload, ValidationError } from '../src/middleware/validateChat.js';
import { SYSTEM_PROMPT } from '../src/prompts/systemPrompt.js';
import { AiServiceError, createAiService } from '../src/services/ai.js';
import { createApp } from '../server.js';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');

function buildConfig(overrides = {}) {
  return loadConfig({
    PORT: '3000',
    MAX_MESSAGE_LENGTH: '200',
    MAX_HISTORY_MESSAGES: '2',
    RATE_LIMIT_WINDOW_MS: '60000',
    RATE_LIMIT_MAX_REQUESTS: '10',
    AI_TIMEOUT_MS: '1000',
    ...overrides,
  });
}

async function startTestServer(t, { aiService, rateLimiter, config = buildConfig() } = {}) {
  const server = createApp({
    config,
    aiService: aiService ?? {
      async generateReply() {
        return 'Resposta de teste';
      },
    },
    rateLimiter:
      rateLimiter ?? createRateLimiter({ windowMs: 60_000, maxRequests: 10 }),
    publicDir: PUBLIC_DIR,
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  t.after(
    () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  );

  return `http://127.0.0.1:${port}`;
}

test('validateChatPayload accepts valid message and alternating history', () => {
  const config = buildConfig();
  const result = validateChatPayload(
    {
      message: '  Preciso de orçamento  ',
      history: [
        { role: 'user', content: 'Oi' },
        { role: 'assistant', content: 'Olá!' },
      ],
    },
    config.limits,
  );

  assert.equal(result.message, 'Preciso de orçamento');
  assert.deepEqual(result.messages, [
    { role: 'user', content: 'Oi' },
    { role: 'assistant', content: 'Olá!' },
    { role: 'user', content: 'Preciso de orçamento' },
  ]);
});

test('validateChatPayload rejects invalid inputs', async (t) => {
  const config = buildConfig();

  const invalidCases = [
    { name: 'non-object body', payload: null },
    { name: 'empty message', payload: { message: '   ' } },
    { name: 'non-string message', payload: { message: 123 } },
    { name: 'too long message', payload: { message: 'a'.repeat(201) } },
    { name: 'history not array', payload: { message: 'oi', history: 'x' } },
    { name: 'history too long', payload: { message: 'oi', history: new Array(3).fill({ role: 'user', content: 'x' }) } },
    { name: 'invalid role', payload: { message: 'oi', history: [{ role: 'system', content: 'x' }] } },
    { name: 'history starting with assistant', payload: { message: 'oi', history: [{ role: 'assistant', content: 'x' }] } },
    { name: 'history ending with user', payload: { message: 'oi', history: [{ role: 'user', content: 'x' }] } },
    { name: 'non-alternating history', payload: { message: 'oi', history: [{ role: 'assistant', content: 'x' }, { role: 'assistant', content: 'y' }] } },
  ];

  for (const { name, payload } of invalidCases) {
    await t.test(name, () => {
      assert.throws(
        () => validateChatPayload(payload, config.limits),
        ValidationError,
      );
    });
  }
});

test('rate limiter blocks after limit and resets after window', () => {
  let currentTime = 0;
  const limiter = createRateLimiter({
    windowMs: 1000,
    maxRequests: 2,
    now: () => currentTime,
  });

  assert.equal(limiter.consume('1.2.3.4').allowed, true);
  assert.equal(limiter.consume('1.2.3.4').allowed, true);
  const blocked = limiter.consume('1.2.3.4');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 1);
  assert.equal(limiter.consume('5.6.7.8').allowed, true);

  currentTime = 1000;
  assert.equal(limiter.consume('1.2.3.4').allowed, true);
});

test('AI service sends system prompt and parses reply', async () => {
  let capturedRequest;
  const service = createAiService({
    apiKey: 'test-key',
    model: 'test-model',
    apiUrl: 'https://example.test/messages',
    timeoutMs: 1000,
    fetchImpl: async (url, init) => {
      capturedRequest = { url, init, body: JSON.parse(init.body) };
      return new Response(
        JSON.stringify({
          content: [
            { type: 'text', text: ' Olá' },
            { type: 'text', text: 'mundo ' },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
  });

  const reply = await service.generateReply([{ role: 'user', content: 'Oi' }]);

  assert.equal(reply, 'Olá\nmundo');
  assert.equal(capturedRequest.url, 'https://example.test/messages');
  assert.equal(capturedRequest.body.system, SYSTEM_PROMPT);
  assert.equal(capturedRequest.body.model, 'test-model');
  assert.equal(capturedRequest.init.headers['x-api-key'], 'test-key');
});

test('AI service reports configuration, upstream, empty and timeout errors', async () => {
  const missingKey = createAiService({
    apiKey: '',
    model: 'test-model',
    apiUrl: 'https://example.test/messages',
    timeoutMs: 1000,
    fetchImpl: async () => new Response('{}'),
  });
  await assert.rejects(
    missingKey.generateReply([{ role: 'user', content: 'Oi' }]),
    (error) => error instanceof AiServiceError && error.code === 'AI_NOT_CONFIGURED',
  );

  const upstreamError = createAiService({
    apiKey: 'key',
    model: 'model',
    apiUrl: 'https://example.test/messages',
    timeoutMs: 1000,
    fetchImpl: async () => new Response('erro', { status: 500 }),
  });
  await assert.rejects(
    upstreamError.generateReply([{ role: 'user', content: 'Oi' }]),
    (error) => error instanceof AiServiceError && error.code === 'AI_UPSTREAM_ERROR',
  );

  const emptyReply = createAiService({
    apiKey: 'key',
    model: 'model',
    apiUrl: 'https://example.test/messages',
    timeoutMs: 1000,
    fetchImpl: async () =>
      new Response(JSON.stringify({ content: [] }), { status: 200 }),
  });
  await assert.rejects(
    emptyReply.generateReply([{ role: 'user', content: 'Oi' }]),
    (error) => error instanceof AiServiceError && error.code === 'AI_EMPTY_RESPONSE',
  );

  const timeoutService = createAiService({
    apiKey: 'key',
    model: 'model',
    apiUrl: 'https://example.test/messages',
    timeoutMs: 5,
    fetchImpl: (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const abortError = new Error('aborted');
          abortError.name = 'AbortError';
          reject(abortError);
        });
      }),
  });
  await assert.rejects(
    timeoutService.generateReply([{ role: 'user', content: 'Oi' }]),
    (error) => error instanceof AiServiceError && error.code === 'AI_TIMEOUT',
  );
});

test('POST /api/chat returns reply and validates payload', async (t) => {
  let receivedMessages;
  const baseUrl = await startTestServer(t, {
    aiService: {
      async generateReply(messages) {
        receivedMessages = messages;
        return 'Pode chamar no WhatsApp!';
      },
    },
  });

  const validResponse = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: 'Olá',
      history: [
        { role: 'user', content: 'Oi' },
        { role: 'assistant', content: 'Olá!' },
      ],
    }),
  });

  assert.equal(validResponse.status, 200);
  assert.deepEqual(await validResponse.json(), { reply: 'Pode chamar no WhatsApp!' });
  assert.deepEqual(receivedMessages, [
    { role: 'user', content: 'Oi' },
    { role: 'assistant', content: 'Olá!' },
    { role: 'user', content: 'Olá' },
  ]);

  const invalidResponse = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: '' }),
  });
  assert.equal(invalidResponse.status, 400);

  const wrongTypeResponse = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: 'oi',
  });
  assert.equal(wrongTypeResponse.status, 415);

  const wrongMethodResponse = await fetch(`${baseUrl}/api/chat`);
  assert.equal(wrongMethodResponse.status, 405);
  assert.equal(wrongMethodResponse.headers.get('allow'), 'POST');
});

test('POST /api/chat rate limits repeated requests', async (t) => {
  const config = buildConfig({ RATE_LIMIT_MAX_REQUESTS: '1' });
  const baseUrl = await startTestServer(t, {
    config,
    rateLimiter: createRateLimiter({ windowMs: 60_000, maxRequests: 1 }),
  });

  const send = () =>
    fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'Olá' }),
    });

  const first = await send();
  assert.equal(first.status, 200);

  const second = await send();
  assert.equal(second.status, 429);
  assert.equal(second.headers.get('retry-after'), '60');
});

test('static routes serve HTML with security headers and redirect legacy URL', async (t) => {
  const baseUrl = await startTestServer(t);

  const homeResponse = await fetch(`${baseUrl}/`);
  const html = await homeResponse.text();
  assert.equal(homeResponse.status, 200);
  assert.match(homeResponse.headers.get('content-type'), /text\/html/);
  assert.match(homeResponse.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(homeResponse.headers.get('content-security-policy'), /sha256-/);
  assert.equal(homeResponse.headers.get('x-content-type-options'), 'nosniff');
  assert.match(html, /\.\/assets\/css\/styles\.css/);
  assert.doesNotMatch(html, /(?:href|src)="\/assets\//);
  assert.doesNotMatch(html, /href="\/privacidade\.html"/);
  assert.doesNotMatch(html, /onclick=/);
  assert.doesNotMatch(html, /<style/);

  const privacyResponse = await fetch(`${baseUrl}/privacidade.html`);
  const privacyHtml = await privacyResponse.text();
  assert.equal(privacyResponse.status, 200);
  assert.match(privacyHtml, /\.\/assets\/css\/styles\.css/);
  assert.doesNotMatch(privacyHtml, /href="\/assets\//);

  const legacyResponse = await fetch(`${baseUrl}/empresa.html`, { redirect: 'manual' });
  assert.equal(legacyResponse.status, 301);
  assert.equal(legacyResponse.headers.get('location'), '/');

  const missingResponse = await fetch(`${baseUrl}/nao-existe`);
  assert.equal(missingResponse.status, 404);
});
