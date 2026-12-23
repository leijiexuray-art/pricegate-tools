import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcUsHtsDuty,
  auditSqlMigration,
  auditVibeCode,
  auditOpenApiDiff,
  validateEuEInvoice,
  convertEInvoiceToDatevCsv,
  validateGlobalEInvoice,
  validatePolishNip,
  validateJapanTNumber,
  validateBrazilCnpj,
  validateFrenchSirenSiret,
  validateKoreanBrn,
  validateItalianTaxId,
  validateSpanishTaxId,
  validateUaeTrn,
  validateIsraelTaxId,
  validateSingaporeUen,
  decodeZatcaQrBase64,
} from '../src/engines.js';
import worker, { resetBatchRateLimiter } from '../src/worker.js';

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

const SAMPLE_ZATCA_QR_B64 = 'AR9BbCBSaXlhZGggSW5kdXN0cmlhbCBUcmFkaW5nIENvAg8zMDAxMjM0NTY3MDAwMDMDFDIwMjYtMTItMThUMTQ6MzA6MDBaBAcxMTUwLjAwBQYxNTAuMDAGJ3NoYTI1Njo5Zjg2ZDA4MTg4NGM3ZDY1OWEyZmVhYTBjNTVhZDAxNQcpTUVVQ0lRRDdlY2RzYVNpZ25hdHVyZVBoYXNlMlN0YW1wU2FtcGxlPT0=';

test('convertEInvoiceToDatevCsv: converts UBL 2.1 (19% -> BU 9) and CII ZUGFeRD (7% -> BU 8) to authentic EXTF 700 CSV', () => {
  const longPartyUbl = VALID_PEPPOL_UBL.replace(
    'Nordic Buyer AB',
    'Nordic Industrial Precision Engineering & Global Supply Chain Group AB'
  );
  const ublDatev = convertEInvoiceToDatevCsv({ xml: longPartyUbl });
  assert.equal(ublDatev.valid, true);
  assert.equal(ublDatev.format, 'UBL_2_1');
  assert.equal(ublDatev.bookingRow.umsatz, '1190,00');
  assert.equal(ublDatev.bookingRow.wkz, 'EUR');
  assert.equal(ublDatev.bookingRow.konto, '8400');
  assert.equal(ublDatev.bookingRow.gegenkonto, '70000');
  assert.equal(ublDatev.bookingRow.buSchluessel, '9');
  assert.equal(ublDatev.bookingRow.belegdatum, '1812');
  assert.equal(ublDatev.bookingRow.belegfeld1, 'INV-2026-1042');
  assert.ok(ublDatev.bookingRow.buchungstext.length <= 60);
  assert.ok(ublDatev.datevExtfCsv.startsWith('EXTF;700;21;"Buchungsstapel";'));
  const lines = ublDatev.datevExtfCsv.split('\r\n');
  assert.equal(lines.length, 3);
  assert.match(lines[1], /^Umsatz \(ohne Soll\/Haben-Kz\);Soll\/Haben-Kennzeichen;WKZ Umsatz;/);
  assert.match(lines[2], /^1190,00;"S";"EUR";;;;8400;70000;9;1812;"INV-2026-1042";/);

  const cii7Xml = VALID_FACTURX_CII
    .replace('<ram:TaxTotalAmount currencyID="EUR">100.00</ram:TaxTotalAmount>', '<ram:TaxTotalAmount currencyID="EUR">35.00</ram:TaxTotalAmount>')
    .replace('<ram:GrandTotalAmount>600.00</ram:GrandTotalAmount>', '<ram:GrandTotalAmount>535.00</ram:GrandTotalAmount>');
  const ciiDatev = convertEInvoiceToDatevCsv({ xml: cii7Xml, konto: '3400', gegenkonto: '70005' });
  assert.equal(ciiDatev.valid, true);
  assert.equal(ciiDatev.format, 'CII_ZUGFERD');
  assert.equal(ciiDatev.bookingRow.umsatz, '535,00');
  assert.equal(ciiDatev.bookingRow.buSchluessel, '8');
  assert.equal(ciiDatev.bookingRow.konto, '3400');
  assert.equal(ciiDatev.bookingRow.gegenkonto, '70005');
  assert.equal(ciiDatev.bookingRow.belegdatum, '1812');

  const unknownDatev = convertEInvoiceToDatevCsv({ xml: '<PurchaseOrder><ID>1</ID></PurchaseOrder>' });
  assert.equal(unknownDatev.valid, false);
  assert.equal(unknownDatev.format, 'UNKNOWN');
  assert.equal(unknownDatev.datevExtfCsv, null);
});

