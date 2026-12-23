import { calcUsHtsDuty, auditSqlMigration, auditVibeCode, auditOpenApiDiff, validateEuEInvoice, convertEInvoiceToDatevCsv, validateGlobalEInvoice } from './engines.js';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization, x-rapidapi-key, x-rapidapi-host',
};

const BATCH_RATE_LIMIT = 15;
const BATCH_WINDOW_MS = 60_000;
const batchIpBuckets = new Map();

export function resetBatchRateLimiter() {
  batchIpBuckets.clear();
}

function checkBatchRateLimit(request) {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'local-anon';
  const now = Date.now();
  const cutoff = now - BATCH_WINDOW_MS;
  if (batchIpBuckets.size > 4000) {
    for (const [k, ts] of batchIpBuckets) {
      if (!ts.length || ts[ts.length - 1] <= cutoff) batchIpBuckets.delete(k);
    }
  }
  const recent = (batchIpBuckets.get(ip) || []).filter((t) => t > cutoff);
  if (recent.length >= BATCH_RATE_LIMIT) {
    batchIpBuckets.set(ip, recent);
    return new Response(
      JSON.stringify(
        {
          error:
            'Free online API batch limit reached (max 15 requests/minute per IP). Single-file browser checks stay free — wait 60 seconds, or download the zero-dependency 100% local Offline GDPR Batch CLI ($9 Starter / $29 Pro + n8n Workflows) to process 50–5,000 XMLs offline.',
          code: 'BATCH_RATE_LIMIT_EXCEEDED',
          limitPerMinute: BATCH_RATE_LIMIT,
          retryAfterSeconds: 60,
          offlineBatchCliUrl:
            'https://leijiexura.gumroad.com/l/global-einvoice-datev-ksef-zatca-pack?utm_source=api_ratelimit',
        },
        null,
        2
      ),
      {
        status: 429,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'retry-after': '60',
          ...CORS_HEADERS,
        },
      }
    );
  }
  recent.push(now);
  batchIpBuckets.set(ip, recent);
  return null;
}

const TIER9_EINVOICE_URL = 'https://leijiexura.gumroad.com/l/global-einvoice-datev-ksef-zatca-pack?utm_source=workers_web&utm_medium=tool_cta&utm_campaign=v140_tier9';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS_HEADERS } });
}

function htmlResponse(html, status = 200) {
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

function buildOpenApiSpec(origin) {
  return {
    openapi: '3.1.0',
    info: { title: 'PriceGate Edge Tools API', version: '1.4.0', description: 'Deterministic <2ms edge APIs for US HTS Tariff Stacking (MFN + Sec 301 + Sec 232 + MPF/HMF + IEEPA), PostgreSQL Migration Lock Auditing, Vibe-Coded App Supabase RLS Security Scanning, OpenAPI 3.x Breaking Diff & Security Auditing, German DATEV EXTF 700 CSV Conversion, Global 2026-2027 E-Invoices (UAE PINT-AE, KSeF, ZATCA, Factur-X FR, Israel, Singapore PINT-SG, Korea NTS e-Tax, Japan PINT-JP, Brazil NF-e), and EU EN 16931 Validation.' },
    servers: [{ url: origin || 'https://pricegate-tools.leijiexuray.workers.dev' }],
    paths: {
      '/api/health': { get: { operationId: 'getHealth', summary: 'Health check', responses: { '200': { description: 'OK' } } } },
      '/api/hts': { post: { operationId: 'calcUsHtsDuty', summary: 'Calculate US HTS Duty Stack & IEEPA Refund Eligibility', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['htsCode', 'customsValue'], properties: { htsCode: { type: 'string', example: '8507.60.0020' }, originCountry: { type: 'string', example: 'CN' }, customsValue: { type: 'number', example: 25000 }, transportMode: { type: 'string', enum: ['ocean', 'air', 'truck', 'rail'] }, entryDate: { type: 'string', example: '2026-01-15' } } } } } }, responses: { '200': { description: 'Duty stack breakdown' }, '400': { description: 'Validation error' } } } },
      '/api/sql': { post: { operationId: 'auditSqlMigration', summary: 'Audit PostgreSQL Migration for Lock Risks & Generate Safe Rewrite', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['sql'], properties: { sql: { type: 'string', example: 'CREATE INDEX idx_users_email ON users(email);' } } } } } }, responses: { '200': { description: 'Lock-risk findings and safeMigrationSql' }, '400': { description: 'Validation error' } } } },
      '/api/vibe': { post: { operationId: 'auditVibeCode', summary: 'Scan Vibe-Coded App for Supabase RLS, Webhook, Secret & AI Route Flaws', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['code'], properties: { code: { type: 'string', example: 'ALTER TABLE orders DISABLE ROW LEVEL SECURITY;' }, filename: { type: 'string', example: 'app/api/webhook/route.ts' } } } } } }, responses: { '200': { description: 'Security findings and Cursor Fix Prompt' }, '400': { description: 'Validation error' } } } },
      '/api/openapi': { post: { operationId: 'auditOpenApiDiff', summary: 'Audit Old vs New OpenAPI 3.x Specs for Breaking Contract Changes & API Security Flaws', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['oldSpec', 'newSpec'], properties: { oldSpec: { type: ['object', 'string'], description: 'Baseline OpenAPI 3.x object or JSON string' }, newSpec: { type: ['object', 'string'], description: 'Candidate OpenAPI 3.x object or JSON string' } } } } } }, responses: { '200': { description: 'Breaking diff and API security findings' }, '400': { description: 'Validation error' } } } },
      '/api/einvoice': { post: { operationId: 'validateEuEInvoice', summary: 'Validate EU EN 16931 E-Invoice XML (Peppol BIS 3.0 UBL 2.1 & Factur-X / ZUGFeRD CII)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['xml'], properties: { xml: { type: 'string', description: 'UBL 2.1 Invoice or UN/CEFACT CII CrossIndustryInvoice XML' } } } } } }, responses: { '200': { description: 'EN 16931 validation report and monetary totals' }, '400': { description: 'Validation error' } } } },
      '/api/datev': { post: { operationId: 'convertEInvoiceToDatevCsv', summary: 'Convert German ZUGFeRD (CII) & XRechnung (UBL 2.1) XML to DATEV EXTF 700 Buchungsstapel CSV', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['xml'], properties: { xml: { type: 'string', description: 'XRechnung UBL 2.1 or ZUGFeRD UN/CEFACT CII XML' }, konto: { type: 'string', example: '8400' }, gegenkonto: { type: 'string', example: '70000' }, beraterNr: { type: 'string', example: '1001' }, mandantenNr: { type: 'string', example: '10001' } } } } } }, responses: { '200': { description: 'DATEV EXTF 700 CSV and extracted bookingRow' }, '400': { description: 'Validation error' } } } },
      '/api/global-einvoice': { post: { operationId: 'validateGlobalEInvoice', summary: 'Validate Global 2026-2027 E-Invoices & Tax Checksums (Poland KSeF FA(3) + NIP, Saudi ZATCA Phase 2 + TLV QR, France Factur-X 2026 + SIREN/SIRET/TVA, Korea NTS e-Tax + BRN, Japan T-Number, Brazil NF-e IBS/CBS + Alphanumeric CNPJ)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { xml: { type: 'string', description: 'KSeF FA(3), ZATCA UBL, France Factur-X 2026, Korea NTS <TaxInvoice>, Japan PINT-JP, Brazil NF-e 4.00, or EU EN 16931 XML' }, country: { type: 'string', enum: ['AUTO', 'PL', 'SA', 'JP', 'BR', 'FR', 'KR', 'DE', 'EU'] }, qrBase64: { type: 'string', description: 'Optional standalone Saudi ZATCA Base64 TLV QR string' }, taxId: { type: 'string', description: 'Optional standalone Tax ID (Polish NIP, French SIREN/SIRET/TVA, Korean BRN, Japan T-Number, Brazil numeric/alphanumeric CNPJ, Saudi VAT TRN)' } } } } } }, responses: { '200': { description: 'Global e-invoice & tax checksum report' }, '400': { description: 'Validation error' } } } },
    },
  };
}

const BASE_CSS = `:root{--bg:#0b0f17;--card:#131a26;--border:#243045;--text:#e6edf7;--muted:#93a4bd;--accent:#38bdf8;--green:#34d399;--amber:#fbbf24;--red:#f87171;--mono:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace}*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--text);line-height:1.55}a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}.wrap{max-width:960px;margin:0 auto;padding:24px 16px 64px}header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding-bottom:18px;border-bottom:1px solid var(--border);margin-bottom:28px}.brand{font-weight:700;font-size:1.05rem;color:var(--text)}nav{display:flex;flex-wrap:wrap;gap:14px;font-size:.92rem}h1{font-size:1.85rem;margin:0 0 8px}h2{font-size:1.2rem;margin:24px 0 10px}p.lead{color:var(--muted);margin:0 0 22px;max-width:720px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:18px}.card h3{margin:0 0 6px;font-size:1.08rem}.card p{margin:0 0 14px;color:var(--muted);font-size:.92rem}.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.75rem;font-weight:600;background:#1e293b;color:var(--accent);margin-bottom:8px}.badge.crit{background:rgba(248,113,113,.15);color:var(--red)}.badge.high{background:rgba(251,191,36,.15);color:var(--amber)}.badge.safe{background:rgba(52,211,153,.15);color:var(--green)}label{display:block;font-size:.85rem;color:var(--muted);margin:12px 0 4px}input,select,textarea{width:100%;background:#0b111c;color:var(--text);border:1px solid var(--border);border-radius:8px;padding:10px 12px;font-size:.95rem;font-family:inherit}textarea{font-family:var(--mono);font-size:.86rem;min-height:170px;resize:vertical}.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}button{background:var(--accent);color:#06121f;border:none;border-radius:8px;padding:10px 16px;font-weight:600;font-size:.92rem;cursor:pointer}button.secondary{background:#1e293b;color:var(--text);border:1px solid var(--border)}pre{background:#070b12;border:1px solid var(--border);border-radius:8px;padding:14px;overflow-x:auto;font-family:var(--mono);font-size:.84rem;white-space:pre-wrap;word-break:break-word}table{width:100%;border-collapse:collapse;margin-top:10px;font-size:.92rem}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--border)}th{color:var(--muted);font-weight:600}.cta-bar{margin-top:28px;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}footer{margin-top:42px;padding-top:16px;border-top:1px solid var(--border);color:var(--muted);font-size:.85rem;display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px}`;

