import { test } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/index.js';
import { GUIDES, GOOGLE_SITE_VERIFICATION, INDEXNOW_KEY, SITE, allUrls } from '../src/seo.js';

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

test('sitemap.xml lists all 37 indexed URLs (home, 5 tools, guides index and 30 guides)', async () => {
  assert.equal(SITE.lastmod, '2026-12-18');
  assert.equal(GUIDES.length, 30);
  assert.equal(allUrls().length, 37);

  const res = await get('/sitemap.xml');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /xml/);
  const xml = await res.text();
  for (const p of ['/', '/hts', '/sql', '/vibe', '/openapi', '/einvoice', '/guides', ...GUIDES.map((g) => `/guides/${g.slug}`)]) {
    assert.ok(xml.includes(`<loc>${BASE}${p}</loc>`), `missing ${p}`);
  }
  assert.equal((xml.match(/<url>/g) || []).length, 37);
});

test('tool pages get canonical, OG, google-site-verification, valid JSON-LD (FAQ + app) and visible FAQ', async () => {
  assert.equal(GOOGLE_SITE_VERIFICATION, 'hJl-S9krADDUff7QPmabvEhb82qbBSIusz-w1FPMbIY');
  for (const path of ['/', '/hts', '/sql', '/vibe', '/openapi', '/einvoice']) {
    const res = await get(path);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes(`<link rel="canonical" href="${BASE}${path}">`), `canonical ${path}`);
    assert.ok(html.includes(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}">`), `gsc meta ${path}`);
    assert.ok(html.includes('og:title'), `og ${path}`);
    assert.ok(html.includes('Frequently asked questions'), `faq ${path}`);
    assert.ok(html.includes('href="/guides"'), `guides nav ${path}`);
    assert.ok(html.includes('href="/openapi"'), `openapi nav ${path}`);
    assert.ok(html.includes('href="/einvoice"'), `einvoice nav ${path}`);
    const types = ldBlocks(html).map((o) => o['@type']);
    assert.ok(types.includes('FAQPage'), `FAQPage ${path}`);
    if (path !== '/') assert.ok(types.includes('WebApplication'), `WebApplication ${path}`);
    assert.equal((html.match(/<title>/g) || []).length, 1, `single title ${path}`);
  }
});

test('guides index and all 30 expected guide slugs render with TechArticle JSON-LD and tool link', async () => {
  const expectedSlugs = [
    'section-301-tariff-calculator-china-imports',
    'mpf-hmf-customs-fees-explained',
    'postgres-create-index-concurrently',
    'postgres-add-not-null-without-downtime',
    'supabase-rls-checklist',
    'verify-stripe-webhook-signature-nextjs',
    'factur-x-en16931-xml-validation-checklist',
    'peppol-bis-3-ubl-invoice-errors-explained',
    'germany-xrechnung-zugferd-b2b-einvoice-mandate',
    'openapi-breaking-changes-checklist-ci',
    'openapi-security-audit-missing-auth-schemes',
    'ieepa-tariff-refund-eligibility-check',
    'section-232-steel-aluminum-derivative-tariffs',
    'amazon-fba-china-import-landed-cost-formula',
    'postgres-alter-column-type-without-table-rewrite',
    'alembic-prisma-create-index-concurrently',
    'fix-exposed-supabase-service-role-key-nextjs',
    'protect-nextjs-ai-api-routes-from-credit-drain',
    'hts-chapter-85-electronics-lithium-battery-tariffs',
    'hts-chapter-73-steel-aluminum-section-232-calculator',
    'hts-chapter-94-furniture-lighting-china-tariffs',
    'hts-chapter-84-machinery-industrial-parts-tariffs',
    'belgium-peppol-bis-3-b2b-einvoice-mandate-2026',
    'france-factur-x-b2b-einvoice-mandate-2026',
    'en16931-br-co-15-vat-rounding-error-fix',
    'supabase-rls-using-true-vulnerability-fix',
    'creem-lemon-squeezy-webhook-hmac-verification-nextjs',
    'postgres-lock-timeout-prevent-migration-outages',
    'postgres-drop-index-concurrently-invalid-cleanup',
    'openapi-semver-major-minor-patch-rules',
  ];
  assert.deepEqual(GUIDES.map((g) => g.slug), expectedSlugs);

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

test('Google Search Console HTML file, IndexNow key file served, and API responses are noindex', async () => {
  const gsc = await get('/googlea2f8dfc458610f87.html');
  assert.equal(gsc.status, 200);
  assert.equal(await gsc.text(), 'google-site-verification: googlea2f8dfc458610f87.html');

  assert.equal(INDEXNOW_KEY, '7f3c9a1e5b2d4c8f9a6e0b1d3c5f7a92');
  const key = await get(`/${INDEXNOW_KEY}.txt`);
  assert.equal(key.status, 200);
  assert.equal(await key.text(), INDEXNOW_KEY);
  const health = await get('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await health.json()).status, 'ok');

  const headHts = await app.fetch(new Request(`${BASE}/hts`, { method: 'HEAD' }));
  assert.equal(headHts.status, 200);
  const headEinv = await app.fetch(new Request(`${BASE}/einvoice`, { method: 'HEAD' }));
  assert.equal(headEinv.status, 200);
  const headOpenApi = await app.fetch(new Request(`${BASE}/openapi.json`, { method: 'HEAD' }));
  assert.equal(headOpenApi.status, 200);
  assert.equal(headOpenApi.headers.get('x-robots-tag'), 'noindex');
});

test('POST APIs (/api/sql, /api/openapi, /api/einvoice) work through the wrapper with noindex', async () => {
  const res = await app.fetch(
    new Request(`${BASE}/api/sql`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sql: 'CREATE INDEX i ON t(c);' }) })
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  const data = await res.json();
  assert.ok(data.findings.some((f) => f.id === 'PG_INDEX_NO_CONCURRENTLY'));

  const oas = await app.fetch(
    new Request(`${BASE}/api/openapi`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        oldSpec: { openapi: '3.1.0', paths: {} },
        newSpec: { openapi: '3.1.0', paths: {} },
      }),
    })
  );
  assert.equal(oas.status, 200);
  assert.equal(oas.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await oas.json()).riskLevel, 'SAFE');

  const einv = await app.fetch(
    new Request(`${BASE}/api/einvoice`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ xml: '<PurchaseOrder><ID>1</ID></PurchaseOrder>' }),
    })
  );
  assert.equal(einv.status, 200);
  assert.equal(einv.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await einv.json()).syntax, 'UNKNOWN');
});