test('Poland KSeF FA(3) & NIP Modulo-11 checksum validation (including remainder 10 edge case)', () => {
  assert.equal(validatePolishNip('5260250274').valid, true);
  assert.equal(validatePolishNip('PL 521-301-72-28').valid, true);
  assert.equal(validatePolishNip('5260250275').valid, false);
  // 123456789 weighted sum = 230; 230 % 11 === 10 -> strictly invalid!
  assert.equal(validatePolishNip('1234567890').valid, false);
  assert.match(validatePolishNip('1234567890').reason, /remainder is 10/);

  const validKsef = `<?xml version="1.0" encoding="UTF-8"?>
  <Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">
    <Naglowek><KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E">FA</KodFormularza></Naglowek>
    <Podmiot1><DaneIdentyfikacyjne><NIP>5260250274</NIP><Nazwa>Seller Sp. z o.o.</Nazwa></DaneIdentyfikacyjne></Podmiot1>
    <Podmiot2><DaneIdentyfikacyjne><NIP>5213017228</NIP><Nazwa>Buyer S.A.</Nazwa></DaneIdentyfikacyjne></Podmiot2>
    <Fa><KodWaluty>PLN</KodWaluty><P_1>2026-12-18</P_1><P_2>FV/2026/99</P_2><P_13_1>1000.00</P_13_1><P_14_1>230.00</P_14_1><P_15>1230.00</P_15></Fa>
  </Faktura>`;
  const ok = validateGlobalEInvoice({ xml: validKsef });
  assert.equal(ok.valid, true);
  assert.equal(ok.country, 'PL');
  assert.equal(ok.format, 'KSEF_FA_3');
  assert.equal(ok.taxIdValid, true);
  assert.equal(ok.totals.taxInclusive, 1230);

  const brokenKsef = `<Faktura>
    <Naglowek><KodFormularza kodSystemowy="FA (2)">FA</KodFormularza></Naglowek>
    <Podmiot1><DaneIdentyfikacyjne><NIP>1234567890</NIP></DaneIdentyfikacyjne></Podmiot1>
    <Fa><P_1>18-12-2026</P_1></Fa>
  </Faktura>`;
  const bad = validateGlobalEInvoice({ xml: brokenKsef });
  assert.equal(bad.valid, false);
  const ids = new Set(bad.findings.map((f) => f.id));
  assert.ok(ids.has('KSEF_KOD_FORMULARZA_FA3_REQUIRED'));
  assert.ok(ids.has('KSEF_PODMIOT1_NIP_INVALID'));
  assert.ok(ids.has('KSEF_PODMIOT2_MISSING'));
  assert.ok(ids.has('KSEF_P1_DATE_INVALID'));
  assert.ok(ids.has('KSEF_P2_INVOICE_NUMBER_MISSING'));
  assert.ok(ids.has('KSEF_P15_GROSS_TOTAL_MISSING'));
});