function layout({ title, description, path, body }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="description" content="${description}"><style>${BASE_CSS}</style></head><body><div class="wrap"><header><a class="brand" href="/">PriceGate Edge Tools</a><nav><a href="/hts"${path === '/hts' ? ' style="font-weight:700;color:#fff"' : ''}>US HTS Duty</a><a href="/sql"${path === '/sql' ? ' style="font-weight:700;color:#fff"' : ''}>PG Lock Audit</a><a href="/vibe"${path === '/vibe' ? ' style="font-weight:700;color:#fff"' : ''}>Vibe Security</a><a href="/openapi"${path === '/openapi' ? ' style="font-weight:700;color:#fff"' : ''}>OpenAPI Diff</a><a href="/einvoice"${path === '/einvoice' ? ' style="font-weight:700;color:#fff"' : ''}>EU E-Invoice</a><a href="/datev"${path === '/datev' ? ' style="font-weight:700;color:#fff"' : ''}>DATEV CSV</a><a href="/global-einvoice"${path === '/global-einvoice' ? ' style="font-weight:700;color:#fff"' : ''}>Global E-Invoice</a><a href="/openapi.json">OpenAPI 3.1</a></nav></header>${body}<footer><span>Zero-dependency Cloudflare Worker Edge API (&lt;2ms deterministic execution · Zero data retention)</span><span><a href="/api/health">Status</a> · <a href="/mcp">Remote MCP</a> · <a href="/llms.txt">llms.txt</a> · <a href="/openapi.json">OpenAPI Spec</a> · <a href="https://apify.com/pricegate" target="_blank" rel="noopener">Apify Actors</a> · <a href="https://glama.ai/mcp/connectors/io.github.leijiexuray-art/pricegate-tools" target="_blank" rel="noopener">Glama MCP</a> · <a href="https://mcptry.com/servers/io.github.leijiexuray-art/pricegate-tools" target="_blank" rel="noopener">mcptry</a></span></footer></div></body></html>`;
}

function renderHomePage() {
  return layout({
    title: 'PriceGate Edge Tools — Free US HTS Tariff, DATEV CSV, Global E-Invoice, OpenAPI Diff, PG Lock & Vibe Security Scanners',
    description: 'Free instant web tools and edge REST APIs: US HTS 301/232/IEEPA duty calculator, ZUGFeRD/XRechnung to DATEV CSV converter, Global KSeF/ZATCA/Japan/Brazil e-invoice validator, OpenAPI breaking diff auditor, PostgreSQL lock checker, and Supabase RLS scanner.',
    path: '/',
    body: `<h1>Free Global Compliance, Accounting &amp; DevSecOps Edge Tools</h1><p class="lead">Deterministic, sub-2ms calculators, tax validators, DATEV converters, and security scanners running on Cloudflare Workers. Use the free zero-storage web UI below or call the CORS-enabled JSON API &amp; Remote MCP server.</p><div class="grid"><div class="card"><span class="badge">POST /api/hts</span><h3>US HTS Tariff &amp; IEEPA Calculator</h3><p>Stack Base MFN, Section 301 (China), Section 232 (Steel/Aluminum), MPF, HMF, and 2025–2026 IEEPA refund eligibility.</p><a href="/hts">Open HTS Calculator →</a></div><div class="card"><span class="badge">POST /api/datev</span><h3>ZUGFeRD &amp; XRechnung → DATEV CSV</h3><p>Convert German UBL 2.1 &amp; CII e-invoices into authentic DATEV EXTF 700 Buchungsstapel CSV (BU-Schlüssel 8/9, SKR03/SKR04).</p><a href="/datev">Open DATEV Converter →</a></div><div class="card"><span class="badge">POST /api/global-einvoice</span><h3>Global 2026–2027 E-Invoice &amp; QR Validator</h3><p>Validate Poland KSeF FA(3) + NIP, Saudi ZATCA Phase 2 + TLV QR Decoder, Japan T-Number Modulo-9, and Brazil NF-e IBS/CBS.</p><a href="/global-einvoice">Open Global Validator →</a></div><div class="card"><span class="badge">POST /api/einvoice</span><h3>EU Factur-X &amp; Peppol EN 16931 Validator</h3><p>Validate UBL 2.1 (Peppol BIS 3.0 / XRechnung) and UN/CEFACT CII (Factur-X / ZUGFeRD) XML invoices for BT &amp; BR-CO-15 compliance.</p><a href="/einvoice">Open E-Invoice Validator →</a></div><div class="card"><span class="badge">POST /api/sql</span><h3>PostgreSQL Migration Lock Checker</h3><p>Catch table-locking CREATE/DROP INDEX, ALTER COLUMN TYPE, NOT NULL scans, DROP/TRUNCATE, and unbounded writes.</p><a href="/sql">Open SQL Auditor →</a></div><div class="card"><span class="badge">POST /api/openapi</span><h3>OpenAPI Breaking Diff &amp; Security Gate</h3><p>Compare Old vs New OpenAPI 3.x JSON contracts to block removed endpoints, new required params, narrowed 2xx schemas, and missing auth.</p><a href="/openapi">Open OpenAPI Auditor →</a></div><div class="card"><span class="badge">POST /api/vibe</span><h3>Vibe-Coded App Security Scanner</h3><p>Detect missing Supabase RLS, exposed service_role keys, unverified Stripe/Creem webhooks, leaked secrets, and unauth AI routes.</p><a href="/vibe">Open Vibe Scanner →</a></div></div><div class="card" style="margin-top:18px"><span class="badge safe">Zero-Auth Remote MCP Server (Claude Code · Cursor · VS Code)</span><h3>Connect All 7 Tools to Your AI Coding Agent in 10 Seconds</h3><p>Streamable HTTP Model Context Protocol endpoint — no API key, no install, sub-2ms edge execution.</p><pre style="margin:8px 0">claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp</pre></div><div class="card" style="margin-top:18px" lang="ja"><span class="badge safe">🇯🇵 日本語ガイド・技術記事</span><h3>Claude Code・Supabase・インボイス制度（T番号）実践ガイド</h3><p><a href="/guides/claude-code-mcp-free-remote-server-setup-ja">無料リモートMCP接続</a> · <a href="/guides/supabase-rls-using-true-security-audit-ja">Supabase RLS漏洩対策</a> · <a href="/guides/postgresql-alter-table-create-index-lock-zero-downtime-ja">PG本番ロック回避</a> · <a href="/guides/openapi-breaking-change-ci-github-actions-ja">OpenAPI破壊的変更CI</a> · <a href="/guides/stripe-webhook-hmac-signature-verification-bug-ja">Stripe Webhook署名検証</a> · <a href="/guides/qualified-invoice-t-number-check-digit-modulo-9-ja">インボイスT番号（Mod-9）</a> · <a href="https://zenn.dev/pricegate/articles/56d32f4f27aa03" target="_blank" rel="noopener">Zenn: MCP解説 →</a> · <a href="https://zenn.dev/pricegate/articles/19d5b860b78f68" target="_blank" rel="noopener">Zenn: T番号検証 →</a></p></div><div class="cta-bar"><div class="card"><span class="badge safe">Bulk &amp; CI Automation</span><h3>PriceGate Apify Actors</h3><p>Run batch HTS auditing, repo-wide PR scanning, EU Factur-X E-Invoice validation, or scheduled pipelines via Apify &amp; MCP.</p><a href="https://apify.com/pricegate" target="_blank" rel="noopener">Explore PriceGate Actors →</a></div><div class="card"><span class="badge high">Instant Download Kits ($0+–$59)</span><h3>Free Starter, $9 Offline Batch CLI &amp; Pro Kits</h3><p>Start free with the AI Token-Diet Kit ($0+), batch-convert 50–5,000 e-invoices offline ($9 Starter / $29 Pro + n8n), or unlock all 5 kits ($59).</p><a href="https://leijiexura.gumroad.com/l/tlqym" target="_blank" rel="noopener">Free Kit ($0+)</a> · <a href="${TIER9_EINVOICE_URL}" target="_blank" rel="noopener">Offline E-Invoice &amp; DATEV CLI ($9)</a> · <a href="https://leijiexura.gumroad.com/l/fmvdpx" target="_blank" rel="noopener">VibeGate ($19)</a> · <a href="https://leijiexura.gumroad.com/l/czrwen" target="_blank" rel="noopener">PG/OpenAPI ($29)</a> · <a href="https://leijiexura.gumroad.com/l/pricegate-all-access-bundle" target="_blank" rel="noopener">All-Access ($59) →</a></div></div>`,
  });
}

function renderHtsPage() {
  return layout({
    title: 'Free US HTS Tariff & 301/232/IEEPA Duty Stack Calculator',
    description: 'Instant US customs duty stack calculator: Base MFN, Section 301 China, Section 232 Steel/Aluminum, MPF, HMF, and 2025-2026 IEEPA refund eligibility.',
    path: '/hts',
    body: `<h1>US HTS Tariff &amp; IEEPA Duty Stack Calculator</h1><p class="lead">Calculate stacked US import duties (MFN + Section 301 + Section 232 + MPF + HMF) and check 2025–2026 IEEPA refund eligibility instantly.</p><div class="card"><div class="row"><div><label for="htsCode">HTS Code</label><input id="htsCode" value="8507.60.0020"></div><div><label for="originCountry">Origin Country</label><input id="originCountry" value="CN"></div><div><label for="customsValue">Customs Value (USD)</label><input id="customsValue" type="number" min="0" step="0.01" value="25000"></div></div><div class="row"><div><label for="transportMode">Transport Mode</label><select id="transportMode"><option value="ocean">Ocean (HMF 0.125%)</option><option value="air">Air</option><option value="truck">Truck</option><option value="rail">Rail</option></select></div><div><label for="entryDate">Entry Date</label><input id="entryDate" type="date" value="2026-01-15"></div><div><label for="baseMfnRate">Base MFN % (optional)</label><input id="baseMfnRate" type="number" min="0" step="0.1" placeholder="Auto by chapter"></div></div><div class="actions"><button id="runBtn">Calculate Duty Stack</button><button class="secondary" id="steelPreset">Preset: CN Steel (7308.90)</button><button class="secondary" id="evPreset">Preset: CN EV (8703.80)</button><button class="secondary" id="shareBtn">Copy Shareable Link</button><button class="secondary" id="mdBtn">Copy Markdown Table</button></div></div><div id="out" style="margin-top:18px"></div><div class="cta-bar"><div class="card"><span class="badge high">Automate Across 1,000+ SKUs</span><h3>Tariff, EU E-Invoice &amp; Pricing n8n Pack ($29)</h3><p>3 import-ready n8n workflows + 10-SKU test CSV + Apify MCP config for automated landed-cost alerts and invoice compliance.</p><a href="https://leijiexura.gumroad.com/l/ptrflj" target="_blank" rel="noopener">Get the n8n Automation Pack ($29) →</a></div></div><script>let lastHts=null;function flash(btn,txt){if(!txt||!navigator.clipboard)return;const orig=btn.textContent;navigator.clipboard.writeText(txt).then(()=>{btn.textContent='Copied!';setTimeout(()=>{btn.textContent=orig;},1400);});}function buildShareUrl(){const sp=new URLSearchParams();sp.set('hts',document.getElementById('htsCode').value.trim());sp.set('origin',document.getElementById('originCountry').value.trim());sp.set('val',document.getElementById('customsValue').value.trim());sp.set('mode',document.getElementById('transportMode').value);sp.set('date',document.getElementById('entryDate').value);const mfn=document.getElementById('baseMfnRate').value.trim();if(mfn!=='')sp.set('mfn',mfn);return location.origin+'/hts?'+sp.toString();}async function run(){const payload={htsCode:document.getElementById('htsCode').value,originCountry:document.getElementById('originCountry').value,customsValue:Number(document.getElementById('customsValue').value),transportMode:document.getElementById('transportMode').value,entryDate:document.getElementById('entryDate').value};const mfn=document.getElementById('baseMfnRate').value;if(mfn!=='')payload.baseMfnRate=Number(mfn);const res=await fetch('/api/hts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});const data=await res.json();if(!res.ok){lastHts=null;document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">Error</span><p>'+data.error+'</p></div>';return;}lastHts=data;const c=data.components;document.getElementById('out').innerHTML='<div class="card"><span class="badge '+(data.ieepaRefundEligible?'high':'safe')+'">'+(data.ieepaRefundEligible?'IEEPA Refund Eligible':'No IEEPA Flag')+'</span><h3>Total Duty &amp; Fees: $'+data.totalDutyAndFees.toLocaleString()+' ('+data.effectiveDutyRatePct+'%) · Landed: $'+data.totalLandedCost.toLocaleString()+'</h3><table><tr><th>Component</th><th>Rate</th><th>Amount (USD)</th></tr><tr><td>Base MFN (Ch. '+data.htsChapter+')</td><td>'+c.baseMfn.ratePct+'%</td><td>$'+c.baseMfn.amount.toFixed(2)+'</td></tr><tr><td>Section 301 (China)</td><td>'+c.section301.ratePct+'%</td><td>$'+c.section301.amount.toFixed(2)+'</td></tr><tr><td>Section 232 (Steel/Aluminum)</td><td>'+c.section232.ratePct+'%</td><td>$'+c.section232.amount.toFixed(2)+'</td></tr><tr><td>MPF</td><td>'+c.mpf.ratePct+'%</td><td>$'+c.mpf.amount.toFixed(2)+'</td></tr><tr><td>HMF (Ocean)</td><td>'+c.hmf.ratePct+'%</td><td>$'+c.hmf.amount.toFixed(2)+'</td></tr></table><p style="margin-top:12px"><strong>IEEPA:</strong> '+data.ieepaRefundProgram+' — '+data.ieepaNote+'</p></div>';}document.getElementById('runBtn').onclick=run;document.getElementById('steelPreset').onclick=()=>{document.getElementById('htsCode').value='7308.90.9590';document.getElementById('originCountry').value='CN';document.getElementById('customsValue').value='50000';run();};document.getElementById('evPreset').onclick=()=>{document.getElementById('htsCode').value='8703.80.0000';document.getElementById('originCountry').value='CN';document.getElementById('customsValue').value='32000';run();};document.getElementById('shareBtn').onclick=function(){flash(this,buildShareUrl());};document.getElementById('mdBtn').onclick=async function(){if(!lastHts)await run();if(!lastHts)return;const d=lastHts,c=d.components,bt=String.fromCharCode(96);const md=['### US HTS Duty Stack: '+bt+d.htsCode+bt+' (Origin: '+bt+d.originCountry+bt+', Value: '+bt+'$'+d.customsValue.toFixed(2)+bt+', Mode: '+bt+d.transportMode+bt+')','','| Component | Rate | Amount (USD) |','| :--- | ---: | ---: |','| Base MFN (Ch. '+d.htsChapter+') | '+c.baseMfn.ratePct+'% | $'+c.baseMfn.amount.toFixed(2)+' |','| Section 301 (China) | '+c.section301.ratePct+'% | $'+c.section301.amount.toFixed(2)+' |','| Section 232 (Steel/Aluminum) | '+c.section232.ratePct+'% | $'+c.section232.amount.toFixed(2)+' |','| MPF | '+c.mpf.ratePct+'% | $'+c.mpf.amount.toFixed(2)+' |','| HMF (Ocean) | '+c.hmf.ratePct+'% | $'+c.hmf.amount.toFixed(2)+' |','| **Total Duty & Fees** | **'+d.effectiveDutyRatePct+'%** | **$'+d.totalDutyAndFees.toFixed(2)+'** |','| **Total Landed Cost** | — | **$'+d.totalLandedCost.toFixed(2)+'** |','','- **IEEPA Review**: '+d.ieepaRefundProgram,'','*Estimated via [PriceGate US HTS Calculator](https://pricegate-tools.leijiexuray.workers.dev/hts)*'].join('\\n');flash(this,md);};(function(){const qp=new URLSearchParams(location.search);if(qp.get('hts'))document.getElementById('htsCode').value=qp.get('hts');if(qp.get('origin'))document.getElementById('originCountry').value=qp.get('origin');if(qp.get('val'))document.getElementById('customsValue').value=qp.get('val');if(qp.get('mode'))document.getElementById('transportMode').value=qp.get('mode');if(qp.get('date'))document.getElementById('entryDate').value=qp.get('date');if(qp.get('mfn'))document.getElementById('baseMfnRate').value=qp.get('mfn');if(qp.has('hts')||qp.has('val'))run();})();</script>`,
  });
}

function renderSqlPage() {
  return layout({
    title: 'Free PostgreSQL Migration Lock-Risk Checker & Safe Rewrite Tool',
    description: 'Audit PostgreSQL migrations for ACCESS EXCLUSIVE locks, non-concurrent indexes, column type rewrites, NOT NULL scans, and unbounded writes.',
    path: '/sql',
    body: `<h1>PostgreSQL Migration Lock-Risk Checker</h1><p class="lead">Paste your SQL migration to detect production-blocking locks and generate zero-downtime safe rewrite SQL.</p><div class="card"><label for="sqlInput">PostgreSQL Migration SQL</label><textarea id="sqlInput">CREATE INDEX idx_orders_user ON orders(user_id);\nALTER TABLE users ALTER COLUMN phone TYPE varchar(32);\nALTER TABLE invoices ADD COLUMN tax_id text NOT NULL;\nUPDATE orders SET status = 'archived';</textarea><div class="actions"><button id="runBtn">Audit Migration</button><button class="secondary" id="copyBtn">Copy Safe Rewrite SQL</button><button class="secondary" id="prMdBtn">Copy PR Markdown Badge &amp; Report</button></div></div><div id="out" style="margin-top:18px"></div><div class="cta-bar"><div class="card"><span class="badge high">Automate on Every PR</span><h3>PostgreSQL Lock-Gate &amp; OpenAPI CI Pro Kit ($29)</h3><p>Drop-in GitHub Actions, pre-commit hooks, and 12 zero-downtime Postgres rewrite patterns for production teams.</p><a href="https://leijiexura.gumroad.com/l/czrwen" target="_blank" rel="noopener">Get the CI Pro Kit ($29) →</a> · <a href="https://apify.com/pricegate/pricegate-8" target="_blank" rel="noopener">Apify Actor</a></div></div><script>let lastSafeSql='',lastSqlData=null;function flash(btn,txt){if(!txt||!navigator.clipboard)return;const orig=btn.textContent;navigator.clipboard.writeText(txt).then(()=>{btn.textContent='Copied!';setTimeout(()=>{btn.textContent=orig;},1400);});}async function run(){const sql=document.getElementById('sqlInput').value;const res=await fetch('/api/sql',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sql})});const data=await res.json();if(!res.ok){lastSqlData=null;document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">Error</span><p>'+data.error+'</p></div>';return;}lastSqlData=data;lastSafeSql=data.safeMigrationSql;const cls=data.riskLevel==='SAFE'?'safe':(data.riskLevel==='CRITICAL'?'crit':'high');const items=data.findings.map(f=>'<tr><td>'+f.line+'</td><td>'+f.severity+'</td><td>'+f.lockType+'</td><td>'+f.reason+'</td></tr>').join('');document.getElementById('out').innerHTML='<div class="card"><span class="badge '+cls+'">'+data.riskLevel+' (Risk Score: '+data.riskScore+'/100)</span><p>'+data.summary+'</p>'+(items?'<table><tr><th>Line</th><th>Severity</th><th>Lock</th><th>Issue</th></tr>'+items+'</table>':'')+'<h2>Safe Rewrite SQL</h2><pre id="safeSql"></pre></div>';document.getElementById('safeSql').textContent=data.safeMigrationSql;}document.getElementById('runBtn').onclick=run;document.getElementById('copyBtn').onclick=function(){flash(this,lastSafeSql);};document.getElementById('prMdBtn').onclick=async function(){if(!lastSqlData)await run();if(!lastSqlData)return;const d=lastSqlData,bt=String.fromCharCode(96),col=d.riskLevel==='SAFE'?'10b981':(d.riskLevel==='CRITICAL'?'ef4444':'f59e0b');const bullets=d.findings.length?d.findings.map(f=>'- **['+f.severity+']** Line '+f.line+' ('+bt+f.lockType+bt+'): '+f.reason):['- **SAFE**: No blocking PostgreSQL locks or destructive DDL detected.'];const md=['![PG Lock Audit](https://img.shields.io/badge/PG_Lock_Audit-'+d.riskLevel+'-'+col+') **PostgreSQL Migration Audit: '+d.riskLevel+' (Risk Score: '+d.riskScore+'/100)**','', ...bullets,'','*Scanned with [PriceGate Edge Tools](https://pricegate-tools.leijiexuray.workers.dev/sql)*'].join('\\n');flash(this,md);};</script>`,
  });
}

