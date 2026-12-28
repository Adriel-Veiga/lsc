import { SYSTEM_PROMPT } from '../prompts/systemPrompt.js';

export class AiServiceError extends Error {
  constructor(message, { status = 502, code = 'AI_ERROR', cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'AiServiceError';
    this.status = status;
    this.code = code;
  }
}

export function createAiService({
  apiKey,
  model,
  apiUrl,
  timeoutMs,
  fetchImpl = globalThis.fetch,
}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('A fetch implementation is required');
  }

  return {
    async generateReply(messages) {
      if (!apiKey) {
        throw new AiServiceError('AI service is not configured', {
          status: 503,
          code: 'AI_NOT_CONFIGURED',
        });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchImpl(apiUrl, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model,
            max_tokens: 400,
            system: SYSTEM_PROMPT,
            messages,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new AiServiceError(`Upstream AI returned ${response.status}`, {
            status: 502,
            code: 'AI_UPSTREAM_ERROR',
          });
        }

        let data;
        try {
          data = await response.json();
        } catch (error) {
          throw new AiServiceError('AI service returned invalid JSON', {
            status: 502,
            code: 'AI_INVALID_RESPONSE',
            cause: error,
          });
        }

        const text = Array.isArray(data?.content)
          ? data.content
              .map((block) => (typeof block?.text === 'string' ? block.text : ''))
              .join('\n')
              .trim()
          : '';

        if (!text) {
          throw new AiServiceError('AI service returned an empty reply', {
            status: 502,
            code: 'AI_EMPTY_RESPONSE',
          });
        }

        return text;
      } catch (error) {
        if (error instanceof AiServiceError) {
          throw error;
        }

        if (error?.name === 'AbortError') {
          throw new AiServiceError('AI request timed out', {
            status: 504,
            code: 'AI_TIMEOUT',
            cause: error,
          });
        }

        throw new AiServiceError('Could not reach AI service', {
          status: 502,
          code: 'AI_CONNECTION_ERROR',
          cause: error,
        });
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