test('Saudi Arabia ZATCA Fatoora Phase 2 UBL 2.1 & standalone TLV Base64 QR decoder', () => {
  const qr = decodeZatcaQrBase64(SAMPLE_ZATCA_QR_B64);
  assert.equal(qr.valid, true);
  assert.equal(qr.sellerName, 'Al Riyadh Industrial Trading Co');
  assert.equal(qr.vatNumber, '300123456700003');
  assert.equal(qr.vatValid, true);
  assert.equal(qr.invoiceTotal, 1150);
  assert.equal(qr.vatTotal, 150);
  assert.equal(qr.hasPhase2CryptoStamp, true);

  const standalone = validateGlobalEInvoice({ qrBase64: SAMPLE_ZATCA_QR_B64 });
  assert.equal(standalone.valid, true);
  assert.equal(standalone.country, 'SA');
  assert.equal(standalone.format, 'ZATCA_QR_TLV');
  assert.equal(standalone.qrDecoded.vatNumber, '300123456700003');

  const zatcaUbl = `<?xml version="1.0" encoding="UTF-8"?>
  <Invoice xmlns:cac="urn:ubl:cac" xmlns:cbc="urn:ubl:cbc">
    <cbc:ProfileID>reporting:1.0</cbc:ProfileID>
    <cbc:ID>SME-2026-01</cbc:ID>
    <cbc:UUID>8e6000cf-1a98-4174-b3e7-b5d5954bc10d</cbc:UUID>
    <cbc:IssueDate>2026-12-18</cbc:IssueDate>
    <cbc:DocumentCurrencyCode>SAR</cbc:DocumentCurrencyCode>
    <cac:AdditionalDocumentReference><cbc:ID>ICV</cbc:ID><cbc:UUID>7</cbc:UUID></cac:AdditionalDocumentReference>
    <cac:AdditionalDocumentReference><cbc:ID>PIH</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject>NWZlY2ViNjY=</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference>
    <cac:AdditionalDocumentReference><cbc:ID>QR</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject>${SAMPLE_ZATCA_QR_B64}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference>
    <cac:AccountingSupplierParty><cac:Party><cac:PartyTaxScheme><cbc:CompanyID>300123456700003</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme></cac:Party></cac:AccountingSupplierParty>
    <cac:TaxTotal><cbc:TaxAmount currencyID="SAR">150.00</cbc:TaxAmount></cac:TaxTotal>
    <cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount currencyID="SAR">1000.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="SAR">1150.00</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal>
  </Invoice>`;
  const ublRes = validateGlobalEInvoice({ xml: zatcaUbl });
  assert.equal(ublRes.valid, true);
  assert.equal(ublRes.country, 'SA');
  assert.equal(ublRes.format, 'ZATCA_FATOORA_PHASE2');
  assert.equal(ublRes.taxIdValid, true);
  assert.equal(ublRes.qrDecoded.sellerName, 'Al Riyadh Industrial Trading Co');
});

test('Japan Qualified Invoice (適格請求書 / PINT-JP) & NTA Corporate T-Number Modulo-9 validation', () => {
  assert.equal(validateJapanTNumber('T7000012050002').valid, true); // National Tax Agency
  assert.equal(validateJapanTNumber('T1180301018771').valid, true); // Toyota Motor Corp
  assert.equal(validateJapanTNumber('T8700110005901').valid, true); // NTA official spec example
  assert.equal(validateJapanTNumber('T2180301018771').valid, false);
  assert.equal(validateJapanTNumber('T0000012050002').valid, false); // leading check digit cannot be 0

  const jpXml = `<Invoice xmlns:cac="urn:ubl:cac" xmlns:cbc="urn:ubl:cbc">
    <cbc:CustomizationID>urn:peppol:pint:billing-1@jp-1</cbc:CustomizationID>
    <cbc:ID>JP-2026-01</cbc:ID>
    <cbc:IssueDate>2026-12-18</cbc:IssueDate>
    <cbc:DocumentCurrencyCode>JPY</cbc:DocumentCurrencyCode>
    <cac:AccountingSupplierParty><cac:Party><cac:PartyTaxScheme><cbc:CompanyID>T7000012050002</cbc:CompanyID></cac:PartyTaxScheme></cac:Party></cac:AccountingSupplierParty>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="JPY">10800</cbc:TaxAmount>
      <cac:TaxSubtotal><cbc:TaxableAmount>100000</cbc:TaxableAmount><cbc:TaxAmount>10000</cbc:TaxAmount><cac:TaxCategory><cbc:Percent>10</cbc:Percent></cac:TaxCategory></cac:TaxSubtotal>
      <cac:TaxSubtotal><cbc:TaxableAmount>10000</cbc:TaxableAmount><cbc:TaxAmount>800</cbc:TaxAmount><cac:TaxCategory><cbc:Percent>8</cbc:Percent></cac:TaxCategory></cac:TaxSubtotal>
    </cac:TaxTotal>
    <cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount>110000</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount>120800</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal>
  </Invoice>`;
  const ok = validateGlobalEInvoice({ xml: jpXml });
  assert.equal(ok.valid, true);
  assert.equal(ok.country, 'JP');
  assert.equal(ok.taxIdValid, true);
  assert.equal(ok.taxBreakdown.length, 2);
});