function renderVibePage() {
  return layout({
    title: 'Free Vibe-Coded App Security & Supabase RLS Scanner',
    description: 'Scan Next.js, Supabase, Stripe, Creem, and AI app code for missing RLS, exposed service_role keys, unverified webhooks, hardcoded secrets, and unauth AI routes.',
    path: '/vibe',
    body: `<h1>Vibe-Coded App Security &amp; Supabase RLS Scanner</h1><p class="lead">Paste SQL migrations or Next.js/API route code to catch Supabase RLS gaps, unverified webhooks, leaked secrets, and unauth AI routes—plus a Cursor Fix Prompt.</p><div class="card"><label for="filename">Filename</label><input id="filename" value="app/api/webhook/route.ts"><label for="codeInput">Source Code or SQL Migration</label><textarea id="codeInput">CREATE TABLE user_credits (id uuid primary key, user_id uuid, balance int);\nexport async function POST(req: Request) {\n  const event = await req.json();\n  if (event.type === 'checkout.session.completed') {\n    await openai.chat.completions.create({ model: 'gpt-4o', messages: [] });\n  }\n  return Response.json({ ok: true });\n}</textarea><div class="actions"><button id="runBtn">Scan Code</button><button class="secondary" id="copyBtn">Copy Cursor Fix Prompt</button><button class="secondary" id="prMdBtn">Copy PR Markdown Badge &amp; Report</button></div></div><div id="out" style="margin-top:18px"></div><div class="cta-bar"><div class="card"><span class="badge high">Ship Safely in 15 Minutes</span><h3>VibeGate Launch Security Kit ($19)</h3><p>Includes local 1-second repo scanner CLI, production .cursorrules, multi-tenant Supabase RLS templates, raw-body Stripe/Creem webhook handlers, and a 25-point checklist.</p><a href="https://leijiexura.gumroad.com/l/fmvdpx" target="_blank" rel="noopener">Get the Launch Security Kit ($19) →</a> · <a href="https://apify.com/pricegate/pricegate-7" target="_blank" rel="noopener">Apify Actor</a></div></div><script>let lastPrompt='',lastVibeData=null;function flash(btn,txt){if(!txt||!navigator.clipboard)return;const orig=btn.textContent;navigator.clipboard.writeText(txt).then(()=>{btn.textContent='Copied!';setTimeout(()=>{btn.textContent=orig;},1400);});}async function run(){const code=document.getElementById('codeInput').value;const filename=document.getElementById('filename').value;const res=await fetch('/api/vibe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code,filename})});const data=await res.json();if(!res.ok){lastVibeData=null;document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">Error</span><p>'+data.error+'</p></div>';return;}lastVibeData=data;lastPrompt=data.cursorFixPrompt;const cls=data.riskLevel==='SAFE'?'safe':(data.riskLevel==='CRITICAL'?'crit':'high');const items=data.findings.map(f=>'<tr><td>'+f.line+'</td><td>'+f.severity+'</td><td>'+f.category+'</td><td>'+f.issue+'</td></tr>').join('');document.getElementById('out').innerHTML='<div class="card"><span class="badge '+cls+'">'+data.riskLevel+' (Security Score: '+data.score+'/100)</span>'+(items?'<table><tr><th>Line</th><th>Severity</th><th>Category</th><th>Issue</th></tr>'+items+'</table>':'<p>No vulnerabilities detected.</p>')+'<h2>Cursor Fix Prompt</h2><pre id="fixPrompt"></pre></div>';document.getElementById('fixPrompt').textContent=data.cursorFixPrompt;}document.getElementById('runBtn').onclick=run;document.getElementById('copyBtn').onclick=function(){flash(this,lastPrompt);};document.getElementById('prMdBtn').onclick=async function(){if(!lastVibeData)await run();if(!lastVibeData)return;const d=lastVibeData,bt=String.fromCharCode(96),col=d.riskLevel==='SAFE'?'10b981':(d.riskLevel==='CRITICAL'?'ef4444':'f59e0b');const bullets=d.findings.length?d.findings.map(f=>'- **['+f.severity+' · '+f.category+']** '+bt+d.filename+':'+f.line+bt+' — '+f.issue):['- **SAFE**: 0 Supabase RLS, webhook, secret, or AI route vulnerabilities found in '+bt+d.filename+bt+'.'];const md=['![Vibe Security](https://img.shields.io/badge/Vibe_Security-'+d.riskLevel+'-'+col+') **App Security Scan: '+d.riskLevel+' (Score: '+d.score+'/100)**','', ...bullets,'','*Scanned with [PriceGate Edge Tools](https://pricegate-tools.leijiexuray.workers.dev/vibe)*'].join('\\n');flash(this,md);};</script>`,
  });
}

