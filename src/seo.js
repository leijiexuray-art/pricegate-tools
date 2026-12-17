// SEO layer for PriceGate Edge Tools: robots, sitemap, IndexNow key, guides, meta + JSON-LD injection.

export const SITE = {
  origin: 'https://pricegate-tools.leijiexuray.workers.dev',
  name: 'PriceGate Edge Tools',
  lastmod: '2026-12-17',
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
    title: 'PriceGate Edge Tools — Free US HTS Tariff, PostgreSQL Lock & Supabase Security Scanners',
    description: 'Free online tools and JSON APIs: US HTS duty stack calculator (MFN, Section 301/232, MPF, HMF), PostgreSQL migration lock checker, and Supabase RLS security scanner.',
    appName: null,
    faqs: [
      ['Are these tools free?', 'Yes. The web tools and the JSON API endpoints are free to use and run on Cloudflare Workers. No signup is required.'],
      ['Do you store the data I paste?', 'No. Inputs are processed in memory for the single request and are not stored or logged by the tools.'],
      ['Can I call the tools from code?', 'Yes. Each tool has a CORS-enabled POST endpoint (/api/hts, /api/sql, /api/vibe) documented in the OpenAPI 3.1 spec at /openapi.json.'],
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
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}">${headTags({ path, title, description, jsonLd, ogType })}<style>${GUIDE_CSS}</style></head><body><div class="wrap"><header><a href="/"><strong>${esc(SITE.name)}</strong></a><nav><a href="/hts">US HTS Duty</a><a href="/sql">PG Lock Audit</a><a href="/vibe">Vibe Security</a><a href="/guides">Guides</a></nav></header>${body}<footer>Free, zero-retention tools on Cloudflare Workers · <a href="/openapi.json">OpenAPI spec</a> · <a href="https://apify.com/pricegate" rel="noopener">Apify Actors</a></footer></div></body></html>`;
}

const TOOL_LABEL = { '/hts': 'US HTS duty stack calculator', '/sql': 'PostgreSQL migration lock checker', '/vibe': 'Supabase RLS & Next.js security scanner' };

export function renderGuidesIndex() {
  const path = '/guides';
  const title = 'Guides — US Tariffs, PostgreSQL Migrations & Supabase Security';
  const description = 'Practical guides on US import duty stacking, zero-downtime PostgreSQL migrations, Supabase Row Level Security and webhook verification.';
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
  return ['/', '/hts', '/sql', '/vibe', '/guides', ...GUIDES.map((g) => `/guides/${g.slug}`)].map((p) => SITE.origin + p);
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
