import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadConfig } from './src/config.js';
import { createChatHandler } from './src/routes/chat.js';
import { createRateLimiter } from './src/middleware/rateLimit.js';
import { createAiService } from './src/services/ai.js';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PUBLIC_DIR = path.join(CURRENT_DIR, 'public');

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.xml', 'application/xml; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
]);

const STATIC_ALIASES = new Map([
  ['/', '/index.html'],
  ['/privacidade', '/privacidade.html'],
]);

function computeJsonLdHash(indexHtml) {
  const match = indexHtml.match(
    /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i,
  );
  if (!match) {
    return null;
  }

  return crypto.createHash('sha256').update(match[1], 'utf8').digest('base64');
}

function buildSecurityHeaders(jsonLdHash) {
  const scriptSources = ["'self'"];
  if (jsonLdHash) {
    scriptSources.push(`'sha256-${jsonLdHash}'`);
  }

  return {
    'content-security-policy': [
      "default-src 'self'",
      `script-src ${scriptSources.join(' ')}`,
      "style-src 'self'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()',
    'cross-origin-opener-policy': 'same-origin',
  };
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

function sendMethodNotAllowed(res, allow) {
  sendJson(
    res,
    405,
    { error: 'Método não permitido.' },
    { allow },
  );
}

function resolveStaticPath(publicDir, pathname) {
  const relativePath = STATIC_ALIASES.get(pathname) ?? pathname;
  const resolved = path.resolve(publicDir, `.${relativePath}`);
  const rootWithSeparator = `${publicDir}${path.sep}`;

  if (resolved !== publicDir && !resolved.startsWith(rootWithSeparator)) {
    return null;
  }

  return resolved;
}

async function serveStatic(req, res, publicDir, pathname) {
  const filePath = resolveStaticPath(publicDir, pathname);
  if (!filePath) {
    sendJson(res, 403, { error: 'Acesso negado.' });
    return;
  }

  let fileStat;
  try {
    fileStat = await fsp.stat(filePath);
  } catch (error) {
    if (error?.code === 'ENOENT') {
      sendJson(res, 404, { error: 'Página não encontrada.' });
      return;
    }
    throw error;
  }

  if (!fileStat.isFile()) {
    sendJson(res, 404, { error: 'Página não encontrada.' });
    return;
  }

  const extension = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES.get(extension) ?? 'application/octet-stream';
  const isHtml = extension === '.html';
  const cacheControl = isHtml
    ? 'no-cache'
    : 'public, max-age=3600';

  res.writeHead(200, {
    'content-type': contentType,
    'content-length': fileStat.size,
    'cache-control': cacheControl,
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  fs.createReadStream(filePath)
    .on('error', (error) => {
      console.error('[static] Stream error', error);
      res.destroy(error);
    })
    .pipe(res);
}

export function createApp({
  config,
  aiService,
  rateLimiter,
  publicDir = DEFAULT_PUBLIC_DIR,
}) {
  const resolvedPublicDir = path.resolve(publicDir);
  const indexHtml = fs.readFileSync(path.join(resolvedPublicDir, 'index.html'), 'utf8');
  const securityHeaders = buildSecurityHeaders(computeJsonLdHash(indexHtml));
  const handleChat = createChatHandler({ config, aiService, rateLimiter });

  return http.createServer(async (req, res) => {
    for (const [headerName, headerValue] of Object.entries(securityHeaders)) {
      res.setHeader(headerName, headerValue);
    }

    try {
      const requestUrl = new URL(req.url ?? '/', 'http://localhost');
      let pathname;
      try {
        pathname = decodeURIComponent(requestUrl.pathname);
      } catch (error) {
        sendJson(res, 400, { error: 'URL inválida.' });
        return;
      }

      if (pathname === '/empresa.html' || pathname === '/empresa') {
        res.writeHead(301, { location: '/' });
        res.end();
        return;
      }

      if (pathname === '/api/chat') {
        if (req.method !== 'POST') {
          sendMethodNotAllowed(res, 'POST');
          return;
        }

        const requestOrigin = req.headers.origin;
        if (
          config.allowedOrigin &&
          requestOrigin &&
          requestOrigin !== config.allowedOrigin
        ) {
          sendJson(res, 403, { error: 'Origem não permitida.' });
          return;
        }

        await handleChat(req, res);
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendMethodNotAllowed(res, 'GET, HEAD');
        return;
      }

      await serveStatic(req, res, resolvedPublicDir, pathname);
    } catch (error) {
      console.error('[server] Request error', error);
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Erro interno. Tente novamente em instantes.' });
      } else {
        res.destroy();
      }
    }
  });
}

const isMainModule =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMainModule) {
  const config = loadConfig();
  const aiService = createAiService({
    apiKey: config.anthropicApiKey,
    model: config.anthropicModel,
    apiUrl: config.anthropicApiUrl,
    timeoutMs: config.limits.requestTimeoutMs,
  });
  const rateLimiter = createRateLimiter({
    windowMs: config.limits.rateLimitWindowMs,
    maxRequests: config.limits.rateLimitMaxRequests,
  });

  const server = createApp({ config, aiService, rateLimiter });
  server.listen(config.port, () => {
    console.log(`LSC Power Solutions disponível em http://localhost:${config.port}`);
    if (!config.anthropicApiKey) {
      console.warn('ANTHROPIC_API_KEY não configurada: /api/chat responderá 503.');
    }
  });
}
