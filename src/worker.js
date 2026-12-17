import { calcUsHtsDuty, auditSqlMigration, auditVibeCode, auditOpenApiDiff, validateEuEInvoice } from './engines.js';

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
    info: { title: 'PriceGate Edge Tools API', version: '1.1.0', description: 'Deterministic <2ms edge APIs for US HTS Tariff Stacking (MFN + Sec 301 + Sec 232 + MPF/HMF + IEEPA), PostgreSQL Migration Lock Auditing, Vibe-Coded App Supabase RLS Security Scanning, OpenAPI 3.x Breaking Diff & Security Auditing, and EU EN 16931 (Peppol UBL 2.1 & Factur-X CII) E-Invoice Validation.' },
    servers: [{ url: origin || 'https://pricegate-tools.leijiexuray.workers.dev' }],
    paths: {
      '/api/health': { get: { operationId: 'getHealth', summary: 'Health check', responses: { '200': { description: 'OK' } } } },
      '/api/hts': { post: { operationId: 'calcUsHtsDuty', summary: 'Calculate US HTS Duty Stack & IEEPA Refund Eligibility', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['htsCode', 'customsValue'], properties: { htsCode: { type: 'string', example: '8507.60.0020' }, originCountry: { type: 'string', example: 'CN' }, customsValue: { type: 'number', example: 25000 }, transportMode: { type: 'string', enum: ['ocean', 'air', 'truck', 'rail'] }, entryDate: { type: 'string', example: '2026-01-15' } } } } } }, responses: { '200': { description: 'Duty stack breakdown' }, '400': { description: 'Validation error' } } } },
      '/api/sql': { post: { operationId: 'auditSqlMigration', summary: 'Audit PostgreSQL Migration for Lock Risks & Generate Safe Rewrite', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['sql'], properties: { sql: { type: 'string', example: 'CREATE INDEX idx_users_email ON users(email);' } } } } } }, responses: { '200': { description: 'Lock-risk findings and safeMigrationSql' }, '400': { description: 'Validation error' } } } },
      '/api/vibe': { post: { operationId: 'auditVibeCode', summary: 'Scan Vibe-Coded App for Supabase RLS, Webhook, Secret & AI Route Flaws', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['code'], properties: { code: { type: 'string', example: 'ALTER TABLE orders DISABLE ROW LEVEL SECURITY;' }, filename: { type: 'string', example: 'app/api/webhook/route.ts' } } } } } }, responses: { '200': { description: 'Security findings and Cursor Fix Prompt' }, '400': { description: 'Validation error' } } } },
      '/api/openapi': { post: { operationId: 'auditOpenApiDiff', summary: 'Audit Old vs New OpenAPI 3.x Specs for Breaking Contract Changes & API Security Flaws', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['oldSpec', 'newSpec'], properties: { oldSpec: { type: ['object', 'string'], description: 'Baseline OpenAPI 3.x object or JSON string' }, newSpec: { type: ['object', 'string'], description: 'Candidate OpenAPI 3.x object or JSON string' } } } } } }, responses: { '200': { description: 'Breaking diff and API security findings' }, '400': { description: 'Validation error' } } } },
      '/api/einvoice': { post: { operationId: 'validateEuEInvoice', summary: 'Validate EU EN 16931 E-Invoice XML (Peppol BIS 3.0 UBL 2.1 & Factur-X / ZUGFeRD CII)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['xml'], properties: { xml: { type: 'string', description: 'UBL 2.1 Invoice or UN/CEFACT CII CrossIndustryInvoice XML' } } } } } }, responses: { '200': { description: 'EN 16931 validation report and monetary totals' }, '400': { description: 'Validation error' } } } },
    },
  };
}

