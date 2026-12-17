import test from 'node:test';
import assert from 'node:assert/strict';
import { calcUsHtsDuty, auditSqlMigration, auditVibeCode, auditOpenApiDiff, validateEuEInvoice } from '../src/engines.js';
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

const BASELINE_OAS = {
  openapi: '3.1.0',
  info: { title: 'Billing API', version: '1.0.0' },
  servers: [{ url: 'https://api.example.com' }],
  security: [{ bearerAuth: [] }],
  paths: {
    '/v1/invoices': {
      get: {
        parameters: [{ name: 'page', in: 'query', required: false }],
        responses: {
          '200': {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['id', 'amount'],
                  properties: { id: { type: 'string' }, amount: { type: 'number' } },
                },
              },
            },
          },
        },
      },
      post: {
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['customerId'],
                properties: { customerId: { type: 'string' } },
              },
            },
          },
        },
        responses: { '201': { description: 'Created' } },
      },
    },
    '/v1/invoices/{id}': {
      delete: { responses: { '204': { description: 'Deleted' } } },
    },
  },
};

test('auditOpenApiDiff: detects all 6 breaking & security finding types and accepts JSON strings', () => {
  const candidate = {
    openapi: '3.1.0',
    info: { title: 'Billing API', version: '2.0.0' },
    servers: [{ url: 'http://api.example.com' }],
    security: [{ bearerAuth: [] }],
    paths: {
      '/v1/invoices': {
        get: {
          parameters: [
            { name: 'page', in: 'query', required: false },
            { name: 'orgId', in: 'query', required: true },
          ],
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['id', 'amount'],
                    properties: { id: { type: 'string' }, amount: { type: 'string' } },
                  },
                },
              },
            },
          },
        },
        post: {
          security: [],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['customerId', 'currency'],
                  properties: { customerId: { type: 'string' }, currency: { type: 'string' } },
                },
              },
            },
          },
          responses: { '201': { description: 'Created' } },
        },
      },
    },
  };

  const res = auditOpenApiDiff({
    oldSpec: JSON.stringify(BASELINE_OAS),
    newSpec: JSON.stringify(candidate),
  });

  assert.equal(res.riskLevel, 'CRITICAL');
  assert.ok(res.breakingCount >= 4);
  assert.equal(res.securityCount, 2);
  assert.equal(res.findingCount, res.breakingCount + res.securityCount);
  assert.match(res.ciGateCommand, /openapi-breaking-diff-gate-action/);

  const ids = new Set(res.findings.map((f) => f.id));
  assert.ok(ids.has('OPENAPI_ENDPOINT_REMOVED'));
  assert.ok(ids.has('OPENAPI_REQUIRED_PARAM_ADDED'));
  assert.ok(ids.has('OPENAPI_REQUIRED_BODY_PROP_ADDED'));
  assert.ok(ids.has('OPENAPI_RESPONSE_STATUS_REMOVED'));
  assert.ok(ids.has('OPENAPI_AUTH_REMOVED_OR_MISSING'));
  assert.ok(ids.has('OPENAPI_INSECURE_SERVER_URL'));
});

test('auditOpenApiDiff: marks additive backward-compatible spec as SAFE and validates inputs', () => {
  const safeNext = structuredClone(BASELINE_OAS);
  safeNext.paths['/v1/invoices'].get.parameters.push({ name: 'filter', in: 'query', required: false });
  safeNext.paths['/v1/invoices'].get.responses['200'].content['application/json'].schema.properties.currency = { type: 'string' };

  const res = auditOpenApiDiff({ oldSpec: BASELINE_OAS, newSpec: safeNext });
  assert.equal(res.riskLevel, 'SAFE');
  assert.equal(res.breakingCount, 0);
  assert.equal(res.securityCount, 0);
  assert.equal(res.findingCount, 0);

  assert.throws(
    () => auditOpenApiDiff({ oldSpec: '{bad json', newSpec: BASELINE_OAS }),
    /Provide valid OpenAPI 3\.x JSON in both oldSpec and newSpec/
  );

  // Localhost http:// is allowed; wildcard host and unauth mutating route are flagged
  const unauthMutating = {
    openapi: '3.1.0',
    servers: [{ url: 'http://localhost:8787' }, { url: 'https://*.example.com' }],
    paths: {
      '/v1/items': {
        patch: { responses: { '200': { description: 'Updated' } } },
      },
    },
  };
  const mutRes = auditOpenApiDiff({ oldSpec: { openapi: '3.1.0', paths: {} }, newSpec: unauthMutating });
  assert.equal(mutRes.riskLevel, 'HIGH');
  assert.equal(mutRes.securityCount, 2);
  assert.ok(mutRes.findings.some((f) => f.id === 'OPENAPI_AUTH_REMOVED_OR_MISSING' && f.method === 'PATCH'));
  assert.ok(mutRes.findings.some((f) => f.id === 'OPENAPI_INSECURE_SERVER_URL' && f.path === 'https://*.example.com'));
});

