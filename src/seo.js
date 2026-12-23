// SEO layer for PriceGate Edge Tools: robots, sitemap, IndexNow key, guides, meta + JSON-LD injection.

export const SITE = {
  origin: 'https://pricegate-tools.leijiexuray.workers.dev',
  name: 'PriceGate Edge Tools',
  lastmod: '2026-12-20',
};

export const INDEXNOW_KEY = '7f3c9a1e5b2d4c8f9a6e0b1d3c5f7a92';

// Paste the Google Search Console "HTML tag" content value here after adding the property.
export const GOOGLE_SITE_VERIFICATION = 'hJl-S9krADDUff7QPmabvEhb82qbBSIusz-w1FPMbIY';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------------------------------------------------------------------------
// Tool page metadata + FAQs (FAQ content is rendered visibly and as FAQPage JSON-LD)
// ---------------------------------------------------------------------------
export const TOOL_PAGES = {
  '/': {
    title: 'PriceGate Edge Tools — Free US HTS Tariff, DATEV CSV, Global E-Invoice, OpenAPI Diff, PG Lock & Supabase Scanners',
    description: 'Free online tools and JSON APIs: US HTS duty stack calculator, ZUGFeRD/XRechnung to DATEV CSV converter, Global KSeF/ZATCA/Japan/Brazil e-invoice validator, EU EN 16931 validator, OpenAPI breaking diff checker, PostgreSQL lock auditor, and Supabase RLS scanner.',
    appName: null,
    faqs: [
      ['Are these tools free?', 'Yes. All 7 web tools, their JSON API endpoints, and the Remote MCP server (/mcp) are free to use on Cloudflare Workers with no signup required.'],
      ['Do you store the data I paste?', 'No. Inputs (SQL, code, OpenAPI specs, e-invoice XML, ZATCA QR codes) are processed in memory for the single request and are never stored or logged.'],
      ['Can I call the tools from code, CI, or Claude Code / Cursor?', 'Yes. Every tool exposes a CORS-enabled POST endpoint (/api/hts, /api/datev, /api/global-einvoice, /api/einvoice, /api/sql, /api/openapi, /api/vibe) documented in /openapi.json and a zero-auth Streamable HTTP MCP server at /mcp.'],
    ],
  },
  '/hts': {
    title: 'Free US HTS Tariff & Duty Stack Calculator — Section 301, 232, MPF, HMF',
    description: 'Estimate stacked US import duties for an HTS code: base MFN rate, Section 301 (China), Section 232 (steel/aluminum), MPF and HMF fees, plus a 2025–2026 IEEPA review flag.',
    appName: 'US HTS Duty Stack Calculator',
    category: 'FinanceApplication',
    faqs: [
      ['What does the duty stack include?', 'The estimate adds the base MFN rate, Section 301 for China-origin goods, Section 232 for steel and aluminum chapters, the Merchandise Processing Fee (MPF) and the Harbor Maintenance Fee (HMF) for ocean shipments.'],
      ['How is MPF calculated?', 'MPF is a percentage of the entered value with a statutory minimum and maximum per entry. CBP adjusts the minimum and maximum each fiscal year, so confirm the current values before filing.'],
      ['When does HMF apply?', 'HMF (0.125% of value) applies to cargo arriving by vessel at US ports. Air, truck and rail shipments do not pay HMF.'],
      ['Is this a substitute for a customs broker?', 'No. It is a fast estimate for planning and pricing. Rates, exclusions and Chapter 99 provisions change; confirm classification and rates with HTSUS, CBP rulings or a licensed customs broker.'],
    ],
  },
  '/sql': {
    title: 'Free PostgreSQL Migration Lock Checker — Find ACCESS EXCLUSIVE Locks Before Deploy',
    description: 'Paste a PostgreSQL migration to detect blocking locks: CREATE INDEX without CONCURRENTLY, ALTER COLUMN TYPE rewrites, SET NOT NULL scans, destructive drops and unbounded UPDATE/DELETE. Get safe rewrite SQL.',
    appName: 'PostgreSQL Migration Lock Checker',
    category: 'DeveloperApplication',
    faqs: [
      ['Why does CREATE INDEX block writes?', 'A plain CREATE INDEX takes a SHARE lock on the table, which blocks INSERT, UPDATE and DELETE until the build finishes. CREATE INDEX CONCURRENTLY avoids blocking writes at the cost of a slower build.'],
      ['Can I run CREATE INDEX CONCURRENTLY inside a transaction?', 'No. It cannot run inside a transaction block, so migration tools that wrap each file in a transaction need that step marked as non-transactional.'],
      ['Is ALTER TABLE ADD COLUMN with a DEFAULT safe?', 'Since PostgreSQL 11, adding a column with a constant (non-volatile) default is a fast metadata change. Volatile defaults or type changes can still rewrite the whole table.'],
      ['How do I add NOT NULL without a long lock?', 'Add a CHECK (col IS NOT NULL) NOT VALID constraint, run VALIDATE CONSTRAINT, then SET NOT NULL. On PostgreSQL 12+ the validated check lets SET NOT NULL skip the full table scan.'],
    ],
  },
  '/vibe': {
    title: 'Free Supabase RLS & Next.js Security Scanner — Webhooks, Secrets, AI Routes',
    description: 'Scan SQL migrations and Next.js route code for missing Supabase Row Level Security, USING (true) policies, exposed service_role keys, unverified Stripe/Creem webhooks and unauthenticated AI routes.',
    appName: 'Supabase RLS & Next.js Security Scanner',
    category: 'SecurityApplication',
    faqs: [
      ['What happens if a Supabase table has no RLS?', 'Tables in an exposed schema without Row Level Security can be read or written by anyone with your public anon key through the auto-generated API.'],
      ['Is USING (true) safe?', 'Only for data that is intentionally public and read-only. For user data, scope policies to the owner, for example USING (auth.uid() = user_id).'],
      ['Why must webhooks use the raw body?', 'Signature verification (for example stripe.webhooks.constructEvent) is computed over the exact raw request bytes. Parsing JSON first changes the payload and breaks verification.'],
      ['Can the service_role key be used in the browser?', 'No. The service_role key bypasses RLS entirely. Keep it on the server only and never prefix it with NEXT_PUBLIC_ or VITE_.'],
    ],
  },
  '/openapi': {
    title: 'Free OpenAPI 3.x Breaking Change Checker & API Security Auditor',
    description: 'Compare Old vs New OpenAPI 3.0/3.1 JSON specs to catch removed endpoints, newly required query/body parameters, narrowed 2xx response schemas, removed auth schemes, and insecure HTTP servers.',
    appName: 'OpenAPI Breaking Diff & Security Auditor',
    category: 'DeveloperApplication',
    faqs: [
      ['What counts as a breaking change in OpenAPI 3.x?', 'Removing a path or HTTP method, adding a new required query/path/header/cookie parameter, adding a required requestBody property, or removing/changing the type of a 2xx response property all break existing API consumers.'],
      ['How do I evolve an OpenAPI contract safely?', 'Use additive changes: add optional request parameters with server-side defaults, add new optional fields to 2xx responses, and mark old endpoints deprecated: true before sunsetting them in a new versioned path.'],
      ['How does security: [] create an API vulnerability?', 'In OpenAPI 3.x, an operation-level security: [] (or an empty {} object inside security) overrides the global security requirement and documents the endpoint as unauthenticated. State-mutating POST, PUT, PATCH and DELETE routes should always enforce an explicit security scheme.'],
      ['Can I run this OpenAPI diff gate in GitHub Actions?', 'Yes. Call POST /api/openapi from any CI runner or add the open-source openapi-breaking-diff-gate-action workflow to block breaking contract PRs automatically.'],
    ],
  },
  '/einvoice': {
    title: 'Free EU Factur-X, ZUGFeRD & Peppol BIS 3.0 EN 16931 XML Validator',
    description: 'Validate EU EN 16931 e-invoice XML online: supports both UBL 2.1 (Peppol BIS Billing 3.0, XRechnung UBL) and UN/CEFACT CII (Factur-X 1.0, ZUGFeRD 2.x, XRechnung CII) with BR-CO-15 total checks.',
    appName: 'EU Factur-X & Peppol EN 16931 XML Validator',
    category: 'FinanceApplication',
    faqs: [
      ['Which EU e-invoice XML syntaxes are supported?', 'The validator supports both EN 16931 syntaxes: OASIS UBL 2.1 (<Invoice>, used by Peppol BIS Billing 3.0 and XRechnung UBL) and UN/CEFACT Cross Industry Invoice (<rsm:CrossIndustryInvoice>, used by Factur-X 1.0, ZUGFeRD 2.x and XRechnung CII).'],
      ['What is rule BR-CO-15 in EN 16931?', 'BR-CO-15 requires that the Invoice total amount with VAT (BT-112, TaxInclusiveAmount / GrandTotalAmount) equals the Invoice total amount without VAT (BT-109) plus the Invoice total VAT amount (BT-110). Even a few cents of rounding drift causes Peppol and tax portal rejection.'],
      ['Why do Factur-X CII dates fail validation?', 'UN/CEFACT CII requires issue dates inside <udt:DateTimeString format="102"> formatted as 8 digits (YYYYMMDD), whereas UBL 2.1 requires <cbc:IssueDate> formatted with hyphens (YYYY-MM-DD). Mixing the two formats is a top rejection error.'],
      ['Is my invoice XML stored on your server?', 'No. Validation executes deterministically in memory on a Cloudflare Worker in under 2ms with zero database, logging, or data retention.'],
    ],
  },
  '/datev': {
    title: 'Free ZUGFeRD & XRechnung to DATEV Buchungsstapel CSV Converter (EXTF 700 · DSGVO Zero-Storage)',
    description: 'Convert German XRechnung (UBL 2.1) and ZUGFeRD 2.x / Factur-X (UN/CEFACT CII) XML e-invoices into authentic semicolon-delimited DATEV EXTF 700 Buchungsstapel CSV with BU-Schlüssel 8/9 and SKR03/SKR04 accounts.',
    appName: 'ZUGFeRD & XRechnung to DATEV Buchungsstapel CSV Converter',
    category: 'FinanceApplication',
    faqs: [
      ['Which e-invoice XML formats can be converted to DATEV CSV?', 'Both German EN 16931 syntaxes are supported: XRechnung / Peppol BIS 3.0 UBL 2.1 (<Invoice> and <CreditNote>) and ZUGFeRD 2.x / Factur-X UN/CEFACT CII (<rsm:CrossIndustryInvoice>).'],
      ['How are DATEV BU-Schlüssel tax keys mapped?', 'Standard German 19% VAT maps automatically to DATEV BU-Schlüssel 9, reduced 7% VAT maps to BU-Schlüssel 8, and 0% tax-exempt items map to 0, alongside configurable SKR03 (8400/3400) or SKR04 (4400) accounts.'],
      ['Does the CSV include the official EXTF 700 Buchungsstapel header?', 'Yes. The converter outputs the semicolon-delimited EXTF;700;21;"Buchungsstapel" metadata header row, official DATEV column header row, and formatted booking row with German comma decimals (e.g. 1190,00) and DDMM Belegdatum.'],
      ['Is conversion DSGVO / GDPR compliant?', 'Yes. Processing runs statelessly in memory in under 2ms with zero database, zero logging, and zero retention of invoice data.'],
    ],
  },
  '/global-einvoice': {
    title: 'Free Global 2026–2027 E-Invoice & Tax Checksum Validator — KSeF FA(3), ZATCA QR, Japan T-Number, Brazil NF-e',
    description: 'Validate mandatory 2026–2027 global e-invoices and national tax ID checksums online: Poland KSeF FA(3) & NIP Modulo-11, Saudi ZATCA Fatoora Phase 2 & TLV Base64 QR decoder, Japan Qualified Invoice T-Number Modulo-9, and Brazil NF-e 4.00 IBS/CBS & CNPJ.',
    appName: 'Global E-Invoice & Tax Checksum Validator',
    category: 'FinanceApplication',
    faqs: [
      ['How is the Polish NIP checksum validated for KSeF FA(3)?', 'The validator checks 10-digit Polish NIP numbers using official Modulo-11 weights [6, 5, 7, 2, 3, 4, 5, 6, 7] (where remainder 10 is strictly invalid) alongside mandatory KSeF FA(3) elements KodFormularza, P_1, P_2, Podmiot1, Podmiot2, and P_15.'],
      ['Can I decode a standalone Saudi ZATCA Fatoora Base64 QR code?', 'Yes. Paste either a full ZATCA Phase 2 UBL 2.1 XML invoice or a standalone Base64 QR string to decode Tag-Length-Value (TLV) tags 1–5 (Seller, 15-digit 3...3 VAT TRN, Timestamp, Invoice Total, VAT Total) and detect Phase 2 ECDSA stamp tags 6–9.'],
      ['How does Japan Qualified Invoice (適格請求書) T-Number validation work?', 'It verifies the T + 13-digit registration number against Japan National Tax Agency Corporate Number Modulo-9 check-digit rules (9 - (weightedSum mod 9)) and audits 8% reduced vs 10% standard consumption tax subtotals.'],
      ['What does the Brazil NF-e 4.00 Reforma Tributária check cover?', 'It validates 14-digit Brazilian issuer/recipient CNPJs using exact 2-digit Modulo-11 checksums and checks Nota Técnica 2025.002 <IBSCBS> / <IBSCBSTot> tags (CBS and IBS) required for Brazil’s 2026–2027 tax reform transition.'],
    ],
  },
};