test('Brazil NF-e 4.00 Reforma Tributária (NT 2025.002 IBS/CBS) & 2-digit Modulo-11 CNPJ validation', () => {
  assert.equal(validateBrazilCnpj('11.222.333/0001-81').valid, true);
  assert.equal(validateBrazilCnpj('00.000.000/0001-91').valid, true);
  assert.equal(validateBrazilCnpj('11222333000182').valid, false);
  assert.equal(validateBrazilCnpj('11111111111111').valid, false);

  const validNfe = `<nfeProc versao="4.00"><NFe><infNFe versao="4.00">
    <ide><nNF>1042</nNF><dhEmi>2026-12-18T14:30:00-03:00</dhEmi></ide>
    <emit><CNPJ>11222333000181</CNPJ><xNome>Emitente Ltda</xNome></emit>
    <dest><CNPJ>00000000000191</CNPJ><xNome>Destinatario SA</xNome></dest>
    <det nItem="1"><imposto><IBSCBS><gIBSCBS><vCBS>9.00</vCBS><vIBS>1.00</vIBS></gIBSCBS></IBSCBS></imposto></det>
    <total><ICMSTot><vProd>1000.00</vProd><vNF>1000.00</vNF></ICMSTot><IBSCBSTot><vCBS>9.00</vCBS><vIBS>1.00</vIBS></IBSCBSTot></total>
  </infNFe></NFe></nfeProc>`;
  const ok = validateGlobalEInvoice({ xml: validNfe });
  assert.equal(ok.valid, true);
  assert.equal(ok.country, 'BR');
  assert.equal(ok.taxIdValid, true);
  assert.equal(ok.taxBreakdown.ibsCbsReady, true);
  assert.equal(ok.totals.taxAmount, 10);

  const legacyNfe = validNfe.replace(/<IBSCBS>[\s\S]*?<\/IBSCBS>/, '').replace(/<IBSCBSTot>[\s\S]*?<\/IBSCBSTot>/, '').replace('11222333000181', '11222333000182');
  const bad = validateGlobalEInvoice({ xml: legacyNfe });
  assert.equal(bad.valid, false);
  assert.ok(bad.findings.some((f) => f.id === 'BR_EMIT_CNPJ_INVALID'));
  assert.ok(bad.findings.some((f) => f.id === 'BR_NT_2025_002_IBSCBS_MISSING'));

  // Fallback to EU EN 16931 for standard Peppol UBL
  const euFallback = validateGlobalEInvoice({ xml: VALID_PEPPOL_UBL });
  assert.equal(euFallback.valid, true);
  assert.equal(euFallback.country, 'EU');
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
    ['/', 'href="/datev"'],
    ['/', 'href="/global-einvoice"'],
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
    ['/datev', 'Download DATEV EXTF .csv'],
    ['/datev', 'Copy CSV'],
    ['/datev', 'Sample: German XRechnung 19%'],
    ['/global-einvoice', 'Poland KSeF FA(3)'],
    ['/global-einvoice', 'Saudi ZATCA Phase 2 + TLV QR'],
    ['/global-einvoice', 'Japan PINT-JP T-Number'],
    ['/global-einvoice', 'Brazil NF-e IBS/CBS'],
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
  assert.ok(spec.paths['/api/datev']);
  assert.ok(spec.paths['/api/global-einvoice']);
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

  const datevRes = await worker.fetch(
    new Request(`${BASE}/api/datev`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ xml: VALID_PEPPOL_UBL, konto: '8400', gegenkonto: '10000' }),
    })
  );
  assert.equal(datevRes.status, 200);
  const datevJson = await datevRes.json();
  assert.equal(datevJson.valid, true);
  assert.ok(datevJson.datevExtfCsv.includes('EXTF;700;21;"Buchungsstapel"'));

  const globalRes = await worker.fetch(
    new Request(`${BASE}/api/global-einvoice`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ country: 'SA', qrBase64: SAMPLE_ZATCA_QR_B64 }),
    })
  );
  assert.equal(globalRes.status, 200);
  const globalJson = await globalRes.json();
  assert.equal(globalJson.valid, true);
  assert.equal(globalJson.country, 'SA');
  assert.equal(globalJson.qrDecoded.vatNumber, '300123456700003');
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

  const wrongDatevMethod = await worker.fetch(new Request(`${BASE}/api/datev`, { method: 'GET' }));
  assert.equal(wrongDatevMethod.status, 405);

  const badGlobalBody = await worker.fetch(
    new Request(`${BASE}/api/global-einvoice`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    })
  );
  assert.equal(badGlobalBody.status, 400);

  const notFound = await worker.fetch(new Request(`${BASE}/does-not-exist`));
  assert.equal(notFound.status, 404);
});

