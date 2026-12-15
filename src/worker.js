import { calcUsHtsDuty, auditSqlMigration, auditVibeCode } from './engines.js';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization, x-rapidapi-key, x-rapidapi-host',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS_HEADERS } });
}

function htmlResponse(html, status = 200) {
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

function buildOpenApiSpec(origin) {
  return {
    openapi: '3.1.0',
    info: { title: 'PriceGate Edge Tools API', version: '1.0.0', description: 'Deterministic <2ms edge APIs for US HTS Tariff Stacking (MFN + Sec 301 + Sec 232 + MPF/HMF + IEEPA), PostgreSQL Migration Lock Auditing, and Vibe-Coded App Supabase RLS Security Scanning.' },
    servers: [{ url: origin || 'https://pricegate-tools.workers.dev' }],
    paths: {
      '/api/health': { get: { operationId: 'getHealth', summary: 'Health check', responses: { '200': { description: 'OK' } } } },
      '/api/hts': { post: { operationId: 'calcUsHtsDuty', summary: 'Calculate US HTS Duty Stack & IEEPA Refund Eligibility', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['htsCode', 'customsValue'], properties: { htsCode: { type: 'string', example: '8507.60.0020' }, originCountry: { type: 'string', example: 'CN' }, customsValue: { type: 'number', example: 25000 }, transportMode: { type: 'string', enum: ['ocean', 'air', 'truck', 'rail'] }, entryDate: { type: 'string', example: '2026-01-15' } } } } } }, responses: { '200': { description: 'Duty stack breakdown' }, '400': { description: 'Validation error' } } } },
      '/api/sql': { post: { operationId: 'auditSqlMigration', summary: 'Audit PostgreSQL Migration for Lock Risks & Generate Safe Rewrite', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['sql'], properties: { sql: { type: 'string', example: 'CREATE INDEX idx_users_email ON users(email);' } } } } } }, responses: { '200': { description: 'Lock-risk findings and safeMigrationSql' }, '400': { description: 'Validation error' } } } },
      '/api/vibe': { post: { operationId: 'auditVibeCode', summary: 'Scan Vibe-Coded App for Supabase RLS, Webhook, Secret & AI Route Flaws', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['code'], properties: { code: { type: 'string', example: 'ALTER TABLE orders DISABLE ROW LEVEL SECURITY;' }, filename: { type: 'string', example: 'app/api/webhook/route.ts' } } } } } }, responses: { '200': { description: 'Security findings and Cursor Fix Prompt' }, '400': { description: 'Validation error' } } } },
    },
  };
}

const BASE_CSS = `:root{--bg:#0b0f17;--card:#131a26;--border:#243045;--text:#e6edf7;--muted:#93a4bd;--accent:#38bdf8;--green:#34d399;--amber:#fbbf24;--red:#f87171;--mono:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace}*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--text);line-height:1.55}a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}.wrap{max-width:960px;margin:0 auto;padding:24px 16px 64px}header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding-bottom:18px;border-bottom:1px solid var(--border);margin-bottom:28px}.brand{font-weight:700;font-size:1.05rem;color:var(--text)}nav{display:flex;flex-wrap:wrap;gap:14px;font-size:.92rem}h1{font-size:1.85rem;margin:0 0 8px}h2{font-size:1.2rem;margin:24px 0 10px}p.lead{color:var(--muted);margin:0 0 22px;max-width:720px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:18px}.card h3{margin:0 0 6px;font-size:1.08rem}.card p{margin:0 0 14px;color:var(--muted);font-size:.92rem}.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.75rem;font-weight:600;background:#1e293b;color:var(--accent);margin-bottom:8px}.badge.crit{background:rgba(248,113,113,.15);color:var(--red)}.badge.high{background:rgba(251,191,36,.15);color:var(--amber)}.badge.safe{background:rgba(52,211,153,.15);color:var(--green)}label{display:block;font-size:.85rem;color:var(--muted);margin:12px 0 4px}input,select,textarea{width:100%;background:#0b111c;color:var(--text);border:1px solid var(--border);border-radius:8px;padding:10px 12px;font-size:.95rem;font-family:inherit}textarea{font-family:var(--mono);font-size:.86rem;min-height:170px;resize:vertical}.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}button{background:var(--accent);color:#06121f;border:none;border-radius:8px;padding:10px 16px;font-weight:600;font-size:.92rem;cursor:pointer}button.secondary{background:#1e293b;color:var(--text);border:1px solid var(--border)}pre{background:#070b12;border:1px solid var(--border);border-radius:8px;padding:14px;overflow-x:auto;font-family:var(--mono);font-size:.84rem;white-space:pre-wrap;word-break:break-word}table{width:100%;border-collapse:collapse;margin-top:10px;font-size:.92rem}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--border)}th{color:var(--muted);font-weight:600}.cta-bar{margin-top:32px;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}footer{margin-top:42px;padding-top:16px;border-top:1px solid var(--border);color:var(--muted);font-size:.85rem;display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px}`;