// ---------------------------------------------------------------------------
// Long-tail guides (static content pages)
// ---------------------------------------------------------------------------
export const GUIDES = [
  {
    slug: 'section-301-tariff-calculator-china-imports',
    title: 'How to Estimate Section 301 Tariffs on China Imports (Duty Stack Walkthrough)',
    description: 'Step-by-step walkthrough of how Section 301 duties stack on top of the base MFN rate, Section 232, MPF and HMF for goods of Chinese origin, with a free calculator.',
    tool: '/hts',
    sections: [
      ['Why a single rate is not enough', '<p>For many goods of Chinese origin the amount you pay at entry is a <strong>stack</strong> of separate charges: the base MFN duty from the HTSUS, an additional Section 301 duty under Chapter 99, sometimes a Section 232 duty for steel or aluminum, and processing fees. Quoting a landed cost from the base rate alone routinely under-prices goods by 25% or more.</p>'],
      ['The five layers', '<ol><li><strong>Base MFN rate</strong> &mdash; from the 10-digit HTSUS classification.</li><li><strong>Section 301</strong> &mdash; an additional percentage for covered China-origin products, listed under Chapter 99 headings; the rate depends on the list the product falls under.</li><li><strong>Section 232</strong> &mdash; additional duties on covered steel and aluminum articles and derivatives.</li><li><strong>MPF</strong> &mdash; Merchandise Processing Fee, a percentage of value with a per-entry minimum and maximum that CBP updates each fiscal year.</li><li><strong>HMF</strong> &mdash; Harbor Maintenance Fee of 0.125% for vessel arrivals.</li></ol>'],
      ['Worked example', '<p>Entered value $25,000, HTS 8507.60 (lithium-ion batteries), China origin, ocean freight. The calculator adds the base rate, the applicable Section 301 percentage, MPF (bounded by its min/max) and HMF, then reports total duty and fees, effective rate and landed cost. Try it with your own code in the <a href="/hts">free calculator</a> or call <code>POST /api/hts</code>.</p>'],
      ['Before you rely on the number', '<p>Exclusions, rate changes and classification disputes are common. Treat the result as a planning estimate and confirm with HTSUS, CBP rulings or a licensed customs broker before filing.</p>'],
    ],
  },
  {
    slug: 'mpf-hmf-customs-fees-explained',
    title: 'MPF and HMF Customs Fees Explained (With Minimum and Maximum Caps)',
    description: 'What the Merchandise Processing Fee and Harbor Maintenance Fee are, when they apply, how the MPF minimum and maximum work, and how to include them in landed cost.',
    tool: '/hts',
    sections: [
      ['Merchandise Processing Fee (MPF)', '<p>MPF is charged on formal entries as a percentage of the entered value, bounded by a minimum and a maximum per entry. Because CBP adjusts the bounds every fiscal year (starting October 1), always check the current figures. Small shipments often pay the minimum; very large entries hit the cap.</p>'],
      ['Harbor Maintenance Fee (HMF)', '<p>HMF is 0.125% of the value of commercial cargo unloaded at US ports from vessels. It does not apply to air, truck or rail shipments.</p>'],
      ['Including them in landed cost', '<p>Landed cost = entered value + duties (MFN, Section 301, Section 232) + MPF + HMF + freight and insurance. The <a href="/hts">duty stack calculator</a> adds MPF and HMF automatically based on value and transport mode.</p>'],
    ],
  },
  {
    slug: 'postgres-create-index-concurrently',
    title: 'CREATE INDEX CONCURRENTLY: Add PostgreSQL Indexes Without Blocking Writes',
    description: 'Why a plain CREATE INDEX blocks writes, how CREATE INDEX CONCURRENTLY works, its transaction-block restriction, and how to recover from an INVALID index.',
    tool: '/sql',
    sections: [
      ['The problem', '<p>A plain <code>CREATE INDEX</code> takes a <code>SHARE</code> lock, which blocks <code>INSERT</code>, <code>UPDATE</code> and <code>DELETE</code> on the table until the build completes. On a large, busy table that is an outage.</p>'],
      ['The fix', '<pre>CREATE INDEX CONCURRENTLY idx_orders_user_id ON orders (user_id);</pre><p>The concurrent build scans the table twice and waits for existing transactions, so it is slower, but normal reads and writes keep flowing.</p>'],
      ['Gotchas', '<ul><li>It cannot run inside a transaction block &mdash; mark the migration step as non-transactional.</li><li>If it fails, it leaves an <code>INVALID</code> index behind. Drop it (<code>DROP INDEX CONCURRENTLY</code>) and retry.</li><li>Set a <code>lock_timeout</code> for the rest of the migration so a queued lock cannot pile up traffic.</li></ul>'],
      ['Catch it automatically', '<p>Paste your migration into the <a href="/sql">free lock checker</a>, or run the open-source <a href="https://github.com/leijiexuray-art/sql-migration-safety-gate-action">SQL Migration Safety Gate</a> GitHub Action on every pull request.</p>'],
    ],
  },
  {
    slug: 'postgres-add-not-null-without-downtime',
    title: 'Add NOT NULL and Change Column Types in PostgreSQL Without Downtime',
    description: 'Safe patterns for SET NOT NULL, adding columns with defaults, and changing column types in PostgreSQL using NOT VALID constraints and expand-and-contract migrations.',
    tool: '/sql',
    sections: [
      ['SET NOT NULL scans the table', '<p><code>ALTER TABLE ... ALTER COLUMN ... SET NOT NULL</code> holds an <code>ACCESS EXCLUSIVE</code> lock while it scans every row. Use a validated check constraint first:</p><pre>ALTER TABLE invoices ADD CONSTRAINT invoices_tax_id_nn CHECK (tax_id IS NOT NULL) NOT VALID;\nALTER TABLE invoices VALIDATE CONSTRAINT invoices_tax_id_nn;\nALTER TABLE invoices ALTER COLUMN tax_id SET NOT NULL;</pre><p>On PostgreSQL 12+, the last step uses the validated constraint and skips the full scan.</p>'],
      ['Adding a column with a default', '<p>Since PostgreSQL 11, adding a column with a constant default is a quick metadata change. Volatile defaults (for example <code>random()</code>) still rewrite the table.</p>'],
      ['Changing a column type', '<p>Most type changes rewrite the table. Use expand-and-contract: add a new column, backfill in batches, dual-write from the application, switch reads, then drop the old column in a later release.</p>'],
      ['Check a migration now', '<p>The <a href="/sql">free lock checker</a> flags these patterns and outputs a safer rewrite.</p>'],
    ],
  },
  {
    slug: 'supabase-rls-checklist',
    title: 'Supabase RLS Checklist Before You Launch',
    description: 'A practical Row Level Security checklist for Supabase apps: enable RLS on every exposed table, write owner-scoped policies, avoid USING (true), and keep the service_role key server-side.',
    tool: '/vibe',
    sections: [
      ['1. Enable RLS on every exposed table', '<pre>ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;</pre><p>Without it, your public anon key can read and write the table through the generated API.</p>'],
      ['2. Scope policies to the owner', '<pre>CREATE POLICY "profiles_owner" ON public.profiles\n  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);</pre>'],
      ['3. Treat USING (true) as public', '<p>A <code>USING (true)</code> policy makes rows readable by everyone. Keep it only for intentionally public, read-only data.</p>'],
      ['4. Keep service_role on the server', '<p>The service_role key bypasses RLS. Never ship it to the browser or prefix it with <code>NEXT_PUBLIC_</code>.</p>'],
      ['5. Scan before every deploy', '<p>Paste migrations and route files into the <a href="/vibe">free scanner</a>, or add the <a href="https://github.com/leijiexuray-art/vibe-security-gate-action">Vibe Security Gate</a> GitHub Action to CI.</p>'],
    ],
  },
  {
    slug: 'verify-stripe-webhook-signature-nextjs',
    title: 'Verify Stripe Webhook Signatures in the Next.js App Router',
    description: 'How to verify Stripe webhook signatures in a Next.js App Router route handler using the raw request body, and the common mistake that breaks verification.',
    tool: '/vibe',
    sections: [
      ['The common mistake', '<p>Calling <code>await req.json()</code> before verification changes the payload, so the signature check fails &mdash; or worse, teams skip verification and trust any POST.</p>'],
      ['Correct handler', '<pre>export async function POST(req: Request) {\n  const body = await req.text();\n  const sig = req.headers.get("stripe-signature") ?? "";\n  const event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);\n  // handle event.type idempotently\n  return new Response("ok");\n}</pre>'],
      ['Also do this', '<ul><li>Store processed event IDs to make handlers idempotent.</li><li>Return 2xx quickly and do heavy work asynchronously.</li><li>Never log the webhook secret.</li></ul>'],
      ['Scan your route', '<p>The <a href="/vibe">free scanner</a> flags webhook handlers that parse the body without verifying a signature.</p>'],
    ],
  },
  {
    slug: 'factur-x-en16931-xml-validation-checklist',
    title: 'Factur-X & ZUGFeRD EN 16931 XML Validation Checklist (UN/CEFACT CII)',
    description: 'Pre-flight checklist for Factur-X 1.0 and ZUGFeRD 2.x UN/CEFACT CrossIndustryInvoice XML files: guideline IDs, format="102" dates, schemeID="VA" VAT numbers, and BR-CO-15 totals.',
    tool: '/einvoice',
    sections: [
      ['1. Verify the CII root and EN 16931 guideline context (BT-24)', '<p>Every Factur-X 1.0 (EN 16931 / Comfort profile) and ZUGFeRD 2.x XML file embedded inside a PDF/A-3 invoice uses the UN/CEFACT <code>rsm:CrossIndustryInvoice</code> root and must declare its specification identifier in <code>BT-24</code>:</p><pre>&lt;rsm:ExchangedDocumentContext&gt;\n  &lt;ram:GuidelineSpecifiedDocumentContextParameter&gt;\n    &lt;ram:ID&gt;urn:cen.eu:en16931:2017&lt;/ram:ID&gt;\n  &lt;/ram:GuidelineSpecifiedDocumentContextParameter&gt;\n&lt;/rsm:ExchangedDocumentContext&gt;</pre>'],
      ['2. Format IssueDateTime as YYYYMMDD with format="102" (BT-2)', '<p>Unlike UBL 2.1 (which uses <code>YYYY-MM-DD</code>), CII mandates compact 8-digit dates tagged with attribute <code>format="102"</code>. Using hyphens or omitting <code>format="102"</code> fails XSD and Schematron checks immediately:</p><pre>&lt;rsm:ExchangedDocument&gt;\n  &lt;ram:ID&gt;FX-2026-0401&lt;/ram:ID&gt;\n  &lt;ram:IssueDateTime&gt;\n    &lt;udt:DateTimeString format="102"&gt;20261218&lt;/udt:DateTimeString&gt;\n  &lt;/ram:IssueDateTime&gt;\n&lt;/rsm:ExchangedDocument&gt;</pre>'],
      ['3. Tag Seller VAT with schemeID="VA" (BT-31)', '<p>Under <code>ram:SellerTradeParty</code>, your EU VAT registration number must begin with its 2-letter ISO country prefix (e.g. <code>FR</code>, <code>DE</code>, <code>NL</code>) and carry <code>schemeID="VA"</code> (distinct from <code>schemeID="FC"</code> local fiscal numbers):</p><pre>&lt;ram:SpecifiedTaxRegistration&gt;\n  &lt;ram:ID schemeID="VA"&gt;FR12345678901&lt;/ram:ID&gt;\n&lt;/ram:SpecifiedTaxRegistration&gt;</pre>'],
      ['4. Reconcile BR-CO-15 header monetary totals before PDF embedding', '<p>Ensure <code>TaxBasisTotalAmount + TaxTotalAmount == GrandTotalAmount</code> and at least one <code>ram:IncludedSupplyChainTradeLineItem</code> exists. Test your extracted XML in the <a href="/einvoice">free EN 16931 validator</a>, or automate ERP pre-validation with the <a href="https://leijiexura.gumroad.com/l/ptrflj">Tariff &amp; EU E-Invoice n8n Pack</a>.</p>'],
    ],
  },
  {
    slug: 'peppol-bis-3-ubl-invoice-errors-explained',
    title: 'Peppol BIS Billing 3.0 UBL 2.1 Invoice Errors Explained (And How to Fix Them)',
    description: 'Fix the most common Peppol BIS Billing 3.0 UBL 2.1 rejection errors: missing CustomizationID/ProfileID, PartyTaxScheme VAT formatting, BR-CO-15 rounding drift, and missing line items.',
    tool: '/einvoice',
    sections: [
      ['Missing CustomizationID and ProfileID (BT-24 & BT-23)', '<p>Peppol Access Points reject UBL 2.1 <code>&lt;Invoice&gt;</code> documents that omit the Peppol BIS 3.0 CIUS specification and process identifiers right below the root element:</p><pre>&lt;cbc:CustomizationID&gt;urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0&lt;/cbc:CustomizationID&gt;\n&lt;cbc:ProfileID&gt;urn:fdc:peppol.eu:2017:poacc:billing:01:1.0&lt;/cbc:ProfileID&gt;</pre>'],
      ['Putting Seller VAT in PartyLegalEntity instead of PartyTaxScheme (BT-31)', '<p>A frequent UBL mistake is placing the VAT number only inside <code>PartyLegalEntity/cbc:CompanyID</code> (which is <code>BT-30</code>, the commercial register number). Peppol requires <code>BT-31</code> inside <code>cac:PartyTaxScheme</code> with <code>TaxScheme/cbc:ID</code> set to <code>VAT</code>:</p><pre>&lt;cac:PartyTaxScheme&gt;\n  &lt;cbc:CompanyID&gt;DE123456789&lt;/cbc:CompanyID&gt;\n  &lt;cac:TaxScheme&gt;&lt;cbc:ID&gt;VAT&lt;/cbc:ID&gt;&lt;/cac:TaxScheme&gt;\n&lt;/cac:PartyTaxScheme&gt;</pre>'],
      ['BR-CO-15 LegalMonetaryTotal rounding mismatches', '<p>Calculate VAT per tax category subtotal first, round to 2 decimals, and sum into <code>TaxInclusiveAmount = TaxExclusiveAmount + TaxTotal/TaxAmount</code>. Summing unrounded line-level gross numbers causes <code>0.01–0.05 EUR</code> drift that triggers <code>BR-CO-15</code>.</p>'],
      ['Validate UBL 2.1 in <2ms', '<p>Paste your Peppol UBL XML into the <a href="/einvoice">free Peppol &amp; EN 16931 validator</a> or batch-validate thousands of supplier invoices via the <a href="https://apify.com/pricegate/pricegate-6">PriceGate E-Invoice Apify Actor</a>.</p>'],
    ],
  },
  {
    slug: 'germany-xrechnung-zugferd-b2b-einvoice-mandate',
    title: 'Germany B2B E-Invoicing Mandate: XRechnung vs ZUGFeRD Technical Guide',
    description: 'Engineering guide to Germany’s EN 16931 B2B e-invoice mandate: choosing between XRechnung (UBL/CII) and ZUGFeRD 2.x, mandatory BT fields, and automated XML validation.',
    tool: '/einvoice',
    sections: [
      ['Structured EN 16931 XML replaces plain PDFs', '<p>Under Germany&rsquo;s B2B e-invoicing rules (<em>Wachstumschancengesetz</em>), a compliant electronic invoice (<em>E-Rechnung</em>) must conform to European standard <strong>EN 16931</strong> in machine-readable XML. A standard visual PDF or scanned image is classified as an &ldquo;other invoice&rdquo; rather than a structured e-invoice.</p>'],
      ['XRechnung vs ZUGFeRD 2.x (Factur-X)', '<ul><li><strong>XRechnung</strong> &mdash; Pure XML (either UBL 2.1 or UN/CEFACT CII) with strict German CIUS rules, including Buyer Reference <code>BT-10</code> (<em>Leitweg-ID</em> for public-sector buyers) and seller contact details.</li><li><strong>ZUGFeRD 2.x (EN 16931 / Extended)</strong> &mdash; Hybrid PDF/A-3 containing both a human-readable layout and an attached UN/CEFACT CII XML payload identical to French Factur-X 1.0.</li></ul>'],
      ['Core technical fields every German B2B receiver checks', '<p>Receivers must be capable of parsing both UBL 2.1 and CII syntaxes. Ensure every outbound and inbound XML carries <code>BT-1</code> (Invoice ID), <code>BT-2</code> (Issue Date), <code>BT-5</code> (ISO 4217 currency), <code>BT-24</code> (EN 16931 / XRechnung CustomizationID), <code>BT-27/BT-44</code> (Seller &amp; Buyer legal names), <code>BT-31</code> (EU VAT ID), and balanced <code>BR-CO-15</code> totals.</p>'],
      ['Embed pre-flight validation into your billing API', '<p>Call <code>POST /api/einvoice</code> before dispatching invoices or test sample payloads interactively in the <a href="/einvoice">free EU E-Invoice XML validator</a>.</p>'],
    ],
  },
  {
    slug: 'openapi-breaking-changes-checklist-ci',
    title: 'OpenAPI Breaking Changes Checklist: Gate Contract Regressions in CI',
    description: 'Which OpenAPI 3.0 and 3.1 edits break existing API clients, how to make additive backward-compatible changes, and how to block breaking diffs in GitHub Actions.',
    tool: '/openapi',
    sections: [
      ['The 4 highest-impact breaking OpenAPI changes', '<ol><li><strong>Removing a path or HTTP method</strong> &mdash; Deleting <code>DELETE /v1/orders/{id}</code> immediately causes <code>404/405</code> failures in deployed SDKs.</li><li><strong>Adding a required parameter</strong> &mdash; Adding <code>required: true</code> on a query, header, path, or cookie parameter rejects existing requests with <code>400 Bad Request</code>.</li><li><strong>Adding a required requestBody property</strong> &mdash; Expanding <code>schema.required</code> in <code>requestBody</code> breaks older mobile and webhook clients.</li><li><strong>Removing or re-typing 2xx response fields</strong> &mdash; Dropping a <code>200</code> status or changing <code>total</code> from <code>number</code> to <code>string</code> crashes typed deserializers.</li></ol>'],
      ['Safe additive evolution pattern', '<pre>// Breaking: new required query parameter\n{ "name": "tenantId", "in": "query", "required": true }\n\n// Safe: optional parameter + server-side fallback from auth token\n{ "name": "tenantId", "in": "query", "required": false, "schema": { "type": "string" } }</pre>'],
      ['Automate the diff gate on every pull request', '<p>Compare your base branch <code>openapi.json</code> against the PR candidate spec using the <a href="/openapi">free OpenAPI Breaking Diff Auditor</a>, or drop the open-source <a href="https://github.com/leijiexuray-art/openapi-breaking-diff-gate-action">OpenAPI Breaking Diff Gate</a> GitHub Action into <code>.github/workflows/</code>.</p>'],
    ],
  },
  {
    slug: 'openapi-security-audit-missing-auth-schemes',
    title: 'OpenAPI Security Audit: Catch Missing Auth Schemes & security: [] Overrides',
    description: 'How operation-level security: [] silently disables global OpenAPI 3.x authentication, why state-mutating endpoints need explicit schemes, and how to audit specs automatically.',
    tool: '/openapi',
    sections: [
      ['How security: [] silently strips global authentication', '<p>In OpenAPI 3.0 and 3.1, declaring top-level <code>"security": [{ "bearerAuth": [] }]</code> protects operations by default &mdash; <em>unless</em> an individual operation declares <code>"security": []</code> or includes an empty object <code>[{}]</code>. Code generators and API gateways often interpret that override literally and expose the route without JWT verification:</p><pre>"paths": {\n  "/v1/payouts": {\n    "post": {\n      "security": [],  // DANGER: overrides global bearerAuth!\n      "summary": "Trigger payout"\n    }\n  }\n}</pre>'],
      ['Unauthenticated state-mutating endpoints (POST/PUT/PATCH/DELETE)', '<p>When teams generate OpenAPI specs from route decorators, forgetting an auth middleware annotation leaves new <code>POST</code> or <code>DELETE</code> operations with no effective security scheme at all. Every state-mutating route except explicit public login/webhook endpoints should require a named scheme in <code>components.securitySchemes</code>.</p>'],
      ['Non-TLS http:// and wildcard server URLs', '<p>Leaving staging defaults such as <code>http://api.example.com</code> or <code>https://*.example.com</code> in <code>servers[].url</code> leaks bearer tokens over cleartext or enables host-injection in generated SDK clients.</p>'],
      ['Audit your OpenAPI spec before release', '<p>Diff your baseline and candidate specs in the <a href="/openapi">free OpenAPI Security &amp; Diff Auditor</a>, or bundle contract + Postgres gates with the <a href="https://leijiexura.gumroad.com/l/czrwen">PostgreSQL &amp; OpenAPI CI Pro Kit</a>.</p>'],
    ],
  },
  {
    slug: 'ieepa-tariff-refund-eligibility-check',
    title: '2025–2026 IEEPA Tariff Refund Eligibility Check: CBP Form 7501 Guide',
    description: 'How US importers can audit 2025–2026 CBP Form 7501 entries for IEEPA fentanyl/border and reciprocal baseline tariffs, track liquidation dates, and preserve PSC or protest rights.',
    tool: '/hts',
    sections: [
      ['Which entries fall inside the 2025–2026 IEEPA tariff window?', '<p>Two major waves of International Emergency Economic Powers Act (IEEPA) duties hit US imports beginning in early 2025:</p><ul><li><strong>Fentanyl / Border IEEPA Tariffs (Feb 2025+)</strong> &mdash; Additional Chapter 99 ad valorem duties on covered goods originating in China (<code>CN</code>), Hong Kong (<code>HK</code>), Canada (<code>CA</code>), and Mexico (<code>MX</code>).</li><li><strong>Reciprocal Baseline IEEPA Tariffs (April 2, 2025+)</strong> &mdash; Broad reciprocal baseline and country-specific Chapter 99 tariffs across non-US origins.</li></ul>'],
      ['What to pull from CBP Form 7501 (Entry Summary)', '<p>Export your ACE entry summary lines and check Box 29/30 for secondary <code>9903.xx</code> HTSUS subheadings, entered value, entry date, and scheduled liquidation date (typically ~314 days after entry unless extended or suspended).</p>'],
      ['Preserving refund mechanics: PSC vs 180-day Protest', '<p>For unliquidated entries, importers work with their customs broker on a <strong>Post-Summary Correction (PSC)</strong> where eligible. Once CBP liquidates an entry, the statutory window to file an administrative protest under <code>19 U.S.C. &sect;1514</code> is strictly <strong>180 days from liquidation</strong>.</p>'],
      ['Screen entries by HTS code, origin, and date', '<p>Run single SKUs in the <a href="/hts">free US HTS &amp; IEEPA calculator</a> or call <code>POST /api/hts</code> to flag potentially eligible 2025–2026 entries alongside MFN, Section 301, and Section 232 duties. Confirm legal strategy with customs counsel or a licensed broker.</p>'],
    ],
  },
  {
    slug: 'section-232-steel-aluminum-derivative-tariffs',
    title: 'Section 232 Steel & Aluminum Derivative Tariffs: How Duty Stacking Works',
    description: 'Understand how Section 232 25% duties on steel (Chapters 72–73), aluminum (Chapter 76), and derivative articles stack with Base MFN and China Section 301 tariffs.',
    tool: '/hts',
    sections: [
      ['Primary articles vs derivative steel and aluminum goods', '<p>Section 232 proclamations cover primary mill products in <strong>HTS Chapters 72 and 73</strong> (iron and steel) and <strong>Chapter 76</strong> (aluminum), as well as designated <em>derivative</em> downstream articles (such as fasteners, structural parts, cables, and certain machinery components) listed under Chapter 99 annexes.</p>'],
      ['How Section 232 stacks with MFN and Section 301', '<p>For covered imports, CBP assesses duties in layers on the customs value (or on the steel/aluminum content value for specific derivative headings):</p><pre>Total Duty = Base MFN + Section 232 (25%) + Section 301 (if CN origin, unless exempted) + MPF + HMF</pre><p>On a $50,000 ocean shipment of Chinese structural steel (<code>7308.90</code>), stacking Base MFN (2.9%) + Section 232 (25%) + Section 301 (25%) + MPF + HMF pushes effective duty above 53%. Always verify current Chapter 99 stacking and exclusion notes.</p>'],
      ['Melt-and-pour / smelt-and-cast documentation', '<p>CBP requires country of melt and pour (for steel) and country of primary/secondary smelt and cast (for aluminum) on entry filings. Missing mill test certificates routinely trigger CBP Form 28 requests and holds.</p>'],
      ['Model your stacked landed cost instantly', '<p>Use the <strong>CN Steel (7308.90)</strong> preset in the <a href="/hts">free US HTS duty stack calculator</a> to compare origin countries and transport modes.</p>'],
    ],
  },
  {
    slug: 'amazon-fba-china-import-landed-cost-formula',
    title: 'Amazon FBA China Import Landed Cost Formula (With MPF Min/Max Traps)',
    description: 'Calculate true per-unit Amazon FBA landed cost on China imports: FOB value, MFN, Section 301, Section 232, MPF $32.71 minimum trap on air shipments, and Ocean HMF.',
    tool: '/hts',
    sections: [
      ['The complete FBA landed cost equation', '<pre>Total Landed Cost = Product FOB Value\n  + Base MFN Duty + Section 301 Duty + Section 232 Duty\n  + Merchandise Processing Fee (MPF: 0.3464%, min $32.71 / max $634.62)\n  + Harbor Maintenance Fee (HMF: 0.125% ocean only)\n  + Main Freight + Customs Bond/Brokerage + FBA Inbound Placement</pre>'],
      ['The $32.71 MPF floor trap on small air-express restocks', '<p>On formal entries, MPF is <code>0.3464%</code> of customs value, but CBP enforces a statutory minimum of <strong>$32.71</strong> (up to a $634.62 cap). On a $1,200 air restock sample, raw MPF looks like $4.16 &mdash; yet you pay $32.71 (an extra 2.7% effective tariff hit!). Conversely, shipments above ~$183,200 cap out at $634.62.</p>'],
      ['Worked SKU margin check (HTS 8507.60 power banks)', '<p>1,000 units at $25.00 FOB ($25,000 customs value), China origin, ocean freight: Base MFN (2.1% = $525.00) + Section 301 (25% = $6,250.00) + MPF ($86.60) + HMF ($31.25) = <strong>$6,892.85 in customs duties/fees</strong> ($6.89 per unit before ocean freight and FBA fees).</p>'],
      ['Automate across your entire FBA catalog', '<p>Check individual SKUs in the <a href="/hts">free HTS calculator</a>, or recalculate 1,000+ ASINs automatically with the <a href="https://leijiexura.gumroad.com/l/ptrflj">Tariff &amp; Pricing n8n Automation Pack</a>.</p>'],
    ],
  },
  {
    slug: 'postgres-alter-column-type-without-table-rewrite',
    title: 'PostgreSQL ALTER COLUMN TYPE Without a Full Table Rewrite (Expand & Contract)',
    description: 'Why ALTER TABLE ... ALTER COLUMN TYPE holds an ACCESS EXCLUSIVE lock while rewriting the table, safe binary-coercible exceptions, and the 4-step expand-and-contract migration.',
    tool: '/sql',
    sections: [
      ['Why ALTER COLUMN TYPE causes production outages', '<p>Running <code>ALTER TABLE users ALTER COLUMN phone TYPE varchar(32);</code> (when narrowing length or converting incompatible types like <code>integer</code> to <code>text</code> or <code>timestamp</code> to <code>timestamptz</code>) acquires an <code>ACCESS EXCLUSIVE</code> lock and rewrites every heap page and index on disk. Both reads (<code>SELECT</code>) and writes queue behind it.</p>'],
      ['Fast metadata-only exceptions in PostgreSQL', '<ul><li><code>varchar(n)</code> &rarr; <code>text</code>, or widening <code>varchar(32)</code> &rarr; <code>varchar(128)</code> (unconstrained or wider length, binary-coercible).</li><li><code>numeric(10,2)</code> &rarr; <code>numeric(14,2)</code> (widening precision with identical scale) or unconstrained <code>numeric</code>.</li></ul><p>Shrinking <code>varchar(128)</code> &rarr; <code>varchar(32)</code> or changing <code>int4</code> &rarr; <code>int8</code> still forces a full rewrite!</p>'],
      ['The 4-step expand-and-contract rewrite', '<pre>-- 1. Expand (instant metadata lock)\nALTER TABLE orders ADD COLUMN amount_cents bigint;\n\n-- 2. Dual-write in app code or trigger, then backfill in small batches\nWITH batch AS (\n  SELECT ctid FROM orders WHERE amount_cents IS NULL LIMIT 5000\n)\nUPDATE orders SET amount_cents = (amount * 100)::bigint\nWHERE ctid IN (SELECT ctid FROM batch);\n\n-- 3. Validate NOT NULL without full blocking scan\nALTER TABLE orders ADD CONSTRAINT orders_amount_cents_nn CHECK (amount_cents IS NOT NULL) NOT VALID;\nALTER TABLE orders VALIDATE CONSTRAINT orders_amount_cents_nn;\n\n-- 4. Switch app reads &amp; drop legacy column in a subsequent deploy</pre>'],
      ['Audit migrations before running them', '<p>Paste your SQL file into the <a href="/sql">free PostgreSQL migration lock checker</a> to catch table-rewriting statements and generate expand-and-contract rewrites automatically.</p>'],
    ],
  },
  {
    slug: 'alembic-prisma-create-index-concurrently',
    title: 'How to Run CREATE INDEX CONCURRENTLY in Alembic and Prisma Without Failures',
    description: 'Solve "CREATE INDEX CONCURRENTLY cannot run inside a transaction block" in Python Alembic and Prisma Migrate, clean up INVALID indexes, and gate PRs in CI.',
    tool: '/sql',
    sections: [
      ['Why ORMs fail on CREATE INDEX CONCURRENTLY by default', '<p>PostgreSQL raises <code>ERROR: CREATE INDEX CONCURRENTLY cannot run inside a transaction block</code> whenever a migration runner wraps the file in <code>BEGIN ... COMMIT</code>. Both Alembic and Prisma wrap standard migrations in transactions unless configured explicitly.</p>'],
      ['Python Alembic: isolation_level="AUTOCOMMIT"', '<pre>from alembic import op\n\ndef upgrade() -&gt; None:\n    with op.get_context().autocommit_block():\n        op.create_index(\n            "idx_events_org_created",\n            "events",\n            ["org_id", "created_at"],\n            postgresql_concurrently=True,\n        )</pre>'],
      ['Prisma Migrate: single-statement migration file', '<p>Generate a draft migration with <code>npx prisma migrate dev --create-only</code>, then edit the generated <code>migration.sql</code> so it contains <strong>only</strong> the single <code>CREATE INDEX CONCURRENTLY ...;</code> statement (Prisma executes a single concurrent index statement outside an explicit transaction block, whereas mixing DDL statements in the same file triggers a transaction error).</p>'],
      ['Prevent accidental non-concurrent indexes in CI', '<p>Scan every generated Alembic or Prisma SQL file with the <a href="/sql">free PostgreSQL lock checker</a>, or add the <a href="https://github.com/leijiexuray-art/sql-migration-safety-gate-action">SQL Migration Safety Gate</a> GitHub Action and <a href="https://leijiexura.gumroad.com/l/czrwen">CI Pro Kit</a> to block unsafe PRs.</p>'],
    ],
  },
  {
    slug: 'fix-exposed-supabase-service-role-key-nextjs',
    title: 'Fix Exposed Supabase service_role Keys in Next.js Client Bundles',
    description: 'Why NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY gives attackers full database admin access bypassing RLS, how to rotate leaked keys, and how to isolate server-only admin clients.',
    tool: '/vibe',
    sections: [
      ['Why an exposed service_role key is game over for RLS', '<p>Even perfect Row Level Security policies are bypassed 100% by Supabase&rsquo;s <code>service_role</code> JWT. Prefixing the variable with <code>NEXT_PUBLIC_</code> or importing an admin helper inside a <code>"use client"</code> file inlines the secret directly into public JavaScript chunks served to every visitor.</p>'],
      ['Immediate remediation & server-only isolation', '<ol><li><strong>Rotate the secret immediately</strong> in Supabase Dashboard &rarr; Project Settings &rarr; API (use the new Secret API keys).</li><li><strong>Rename the env var</strong> to <code>SUPABASE_SERVICE_ROLE_KEY</code> (never <code>NEXT_PUBLIC_</code> or <code>VITE_</code>).</li><li><strong>Guard the admin module</strong> with the <code>server-only</code> package so Next.js fails the build if any client component imports it:</li></ol><pre>import "server-only";\nimport { createClient } from "@supabase/supabase-js";\n\nexport const supabaseAdmin = createClient(\n  process.env.NEXT_PUBLIC_SUPABASE_URL!,\n  process.env.SUPABASE_SERVICE_ROLE_KEY!,\n  { auth: { persistSession: false, autoRefreshToken: false } }\n);</pre>'],
      ['Prefer user-scoped server clients over admin clients', '<p>In 95% of Server Actions and Route Handlers, use <code>@supabase/ssr</code> with the caller&rsquo;s session cookies so PostgreSQL still enforces your <code>auth.uid() = user_id</code> RLS policies. Reserve <code>supabaseAdmin</code> strictly for verified Stripe/Creem webhooks and background cron jobs.</p>'],
      ['Scan your Next.js repo in seconds', '<p>Paste route or client files into the <a href="/vibe">free Supabase &amp; Next.js security scanner</a>, or grab the local CLI + RLS templates in the <a href="https://leijiexura.gumroad.com/l/fmvdpx">VibeGate Launch Security Kit</a>.</p>'],
    ],
  },
  {
    slug: 'protect-nextjs-ai-api-routes-from-credit-drain',
    title: 'Protect Next.js OpenAI & Anthropic API Routes From Bot Credit Drain',
    description: 'Stop bots from draining your OpenAI, Anthropic, or Replicate balance via unauthenticated Next.js App Router endpoints: session verification, token caps, and rate limiting.',
    tool: '/vibe',
    sections: [
      ['The classic AI wrapper vulnerability', '<p>AI coding assistants routinely scaffold <code>app/api/chat/route.ts</code> handlers that read <code>messages</code> from <code>await req.json()</code> and call <code>streamText()</code> or <code>openai.chat.completions.create()</code> without checking who sent the request. Automated scanners discover <code>/api/chat</code> and <code>/api/generate</code> within hours and proxy free LLM traffic on your API key.</p>'],
      ['Harden every AI Route Handler in 3 layers', '<pre>export async function POST(req: Request) {\n  // 1. Require authenticated user session\n  const supabase = await createServerSupabase();\n  const { data: { user }, error } = await supabase.auth.getUser();\n  if (error || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });\n\n  // 2. Validate payload size &amp; cap output tokens\n  const { prompt } = await req.json();\n  if (typeof prompt !== "string" || prompt.length &gt; 4000) {\n    return Response.json({ error: "Prompt too long" }, { status: 400 });\n  }\n\n  // 3. Enforce per-user quota / atomic credit decrement before calling LLM\n  const allowed = await consumeUserCredit(user.id);\n  if (!allowed) return Response.json({ error: "Quota exceeded" }, { status: 429 });\n\n  const completion = await openai.chat.completions.create({\n    model: "gpt-4o-mini",\n    max_tokens: 800,\n    messages: [{ role: "user", content: prompt }],\n  });\n  return Response.json(completion.choices[0].message);\n}</pre>'],
      ['Set hard monthly spend caps at the provider', '<p>Pair route-level auth with hard billing limits in your OpenAI, Anthropic, and Vercel AI Gateway dashboards so a compromised session still cannot exceed your budget.</p>'],
      ['Check your API routes automatically', '<p>Paste your route handler into the <a href="/vibe">free Vibe-Code security scanner</a> to detect unauthenticated paid AI invocations, or enforce checks in CI with the <a href="https://github.com/leijiexuray-art/vibe-security-gate-action">Vibe Security Gate</a> GitHub Action.</p>'],
    ],
  },
  {
    slug: 'hts-chapter-85-electronics-lithium-battery-tariffs',
    title: 'HTS Chapter 85 Tariffs: Lithium-Ion Batteries, Solar, Semiconductors & Electronics',
    description: 'Calculate US import duty stacking for HTS Chapter 85 electronics from China: 8507.60 lithium-ion batteries (25% Sec 301), 8541.42/8542 solar & chips (50% Sec 301), Base MFN, MPF/HMF, and IEEPA.',
    tool: '/hts',
    sections: [
      ['Key Chapter 85 subheadings and Section 301 tiers', '<p>HTS Chapter 85 covers electrical machinery, power banks, lithium-ion cells, PCBs, motors, and consumer electronics. China-origin shipments face tiered Section 301 rates on top of Base MFN duties:</p><ul><li><strong><code>8507.60</code> (Lithium-ion batteries &amp; power packs)</strong> &mdash; Base MFN ~3.4% (chapter avg ~2.1%) + <strong>25% Section 301</strong> (with scheduled USTR battery rate increases on non-EV storage batteries).</li><li><strong><code>8541.42 / 8541.43</code> (Photovoltaic solar cells &amp; modules)</strong> &mdash; <strong>50% Section 301</strong> duty tier.</li><li><strong><code>8542</code> (Electronic integrated circuits / semiconductors)</strong> &mdash; 0% Base MFN + <strong>50% Section 301</strong> duty tier.</li></ul>'],
      ['Worked $25,000 lithium-ion battery import (8507.60.0020)', '<pre>Customs Value (FOB):          $25,000.00\nBase MFN (Ch. 85 @ 2.1%):        $525.00\nSection 301 (China @ 25%):     $6,250.00\nMPF (0.3464%):                    $86.60\nHMF (Ocean @ 0.125%):             $31.25\n----------------------------------------\nTotal Customs Duty &amp; Fees:     $6,892.85 (27.57% effective)\nTotal Landed Value:           $31,892.85</pre>'],
      ['2025–2026 IEEPA duties & UN 3480/3481 hazmat freight', '<p>Entries from China in 2025–2026 also require Chapter 99 IEEPA tariff verification on CBP Form 7501. Open this exact scenario in the <a href="/hts?hts=8507.60.0020&amp;origin=CN&amp;val=25000&amp;mode=ocean">pre-filled Chapter 85 HTS calculator</a>, or automate catalog-wide SKU landed costs with the <a href="https://leijiexura.gumroad.com/l/ptrflj">Tariff &amp; Pricing n8n Pack</a>.</p>'],
    ],
  },
  {
    slug: 'hts-chapter-73-steel-aluminum-section-232-calculator',
    title: 'HTS Chapter 73 & 76 Steel and Aluminum Section 232 Tariff Calculator Guide',
    description: 'How to calculate stacked Base MFN, 25% Section 232, 25% China Section 301, MPF, and Ocean HMF duties on HTS Chapter 72, 73 (steel articles) and Chapter 76 (aluminum).',
    tool: '/hts',
    sections: [
      ['Which HTS chapters trigger automatic Section 232 review?', '<p>US Section 232 proclamations impose a <strong>25% ad valorem tariff</strong> across covered primary and fabricated metal imports across non-US origins:</p><ul><li><strong>Chapter 72</strong> &mdash; Primary iron and non-alloy/stainless steel coils, bars, and plates (0% Base MFN + 25% Sec 232).</li><li><strong>Chapter 73</strong> &mdash; Fabricated steel structures (<code>7308.90</code>), tubes/pipes (<code>7304–7306</code>), screws/bolts/fasteners (<code>7318</code>), and stamped hardware (<code>7326</code>).</li><li><strong>Chapter 76</strong> &mdash; Aluminum extrusions/profiles (<code>7604</code>), structures (<code>7610</code>), and castings (<code>7616</code>).</li></ul>'],
      ['Worked $50,000 CN structural steel container (7308.90.9590)', '<pre>Customs Value (FOB):          $50,000.00\nBase MFN (Ch. 73 @ 2.9%):      $1,450.00\nSection 232 (Steel @ 25%):    $12,500.00\nSection 301 (China @ 25%):    $12,500.00\nMPF (0.3464%):                   $173.20\nHMF (Ocean @ 0.125%):             $62.50\n----------------------------------------\nTotal Duty &amp; Fees:            $26,685.70 (53.37% effective)\nTotal Landed Value:           $76,685.70</pre>'],
      ['Check AD/CVD orders alongside Section 232', '<p>Fasteners, pipe fittings, and aluminum extrusions frequently carry Antidumping and Countervailing Duty (AD/CVD) cash deposits in addition to Section 232. Run your exact value in the <a href="/hts?hts=7308.90.9590&amp;origin=CN&amp;val=50000&amp;mode=ocean">pre-filled Chapter 73 Section 232 calculator</a> and confirm melt-and-pour reporting with your customs broker.</p>'],
    ],
  },
  {
    slug: 'hts-chapter-94-furniture-lighting-china-tariffs',
    title: 'HTS Chapter 94 Furniture, Seating & LED Lighting Tariffs on China Imports',
    description: 'Avoid the 0% MFN pricing trap on HTS Chapter 94 imports (9401 seating, 9403 office/bedroom furniture, 9405 LED lighting): stack Section 301, metal-frame Section 232 derivatives, MPF, and HMF.',
    tool: '/hts',
    sections: [
      ['Why "Duty-Free MFN" misleads Chapter 94 furniture importers', '<p>Many wooden and metal furniture subheadings under <strong><code>9401</code> (seating)</strong> and <strong><code>9403</code> (tables, desks, shelving, bedroom furniture)</strong> list a <code>Free</code> (0%) general Column 1 MFN rate in the HTSUS. First-time importers often budget 0% customs duty &mdash; only to be billed <strong>25% Section 301</strong> (plus 2025–2026 IEEPA Chapter 99 duties) when the container arrives from China.</p>'],
      ['Watch LED lighting (9405) and steel/aluminum frame derivatives', '<ul><li><strong><code>9405</code> (Luminaires, LED lamps &amp; signage)</strong> &mdash; Carries both a positive Base MFN duty (typically 3.9%–6.0%) and 25% China Section 301.</li><li><strong>Metal-framed furniture (<code>9401.71</code>, <code>9403.20</code>)</strong> &mdash; Check CBP&rsquo;s latest Section 232 steel and aluminum derivative annexes to verify whether metal content value must be broken out separately on entry.</li></ul>'],
      ['Model a $40,000 furniture FCL container', '<p>On a $40,000 ocean container of metal shelving (<code>9403.20.0050</code>) from China, 0% Base MFN + 25% Section 301 ($10,000) + MPF ($138.56) + Ocean HMF ($50.00) adds <strong>$10,188.56</strong> before drayage. Test Vietnam vs China sourcing in the <a href="/hts?hts=9403.20.0050&amp;origin=CN&amp;val=40000&amp;mode=ocean">free Chapter 94 duty calculator</a>.</p>'],
    ],
  },
  {
    slug: 'hts-chapter-84-machinery-industrial-parts-tariffs',
    title: 'HTS Chapter 84 Industrial Machinery, Pumps, Valves & CNC Parts Tariffs',
    description: 'Estimate US customs duties on HTS Chapter 84 machinery imports (pumps 8413, HVAC 8415, CNC 8457–8466, valves 8481, bearings 8482): Section 301 List 1/2/3, MPF $634.62 cap, and IEEPA.',
    tool: '/hts',
    sections: [
      ['Chapter 84 is the core of Section 301 Lists 1, 2, and 3', '<p>HTS Chapter 84 (nuclear reactors, boilers, mechanical appliances, CNC equipment, injection molds, valves, and bearings) was the primary target of the original <strong>25% Section 301</strong> lists on Chinese industrial goods, layered over a typical <code>0%–3.5%</code> Base MFN rate.</p>'],
      ['How the $634.62 MPF cap benefits high-value machinery entries', '<p>Because Merchandise Processing Fee (<code>0.3464%</code>) caps out at <strong>$634.62 per formal entry</strong> once customs value exceeds ~$183,205, consolidating a $200,000 CNC machine + spare tooling onto a single ocean bill of lading avoids paying multiple MPF charges:</p><pre>Customs Value:               $200,000.00\nBase MFN (Ch. 84 @ 1.5%):      $3,000.00\nSection 301 (China @ 25%):    $50,000.00\nMPF (capped at max):             $634.62  (saves $58.18 vs uncapped)\nHMF (Ocean @ 0.125%):            $250.00\n----------------------------------------\nTotal Duty &amp; Fees:            $53,884.62</pre>'],
      ['Compare alternative origins (MX, VN, TW, DE)', '<p>Open a pre-loaded $120,000 industrial valve entry in the <a href="/hts?hts=8481.80.9050&amp;origin=CN&amp;val=120000&amp;mode=ocean">Chapter 84 HTS calculator</a> and share the permalink directly with procurement or finance.</p>'],
    ],
  },
  {
    slug: 'belgium-peppol-bis-3-b2b-einvoice-mandate-2026',
    title: 'Belgium B2B E-Invoicing Mandate (2026): Peppol BIS Billing 3.0 UBL Guide',
    description: 'Technical compliance guide for Belgium’s January 1, 2026 mandatory B2B e-invoicing law: Peppol BIS Billing 3.0 UBL 2.1 XML rules, KBO/CBE 0208 & BE VAT 9925 IDs, and validation.',
    tool: '/einvoice',
    sections: [
      ['What Belgium mandates starting January 1, 2026', '<p>All Belgian VAT-registered businesses conducting domestic B2B transactions must issue and receive structured electronic invoices conforming to <strong>EN 16931</strong>, with <strong>Peppol BIS Billing 3.0 (OASIS UBL 2.1)</strong> over the Peppol network designated as the default national framework. Unstructured PDF invoices sent by email no longer satisfy B2B VAT invoicing law.</p>'],
      ['Belgian CBE/KBO (0208) and VAT (9925) Peppol identifiers', '<p>Belgian entities register on the Peppol SMP directory using their 10-digit Crossroads Bank for Enterprises (<em>KBO / BCE</em>) number under EAS scheme <code>0208</code>, alongside their <code>BE0...</code> VAT identifier (<code>BT-31</code>) inside <code>PartyTaxScheme</code>:</p><pre>&lt;cac:AccountingSupplierParty&gt;\n  &lt;cac:Party&gt;\n    &lt;cbc:EndpointID schemeID="0208"&gt;0123456789&lt;/cbc:EndpointID&gt;\n    &lt;cac:PartyTaxScheme&gt;\n      &lt;cbc:CompanyID&gt;BE0123456789&lt;/cbc:CompanyID&gt;\n      &lt;cac:TaxScheme&gt;&lt;cbc:ID&gt;VAT&lt;/cbc:ID&gt;&lt;/cac:TaxScheme&gt;\n    &lt;/cac:PartyTaxScheme&gt;\n    &lt;cac:PartyLegalEntity&gt;\n      &lt;cbc:RegistrationName&gt;Antwerp Logistics NV&lt;/cbc:RegistrationName&gt;\n    &lt;/cac:PartyLegalEntity&gt;\n  &lt;/cac:Party&gt;\n&lt;/cac:AccountingSupplierParty&gt;</pre>'],
      ['Pre-validate Belgian UBL 2.1 invoices before Peppol dispatch', '<p>Test your generated UBL 2.1 XML in the <a href="/einvoice">free Peppol BIS 3.0 &amp; EN 16931 validator</a>, or wire automated pre-flight checks into your ERP using <code>POST /api/einvoice</code> and the <a href="https://leijiexura.gumroad.com/l/ptrflj">EU E-Invoice n8n Automation Pack</a>.</p>'],
    ],
  },
  {
    slug: 'france-factur-x-b2b-einvoice-mandate-2026',
    title: 'France B2B E-Invoicing Mandate (2026–2027): Factur-X CII & PDP XML Guide',
    description: 'Engineering guide to France’s 2026–2027 B2B e-invoicing rollout: September 2026 reception/large-enterprise deadline, Factur-X 1.0 UN/CEFACT CII XML requirements, and API validation.',
    tool: '/einvoice',
    sections: [
      ['Key French B2B mandate milestones (Sept 2026 & Sept 2027)', '<ul><li><strong>September 1, 2026</strong> &mdash; <em>All</em> French VAT-liable businesses (including micro-enterprises and SMEs) must be able to <strong>receive</strong> structured e-invoices via an accredited <em>Plateforme de D&eacute;mat&eacute;rialisation Partenaire</em> (PDP), and Large + Mid-cap enterprises (<em>ETI</em>) must <strong>issue</strong> structured e-invoices.</li><li><strong>September 1, 2027</strong> &mdash; Mandatory structured emission extends to all SMEs and micro-enterprises.</li></ul>'],
      ['The 3 core formats accepted by French PDPs (socle minimal)', '<p>Every accredited platform must accept <strong>Factur-X</strong> (PDF/A-3 embedding UN/CEFACT CII XML in the EN 16931 / EXTENDED profile), pure <strong>UBL 2.1</strong>, and pure <strong>UN/CEFACT CII</strong>. In Factur-X CII, verify the 11-character French VAT ID (<code>FR</code> + 2-char key + 9-digit SIREN) and <code>format="102"</code> date:</p><pre>&lt;ram:SellerTradeParty&gt;\n  &lt;ram:Name&gt;Lyon Cloud SAS&lt;/ram:Name&gt;\n  &lt;ram:SpecifiedLegalOrganization&gt;\n    &lt;ram:ID schemeID="0002"&gt;123456789&lt;/ram:ID&gt;\n  &lt;/ram:SpecifiedLegalOrganization&gt;\n  &lt;ram:SpecifiedTaxRegistration&gt;\n    &lt;ram:ID schemeID="VA"&gt;FR40123456789&lt;/ram:ID&gt;\n  &lt;/ram:SpecifiedTaxRegistration&gt;\n&lt;/ram:SellerTradeParty&gt;</pre>'],
      ['Test Factur-X CII and UBL 2.1 payloads online', '<p>Click <strong>Valid Factur-X CII Preset</strong> in the <a href="/einvoice">free EN 16931 XML validator</a> to inspect a compliant French CII structure and verify <code>BR-CO-15</code> header summations in under 2ms.</p>'],
    ],
  },
  {
    slug: 'en16931-br-co-15-vat-rounding-error-fix',
    title: 'Fix EN 16931 BR-CO-15 Monetary & VAT Rounding Errors in UBL and Factur-X',
    description: 'Why summing line-level gross prices triggers Schematron rule BR-CO-15 rejections in Peppol UBL 2.1 and Factur-X CII, plus the exact document-level VAT rounding algorithm.',
    tool: '/einvoice',
    sections: [
      ['Why your invoice fails BR-CO-15 by 0.01 EUR', '<p>EN 16931 rule <code>BR-CO-15</code> asserts strictly that <strong>Invoice total amount with VAT (<code>BT-112</code>) = Invoice total amount without VAT (<code>BT-109</code>) + Invoice total VAT amount in accounting currency (<code>BT-110</code>)</strong>. E-commerce carts that compute gross+VAT per line item, round each line to 2 decimals, and sum them into <code>TaxInclusiveAmount</code> routinely drift by <code>0.01–0.04 EUR</code> from document-level VAT!</p>'],
      ['The EN 16931 document-level rounding algorithm', '<pre>// 1. Sum net line amounts (each rounded to 2 decimals)\nconst lineExtension = round2(lines.reduce((s, l) =&gt; s + round2(l.net), 0));\nconst taxExclusive = round2(lineExtension - docAllowances + docCharges);\n\n// 2. Group net basis by (taxCategory, ratePct) and round VAT ONCE per subtotal\nconst taxSubtotals = groupByVatRate(lines, docAllowances, docCharges).map((g) =&gt; ({\n  taxableAmount: round2(g.basis),\n  taxAmount: round2(round2(g.basis) * (g.ratePct / 100)),\n}));\n\n// 3. Sum rounded category VAT subtotals -&gt; guaranteed BR-CO-15 balance\nconst taxTotal = round2(taxSubtotals.reduce((s, t) =&gt; s + t.taxAmount, 0));\nconst taxInclusive = round2(taxExclusive + taxTotal);</pre>'],
      ['Verify your XML totals before sending', '<p>Paste any UBL 2.1 or Factur-X CII invoice into the <a href="/einvoice">free EN 16931 XML validator</a> to check <code>BR-CO-15</code> and export a PR audit badge.</p>'],
    ],
  },
  {
    slug: 'supabase-rls-using-true-vulnerability-fix',
    title: 'Why Supabase RLS USING (true) Leaks Your Database (And How to Fix It)',
    description: 'How LLM-generated CREATE POLICY ... USING (true) exposes private Supabase tables via the public anon key, and how to replace it with cached (select auth.uid()) owner policies.',
    tool: '/vibe',
    sections: [
      ['The illusion of "RLS Enabled" with USING (true)', '<p>When a developer runs <code>ALTER TABLE orders ENABLE ROW LEVEL SECURITY;</code> and asks an AI assistant to &ldquo;fix the permission error,&rdquo; LLMs frequently output:</p><pre>-- VULNERABLE: grants every anonymous visitor full read/write access!\nCREATE POLICY "Allow all" ON public.orders FOR ALL USING (true) WITH CHECK (true);</pre><p>The Supabase dashboard shows a green &ldquo;RLS Enabled&rdquo; badge, yet anyone who extracts <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> from your frontend bundle can dump or overwrite every row via PostgREST (<code>GET /rest/v1/orders?select=*</code>).</p>'],
      ['Replace with least-privilege, initPlan-cached owner policies', '<p>Scope operations explicitly to <code>TO authenticated</code>, separate <code>SELECT/INSERT/UPDATE/DELETE</code> policies, and wrap <code>auth.uid()</code> in <code>(select auth.uid())</code> so PostgreSQL caches the JWT lookup once per query instead of re-evaluating per row:</p><pre>DROP POLICY IF EXISTS "Allow all" ON public.orders;\n\nCREATE POLICY "orders_select_own" ON public.orders\n  FOR SELECT TO authenticated\n  USING ((select auth.uid()) = user_id);\n\nCREATE POLICY "orders_insert_own" ON public.orders\n  FOR INSERT TO authenticated\n  WITH CHECK ((select auth.uid()) = user_id);</pre>'],
      ['Audit all SQL migrations in CI', '<p>Paste your <code>supabase/migrations/*.sql</code> files into the <a href="/vibe">free Supabase RLS scanner</a>, enforce PR checks with <a href="https://github.com/leijiexuray-art/vibe-security-gate-action">Vibe Security Gate</a>, or grab production multi-tenant RLS templates in the <a href="https://leijiexura.gumroad.com/l/fmvdpx">VibeGate Launch Security Kit</a>.</p>'],
    ],
  },
  {
    slug: 'creem-lemon-squeezy-webhook-hmac-verification-nextjs',
    title: 'Verify Creem & Lemon Squeezy Webhook HMAC Signatures in Next.js App Router',
    description: 'Copy-paste Next.js App Router TypeScript handler to verify Creem (creem-signature) and Lemon Squeezy (x-signature) HMAC-SHA256 webhooks safely using raw body and timingSafeEqual.',
    tool: '/vibe',
    sections: [
      ['Never trust unverified checkout.completed POST payloads', '<p>Merchant-of-Record platforms like <strong>Creem</strong> and <strong>Lemon Squeezy</strong> sign every webhook payload with HMAC-SHA256 using your webhook signing secret. If your route calls <code>await req.json()</code> without verifying the signature header, any attacker can forge a fake <code>subscription.active</code> POST and unlock paid tiers for free.</p>'],
      ['Production HMAC-SHA256 handler (Next.js App Router)', '<pre>import crypto from "node:crypto";\n\nexport async function POST(req: Request) {\n  const rawBody = await req.text(); // MUST read raw bytes, not req.json()\n  const signature = req.headers.get("creem-signature") ?? req.headers.get("x-signature") ?? "";\n  const secret = process.env.WEBHOOK_SIGNING_SECRET;\n  if (!secret || !signature) return new Response("Unauthorized", { status: 401 });\n\n  const digest = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");\n  const sigBuf = Buffer.from(signature, "utf8");\n  const digBuf = Buffer.from(digest, "utf8");\n  if (sigBuf.length !== digBuf.length || !crypto.timingSafeEqual(sigBuf, digBuf)) {\n    return new Response("Invalid signature", { status: 401 });\n  }\n\n  const event = JSON.parse(rawBody);\n  // Process event.id idempotently\n  return Response.json({ received: true });\n}</pre>'],
      ['Why timingSafeEqual length checks matter', '<p><code>crypto.timingSafeEqual</code> throws a runtime TypeError if the attacker sends a signature of a different byte length than the hex digest &mdash; always check <code>sigBuf.length !== digBuf.length</code> first! Scan your payment routes now in the <a href="/vibe">free Vibe-Code security scanner</a>.</p>'],
    ],
  },
  {
    slug: 'postgres-lock-timeout-prevent-migration-outages',
    title: 'PostgreSQL lock_timeout: Stop a 5ms ALTER TABLE From Causing an Outage',
    description: 'Why fast metadata DDL takes down busy PostgreSQL tables when queued behind a long SELECT, and how SET LOCAL lock_timeout with retry loops prevents lock-queue pileups.',
    tool: '/sql',
    sections: [
      ['The hidden FIFO lock-queue pileup in PostgreSQL', '<p>Even a fast metadata-only <code>ALTER TABLE orders ADD COLUMN notes text;</code> requires a brief <code>ACCESS EXCLUSIVE</code> lock. If an analytics dashboard or pg_dump is mid-way through a 40-second <code>SELECT</code> on <code>orders</code>, your <code>ALTER TABLE</code> waits in the lock queue &mdash; and PostgreSQL blocks <strong>every new SELECT, INSERT, and UPDATE</strong> behind your waiting DDL! Your connection pool saturates in seconds.</p>'],
      ['Always set a short lock_timeout with fast retries', '<pre>-- Fail fast in 2 seconds instead of stalling all app traffic!\nBEGIN;\nSET LOCAL lock_timeout = \'2s\';\nSET LOCAL statement_timeout = \'15s\';\n\nALTER TABLE public.orders ADD COLUMN notes text;\n\nCOMMIT;</pre><p>Wrap the migration step in a simple retry loop (3–5 attempts with backoff). If the table is busy, the <code>ALTER TABLE</code> aborts cleanly after 2 seconds, lets queued reads drain immediately, and succeeds on the next attempt.</p>'],
      ['Combine lock_timeout with concurrent/expand-contract DDL', '<p><code>lock_timeout</code> only helps if the DDL operation itself finishes in milliseconds once acquired. Operations like plain <code>CREATE INDEX</code> or <code>ALTER COLUMN TYPE</code> hold locks for minutes even after acquiring them. Audit every SQL file first in the <a href="/sql">free PostgreSQL lock checker</a> or deploy the <a href="https://leijiexura.gumroad.com/l/czrwen">PostgreSQL &amp; OpenAPI CI Pro Kit</a>.</p>'],
    ],
  },
  {
    slug: 'postgres-drop-index-concurrently-invalid-cleanup',
    title: 'DROP INDEX CONCURRENTLY & How to Clean Up INVALID PostgreSQL Indexes',
    description: 'Why plain DROP INDEX acquires an ACCESS EXCLUSIVE lock blocking reads and writes, how to detect dead INVALID indexes in pg_index, and how to clean them up safely.',
    tool: '/sql',
    sections: [
      ['Plain DROP INDEX is more dangerous than plain CREATE INDEX', '<p>While a non-concurrent <code>CREATE INDEX</code> takes a <code>SHARE</code> lock (allowing <code>SELECT</code> reads while blocking writes), a plain <code>DROP INDEX idx_old;</code> acquires a full <strong><code>ACCESS EXCLUSIVE</code></strong> lock &mdash; blocking <em>both</em> reads and writes if any long transaction touches the table! Always drop production indexes concurrently:</p><pre>-- Must run outside a transaction block\nDROP INDEX CONCURRENTLY IF EXISTS idx_orders_legacy_status;</pre>'],
      ['Find and remove dead INVALID indexes after failed builds', '<p>When a <code>CREATE INDEX CONCURRENTLY</code> fails (for example due to a unique violation or deadlock), PostgreSQL leaves an <code>INVALID</code> index stub behind. Worse: PostgreSQL still pays write overhead updating that invalid index on every <code>INSERT/UPDATE</code> while the query planner refuses to use it for reads! Detect them with:</p><pre>SELECT schemaname, tablename, indexname\nFROM pg_indexes i\nJOIN pg_class c ON c.relname = i.indexname\nJOIN pg_index ix ON ix.indexrelid = c.oid\nWHERE NOT ix.indisvalid;</pre><p>Fix by running <code>REINDEX INDEX CONCURRENTLY &lt;name&gt;;</code> (PostgreSQL 12+) or <code>DROP INDEX CONCURRENTLY &lt;name&gt;;</code> and re-creating.</p>'],
      ['Block unsafe DROP INDEX in pull requests', '<p>Test your SQL migrations in the <a href="/sql">free PostgreSQL lock checker</a> or add the open-source <a href="https://github.com/leijiexuray-art/sql-migration-safety-gate-action">SQL Migration Safety Gate</a> GitHub Action.</p>'],
    ],
  },
  {
    slug: 'openapi-semver-major-minor-patch-rules',
    title: 'OpenAPI SemVer Rules: When to Bump MAJOR, MINOR, or PATCH on REST APIs',
    description: 'Deterministic Semantic Versioning rules for OpenAPI 3.0 and 3.1 specifications: map endpoint, parameter, requestBody, response, and security diffs to MAJOR, MINOR, or PATCH bumps.',
    tool: '/openapi',
    sections: [
      ['MAJOR version bump (Breaking contract changes)', '<p>Increment <code>MAJOR</code> (or introduce a new <code>/v2/</code> route prefix) whenever existing, compliant API clients could fail without changing their code:</p><ul><li>Removing a path or HTTP operation (<code>OPENAPI_ENDPOINT_REMOVED</code>).</li><li>Adding a new <code>required: true</code> path, query, header, or cookie parameter, or promoting an optional parameter to required.</li><li>Adding a new property to <code>requestBody</code> JSON Schema <code>required[]</code>, or narrowing allowed request enum values.</li><li>Removing a <code>2xx</code> status code, removing a guaranteed response field, or changing a response field&rsquo;s <code>type</code>.</li></ul>'],
      ['MINOR vs PATCH version bumps (Backward-compatible)', '<ul><li><strong>MINOR (Additive)</strong> &mdash; Adding a new endpoint/method, adding an optional request parameter or body property with a sensible server default, or adding new properties to a <code>2xx</code> response object (assuming clients ignore unknown fields per Postel&rsquo;s Law).</li><li><strong>PATCH (Documentation-only)</strong> &mdash; Updating <code>summary</code>, <code>description</code>, <code>examples</code>, or external docs links with zero wire-protocol change.</li></ul>'],
      ['Compute SemVer impact deterministically in CI', '<p>Paste your previous release and release-candidate specs into the <a href="/openapi">free OpenAPI Breaking Diff Auditor</a> (zero breaking findings = safe for <code>MINOR/PATCH</code>), or enforce automated PR checks with <a href="https://github.com/leijiexuray-art/openapi-breaking-diff-gate-action">OpenAPI Breaking Diff Gate</a>.</p>'],
    ],
  },
  // --- German (lang: 'de') — 3 Guides ---
  {
    slug: 'zugferd-xrechnung-datev-buchungsstapel-csv-konvertieren',
    lang: 'de',
    title: 'ZUGFeRD & XRechnung XML in DATEV Buchungsstapel CSV konvertieren (EXTF 700 Anleitung)',
    description: 'Schritt-für-Schritt-Anleitung für Steuerberater und Entwickler: XRechnung (UBL 2.1) und ZUGFeRD 2.x (CII) E-Rechnungen DSGVO-konform in DATEV EXTF 700 Buchungsstapel CSV umwandeln.',
    tool: '/datev',
    sections: [
      ['Warum XML-E-Rechnungen für DATEV aufbereitet werden müssen', '<p>Mit der deutschen B2B-E-Rechnungspflicht (EN 16931) empfangen Unternehmen Eingangsrechnungen als reine XML-Dateien (<strong>XRechnung</strong> in UBL 2.1 oder UN/CEFACT CII) oder als hybride PDF/A-3-Dokumente (<strong>ZUGFeRD 2.x / Factur-X</strong>). Für den direkten Import in DATEV Rechnungswesen wird ein semikolongetrennter <code>EXTF;700;21;"Buchungsstapel"</code>-Datensatz benötigt.</p>'],
      ['Feld-Mapping von EN 16931 XML auf DATEV EXTF 700', '<ul><li><strong>Umsatz (ohne Soll/Haben-Kz)</strong> &mdash; Bruttobetrag (<code>BT-112</code>: <code>TaxInclusiveAmount</code> bzw. <code>GrandTotalAmount</code>) mit deutschem Dezimalkomma (z.&nbsp;B. <code>1190,00</code>).</li><li><strong>Belegdatum (DDMM)</strong> &mdash; Ausstellungsdatum (<code>BT-2</code>) vierstellig als Tag und Monat ohne Trennzeichen (z.&nbsp;B. <code>2026-12-18</code> &rarr; <code>1812</code>).</li><li><strong>Belegfeld 1</strong> &mdash; Rechnungsnummer (<code>BT-1</code>, max. 36 Zeichen ohne Semikolon/Anführungszeichen).</li><li><strong>BU-Schlüssel</strong> &mdash; Automatische Zuordnung des Umsatzsteuersatzes: <code>19% &rarr; 9</code>, <code>7% &rarr; 8</code>, <code>0% &rarr; 0</code>.</li><li><strong>Buchungstext</strong> &mdash; Lieferanten- und Käufername sauber gekürzt auf maximal 60 Zeichen.</li></ul>'],
      ['Beispiel einer gültigen DATEV EXTF-Header- und Buchungszeile', '<pre>EXTF;700;21;"Buchungsstapel";13;20261218120000000;;"PG";"";"";1001;10001;20260101;4;20261218;20261218;"PriceGate E-Rechnung";"";1;0;0;"EUR";;"";;;"";;;"";""\nUmsatz (ohne Soll/Haben-Kz);Soll/Haben-Kennzeichen;WKZ Umsatz;Kurs;Basis-Umsatz;WKZ Basis-Umsatz;Konto;Gegenkonto (ohne BU-Schlüssel);BU-Schlüssel;Belegdatum;Belegfeld 1;Belegfeld 2;Skonto;Buchungstext\n1190,00;"S";"EUR";;;;8400;70000;9;1812;"XR-2026-4410";"";;"Mittelstand Cloud Systems GmbH - Rhein-Ruhr Maschinenbau AG"</pre>'],
      ['Kostenlos im Browser oder per REST API / MCP konvertieren', '<p>Testen Sie Ihre XML-Rechnung sofort im <a href="/datev">kostenlosen ZUGFeRD &amp; XRechnung zu DATEV CSV Konverter</a> (Zero-Storage, keine Speicherung) oder automatisieren Sie den Export per <code>POST /api/datev</code>.</p>'],
    ],
  },
  {
    slug: 'datev-bu-schluessel-9-8-skr03-skr04-e-rechnung-automatisierung',
    lang: 'de',
    title: 'DATEV BU-Schlüssel 8 & 9 bei E-Rechnungen: SKR03 / SKR04 Kontierung für XRechnung & ZUGFeRD',
    description: 'Technische Übersicht zu DATEV Steuerschlüsseln (BU 9 für 19%, BU 8 für 7%), Standardkontenrahmen SKR03 (8400/3400) vs. SKR04 (4400/5400) und fehlerfreiem CSV-Import.',
    tool: '/datev',
    sections: [
      ['Automatische Steuerschlüssel-Logik (BU-Schlüssel)', '<p>Wenn in DATEV auf ein nicht-automatisches Sachkonto gebucht wird, steuert der <strong>BU-Schlüssel</strong> die Vorsteuer- bzw. Umsatzsteuerberechnung:</p><ul><li><code>BU-Schlüssel 9</code>: Regelsteuersatz <strong>19 %</strong> (Vorsteuer / Umsatzsteuer).</li><li><code>BU-Schlüssel 8</code>: Ermäßigter Steuersatz <strong>7 %</strong> (z.&nbsp;B. Bücher, Lebensmittel, Druckerzeugnisse).</li><li><code>BU-Schlüssel 0</code> (oder leer bei steuerfreien Umsätzen): <strong>0 %</strong>.</li></ul>'],
      ['SKR03 vs. SKR04 Standardkonten richtig wählen', '<pre>SKR03 Erlöse 19% USt:       Konto 8400 | Gegenkonto Debitor  (z. B. 10000)\nSKR03 Wareneingang 19% VSt: Konto 3400 | Gegenkonto Kreditor (z. B. 70000)\nSKR04 Erlöse 19% USt:       Konto 4400 | Gegenkonto Debitor  (z. B. 10000)</pre><p>Hinweis: Bei DATEV-Automatikkonten (wie <code>8400</code> im Standard-SKR03) sollte in Ihrem Kanzlei-Importprofil abgestimmt sein, ob Automatikkonten ohne oder mit explizitem BU-Schlüssel eingelesen werden.</p>'],
      ['Typische Formatfehler beim DATEV CSV-Import vermeiden', '<p>Häufige Fehlerquellen beim Eigenbau-Export sind englische Dezimalpunkte (<code>1190.00</code> statt <code>1190,00</code>), ISO-Daten mit Bindestrichen im Feld <code>Belegdatum</code> (erlaubt ist nur <code>DDMM</code>) sowie nicht maskierte Semikolons im <code>Buchungstext</code>. Unser <a href="/datev">DATEV EXTF CSV Konverter</a> bereinigt alle Felder deterministisch in unter 2 Millisekunden.</p>'],
    ],
  },
  {
    slug: 'e-rechnungspflicht-2025-2027-xrechnung-zugferd-validierung-dsgvo',
    lang: 'de',
    title: 'E-Rechnungspflicht B2B Deutschland (2025–2027): XRechnung & ZUGFeRD XML lokal prüfen & exportieren',
    description: 'Was Unternehmen zur E-Rechnungspflicht bis 2027 technisch beachten müssen: EN 16931 Empfangspflicht, Übergangsfristen, BR-CO-15 Rundungsprüfung und DSGVO-sichere DATEV-Übergabe.',
    tool: '/datev',
    sections: [
      ['Zeitplan der B2B-E-Rechnungspflicht bis 2027', '<p>Seit dem 1. Januar 2025 müssen alle deutschen B2B-Unternehmen strukturierte E-Rechnungen nach <strong>EN 16931</strong> (XRechnung und ZUGFeRD ab Version 2.0.1 im Profil EN 16931/Extended) empfangen und verarbeiten können. Ende 2026 bzw. 2027 laufen die letzten Papier- und PDF-Übergangsfristen für Ausgangsrechnungen aus.</p>'],
      ['Vor dem DATEV-Import: EN 16931 Pflichtfelder & BR-CO-15 prüfen', '<p>Fehlerhafte Eingangsrechnungen mit falscher Summenformel (<code>BR-CO-15</code>: Netto + Steuer &ne; Brutto) oder ungültigem CII-Datumsformat (<code>format="102"</code> fehlt) gefährden den Vorsteuerabzug. Prüfen Sie jedes XML vorab automatisiert und erzeugen Sie anschließend den Buchungssatz.</p>'],
      ['DSGVO-konforme Zero-Storage-Verarbeitung', '<p>Sensible Rechnungsdaten gehören in keine fremde Datenbank. Mit dem <a href="/datev">kostenlosen ZUGFeRD/XRechnung-zu-DATEV-Tool</a> und unseren <a href="https://leijiexura.gumroad.com/l/ptrflj">n8n Automatisierungs-Workflows</a> verarbeiten Sie E-Rechnungen komplett zustandslos im Arbeitsspeicher.</p>'],
    ],
  },
  // --- Polish (lang: 'pl') — 3 Guides ---
  {
    slug: 'ksef-fa-3-walidacja-xml-schemat-2026-lista-kontrolna',
    lang: 'pl',
    title: 'KSeF FA(3) Walidacja XML (2026): Lista kontrolna obowiązkowych pól Faktura ustrukturyzowana',
    description: 'Praktyczny przewodnik techniczny po schemacie KSeF FA(3) obowiązującym w 2026 roku: Naglowek, KodFormularza FA (3), Podmiot1, Podmiot2, P_1, P_2 oraz P_15.',
    tool: '/global-einvoice',
    sections: [
      ['Obowiązkowy schemat FA(3) w Krajowym Systemie e-Faktur', '<p>Wdrożenie obowiązkowego KSeF w 2026 roku wymaga generowania faktur ustrukturyzowanych zgodnych ze schematem <strong><code>FA (3)</code></strong> (<code>KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E"</code>). Wysłanie pliku ze starszym nagłówkiem <code>FA (2)</code> skutkuje natychmiastowym odrzuceniem paczki przez bramkę Ministerstwa Finansów.</p>'],
      ['Kluczowe węzły XML wymagane przed wysyłką do API KSeF', '<pre>&lt;Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/"&gt;\n  &lt;Naglowek&gt;\n    &lt;KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E"&gt;FA&lt;/KodFormularza&gt;\n    &lt;WariantFormularza&gt;3&lt;/WariantFormularza&gt;\n  &lt;/Naglowek&gt;\n  &lt;Podmiot1&gt;&lt;DaneIdentyfikacyjne&gt;&lt;NIP&gt;5260250274&lt;/NIP&gt;&lt;Nazwa&gt;...&lt;/Nazwa&gt;&lt;/DaneIdentyfikacyjne&gt;&lt;/Podmiot1&gt;\n  &lt;Podmiot2&gt;...&lt;/Podmiot2&gt;\n  &lt;Fa&gt;&lt;KodWaluty&gt;PLN&lt;/KodWaluty&gt;&lt;P_1&gt;2026-12-18&lt;/P_1&gt;&lt;P_2&gt;FV/2026/01&lt;/P_2&gt;&lt;P_15&gt;1230.00&lt;/P_15&gt;&lt;/Fa&gt;\n&lt;/Faktura&gt;</pre>'],
      ['Błyskawiczna walidacja pre-flight w CI/CD i przeglądarce', '<p>Przetestuj plik XML przed otwarciem sesji interaktywnej KSeF w darmowym narzędziu <a href="/global-einvoice">Walidator KSeF FA(3) i sumy kontrolnej NIP</a> lub wywołaj <code>POST /api/global-einvoice</code> bezpośrednio z systemu ERP.</p>'],
    ],
  },
  {
    slug: 'algorytm-walidacji-nip-modulo-11-wagi-ksef',
    lang: 'pl',
    title: 'Algorytm walidacji NIP (Modulo 11): Wagi [6,5,7,2,3,4,5,6,7] i najczęstsze błędy w KSeF',
    description: 'Jak poprawnie zaimplementować sprawdzanie sumy kontrolnej 10-cyfrowego numeru NIP przed wysyłką e-faktury do KSeF oraz dlaczego reszta 10 oznacza błędny NIP.',
    tool: '/global-einvoice',
    sections: [
      ['Dokładny wzór sumy kontrolnej polskiego numeru NIP', '<p>Polski Numer Identyfikacji Podatkowej (<strong>NIP</strong>) składa się z dokładnie 10 cyfr. Pierwsze 3 cyfry to kod urzędu skarbowego, a dziesiąta cyfra to cyfra kontrolna liczona metodą <strong>Modulo 11</strong> z wagami <code>[6, 5, 7, 2, 3, 4, 5, 6, 7]</code>:</p><pre>const wagi = [6, 5, 7, 2, 3, 4, 5, 6, 7];\nconst suma = wagi.reduce((acc, w, i) =&gt; acc + Number(nip[i]) * w, 0);\nconst reszta = suma % 11;\n// UWAGA: jeżeli reszta === 10, numer NIP jest NIEPRAWIDŁOWY!\nconst poprawny = reszta !== 10 &amp;&amp; reszta === Number(nip[9]);</pre>'],
      ['Pułapka reszty równej 10 oraz prefiksu PL', '<p>Częstym błędem programistycznym jest zamiana reszty <code>10</code> na cyfrę <code>0</code> &mdash; w oficjalnym rejestrze numery dające resztę 10 nigdy nie są nadawane i są zawsze nieważne. Dodatkowo w polu <code>&lt;NIP&gt;</code> schematu KSeF FA(3) nie wolno umieszczać prefiksu <code>PL</code> ani myślników.</p>'],
      ['Sprawdź NIP sprzedawcy i nabywcy w &lt;2ms', '<p>Wklej fakturę XML lub sam numer NIP do <a href="/global-einvoice">darmowego walidatora KSeF FA(3)</a>, aby wykryć literówki w <code>Podmiot1</code> i <code>Podmiot2</code> przed odrzuceniem faktury.</p>'],
    ],
  },
  {
    slug: 'najczestsze-bledy-ksef-fa3-podmiot1-podmiot2-p15',
    lang: 'pl',
    title: 'Najczęstsze błędy odrzucenia faktury w KSeF FA(3): Podmiot1, Podmiot2, daty ISO i kwota P_15',
    description: 'Jak uniknąć błędów semantycznych i schematowych podczas integracji z KSeF: format daty P_1, kontrahenci zagraniczni w Podmiot2, waluta ISO 4217 i kwota należności ogółem P_15.',
    tool: '/global-einvoice',
    sections: [
      ['1. Błędny format daty wystawienia P_1 i numeru P_2', '<p>Pole <code>&lt;P_1&gt;</code> w sekcji <code>&lt;Fa&gt;</code> wymaga ścisłego formatu kalendarzowego ISO <code>YYYY-MM-DD</code> (np. <code>2026-12-18</code>). Użycie formatu <code>DD.MM.YYYY</code> lub pozostawienie pustego numeru faktury <code>&lt;P_2&gt;</code> powoduje błąd walidacji XSD.</p>'],
      ['2. Kontrahent zagraniczny lub B2C w sekcji Podmiot2', '<p>Sekcja <code>&lt;Podmiot2&gt;</code> jest obowiązkowa na każdej fakturze FA(3). Dla polskich firm B2B podajemy poprawny 10-cyfrowy <code>&lt;NIP&gt;</code>; dla kontrahentów z UE stosujemy <code>&lt;KodUE&gt;</code> + <code>&lt;NrVatUE&gt;</code>, a dla osób fizycznych (B2C) znacznik <code>&lt;BrakID&gt;1&lt;/BrakID&gt;</code>.</p>'],
      ['3. Zautomatyzuj kontrolę w potoku CI lub agencie AI (MCP)', '<p>Podłącz nasz zdalny serwer MCP (<code>https://pricegate-tools.leijiexuray.workers.dev/mcp</code>) lub przetestuj XML ręcznie w <a href="/global-einvoice">walidatorze globalnych e-faktur</a>.</p>'],
    ],
  },
  // --- Arabic (lang: 'ar', dir: 'rtl') — 3 Guides ---
  {
    slug: 'zatca-fatoora-phase-2-xml-ubl-validation-guide-ar',
    lang: 'ar',
    dir: 'rtl',
    title: 'دليل التحقق من الفاتورة الإلكترونية زاتكا المرحلة الثانية (ZATCA Fatoora Phase 2 XML)',
    description: 'دليل تقني شامل للتحقق من ملفات XML للفاتورة الإلكترونية السعودية (مرحلة الربط والتكامل ZATCA Phase 2) وفق معيار UBL 2.1 وقواعد BR-KSA قبل الإرسال إلى منصة فاتورة.',
    tool: '/global-einvoice',
    sections: [
      ['متطلبات مرحلة الربط والتكامل (المرحلة الثانية) لهيئة الزكاة والضريبة والجمارك', '<p>تُلزم هيئة الزكاة والضريبة والجمارك (<strong>ZATCA</strong>) المنشآت الخاضعة لمرحلة الربط والتكامل بإصدار فواتير إلكترونية بصيغة <strong>UBL 2.1 XML</strong> تحتوي على معرّف فريد عالمي (<code>cbc:UUID</code>)، وعدّاد الفواتير (<code>ICV</code>)، وتجزئة الفاتورة السابقة (<code>PIH</code>)، ورمز الاستجابة السريعة المشفّر (<code>QR</code>).</p>'],
      ['العناصر الإلزامية في ملف XML لتجنب رفض منصة فاتورة', '<pre>&lt;cbc:ProfileID&gt;reporting:1.0&lt;/cbc:ProfileID&gt;\n&lt;cbc:UUID&gt;8e6000cf-1a98-4174-b3e7-b5d5954bc10d&lt;/cbc:UUID&gt;\n&lt;cac:AdditionalDocumentReference&gt;\n  &lt;cbc:ID&gt;ICV&lt;/cbc:ID&gt;&lt;cbc:UUID&gt;42&lt;/cbc:UUID&gt;\n&lt;/cac:AdditionalDocumentReference&gt;</pre><p>يجب أيضاً التحقق من تطابق مجموع المبلغ الخاضع للضريبة مع مبلغ ضريبة القيمة المضافة (15%) وإجمالي الفاتورة بدون فروقات تقريب.</p>'],
      ['فحص فوري ومجاني بدون تخزين للبيانات', '<p>استخدم <a href="/global-einvoice">أداة فحص الفاتورة الإلكترونية ZATCA وفك تشفير QR</a> للتحقق من ملفات XML في أقل من 2 مللي ثانية، أو اربط نظامك عبر واجهة <code>POST /api/global-einvoice</code>.</p>'],
    ],
  },
  {
    slug: 'zatca-qr-code-tlv-base64-decoder-explained-ar',
    lang: 'ar',
    dir: 'rtl',
    title: 'شرح فك تشفير باركود الفاتورة الإلكترونية ZATCA QR Code بصيغة TLV Base64',
    description: 'كيفية قراءة وفك تشفير رمز الاستجابة السريعة QR Code الخاص بفواتير زاتكا (TLV Base64) واستخراج الحقول الإلزامية من Tag 1 إلى Tag 9 للتحقق من صحة الفاتورة الضريبية.',
    tool: '/global-einvoice',
    sections: [
      ['بنية ترميز TLV (Tag-Length-Value) في باركود زاتكا', '<p>لا يحتوي رمز QR في الفاتورة الإلكترونية السعودية على نص عادي، بل يُشفَّر بنظام ثنائي <strong>Tag-Length-Value (TLV)</strong> محوّل إلى سلسلة <strong>Base64</strong>، حيث يتكون كل حقل من بايت لرقم الوسم (Tag)، وبايت لطول البيانات بالبايت (Length)، يليه النص بترميز UTF-8:</p><ul><li><strong>Tag 1</strong>: اسم المورد (Seller Name).</li><li><strong>Tag 2</strong>: رقم التسجيل الضريبي لضريبة القيمة المضافة (15 رقماً يبدأ وينتهي بالرقم 3).</li><li><strong>Tag 3</strong>: التاريخ والوقت بصيغة ISO 8601.</li><li><strong>Tag 4</strong>: إجمالي الفاتورة شاملاً ضريبة القيمة المضافة.</li><li><strong>Tag 5</strong>: إجمالي ضريبة القيمة المضافة.</li><li><strong>Tags 6–9</strong>: بصمة الفاتورة SHA-256 والتوقيع الرقمي ECDSA والمفتاح العام للمرحلة الثانية.</li></ul>'],
      ['الأخطاء الشائعة عند حساب طول الأسماء العربية (UTF-8 Byte Length)', '<p>الخطأ الأكثر شيوعاً لدى المطورين هو وضع عدد الأحرف العربية بدلاً من <em>عدد البايتات في UTF-8</em> داخل خانة الطول (Length)، مما يؤدي إلى فشل قراءة الباركود في تطبيق زاتكا الرسمي.</p>'],
      ['جرّب فك تشفير Base64 QR مباشرة في المتصفح', '<p>الصق نص Base64 أو ملف XML الكامل في <a href="/global-einvoice">مفكك تشفير ZATCA QR وفاحص الفواتير</a> لعرض جميع الوسوم فوراً.</p>'],
    ],
  },
  {
    slug: 'saudi-vat-number-15-digits-br-ksa-errors-fix-ar',
    lang: 'ar',
    dir: 'rtl',
    title: 'الرقم الضريبي السعودي المكون من 15 رقماً وأخطاء قواعد BR-KSA الشائعة وكيفية إصلاحها',
    description: 'دليل المطورين لإصلاح أخطاء التحقق في قواعد العمل السعودية BR-KSA-40 و BR-KSA-03 و BR-KSA-26 الخاصة بالرقم الضريبي وسلسلة التجزئة PIH.',
    tool: '/global-einvoice',
    sections: [
      ['قاعدة BR-KSA-40: شروط الرقم الضريبي للمورد (15 رقماً)', '<p>تشترط هيئة الزكاة والضريبة والجمارك أن يتكون رقم التسجيل في ضريبة القيمة المضافة (VAT TRN) داخل <code>cac:PartyTaxScheme/cbc:CompanyID</code> من <strong>15 رقماً بالضبط</strong>، يبدأ بالرقم <code>3</code> وينتهي بالرقم <code>3</code> وفق النمط القياسي <code>^3\\d{13}3$</code>.</p>'],
      ['ربط سلسلة الفواتير عبر التجزئة السابقة PIH وعدّاد ICV', '<p>تتطلب قاعدة <code>BR-KSA-26</code> تضمين تجزئة SHA-256 للفاتورة السابقة داخل عنصر <code>PIH</code>، وتبدأ الفاتورة الأولى بتجزئة التأسيس القياسية (SHA-256 للرقم <code>0</code>)، مع زيادة عدّاد <code>ICV</code> تسلسلياً بدون فجوات.</p>'],
      ['أتمتة الفحص قبل الإرسال إلى واجهة Fatoora API', '<p>افحص فواتيرك برمجياً عبر خادم MCP المجاني أو من خلال <a href="/global-einvoice">أداة التحقق من الفواتير الإلكترونية العالمية</a> لتفادي رسائل الرفض والتحذيرات.</p>'],
    ],
  },
  // --- Japanese (lang: 'ja') — 8 Guides ---
  {
    slug: 'qualified-invoice-t-number-check-digit-modulo-9-ja',
    lang: 'ja',
    title: '適格請求書（インボイス制度）T番号・法人番号13桁のチェックデジット計算式（モジュラス9）と検証方法',
    description: '国税庁の法人番号および適格請求書発行事業者登録番号（T＋13桁）のモジュラス9チェックデジット算出アルゴリズムと、システム実装時の注意点を詳しく解説します。',
    tool: '/global-einvoice',
    sections: [
      ['適格請求書発行事業者登録番号（T番号）の構造', '<p>日本のインボイス制度（適格請求書等保存方式）における登録番号は、半角大文字の<strong><code>T</code></strong>に続く<strong>13桁の数字</strong>（例：<code>T7000012050002</code>）で構成されます。法人事業者の場合、この13桁は国税庁が指定する法人番号（先頭1桁の検査用数字＋12桁の基礎番号）と同一です。</p>'],
      ['モジュラス9（Modulus 9）チェックデジットの正確な計算式', '<p>先頭1桁のチェックデジットは1〜9のいずれかの数字（<strong>0にはなりません</strong>）であり、残り12桁の基礎番号の右端から奇数桁に<code>1</code>、偶数桁に<code>2</code>を掛けて合計し、9で割った余りから算出します：</p><pre>// base12: Tと先頭検査数字を除いた12桁の文字列\nlet sum = 0;\nfor (let n = 1; n &lt;= 12; n++) {\n  const digit = Number(base12[12 - n]);\n  sum += digit * (n % 2 === 1 ? 1 : 2);\n}\nconst checkDigit = 9 - (sum % 9); // 1〜9</pre>'],
      ['ブラウザおよびAPIでT番号とデジタルインボイスを即座に検証', '<p><a href="/global-einvoice">グローバル電子インボイス＆T番号検証ツール</a>を使えば、T番号のモジュラス9検証とPeppol PINT-JP XMLの税率チェックを2ミリ秒未満で無料実行できます。詳しいTypeScript実装例は<a href="https://zenn.dev/pricegate/articles/19d5b860b78f68" rel="noopener">Zenn技術解説記事</a>でも紹介しています。</p>'],
    ],
  },
  {
    slug: 'peppol-pint-jp-digital-invoice-xml-validation-ja',
    lang: 'ja',
    title: 'デジタルインボイス（Peppol PINT-JP）XML検証ガイド：適格請求書の必須項目と税率区分チェック',
    description: '日本標準仕様のデジタルインボイス（Peppol BIS / PINT-JP UBL 2.1）におけるCustomizationID、T番号の配置箇所、8%・10%税率別集計のXML実装チェックリスト。',
    tool: '/global-einvoice',
    sections: [
      ['PINT-JPにおけるUBL 2.1必須ヘッダとT番号の記載位置', '<p>日本のデジタルインボイス標準（<strong>Peppol PINT-JP</strong>）では、<code>&lt;cbc:CustomizationID&gt;urn:peppol:pint:billing-1@jp-1&lt;/cbc:CustomizationID&gt;</code>を宣言し、発行事業者のT番号を<code>AccountingSupplierParty/Party/PartyTaxScheme/CompanyID</code>にハイフンなしで格納します。</p>'],
      ['軽減税率（8%）と標準税率（10%）のTaxSubtotal分割ルール', '<pre>&lt;cac:TaxSubtotal&gt;\n  &lt;cbc:TaxableAmount currencyID="JPY"&gt;100000&lt;/cbc:TaxableAmount&gt;\n  &lt;cbc:TaxAmount currencyID="JPY"&gt;10000&lt;/cbc:TaxAmount&gt;\n  &lt;cac:TaxCategory&gt;&lt;cbc:ID&gt;S&lt;/cbc:ID&gt;&lt;cbc:Percent&gt;10&lt;/cbc:Percent&gt;&lt;/cac:TaxCategory&gt;\n&lt;/cac:TaxSubtotal&gt;</pre><p>10%対象品目と8%（軽減税率）対象品目が混在する請求書では、税率区分ごとの対価の額（税抜または税込）と消費税額をそれぞれ<code>TaxSubtotal</code>に分けて記載することがインボイス制度の法的要件です。</p>'],
      ['送信前のプリフライトチェックを自動化', '<p>生成したXMLを<a href="/global-einvoice">無料デジタルインボイス検証プレイグラウンド</a>に貼り付けるか、Claude Code / CursorからリモートMCP（<code>validate_global_einvoice</code>）を呼び出して検証できます。</p>'],
    ],
  },
  {
    slug: 'japan-invoice-8-10-percent-tax-rounding-errors-ja',
    lang: 'ja',
    title: 'インボイス制度の軽減税率（8%）と標準税率（10%）の端数処理ルールとXMLエラー対策',
    description: '適格請求書で最も多い「明細行ごとの消費税端数処理エラー」の原因と、税率ごとに1回のみ端数処理を行う正しい実装パターンを解説します。',
    tool: '/global-einvoice',
    sections: [
      ['明細行ごとの端数処理合算がNGになる理由', '<p>適格請求書等保存方式では、1枚のインボイスにつき<strong>税率（8%・10%）ごとに1回ずつ</strong>端数処理（切捨て・四捨五入・切上げのいずれか）を行う必要があります。明細行ごとに算出した消費税額を単純合算すると、税率別合計に対する計算値と数円のズレが生じ、PINT-JPおよび受領側ERPでエラーとなります。</p>'],
      ['正しい端数計算と検算ロジック', '<p>まず同一税率の税抜金額（<code>TaxableAmount</code>）を合算し、その合計に対して<code>8%</code>または<code>10%</code>を乗じて端数処理（±1円以内）を行った値を<code>TaxSubtotal/TaxAmount</code>に設定し、最後に全税率の<code>TaxAmount</code>を合算して<code>TaxTotal/TaxAmount</code>とします。</p>'],
      ['端数ズレとT番号ミスを一括検出', '<p><a href="/global-einvoice">適格請求書XML・T番号バリデータ</a>で<code>TaxSubtotal</code>の端数整合性を事前チェックし、経理手戻りをゼロにしましょう。</p>'],
    ],
  },
  {
    slug: 'claude-code-mcp-free-remote-server-setup-ja',
    lang: 'ja',
    title: 'Claude Code リモートMCPサーバーの追加方法：APIキー不要・1コマンドで導入する無料セキュリティ＆検証ツール',
    description: 'Claude CodeやCursorへStreamable HTTPリモートMCP（公式MCP Registry掲載）をAPIキー不要・1コマンドで接続し、Supabase RLS・PostgreSQLロック・OpenAPI・インボイスT番号を自動検証する手順。',
    tool: '/vibe',
    sections: [
      ['1コマンドで接続（APIキー・Docker・npmインストール不要）', '<p>公式MCP Registry（<code>io.github.leijiexuray-art/pricegate-tools</code>）に掲載されている無料リモートMCPサーバーは、以下の1行でClaude Codeへそのまま登録できます。</p><pre>claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp</pre><p>読み取り専用・ステートレス構成のため、秘密情報やAPIキーを環境変数に設定する必要はありません。</p>'],
      ['登録後に使える7つの決定論的（2ms未満）検証ツール', '<p>LLMの推測に頼らず、正規ルールエンジンで即座にチェックできます：<strong>Supabase RLS監査</strong>（<code>scan_vibe_app_security</code>）、<strong>PostgreSQLロック検出</strong>（<code>audit_postgres_migration</code>）、<strong>OpenAPI破壊的変更diff</strong>（<code>diff_openapi_contract</code>）、<strong>日本T番号・PINT-JP／海外電子請求書検証</strong>（<code>validate_global_einvoice</code>）、<strong>米国HTS関税計算</strong>（<code>calc_us_hts_duty</code>）。</p>'],
      ['トークン節約テンプレートと詳細解説', '<p>導入例と3大事故の防止パターンは<a href="https://zenn.dev/pricegate/articles/56d32f4f27aa03" rel="noopener">Zenn記事</a>および<a href="/vibe">無料VibeGateスキャナー</a>で確認できます。<a href="https://leijiexura.gumroad.com/l/tlqym" rel="noopener">無料AIトークン節約＆クラウドクレジット診断キット（$0+）</a>も配布中です。</p>'],
    ],
  },
  {
    slug: 'supabase-rls-using-true-security-audit-ja',
    lang: 'ja',
    title: 'Supabase RLS「USING (true)」脆弱性と公開漏れの原因・修正SQL・自動監査方法',
    description: 'Claude CodeやCursorでSupabaseアプリを作る際に頻発するRLS無効化・USING (true)・service_roleキー漏洩の原因と、安全なテナント分離ポリシーSQL、公開前スキャン手順を解説します。',
    tool: '/vibe',
    sections: [
      ['なぜAIエージェントはUSING (true)を書いてしまうのか', '<p>ビルドエラーや<code>403 Forbidden</code>を早く解消しようとすると、AIエージェントが<code>CREATE POLICY ... FOR SELECT USING (true)</code>や<code>ALTER TABLE ... DISABLE ROW LEVEL SECURITY</code>を生成してしまいがちです。この状態ではフロントエンドに露出する<code>anon</code>キーだけで全ユーザーのレコードが取得・改ざんされます。</p>'],
      ['安全なテナント分離RLSポリシーの例', '<pre>ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;\nCREATE POLICY "users_own_invoices" ON invoices\n  FOR ALL\n  USING (auth.uid() = user_id)\n  WITH CHECK (auth.uid() = user_id);</pre><p><code>SELECT</code>用の<code>USING</code>だけでなく、<code>INSERT / UPDATE</code>時のなりすましを防ぐ<code>WITH CHECK</code>も必ずセットで定義してください。</p>'],
      ['公開前にブラウザまたはMCPで自動監査', '<p><a href="/vibe">VibeGate セキュリティ＆RLSスキャナー</a>にSQL・コードを貼り付けると、ブラウザからデータを送信せずに危険パターンを即座に検出します。本番向けRLSテンプレートとローカルCLIは<a href="https://leijiexura.gumroad.com/l/fmvdpx" rel="noopener">VibeGate Launch Security Kit（$19）</a>にまとめています。</p>'],
    ],
  },
  {
    slug: 'postgresql-alter-table-create-index-lock-zero-downtime-ja',
    lang: 'ja',
    title: 'PostgreSQLの本番ロック事故を防ぐ：CREATE INDEX / ALTER TABLEのゼロダウンタイム書き換え手順',
    description: '通常のCREATE INDEXやALTER COLUMN TYPE、NOT NULL追加で発生するACCESS EXCLUSIVEロック・APIタイムアウトを回避し、CONCURRENTLYやNOT VALIDで安全にマイグレーションする実践ガイド。',
    tool: '/sql',
    sections: [
      ['本番でAPIが停止する代表的な危険SQL', '<p>トラフィックのあるテーブルに対して通常の<code>CREATE INDEX</code>、<code>ALTER TABLE ... ALTER COLUMN TYPE</code>、<code>ADD COLUMN ... NOT NULL</code>（古いPostgreSQL）を実行すると、強いテーブルロックが長時間保持され、後続のSELECT/UPDATEが詰まってサービスが全面停止します。</p>'],
      ['安全なゼロダウンタイム書き換えパターン', '<pre>-- 1. ロックタイムアウトを必ず設定\nSET lock_timeout = \'2s\';\nSET statement_timeout = \'30s\';\n\n-- 2. インデックスはCONCURRENTLY（トランザクション外）で作成\nCREATE INDEX CONCURRENTLY idx_orders_user_id ON orders (user_id);\n\n-- 3. 外部キー・CHECK制約はNOT VALIDで追加してからVALIDATE\nALTER TABLE orders ADD CONSTRAINT fk_orders_user\n  FOREIGN KEY (user_id) REFERENCES users (id) NOT VALID;\nALTER TABLE orders VALIDATE CONSTRAINT fk_orders_user;</pre>'],
      ['PRマージ前にSQLマイグレーションを自動チェック', '<p><a href="/sql">無料PostgreSQLロックリスク検証ツール</a>またはリモートMCP（<code>audit_postgres_migration</code>）を使えば、危険DDLを2ミリ秒未満で特定できます。GitHub Actions CIワークフロー一式は<a href="https://leijiexura.gumroad.com/l/czrwen" rel="noopener">PostgreSQL Lock-Gate &amp; OpenAPI CI Pro Kit（$29）</a>で配布中です。</p>'],
    ],
  },
  {
    slug: 'openapi-breaking-change-ci-github-actions-ja',
    lang: 'ja',
    title: 'OpenAPI 3.xの破壊的変更をCIで自動検出：エンドポイント削除・必須化・認証漏れを公開前に防ぐ',
    description: 'フロントエンドや外部パートナーのAPI障害を防ぐため、OpenAPI 3.0/3.1仕様の差分（破壊的変更・セキュリティ定義漏れ）を公開前に決定論的チェックで検出する方法を解説します。',
    tool: '/openapi',
    sections: [
      ['見落とされがちな4つの破壊的変更（Breaking Changes）', '<p>1. <strong>パスやHTTPメソッドの削除</strong>、2. <strong>既存リクエスト項目の必須化（<code>required</code>追加）</strong>、3. <strong>型・enum値の縮小変更</strong>、4. <strong>レスポンスプロパティの削除や名前変更</strong>。さらに<code>security: []</code>のうっかり指定による認証バイパスも本番事故の定番です。</p>'],
      ['ブラウザ＆REST APIで新旧OpenAPI仕様を即比較', '<p><a href="/openapi">無料OpenAPI 3.x 破壊的変更＆セキュリティチェッカー</a>に新旧JSONを貼り付けるか、<code>POST /api/openapi</code>を呼び出すことで、SemVerの要更新レベル（<code>MAJOR / MINOR / PATCH</code>）とセキュリティ警告を瞬時に出力できます。</p>'],
      ['Claude Code・GitHub Actionsへの組み込み', '<p>リモートMCPの<code>diff_openapi_contract</code>ツールでPRレビューを自動化するほか、そのまま使えるCIワークフローは<a href="https://leijiexura.gumroad.com/l/czrwen" rel="noopener">PostgreSQL Lock-Gate &amp; OpenAPI CI Pro Kit（$29）</a>で入手できます。</p>'],
    ],
  },
  {
    slug: 'stripe-webhook-hmac-signature-verification-bug-ja',
    lang: 'ja',
    title: 'Stripe / Creem Webhook署名検証エラーの原因と修正：Next.jsでraw body（生ボディ）を正しく扱う方法',
    description: 'Next.js App RouterやCloudflare WorkersでWebhook署名検証が失敗する最大の原因（req.json()の先読み）と、偽決済リクエストを防ぐ正しいHMAC検証パターンを解説します。',
    tool: '/vibe',
    sections: [
      ['署名検証が必ず壊れるNGパターン', '<p>Webhookハンドラの先頭で<code>const body = await req.json()</code>を実行し、あとから<code>JSON.stringify(body)</code>でHMAC署名を再計算すると、空白やキー順のわずかな差異で署名検証が失敗します。またエラー回避のために署名チェック自体をコメントアウトしてしまうと、誰でも偽の「支払い完了」Webhookを送れる致命的な穴になります。</p>'],
      ['Next.js App Routerでの安全な検証コード', '<pre>export async function POST(req: Request) {\n  // 必ず生テキストのまま取得\n  const rawBody = await req.text();\n  const sig = req.headers.get("stripe-signature");\n  if (!sig) return new Response("Missing signature", { status: 400 });\n\n  const event = stripe.webhooks.constructEvent(\n    rawBody,\n    sig,\n    process.env.STRIPE_WEBHOOK_SECRET!\n  );\n  // 冪等性チェック（event.id）をDBで必ず行う\n  return Response.json({ received: true });\n}</pre>'],
      ['Webhook署名漏れとRLS穴をまとめて診断', '<p><a href="/vibe">VibeGate 公開前セキュリティスキャナー</a>でハンドラコードを検証できます。Stripe / Creem対応の安全なWebhook実装と25項目チェックリストは<a href="https://leijiexura.gumroad.com/l/fmvdpx" rel="noopener">VibeGate Launch Security Kit（$19）</a>に含まれています。</p>'],
    ],
  },
  // --- Brazilian Portuguese (lang: 'pt') — 3 Guides ---
  {
    slug: 'nfe-4-00-reforma-tributaria-ibs-cbs-nt-2025-002-guia',
    lang: 'pt',
    title: 'NF-e 4.00 e Reforma Tributária (NT 2025.002): Guia Técnico das Tags IBSCBS, CBS e IBS para 2026–2027',
    description: 'Como preparar o XML da NF-e 4.00 para a Reforma Tributária brasileira (EC 132/2023 e Nota Técnica 2025.002): estrutura dos grupos IBSCBS, vCBS, vIBS e validação pré-SEFAZ.',
    tool: '/global-einvoice',
    sections: [
      ['O que muda no XML da NF-e com a Nota Técnica 2025.002', '<p>A transição da Reforma Tributária do Consumo (EC 132/2023 e LC 214/2025) introduz na <strong>NF-e layout 4.00</strong> os novos tributos sobre valor agregado: a <strong>CBS</strong> (Contribuição sobre Bens e Serviços, federal) e o <strong>IBS</strong> (Imposto sobre Bens e Serviços, estadual e municipal), destacados por item e totalizados no grupo <code>&lt;IBSCBSTot&gt;</code>.</p>'],
      ['Estrutura XML obrigatória dos grupos IBSCBS e IBSCBSTot', '<pre>&lt;imposto&gt;\n  &lt;IBSCBS&gt;\n    &lt;CST&gt;000&lt;/CST&gt;\n    &lt;gIBSCBS&gt;\n      &lt;vBC&gt;1000.00&lt;/vBC&gt;\n      &lt;vCBS&gt;9.00&lt;/vCBS&gt;\n      &lt;vIBS&gt;1.00&lt;/vIBS&gt;\n    &lt;/gIBSCBS&gt;\n  &lt;/IBSCBS&gt;\n&lt;/imposto&gt;</pre><p>Durante a fase de alíquotas-teste (0,9% CBS e 0,1% IBS) e entrada gradual em vigor em 2026–2027, ERPs que omitirem as novas tags enfrentam rejeições nos ambientes de homologação e produção da SEFAZ.</p>'],
      ['Valide seu XML NF-e 4.00 em menos de 2ms', '<p>Teste seus arquivos XML com o preset brasileiro no <a href="/global-einvoice">Validador Global de NF-e IBS/CBS e CNPJ</a> ou integre via API REST <code>POST /api/global-einvoice</code>.</p>'],
    ],
  },
  {
    slug: 'algoritmo-validacao-cnpj-modulo-11-nfe-xml',
    lang: 'pt',
    title: 'Algoritmo de Validação de CNPJ (Módulo 11): Cálculo dos Dígitos Verificadores na NF-e',
    description: 'Implementação exata do cálculo dos dois dígitos verificadores do CNPJ de 14 posições pelo algoritmo Módulo 11 para evitar as Rejeições 207 e 208 na SEFAZ.',
    tool: '/global-einvoice',
    sections: [
      ['Como funcionam os dois pesos do Módulo 11 no CNPJ', '<p>O <strong>CNPJ</strong> possui 14 dígitos: 8 dígitos-base, 4 dígitos de filial (ex.: <code>0001</code>) e 2 dígitos verificadores calculados sequencialmente por <strong>Módulo 11</strong>:</p><pre>const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];\nconst pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];\n// Se (soma % 11) &lt; 2 =&gt; dígito = 0; caso contrário =&gt; 11 - (soma % 11)</pre>'],
      ['Evitando Rejeição 207 (CNPJ do emitente) e Rejeição 208 (CNPJ do destinatário)', '<p>Na tag <code>&lt;CNPJ&gt;</code> dentro de <code>&lt;emit&gt;</code> e <code>&lt;dest&gt;</code> da NF-e, o valor deve conter exatamente 14 dígitos sem pontos, barras ou traços, e sequências repetidas como <code>00000000000000</code> são sempre inválidas.</p>'],
      ['Teste CNPJs e XMLs da NF-e gratuitamente', '<p>Cole o XML completo ou apenas o CNPJ no <a href="/global-einvoice">Validador de NF-e 4.00 e CNPJ</a> para auditar emitente, destinatário e tags IBS/CBS instantaneamente.</p>'],
    ],
  },
  {
    slug: 'erros-rejeicao-sefaz-nfe-ibscbs-2026-como-corrigir',
    lang: 'pt',
    title: 'Principais Rejeições SEFAZ na NF-e 2026 (IBS/CBS, CNPJ e Totais vNF) e Como Validar no CI/CD',
    description: 'Checklist prático de engenharia para prevenir falhas de schema e regras de negócio na emissão de NF-e 4.00: dhEmi com fuso horário, vNF, CNPJ e grupos da Reforma Tributária.',
    tool: '/global-einvoice',
    sections: [
      ['1. Data de emissão dhEmi sem offset UTC e versão incorreta', '<p>O atributo <code>versao="4.00"</code> em <code>&lt;infNFe&gt;</code> é obrigatório, e o campo <code>&lt;dhEmi&gt;</code> exige formato ISO-8601 completo com fuso horário (por exemplo, <code>2026-12-18T14:30:00-03:00</code>). Datas sem horário ou sem fuso falham na validação de schema.</p>'],
      ['2. Divergência entre itens det/imposto e totalizadores ICMSTot / IBSCBSTot', '<p>Garanta que <code>&lt;ICMSTot&gt;&lt;vNF&gt;</code> esteja preenchido com duas casas decimais e que os valores de <code>&lt;vCBS&gt;</code> e <code>&lt;vIBS&gt;</code> nos itens batam com o bloco <code>&lt;IBSCBSTot&gt;</code>.</p>'],
      ['3. Automatize no pipeline CI/CD, n8n ou servidor MCP', '<p>Execute testes automatizados antes de assinar o XML com certificado A1 usando o <a href="/global-einvoice">validador online gratuito</a>, nosso servidor MCP remoto em <code>/mcp</code>, ou o <a href="https://leijiexura.gumroad.com/l/ptrflj">pacote de automação n8n</a>.</p>'],
    ],
  },
  // --- French (lang: 'fr') — 3 Guides ---
  {
    slug: 'factur-x-2026-validateur-xml-gratuit-siren-siret',
    lang: 'fr',
    title: 'Réforme Facturation Électronique Septembre 2026 : Validateur XML Factur-X 1.07.2 & SIREN Acheteur (BT-47)',
    description: 'Vérifiez gratuitement vos fichiers XML Factur-X 1.07.2 / EN 16931 CII avant envoi sur Chorus Pro, le PPF ou une PDP : contrôle SIREN acheteur BT-47, Luhn SIRET, clé TVA et arrondis BR-CO-15.',
    tool: '/global-einvoice',
    sections: [
      ['Pourquoi les factures Factur-X seront rejetées dès septembre 2026', '<p>Avec l’entrée en vigueur de la <strong>réforme de la facturation électronique B2B en France (septembre 2026 pour la réception obligatoire et l’émission grandes entreprises / ETI)</strong>, les plateformes de dématérialisation partenaires (<strong>PDP</strong>) et le Portail Public de Facturation (<strong>PPF / Chorus Pro</strong>) imposent des contrôles bloquants sur la norme <strong>EN 16931 / Factur-X 1.07.2</strong>.</p>'],
      ['Mentions XML obligatoires : BT-47 SIREN Acheteur, BT-30 Vendeur et BR-CO-15', '<p>Contrairement aux factures PDF classiques, le flux XML CII (<code>rsm:CrossIndustryInvoice</code>) doit obligatoirement inclure le <strong>numéro SIREN à 9 chiffres de l’acheteur (BT-47, schemeID="0002")</strong> dans <code>BuyerTradeParty/SpecifiedLegalOrganization/ID</code>, une clé de TVA intracommunautaire valide et une égalité stricte au centime près sur <code>BR-CO-15</code> (Total HT + TVA = Total TTC).</p>'],
      ['Validation 100% conforme RGPD en moins de 2 ms', '<p>Testez vos flux XML avec le preset français sur le <a href="/global-einvoice">Validateur Factur-X 2026 &amp; SIREN/SIRET</a> ou automatisez vos contrôles hors-ligne via le <a href="https://leijiexura.gumroad.com/l/global-einvoice-datev-ksef-zatca-pack">Pack Pro CLI &amp; n8n</a>.</p>'],
    ],
  },
  {
    slug: 'algorithme-luhn-siren-siret-numero-tva-france',
    lang: 'fr',
    title: 'Algorithme de Validation SIREN, SIRET (Luhn + Exception La Poste) et Clé TVA Intracommunautaire France',
    description: 'Implémentation complète en JavaScript / TypeScript de la validation INSEE des numéros SIREN (9 chiffres), SIRET (14 chiffres, cas particulier La Poste 356000000) et clé TVA française Modulo 97.',
    tool: '/global-einvoice',
    sections: [
      ['Formule Luhn pour SIREN (9 chiffres) et SIRET (14 chiffres)', '<p>Un numéro <strong>SIREN</strong> valide comporte 9 chiffres vérifiant la formule de <strong>Luhn modulo 10</strong>. Un <strong>SIRET</strong> comporte 14 chiffres (SIREN + NIC à 5 chiffres) devant vérifier Luhn sur les 9 premiers chiffres <em>et</em> sur les 14 chiffres, à l’exception historique de <strong>La Poste (SIREN <code>356000000</code>)</strong> dont la somme simple des 14 chiffres doit être un multiple de 5 :</p><pre>// Clé TVA Intracommunautaire FR :\nconst cleTva = (12 + 3 * (Number(siren) % 97)) % 97;\n// Numéro complet : "FR" + String(cleTva).padStart(2, "0") + siren</pre>'],
      ['Éviter les incohérences entre SIREN (BT-30) et TVA (BT-31)', '<p>Une erreur fréquente dans les ERP consiste à renseigner le SIRET ou un ancien SIREN dans <code>SpecifiedLegalOrganization/ID</code> tout en émettant un numéro de TVA <code>FRxx...</code> rattaché à une autre entité juridique.</p>'],
      ['Vérifiez vos numéros SIREN, SIRET et TVA en un clic', '<p>Collez un numéro SIREN/SIRET/TVA ou un fichier Factur-X complet dans le <a href="/global-einvoice">Validateur Global E-Invoice &amp; SIREN</a>.</p>'],
    ],
  },
  {
    slug: 'audit-securite-supabase-rls-postgresql-zero-downtime-fr',
    lang: 'fr',
    title: 'Audit Sécurité Supabase RLS, Webhooks Stripe & Migrations PostgreSQL Sans Interruption (Serveur MCP Gratuit)',
    description: 'Comment bloquer les failles Row Level Security (RLS), les clés service_role exposées et les verrous PostgreSQL ACCESS EXCLUSIVE directement depuis Claude Code, Cursor ou GitHub Actions.',
    tool: '/vibe',
    sections: [
      ['Les 3 failles critiques des applications Next.js + Supabase en production', '<p>Les applications générées par IA oublient régulièrement d’activer <code>ENABLE ROW LEVEL SECURITY</code>, utilisent des politiques permissives <code>USING (true)</code> sur des tables utilisateurs, ou parshent le JSON d’un webhook Stripe/Creem avant de vérifier la signature HMAC sur le corps brut.</p>'],
      ['Connexion en 1 seconde à Claude Code & Cursor (MCP sans clé API)', '<pre>claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp</pre><p>Ce serveur MCP distant gratuit expose 7 outils déterministes : audit de sécurité Supabase RLS, détection des verrous PostgreSQL, diff OpenAPI 3.x et validation Factur-X 2026.</p>'],
      ['Scannez votre code SQL et TypeScript gratuitement', '<p>Analysez vos routes Next.js et migrations SQL dans le <a href="/vibe">Scanner de Sécurité Supabase RLS</a> et le <a href="/sql">Vérificateur de Verrous PostgreSQL</a>.</p>'],
    ],
  },
  // --- Korean (lang: 'ko') — 3 Guides ---
  {
    slug: 'korean-business-registration-number-checksum-etax-xml',
    lang: 'ko',
    title: '국세청 사업자등록번호 유효성 검증 알고리즘 및 전자세금계산서(TaxInvoice) XML 사전 검증 가이드',
    description: '가중치 [1,3,7,1,3,7,1,3,5] 모듈러 10 기반 10자리 사업자등록번호 체크섬 공식과 국세청 표준 전자세금계산서 XML 필수 항목(승인번호, 공급가액+세액 합계) 무료 검증 방법.',
    tool: '/global-einvoice',
    sections: [
      ['10자리 사업자등록번호 체크섬(Checksum) 계산 공식', '<p>대한민국 <strong>사업자등록번호(10자리, <code>NNN-NN-NNNNN</code>)</strong>는 앞 9자리 숫자에 가중치 <code>[1, 3, 7, 1, 3, 7, 1, 3, 5]</code>를 곱해 합산한 뒤, 9번째 숫자와 5를 곱한 값의 십의 자리(<code>Math.floor((d[8] * 5) / 10)</code>)를 추가로 더하여 검증 번호를 산출합니다:</p><pre>const weights = [1, 3, 7, 1, 3, 7, 1, 3, 5];\nlet sum = Math.floor((digits[8] * 5) / 10);\nfor (let i = 0; i &lt; 9; i++) sum += digits[i] * weights[i];\nconst checkDigit = (10 - (sum % 10)) % 10;</pre>'],
      ['국세청 표준 전자세금계산서(TaxInvoice) XML 필수 검증 포인트', '<p>전자세금계산서 전송 전 <code>&lt;IssueID&gt;</code>(24자리 승인번호), <code>&lt;IssueDateTime&gt;</code>(작성일자), 공급자(<code>InvoicerParty</code>) 및 공급받는자(<code>InvoiceeParty</code>) 사업자등록번호 유효성, 그리고 <code>ChargeTotalAmount(공급가액) + TaxTotalAmount(세액) = GrandTotalAmount(총액)</code> 정합성을 반드시 확인해야 반송 오류와 가산세를 예방할 수 있습니다.</p>'],
      ['브라우저에서 2ms 만에 무료로 검증하기', '<p>파일 업로드 없이 즉시 실행되는 <a href="/global-einvoice">글로벌 전자세금계산서 &amp; 사업자등록번호 검증기</a>에서 XML 또는 사업자번호를 바로 테스트해 보세요.</p>'],
    ],
  },
  {
    slug: 'claude-code-free-remote-mcp-server-korea-devsecops',
    lang: 'ko',
    title: 'API 키 없이 1초 연결하는 클로드 코드(Claude Code) 무료 원격 MCP 서버 — PostgreSQL 무중단 락 & Supabase RLS 감사',
    description: '회원가입이나 API 키 없이 터미널 명령어 한 줄로 Claude Code와 Cursor에 7종 프로덕션 보안·DB 마이그레이션·세금계산서 검증 도구를 연결하는 방법.',
    tool: '/sql',
    sections: [
      ['명령어 한 줄로 Claude Code 원격 MCP 즉시 등록', '<p>공식 Anthropic MCP Registry에 등재된 PriceGate Edge MCP 서버는 별도의 토큰 발급이나 로컬 패키지 설치 없이 Streamable HTTP로 즉시 동작합니다:</p><pre>claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp</pre>'],
      ['운영 장애를 막아주는 7가지 결정론적 엔지니어링 게이트', '<p>AI 에이전트가 작성한 SQL 마이그레이션에서 운영 테이블을 멈추게 하는 <code>CREATE INDEX</code>(<code>CONCURRENTLY</code> 누락)나 <code>ALTER COLUMN TYPE</code> 풀 테이블 리라이트를 자동 감지하여 무중단 SQL로 재작성해 주며, Supabase RLS 누락과 OpenAPI 호환성 깨짐까지 사전 차단합니다.</p>'],
      ['웹 플레이그라운드와 CI/CD 자동화 키트', '<p><a href="/sql">PostgreSQL 마이그레이션 락 검사기</a>와 <a href="/vibe">Supabase RLS 보안 스캐너</a>를 무료로 체험하거나 <a href="https://leijiexura.gumroad.com/l/czrwen">GitHub Actions CI Pro Kit</a>로 배포 파이프라인을 자동화하세요.</p>'],
    ],
  },
  {
    slug: 'us-hts-tariff-301-232-calculator-korea-export',
    lang: 'ko',
    title: '대미 수출·아마존 셀러를 위한 미국 HTS 관세(232조 철강·알루미늄, 301조, MPF, HMF) 무료 계산 가이드',
    description: '미국 세관(CBP) 통관 시 기본 관세(MFN) 외에 누적 부과되는 무역확장법 232조, 통관수수료(MPF 상·하한), 항만유지세(HMF) 및 IEEPA 관세 리스크를 정확히 산출하는 방법.',
    tool: '/hts',
    sections: [
      ['미국 수입 관세가 단순 세율표보다 높게 나오는 이유', '<p>미국 통관 시 실제 랜디드 코스트(Landed Cost)에는 기본 MFN 세율뿐만 아니라 철강·알루미늄 파생제품에 대한 <strong>무역확장법 232조(25%)</strong>, 원산지별 추가 관세, <strong>물품취급수수료(MPF, 0.3464% · 최소/최대 한도 적용)</strong>, 해상 운송 시 <strong>항만유지세(HMF, 0.125%)</strong>가 복합적으로 합산됩니다.</p>'],
      ['해상(Ocean) vs 항공(Air) 운송 시 수수료 차이', '<p>항공 화물은 HMF(0.125%)가 면제되지만 정식 통관(Formal Entry) 대상인 경우 MPF 최저·최고 한도가 동일하게 적용되므로 견적 단계에서 정확한 시뮬레이션이 필수입니다.</p>'],
      ['HTS 코드 입력만으로 2ms 만에 총 관세 산출', '<p><a href="/hts">미국 HTS 누적 관세 &amp; 랜디드 코스트 계산기</a>에서 원산지(<code>KR</code>, <code>CN</code> 등)와 송장 금액을 입력해 총 예상 세액을 무료로 확인하세요.</p>'],
    ],
  },
  {
    slug: 'fatturapa-sdi-errori-00311-00400-validatore-xml-gratuito',
    lang: 'it',
    title: 'Errori SDI FatturaPA 00311, 00400 e 00422: validatore XML gratuito prima dell’invio',
    description: 'Controlla gratis il tuo XML FatturaPA v1.2.2 prima di inviarlo allo SDI: CodiceDestinatario, Natura IVA 0%, Imposta e Partita IVA cedente.',
    tool: '/global-einvoice',
    sections: [
      ['Perché lo SDI scarta le fatture', '<p>Lo SDI rifiuta XML con <code>CodiceDestinatario</code> errato (00311), aliquota 0% senza <code>Natura</code> (00400) o <code>Imposta</code> incoerente (00422). Il <a href="/global-einvoice">validatore FatturaPA</a> li individua in meno di 2 ms, senza caricare file.</p>'],
      ['Controlli deterministici inclusi', '<p>Formato <code>FPR12</code>, Partita IVA cedente (Modulo-10), Codice Fiscale (CIN Modulo-26) e quadratura <code>DatiRiepilogo</code>.</p>'],
    ],
  },
  {
    slug: 'algoritmo-partita-iva-codice-fiscale-checksum-javascript',
    lang: 'it',
    title: 'Algoritmo di validazione Partita IVA e Codice Fiscale (CIN) in JavaScript',
    description: 'Implementazione del checksum Modulo-10 della Partita IVA a 11 cifre e del carattere di controllo CIN del Codice Fiscale a 16 caratteri.',
    tool: '/global-einvoice',
    sections: [
      ['Partita IVA: Modulo-10', '<p>Somma delle cifre dispari più le cifre pari raddoppiate (meno 9 se maggiori di 9); l’ultima cifra è <code>(10 - somma % 10) % 10</code>.</p>'],
      ['Codice Fiscale: CIN Modulo-26', '<p>I 15 caratteri si convertono con le tabelle dispari/pari; la lettera finale è <code>A + somma % 26</code>. Provalo nel <a href="/global-einvoice">validatore online</a>.</p>'],
    ],
  },
  {
    slug: 'claude-code-mcp-gratuito-postgresql-supabase-rls-italiano',
    lang: 'it',
    title: 'Server MCP remoto gratuito per Claude Code: lock PostgreSQL e sicurezza Supabase RLS',
    description: 'Collega Claude Code o Cursor con un solo comando a 7 strumenti deterministici senza chiave API: audit lock PostgreSQL, RLS Supabase e fatture elettroniche.',
    tool: '/sql',
    sections: [
      ['Un comando, zero chiavi API', '<pre>claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp</pre>'],
      ['Cosa controlla', '<p>Migrazioni che bloccano le tabelle (<a href="/sql">verifica lock</a>), policy <code>USING (true)</code> e webhook non firmati (<a href="/vibe">scanner RLS</a>).</p>'],
    ],
  },
  {
    slug: 'verifactu-2026-validador-xml-huella-sha256-gratis',
    lang: 'es',
    title: 'VeriFactu 2026: validador XML gratuito del registro de facturación y la huella SHA-256',
    description: 'Valida gratis tu XML RegistroAlta de VeriFactu (AEAT): NIF del emisor, FechaExpedicionFactura DD-MM-AAAA, TipoFactura, Huella y encadenamiento.',
    tool: '/global-einvoice',
    sections: [
      ['Por qué la AEAT rechaza registros VeriFactu', '<p>Errores típicos: fecha en formato ISO en vez de <code>DD-MM-AAAA</code>, <code>Huella</code> que no es SHA-256 de 64 hex, falta de <code>Encadenamiento</code> o NIF inválido. El <a href="/global-einvoice">validador</a> los detecta en menos de 2 ms sin subir archivos.</p>'],
      ['Totales', '<p>Comprueba base imponible + <code>CuotaTotal</code> = <code>ImporteTotal</code>.</p>'],
    ],
  },
  {
    slug: 'algoritmo-validacion-nif-nie-cif-modulo-23-javascript',
    lang: 'es',
    title: 'Algoritmo de validación de NIF, NIE y CIF (módulo 23) en JavaScript',
    description: 'Implementación de la letra de control del NIF/NIE con módulo 23 y del carácter de control del CIF de personas jurídicas.',
    tool: '/global-einvoice',
    sections: [
      ['NIF y NIE', '<p>La letra es <code>TRWAGMYFPDXBNJZSQVHLCKE[n % 23]</code>; en el NIE X/Y/Z se sustituyen por 0/1/2.</p>'],
      ['CIF', '<p>Suma de dígitos pares y de los impares duplicados; el control es dígito o letra según el tipo de entidad. Pruébalo en el <a href="/global-einvoice">validador gratuito</a>.</p>'],
    ],
  },
  {
    slug: 'auditoria-seguridad-supabase-rls-claude-code-mcp-gratis',
    lang: 'es',
    title: 'Auditoría de seguridad Supabase RLS y bloqueos PostgreSQL con un MCP remoto gratuito',
    description: 'Conecta Claude Code o Cursor sin clave API a herramientas que detectan RLS ausente, claves service_role expuestas y migraciones que bloquean tablas.',
    tool: '/vibe',
    sections: [
      ['Conexión en un segundo', '<pre>claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp</pre>'],
      ['Qué detecta', '<p>Tablas sin <code>ENABLE ROW LEVEL SECURITY</code>, webhooks sin firma y <code>CREATE INDEX</code> sin <code>CONCURRENTLY</code>. Prueba el <a href="/vibe">escáner</a> y el <a href="/sql">verificador de bloqueos</a>.</p>'],
    ],
  },
  {
    slug: 'uae-pint-ae-2027-einvoice-trn-validator',
    lang: 'en',
    title: 'UAE PINT-AE 2027 E-Invoice XML & FTA TRN Validator (Free, Zero-Retention)',
    description: 'Validate UAE Ministry of Finance PINT-AE UBL 2.1 XML invoices and 15-digit FTA TRN numbers (100xxxxxxxxxxxx) ahead of the Jan 1, 2027 (≥ AED 50M) mandate.',
    tool: '/global-einvoice',
    sections: [
      ['Mandatory timeline: Jan 1, 2027 & Jul 1, 2027', '<p>Under the UAE Ministry of Finance e-invoicing mandate, businesses with annual revenue of AED 50M or more begin mandatory PINT-AE exchange on <strong>January 1, 2027</strong>, followed by all remaining VAT-registered businesses on <strong>July 1, 2027</strong>. Use the <a href="/global-einvoice">free Global E-Invoice Validator</a> to test payloads in under 2 ms with zero data stored.</p>'],
      ['What gets checked', '<p>15-digit UAE FTA TRN format (<code>^100\\d{12}$</code>), <code>&lt;cbc:CustomizationID&gt;urn:peppol:pint:billing-1@ae-1&lt;/cbc:CustomizationID&gt;</code>, ISO <code>YYYY-MM-DD</code> issue date, invoice ID, and exact <code>taxExclusive + taxAmount = taxInclusive</code> reconciliation.</p>'],
      ['Automate via API or MCP', '<pre>curl -X POST https://pricegate-tools.leijiexuray.workers.dev/api/global-einvoice \\\n  -H "content-type: application/json" \\\n  -d \'{"country":"AE","taxId":"100123456789012"}\'</pre><p>Or connect Claude Code / Cursor with zero API keys: <code>claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp</code>.</p>'],
    ],
  },
  {
    slug: 'israel-invoices-nis-5000-allocation-number-validator',
    lang: 'en',
    title: 'Israel Invoices (NIS 5,000 Threshold) Allocation Number & ח.פ. Checksum Validator',
    description: 'Validate 9-digit Israeli Company/VAT IDs (ח.פ. / ע.מ. Modulo-10 Luhn) and verify ITA SHAAM Allocation Number presence for B2B invoices ≥ NIS 5,000.',
    tool: '/global-einvoice',
    sections: [
      ['June 1, 2026 NIS 5,000 threshold', '<p>Since <strong>June 1, 2026</strong>, the Israel Tax Authority (ITA) <em>Israel Invoices</em> regime requires a real-time SHAAM Allocation Number on B2B tax invoices whose net amount before VAT meets or exceeds <strong>NIS 5,000</strong>. Without it, buyers cannot deduct input VAT.</p>'],
      ['9-digit Modulo-10 (Luhn) validation', '<p>Our <a href="/global-einvoice">free validator</a> pads 5–9 digit <code>ח.פ.</code> / <code>ע.מ.</code> / <code>ת.ז.</code> identifiers with leading zeros, verifies the Israeli Luhn check digit, and flags missing <code>&lt;AllocationNumber&gt;</code> tags on invoices ≥ NIS 5,000.</p>'],
      ['Test with one curl call', '<pre>curl -X POST https://pricegate-tools.leijiexuray.workers.dev/api/global-einvoice \\\n  -H "content-type: application/json" \\\n  -d \'{"country":"IL","taxId":"512345679"}\'</pre>'],
    ],
  },
  {
    slug: 'singapore-invoicenow-pint-sg-uen-validator',
    lang: 'en',
    title: 'Singapore InvoiceNow (PINT-SG UBL 2.1) & ACRA UEN Validator — Free Online Tool',
    description: 'Validate Singapore ACRA UEN formats (9-char & 10-char business/local/other entity UENs) and IMDA InvoiceNow PINT-SG UBL 2.1 XML totals and customization IDs.',
    tool: '/global-einvoice',
    sections: [
      ['InvoiceNow PINT-SG essentials', '<p>Singapore’s IMDA InvoiceNow network runs on Peppol BIS Billing 3.0 / <strong>PINT-SG</strong> (<code>urn:peppol:pint:billing-1@sg-1</code>) and phases in mandatory GST InvoiceNow reporting for GST-registered businesses. Catch broken XML and malformed UENs before sending to an Access Point using the <a href="/global-einvoice">free validator</a>.</p>'],
      ['Supported ACRA UEN patterns', '<p>Checks 9-char business UENs (<code>\\d{8}[A-Z]</code>), 10-char local company UENs (<code>\\d{9}[A-Z]</code>, e.g. <code>201912345A</code>), and 10-char other-entity UENs (<code>[TSR]\\d{2}[A-Z]{2}\\d{4}[A-Z]</code>, e.g. <code>T20LL1234A</code>), plus UBL 2.1 totals reconciliation.</p>'],
      ['Zero-retention API & MCP', '<pre>curl -X POST https://pricegate-tools.leijiexuray.workers.dev/api/global-einvoice \\\n  -H "content-type: application/json" \\\n  -d \'{"country":"SG","taxId":"201912345A"}\'</pre>'],
    ],
  },
];