test('France Factur-X 2026 (BT-47 Buyer SIREN, SIRET, La Poste 356000000, FR TVA), Korea NTS e-Tax & BRN, and Brazil Alphanumeric CNPJ', () => {
  // 1. France SIREN / SIRET / La Poste / FR TVA
  assert.equal(validateFrenchSirenSiret('732 829 320').valid, true);
  assert.equal(validateFrenchSirenSiret('732 829 320').type, 'SIREN');
  assert.equal(validateFrenchSirenSiret('73282932000074').valid, true);
  assert.equal(validateFrenchSirenSiret('73282932000074').type, 'SIRET');
  assert.equal(validateFrenchSirenSiret('35600000000048').valid, true); // La Poste mod-5 exception
  assert.equal(validateFrenchSirenSiret('FR44732829320').valid, true);
  assert.equal(validateFrenchSirenSiret('FR99732829320').valid, false);

  // Factur-X 2026 missing BT-47 Buyer SIREN
  const frMissingBuyerSiren = `<rsm:CrossIndustryInvoice xmlns:rsm="urn:rsm" xmlns:ram="urn:ram" xmlns:udt="urn:udt">
    <rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:en16931</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>
    <rsm:ExchangedDocument><ram:ID>FX-2026-1</ram:ID><ram:IssueDateTime><udt:DateTimeString format="102">20261220</udt:DateTimeString></ram:IssueDateTime></rsm:ExchangedDocument>
    <rsm:SupplyChainTradeTransaction>
      <ram:IncludedSupplyChainTradeLineItem><ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument></ram:IncludedSupplyChainTradeLineItem>
      <ram:ApplicableHeaderTradeAgreement>
        <ram:SellerTradeParty><ram:Name>Paris Cloud SAS</ram:Name><ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">732829320</ram:ID></ram:SpecifiedLegalOrganization><ram:PostalTradeAddress><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress><ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR44732829320</ram:ID></ram:SpecifiedTaxRegistration></ram:SellerTradeParty>
        <ram:BuyerTradeParty><ram:Name>Lyon Client SA</ram:Name><ram:PostalTradeAddress><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress></ram:BuyerTradeParty>
      </ram:ApplicableHeaderTradeAgreement>
      <ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode><ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>100.00</ram:LineTotalAmount><ram:TaxBasisTotalAmount>100.00</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID="EUR">20.00</ram:TaxTotalAmount><ram:GrandTotalAmount>120.00</ram:GrandTotalAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation></ram:ApplicableHeaderTradeSettlement>
    </rsm:SupplyChainTradeTransaction>
  </rsm:CrossIndustryInvoice>`;
  const frRes = validateGlobalEInvoice({ xml: frMissingBuyerSiren });
  assert.equal(frRes.country, 'FR');
  assert.equal(frRes.valid, false);
  assert.ok(frRes.findings.some((f) => f.id === 'FR_DGFIP_2026_BUYER_SIREN_MISSING'));

  // 2. South Korea 사업자등록번호 & NTS <TaxInvoice>
  assert.equal(validateKoreanBrn('124-81-00998').valid, true);
  assert.equal(validateKoreanBrn('124-81-00999').valid, false);
  const krXml = `<TaxInvoice>
    <TaxInvoiceDocument><IssueID>202612204100000100000842</IssueID><IssueDateTime>20261220</IssueDateTime></TaxInvoiceDocument>
    <TaxInvoiceTradeSettlement>
      <InvoicerParty><ID>1248100998</ID><Name>서울클라우드</Name></InvoicerParty>
      <InvoiceeParty><ID>2208162517</ID><TypeCode>01</TypeCode><Name>판교테크</Name></InvoiceeParty>
      <SpecifiedMonetarySummation><ChargeTotalAmount>1000000</ChargeTotalAmount><TaxTotalAmount>100000</TaxTotalAmount><GrandTotalAmount>1100000</GrandTotalAmount></SpecifiedMonetarySummation>
    </TaxInvoiceTradeSettlement>
  </TaxInvoice>`;
  const krRes = validateGlobalEInvoice({ xml: krXml });
  assert.equal(krRes.country, 'KR');
  assert.equal(krRes.valid, true);
  assert.equal(krRes.taxIdValid, true);

  // 3. Brazil July 2026 Alphanumeric CNPJ (IN RFB 2.229/2024 official example 12.ABC.345/01DE-35)
  assert.equal(validateBrazilCnpj('12.ABC.345/01DE-35').valid, true);
  assert.equal(validateBrazilCnpj('12.ABC.345/01DE-99').valid, false);
  assert.equal(validateGlobalEInvoice({ taxId: '12ABC34501DE35' }).country, 'BR');
  assert.equal(validateGlobalEInvoice({ taxId: '12ABC34501DE35' }).valid, true);
});

