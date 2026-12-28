import { AiServiceError } from '../services/ai.js';
import { ValidationError, validateChatPayload } from '../middleware/validateChat.js';

export class PayloadTooLargeError extends Error {
  constructor() {
    super('Request body is too large');
    this.name = 'PayloadTooLargeError';
    this.status = 413;
    this.code = 'PAYLOAD_TOO_LARGE';
  }
}

export class UnsupportedMediaTypeError extends Error {
  constructor() {
    super('Content-Type must be application/json');
    this.name = 'UnsupportedMediaTypeError';
    this.status = 415;
    this.code = 'UNSUPPORTED_MEDIA_TYPE';
  }
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const contentLength = Number(req.headers['content-length']);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      req.resume();
      reject(new PayloadTooLargeError());
      return;
    }

    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) {
        return;
      }

      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        settled = true;
        req.resume();
        reject(new PayloadTooLargeError());
        return;
      }

      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) {
        return;
      }
      settled = true;

      if (totalBytes === 0) {
        reject(new ValidationError('Request body is required'));
        return;
      }

      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (error) {
        reject(new ValidationError('Request body must be valid JSON'));
      }
    });

    req.on('error', (error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    });
  });
}

export function createChatHandler({ config, aiService, rateLimiter }) {
  return async function handleChat(req, res) {
    const clientIp = req.socket.remoteAddress ?? 'unknown';
    const rate = rateLimiter.consume(clientIp);

    if (!rate.allowed) {
      sendJson(
        res,
        429,
        { error: 'Muitas requisições. Aguarde um pouco e tente novamente.' },
        { 'retry-after': String(rate.retryAfterSeconds) },
      );
      return;
    }

    try {
      const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
      if (!contentType.startsWith('application/json')) {
        throw new UnsupportedMediaTypeError();
      }

      const payload = await readJsonBody(req, config.limits.maxBodyBytes);
      const parsed = validateChatPayload(payload, config.limits);
      const reply = await aiService.generateReply(parsed.messages);
      sendJson(res, 200, { reply });
    } catch (error) {
      if (error instanceof PayloadTooLargeError || error instanceof UnsupportedMediaTypeError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }

      if (error instanceof ValidationError) {
        sendJson(res, 400, { error: 'Mensagem inválida. Revise os dados e tente novamente.' });
        return;
      }

      if (error instanceof AiServiceError) {
        console.error('[chat] AI service error', { code: error.code, message: error.message });
        const status = error.code === 'AI_NOT_CONFIGURED' ? 503 : error.status;
        sendJson(res, status, {
          error:
            error.code === 'AI_NOT_CONFIGURED'
              ? 'Assistente temporariamente indisponível. Fale com a gente pelo WhatsApp.'
              : 'Não foi possível gerar a resposta agora. Tente novamente ou fale pelo WhatsApp.',
        });
        return;
      }

      console.error('[chat] Unexpected error', error);
      sendJson(res, 500, { error: 'Erro interno. Tente novamente em instantes.' });
    }
  };
}