async function parseJsonBody(request) { try { return await request.json(); } catch { return null; } }

function renderOpenApiPage() {
  const defaultOld = JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Orders API', version: '1.0.0' },
    servers: [{ url: 'https://api.example.com' }],
    security: [{ bearerAuth: [] }],
    paths: {
      '/v1/orders': {
        get: {
          parameters: [{ name: 'limit', in: 'query', required: false }],
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { type: 'object', required: ['id', 'total'], properties: { id: { type: 'string' }, total: { type: 'number' } } },
                },
              },
            },
          },
        },
        post: {
          requestBody: {
            content: { 'application/json': { schema: { type: 'object', required: ['sku'], properties: { sku: { type: 'string' } } } } },
          },
          responses: { '201': { description: 'Created' } },
        },
      },
      '/v1/orders/{id}': { delete: { responses: { '204': { description: 'Deleted' } } } },
    },
  }, null, 2);

  const defaultNew = JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Orders API', version: '1.1.0' },
    servers: [{ url: 'http://api.example.com' }],
    security: [{ bearerAuth: [] }],
    paths: {
      '/v1/orders': {
        get: {
          parameters: [
            { name: 'limit', in: 'query', required: false },
            { name: 'tenantId', in: 'query', required: true },
          ],
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { type: 'object', required: ['id', 'total'], properties: { id: { type: 'string' }, total: { type: 'string' } } },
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
                schema: { type: 'object', required: ['sku', 'warehouseId'], properties: { sku: { type: 'string' }, warehouseId: { type: 'string' } } },
              },
            },
          },
          responses: { '201': { description: 'Created' } },
        },
      },
    },
  }, null, 2);

  const safeNew = JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Orders API', version: '1.1.0' },
    servers: [{ url: 'https://api.example.com' }],
    security: [{ bearerAuth: [] }],
    paths: {
      '/v1/orders': {
        get: {
          parameters: [
            { name: 'limit', in: 'query', required: false },
            { name: 'cursor', in: 'query', required: false },
          ],
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['id', 'total'],
                    properties: { id: { type: 'string' }, total: { type: 'number' }, currency: { type: 'string' } },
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
                schema: { type: 'object', required: ['sku'], properties: { sku: { type: 'string' }, notes: { type: 'string' } } },
              },
            },
          },
          responses: { '201': { description: 'Created' } },
        },
      },
      '/v1/orders/{id}': { delete: { responses: { '204': { description: 'Deleted' } } } },
    },
  });

  return layout({
    title: 'Free OpenAPI 3.x Breaking Change Diff & API Security Auditor',
    description: 'Compare Old vs New OpenAPI 3.x JSON contracts in <2ms to catch removed endpoints, new required parameters, narrowed 2xx responses, missing auth schemes, and insecure HTTP servers.',
    path: '/openapi',
    body: `<h1>OpenAPI 3.x Breaking Diff &amp; Security Auditor</h1><p class="lead">Compare baseline vs candidate OpenAPI 3.x JSON specs to block breaking contract regressions and missing authentication schemes before merging.</p><div class="card"><div class="row"><div><label for="oldSpec">Baseline OpenAPI 3.x JSON (oldSpec)</label><textarea id="oldSpec" style="min-height:240px">${defaultOld}</textarea></div><div><label for="newSpec">Candidate OpenAPI 3.x JSON (newSpec)</label><textarea id="newSpec" style="min-height:240px">${defaultNew}</textarea></div></div><div class="actions"><button id="runBtn">Audit OpenAPI Diff</button><button class="secondary" id="safePreset">Clean Safe Spec Preset</button><button class="secondary" id="copyBtn">Copy CI Gate Snippet</button><button class="secondary" id="prMdBtn">Copy PR Markdown Badge &amp; Report</button></div></div><div id="out" style="margin-top:18px"></div><div class="cta-bar"><div class="card"><span class="badge high">Gate Every Pull Request</span><h3>PostgreSQL &amp; OpenAPI CI Pro Kit ($29)</h3><p>Production GitHub Actions workflows, strict breaking-contract CI templates, and zero-downtime Postgres migration gates.</p><a href="https://leijiexura.gumroad.com/l/czrwen" target="_blank" rel="noopener">Get the CI Pro Kit ($29) →</a> · <a href="https://github.com/leijiexuray-art/openapi-breaking-diff-gate-action" target="_blank" rel="noopener">Open-Source GitHub Action →</a></div></div><script>const SAFE_SPEC=${JSON.stringify(safeNew)};let lastGate='',lastOasData=null;const esc=(s)=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');function flash(btn,txt){if(!txt||!navigator.clipboard)return;const orig=btn.textContent;navigator.clipboard.writeText(txt).then(()=>{btn.textContent='Copied!';setTimeout(()=>{btn.textContent=orig;},1400);});}async function run(){const oldSpec=document.getElementById('oldSpec').value;const newSpec=document.getElementById('newSpec').value;const res=await fetch('/api/openapi',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({oldSpec,newSpec})});const data=await res.json();if(!res.ok){lastOasData=null;document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">Error</span><p>'+esc(data.error)+'</p></div>';return;}lastOasData=data;lastGate=data.ciGateCommand;const cls=data.riskLevel==='SAFE'?'safe':(data.riskLevel==='CRITICAL'?'crit':'high');const rows=data.findings.map(f=>'<tr><td>'+esc(f.severity)+'</td><td>'+esc(f.category)+'</td><td><code>'+esc(f.method+' '+f.path)+'</code></td><td>'+esc(f.message)+'<br><small style="color:#93a4bd">Fix: '+esc(f.remediation)+'</small></td></tr>').join('');document.getElementById('out').innerHTML='<div class="card"><span class="badge '+cls+'">'+esc(data.riskLevel)+' (Breaking: '+data.breakingCount+' · Security: '+data.securityCount+')</span><p>'+esc(data.summary)+'</p>'+(rows?'<table><tr><th>Severity</th><th>Category</th><th>Target</th><th>Issue &amp; Remediation</th></tr>'+rows+'</table>':'')+'<h2>GitHub Actions CI Gate</h2><pre id="ciCmd"></pre></div>';document.getElementById('ciCmd').textContent=data.ciGateCommand;}document.getElementById('runBtn').onclick=run;document.getElementById('safePreset').onclick=()=>{document.getElementById('newSpec').value=JSON.stringify(JSON.parse(SAFE_SPEC),null,2);run();};document.getElementById('copyBtn').onclick=function(){flash(this,lastGate);};document.getElementById('prMdBtn').onclick=async function(){if(!lastOasData)await run();if(!lastOasData)return;const d=lastOasData,bt=String.fromCharCode(96),col=d.riskLevel==='SAFE'?'10b981':(d.riskLevel==='CRITICAL'?'ef4444':'f59e0b');const bullets=d.findings.length?d.findings.map(f=>'- **['+f.severity+' · '+f.category+']** '+bt+f.method+' '+f.path+bt+' — '+f.message):['- **SAFE**: No breaking OpenAPI 3.x contract changes or API security regressions detected.'];const md=['![OpenAPI Diff Gate](https://img.shields.io/badge/OpenAPI_Gate-'+d.riskLevel+'-'+col+') **OpenAPI Contract Audit: '+d.riskLevel+' (Breaking: '+d.breakingCount+' · Security: '+d.securityCount+')**','', ...bullets,'','*Scanned with [PriceGate Edge Tools](https://pricegate-tools.leijiexuray.workers.dev/openapi)*'].join('\\n');flash(this,md);};</script>`,
  });
}