test('Italy FatturaPA (Partita IVA, Codice Fiscale, SDI errors) and Spain VeriFactu (NIF/NIE/CIF, Huella)', () => {
  assert.equal(validateItalianTaxId('IT00743110157').valid, true);
  assert.equal(validateItalianTaxId('00743110158').valid, false);
  assert.equal(validateItalianTaxId('RSSMRA85T10A562S').valid, true);
  assert.equal(validateItalianTaxId('RSSMRA85T10A562X').valid, false);
  assert.equal(validateSpanishTaxId('12345678Z').valid, true);
  assert.equal(validateSpanishTaxId('12345678A').valid, false);
  assert.equal(validateSpanishTaxId('X1234567L').valid, true);
  assert.equal(validateSpanishTaxId('B12345674').valid, true);
  assert.equal(validateGlobalEInvoice({ taxId: '00743110157' }).country, 'IT');
  assert.equal(validateGlobalEInvoice({ country: 'ES', taxId: '12345678Z' }).valid, true);

  const itXml = `<p:FatturaElettronica versione="FPR12"><FatturaElettronicaHeader><DatiTrasmissione><FormatoTrasmissione>FPR12</FormatoTrasmissione><CodiceDestinatario>ABC</CodiceDestinatario></DatiTrasmissione><CedentePrestatore><DatiAnagrafici><IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>00743110157</IdCodice></IdFiscaleIVA></DatiAnagrafici></CedentePrestatore><CessionarioCommittente><DatiAnagrafici><IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>12345678903</IdCodice></IdFiscaleIVA></DatiAnagrafici></CessionarioCommittente></FatturaElettronicaHeader><FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento><Divisa>EUR</Divisa><Data>2026-12-20</Data><Numero>1</Numero></DatiGeneraliDocumento></DatiGenerali><DatiBeniServizi><DatiRiepilogo><AliquotaIVA>0.00</AliquotaIVA><ImponibileImporto>100.00</ImponibileImporto><Imposta>0.00</Imposta></DatiRiepilogo></DatiBeniServizi></FatturaElettronicaBody></p:FatturaElettronica>`;
  const it = validateGlobalEInvoice({ xml: itXml });
  assert.equal(it.country, 'IT');
  assert.equal(it.valid, false);
  assert.ok(it.findings.some((f) => f.id === 'IT_SDI_00311_CODICE_DESTINATARIO_INVALID'));
  assert.ok(it.findings.some((f) => f.id === 'IT_SDI_00400_NATURA_MISSING'));

  const esXml = `<RegistroAlta><IDFactura><IDEmisorFactura>B12345674</IDEmisorFactura><NumSerieFactura>VF-1</NumSerieFactura><FechaExpedicionFactura>2026-12-20</FechaExpedicionFactura></IDFactura><TipoFactura>F1</TipoFactura><CuotaTotal>21.00</CuotaTotal><ImporteTotal>121.00</ImporteTotal><Huella>abc</Huella></RegistroAlta>`;
  const es = validateGlobalEInvoice({ xml: esXml });
  assert.equal(es.country, 'ES');
  assert.equal(es.valid, false);
  assert.ok(es.findings.some((f) => f.id === 'ES_VERIFACTU_DATE_FORMAT_DDMMYYYY'));
  assert.ok(es.findings.some((f) => f.id === 'ES_VERIFACTU_HUELLA_SHA256_INVALID'));
});

