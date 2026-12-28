function parsePositiveInteger(value, fallback, name) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }

  return parsed;
}

export function loadConfig(env = process.env) {
  return {
    port: parsePositiveInteger(env.PORT, 3000, 'PORT'),
    anthropicApiKey: (env.ANTHROPIC_API_KEY ?? '').trim(),
    anthropicModel: (env.ANTHROPIC_MODEL ?? '').trim() || 'claude-3-5-haiku-latest',
    anthropicApiUrl:
      (env.ANTHROPIC_API_URL ?? '').trim() || 'https://api.anthropic.com/v1/messages',
    allowedOrigin: (env.ALLOWED_ORIGIN ?? '').trim(),
    limits: {
      maxBodyBytes: 32 * 1024,
      maxMessageLength: parsePositiveInteger(
        env.MAX_MESSAGE_LENGTH,
        1000,
        'MAX_MESSAGE_LENGTH',
      ),
      maxHistoryMessages: parsePositiveInteger(
        env.MAX_HISTORY_MESSAGES,
        10,
        'MAX_HISTORY_MESSAGES',
      ),
      rateLimitWindowMs: parsePositiveInteger(
        env.RATE_LIMIT_WINDOW_MS,
        60_000,
        'RATE_LIMIT_WINDOW_MS',
      ),
      rateLimitMaxRequests: parsePositiveInteger(
        env.RATE_LIMIT_MAX_REQUESTS,
        20,
        'RATE_LIMIT_MAX_REQUESTS',
      ),
      requestTimeoutMs: parsePositiveInteger(env.AI_TIMEOUT_MS, 25_000, 'AI_TIMEOUT_MS'),
    },
  };
}
