import test from 'node:test';
import assert from 'node:assert/strict';
import { calcUsHtsDuty, auditSqlMigration, auditVibeCode } from '../src/engines.js';
import worker from '../src/worker.js';

const BASE = 'https://pricegate-tools.workers.dev';

// ---------------------------------------------------------------------------
// 1. Engine Unit Tests
// ---------------------------------------------------------------------------

test('calcUsHtsDuty: stacks MFN + Sec 301 + MPF + HMF + IEEPA flag for CN ocean shipment', () => {
  const res = calcUsHtsDuty({
    htsCode: '8507.60.0020',
    originCountry: 'CN',
    customsValue: 25000,
    transportMode: 'ocean',
    entryDate: '2026-01-15',
  });

  assert.equal(res.originCountry, 'CN');
  assert.equal(res.components.baseMfn.ratePct, 2.1);
  assert.equal(res.components.baseMfn.amount, 525);
  assert.equal(res.components.section301.ratePct, 25);
  assert.equal(res.components.section301.amount, 6250);
  assert.equal(res.components.section232.ratePct, 0);
  assert.equal(res.components.mpf.amount, 86.6);
  assert.equal(res.components.hmf.amount, 31.25);
  assert.equal(res.totalDutyAndFees, 6892.85);
  assert.equal(res.totalLandedCost, 31892.85);
  assert.equal(res.ieepaRefundEligible, true);
});

test('calcUsHtsDuty: applies Sec 232 for steel, MPF floor/cap, zero HMF for air, and non-IEEPA date', () => {
  const steelAir = calcUsHtsDuty({
    htsCode: '7308.90.9590',
    originCountry: 'CN',
    customsValue: 1000,
    transportMode: 'air',
    entryDate: '2024-05-01',
  });
  assert.equal(steelAir.components.section232.ratePct, 25);
  assert.equal(steelAir.components.section301.ratePct, 25);
  assert.equal(steelAir.components.mpf.amount, 32.71); // floor
  assert.equal(steelAir.components.hmf.amount, 0); // air
  assert.equal(steelAir.ieepaRefundEligible, false);

  const highValue = calcUsHtsDuty({
    htsCode: '8471.30.0100',
    originCountry: 'VN',
    customsValue: 500000,
    transportMode: 'ocean',
    entryDate: '2025-05-10',
  });
  assert.equal(highValue.components.mpf.amount, 634.62); // cap
  assert.equal(highValue.components.section301.amount, 0);
  assert.equal(highValue.ieepaRefundEligible, true); // reciprocal Apr 2025+
});

test('auditSqlMigration: detects all 6 lock/destructive categories and generates safe rewrites', () => {
  const unsafeSql = `
    CREATE INDEX idx_orders_user ON orders(user_id);
    DROP INDEX idx_old_orders;
    ALTER TABLE users ALTER COLUMN phone TYPE varchar(32);
    ALTER TABLE invoices ADD COLUMN tax_id text NOT NULL;
    DROP TABLE legacy_logs;
    UPDATE orders SET status = 'archived';
    DELETE FROM sessions;
  `;

  const res = auditSqlMigration(unsafeSql);
  assert.equal(res.riskLevel, 'CRITICAL');
  assert.equal(res.riskScore, 100);

  const ids = new Set(res.findings.map((f) => f.id));
  assert.ok(ids.has('PG_INDEX_NO_CONCURRENTLY'));
  assert.ok(ids.has('PG_DROP_INDEX_NO_CONCURRENTLY'));
  assert.ok(ids.has('PG_ALTER_COLUMN_TYPE'));
  assert.ok(ids.has('PG_ADD_NOT_NULL_NO_DEFAULT'));
  assert.ok(ids.has('PG_DESTRUCTIVE_DROP_TRUNCATE'));
  assert.ok(ids.has('PG_UNBOUNDED_WRITE'));
  assert.match(res.safeMigrationSql, /CREATE INDEX CONCURRENTLY/);
  assert.match(res.safeMigrationSql, /DROP INDEX CONCURRENTLY/);
  assert.match(res.safeMigrationSql, /NOT VALID/);
  assert.match(res.safeMigrationSql, /ctid IN \(SELECT ctid FROM batch\)/);
});

test('auditSqlMigration: marks safe zero-downtime migration as SAFE', () => {
  const safeSql = `
    CREATE INDEX CONCURRENTLY idx_orders_created ON orders(created_at);
    ALTER TABLE users ADD COLUMN role text NOT NULL DEFAULT 'member';
    UPDATE orders SET status = 'done' WHERE id = 42;
  `;
  const res = auditSqlMigration(safeSql);
  assert.equal(res.riskLevel, 'SAFE');
  assert.equal(res.findingCount, 0);
});