function renderEInvoicePage() {
  const brokenUbl = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ID>INV-2026-BROKEN</cbc:ID>
  <cbc:IssueDate>18/12/2026</cbc:IssueDate>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>12345</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>Demo Seller GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyLegalEntity><cbc:RegistrationName>Buyer AG</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal><cbc:TaxAmount currencyID="EUR">19.00</cbc:TaxAmount></cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">100.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">125.00</cbc:TaxInclusiveAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
</Invoice>`;

  const validUbl = `<?xml version="1.0" encoding="UTF-8"?>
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
      <cac:PartyLegalEntity><cbc:RegistrationName>Nordic Industrial Buyer AB</cbc:RegistrationName></cac:PartyLegalEntity>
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

  const validCii = `<?xml version="1.0" encoding="UTF-8"?>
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

  const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return layout({
    title: 'Free EU Factur-X, ZUGFeRD & Peppol BIS 3.0 EN 16931 XML Validator',
    description: 'Validate EU EN 16931 e-invoice XML (UBL 2.1 Peppol BIS Billing 3.0 / XRechnung and UN/CEFACT CII Factur-X 1.0 / ZUGFeRD 2.x) in <2ms with zero data retention.',
    path: '/einvoice',
    body: `<h1>EU Factur-X &amp; Peppol EN 16931 XML Validator</h1><p class="lead">Validate UBL 2.1 (Peppol BIS Billing 3.0 / XRechnung) and UN/CEFACT CII (Factur-X 1.0 / ZUGFeRD 2.x) XML invoices against mandatory EN 16931 business terms and BR-CO-15 monetary math.</p><div class="card"><label for="xmlInput">EN 16931 E-Invoice XML (UBL 2.1 or UN/CEFACT CII)</label><textarea id="xmlInput" style="min-height:240px">${escHtml(brokenUbl)}</textarea><div class="actions"><button id="runBtn">Validate E-Invoice XML</button><button class="secondary" id="ublPreset">Valid Peppol UBL Preset</button><button class="secondary" id="ciiPreset">Valid Factur-X CII Preset</button><button class="secondary" id="prMdBtn">Copy PR Markdown Badge &amp; Report</button></div></div><div id="out" style="margin-top:18px"></div><div class="cta-bar"><div class="card"><span class="badge high">Free Single-File Preview vs. $9 Offline GDPR Batch CLI</span><h3>Need 50–5,000 XMLs &rarr; 1 DATEV CSV or 100% Local GDPR Batch Audits?</h3><table><tr><th>Capability</th><th>Browser Preview ($0)</th><th>Offline Batch CLI ($9 / $29 Pro)</th></tr><tr><td>XML Volume</td><td>1 file at a time (15/min API cap)</td><td><strong>50–5,000+ XML folder &rarr; 1 CSV in &lt;1s</strong></td></tr><tr><td>Data Privacy</td><td>Stateless Cloudflare Edge</td><td><strong>100% Local Air-Gapped (0 bytes uploaded)</strong></td></tr><tr><td>Automation</td><td>Manual copy/paste</td><td><strong>Node 18+ CLI + 3 n8n ERP/Gmail Workflows ($29)</strong></td></tr></table><p style="margin-top:12px"><a href="${TIER9_EINVOICE_URL}" target="_blank" rel="noopener"><strong>Download Offline GDPR Batch CLI ($9 Starter / $29 Pro + n8n) &rarr;</strong></a> · <a href="https://leijiexura.gumroad.com/l/ptrflj" target="_blank" rel="noopener">Tariff &amp; EU n8n Pack ($29)</a> · <a href="https://apify.com/pricegate/pricegate-6" target="_blank" rel="noopener">Apify E-Invoice Actor</a></p></div></div><script>const VALID_UBL=${JSON.stringify(validUbl)};const VALID_CII=${JSON.stringify(validCii)};let lastEinvData=null;const esc=(s)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');function flash(btn,txt){if(!txt||!navigator.clipboard)return;const orig=btn.textContent;navigator.clipboard.writeText(txt).then(()=>{btn.textContent='Copied!';setTimeout(()=>{btn.textContent=orig;},1400);});}async function run(){const xml=document.getElementById('xmlInput').value;const res=await fetch('/api/einvoice',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({xml})});const data=await res.json();if(!res.ok){lastEinvData=null;document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">Error</span><p>'+esc(data.error)+'</p></div>';return;}lastEinvData=data;const cls=data.riskLevel==='SAFE'?'safe':(data.riskLevel==='CRITICAL'?'crit':'high');const t=data.totals||{};const rows=data.findings.map(f=>'<tr><td>'+esc(f.severity)+'</td><td><code>'+esc(f.rule)+'</code></td><td>'+esc(f.message)+'<br><small style="color:#93a4bd">Fix: '+esc(f.fix)+'</small></td></tr>').join('');document.getElementById('out').innerHTML='<div class="card"><span class="badge '+cls+'">'+(data.valid?'VALID':'INVALID')+' · '+esc(data.syntax)+' ('+esc(data.riskLevel)+')</span><h3>Invoice: '+esc(data.invoiceId||'—')+' · Currency: '+esc(data.currency||'—')+' · Tax Exclusive: '+(t.taxExclusive??'—')+' · Tax: '+(t.taxAmount??'—')+' · Total: '+(t.taxInclusive??'—')+'</h3><p>'+esc(data.summary)+'</p>'+(rows?'<table><tr><th>Severity</th><th>Rule</th><th>Issue &amp; Fix</th></tr>'+rows+'</table>':'')+'</div>';}document.getElementById('runBtn').onclick=run;document.getElementById('ublPreset').onclick=()=>{document.getElementById('xmlInput').value=VALID_UBL;run();};document.getElementById('ciiPreset').onclick=()=>{document.getElementById('xmlInput').value=VALID_CII;run();};document.getElementById('prMdBtn').onclick=async function(){if(!lastEinvData)await run();if(!lastEinvData)return;const d=lastEinvData,bt=String.fromCharCode(96),t=d.totals||{},col=d.valid?'10b981':'ef4444',lbl=d.valid?'VALID':'INVALID';const bullets=d.findings.length?d.findings.map(f=>'- **['+f.severity+' · '+f.rule+']** '+f.message):['- **VALID**: Passed EN 16931 mandatory BT & BR-CO-15 validation ('+bt+(t.taxInclusive??'—')+' '+(d.currency||'')+bt+').'];const md=['![EN 16931 E-Invoice](https://img.shields.io/badge/EN_16931-'+lbl+'-'+col+') **EU E-Invoice Audit: '+lbl+' ('+d.syntax+' · Invoice: '+(d.invoiceId||'—')+')**','', ...bullets,'','*Scanned with [PriceGate Edge Tools](https://pricegate-tools.leijiexuray.workers.dev/einvoice)*'].join('\\n');flash(this,md);};</script>`,
  });
}

function renderDatevPage() {
  const xrechnungUbl19 = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>XR-2026-4410</cbc:ID>
  <cbc:IssueDate>2026-12-18</cbc:IssueDate>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>991-88412-44</cbc:BuyerReference>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>DE123456789</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>Mittelstand Cloud Systems GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyLegalEntity><cbc:RegistrationName>Rhein-Ruhr Maschinenbau AG</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">190.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">1000.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">190.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>19.00</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">1000.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">1190.00</cbc:TaxInclusiveAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">1</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
</Invoice>`;

  const zugferdCii7 = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
                          xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
                          xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017#conformant#urn:factur-x.eu:1p0:extended</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>ZF-2026-0915</ram:ID>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261215</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty>
        <ram:Name>Fachverlag Berlin GmbH</ram:Name>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE987654321</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty><ram:Name>Kanzlei Nordlicht PartG</ram:Name></ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>14.00</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>200.00</ram:BasisAmount>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>7.00</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>200.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>200.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">14.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>214.00</ram:GrandTotalAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

  const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return layout({
    title: 'ZUGFeRD & XRechnung to DATEV Buchungsstapel CSV Converter — Free DSGVO Zero-Storage Tool',
    description: 'Convert German XRechnung (UBL 2.1) and ZUGFeRD 2.x / Factur-X (UN/CEFACT CII) XML e-invoices into authentic DATEV EXTF 700 Buchungsstapel CSV with BU-Schlüssel 8/9 and SKR03/SKR04 accounts.',
    path: '/datev',
    body: `<h1>ZUGFeRD &amp; XRechnung to DATEV Buchungsstapel CSV Converter</h1><p class="lead">Free DSGVO zero-storage tool: convert German XRechnung (UBL 2.1) &amp; ZUGFeRD 2.x (CII) XML e-invoices into import-ready DATEV <code>EXTF;700;21;"Buchungsstapel"</code> CSV with automatic <code>BU-Schlüssel</code> (19% &rarr; 9, 7% &rarr; 8).</p><div class="card"><div class="row"><div><label for="konto">Konto (SKR03: 8400 / 3400 · SKR04: 4400)</label><input id="konto" value="8400"></div><div><label for="gegenkonto">Gegenkonto (Kreditor 70000 / Debitor 10000)</label><input id="gegenkonto" value="70000"></div><div><label for="beraterNr">Berater-Nr.</label><input id="beraterNr" value="1001"></div><div><label for="mandantenNr">Mandanten-Nr.</label><input id="mandantenNr" value="10001"></div></div><label for="xmlInput">XRechnung (UBL 2.1) or ZUGFeRD / Factur-X (UN/CEFACT CII) XML</label><textarea id="xmlInput" style="min-height:220px">${escHtml(xrechnungUbl19)}</textarea><div class="actions"><button id="runBtn">Convert to DATEV EXTF CSV</button><button class="secondary" id="xrPreset">Sample: German XRechnung 19%</button><button class="secondary" id="zfPreset">Sample: ZUGFeRD CII 7%</button><button class="secondary" id="dlBtn">Download DATEV EXTF .csv</button><button class="secondary" id="copyBtn">Copy CSV</button></div></div><div id="out" style="margin-top:18px"></div><div class="cta-bar"><div class="card"><span class="badge high">Free Single-File Preview vs. $9 Offline GDPR Batch CLI</span><h3>Convert 50–5,000 ZUGFeRD &amp; XRechnung XMLs &rarr; 1 DATEV Buchungsstapel CSV Offline</h3><table><tr><th>Mode</th><th>Free Browser Preview ($0)</th><th>Offline GDPR Batch CLI ($9 Starter / $29 Pro)</th></tr><tr><td>Batch Input</td><td>1 pasted XML at a time (15 req/min API limit)</td><td><strong>Entire XML folder (50–5,000 files) &rarr; 1 DATEV EXTF v700 CSV</strong></td></tr><tr><td>DSGVO / GDPR</td><td>Stateless Edge RAM</td><td><strong>100% Local Offline Machine (0 invoice bytes leave disk)</strong></td></tr><tr><td>ERP &amp; n8n</td><td>Manual download</td><td><strong>SKR03/SKR04 auto-quarantine + 3 Gmail/ERP n8n Workflows ($29)</strong></td></tr></table><p style="margin-top:12px"><a href="${TIER9_EINVOICE_URL}" target="_blank" rel="noopener"><strong>Get Offline Batch Folder&rarr;DATEV CLI ($9 Starter / $29 Pro + n8n) &rarr;</strong></a> · <a href="https://leijiexura.gumroad.com/l/pricegate-all-access-bundle" target="_blank" rel="noopener">$59 All-Access Bundle</a> · <a href="https://apify.com/pricegate/pricegate-6" target="_blank" rel="noopener">Apify Actor</a></p></div></div><script>const SAMPLE_XR=${JSON.stringify(xrechnungUbl19)};const SAMPLE_ZF=${JSON.stringify(zugferdCii7)};const BATCH_CTA_URL=${JSON.stringify(TIER9_EINVOICE_URL)};let lastCsv='',lastBeleg='Buchungsstapel';const esc=(s)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');function flash(btn,txt){if(!txt||!navigator.clipboard)return;const orig=btn.textContent;navigator.clipboard.writeText(txt).then(()=>{btn.textContent='Copied!';setTimeout(()=>{btn.textContent=orig;},1400);});}async function run(){const payload={xml:document.getElementById('xmlInput').value,konto:document.getElementById('konto').value,gegenkonto:document.getElementById('gegenkonto').value,beraterNr:document.getElementById('beraterNr').value,mandantenNr:document.getElementById('mandantenNr').value};const res=await fetch('/api/datev',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});const data=await res.json();if(!res.ok||!data.valid){lastCsv='';const errMsg=data.error||(data.errors||[]).join(' ')||data.summary||'Conversion failed';const rlLink=data.offlineBatchCliUrl?'<p style="margin-top:8px"><a href="'+esc(data.offlineBatchCliUrl)+'" target="_blank" rel="noopener"><strong>Download Offline Batch CLI ($9 Starter) &rarr;</strong></a></p>':'';document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">'+(res.status===429?'Batch Limit Reached':'Invalid XML')+'</span><p>'+esc(errMsg)+'</p>'+rlLink+'</div>';return;}lastCsv=data.datevExtfCsv||'';const b=data.bookingRow||{};lastBeleg=(b.belegfeld1||'Buchungsstapel').replace(/[^A-Za-z0-9_-]/g,'_');const warns=(data.warnings||[]).map(w=>'<li>'+esc(w)+'</li>').join('');document.getElementById('out').innerHTML='<div class="card"><span class="badge safe">DATEV EXTF 700 READY · '+esc(data.format)+' (Single-File Preview)</span><h3>Umsatz: '+esc(b.umsatz)+' '+esc(b.wkz)+' ('+esc(b.sollHaben)+') · BU-Schlüssel: '+esc(b.buSchluessel||'—')+' ('+(b.vatRatePct??'—')+'% USt) · Belegdatum: '+esc(b.belegdatum)+'</h3><p>'+esc(data.summary)+'</p><table><tr><th>Umsatz</th><th>S/H</th><th>Konto</th><th>Gegenkonto</th><th>BU</th><th>Datum</th><th>Belegfeld 1</th><th>Buchungstext</th></tr><tr><td><code>'+esc(b.umsatz)+'</code></td><td>'+esc(b.sollHaben)+'</td><td><code>'+esc(b.konto)+'</code></td><td><code>'+esc(b.gegenkonto)+'</code></td><td><code>'+esc(b.buSchluessel||'—')+'</code></td><td><code>'+esc(b.belegdatum)+'</code></td><td>'+esc(b.belegfeld1)+'</td><td>'+esc(b.buchungstext)+'</td></tr></table>'+(warns?'<ul style="color:#fbbf24;margin-top:10px">'+warns+'</ul>':'')+'<h2>DATEV EXTF Buchungsstapel CSV (1 XML)</h2><pre id="csvOut"></pre><div style="margin-top:12px;padding:12px;border:1px solid #fbbf24;border-radius:8px;background:rgba(251,191,36,.08)"><strong>Batch Folder &rarr; 1 Consolidated DATEV CSV (100% Offline DSGVO):</strong> Have 50–5,000 vendor/client XMLs? Run <code>node einvoice_global_cli.mjs datev --in ./invoices --out Buchungsstapel.csv</code> locally with zero cloud uploads. <a href="'+esc(BATCH_CTA_URL)+'" target="_blank" rel="noopener"><strong>Get Offline Batch CLI ($9 Starter / $29 Pro + Gmail&rarr;DATEV n8n) &rarr;</strong></a></div></div>';document.getElementById('csvOut').textContent=lastCsv;}document.getElementById('runBtn').onclick=run;document.getElementById('xrPreset').onclick=()=>{document.getElementById('xmlInput').value=SAMPLE_XR;document.getElementById('konto').value='8400';run();};document.getElementById('zfPreset').onclick=()=>{document.getElementById('xmlInput').value=SAMPLE_ZF;document.getElementById('konto').value='3400';run();};document.getElementById('copyBtn').onclick=async function(){if(!lastCsv)await run();flash(this,lastCsv);};document.getElementById('dlBtn').onclick=async function(){if(!lastCsv)await run();if(!lastCsv)return;const blob=new Blob([lastCsv],{type:'text/csv;charset=utf-8;'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download='EXTF_Buchungsstapel_'+lastBeleg+'.csv';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(u);};</script>`,
  });
}