// ---------------------------------------------------------------------------
// JSON-LD builders
// ---------------------------------------------------------------------------
function faqJsonLd(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}

function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE.origin + path })),
  };
}

function appJsonLd(page, path) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: page.appName,
    url: SITE.origin + path,
    description: page.description,
    applicationCategory: page.category,
    operatingSystem: 'Any',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
}

function websiteJsonLd() {
  return { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE.name, url: SITE.origin + '/' };
}

const ldScript = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

function headTags({ path, title, description, jsonLd, ogType = 'website' }) {
  const url = SITE.origin + path;
  const tags = [
    `<link rel="canonical" href="${url}">`,
    `<meta name="robots" content="index,follow,max-image-preview:large">`,
    `<meta property="og:site_name" content="${esc(SITE.name)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:type" content="${ogType}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta name="twitter:card" content="summary">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    `<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='3' fill='%2338bdf8'/%3E%3C/svg%3E">`,
  ];
  if (GOOGLE_SITE_VERIFICATION) tags.push(`<meta name="google-site-verification" content="${esc(GOOGLE_SITE_VERIFICATION)}">`);
  for (const obj of jsonLd) tags.push(ldScript(obj));
  return tags.join('');
}

function faqHtml(faqs) {
  return `<section class="card" style="margin-top:24px"><h2 style="margin-top:0">Frequently asked questions</h2>${faqs
    .map(([q, a]) => `<h3 style="font-size:1rem;margin:14px 0 4px">${esc(q)}</h3><p style="margin:0;color:#93a4bd">${esc(a)}</p>`)
    .join('')}</section>`;
}