const BASE_CSS = `:root{--bg:#0b0f17;--card:#131a26;--border:#243045;--text:#e6edf7;--muted:#93a4bd;--accent:#38bdf8;--green:#34d399;--amber:#fbbf24;--red:#f87171;--mono:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace}*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--text);line-height:1.55}a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}.wrap{max-width:960px;margin:0 auto;padding:24px 16px 64px}header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding-bottom:18px;border-bottom:1px solid var(--border);margin-bottom:28px}.brand{font-weight:700;font-size:1.05rem;color:var(--text)}nav{display:flex;flex-wrap:wrap;gap:14px;font-size:.92rem}h1{font-size:1.85rem;margin:0 0 8px}h2{font-size:1.2rem;margin:24px 0 10px}p.lead{color:var(--muted);margin:0 0 22px;max-width:720px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:18px}.card h3{margin:0 0 6px;font-size:1.08rem}.card p{margin:0 0 14px;color:var(--muted);font-size:.92rem}.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.75rem;font-weight:600;background:#1e293b;color:var(--accent);margin-bottom:8px}.badge.crit{background:rgba(248,113,113,.15);color:var(--red)}.badge.high{background:rgba(251,191,36,.15);color:var(--amber)}.badge.safe{background:rgba(52,211,153,.15);color:var(--green)}label{display:block;font-size:.85rem;color:var(--muted);margin:12px 0 4px}input,select,textarea{width:100%;background:#0b111c;color:var(--text);border:1px solid var(--border);border-radius:8px;padding:10px 12px;font-size:.95rem;font-family:inherit}textarea{font-family:var(--mono);font-size:.86rem;min-height:170px;resize:vertical}.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}button{background:var(--accent);color:#06121f;border:none;border-radius:8px;padding:10px 16px;font-weight:600;font-size:.92rem;cursor:pointer}button.secondary{background:#1e293b;color:var(--text);border:1px solid var(--border)}pre{background:#070b12;border:1px solid var(--border);border-radius:8px;padding:14px;overflow-x:auto;font-family:var(--mono);font-size:.84rem;white-space:pre-wrap;word-break:break-word}table{width:100%;border-collapse:collapse;margin-top:10px;font-size:.92rem}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--border)}th{color:var(--muted);font-weight:600}.cta-bar{margin-top:28px;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}footer{margin-top:42px;padding-top:16px;border-top:1px solid var(--border);color:var(--muted);font-size:.85rem;display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px}`;

