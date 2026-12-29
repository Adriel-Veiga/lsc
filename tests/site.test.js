import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildQuoteUrl,
  formatPhone,
  normalizePhoneDigits,
  validateQuoteFields,
} from '../public/assets/js/quote.js';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');
const indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
const privacyHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'privacidade.html'), 'utf8');
const stylesCss = fs.readFileSync(
  path.join(PUBLIC_DIR, 'assets/css/styles.css'),
  'utf8',
);
const revealJs = fs.readFileSync(
  path.join(PUBLIC_DIR, 'assets/js/reveal.js'),
  'utf8',
);
const pagesWorkflow = fs.readFileSync(
  path.resolve(PUBLIC_DIR, '../.github/workflows/pages.yml'),
  'utf8',
);

const ALLOWED_SERVICES = [
  'Projetos Elétricos e Hidráulicos',
  'Instalações Elétricas',
  'Instalações Hidráulicas',
  'Energia Solar',
  'Manutenção',
  'Suporte Técnico',
];

test('landing page keeps required section order', () => {
  const sectionIds = ['sobre', 'servicos', 'seguranca', 'horario', 'orcamento'];
  const positions = sectionIds.map((id) => indexHtml.indexOf(`id="${id}"`));

  positions.forEach((position) => {
    assert.ok(position >= 0, `seção ${sectionIds[positions.indexOf(position)]} ausente`);
  });

  for (let index = 1; index < positions.length; index += 1) {
    assert.ok(
      positions[index - 1] < positions[index],
      `seção ${sectionIds[index]} fora da ordem obrigatória`,
    );
  }
});

test('landing page has single primary WhatsApp CTA in header and two hero actions', () => {
  const headerMatch = indexHtml.match(/<header[\s\S]*?<\/header>/);
  assert.ok(headerMatch);
  const headerHtml = headerMatch[0];
  const headerNavLinks = ['#sobre', '#servicos', '#seguranca', '#horario', '#orcamento'];

  headerNavLinks.forEach((href) => {
    assert.match(headerHtml, new RegExp(`href="${href}"`));
  });

  const whatsappLinksInHeader = headerHtml.match(/https:\/\/wa\.me\/[^"']+/g) ?? [];
  assert.equal(whatsappLinksInHeader.length, 1);
  assert.match(headerHtml, />Falar no WhatsApp</);

  const heroMatch = indexHtml.match(/<section class="hero"[\s\S]*?<\/section>/);
  assert.ok(heroMatch);
  const heroHtml = heroMatch[0];
  const heroActions = heroHtml.match(/class="btn btn-[^"]+"/g) ?? [];
  assert.equal(heroActions.length, 2);
  assert.match(heroHtml, /href="#orcamento">Solicitar Orçamento</);
  assert.match(heroHtml, /href="#servicos">Conhecer Serviços</);
  assert.doesNotMatch(heroHtml, /wa\.me/);
  assert.match(heroHtml, /Energia e água com/);
});

test('landing page removes generic AI artifacts and floating WhatsApp button', () => {
  assert.doesNotMatch(indexHtml, /class="ticker/);
  assert.doesNotMatch(indexHtml, /Assistente Virtual/i);
  assert.doesNotMatch(indexHtml, /chat-panel|chat-launcher/);
  assert.doesNotMatch(indexHtml, /\/\/ nossos serviços/i);
  assert.doesNotMatch(indexHtml, /whatsapp-float/);
  assert.doesNotMatch(stylesCss, /\.whatsapp-float/);
  assert.equal(fs.existsSync(path.join(PUBLIC_DIR, 'assets/js/chat.js')), false);
  assert.equal((indexHtml.match(/wa\.me/g) ?? []).length, 1);
  assert.equal(fs.existsSync(path.resolve(PUBLIC_DIR, '../server.js')), false);
  assert.equal(fs.existsSync(path.resolve(PUBLIC_DIR, '../src')), false);
  assert.equal(fs.existsSync(path.resolve(PUBLIC_DIR, '../.env.example')), false);
});

test('service actions map to existing form options', () => {
  const actionValues = Array.from(
    indexHtml.matchAll(/data-service="([^"]+)"/g),
    (match) => match[1],
  );
  const optionValues = Array.from(
    indexHtml.matchAll(/<option value="([^"]+)">/g),
    (match) => match[1],
  ).filter(Boolean);

  assert.deepEqual(actionValues, ALLOWED_SERVICES);
  assert.deepEqual(optionValues, ALLOWED_SERVICES);
});

test('scroll reveal uses IntersectionObserver and respects reduced motion', () => {
  assert.match(revealJs, /IntersectionObserver/);
  assert.match(revealJs, /prefers-reduced-motion/);
  assert.match(stylesCss, /prefers-reduced-motion:\s*no-preference/);
  assert.match(stylesCss, /prefers-reduced-motion:\s*reduce/);
  assert.match(indexHtml, /data-reveal/);
});

test('quote form validates fields and builds formatted WhatsApp URL', () => {
  assert.equal(normalizePhoneDigits('(22) 98842-5377'), '22988425377');

  const invalid = validateQuoteFields(
    { name: 'A', phone: '123', service: '' },
    ALLOWED_SERVICES,
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.service);

  const valid = validateQuoteFields(
    { name: '  Maria Silva  ', phone: '(22) 98842-5377', service: 'Energia Solar' },
    ALLOWED_SERVICES,
  );
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.values, {
    name: 'Maria Silva',
    phone: '(22) 98842-5377',
    service: 'Energia Solar',
  });

  const url = buildQuoteUrl(valid.values);
  assert.match(url, /^https:\/\/wa\.me\/5522988425377\?text=/);
  const decodedMessage = decodeURIComponent(url.split('text=')[1]);
  assert.match(decodedMessage, /Maria Silva/);
  assert.match(decodedMessage, /\(22\) 98842-5377/);
  assert.match(decodedMessage, /Energia Solar/);

  const rawDigitsUrl = buildQuoteUrl({
    name: 'João',
    phone: '2234567890',
    service: 'Manutenção',
  });
  assert.match(decodeURIComponent(rawDigitsUrl), /\(22\) 3456-7890/);
  assert.equal(formatPhone('22988425377'), '(22) 98842-5377');
  assert.equal(formatPhone('123'), '123');

  const invalidChars = validateQuoteFields(
    { name: 'Maria', phone: '22abc98842', service: 'Manutenção' },
    ALLOWED_SERVICES,
  );
  assert.equal(invalidChars.valid, false);
  assert.ok(invalidChars.errors.phone);
});

test('GitHub Pages workflow tests and publishes public on main pushes', () => {
  assert.match(pagesWorkflow, /branches:\s*\n\s*-\s*main/);
  assert.match(pagesWorkflow, /workflow_dispatch:/);
  assert.match(pagesWorkflow, /pages:\s*write/);
  assert.match(pagesWorkflow, /id-token:\s*write/);
  assert.match(pagesWorkflow, /run:\s*npm test/);
  assert.match(pagesWorkflow, /uses:\s*actions\/upload-pages-artifact@/);
  assert.match(pagesWorkflow, /path:\s*public/);
  assert.match(pagesWorkflow, /uses:\s*actions\/deploy-pages@/);
});

test('privacy page explains no database storage and no chat mentions', () => {
  assert.match(privacyHtml, /não possui banco de dados/i);
  assert.match(privacyHtml, /WhatsApp/);
  assert.doesNotMatch(privacyHtml, /assistente virtual|inteligência artificial/i);
});