test('auditVibeCode: detects RLS, service_role, unverified webhook, hardcoded secret, and unauth AI route', () => {
  const vulnerableCode = `
    'use client';
    CREATE TABLE secrets_tbl (id uuid primary key);
    ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
    CREATE POLICY "all" ON profiles FOR SELECT USING (true);
    const key = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY;
    const openaiKey = "sk-proj-1234567890abcdefghijklmnop";
    export async function POST(req) {
      const ev = await req.json();
      if (ev.type === 'checkout.session.completed') {
        // stripe webhook handler without signature verify
        await openai.chat.completions.create({ model: 'gpt-4o', messages: [] });
      }
    }
  `;

  const res = auditVibeCode(vulnerableCode, 'app/api/stripe-webhook/route.tsx');
  assert.equal(res.riskLevel, 'CRITICAL');
  assert.equal(res.score, 0);

  const ids = new Set(res.findings.map((f) => f.id));
  assert.ok(ids.has('SUPABASE_RLS_DISABLED'));
  assert.ok(ids.has('SUPABASE_RLS_MISSING'));
  assert.ok(ids.has('SUPABASE_RLS_PERMISSIVE'));
  assert.ok(ids.has('SUPABASE_SERVICE_ROLE_EXPOSED'));
  assert.ok(ids.has('WEBHOOK_NO_SIGNATURE_VERIFY'));
  assert.ok(ids.has('HARDCODED_SECRET'));
  assert.ok(ids.has('UNAUTH_AI_ROUTE'));
  assert.match(res.cursorFixPrompt, /SUPABASE_RLS_DISABLED/);
  assert.match(res.cursorFixPrompt, /WEBHOOK_NO_SIGNATURE_VERIFY/);
});

test('auditVibeCode: marks properly secured code as SAFE with score 100', () => {
  const cleanCode = `
    CREATE TABLE items (id uuid primary key, user_id uuid);
    ALTER TABLE items ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "owner" ON items FOR SELECT USING (auth.uid() = user_id);
    export async function POST(req) {
      const user = await supabase.auth.getUser();
      const raw = await req.text();
      const event = stripe.webhooks.constructEvent(raw, req.headers.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET);
      if (user) await openai.chat.completions.create({ model: 'gpt-4o-mini', messages: [] });
      return Response.json({ ok: true, id: event.id });
    }
  `;
  const res = auditVibeCode(cleanCode, 'app/api/webhook/route.ts');
  assert.equal(res.riskLevel, 'SAFE');
  assert.equal(res.score, 100);
  assert.equal(res.findingCount, 0);
});

// ---------------------------------------------------------------------------
// 2. Cloudflare Worker Route Integration Tests
// ---------------------------------------------------------------------------

test('Worker HTML routes: /, /hts, /sql, /vibe return 200 SEO HTML', async () => {
  for (const [path, expectedText] of [
    ['/', 'Apify Actors'],
    ['/', 'leijiexura.gumroad.com/l/'],
    ['/hts', 'US HTS Tariff'],
    ['/sql', 'PostgreSQL Migration Lock-Risk Checker'],
    ['/vibe', 'Vibe-Coded App Security'],
  ]) {
    const res = await worker.fetch(new Request(`${BASE}${path}`));
    assert.equal(res.status, 200, `Expected 200 for ${path}`);
    assert.match(res.headers.get('content-type') || '', /text\/html/);
    const html = await res.text();
    assert.ok(html.includes(expectedText), `Expected "${expectedText}" in ${path}`);
  }
});

test('Worker GET /api/health and /openapi.json and OPTIONS CORS', async () => {
  const healthRes = await worker.fetch(new Request(`${BASE}/api/health`));
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.headers.get('access-control-allow-origin'), '*');
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');
  assert.equal(health.service, 'pricegate-tools');

  const specRes = await worker.fetch(new Request(`${BASE}/openapi.json`));
  assert.equal(specRes.status, 200);
  const spec = await specRes.json();
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/api/hts']);
  assert.ok(spec.paths['/api/sql']);
  assert.ok(spec.paths['/api/vibe']);
  assert.ok(spec.paths['/api/health']);

  const optRes = await worker.fetch(new Request(`${BASE}/api/hts`, { method: 'OPTIONS' }));
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get('access-control-allow-origin'), '*');
});

test('Worker POST /api/hts, /api/sql, /api/vibe return deterministic JSON', async () => {
  const htsRes = await worker.fetch(
    new Request(`${BASE}/api/hts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ htsCode: '8507.60.0020', originCountry: 'CN', customsValue: 10000 }),
    })
  );
  assert.equal(htsRes.status, 200);
  const htsJson = await htsRes.json();
  assert.equal(htsJson.components.section301.ratePct, 25);
  assert.equal(htsJson.ieepaRefundEligible, true);

  const sqlRes = await worker.fetch(
    new Request(`${BASE}/api/sql`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sql: 'CREATE INDEX idx_a ON t(a);' }),
    })
  );
  assert.equal(sqlRes.status, 200);
  const sqlJson = await sqlRes.json();
  assert.equal(sqlJson.riskLevel, 'CRITICAL');
  assert.match(sqlJson.safeMigrationSql, /CONCURRENTLY/);

  const vibeRes = await worker.fetch(
    new Request(`${BASE}/api/vibe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        filename: 'migration.sql',
        code: 'ALTER TABLE users DISABLE ROW LEVEL SECURITY;',
      }),
    })
  );
  assert.equal(vibeRes.status, 200);
  const vibeJson = await vibeRes.json();
  assert.equal(vibeJson.riskLevel, 'CRITICAL');
  assert.ok(vibeJson.cursorFixPrompt.length > 20);
});

test('Worker error handling: 400 invalid JSON, 405 wrong method, 404 unknown route', async () => {
  const badJson = await worker.fetch(
    new Request(`${BASE}/api/hts`, { method: 'POST', body: '{bad' })
  );
  assert.equal(badJson.status, 400);

  const wrongMethod = await worker.fetch(new Request(`${BASE}/api/sql`, { method: 'GET' }));
  assert.equal(wrongMethod.status, 405);

  const notFound = await worker.fetch(new Request(`${BASE}/does-not-exist`));
  assert.equal(notFound.status, 404);
});