test('UAE PINT-AE (2027), Israel Invoices (NIS 5,000 Allocation Number), and Singapore InvoiceNow PINT-SG', () => {
  // 1. UAE TRN & PINT-AE UBL 2.1
  assert.equal(validateUaeTrn('100123456789012').valid, true);
  assert.equal(validateUaeTrn('100-1234-5678-9012').valid, true);
  assert.equal(validateUaeTrn('200123456789012').valid, false);
  assert.equal(validateGlobalEInvoice({ taxId: '100123456789012' }).country, 'AE');
  assert.equal(validateGlobalEInvoice({ taxId: '100123456789012' }).valid, true);

  const aeValidXml = `<Invoice xmlns:cac="urn:ubl:cac" xmlns:cbc="urn:ubl:cbc">
    <cbc:CustomizationID>urn:peppol:pint:billing-1@ae-1</cbc:CustomizationID>
    <cbc:ID>AE-2027-001</cbc:ID>
    <cbc:IssueDate>2027-01-01</cbc:IssueDate>
    <cbc:DocumentCurrencyCode>AED</cbc:DocumentCurrencyCode>
    <cac:AccountingSupplierParty><cac:Party><cac:PartyTaxScheme><cbc:CompanyID>100123456789012</cbc:CompanyID></cac:PartyTaxScheme></cac:Party></cac:AccountingSupplierParty>
    <cac:TaxTotal><cbc:TaxAmount currencyID="AED">50.00</cbc:TaxAmount></cac:TaxTotal>
    <cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount>1000.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount>1050.00</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal>
  </Invoice>`;
  const aeOk = validateGlobalEInvoice({ xml: aeValidXml });
  assert.equal(aeOk.country, 'AE');
  assert.equal(aeOk.format, 'AE_PINT_AE_UBL');
  assert.equal(aeOk.valid, true);
  assert.equal(aeOk.taxIdValid, true);

  const aeBadXml = aeValidXml
    .replace('urn:peppol:pint:billing-1@ae-1', 'urn:other')
    .replace('100123456789012', '999')
    .replace('1050.00', '1099.00');
  const aeBad = validateGlobalEInvoice({ country: 'AE', xml: aeBadXml });
  assert.equal(aeBad.valid, false);
  assert.ok(aeBad.findings.some((f) => f.id === 'AE_PINT_CUSTOMIZATION_MISSING'));
  assert.ok(aeBad.findings.some((f) => f.id === 'AE_TRN_INVALID'));
  assert.ok(aeBad.findings.some((f) => f.id === 'AE_TOTALS_MISMATCH'));

  // 2. Israel ח.פ. Luhn Modulo-10 & June 2026 NIS 5,000 Allocation Number threshold
  assert.equal(validateIsraelTaxId('512345679').valid, true);
  assert.equal(validateIsraelTaxId('515000016').valid, true);
  assert.equal(validateIsraelTaxId('512345670').valid, false);
  assert.equal(validateGlobalEInvoice({ country: 'IL', taxId: '512345679' }).valid, true);
  assert.equal(validateGlobalEInvoice({ country: 'IL', taxId: '512345670' }).valid, false);

  const ilNoAlloc = `<Invoice xmlns:cac="urn:ubl:cac" xmlns:cbc="urn:ubl:cbc">
    <cbc:ID>IL-2026-88</cbc:ID>
    <cbc:DocumentCurrencyCode>ILS</cbc:DocumentCurrencyCode>
    <cac:AccountingSupplierParty><cac:Party><cac:PartyTaxScheme><cbc:CompanyID>512345679</cbc:CompanyID></cac:PartyTaxScheme></cac:Party></cac:AccountingSupplierParty>
    <cac:TaxTotal><cbc:TaxAmount>1080.00</cbc:TaxAmount></cac:TaxTotal>
    <cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount>6000.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount>7080.00</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal>
  </Invoice>`;
  const ilMissing = validateGlobalEInvoice({ xml: ilNoAlloc });
  assert.equal(ilMissing.country, 'IL');
  assert.equal(ilMissing.format, 'IL_ISRAEL_INVOICES');
  assert.equal(ilMissing.valid, false);
  assert.equal(ilMissing.riskLevel, 'HIGH');
  assert.ok(ilMissing.findings.some((f) => f.id === 'IL_ALLOCATION_NUMBER_MISSING'));

  const ilWithAlloc = ilNoAlloc.replace('</Invoice>', '<AllocationNumber>20260601987654321</AllocationNumber></Invoice>');
  const ilOk = validateGlobalEInvoice({ xml: ilWithAlloc });
  assert.equal(ilOk.valid, true);
  assert.equal(ilOk.warningCount, 0);
  assert.equal(ilOk.errorCount, 0);

  // 3. Singapore ACRA UEN & InvoiceNow PINT-SG
  assert.equal(validateSingaporeUen('201912345A').valid, true);
  assert.equal(validateSingaporeUen('T20LL1234A').valid, true);
  assert.equal(validateSingaporeUen('12345678Z').valid, true);
  assert.equal(validateSingaporeUen('INVALID-UEN').valid, false);
  assert.equal(validateGlobalEInvoice({ taxId: '201912345A' }).country, 'SG');
  assert.equal(validateGlobalEInvoice({ taxId: 'T20LL1234A' }).country, 'SG');

  const sgValidXml = `<Invoice xmlns:cac="urn:ubl:cac" xmlns:cbc="urn:ubl:cbc">
    <cbc:CustomizationID>urn:peppol:pint:billing-1@sg-1</cbc:CustomizationID>
    <cbc:ID>SG-2026-101</cbc:ID>
    <cbc:IssueDate>2026-12-20</cbc:IssueDate>
    <cbc:DocumentCurrencyCode>SGD</cbc:DocumentCurrencyCode>
    <cac:AccountingSupplierParty><cac:Party><cac:PartyTaxScheme><cbc:CompanyID>201912345A</cbc:CompanyID></cac:PartyTaxScheme></cac:Party></cac:AccountingSupplierParty>
    <cac:TaxTotal><cbc:TaxAmount currencyID="SGD">90.00</cbc:TaxAmount></cac:TaxTotal>
    <cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount>1000.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount>1090.00</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal>
  </Invoice>`;
  const sgOk = validateGlobalEInvoice({ xml: sgValidXml });
  assert.equal(sgOk.country, 'SG');
  assert.equal(sgOk.format, 'SG_PINT_SG_UBL');
  assert.equal(sgOk.valid, true);
  assert.equal(sgOk.taxIdValid, true);
});