function guidesLinksHtml(toolPath) {
  const list = GUIDES.filter((g) => !toolPath || toolPath === '/' || g.tool === toolPath);
  return `<section class="card" style="margin-top:16px"><h2 style="margin-top:0">Guides</h2><ul>${list
    .map((g) => `<li><a href="/guides/${g.slug}">${esc(g.title)}</a></li>`)
    .join('')}</ul></section>`;
}

// ---------------------------------------------------------------------------
// HTML injection for existing tool pages
// ---------------------------------------------------------------------------
export function injectSeo(html, path) {
  const page = TOOL_PAGES[path];
  if (!page) return html;
  const jsonLd = [faqJsonLd(page.faqs)];
  if (path === '/') {
    jsonLd.push(websiteJsonLd());
  } else {
    jsonLd.push(appJsonLd(page, path), breadcrumbJsonLd([['Home', '/'], [page.appName, path]]));
  }
  let out = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`);
  out = out.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(page.description)}">`);
  out = out.replace('</head>', `${headTags({ path, title: page.title, description: page.description, jsonLd })}</head>`);
  out = out.replace('<a href="/openapi.json">OpenAPI 3.1</a></nav>', '<a href="/guides">Guides</a><a href="/openapi.json">OpenAPI 3.1</a></nav>');
  out = out.replace('<footer>', `${faqHtml(page.faqs)}${guidesLinksHtml(path)}<footer>`);
  return out;
}

