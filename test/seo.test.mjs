import { test } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/index.js';
import { GUIDES, INDEXNOW_KEY, SITE } from '../src/seo.js';

const BASE = SITE.origin;
const get = (path) => app.fetch(new Request(`${BASE}${path}`));

function ldBlocks(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
}

test('robots.txt allows crawl, blocks /api/, points to sitemap', async () => {
  const res = await get('/robots.txt');
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /User-agent: \*/);
  assert.match(body, /Disallow: \/api\//);
  assert.ok(body.includes(`Sitemap: ${BASE}/sitemap.xml`));
});

test('sitemap.xml lists tools, guides index and every guide', async () => {
  const res = await get('/sitemap.xml');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /xml/);
  const xml = await res.text();
  for (const p of ['/', '/hts', '/sql', '/vibe', '/guides', ...GUIDES.map((g) => `/guides/${g.slug}`)]) {
    assert.ok(xml.includes(`<loc>${BASE}${p}</loc>`), `missing ${p}`);
  }
});

test('tool pages get canonical, OG, valid JSON-LD (FAQ + app) and visible FAQ', async () => {
  for (const path of ['/', '/hts', '/sql', '/vibe']) {
    const res = await get(path);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes(`<link rel="canonical" href="${BASE}${path}">`), `canonical ${path}`);
    assert.ok(html.includes('og:title'), `og ${path}`);
    assert.ok(html.includes('Frequently asked questions'), `faq ${path}`);
    assert.ok(html.includes('href="/guides"'), `guides nav ${path}`);
    const types = ldBlocks(html).map((o) => o['@type']);
    assert.ok(types.includes('FAQPage'), `FAQPage ${path}`);
    if (path !== '/') assert.ok(types.includes('WebApplication'), `WebApplication ${path}`);
    assert.equal((html.match(/<title>/g) || []).length, 1, `single title ${path}`);
  }
});

test('guides index and each guide render with TechArticle JSON-LD and tool link', async () => {
  const idx = await get('/guides');
  assert.equal(idx.status, 200);
  const idxHtml = await idx.text();
  for (const g of GUIDES) assert.ok(idxHtml.includes(`/guides/${g.slug}`));

  for (const g of GUIDES) {
    const res = await get(`/guides/${g.slug}`);
    assert.equal(res.status, 200, g.slug);
    const html = await res.text();
    assert.ok(html.includes(`<h1>`), g.slug);
    assert.ok(html.includes(`href="${g.tool}"`), `tool link ${g.slug}`);
    const types = ldBlocks(html).map((o) => o['@type']);
    assert.ok(types.includes('TechArticle'), `TechArticle ${g.slug}`);
  }
});

test('unknown guide falls through to 404, trailing slash redirects 301', async () => {
  const missing = await get('/guides/does-not-exist');
  assert.equal(missing.status, 404);
  const slash = await get('/hts/');
  assert.equal(slash.status, 301);
  assert.equal(slash.headers.get('location'), `${BASE}/hts`);
});

test('IndexNow key file served and API responses are noindex', async () => {
  const key = await get(`/${INDEXNOW_KEY}.txt`);
  assert.equal(key.status, 200);
  assert.equal(await key.text(), INDEXNOW_KEY);
  const health = await get('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await health.json()).status, 'ok');

  const headHts = await app.fetch(new Request(`${BASE}/hts`, { method: 'HEAD' }));
  assert.equal(headHts.status, 200);
  const headOpenApi = await app.fetch(new Request(`${BASE}/openapi.json`, { method: 'HEAD' }));
  assert.equal(headOpenApi.status, 200);
  assert.equal(headOpenApi.headers.get('x-robots-tag'), 'noindex');
});

test('POST APIs still work through the wrapper', async () => {
  const res = await app.fetch(
    new Request(`${BASE}/api/sql`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sql: 'CREATE INDEX i ON t(c);' }) })
  );
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.findings.some((f) => f.id === 'PG_INDEX_NO_CONCURRENTLY'));
});
