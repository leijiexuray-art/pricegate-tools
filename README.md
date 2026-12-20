# PriceGate Edge Tools (`pricegate-tools`)

[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/leijiexuray-art/pricegate-tools)
[![PriceGate MCP connector](https://glama.ai/mcp/connectors/io.github.leijiexuray-art/pricegate-tools/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.leijiexuray-art/pricegate-tools)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-leijiexuray-art-pricegate-tools-d6adb470/badge.svg)](https://www.tensorblock.co/mcp/servers/github-leijiexuray-art-pricegate-tools-d6adb470)

Zero-dependency, **<2ms deterministic** Cloudflare Workers Edge API, Zero-Auth Remote MCP Server, & Free Worldwide Compliance, Accounting + DevSecOps Suite.

- **Live Web App & Edge API**: [https://pricegate-tools.leijiexuray.workers.dev](https://pricegate-tools.leijiexuray.workers.dev)
- **Zero-Auth Remote MCP Server (Streamable HTTP — 7 Read-Only Tools)**: `https://pricegate-tools.leijiexuray.workers.dev/mcp` (`claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp`)
- **Official MCP Registry Identifier**: `io.github.leijiexuray-art/pricegate-tools` ([`server.json`](./server.json))
- **OpenAPI 3.1 Specification**: [https://pricegate-tools.leijiexuray.workers.dev/openapi.json](https://pricegate-tools.leijiexuray.workers.dev/openapi.json)
- **Privacy & Performance**: Pure Web Standards ES modules, zero external `npm` runtime dependencies, sub-2ms CPU time per request, and zero data retention (DSGVO/GDPR zero-storage — inputs are evaluated in memory and never stored).

---

## 1. Seven Free Interactive Online Playgrounds

| Playground | Live URL | What It Checks / Calculates |
| :--- | :--- | :--- |
| **US HTS Duty & IEEPA Calculator** | [`/hts`](https://pricegate-tools.leijiexuray.workers.dev/hts) | Base MFN + China Section 301 + Steel/Aluminum Section 232 + MPF (`$32.71`–`$634.62`) + Ocean HMF (`0.125%`) + 2025–2026 IEEPA tariff refund review flags |
| **ZUGFeRD & XRechnung → DATEV CSV** | [`/datev`](https://pricegate-tools.leijiexuray.workers.dev/datev) | Converts German UBL 2.1 (`<Invoice>`) & UN/CEFACT CII (`<CrossIndustryInvoice>`) e-invoices into authentic `EXTF;700;21;"Buchungsstapel"` CSV (`DDMM` Belegdatum, comma decimal `Umsatz`, 60-char `Buchungstext`, `BU-Schlüssel` `19%→9`, `7%→8`, SKR03/SKR04) |
| **Global 2026–2027 E-Invoice & QR Validator** | [`/global-einvoice`](https://pricegate-tools.leijiexuray.workers.dev/global-einvoice) | Validates **Poland KSeF FA(3)** + 10-digit `NIP`, **Saudi ZATCA Phase 2** + `TLV Base64 QR` Decoder, **France Factur-X Sept 2026 (`BT-47` Buyer SIREN)** + `SIREN/SIRET/TVA`, **Korea NTS 전자세금계산서** + `사업자등록번호`, **Japan Qualified Invoice (適格請求書)** + `T-Number`, and **Brazil NF-e 4.00 Reforma Tributária** `<IBSCBS>` + Numeric/Alphanumeric `CNPJ` |
| **EU Factur-X & Peppol EN 16931 Validator** | [`/einvoice`](https://pricegate-tools.leijiexuray.workers.dev/einvoice) | Validates both **UBL 2.1** (Peppol BIS Billing 3.0 / XRechnung UBL) and **UN/CEFACT CII** (Factur-X 1.0 / ZUGFeRD 2.x / XRechnung CII) XML against mandatory `BT-*` fields, EU VAT syntax, and `BR-CO-15` monetary totals |
| **PostgreSQL Migration Lock Checker** | [`/sql`](https://pricegate-tools.leijiexuray.workers.dev/sql) | Non-concurrent `CREATE/DROP INDEX`, `ALTER COLUMN TYPE` table rewrites, `NOT NULL` table scans, `DROP/TRUNCATE`, unbounded `UPDATE/DELETE`, plus zero-downtime safe rewrite SQL |
| **OpenAPI 3.x Breaking Diff & Security Gate** | [`/openapi`](https://pricegate-tools.leijiexuray.workers.dev/openapi) | Removed endpoints/methods, newly required query/path/header/cookie params, newly required `requestBody` properties, removed/narrowed `2xx` schemas, `security: []` auth regressions, `http://` / wildcard servers |
| **Vibe-Coded App & Supabase RLS Scanner** | [`/vibe`](https://pricegate-tools.leijiexuray.workers.dev/vibe) | Missing/disabled Supabase RLS, permissive `USING (true)` policies, exposed `service_role` keys, unverified Stripe/Creem webhooks, leaked API keys, unauth AI routes + Cursor Fix Prompt |

- **Shareable Permalinks, Instant DATEV CSV Export & GitHub PR Markdown Reports**:
  - `/hts` supports stateless pre-filled URL permalinks (e.g. [`/hts?hts=7308.90.9590&origin=CN&val=50000&mode=ocean`](https://pricegate-tools.leijiexuray.workers.dev/hts?hts=7308.90.9590&origin=CN&val=50000&mode=ocean)) that auto-calculate on load, plus **Copy Shareable Link** and **Copy Markdown Table** buttons.
  - `/datev` provides 1-click **Download DATEV EXTF .csv** and **Copy CSV** buttons for German XRechnung & ZUGFeRD XML files.
  - `/sql`, `/vibe`, `/openapi`, `/einvoice`, and `/global-einvoice` include **Copy PR Markdown Badge & Report** buttons for 1-click GitHub Pull Request audit summaries.

### Zero-Auth Remote MCP Tools (`/mcp` — 7 Read-Only Tools)

1. `calc_us_hts_duty` — Stacked US HTS MFN + Sec 301 + Sec 232 + MPF + HMF + IEEPA refund flag
2. `convert_einvoice_to_datev_csv` — German XRechnung / ZUGFeRD XML → `EXTF;700;21;"Buchungsstapel"` CSV
3. `validate_global_einvoice` — Poland KSeF FA(3) + NIP, Saudi ZATCA Phase 2 + TLV Base64 QR, France Factur-X 2026 + SIREN/SIRET/TVA, South Korea NTS 전자세금계산서 + 사업자등록번호, Japan PINT-JP + T-Number, Brazil NF-e IBS/CBS + Alphanumeric CNPJ
4. `validate_eu_einvoice` — EU EN 16931 Peppol BIS 3.0 UBL 2.1 & Factur-X / ZUGFeRD CII XML validator
5. `audit_postgres_migration` — PostgreSQL lock-risk auditor & zero-downtime safe SQL generator
6. `diff_openapi_contract` — OpenAPI 3.0/3.1 breaking contract & security regression gate
7. `scan_vibe_app_security` — Supabase RLS, webhook signature, secret & AI route scanner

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

### 2.6 ZUGFeRD / XRechnung to DATEV Buchungsstapel CSV (`POST /api/datev`)

```bash
curl -sS -X POST https://pricegate-tools.leijiexuray.workers.dev/api/datev \
  -H "content-type: application/json" \
  -d '{
    "konto": "8400",
    "gegenkonto": "70000",
    "xml": "<Invoice xmlns=\"urn:oasis:names:specification:ubl:schema:xsd:Invoice-2\" xmlns:cac=\"urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2\" xmlns:cbc=\"urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2\"><cbc:ID>XR-2026-4410</cbc:ID><cbc:IssueDate>2026-12-18</cbc:IssueDate><cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode><cac:AccountingSupplierParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>Seller GmbH</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty><cac:AccountingCustomerParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>Buyer AG</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty><cac:TaxTotal><cbc:TaxAmount currencyID=\"EUR\">190.00</cbc:TaxAmount></cac:TaxTotal><cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount currencyID=\"EUR\">1000.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID=\"EUR\">1190.00</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal></Invoice>"
  }'
```

### 2.7 Global 2026–2027 E-Invoice & Tax Checksum Validator (`POST /api/global-einvoice`)

```bash
curl -sS -X POST https://pricegate-tools.leijiexuray.workers.dev/api/global-einvoice \
  -H "content-type: application/json" \
  -d '{
    "country": "SA",
    "qrBase64": "AR9BbCBSaXlhZGggSW5kdXN0cmlhbCBUcmFkaW5nIENvAg8zMDAxMjM0NTY3MDAwMDMDFDIwMjYtMTItMThUMTQ6MzA6MDBaBAcxMTUwLjAwBQYxNTAuMDAGJ3NoYTI1Njo5Zjg2ZDA4MTg4NGM3ZDY1OWEyZmVhYTBjNTVhZDAxNQcpTUVVQ0lRRDdlY2RzYVNpZ25hdHVyZVBoYXNlMlN0YW1wU2FtcGxlPT0="
  }'
```

---

## 3. Technical & Multi-Language Compliance Guides (`/guides` — 45 Articles in 6 Languages)

Browse all 45 guides at [`https://pricegate-tools.leijiexuray.workers.dev/guides`](https://pricegate-tools.leijiexuray.workers.dev/guides):

- **Deutsch — DATEV EXTF CSV, ZUGFeRD & XRechnung (`/datev` — 3 Native Guides)**
  - [ZUGFeRD & XRechnung XML in DATEV Buchungsstapel CSV konvertieren (EXTF 700 Anleitung)](https://pricegate-tools.leijiexuray.workers.dev/guides/zugferd-xrechnung-datev-buchungsstapel-csv-konvertieren)
  - [DATEV BU-Schlüssel 8 & 9 bei E-Rechnungen: SKR03 / SKR04 Kontierung für XRechnung & ZUGFeRD](https://pricegate-tools.leijiexuray.workers.dev/guides/datev-bu-schluessel-9-8-skr03-skr04-e-rechnung-automatisierung)
  - [E-Rechnungspflicht B2B Deutschland (2025–2027): XRechnung & ZUGFeRD XML lokal prüfen & exportieren](https://pricegate-tools.leijiexuray.workers.dev/guides/e-rechnungspflicht-2025-2027-xrechnung-zugferd-validierung-dsgvo)
- **Polski — KSeF FA(3) 2026 & Walidacja NIP Modulo-11 (`/global-einvoice` — 3 Native Guides)**
  - [KSeF FA(3) Walidacja XML (2026): Lista kontrolna obowiązkowych pól Faktura ustrukturyzowana](https://pricegate-tools.leijiexuray.workers.dev/guides/ksef-fa-3-walidacja-xml-schemat-2026-lista-kontrolna)
  - [Algorytm walidacji NIP (Modulo 11): Wagi [6,5,7,2,3,4,5,6,7] i najczęstsze błędy w KSeF](https://pricegate-tools.leijiexuray.workers.dev/guides/algorytm-walidacji-nip-modulo-11-wagi-ksef)
  - [Najczęstsze błędy odrzucenia faktury w KSeF FA(3): Podmiot1, Podmiot2, daty ISO i kwota P_15](https://pricegate-tools.leijiexuray.workers.dev/guides/najczestsze-bledy-ksef-fa3-podmiot1-podmiot2-p15)
- **العربية — الفاتورة الإلكترونية السعودية زاتكا المرحلة الثانية وفك تشفير QR (`/global-einvoice` — 3 Native RTL Guides)**
  - [دليل التحقق من الفاتورة الإلكترونية زاتكا المرحلة الثانية (ZATCA Fatoora Phase 2 XML)](https://pricegate-tools.leijiexuray.workers.dev/guides/zatca-fatoora-phase-2-xml-ubl-validation-guide-ar)
  - [شرح فك تشفير باركود الفاتورة الإلكترونية ZATCA QR Code بصيغة TLV Base64](https://pricegate-tools.leijiexuray.workers.dev/guides/zatca-qr-code-tlv-base64-decoder-explained-ar)
  - [الرقم الضريبي السعودي المكون من 15 رقماً وأخطاء قواعد BR-KSA الشائعة وكيفية إصلاحها](https://pricegate-tools.leijiexuray.workers.dev/guides/saudi-vat-number-15-digits-br-ksa-errors-fix-ar)
- **日本語 — 適格請求書（インボイス制度）T番号モジュラス9 & Peppol PINT-JP (`/global-einvoice` — 3 Native Guides)**
  - [適格請求書（インボイス制度）T番号・法人番号13桁のチェックデジット計算式（モジュラス9）と検証方法](https://pricegate-tools.leijiexuray.workers.dev/guides/qualified-invoice-t-number-check-digit-modulo-9-ja)
  - [デジタルインボイス（Peppol PINT-JP）XML検証ガイド：適格請求書の必須項目と税率区分チェック](https://pricegate-tools.leijiexuray.workers.dev/guides/peppol-pint-jp-digital-invoice-xml-validation-ja)
  - [インボイス制度の軽減税率（8%）と標準税率（10%）の端数処理ルールとXMLエラー対策](https://pricegate-tools.leijiexuray.workers.dev/guides/japan-invoice-8-10-percent-tax-rounding-errors-ja)
- **Português (Brasil) — NF-e 4.00 Reforma Tributária IBS/CBS & CNPJ (`/global-einvoice` — 3 Native Guides)**
  - [NF-e 4.00 e Reforma Tributária (NT 2025.002): Guia Técnico das Tags IBSCBS, CBS e IBS para 2026–2027](https://pricegate-tools.leijiexuray.workers.dev/guides/nfe-4-00-reforma-tributaria-ibs-cbs-nt-2025-002-guia)
  - [Algoritmo de Validação de CNPJ (Módulo 11): Cálculo dos Dígitos Verificadores na NF-e](https://pricegate-tools.leijiexuray.workers.dev/guides/algoritmo-validacao-cnpj-modulo-11-nfe-xml)
  - [Principais Rejeições SEFAZ na NF-e 2026 (IBS/CBS, CNPJ e Totais vNF) e Como Validar no CI/CD](https://pricegate-tools.leijiexuray.workers.dev/guides/erros-rejeicao-sefaz-nfe-ibscbs-2026-como-corrigir)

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
- **Free 2026 AI Token-Diet & $1,500+ Developer Credits Starter Kit ($0+)**: [leijiexura.gumroad.com/l/tlqym](https://leijiexura.gumroad.com/l/tlqym) — Automated savings checklist CLI, token-diet `CLAUDE.md`, and Supabase RLS launch checklist.
- **VibeGate Launch Security Kit ($19)**: [leijiexura.gumroad.com/l/fmvdpx](https://leijiexura.gumroad.com/l/fmvdpx) — Local repo scanner CLI, production `.cursorrules`, multi-tenant Supabase RLS SQL templates, raw-body Stripe/Creem webhook handlers, and 25-point launch checklist.
- **Global E-Invoice & DATEV / KSeF / ZATCA Automation Pro Pack ($29)**: [leijiexura.gumroad.com/l/global-einvoice-datev-ksef-zatca-pack](https://leijiexura.gumroad.com/l/global-einvoice-datev-ksef-zatca-pack) — 100% air-gapped offline CLI + 3 n8n workflows for DATEV EXTF CSV, Poland KSeF FA(3), Saudi ZATCA Phase 2 TLV QR, France Factur-X, Japan T-Number, and Brazil NF-e IBS/CBS.
- **Cross-Border Tariff & EU E-Invoice n8n Automation Pack ($29)**: [leijiexura.gumroad.com/l/ptrflj](https://leijiexura.gumroad.com/l/ptrflj) — Import-ready n8n workflows, 10-SKU test CSV, Factur-X/Peppol compliance pipelines, and Apify MCP config.
- **PostgreSQL Lock-Gate & OpenAPI CI Pro Kit ($29)**: [leijiexura.gumroad.com/l/czrwen](https://leijiexura.gumroad.com/l/czrwen) — Production GitHub Actions workflows, pre-commit hooks, strict OpenAPI contract gates, and 12 zero-downtime PostgreSQL rewrite templates.
- **Global Viral Short-Video Clone & 7-Language RTL/CJK Ad Studio Kit ($39)**: [leijiexura.gumroad.com/l/ynpiw](https://leijiexura.gumroad.com/l/ynpiw) — Zero-API-cost 1080×1920 localized vertical video factory (Arabic/Hebrew RTL, Japanese, Korean, German, French, Polish, Portuguese, English) + Hypit SVML templates.
- **PriceGate All-Access 5-in-1 Agency & Engineering Bundle ($59 — Save $86)**: [leijiexura.gumroad.com/l/pricegate-all-access-bundle](https://leijiexura.gumroad.com/l/pricegate-all-access-bundle) — Complete access to all 5 commercial Pro Kits.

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