function renderGlobalEInvoicePage() {
  const zatcaQrB64 = 'AR9BbCBSaXlhZGggSW5kdXN0cmlhbCBUcmFkaW5nIENvAg8zMDAxMjM0NTY3MDAwMDMDFDIwMjYtMTItMThUMTQ6MzA6MDBaBAcxMTUwLjAwBQYxNTAuMDAGJ3NoYTI1Njo5Zjg2ZDA4MTg4NGM3ZDY1OWEyZmVhYTBjNTVhZDAxNQcpTUVVQ0lRRDdlY2RzYVNpZ25hdHVyZVBoYXNlMlN0YW1wU2FtcGxlPT0=';

  const plKsefXml = `<?xml version="1.0" encoding="UTF-8"?>
<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">
  <Naglowek>
    <KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E">FA</KodFormularza>
    <WariantFormularza>3</WariantFormularza>
    <DataWytworzeniaFa>2026-12-18T10:15:00Z</DataWytworzeniaFa>
  </Naglowek>
  <Podmiot1>
    <DaneIdentyfikacyjne>
      <NIP>5260250274</NIP>
      <Nazwa>Warszawa Cloud Software Sp. z o.o.</Nazwa>
    </DaneIdentyfikacyjne>
  </Podmiot1>
  <Podmiot2>
    <DaneIdentyfikacyjne>
      <NIP>5213017228</NIP>
      <Nazwa>Krakow Logistics S.A.</Nazwa>
    </DaneIdentyfikacyjne>
  </Podmiot2>
  <Fa>
    <KodWaluty>PLN</KodWaluty>
    <P_1>2026-12-18</P_1>
    <P_2>FV/2026/12/0108</P_2>
    <P_13_1>1000.00</P_13_1>
    <P_14_1>230.00</P_14_1>
    <P_15>1230.00</P_15>
  </Fa>
</Faktura>`;

  const saZatcaXml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ProfileID>reporting:1.0</cbc:ProfileID>
  <cbc:ID>SME-2026-0091</cbc:ID>
  <cbc:UUID>8e6000cf-1a98-4174-b3e7-b5d5954bc10d</cbc:UUID>
  <cbc:IssueDate>2026-12-18</cbc:IssueDate>
  <cbc:DocumentCurrencyCode>SAR</cbc:DocumentCurrencyCode>
  <cac:AdditionalDocumentReference>
    <cbc:ID>ICV</cbc:ID>
    <cbc:UUID>42</cbc:UUID>
  </cac:AdditionalDocumentReference>
  <cac:AdditionalDocumentReference>
    <cbc:ID>PIH</cbc:ID>
    <cac:Attachment>
      <cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==</cbc:EmbeddedDocumentBinaryObject>
    </cac:Attachment>
  </cac:AdditionalDocumentReference>
  <cac:AdditionalDocumentReference>
    <cbc:ID>QR</cbc:ID>
    <cac:Attachment>
      <cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">${zatcaQrB64}</cbc:EmbeddedDocumentBinaryObject>
    </cac:Attachment>
  </cac:AdditionalDocumentReference>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>300123456700003</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>Al Riyadh Industrial Trading Co</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyLegalEntity><cbc:RegistrationName>Jeddah Port Services LLC</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal><cbc:TaxAmount currencyID="SAR">150.00</cbc:TaxAmount></cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="SAR">1000.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="SAR">1000.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="SAR">1150.00</cbc:TaxInclusiveAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:LineExtensionAmount currencyID="SAR">1000.00</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
</Invoice>`;

  const jpPintXml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:peppol:pint:billing-1@jp-1</cbc:CustomizationID>
  <cbc:ProfileID>urn:peppol:bis:billing</cbc:ProfileID>
  <cbc:ID>JP-2026-8820</cbc:ID>
  <cbc:IssueDate>2026-12-18</cbc:IssueDate>
  <cbc:DocumentCurrencyCode>JPY</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>T7000012050002</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>東京デジタル精機株式会社</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyLegalEntity><cbc:RegistrationName>大阪クラウド商事株式会社</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="JPY">10800</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="JPY">100000</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="JPY">10000</cbc:TaxAmount>
      <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>10</cbc:Percent></cac:TaxCategory>
    </cac:TaxSubtotal>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="JPY">10000</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="JPY">800</cbc:TaxAmount>
      <cac:TaxCategory><cbc:ID>AA</cbc:ID><cbc:Percent>8</cbc:Percent></cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="JPY">110000</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="JPY">110000</cbc:LineExtensionAmount>
    <cbc:TaxInclusiveAmount currencyID="JPY">120800</cbc:TaxInclusiveAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:LineExtensionAmount currencyID="JPY">110000</cbc:LineExtensionAmount>
  </cac:InvoiceLine>
</Invoice>`;

  const brNfeXml = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
  <NFe>
    <infNFe Id="NFe35261211222333000181550010000010421000010429" versao="4.00">
      <ide>
        <cUF>35</cUF>
        <mod>55</mod>
        <nNF>1042</nNF>
        <dhEmi>2026-12-18T14:30:00-03:00</dhEmi>
      </ide>
      <emit>
        <CNPJ>11222333000181</CNPJ>
        <xNome>Paulista Automacao Industrial Ltda</xNome>
      </emit>
      <dest>
        <CNPJ>00000000000191</CNPJ>
        <xNome>Sul Brasil Comercio S.A.</xNome>
      </dest>
      <det nItem="1">
        <prod><cProd>SKU-01</cProd><vProd>1000.00</vProd></prod>
        <imposto>
          <IBSCBS>
            <CST>000</CST>
            <gIBSCBS><vBC>1000.00</vBC><vCBS>9.00</vCBS><vIBS>1.00</vIBS></gIBSCBS>
          </IBSCBS>
        </imposto>
      </det>
      <total>
        <ICMSTot><vProd>1000.00</vProd><vNF>1000.00</vNF></ICMSTot>
        <IBSCBSTot><vBCIBSCBS>1000.00</vBCIBSCBS><vCBS>9.00</vCBS><vIBS>1.00</vIBS></IBSCBSTot>
      </total>
    </infNFe>
  </NFe>
</nfeProc>`;

  const frFacturxXml = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
                          xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
                          xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:en16931</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>FX-FR-2026-0901</ram:ID>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261220</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty>
        <ram:Name>Paris Cloud Systèmes SAS</ram:Name>
        <ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">732829320</ram:ID></ram:SpecifiedLegalOrganization>
        <ram:PostalTradeAddress><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR44732829320</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Lyon Industrie Mobilité SA</ram:Name>
        <ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">552100554</ram:ID></ram:SpecifiedLegalOrganization>
        <ram:PostalTradeAddress><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR96552100554</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>2500.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>2500.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">500.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>3000.00</ram:GrandTotalAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

  const krEtaxXml = `<?xml version="1.0" encoding="UTF-8"?>
<TaxInvoice xmlns="urn:kr:or:kec:standard:Tax:ReusableAggregateBusinessInformationEntitySchemaModule:1:0">
  <ExchangedDocument>
    <IssueDateTime>20261220153000</IssueDateTime>
  </ExchangedDocument>
  <TaxInvoiceDocument>
    <IssueID>202612204100000100000842</IssueID>
    <TypeCode>0101</TypeCode>
    <IssueDateTime>20261220</IssueDateTime>
    <PurposeCode>02</PurposeCode>
  </TaxInvoiceDocument>
  <TaxInvoiceTradeSettlement>
    <InvoicerParty>
      <ID>1248100998</ID>
      <TypeCode>정보통신업</TypeCode>
      <Name>서울클라우드시스템즈 주식회사</Name>
      <ClassificationCode>소프트웨어 개발</ClassificationCode>
    </InvoicerParty>
    <InvoiceeParty>
      <ID>2208162517</ID>
      <TypeCode>01</TypeCode>
      <Name>판교모빌리티테크 주식회사</Name>
    </InvoiceeParty>
    <SpecifiedMonetarySummation>
      <ChargeTotalAmount>5000000</ChargeTotalAmount>
      <TaxTotalAmount>500000</TaxTotalAmount>
      <GrandTotalAmount>5500000</GrandTotalAmount>
    </SpecifiedMonetarySummation>
  </TaxInvoiceTradeSettlement>
</TaxInvoice>`;

  const aePintXml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:peppol:pint:billing-1@ae-1</cbc:CustomizationID>
  <cbc:ProfileID>urn:peppol:bis:billing</cbc:ProfileID>
  <cbc:ID>AE-2027-0001</cbc:ID>
  <cbc:IssueDate>2027-01-02</cbc:IssueDate>
  <cbc:DocumentCurrencyCode>AED</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyTaxScheme><cbc:CompanyID>100123456789012</cbc:CompanyID></cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>Dubai Gulf Cloud FZ-LLC</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:TaxTotal><cbc:TaxAmount currencyID="AED">500.00</cbc:TaxAmount></cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:TaxExclusiveAmount currencyID="AED">10000.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="AED">10500.00</cbc:TaxInclusiveAmount>
  </cac:LegalMonetaryTotal>
</Invoice>`;

  const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return layout({
    title: 'Global 2026–2027 E-Invoice & Tax Checksum Validator — UAE PINT-AE, KSeF FA(3), ZATCA QR, Factur-X, Israel, Singapore, Japan, Brazil',
    description: 'Validate UAE PINT-AE 2027 & TRN, Poland KSeF FA(3) & NIP, Saudi ZATCA Phase 2 & TLV QR, France Factur-X 2026 & SIREN/SIRET/TVA, Israel NIS 5,000 Allocation #, Singapore InvoiceNow UEN, Korea e-Tax, Japan T-Number, and Brazil NF-e IBS/CBS in <2ms.',
    path: '/global-einvoice',
    body: `<h1>Global 2026–2027 E-Invoice &amp; Tax Checksum Validator (12+ Countries)</h1><p class="lead">Pre-flight validator for mandatory global e-invoicing schemas &amp; national tax ID checksums: <strong>UAE PINT-AE (Jan 1, 2027) + 15-Digit TRN</strong>, <strong>Poland KSeF FA(3) + NIP</strong>, <strong>Saudi ZATCA Phase 2 + TLV QR</strong>, <strong>France Factur-X + BT-47 SIREN</strong>, <strong>Israel NIS 5,000 Allocation # + ח.פ.</strong>, <strong>Singapore InvoiceNow PINT-SG + UEN</strong>, <strong>Korea NTS e-Tax</strong>, <strong>Japan T-Number</strong>, and <strong>Brazil NF-e 4.00 IBS/CBS + Alphanumeric CNPJ</strong>.</p><div class="card"><div class="row"><div><label for="countrySelect">Jurisdiction / Auto-Detect</label><select id="countrySelect"><option value="AUTO">Auto-Detect Schema / Country</option><option value="AE">UAE — PINT-AE (Jan 1, 2027) &amp; 15-Digit TRN</option><option value="PL">Poland — KSeF FA(3) &amp; NIP Modulo-11</option><option value="FR">France — Factur-X 2026 &amp; SIREN/SIRET/TVA</option><option value="IL">Israel — NIS 5,000 Allocation # &amp; ח.פ. Luhn</option><option value="SG">Singapore — InvoiceNow PINT-SG &amp; ACRA UEN</option><option value="SA">Saudi Arabia — ZATCA Phase 2 &amp; TLV QR</option><option value="KR">South Korea — NTS 전자세금계산서 &amp; 사업자등록번호</option><option value="JP">Japan — Qualified Invoice PINT-JP &amp; T-Number</option><option value="BR">Brazil — NF-e 4.00 IBS/CBS &amp; Alphanumeric CNPJ</option><option value="IT">Italy — SDI FatturaPA v1.2.2 &amp; Partita IVA</option><option value="ES">Spain — AEAT VeriFactu &amp; NIF/NIE/CIF</option><option value="DE">Germany — XRechnung &amp; ZUGFeRD</option></select></div><div><label for="qrInput">Optional Standalone ZATCA QR (Base64) or Tax ID (TRN / NIP / SIREN / UEN / ח.פ. / BRN / T-Number / CNPJ)</label><input id="qrInput" placeholder="Leave blank when validating XML, or paste ZATCA Base64 QR / Tax ID"></div></div><label for="xmlInput">E-Invoice XML Payload (UAE PINT-AE, KSeF FA(3), ZATCA UBL, France Factur-X, Israel, Singapore PINT-SG, Korea TaxInvoice, Japan PINT-JP, Brazil NF-e 4.00)</label><textarea id="xmlInput" style="min-height:220px">${escHtml(plKsefXml)}</textarea><div class="actions"><button id="runBtn">Validate Global E-Invoice</button><button class="secondary" id="aePreset">UAE PINT-AE 2027</button><button class="secondary" id="plPreset">Poland KSeF FA(3)</button><button class="secondary" id="saPreset">Saudi ZATCA Phase 2 + TLV QR</button><button class="secondary" id="frPreset">France Factur-X 2026</button><button class="secondary" id="krPreset">Korea 전자세금계산서</button><button class="secondary" id="jpPreset">Japan PINT-JP T-Number</button><button class="secondary" id="brPreset">Brazil NF-e IBS/CBS</button><button class="secondary" id="qrOnlyPreset">Standalone ZATCA QR</button><button class="secondary" id="prMdBtn">Copy PR Markdown Badge &amp; Report</button></div></div><div id="out" style="margin-top:18px"></div><div class="cta-bar"><div class="card"><span class="badge high">Free Single-File Preview vs. $9 Offline GDPR Batch CLI</span><h3>Audit 50–5,000 E-Invoice XMLs Locally Offline Across 12+ Countries (Zero Cloud Upload)</h3><table><tr><th>Feature</th><th>Free Browser Preview ($0)</th><th>Offline GDPR Batch CLI ($9 Starter / $29 Pro)</th></tr><tr><td>Volume</td><td>1 XML at a time (15 req/min API limit)</td><td><strong>50–5,000+ XML folder &rarr; CSV audit &amp; DATEV Buchungsstapel</strong></td></tr><tr><td>Compliance</td><td>Stateless Cloudflare Edge</td><td><strong>100% Air-Gapped Local Node.js CLI (0 bytes uploaded)</strong></td></tr><tr><td>Workflows</td><td>Interactive UI</td><td><strong>12+ Countries (UAE, DE, PL, FR, IL, SG, SA, JP, BR) + 3 n8n Pipelines ($29)</strong></td></tr></table><p style="margin-top:12px"><a href="${TIER9_EINVOICE_URL}" target="_blank" rel="noopener"><strong>Download Offline 12-Country Batch CLI ($9 Starter / $29 Pro + n8n) &rarr;</strong></a> · <a href="https://leijiexura.gumroad.com/l/pricegate-all-access-bundle" target="_blank" rel="noopener">$59 All-Access Bundle</a> · <a href="https://apify.com/pricegate/pricegate-6" target="_blank" rel="noopener">Apify Batch Actor</a></p></div></div><script>const PRESETS={AE:${JSON.stringify(aePintXml)},PL:${JSON.stringify(plKsefXml)},SA:${JSON.stringify(saZatcaXml)},FR:${JSON.stringify(frFacturxXml)},KR:${JSON.stringify(krEtaxXml)},JP:${JSON.stringify(jpPintXml)},BR:${JSON.stringify(brNfeXml)},QR:${JSON.stringify(zatcaQrB64)}};const BATCH_CTA_URL=${JSON.stringify(TIER9_EINVOICE_URL)};let lastGlobal=null;const esc=(s)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');function flash(btn,txt){if(!txt||!navigator.clipboard)return;const orig=btn.textContent;navigator.clipboard.writeText(txt).then(()=>{btn.textContent='Copied!';setTimeout(()=>{btn.textContent=orig;},1400);});}async function run(){const country=document.getElementById('countrySelect').value;const xml=document.getElementById('xmlInput').value.trim();const extra=document.getElementById('qrInput').value.trim();const payload={country};if(xml)payload.xml=xml;if(extra){if(extra.length>24&&/^[A-Za-z0-9+/]+={0,2}$/.test(extra))payload.qrBase64=extra;else payload.taxId=extra;}const res=await fetch('/api/global-einvoice',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});const data=await res.json();if(!res.ok){lastGlobal=null;const rlLink=data.offlineBatchCliUrl?'<p style="margin-top:8px"><a href="'+esc(data.offlineBatchCliUrl)+'" target="_blank" rel="noopener"><strong>Download Offline Batch CLI ($9 Starter) &rarr;</strong></a></p>':'';document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">'+(res.status===429?'Batch Limit Reached':'Error')+'</span><p>'+esc(data.error)+'</p>'+rlLink+'</div>';return;}lastGlobal=data;const cls=data.riskLevel==='SAFE'?'safe':(data.riskLevel==='CRITICAL'?'crit':'high');const t=data.totals||{};const qr=data.qrDecoded;const qrHtml=qr?'<h2>Decoded Saudi ZATCA TLV QR Tags</h2><table><tr><th>TLV Tag</th><th>Field</th><th>Decoded Value</th></tr><tr><td>Tag 1</td><td>Seller Name</td><td>'+esc(qr.sellerName)+'</td></tr><tr><td>Tag 2</td><td>Saudi VAT TRN (15-digit)</td><td><code>'+esc(qr.vatNumber)+'</code> '+(qr.vatValid?'✅':'❌')+'</td></tr><tr><td>Tag 3</td><td>Invoice Timestamp</td><td><code>'+esc(qr.timestamp)+'</code></td></tr><tr><td>Tag 4</td><td>Invoice Total (with VAT)</td><td>'+esc(qr.invoiceTotal)+'</td></tr><tr><td>Tag 5</td><td>VAT Total</td><td>'+esc(qr.vatTotal)+'</td></tr><tr><td>Tags 6–9</td><td>Phase 2 Crypto Stamp</td><td>'+(qr.hasPhase2CryptoStamp?'Present (Tags '+esc((qr.tagsPresent||[]).join(', '))+')':'Not present')+'</td></tr></table>':'';const rows=(data.findings||[]).map(f=>'<tr><td>'+esc(f.severity)+'</td><td><code>'+esc(f.rule)+'</code></td><td>'+esc(f.message)+'<br><small style="color:#93a4bd">Fix: '+esc(f.fix)+'</small></td></tr>').join('');document.getElementById('out').innerHTML='<div class="card"><span class="badge '+cls+'">'+(data.valid?'VALID':'INVALID')+' · '+esc(data.country)+' '+esc(data.format)+' ('+esc(data.riskLevel)+')</span><h3>Invoice: '+esc(data.invoiceId||'—')+' · Tax ID: '+esc(data.taxId||'—')+' '+(data.taxIdValid===true?'(Checksum OK)':data.taxIdValid===false?'(Invalid Checksum)':'')+' · Total: '+(t.taxInclusive??'—')+' '+esc(data.currency||'')+'</h3><p>'+esc(data.summary)+'</p>'+qrHtml+(rows?'<table><tr><th>Severity</th><th>Rule</th><th>Issue &amp; Fix</th></tr>'+rows+'</table>':'')+'<div style="margin-top:12px;padding:12px;border:1px solid #fbbf24;border-radius:8px;background:rgba(251,191,36,.08)"><strong>Need Offline Batch Validation (50–5,000 XMLs) or ERP/n8n Pre-Clearance Gates?</strong> Run 100% locally with zero GDPR cloud uploads across all 12+ jurisdictions: <a href="'+esc(BATCH_CTA_URL)+'" target="_blank" rel="noopener"><strong>Get Offline Batch CLI ($9 Starter / $29 Pro + 3 n8n Workflows) &rarr;</strong></a></div></div>';}document.getElementById('runBtn').onclick=run;document.getElementById('aePreset').onclick=()=>{document.getElementById('countrySelect').value='AE';document.getElementById('qrInput').value='';document.getElementById('xmlInput').value=PRESETS.AE;run();};document.getElementById('plPreset').onclick=()=>{document.getElementById('countrySelect').value='PL';document.getElementById('qrInput').value='';document.getElementById('xmlInput').value=PRESETS.PL;run();};document.getElementById('saPreset').onclick=()=>{document.getElementById('countrySelect').value='SA';document.getElementById('qrInput').value='';document.getElementById('xmlInput').value=PRESETS.SA;run();};document.getElementById('frPreset').onclick=()=>{document.getElementById('countrySelect').value='FR';document.getElementById('qrInput').value='';document.getElementById('xmlInput').value=PRESETS.FR;run();};document.getElementById('krPreset').onclick=()=>{document.getElementById('countrySelect').value='KR';document.getElementById('qrInput').value='';document.getElementById('xmlInput').value=PRESETS.KR;run();};document.getElementById('jpPreset').onclick=()=>{document.getElementById('countrySelect').value='JP';document.getElementById('qrInput').value='';document.getElementById('xmlInput').value=PRESETS.JP;run();};document.getElementById('brPreset').onclick=()=>{document.getElementById('countrySelect').value='BR';document.getElementById('qrInput').value='';document.getElementById('xmlInput').value=PRESETS.BR;run();};document.getElementById('qrOnlyPreset').onclick=()=>{document.getElementById('countrySelect').value='SA';document.getElementById('xmlInput').value='';document.getElementById('qrInput').value=PRESETS.QR;run();};document.getElementById('prMdBtn').onclick=async function(){if(!lastGlobal)await run();if(!lastGlobal)return;const d=lastGlobal,bt=String.fromCharCode(96),col=d.valid?'10b981':'ef4444',lbl=d.valid?'VALID':'INVALID';const bullets=d.findings.length?d.findings.map(f=>'- **['+f.severity+' · '+f.rule+']** '+f.message):['- **VALID**: Passed '+d.country+' '+d.format+' schema & tax ID checksum ('+bt+(d.taxId||'—')+bt+').'];const md=['![Global E-Invoice](https://img.shields.io/badge/Global_EInvoice-'+lbl+'-'+col+') **Global E-Invoice Audit ('+d.country+' · '+d.format+'): '+lbl+'**','', ...bullets,'','*Scanned with [PriceGate Global E-Invoice Validator](https://pricegate-tools.leijiexuray.workers.dev/global-einvoice)*'].join('\\n');flash(this,md);};</script>`,
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
    if (method === 'GET') {
      if (pathname === '/' || pathname === '') return htmlResponse(renderHomePage());
      if (pathname === '/hts') return htmlResponse(renderHtsPage());
      if (pathname === '/sql') return htmlResponse(renderSqlPage());
      if (pathname === '/vibe') return htmlResponse(renderVibePage());
      if (pathname === '/openapi') return htmlResponse(renderOpenApiPage());
      if (pathname === '/einvoice') return htmlResponse(renderEInvoicePage());
      if (pathname === '/datev') return htmlResponse(renderDatevPage());
      if (pathname === '/global-einvoice') return htmlResponse(renderGlobalEInvoicePage());
      if (pathname === '/api/health') return jsonResponse({ status: 'ok', service: 'pricegate-tools', version: '1.4.0', timestamp: new Date().toISOString() });
      if (pathname === '/openapi.json') return jsonResponse(buildOpenApiSpec(url.origin));
    }
    if (pathname === '/api/hts') {
      if (method !== 'POST') return jsonResponse({ error: 'Method Not Allowed. Use POST.' }, 405);
      const body = await parseJsonBody(request);
      if (!body || typeof body !== 'object') return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
      try { return jsonResponse(calcUsHtsDuty(body)); } catch (err) { return jsonResponse({ error: err.message }, 400); }
    }
    if (pathname === '/api/sql') {
      if (method !== 'POST') return jsonResponse({ error: 'Method Not Allowed. Use POST.' }, 405);
      const body = await parseJsonBody(request);
      if (!body || typeof body !== 'object' || typeof body.sql !== 'string') return jsonResponse({ error: 'Request body must be JSON with a "sql" string field.' }, 400);
      try { return jsonResponse(auditSqlMigration(body.sql)); } catch (err) { return jsonResponse({ error: err.message }, 400); }
    }
    if (pathname === '/api/vibe') {
      if (method !== 'POST') return jsonResponse({ error: 'Method Not Allowed. Use POST.' }, 405);
      const body = await parseJsonBody(request);
      if (!body || typeof body !== 'object' || typeof body.code !== 'string') return jsonResponse({ error: 'Request body must be JSON with a "code" string field.' }, 400);
      try { return jsonResponse(auditVibeCode(body.code, body.filename)); } catch (err) { return jsonResponse({ error: err.message }, 400); }
    }
    if (pathname === '/api/openapi') {
      if (method !== 'POST') return jsonResponse({ error: 'Method Not Allowed. Use POST.' }, 405);
      const body = await parseJsonBody(request);
      if (!body || typeof body !== 'object') return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
      try { return jsonResponse(auditOpenApiDiff(body)); } catch (err) { return jsonResponse({ error: err.message }, 400); }
    }
    if (pathname === '/api/einvoice') {
      if (method !== 'POST') return jsonResponse({ error: 'Method Not Allowed. Use POST.' }, 405);
      const body = await parseJsonBody(request);
      if (!body || typeof body !== 'object' || typeof body.xml !== 'string') return jsonResponse({ error: 'Request body must be JSON with an "xml" string field.' }, 400);
      try { return jsonResponse(validateEuEInvoice(body)); } catch (err) { return jsonResponse({ error: err.message }, 400); }
    }
    if (pathname === '/api/datev') {
      if (method !== 'POST') return jsonResponse({ error: 'Method Not Allowed. Use POST.' }, 405);
      const limited = checkBatchRateLimit(request);
      if (limited) return limited;
      const body = await parseJsonBody(request);
      if (!body || typeof body !== 'object' || typeof body.xml !== 'string') return jsonResponse({ error: 'Request body must be JSON with an "xml" string field.' }, 400);
      try { return jsonResponse(convertEInvoiceToDatevCsv(body)); } catch (err) { return jsonResponse({ error: err.message }, 400); }
    }
    if (pathname === '/api/global-einvoice') {
      if (method !== 'POST') return jsonResponse({ error: 'Method Not Allowed. Use POST.' }, 405);
      const limited = checkBatchRateLimit(request);
      if (limited) return limited;
      const body = await parseJsonBody(request);
      if (!body || typeof body !== 'object' || (!body.xml && !body.qrBase64 && !body.taxId)) {
        return jsonResponse({ error: 'Request body must be JSON containing "xml", "qrBase64", or "taxId".' }, 400);
      }
      try { return jsonResponse(validateGlobalEInvoice(body)); } catch (err) { return jsonResponse({ error: err.message }, 400); }
    }
    return jsonResponse({ error: 'Not Found', path: pathname }, 404);
  },
};