function layout({ title, description, path, body }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="description" content="${description}"><style>${BASE_CSS}</style></head><body><div class="wrap"><header><a class="brand" href="/">PriceGate Edge Tools</a><nav><a href="/hts"${path === '/hts' ? ' style="font-weight:700;color:#fff"' : ''}>US HTS Duty</a><a href="/sql"${path === '/sql' ? ' style="font-weight:700;color:#fff"' : ''}>PG Lock Audit</a><a href="/vibe"${path === '/vibe' ? ' style="font-weight:700;color:#fff"' : ''}>Vibe Security</a><a href="/openapi.json">OpenAPI 3.1</a></nav></header>${body}<footer><span>Zero-dependency Cloudflare Worker Edge API (&lt;2ms deterministic execution)</span><span><a href="/api/health">Status</a> · <a href="/openapi.json">RapidAPI Spec</a></span></footer></div></body></html>`;
}

function renderHomePage() {
  return layout({
    title: 'PriceGate Edge Tools — Free US HTS Tariff, PostgreSQL Lock & Vibe-Code Security Scanners',
    description: 'Free instant web tools and edge REST APIs: US HTS 301/232/IEEPA duty stack calculator, PostgreSQL migration lock-risk checker, and Supabase RLS security scanner.',
    path: '/',
    body: `<h1>Free Developer &amp; Trade Edge Tools</h1><p class="lead">Deterministic, sub-2ms calculators and security scanners running on Cloudflare Workers. Use the free web UI below or call the CORS-enabled JSON API directly.</p><div class="grid"><div class="card"><span class="badge">POST /api/hts</span><h3>US HTS Tariff &amp; IEEPA Calculator</h3><p>Stack Base MFN, Section 301 (China), Section 232 (Steel/Aluminum), MPF, HMF, and 2025–2026 IEEPA refund eligibility.</p><a href="/hts">Open HTS Calculator →</a></div><div class="card"><span class="badge">POST /api/sql</span><h3>PostgreSQL Migration Lock Checker</h3><p>Catch table-locking CREATE/DROP INDEX, ALTER COLUMN TYPE, NOT NULL scans, DROP/TRUNCATE, and unbounded writes.</p><a href="/sql">Open SQL Auditor →</a></div><div class="card"><span class="badge">POST /api/vibe</span><h3>Vibe-Coded App Security Scanner</h3><p>Detect missing Supabase RLS, exposed service_role keys, unverified Stripe/Creem webhooks, leaked secrets, and unauth AI routes.</p><a href="/vibe">Open Vibe Scanner →</a></div></div><div class="cta-bar"><div class="card"><span class="badge safe">Bulk &amp; CI Automation</span><h3>PriceGate Apify Actors</h3><p>Need batch HTS auditing, repo-wide PR scanning, EU E-Invoice validation, or scheduled compliance pipelines?</p><a href="https://apify.com/pricegate" target="_blank" rel="noopener">Explore PriceGate Actors →</a></div><div class="card"><span class="badge high">Pro Playbooks &amp; Kits</span><h3>GitHub Actions &amp; Pro Kits</h3><p>Drop-in CI hard-gates, n8n workflows, Cursor security rules, and zero-downtime Postgres migration playbooks.</p><a href="https://github.com/leijiexuray-art" target="_blank" rel="noopener">View GitHub Actions →</a></div></div>`,
  });
}

function renderHtsPage() {
  return layout({
    title: 'Free US HTS Tariff & 301/232/IEEPA Duty Stack Calculator',
    description: 'Instant US customs duty stack calculator: Base MFN, Section 301 China, Section 232 Steel/Aluminum, MPF, HMF, and 2025-2026 IEEPA refund eligibility.',
    path: '/hts',
    body: `<h1>US HTS Tariff &amp; IEEPA Duty Stack Calculator</h1><p class="lead">Calculate stacked US import duties (MFN + Section 301 + Section 232 + MPF + HMF) and check 2025–2026 IEEPA refund eligibility instantly.</p><div class="card"><div class="row"><div><label for="htsCode">HTS Code</label><input id="htsCode" value="8507.60.0020"></div><div><label for="originCountry">Origin Country</label><input id="originCountry" value="CN"></div><div><label for="customsValue">Customs Value (USD)</label><input id="customsValue" type="number" min="0" step="0.01" value="25000"></div></div><div class="row"><div><label for="transportMode">Transport Mode</label><select id="transportMode"><option value="ocean">Ocean (HMF 0.125%)</option><option value="air">Air</option><option value="truck">Truck</option><option value="rail">Rail</option></select></div><div><label for="entryDate">Entry Date</label><input id="entryDate" type="date" value="2026-01-15"></div><div><label for="baseMfnRate">Base MFN % (optional)</label><input id="baseMfnRate" type="number" min="0" step="0.1" placeholder="Auto by chapter"></div></div><div class="actions"><button id="runBtn">Calculate Duty Stack</button><button class="secondary" id="steelPreset">Preset: CN Steel (7308.90)</button><button class="secondary" id="evPreset">Preset: CN EV (8703.80)</button></div></div><div id="out" style="margin-top:18px"></div><script>async function run(){const payload={htsCode:document.getElementById('htsCode').value,originCountry:document.getElementById('originCountry').value,customsValue:Number(document.getElementById('customsValue').value),transportMode:document.getElementById('transportMode').value,entryDate:document.getElementById('entryDate').value};const mfn=document.getElementById('baseMfnRate').value;if(mfn!=='')payload.baseMfnRate=Number(mfn);const res=await fetch('/api/hts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});const data=await res.json();if(!res.ok){document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">Error</span><p>'+data.error+'</p></div>';return;}const c=data.components;document.getElementById('out').innerHTML='<div class="card"><span class="badge '+(data.ieepaRefundEligible?'high':'safe')+'">'+(data.ieepaRefundEligible?'IEEPA Refund Eligible':'No IEEPA Flag')+'</span><h3>Total Duty &amp; Fees: $'+data.totalDutyAndFees.toLocaleString()+' ('+data.effectiveDutyRatePct+'%) · Landed: $'+data.totalLandedCost.toLocaleString()+'</h3><table><tr><th>Component</th><th>Rate</th><th>Amount (USD)</th></tr><tr><td>Base MFN (Ch. '+data.htsChapter+')</td><td>'+c.baseMfn.ratePct+'%</td><td>$'+c.baseMfn.amount.toFixed(2)+'</td></tr><tr><td>Section 301 (China)</td><td>'+c.section301.ratePct+'%</td><td>$'+c.section301.amount.toFixed(2)+'</td></tr><tr><td>Section 232 (Steel/Aluminum)</td><td>'+c.section232.ratePct+'%</td><td>$'+c.section232.amount.toFixed(2)+'</td></tr><tr><td>MPF</td><td>'+c.mpf.ratePct+'%</td><td>$'+c.mpf.amount.toFixed(2)+'</td></tr><tr><td>HMF (Ocean)</td><td>'+c.hmf.ratePct+'%</td><td>$'+c.hmf.amount.toFixed(2)+'</td></tr></table><p style="margin-top:12px"><strong>IEEPA:</strong> '+data.ieepaRefundProgram+' — '+data.ieepaNote+'</p></div>';}document.getElementById('runBtn').onclick=run;document.getElementById('steelPreset').onclick=()=>{document.getElementById('htsCode').value='7308.90.9590';document.getElementById('originCountry').value='CN';document.getElementById('customsValue').value='50000';run();};document.getElementById('evPreset').onclick=()=>{document.getElementById('htsCode').value='8703.80.0000';document.getElementById('originCountry').value='CN';document.getElementById('customsValue').value='32000';run();};</script>`,
  });
}

function renderSqlPage() {
  return layout({
    title: 'Free PostgreSQL Migration Lock-Risk Checker & Safe Rewrite Tool',
    description: 'Audit PostgreSQL migrations for ACCESS EXCLUSIVE locks, non-concurrent indexes, column type rewrites, NOT NULL scans, and unbounded writes.',
    path: '/sql',
    body: `<h1>PostgreSQL Migration Lock-Risk Checker</h1><p class="lead">Paste your SQL migration to detect production-blocking locks and generate zero-downtime safe rewrite SQL.</p><div class="card"><label for="sqlInput">PostgreSQL Migration SQL</label><textarea id="sqlInput">CREATE INDEX idx_orders_user ON orders(user_id);\nALTER TABLE users ALTER COLUMN phone TYPE varchar(32);\nALTER TABLE invoices ADD COLUMN tax_id text NOT NULL;\nUPDATE orders SET status = 'archived';</textarea><div class="actions"><button id="runBtn">Audit Migration</button><button class="secondary" id="copyBtn">Copy Safe Rewrite SQL</button></div></div><div id="out" style="margin-top:18px"></div><script>let lastSafeSql='';async function run(){const sql=document.getElementById('sqlInput').value;const res=await fetch('/api/sql',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sql})});const data=await res.json();if(!res.ok){document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">Error</span><p>'+data.error+'</p></div>';return;}lastSafeSql=data.safeMigrationSql;const cls=data.riskLevel==='SAFE'?'safe':(data.riskLevel==='CRITICAL'?'crit':'high');const items=data.findings.map(f=>'<tr><td>'+f.line+'</td><td>'+f.severity+'</td><td>'+f.lockType+'</td><td>'+f.reason+'</td></tr>').join('');document.getElementById('out').innerHTML='<div class="card"><span class="badge '+cls+'">'+data.riskLevel+' (Risk Score: '+data.riskScore+'/100)</span><p>'+data.summary+'</p>'+(items?'<table><tr><th>Line</th><th>Severity</th><th>Lock</th><th>Issue</th></tr>'+items+'</table>':'')+'<h2>Safe Rewrite SQL</h2><pre id="safeSql"></pre></div>';document.getElementById('safeSql').textContent=data.safeMigrationSql;}document.getElementById('runBtn').onclick=run;document.getElementById('copyBtn').onclick=()=>{if(lastSafeSql&&navigator.clipboard)navigator.clipboard.writeText(lastSafeSql);};</script>`,
  });
}