// ---------------------------------------------------------------------------
// Standalone pages: guides index + guide articles
// ---------------------------------------------------------------------------
const GUIDE_CSS = `:root{--bg:#0b0f17;--card:#131a26;--border:#243045;--text:#e6edf7;--muted:#93a4bd;--accent:#38bdf8}*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--text);line-height:1.65}a{color:var(--accent)}.wrap{max-width:820px;margin:0 auto;padding:24px 16px 64px}header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--border);margin-bottom:24px}header a{text-decoration:none}nav{display:flex;flex-wrap:wrap;gap:14px;font-size:.92rem}h1{font-size:1.8rem;line-height:1.25}p.lead{color:var(--muted)}pre{background:#070b12;border:1px solid var(--border);border-radius:8px;padding:14px;overflow-x:auto;white-space:pre-wrap;font-size:.85rem;direction:ltr;text-align:left}code{font-family:ui-monospace,Menlo,monospace;font-size:.9em;direction:ltr;unicode-bidi:embed}.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:18px}.cta{margin:28px 0;padding:16px;border:1px solid var(--accent);border-radius:12px}footer{margin-top:40px;padding-top:16px;border-top:1px solid var(--border);color:var(--muted);font-size:.85rem}`;

function guideLayout({ path, title, description, jsonLd, body, ogType, lang = 'en', dir }) {
  const htmlLang = lang || 'en';
  const htmlDir = dir || (htmlLang === 'ar' ? 'rtl' : 'ltr');
  return `<!DOCTYPE html><html lang="${esc(htmlLang)}" dir="${esc(htmlDir)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}">${headTags({ path, title, description, jsonLd, ogType })}<style>${GUIDE_CSS}</style></head><body><div class="wrap"><header><a href="/"><strong>${esc(SITE.name)}</strong></a><nav><a href="/hts">US HTS Duty</a><a href="/sql">PG Lock Audit</a><a href="/vibe">Vibe Security</a><a href="/openapi">OpenAPI Diff</a><a href="/einvoice">EU E-Invoice</a><a href="/datev">DATEV CSV</a><a href="/global-einvoice">Global E-Invoice</a><a href="/guides">Guides</a></nav></header>${body}<footer>Free, zero-retention tools on Cloudflare Workers · <a href="/openapi.json">OpenAPI spec</a> · <a href="https://apify.com/pricegate" rel="noopener">Apify Actors</a> · <a href="https://glama.ai/mcp/connectors/io.github.leijiexuray-art/pricegate-tools" rel="noopener">Glama MCP</a> · <a href="https://mcptry.com/servers/io.github.leijiexuray-art/pricegate-tools" rel="noopener">mcptry</a></footer></div></body></html>`;
}