const VALID_PEPPOL_UBL = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>INV-2026-1042</cbc:ID>
  <cbc:IssueDate>2026-12-18</cbc:IssueDate>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>DE123456789</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>PriceGate Trading GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyLegalEntity><cbc:RegistrationName>Nordic Buyer AB</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal><cbc:TaxAmount currencyID="EUR">190.00</cbc:TaxAmount></cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">1000.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">1190.00</cbc:TaxInclusiveAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">10</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
</Invoice>`;

const VALID_FACTURX_CII = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
                          xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
                          xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>FX-2026-8801</ram:ID>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261218</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty>
        <ram:Name>PriceGate France SAS</ram:Name>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR12345678901</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty><ram:Name>Rheinland Manufacturing GmbH</ram:Name></ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>500.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>500.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">100.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>600.00</ram:GrandTotalAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

test('validateEuEInvoice: validates both Peppol UBL 2.1 and Factur-X UN/CEFACT CII as SAFE', () => {
  const ubl = validateEuEInvoice({ xml: VALID_PEPPOL_UBL });
  assert.equal(ubl.valid, true);
  assert.equal(ubl.riskLevel, 'SAFE');
  assert.equal(ubl.syntax, 'UBL_2_1');
  assert.equal(ubl.invoiceId, 'INV-2026-1042');
  assert.equal(ubl.currency, 'EUR');
  assert.equal(ubl.totals.taxExclusive, 1000);
  assert.equal(ubl.totals.taxAmount, 190);
  assert.equal(ubl.totals.taxInclusive, 1190);
  assert.equal(ubl.errorCount, 0);
  assert.equal(ubl.warningCount, 0);

  const cii = validateEuEInvoice({ xml: VALID_FACTURX_CII });
  assert.equal(cii.valid, true);
  assert.equal(cii.riskLevel, 'SAFE');
  assert.equal(cii.syntax, 'CII_FACTURX');
  assert.equal(cii.invoiceId, 'FX-2026-8801');
  assert.equal(cii.currency, 'EUR');
  assert.equal(cii.totals.taxExclusive, 500);
  assert.equal(cii.totals.taxAmount, 100);
  assert.equal(cii.totals.taxInclusive, 600);
  assert.equal(cii.errorCount, 0);
});

test('validateEuEInvoice: flags broken math, missing VAT, invalid date, missing ID/lines, and unknown root', () => {
  const brokenUbl = `<Invoice xmlns:cbc="urn:ubl:cbc" xmlns:cac="urn:ubl:cac">
    <cbc:IssueDate>18-12-2026</cbc:IssueDate>
    <cbc:DocumentCurrencyCode>EURO</cbc:DocumentCurrencyCode>
    <cac:AccountingSupplierParty><cac:Party><cac:PartyTaxScheme><cbc:CompanyID>999</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme></cac:Party></cac:AccountingSupplierParty>
    <cac:TaxTotal><cbc:TaxAmount>19.00</cbc:TaxAmount></cac:TaxTotal>
    <cac:LegalMonetaryTotal>
      <cbc:TaxExclusiveAmount>100.00</cbc:TaxExclusiveAmount>
      <cbc:TaxInclusiveAmount>150.00</cbc:TaxInclusiveAmount>
    </cac:LegalMonetaryTotal>
  </Invoice>`;

  const res = validateEuEInvoice({ xml: brokenUbl });
  assert.equal(res.valid, false);
  assert.equal(res.riskLevel, 'CRITICAL');
  const ids = new Set(res.findings.map((f) => f.id));
  assert.ok(ids.has('BT_01_INVOICE_ID_MISSING'));
  assert.ok(ids.has('BT_02_ISSUE_DATE_INVALID'));
  assert.ok(ids.has('BT_05_CURRENCY_INVALID'));
  assert.ok(ids.has('BT_24_PROFILE_ID_MISSING'));
  assert.ok(ids.has('BT_31_SELLER_VAT_INVALID'));
  assert.ok(ids.has('BT_27_44_PARTY_NAMES_MISSING'));
  assert.ok(ids.has('BR_CO_15_TOTALS_MISMATCH'));
  assert.ok(ids.has('BR_25_NO_INVOICE_LINES'));

  const unknown = validateEuEInvoice({ xml: '<PurchaseOrder><ID>PO-1</ID></PurchaseOrder>' });
  assert.equal(unknown.valid, false);
  assert.equal(unknown.syntax, 'UNKNOWN');
  assert.equal(unknown.findings[0].id, 'EN16931_FORMAT_UNRECOGNIZED');

  const brokenCii = `<CrossIndustryInvoice>
    <ExchangedDocument>
      <IssueDateTime><DateTimeString format="102">2026-12-18</DateTimeString></IssueDateTime>
    </ExchangedDocument>
    <SupplyChainTradeTransaction>
      <ApplicableHeaderTradeSettlement>
        <InvoiceCurrencyCode>EU</InvoiceCurrencyCode>
        <SpecifiedTradeSettlementHeaderMonetarySummation>
          <TaxBasisTotalAmount>200.00</TaxBasisTotalAmount>
          <TaxTotalAmount>38.00</TaxTotalAmount>
          <GrandTotalAmount>250.00</GrandTotalAmount>
        </SpecifiedTradeSettlementHeaderMonetarySummation>
      </ApplicableHeaderTradeSettlement>
    </SupplyChainTradeTransaction>
  </CrossIndustryInvoice>`;
  const ciiRes = validateEuEInvoice({ xml: brokenCii });
  assert.equal(ciiRes.valid, false);
  assert.equal(ciiRes.syntax, 'CII_FACTURX');
  assert.ok(ciiRes.findings.some((f) => f.id === 'BT_02_ISSUE_DATE_INVALID'));
  assert.ok(ciiRes.findings.some((f) => f.id === 'BR_CO_15_TOTALS_MISMATCH'));
  assert.ok(ciiRes.findings.some((f) => f.id === 'BR_25_NO_INVOICE_LINES'));

  assert.throws(() => validateEuEInvoice({ xml: 'not xml at all' }), /XML/i);
});

// ---------------------------------------------------------------------------
// 2. Cloudflare Worker Route Integration Tests
// ---------------------------------------------------------------------------

test('Worker HTML routes: /, /hts, /sql, /vibe, /openapi, /einvoice return 200 SEO HTML', async () => {
  for (const [path, expectedText] of [
    ['/', 'Apify Actors'],
    ['/', 'leijiexura.gumroad.com/l/'],
    ['/', 'href="/openapi"'],
    ['/', 'href="/einvoice"'],
    ['/hts', 'US HTS Tariff'],
    ['/hts', 'Copy Shareable Link'],
    ['/hts', 'Copy Markdown Table'],
    ['/hts', 'URLSearchParams(location.search)'],
    ['/sql', 'PostgreSQL Migration Lock-Risk Checker'],
    ['/sql', 'Copy PR Markdown Badge &amp; Report'],
    ['/vibe', 'Vibe-Coded App Security'],
    ['/vibe', 'Copy PR Markdown Badge &amp; Report'],
    ['/openapi', 'Clean Safe Spec Preset'],
    ['/openapi', 'openapi-breaking-diff-gate-action'],
    ['/openapi', 'Copy PR Markdown Badge &amp; Report'],
    ['/einvoice', 'Valid Peppol UBL Preset'],
    ['/einvoice', 'Valid Factur-X CII Preset'],
    ['/einvoice', 'Copy PR Markdown Badge &amp; Report'],
  ]) {
    const res = await worker.fetch(new Request(`${BASE}${path}`));
    assert.equal(res.status, 200, `Expected 200 for ${path}`);
    assert.match(res.headers.get('content-type') || '', /text\/html/);
    const html = await res.text();
    assert.ok(html.includes(expectedText), `Expected "${expectedText}" in ${path}`);
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      assert.doesNotThrow(() => new Function(m[1]), `Invalid inline JS in ${path}`);
    }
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
  assert.ok(spec.paths['/api/openapi']);
  assert.ok(spec.paths['/api/einvoice']);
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

  const oasRes = await worker.fetch(
    new Request(`${BASE}/api/openapi`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ oldSpec: BASELINE_OAS, newSpec: BASELINE_OAS }),
    })
  );
  assert.equal(oasRes.status, 200);
  const oasJson = await oasRes.json();
  assert.equal(oasJson.riskLevel, 'SAFE');

  const einvRes = await worker.fetch(
    new Request(`${BASE}/api/einvoice`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ xml: VALID_PEPPOL_UBL }),
    })
  );
  assert.equal(einvRes.status, 200);
  const einvJson = await einvRes.json();
  assert.equal(einvJson.valid, true);
  assert.equal(einvJson.syntax, 'UBL_2_1');
});

test('Worker error handling: 400 invalid JSON, 405 wrong method, 404 unknown route', async () => {
  const badJson = await worker.fetch(
    new Request(`${BASE}/api/hts`, { method: 'POST', body: '{bad' })
  );
  assert.equal(badJson.status, 400);

  const wrongMethod = await worker.fetch(new Request(`${BASE}/api/sql`, { method: 'GET' }));
  assert.equal(wrongMethod.status, 405);

  const wrongOasMethod = await worker.fetch(new Request(`${BASE}/api/openapi`, { method: 'GET' }));
  assert.equal(wrongOasMethod.status, 405);

  const badEinvBody = await worker.fetch(
    new Request(`${BASE}/api/einvoice`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ xml: 'plain text' }),
    })
  );
  assert.equal(badEinvBody.status, 400);

  const notFound = await worker.fetch(new Request(`${BASE}/does-not-exist`));
  assert.equal(notFound.status, 404);
});