test('Worker per-IP batch rate limiter on /api/datev and /api/global-einvoice returns friendly 429 after 15 req/min + $9 CTA UTM on tool pages', async () => {
  resetBatchRateLimiter();
  const testIp = '198.51.100.42';

  for (let i = 0; i < 15; i++) {
    const okRes = await worker.fetch(
      new Request(`${BASE}/api/global-einvoice`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': testIp },
        body: JSON.stringify({ country: 'AE', taxId: '100123456789012' }),
      })
    );
    assert.equal(okRes.status, 200, `Expected 200 on request #${i + 1}`);
  }

  const rlGlobal = await worker.fetch(
    new Request(`${BASE}/api/global-einvoice`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': testIp },
      body: JSON.stringify({ country: 'AE', taxId: '100123456789012' }),
    })
  );
  assert.equal(rlGlobal.status, 429);
  assert.equal(rlGlobal.headers.get('retry-after'), '60');
  const rlJson = await rlGlobal.json();
  assert.equal(rlJson.code, 'BATCH_RATE_LIMIT_EXCEEDED');
  assert.equal(rlJson.limitPerMinute, 15);
  assert.ok(rlJson.offlineBatchCliUrl.includes('utm_source=api_ratelimit'));

  // Shared per-IP batch bucket also throttles /api/datev for that scraping IP, while another IP stays 200
  const rlDatev = await worker.fetch(
    new Request(`${BASE}/api/datev`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': testIp },
      body: JSON.stringify({ xml: VALID_PEPPOL_UBL }),
    })
  );
  assert.equal(rlDatev.status, 429);

  const otherIpRes = await worker.fetch(
    new Request(`${BASE}/api/global-einvoice`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.99' },
      body: JSON.stringify({ country: 'SG', taxId: '201912345A' }),
    })
  );
  assert.equal(otherIpRes.status, 200);

  // Verify $9 tier CTA UTM on /datev and /global-einvoice
  for (const p of ['/datev', '/global-einvoice', '/einvoice']) {
    const html = await (await worker.fetch(new Request(`${BASE}${p}`))).text();
    assert.ok(html.includes('utm_source=workers_web&utm_medium=tool_cta&utm_campaign=v140_tier9'), `Missing tier9 UTM in ${p}`);
    assert.ok(html.includes('Free Single-File Preview vs. $9 Offline GDPR Batch CLI'), `Missing comparison header in ${p}`);
  }
  resetBatchRateLimiter();
});
