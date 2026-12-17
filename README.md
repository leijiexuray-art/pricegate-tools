# PriceGate Edge Tools (`pricegate-tools`)

Zero-dependency, **<2ms deterministic** Cloudflare Workers Edge API & Free Interactive Developer + Trade Compliance Suite.

- **Live Web App & Edge API**: [https://pricegate-tools.leijiexuray.workers.dev](https://pricegate-tools.leijiexuray.workers.dev)
- **Zero-Auth Remote MCP Server (Streamable HTTP)**: `https://pricegate-tools.leijiexuray.workers.dev/mcp` (`claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp`)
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

- **Shareable Permalinks & GitHub PR Markdown Reports**:
  - `/hts` supports stateless pre-filled URL permalinks (e.g. [`/hts?hts=7308.90.9590&origin=CN&val=50000&mode=ocean`](https://pricegate-tools.leijiexuray.workers.dev/hts?hts=7308.90.9590&origin=CN&val=50000&mode=ocean)) that auto-calculate on load, plus **Copy Shareable Link** and **Copy Markdown Table** buttons.
  - `/sql`, `/vibe`, `/openapi`, and `/einvoice` include **Copy PR Markdown Badge & Report** buttons for 1-click GitHub Pull Request audit summaries.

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

## 3. Technical & Compliance Guides (`/guides` — 30 Articles)

Browse all 30 guides at [`https://pricegate-tools.leijiexuray.workers.dev/guides`](https://pricegate-tools.leijiexuray.workers.dev/guides):

- **EU EN 16931 E-Invoicing (`/einvoice` — 6 Guides)**
  - [Factur-X & ZUGFeRD EN 16931 XML Validation Checklist (UN/CEFACT CII)](https://pricegate-tools.leijiexuray.workers.dev/guides/factur-x-en16931-xml-validation-checklist)
  - [Peppol BIS Billing 3.0 UBL 2.1 Invoice Errors Explained](https://pricegate-tools.leijiexuray.workers.dev/guides/peppol-bis-3-ubl-invoice-errors-explained)
  - [Germany B2B E-Invoicing Mandate: XRechnung vs ZUGFeRD Technical Guide](https://pricegate-tools.leijiexuray.workers.dev/guides/germany-xrechnung-zugferd-b2b-einvoice-mandate)
  - [Belgium B2B E-Invoicing Mandate (2026): Peppol BIS Billing 3.0 UBL Guide](https://pricegate-tools.leijiexuray.workers.dev/guides/belgium-peppol-bis-3-b2b-einvoice-mandate-2026)
  - [France B2B E-Invoicing Mandate (2026–2027): Factur-X CII & PDP XML Guide](https://pricegate-tools.leijiexuray.workers.dev/guides/france-factur-x-b2b-einvoice-mandate-2026)
  - [Fix EN 16931 BR-CO-15 Monetary & VAT Rounding Errors in UBL and Factur-X](https://pricegate-tools.leijiexuray.workers.dev/guides/en16931-br-co-15-vat-rounding-error-fix)
- **OpenAPI Contract & API Security Gates (`/openapi` — 3 Guides)**
  - [OpenAPI Breaking Changes Checklist: Gate Contract Regressions in CI](https://pricegate-tools.leijiexuray.workers.dev/guides/openapi-breaking-changes-checklist-ci)
  - [OpenAPI Security Audit: Catch Missing Auth Schemes & `security: []` Overrides](https://pricegate-tools.leijiexuray.workers.dev/guides/openapi-security-audit-missing-auth-schemes)
  - [OpenAPI SemVer Rules: When to Bump MAJOR, MINOR, or PATCH on REST APIs](https://pricegate-tools.leijiexuray.workers.dev/guides/openapi-semver-major-minor-patch-rules)
- **US HTS Tariffs, Industry Chapters & IEEPA (`/hts` — 9 Guides)**
  - [How to Estimate Section 301 Tariffs on China Imports](https://pricegate-tools.leijiexuray.workers.dev/guides/section-301-tariff-calculator-china-imports)
  - [MPF and HMF Customs Fees Explained (With Minimum and Maximum Caps)](https://pricegate-tools.leijiexuray.workers.dev/guides/mpf-hmf-customs-fees-explained)
  - [2025–2026 IEEPA Tariff Refund Eligibility Check: CBP Form 7501 Guide](https://pricegate-tools.leijiexuray.workers.dev/guides/ieepa-tariff-refund-eligibility-check)
  - [Section 232 Steel & Aluminum Derivative Tariffs: How Duty Stacking Works](https://pricegate-tools.leijiexuray.workers.dev/guides/section-232-steel-aluminum-derivative-tariffs)
  - [Amazon FBA China Import Landed Cost Formula (With MPF Min/Max Traps)](https://pricegate-tools.leijiexuray.workers.dev/guides/amazon-fba-china-import-landed-cost-formula)
  - [HTS Chapter 85 Tariffs: Lithium-Ion Batteries, Solar, Semiconductors & Electronics](https://pricegate-tools.leijiexuray.workers.dev/guides/hts-chapter-85-electronics-lithium-battery-tariffs)
  - [HTS Chapter 73 & 76 Steel and Aluminum Section 232 Tariff Calculator Guide](https://pricegate-tools.leijiexuray.workers.dev/guides/hts-chapter-73-steel-aluminum-section-232-calculator)
  - [HTS Chapter 94 Furniture, Seating & LED Lighting Tariffs on China Imports](https://pricegate-tools.leijiexuray.workers.dev/guides/hts-chapter-94-furniture-lighting-china-tariffs)
  - [HTS Chapter 84 Industrial Machinery, Pumps, Valves & CNC Parts Tariffs](https://pricegate-tools.leijiexuray.workers.dev/guides/hts-chapter-84-machinery-industrial-parts-tariffs)
- **Zero-Downtime PostgreSQL Migrations (`/sql` — 6 Guides)**
  - [`CREATE INDEX CONCURRENTLY`: Add PostgreSQL Indexes Without Blocking Writes](https://pricegate-tools.leijiexuray.workers.dev/guides/postgres-create-index-concurrently)
  - [Add `NOT NULL` and Change Column Types in PostgreSQL Without Downtime](https://pricegate-tools.leijiexuray.workers.dev/guides/postgres-add-not-null-without-downtime)
  - [PostgreSQL `ALTER COLUMN TYPE` Without a Full Table Rewrite (Expand & Contract)](https://pricegate-tools.leijiexuray.workers.dev/guides/postgres-alter-column-type-without-table-rewrite)
  - [How to Run `CREATE INDEX CONCURRENTLY` in Alembic and Prisma Without Failures](https://pricegate-tools.leijiexuray.workers.dev/guides/alembic-prisma-create-index-concurrently)
  - [PostgreSQL `lock_timeout`: Stop a 5ms `ALTER TABLE` From Causing an Outage](https://pricegate-tools.leijiexuray.workers.dev/guides/postgres-lock-timeout-prevent-migration-outages)
  - [`DROP INDEX CONCURRENTLY` & How to Clean Up `INVALID` PostgreSQL Indexes](https://pricegate-tools.leijiexuray.workers.dev/guides/postgres-drop-index-concurrently-invalid-cleanup)
- **Supabase RLS, Webhooks & AI Route Security (`/vibe` — 6 Guides)**
  - [Supabase RLS Checklist Before You Launch](https://pricegate-tools.leijiexuray.workers.dev/guides/supabase-rls-checklist)
  - [Verify Stripe Webhook Signatures in the Next.js App Router](https://pricegate-tools.leijiexuray.workers.dev/guides/verify-stripe-webhook-signature-nextjs)
  - [Fix Exposed Supabase `service_role` Keys in Next.js Client Bundles](https://pricegate-tools.leijiexuray.workers.dev/guides/fix-exposed-supabase-service-role-key-nextjs)
  - [Protect Next.js OpenAI & Anthropic API Routes From Bot Credit Drain](https://pricegate-tools.leijiexuray.workers.dev/guides/protect-nextjs-ai-api-routes-from-credit-drain)
  - [Why Supabase RLS `USING (true)` Leaks Your Database (And How to Fix It)](https://pricegate-tools.leijiexuray.workers.dev/guides/supabase-rls-using-true-vulnerability-fix)
  - [Verify Creem & Lemon Squeezy Webhook HMAC Signatures in Next.js App Router](https://pricegate-tools.leijiexuray.workers.dev/guides/creem-lemon-squeezy-webhook-hmac-verification-nextjs)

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
# Run full unit, MCP & SEO integration test suite (Node 20+, zero npm install required)
node --test test/worker.test.mjs test/seo.test.mjs test/mcp.test.mjs

# Preview locally with Wrangler
npx wrangler dev

# Deploy to Cloudflare Workers
npx wrangler deploy
```