const TOOL_LABEL = {
  '/hts': 'US HTS duty stack calculator',
  '/sql': 'PostgreSQL migration lock checker',
  '/vibe': 'Supabase RLS & Next.js security scanner',
  '/openapi': 'OpenAPI 3.x breaking diff & security auditor',
  '/einvoice': 'EU Factur-X & Peppol EN 16931 XML validator',
  '/datev': 'ZUGFeRD & XRechnung to DATEV Buchungsstapel CSV converter',
  '/global-einvoice': 'Global 2026–2027 E-Invoice & Tax Checksum Validator (KSeF, ZATCA QR, Japan T-Number, Brazil NF-e)',
};

export function renderGuidesIndex() {
  const path = '/guides';
  const title = 'Guides — US Tariffs, EU E-Invoicing, OpenAPI Contracts, PostgreSQL & Supabase Security';
  const description = 'Practical engineering and compliance guides on US import duty stacking, EU EN 16931 Factur-X/Peppol XML validation, OpenAPI breaking diff CI gates, zero-downtime PostgreSQL migrations, and Supabase RLS security.';
  const body = `<h1>Guides</h1><p class="lead">${esc(description)}</p>${GUIDES.map(
    (g) => `<div class="card" style="margin-bottom:14px"><h2 style="margin:0 0 6px;font-size:1.15rem"><a href="/guides/${g.slug}">${esc(g.title)}</a></h2><p style="margin:0;color:#93a4bd">${esc(g.description)}</p></div>`
  ).join('')}`;
  return guideLayout({ path, title, description, body, jsonLd: [breadcrumbJsonLd([['Home', '/'], ['Guides', path]])] });
}