function renderVibePage() {
  return layout({
    title: 'Free Vibe-Coded App Security & Supabase RLS Scanner',
    description: 'Scan Next.js, Supabase, Stripe, Creem, and AI app code for missing RLS, exposed service_role keys, unverified webhooks, hardcoded secrets, and unauth AI routes.',
    path: '/vibe',
    body: `<h1>Vibe-Coded App Security &amp; Supabase RLS Scanner</h1><p class="lead">Paste SQL migrations or Next.js/API route code to catch Supabase RLS gaps, unverified webhooks, leaked secrets, and unauth AI routes—plus a Cursor Fix Prompt.</p><div class="card"><label for="filename">Filename</label><input id="filename" value="app/api/webhook/route.ts"><label for="codeInput">Source Code or SQL Migration</label><textarea id="codeInput">CREATE TABLE user_credits (id uuid primary key, user_id uuid, balance int);\nexport async function POST(req: Request) {\n  const event = await req.json();\n  if (event.type === 'checkout.session.completed') {\n    await openai.chat.completions.create({ model: 'gpt-4o', messages: [] });\n  }\n  return Response.json({ ok: true });\n}</textarea><div class="actions"><button id="runBtn">Scan Code</button><button class="secondary" id="copyBtn">Copy Cursor Fix Prompt</button></div></div><div id="out" style="margin-top:18px"></div><script>let lastPrompt='';async function run(){const code=document.getElementById('codeInput').value;const filename=document.getElementById('filename').value;const res=await fetch('/api/vibe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code,filename})});const data=await res.json();if(!res.ok){document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">Error</span><p>'+data.error+'</p></div>';return;}lastPrompt=data.cursorFixPrompt;const cls=data.riskLevel==='SAFE'?'safe':(data.riskLevel==='CRITICAL'?'crit':'high');const items=data.findings.map(f=>'<tr><td>'+f.line+'</td><td>'+f.severity+'</td><td>'+f.category+'</td><td>'+f.issue+'</td></tr>').join('');document.getElementById('out').innerHTML='<div class="card"><span class="badge '+cls+'">'+data.riskLevel+' (Security Score: '+data.score+'/100)</span>'+(items?'<table><tr><th>Line</th><th>Severity</th><th>Category</th><th>Issue</th></tr>'+items+'</table>':'<p>No vulnerabilities detected.</p>')+'<h2>Cursor Fix Prompt</h2><pre id="fixPrompt"></pre></div>';document.getElementById('fixPrompt').textContent=data.cursorFixPrompt;}document.getElementById('runBtn').onclick=run;document.getElementById('copyBtn').onclick=()=>{if(lastPrompt&&navigator.clipboard)navigator.clipboard.writeText(lastPrompt);};</script>`,
  });
}

async function parseJsonBody(request) { try { return await request.json(); } catch { return null; } }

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
      if (pathname === '/api/health') return jsonResponse({ status: 'ok', service: 'pricegate-tools', version: '1.0.0', timestamp: new Date().toISOString() });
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
    return jsonResponse({ error: 'Not Found', path: pathname }, 404);
  },
};
