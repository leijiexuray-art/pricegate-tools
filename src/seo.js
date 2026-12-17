// SEO layer for PriceGate Edge Tools: robots, sitemap, IndexNow key, guides, meta + JSON-LD injection.

export const SITE = {
  origin: 'https://pricegate-tools.leijiexuray.workers.dev',
  name: 'PriceGate Edge Tools',
  lastmod: '2026-12-18',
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
    title: 'PriceGate Edge Tools — Free US HTS Tariff, EU E-Invoice, OpenAPI Diff, PG Lock & Supabase Scanners',
    description: 'Free online tools and JSON APIs: US HTS duty stack calculator, EU EN 16931 Factur-X/Peppol XML validator, OpenAPI breaking diff checker, PostgreSQL migration lock auditor, and Supabase RLS scanner.',
    appName: null,
    faqs: [
      ['Are these tools free?', 'Yes. All 5 web tools and their JSON API endpoints are free to use on Cloudflare Workers with no signup required.'],
      ['Do you store the data I paste?', 'No. Inputs (SQL, code, OpenAPI specs, e-invoice XML) are processed in memory for the single request and are never stored or logged.'],
      ['Can I call the tools from code or CI?', 'Yes. Every tool exposes a CORS-enabled POST endpoint (/api/hts, /api/sql, /api/vibe, /api/openapi, /api/einvoice) documented in the OpenAPI 3.1 spec at /openapi.json.'],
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
const GUIDE_CSS = `:root{--bg:#0b0f17;--card:#131a26;--border:#243045;--text:#e6edf7;--muted:#93a4bd;--accent:#38bdf8}*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--text);line-height:1.65}a{color:var(--accent)}.wrap{max-width:820px;margin:0 auto;padding:24px 16px 64px}header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--border);margin-bottom:24px}header a{text-decoration:none}nav{display:flex;flex-wrap:wrap;gap:14px;font-size:.92rem}h1{font-size:1.8rem;line-height:1.25}p.lead{color:var(--muted)}pre{background:#070b12;border:1px solid var(--border);border-radius:8px;padding:14px;overflow-x:auto;white-space:pre-wrap;font-size:.85rem}code{font-family:ui-monospace,Menlo,monospace;font-size:.9em}.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:18px}.cta{margin:28px 0;padding:16px;border:1px solid var(--accent);border-radius:12px}footer{margin-top:40px;padding-top:16px;border-top:1px solid var(--border);color:var(--muted);font-size:.85rem}`;

function guideLayout({ path, title, description, jsonLd, body, ogType }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}">${headTags({ path, title, description, jsonLd, ogType })}<style>${GUIDE_CSS}</style></head><body><div class="wrap"><header><a href="/"><strong>${esc(SITE.name)}</strong></a><nav><a href="/hts">US HTS Duty</a><a href="/sql">PG Lock Audit</a><a href="/vibe">Vibe Security</a><a href="/openapi">OpenAPI Diff</a><a href="/einvoice">EU E-Invoice</a><a href="/guides">Guides</a></nav></header>${body}<footer>Free, zero-retention tools on Cloudflare Workers · <a href="/openapi.json">OpenAPI spec</a> · <a href="https://apify.com/pricegate" rel="noopener">Apify Actors</a></footer></div></body></html>`;
}

const TOOL_LABEL = {
  '/hts': 'US HTS duty stack calculator',
  '/sql': 'PostgreSQL migration lock checker',
  '/vibe': 'Supabase RLS & Next.js security scanner',
  '/openapi': 'OpenAPI 3.x breaking diff & security auditor',
  '/einvoice': 'EU Factur-X & Peppol EN 16931 XML validator',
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
  const article = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: g.title,
    description: g.description,
    url: SITE.origin + path,
    dateModified: SITE.lastmod,
    author: { '@type': 'Organization', name: SITE.name },
    publisher: { '@type': 'Organization', name: SITE.name },
  };
  const body = `<p><a href="/guides">&larr; All guides</a></p><h1>${esc(g.title)}</h1><p class="lead">${esc(g.description)}</p>${g.sections
    .map(([h, html]) => `<h2>${esc(h)}</h2>${html}`)
    .join('')}<div class="cta"><strong>Try it free:</strong> <a href="${g.tool}">${TOOL_LABEL[g.tool]}</a> &mdash; no signup, nothing stored.</div>`;
  return guideLayout({
    path,
    title: g.title,
    description: g.description,
    body,
    ogType: 'article',
    jsonLd: [article, breadcrumbJsonLd([['Home', '/'], ['Guides', '/guides'], [g.title, path]])],
  });
}

// ---------------------------------------------------------------------------
// robots.txt, sitemap.xml, IndexNow key
// ---------------------------------------------------------------------------
export function allUrls() {
  return ['/', '/hts', '/sql', '/vibe', '/openapi', '/einvoice', '/guides', ...GUIDES.map((g) => `/guides/${g.slug}`)].map((p) => SITE.origin + p);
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