export function renderGuide(slug) {
  const g = GUIDES.find((x) => x.slug === slug);
  if (!g) return null;
  const path = `/guides/${g.slug}`;
  const lang = g.lang || 'en';
  const dir = g.dir || (lang === 'ar' ? 'rtl' : 'ltr');
  const article = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: g.title,
    description: g.description,
    inLanguage: lang,
    url: SITE.origin + path,
    dateModified: SITE.lastmod,
    author: { '@type': 'Organization', name: SITE.name },
    publisher: { '@type': 'Organization', name: SITE.name },
  };
  const isEinvGuide = g.tool === '/datev' || g.tool === '/global-einvoice' || g.tool === '/einvoice';
  const batchCompareHtml = isEinvGuide
    ? `<div class="card" style="margin:18px 0;border-color:#fbbf24"><strong>Free Single-File Preview vs. $9 Offline GDPR Batch CLI:</strong> Validate individual XML files free in the browser above, or batch-convert <strong>50&ndash;5,000 XML invoices &rarr; 1 DATEV Buchungsstapel CSV &amp; 12-Country Audit Report 100% locally offline</strong> (zero GDPR cloud upload, Node.js 18+ zero-dependency CLI + optional n8n ERP/Gmail workflows): <a href="https://leijiexura.gumroad.com/l/global-einvoice-datev-ksef-zatca-pack?utm_source=workers_web&amp;utm_medium=tool_cta&amp;utm_campaign=v140_tier9" target="_blank" rel="noopener"><strong>Download Offline Batch CLI ($9 Starter / $29 Pro + n8n) &rarr;</strong></a></div>`
    : '';
  const body = `<p><a href="/guides">&larr; All guides</a></p><h1>${esc(g.title)}</h1><p class="lead">${esc(g.description)}</p>${g.sections
    .map(([h, html]) => `<h2>${esc(h)}</h2>${html}`)
    .join('')}<div class="cta"><strong>Try it free:</strong> <a href="${g.tool}">${TOOL_LABEL[g.tool]}</a> &mdash; no signup, nothing stored.</div>${batchCompareHtml}`;
  return guideLayout({
    path,
    title: g.title,
    description: g.description,
    body,
    ogType: 'article',
    lang,
    dir,
    jsonLd: [article, breadcrumbJsonLd([['Home', '/'], ['Guides', '/guides'], [g.title, path]])],
  });
}

