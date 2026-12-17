# PriceGate Edge Tools (`pricegate-tools`)

Zero-dependency, **<2ms deterministic** Cloudflare Workers Edge API & Free Interactive Developer + Trade Compliance Suite.

- **Live Web App & Edge API**: [https://pricegate-tools.leijiexuray.workers.dev](https://pricegate-tools.leijiexuray.workers.dev)
- **OpenAPI 3.1 Specification**: [https://pricegate-tools.leijiexuray.workers.dev/openapi.json](https://pricegate-tools.leijiexuray.workers.dev/openapi.json)
- **Privacy & Performance**: Pure Web Standards ES modules, zero external `npm` runtime dependencies, sub-2ms CPU time per request, and zero data retention (inputs are evaluated in memory and never stored).

---

## 1. Five Free Interactive Online Playgrounds

| Playground | Live URL | What It Checks / Calculates |
| :--- | :--- | :--- |
| **US HTS Duty & IEEPA Calculator** | [`/hts`](https://pricegate-tools.leijiexuray.workers.dev/hts) | Base MFN + China Section 301 + Steel/Aluminum Section 232 + MPF (`$32.71`–`$634.62`) + Ocean HMF (`0.125%`) + 2025–2026 IEEPA tariff refund review flags |
| **PostgreSQL Migration Lock Checker** | [`/sql`](https://pricegate-tools.leijiexuray.workers.dev/sql) | Non-concurrent `CREATE/DROP INDEX`, `ALTER COLUMN TYPE` table rewrites, `NOT NULL` table scans, `DROP/TRUNCATE`, unbounded `UPDATE/DELETE`, plus zero-downtime safe rewrite SQL |
| **Vibe-Coded App & Supabase RLS Scanner** | [`/vibe`](https://pricegate-tools.leijiexuray.workers.dev/vibe) | Missing/disabled Supabase RLS, permissive `USING (true)` policies, exposed `service_role` keys, unverified Stripe/Creem webhooks, leaked API keys, unauth AI routes + Cursor Fix Prompt |
| **OpenAPI 3.x Breaking Diff & Security Gate** | [`/openapi`](https://pricegate-tools.leijiexuray.workers.dev/openapi) | Removed endpoints/methods, newly required query/path/header/cookie params, newly required `requestBody` properties, removed/narrowed `2xx` schemas, `security: []` auth regressions, `http://` / wildcard servers |
| **EU Factur-X & Peppol EN 16931 Validator** | [`/einvoice`](https://pricegate-tools.leijiexuray.workers.dev/einvoice) | Validates both **UBL 2.1** (Peppol BIS Billing 3.0 / XRechnung UBL) and **UN/CEFACT CII** (Factur-X 1.0 / ZUGFeRD 2.x / XRechnung CII) XML against mandatory `BT-*` fields, EU VAT syntax, and `BR-CO-15` monetary totals |

---

## 2. CORS-Enabled JSON REST API (`curl` Examples)

Every playground is backed by a stateless, CORS-enabled `POST /api/*` endpoint.

### 2.1 US HTS Tariff & IEEPA Calculator (`POST /api/hts`)

```bash
curl -sS -X POST https://pricegate-tools.leijiexuray.workers.dev/api/hts \
  -H "content-type: application/json" \
  -d '{
    "htsCode": "8507.60.0020",
    "originCountry": "CN",
    "customsValue": 25000,
    "transportMode": "ocean",
    "entryDate": "2026-01-15"
  }'
```

### 2.2 PostgreSQL Migration Lock Auditor (`POST /api/sql`)

```bash
curl -sS -X POST https://pricegate-tools.leijiexuray.workers.dev/api/sql \
  -H "content-type: application/json" \
  -d '{
    "sql": "CREATE INDEX idx_orders_user ON orders(user_id); ALTER TABLE users ALTER COLUMN phone TYPE varchar(32);"
  }'
```

### 2.3 Vibe-Code & Supabase RLS Security Scanner (`POST /api/vibe`)

```bash
curl -sS -X POST https://pricegate-tools.leijiexuray.workers.dev/api/vibe \
  -H "content-type: application/json" \
  -d '{
    "filename": "app/api/webhook/route.ts",
    "code": "ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;"
  }'
```

### 2.4 OpenAPI 3.x Breaking Diff & Security Auditor (`POST /api/openapi`)

```bash
curl -sS -X POST https://pricegate-tools.leijiexuray.workers.dev/api/openapi \
  -H "content-type: application/json" \
  -d '{
    "oldSpec": {
      "openapi": "3.1.0",
      "security": [{ "bearerAuth": [] }],
      "paths": { "/v1/orders": { "post": { "responses": { "201": { "description": "Created" } } } } }
    },
    "newSpec": {
      "openapi": "3.1.0",
      "servers": [{ "url": "http://api.example.com" }],
      "paths": { "/v1/orders": { "post": { "security": [], "responses": { "201": { "description": "Created" } } } } }
    }
  }'
```

### 2.5 EU EN 16931 Factur-X / Peppol XML Validator (`POST /api/einvoice`)

```bash
curl -sS -X POST https://pricegate-tools.leijiexuray.workers.dev/api/einvoice \
  -H "content-type: application/json" \
  -d '{
    "xml": "<Invoice xmlns=\"urn:oasis:names:specification:ubl:schema:xsd:Invoice-2\" xmlns:cac=\"urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2\" xmlns:cbc=\"urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2\"><cbc:CustomizationID>urn:cen.eu:en16931:2017</cbc:CustomizationID><cbc:ID>INV-2026-01</cbc:ID><cbc:IssueDate>2026-12-18</cbc:IssueDate><cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode><cac:AccountingSupplierParty><cac:Party><cac:PartyTaxScheme><cbc:CompanyID>DE123456789</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme><cac:PartyLegalEntity><cbc:RegistrationName>Seller GmbH</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty><cac:AccountingCustomerParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>Buyer AG</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty><cac:TaxTotal><cbc:TaxAmount currencyID=\"EUR\">19.00</cbc:TaxAmount></cac:TaxTotal><cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID=\"EUR\">100.00</cbc:LineExtensionAmount><cbc:TaxExclusiveAmount currencyID=\"EUR\">100.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID=\"EUR\">119.00</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal><cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:LineExtensionAmount currencyID=\"EUR\">100.00</cbc:LineExtensionAmount></cac:InvoiceLine></Invoice>"
  }'
```

---

## 3. Technical & Compliance Guides (`/guides` — 18 Articles)

Browse all guides at [`https://pricegate-tools.leijiexuray.workers.dev/guides`](https://pricegate-tools.leijiexuray.workers.dev/guides):

- **EU EN 16931 E-Invoicing (`/einvoice`)**
  - [Factur-X & ZUGFeRD EN 16931 XML Validation Checklist (UN/CEFACT CII)](https://pricegate-tools.leijiexuray.workers.dev/guides/factur-x-en16931-xml-validation-checklist)
  - [Peppol BIS Billing 3.0 UBL 2.1 Invoice Errors Explained](https://pricegate-tools.leijiexuray.workers.dev/guides/peppol-bis-3-ubl-invoice-errors-explained)
  - [Germany B2B E-Invoicing Mandate: XRechnung vs ZUGFeRD Technical Guide](https://pricegate-tools.leijiexuray.workers.dev/guides/germany-xrechnung-zugferd-b2b-einvoice-mandate)
- **OpenAPI Contract & API Security Gates (`/openapi`)**
  - [OpenAPI Breaking Changes Checklist: Gate Contract Regressions in CI](https://pricegate-tools.leijiexuray.workers.dev/guides/openapi-breaking-changes-checklist-ci)
  - [OpenAPI Security Audit: Catch Missing Auth Schemes & `security: []` Overrides](https://pricegate-tools.leijiexuray.workers.dev/guides/openapi-security-audit-missing-auth-schemes)
- **US HTS Tariffs, Section 301/232 & IEEPA (`/hts`)**
  - [How to Estimate Section 301 Tariffs on China Imports](https://pricegate-tools.leijiexuray.workers.dev/guides/section-301-tariff-calculator-china-imports)
  - [MPF and HMF Customs Fees Explained (With Minimum and Maximum Caps)](https://pricegate-tools.leijiexuray.workers.dev/guides/mpf-hmf-customs-fees-explained)
  - [2025–2026 IEEPA Tariff Refund Eligibility Check: CBP Form 7501 Guide](https://pricegate-tools.leijiexuray.workers.dev/guides/ieepa-tariff-refund-eligibility-check)
  - [Section 232 Steel & Aluminum Derivative Tariffs: How Duty Stacking Works](https://pricegate-tools.leijiexuray.workers.dev/guides/section-232-steel-aluminum-derivative-tariffs)
  - [Amazon FBA China Import Landed Cost Formula (With MPF Min/Max Traps)](https://pricegate-tools.leijiexuray.workers.dev/guides/amazon-fba-china-import-landed-cost-formula)
- **Zero-Downtime PostgreSQL Migrations (`/sql`)**
  - [`CREATE INDEX CONCURRENTLY`: Add PostgreSQL Indexes Without Blocking Writes](https://pricegate-tools.leijiexuray.workers.dev/guides/postgres-create-index-concurrently)
  - [Add `NOT NULL` and Change Column Types in PostgreSQL Without Downtime](https://pricegate-tools.leijiexuray.workers.dev/guides/postgres-add-not-null-without-downtime)
  - [PostgreSQL `ALTER COLUMN TYPE` Without a Full Table Rewrite (Expand & Contract)](https://pricegate-tools.leijiexuray.workers.dev/guides/postgres-alter-column-type-without-table-rewrite)
  - [How to Run `CREATE INDEX CONCURRENTLY` in Alembic and Prisma Without Failures](https://pricegate-tools.leijiexuray.workers.dev/guides/alembic-prisma-create-index-concurrently)
- **Supabase RLS, Webhooks & AI Route Security (`/vibe`)**
  - [Supabase RLS Checklist Before You Launch](https://pricegate-tools.leijiexuray.workers.dev/guides/supabase-rls-checklist)
  - [Verify Stripe Webhook Signatures in the Next.js App Router](https://pricegate-tools.leijiexuray.workers.dev/guides/verify-stripe-webhook-signature-nextjs)
  - [Fix Exposed Supabase `service_role` Keys in Next.js Client Bundles](https://pricegate-tools.leijiexuray.workers.dev/guides/fix-exposed-supabase-service-role-key-nextjs)
  - [Protect Next.js OpenAI & Anthropic API Routes From Bot Credit Drain](https://pricegate-tools.leijiexuray.workers.dev/guides/protect-nextjs-ai-api-routes-from-credit-drain)

---

## 4. Open-Source MIT GitHub Actions, Apify Store & Pro Kits

### Free MIT GitHub Actions (CI Pull Request Gates)
- **SQL Migration Safety Gate**: [github.com/leijiexuray-art/sql-migration-safety-gate-action](https://github.com/leijiexuray-art/sql-migration-safety-gate-action)
- **OpenAPI Breaking Diff & Security Gate**: [github.com/leijiexuray-art/openapi-breaking-diff-gate-action](https://github.com/leijiexuray-art/openapi-breaking-diff-gate-action)
- **Vibe-Code & Supabase RLS Security Gate**: [github.com/leijiexuray-art/vibe-security-gate-action](https://github.com/leijiexuray-art/vibe-security-gate-action)

### Managed Batch & MCP Automation
- **PriceGate Apify Store Actors**: [apify.com/pricegate](https://apify.com/pricegate) (bulk HTS catalog auditing, batch Factur-X/Peppol XML validation, and repository-wide CI scans)

### Downloadable Engineering & Automation Pro Kits
- **VibeGate Launch Security Kit ($19)**: [leijiexura.gumroad.com/l/fmvdpx](https://leijiexura.gumroad.com/l/fmvdpx) — Local repo scanner CLI, production `.cursorrules`, multi-tenant Supabase RLS SQL templates, raw-body Stripe/Creem webhook handlers, and 25-point launch checklist.
- **Cross-Border Tariff & EU E-Invoice n8n Automation Pack ($29)**: [leijiexura.gumroad.com/l/ptrflj](https://leijiexura.gumroad.com/l/ptrflj) — Import-ready n8n workflows, 10-SKU test CSV, Factur-X/Peppol compliance pipelines, and Apify MCP config.
- **PostgreSQL Lock-Gate & OpenAPI CI Pro Kit ($29)**: [leijiexura.gumroad.com/l/czrwen](https://leijiexura.gumroad.com/l/czrwen) — Production GitHub Actions workflows, pre-commit hooks, strict OpenAPI contract gates, and 12 zero-downtime PostgreSQL rewrite templates.

---

## 5. Local Development & Cloudflare Workers Deploy

```bash
# Run full unit & SEO integration test suite (Node 20+, zero npm install required)
node --test test/worker.test.mjs test/seo.test.mjs

# Preview locally with Wrangler
npx wrangler dev

# Deploy to Cloudflare Workers
npx wrangler deploy
```