function layout({ title, description, path, body }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="description" content="${description}"><style>${BASE_CSS}</style></head><body><div class="wrap"><header><a class="brand" href="/">PriceGate Edge Tools</a><nav><a href="/hts"${path === '/hts' ? ' style="font-weight:700;color:#fff"' : ''}>US HTS Duty</a><a href="/sql"${path === '/sql' ? ' style="font-weight:700;color:#fff"' : ''}>PG Lock Audit</a><a href="/vibe"${path === '/vibe' ? ' style="font-weight:700;color:#fff"' : ''}>Vibe Security</a><a href="/openapi"${path === '/openapi' ? ' style="font-weight:700;color:#fff"' : ''}>OpenAPI Diff</a><a href="/einvoice"${path === '/einvoice' ? ' style="font-weight:700;color:#fff"' : ''}>EU E-Invoice</a><a href="/openapi.json">OpenAPI 3.1</a></nav></header>${body}<footer><span>Zero-dependency Cloudflare Worker Edge API (&lt;2ms deterministic execution · Zero data retention)</span><span><a href="/api/health">Status</a> · <a href="/mcp">Remote MCP</a> · <a href="/llms.txt">llms.txt</a> · <a href="/openapi.json">OpenAPI Spec</a> · <a href="https://apify.com/pricegate" target="_blank" rel="noopener">Apify Actors</a></span></footer></div></body></html>`;
}

function renderHomePage() {
  return layout({
    title: 'PriceGate Edge Tools — Free US HTS Tariff, EU E-Invoice, OpenAPI Diff, PG Lock & Vibe Security Scanners',
    description: 'Free instant web tools and edge REST APIs: US HTS 301/232/IEEPA duty calculator, EU EN 16931 Factur-X/Peppol XML validator, OpenAPI breaking diff auditor, PostgreSQL lock checker, and Supabase RLS scanner.',
    path: '/',
    body: `<h1>Free Developer &amp; Trade Edge Tools</h1><p class="lead">Deterministic, sub-2ms calculators, validators, and security scanners running on Cloudflare Workers. Use the free web UI below or call the CORS-enabled JSON API directly.</p><div class="grid"><div class="card"><span class="badge">POST /api/hts</span><h3>US HTS Tariff &amp; IEEPA Calculator</h3><p>Stack Base MFN, Section 301 (China), Section 232 (Steel/Aluminum), MPF, HMF, and 2025–2026 IEEPA refund eligibility.</p><a href="/hts">Open HTS Calculator →</a></div><div class="card"><span class="badge">POST /api/sql</span><h3>PostgreSQL Migration Lock Checker</h3><p>Catch table-locking CREATE/DROP INDEX, ALTER COLUMN TYPE, NOT NULL scans, DROP/TRUNCATE, and unbounded writes.</p><a href="/sql">Open SQL Auditor →</a></div><div class="card"><span class="badge">POST /api/vibe</span><h3>Vibe-Coded App Security Scanner</h3><p>Detect missing Supabase RLS, exposed service_role keys, unverified Stripe/Creem webhooks, leaked secrets, and unauth AI routes.</p><a href="/vibe">Open Vibe Scanner →</a></div><div class="card"><span class="badge">POST /api/openapi</span><h3>OpenAPI Breaking Diff &amp; Security Gate</h3><p>Compare Old vs New OpenAPI 3.x JSON contracts to block removed endpoints, new required params, narrowed 2xx schemas, and missing auth.</p><a href="/openapi">Open OpenAPI Auditor →</a></div><div class="card"><span class="badge">POST /api/einvoice</span><h3>EU Factur-X &amp; Peppol EN 16931 Validator</h3><p>Validate UBL 2.1 (Peppol BIS 3.0 / XRechnung) and UN/CEFACT CII (Factur-X / ZUGFeRD) XML invoices for BT &amp; BR-CO-15 compliance.</p><a href="/einvoice">Open E-Invoice Validator →</a></div></div><div class="card" style="margin-top:18px"><span class="badge safe">Zero-Auth Remote MCP Server (Claude Code · Cursor · VS Code)</span><h3>Connect All 5 Tools to Your AI Coding Agent in 10 Seconds</h3><p>Streamable HTTP Model Context Protocol endpoint — no API key, no install, sub-2ms edge execution.</p><pre style="margin:8px 0">claude mcp add --transport http pricegate https://pricegate-tools.leijiexuray.workers.dev/mcp</pre></div><div class="cta-bar"><div class="card"><span class="badge safe">Bulk &amp; CI Automation</span><h3>PriceGate Apify Actors</h3><p>Run batch HTS auditing, repo-wide PR scanning, EU Factur-X E-Invoice validation, or scheduled pipelines via Apify &amp; MCP.</p><a href="https://apify.com/pricegate" target="_blank" rel="noopener">Explore PriceGate Actors →</a></div><div class="card"><span class="badge high">Instant Download Kits ($19–$29)</span><h3>Pro Kits &amp; n8n Automation Packs</h3><p>Get the VibeGate Launch Security Kit ($19), Tariff &amp; E-Invoice n8n Pack ($29), or Postgres + OpenAPI CI Pro Kit ($29).</p><a href="https://leijiexura.gumroad.com/l/fmvdpx" target="_blank" rel="noopener">VibeGate Kit ($19)</a> · <a href="https://leijiexura.gumroad.com/l/czrwen" target="_blank" rel="noopener">PG/OpenAPI Kit ($29)</a> · <a href="https://leijiexura.gumroad.com/l/ptrflj" target="_blank" rel="noopener">n8n Pack ($29)</a></div></div>`,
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
    body: `<h1>EU Factur-X &amp; Peppol EN 16931 XML Validator</h1><p class="lead">Validate UBL 2.1 (Peppol BIS Billing 3.0 / XRechnung) and UN/CEFACT CII (Factur-X 1.0 / ZUGFeRD 2.x) XML invoices against mandatory EN 16931 business terms and BR-CO-15 monetary math.</p><div class="card"><label for="xmlInput">EN 16931 E-Invoice XML (UBL 2.1 or UN/CEFACT CII)</label><textarea id="xmlInput" style="min-height:240px">${escHtml(brokenUbl)}</textarea><div class="actions"><button id="runBtn">Validate E-Invoice XML</button><button class="secondary" id="ublPreset">Valid Peppol UBL Preset</button><button class="secondary" id="ciiPreset">Valid Factur-X CII Preset</button><button class="secondary" id="prMdBtn">Copy PR Markdown Badge &amp; Report</button></div></div><div id="out" style="margin-top:18px"></div><div class="cta-bar"><div class="card"><span class="badge high">Batch Validate &amp; Automate</span><h3>Cross-Border Tariff &amp; EU E-Invoice n8n Pack ($29)</h3><p>Import-ready n8n compliance pipelines for automated Factur-X / Peppol XML pre-validation, US HTS duty alerts, and ERP routing.</p><a href="https://leijiexura.gumroad.com/l/ptrflj" target="_blank" rel="noopener">Get the n8n Automation Pack ($29) →</a> · <a href="https://apify.com/pricegate/pricegate-6" target="_blank" rel="noopener">Apify E-Invoice Actor →</a></div></div><script>const VALID_UBL=${JSON.stringify(validUbl)};const VALID_CII=${JSON.stringify(validCii)};let lastEinvData=null;const esc=(s)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');function flash(btn,txt){if(!txt||!navigator.clipboard)return;const orig=btn.textContent;navigator.clipboard.writeText(txt).then(()=>{btn.textContent='Copied!';setTimeout(()=>{btn.textContent=orig;},1400);});}async function run(){const xml=document.getElementById('xmlInput').value;const res=await fetch('/api/einvoice',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({xml})});const data=await res.json();if(!res.ok){lastEinvData=null;document.getElementById('out').innerHTML='<div class="card"><span class="badge crit">Error</span><p>'+esc(data.error)+'</p></div>';return;}lastEinvData=data;const cls=data.riskLevel==='SAFE'?'safe':(data.riskLevel==='CRITICAL'?'crit':'high');const t=data.totals||{};const rows=data.findings.map(f=>'<tr><td>'+esc(f.severity)+'</td><td><code>'+esc(f.rule)+'</code></td><td>'+esc(f.message)+'<br><small style="color:#93a4bd">Fix: '+esc(f.fix)+'</small></td></tr>').join('');document.getElementById('out').innerHTML='<div class="card"><span class="badge '+cls+'">'+(data.valid?'VALID':'INVALID')+' · '+esc(data.syntax)+' ('+esc(data.riskLevel)+')</span><h3>Invoice: '+esc(data.invoiceId||'—')+' · Currency: '+esc(data.currency||'—')+' · Tax Exclusive: '+(t.taxExclusive??'—')+' · Tax: '+(t.taxAmount??'—')+' · Total: '+(t.taxInclusive??'—')+'</h3><p>'+esc(data.summary)+'</p>'+(rows?'<table><tr><th>Severity</th><th>Rule</th><th>Issue &amp; Fix</th></tr>'+rows+'</table>':'')+'</div>';}document.getElementById('runBtn').onclick=run;document.getElementById('ublPreset').onclick=()=>{document.getElementById('xmlInput').value=VALID_UBL;run();};document.getElementById('ciiPreset').onclick=()=>{document.getElementById('xmlInput').value=VALID_CII;run();};document.getElementById('prMdBtn').onclick=async function(){if(!lastEinvData)await run();if(!lastEinvData)return;const d=lastEinvData,bt=String.fromCharCode(96),t=d.totals||{},col=d.valid?'10b981':'ef4444',lbl=d.valid?'VALID':'INVALID';const bullets=d.findings.length?d.findings.map(f=>'- **['+f.severity+' · '+f.rule+']** '+f.message):['- **VALID**: Passed EN 16931 mandatory BT & BR-CO-15 validation ('+bt+(t.taxInclusive??'—')+' '+(d.currency||'')+bt+').'];const md=['![EN 16931 E-Invoice](https://img.shields.io/badge/EN_16931-'+lbl+'-'+col+') **EU E-Invoice Audit: '+lbl+' ('+d.syntax+' · Invoice: '+(d.invoiceId||'—')+')**','', ...bullets,'','*Scanned with [PriceGate Edge Tools](https://pricegate-tools.leijiexuray.workers.dev/einvoice)*'].join('\\n');flash(this,md);};</script>`,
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
    return jsonResponse({ error: 'Not Found', path: pathname }, 404);
  },
};