// ---------------------------------------------------------------------------
// robots.txt, sitemap.xml, IndexNow key
// ---------------------------------------------------------------------------
export function allUrls() {
  return ['/', '/hts', '/sql', '/vibe', '/openapi', '/einvoice', '/datev', '/global-einvoice', '/guides', ...GUIDES.map((g) => `/guides/${g.slug}`)].map((p) => SITE.origin + p);
}

export function renderSitemap() {
  const urls = allUrls()
    .map((u) => `<url><loc>${u}</loc><lastmod>${SITE.lastmod}</lastmod></url>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
}

export function renderRobots() {
  return `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE.origin}/sitemap.xml\n`;
}

const text = (body, type, extra = {}) =>
  new Response(body, { status: 200, headers: { 'content-type': type, 'cache-control': 'public, max-age=3600', ...extra } });

export function handleSeoRoute(url) {
  const p = url.pathname;
  if (p.length > 1 && p.endsWith('/')) {
    return new Response(null, { status: 301, headers: { location: SITE.origin + p.replace(/\/+$/, '') + url.search } });
  }
  if (p === '/robots.txt') return text(renderRobots(), 'text/plain; charset=utf-8');
  if (p === '/sitemap.xml') return text(renderSitemap(), 'application/xml; charset=utf-8');
  if (p === `/${INDEXNOW_KEY}.txt`) return text(INDEXNOW_KEY, 'text/plain; charset=utf-8');
  if (p === '/googlea2f8dfc458610f87.html') return text('google-site-verification: googlea2f8dfc458610f87.html', 'text/html; charset=utf-8');
  if (p === '/guides') return text(renderGuidesIndex(), 'text/html; charset=utf-8');
  if (p.startsWith('/guides/')) {
    const html = renderGuide(p.slice('/guides/'.length));
    if (html) return text(html, 'text/html; charset=utf-8');
  }
  return null;
}
