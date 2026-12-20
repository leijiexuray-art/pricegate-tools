/**
 * Pure ES module engines for PriceGate Edge Tools.
 * Zero external dependencies. Deterministic. <2ms execution on Cloudflare Workers.
 */

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const round4 = (n) => Math.round((n + Number.EPSILON) * 10000) / 10000;

const COUNTRY_ALIASES = {
  CHINA: 'CN', PRC: 'CN', CN: 'CN', 'HONG KONG': 'HK', HK: 'HK',
  MEXICO: 'MX', MX: 'MX', CANADA: 'CA', CA: 'CA', VIETNAM: 'VN', VN: 'VN',
  INDIA: 'IN', IN: 'IN', GERMANY: 'DE', DE: 'DE', JAPAN: 'JP', JP: 'JP',
  'SOUTH KOREA': 'KR', KOREA: 'KR', KR: 'KR', TAIWAN: 'TW', TW: 'TW',
  UK: 'GB', GB: 'GB', USA: 'US', US: 'US',
};

const CHAPTER_MFN_RATES = {
  '39': 5.3, '42': 17.6, '61': 16.5, '62': 16.0, '64': 20.0,
  '72': 0.0, '73': 2.9, '76': 3.0, '84': 1.5, '85': 2.1,
  '87': 2.5, '90': 1.7, '94': 0.0, '95': 0.0,
};

const MPF_RATE = 0.003464;
const MPF_MIN = 32.71;
const MPF_MAX = 634.62;
const HMF_RATE = 0.00125;

function normalizeCountry(raw) {
  const cleaned = String(raw || 'CN').trim().toUpperCase();
  return COUNTRY_ALIASES[cleaned] || cleaned.slice(0, 2);
}

function getSection301Rate(digits, explicitRate) {
  if (typeof explicitRate === 'number' && Number.isFinite(explicitRate) && explicitRate >= 0) return explicitRate;
  if (digits.startsWith('870380')) return 100;
  if (digits.startsWith('854142') || digits.startsWith('854143')) return 50;
  if (digits.startsWith('8542')) return 50;
  if (digits.startsWith('850760')) return 25;
  const chapter = digits.slice(0, 2);
  if (['61', '62', '64', '95'].includes(chapter)) return 7.5;
  return 25;
}

export function calcUsHtsDuty(input = {}) {
  const htsRaw = String(input.htsCode ?? input.hts ?? '').trim();
  const digits = htsRaw.replace(/\D/g, '');
  if (digits.length < 4) throw new Error('htsCode must contain at least 4 digits (e.g. "8507.60.0020")');

  const customsValue = Number(input.customsValue ?? input.value ?? 0);
  if (!Number.isFinite(customsValue) || customsValue < 0) throw new Error('customsValue must be a non-negative number');

  const originCountry = normalizeCountry(input.originCountry ?? input.origin ?? 'CN');
  const transportMode = String(input.transportMode ?? input.mode ?? 'ocean').trim().toLowerCase();
  const mode = ['ocean', 'air', 'truck', 'rail'].includes(transportMode) ? transportMode : 'ocean';
  const entryDate = String(input.entryDate ?? '2026-01-15').trim();
  const chapter = digits.slice(0, 2);

  const baseMfnRate = typeof input.baseMfnRate === 'number' && Number.isFinite(input.baseMfnRate) && input.baseMfnRate >= 0
    ? input.baseMfnRate : (CHAPTER_MFN_RATES[chapter] ?? 3.5);
  const section301Rate = originCountry === 'CN' ? getSection301Rate(digits, input.section301Rate) : 0;
  const isSteelOrAluminum = input.isSteelOrAluminum === true || ['72', '73', '76'].includes(chapter);
  const section232Rate = typeof input.section232Rate === 'number' && Number.isFinite(input.section232Rate) && input.section232Rate >= 0
    ? input.section232Rate : (isSteelOrAluminum && originCountry !== 'US' ? 25 : 0);

  const baseMfnAmount = round2(customsValue * (baseMfnRate / 100));
  const section301Amount = round2(customsValue * (section301Rate / 100));
  const section232Amount = round2(customsValue * (section232Rate / 100));
  const mpfRaw = customsValue > 0 ? customsValue * MPF_RATE : 0;
  const mpfAmount = customsValue > 0 ? round2(Math.min(MPF_MAX, Math.max(MPF_MIN, mpfRaw))) : 0;
  const hmfAmount = mode === 'ocean' && customsValue > 0 ? round2(customsValue * HMF_RATE) : 0;
  const totalDutyAndFees = round2(baseMfnAmount + section301Amount + section232Amount + mpfAmount + hmfAmount);
  const effectiveDutyRatePct = customsValue > 0 ? round2((totalDutyAndFees / customsValue) * 100) : 0;
  const totalLandedCost = round2(customsValue + totalDutyAndFees);

  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(entryDate) ? entryDate : '2026-01-15';
  const inIeepaWindow = parsedDate >= '2025-02-01' && parsedDate <= '2026-12-31';
  let ieepaRefundEligible = false;
  let ieepaRefundProgram = 'None';
  let ieepaNote = 'Entry falls outside 2025-2026 IEEPA tariff refund scope.';
  if (inIeepaWindow && originCountry !== 'US') {
    if (['CN', 'HK', 'CA', 'MX'].includes(originCountry)) {
      ieepaRefundEligible = true;
      ieepaRefundProgram = 'IEEPA Fentanyl/Border Tariff (2025-2026)';
      ieepaNote = 'Potentially eligible for IEEPA tariff refund review. Preserve CBP Form 7501 for Post-Summary Correction (PSC) or 180-day 19 U.S.C. §1514 protest.';
    } else if (parsedDate >= '2025-04-02') {
      ieepaRefundEligible = true;
      ieepaRefundProgram = 'IEEPA Reciprocal Baseline Tariff (Apr 2025+)';
      ieepaNote = 'Entry date is on/after April 2, 2025 reciprocal IEEPA window. Verify Chapter 99 secondary HTS codes on CBP Form 7501.';
    }
  }

  const warnings = [];
  if (section301Rate > 0 && section232Rate > 0) warnings.push('Both Section 301 and Section 232 apply; verify Chapter 99 stacking exemptions.');
  if (customsValue > 0 && mpfRaw < MPF_MIN) warnings.push(`MPF hit statutory minimum of $${MPF_MIN.toFixed(2)}.`);
  if (customsValue > 0 && mpfRaw > MPF_MAX) warnings.push(`MPF hit statutory maximum of $${MPF_MAX.toFixed(2)}.`);

  return {
    htsCode: htsRaw, htsChapter: chapter, originCountry, transportMode: mode, entryDate: parsedDate, customsValue: round2(customsValue),
    components: {
      baseMfn: { ratePct: baseMfnRate, amount: baseMfnAmount },
      section301: { ratePct: section301Rate, amount: section301Amount },
      section232: { ratePct: section232Rate, amount: section232Amount },
      mpf: { ratePct: round4(MPF_RATE * 100), min: MPF_MIN, max: MPF_MAX, amount: mpfAmount },
      hmf: { ratePct: mode === 'ocean' ? round4(HMF_RATE * 100) : 0, applies: mode === 'ocean', amount: hmfAmount },
    },
    totalDutyAndFees, effectiveDutyRatePct, totalLandedCost, ieepaRefundEligible, ieepaRefundProgram, ieepaNote, warnings,
  };
}

export function auditSqlMigration(sqlInput) {
  const sql = String(sqlInput ?? '');
  if (!sql.trim()) throw new Error('sql must be a non-empty string');
  const findings = [];
  const rewrittenStatements = [];
  const rawStatements = [];
  let current = '', startLine = 1, line = 1;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === '\n') line++;
    current += ch;
    if (ch === ';') {
      if (current.trim()) rawStatements.push({ text: current.trim(), line: startLine });
      current = ''; startLine = line;
    }
  }
  if (current.trim()) rawStatements.push({ text: current.trim(), line: startLine });

  for (const stmt of rawStatements) {
    const stripped = stmt.text.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\s+/g, ' ').trim();
    if (!stripped) continue;
    let safeStmt = stmt.text;

    if (/^CREATE\s+(?:UNIQUE\s+)?INDEX\b/i.test(stripped) && !/\bCONCURRENTLY\b/i.test(stripped)) {
      const rewrite = stmt.text.replace(/(CREATE\s+(?:UNIQUE\s+)?INDEX)(\s+)/i, '$1 CONCURRENTLY$2');
      safeStmt = rewrite;
      findings.push({ id: 'PG_INDEX_NO_CONCURRENTLY', severity: 'CRITICAL', lockType: 'SHARE (blocks all writes)', line: stmt.line, statement: stripped, reason: 'CREATE INDEX without CONCURRENTLY locks writes until build finishes.', safeRewrite: rewrite });
    }
    if (/^DROP\s+INDEX\b/i.test(stripped) && !/\bCONCURRENTLY\b/i.test(stripped)) {
      const rewrite = stmt.text.replace(/(DROP\s+INDEX)(\s+)/i, '$1 CONCURRENTLY$2');
      safeStmt = rewrite;
      findings.push({ id: 'PG_DROP_INDEX_NO_CONCURRENTLY', severity: 'HIGH', lockType: 'ACCESS EXCLUSIVE', line: stmt.line, statement: stripped, reason: 'DROP INDEX without CONCURRENTLY blocks reads and writes.', safeRewrite: rewrite });
    }
    const alterTypeMatch = stripped.match(/^ALTER\s+TABLE\s+([^\s;]+)\s+ALTER\s+(?:COLUMN\s+)?([^\s;]+)\s+(?:SET\s+DATA\s+)?TYPE\s+([^\s;]+)/i);
    if (alterTypeMatch) {
      const [, table, col, newType] = alterTypeMatch;
      const rewrite = `-- Expand-and-contract for ${table}.${col} -> ${newType}:\nALTER TABLE ${table} ADD COLUMN ${col}_new ${newType};\n-- Backfill in batches, then swap columns.`;
      safeStmt = rewrite;
      findings.push({ id: 'PG_ALTER_COLUMN_TYPE', severity: 'CRITICAL', lockType: 'ACCESS EXCLUSIVE (table rewrite)', line: stmt.line, statement: stripped, reason: `Changing column ${col} type to ${newType} rewrites the entire table.`, safeRewrite: rewrite });
    }
    const addNotNullMatch = stripped.match(/^ALTER\s+TABLE\s+([^\s;]+)\s+ADD\s+(?:COLUMN\s+)?([^\s;]+)\s+([^;]*\bNOT\s+NULL\b[^;]*)/i);
    if (addNotNullMatch && !/\bDEFAULT\b/i.test(stripped)) {
      const [, table, col] = addNotNullMatch;
      const colDef = stmt.text.replace(/\bNOT\s+NULL\b/i, '').replace(/\s+;/g, ';').trim();
      const rewrite = `${colDef.endsWith(';') ? colDef : colDef + ';'}\nALTER TABLE ${table} ADD CONSTRAINT ${table.replace(/\W/g, '_')}_${col}_not_null CHECK (${col} IS NOT NULL) NOT VALID;\nALTER TABLE ${table} VALIDATE CONSTRAINT ${table.replace(/\W/g, '_')}_${col}_not_null;`;
      safeStmt = rewrite;
      findings.push({ id: 'PG_ADD_NOT_NULL_NO_DEFAULT', severity: 'HIGH', lockType: 'ACCESS EXCLUSIVE', line: stmt.line, statement: stripped, reason: `Adding NOT NULL column "${col}" without DEFAULT fails on populated tables.`, safeRewrite: rewrite });
    }
    const setNotNullMatch = stripped.match(/^ALTER\s+TABLE\s+([^\s;]+)\s+ALTER\s+(?:COLUMN\s+)?([^\s;]+)\s+SET\s+NOT\s+NULL\b/i);
    if (setNotNullMatch) {
      const [, table, col] = setNotNullMatch;
      const cname = `${table.replace(/\W/g, '_')}_${col}_not_null`;
      const rewrite = `ALTER TABLE ${table} ADD CONSTRAINT ${cname} CHECK (${col} IS NOT NULL) NOT VALID;\nALTER TABLE ${table} VALIDATE CONSTRAINT ${cname};`;
      safeStmt = rewrite;
      findings.push({ id: 'PG_SET_NOT_NULL_DIRECT', severity: 'HIGH', lockType: 'ACCESS EXCLUSIVE (table scan)', line: stmt.line, statement: stripped, reason: `SET NOT NULL on ${table}.${col} scans the entire table under ACCESS EXCLUSIVE lock.`, safeRewrite: rewrite });
    }
    const destructiveMatch = stripped.match(/^(DROP\s+TABLE|TRUNCATE(?:\s+TABLE)?)\s+(?:IF\s+EXISTS\s+)?([^\s;,]+)/i);
    if (destructiveMatch) {
      const [, action, table] = destructiveMatch;
      const rewrite = `-- BLOCKED (${action.toUpperCase()} ${table}): rename first and verify zero traffic:\n-- ALTER TABLE ${table} RENAME TO ${table}_deprecated;`;
      safeStmt = rewrite;
      findings.push({ id: 'PG_DESTRUCTIVE_DROP_TRUNCATE', severity: 'CRITICAL', lockType: 'ACCESS EXCLUSIVE (data loss)', line: stmt.line, statement: stripped, reason: `${action.toUpperCase()} on ${table} irreversibly destroys data under ACCESS EXCLUSIVE lock.`, safeRewrite: rewrite });
    }
    const unboundedUpdate = /^UPDATE\s+([^\s;]+)\s+SET\b/i.test(stripped) && !/\bWHERE\b/i.test(stripped);
    const unboundedDelete = /^DELETE\s+FROM\s+([^\s;]+)/i.test(stripped) && !/\bWHERE\b/i.test(stripped);
    if (unboundedUpdate || unboundedDelete) {
      const op = unboundedUpdate ? 'UPDATE' : 'DELETE';
      const tm = stripped.match(/^(?:UPDATE|DELETE\s+FROM)\s+([^\s;]+)/i);
      const table = tm ? tm[1] : 'target_table';
      const rewrite = `-- Safe batched ${op} on ${table}:\nWITH batch AS (SELECT ctid FROM ${table} WHERE true LIMIT 1000)\n${unboundedUpdate ? stmt.text.replace(/;\s*$/, '') + ' WHERE ctid IN (SELECT ctid FROM batch);' : 'DELETE FROM ' + table + ' WHERE ctid IN (SELECT ctid FROM batch);'}`;
      safeStmt = rewrite;
      findings.push({ id: 'PG_UNBOUNDED_WRITE', severity: 'CRITICAL', lockType: 'ROW EXCLUSIVE (full-table locks)', line: stmt.line, statement: stripped, reason: `Unbounded ${op} without WHERE locks every row and causes WAL bloat.`, safeRewrite: rewrite });
    }
    rewrittenStatements.push(safeStmt);
  }

  let riskScore = Math.min(100, findings.reduce((acc, f) => acc + (f.severity === 'CRITICAL' ? 35 : f.severity === 'HIGH' ? 20 : 10), 0));
  const riskLevel = findings.some((f) => f.severity === 'CRITICAL') ? 'CRITICAL' : findings.some((f) => f.severity === 'HIGH') ? 'HIGH' : findings.length > 0 ? 'MEDIUM' : 'SAFE';
  return {
    riskLevel, riskScore, statementCount: rawStatements.length, findingCount: findings.length, findings,
    safeMigrationSql: rewrittenStatements.join('\n\n'),
    summary: findings.length === 0 ? 'No high-risk PostgreSQL locks or destructive operations detected.' : `Detected ${findings.length} lock/safety issue(s) (${riskLevel} risk).`,
  };
}

export function auditVibeCode(codeInput, filename = 'app.ts') {
  const code = String(codeInput ?? '');
  if (!code.trim()) throw new Error('code must be a non-empty string');
  const file = String(filename || 'app.ts').trim();
  const lines = code.split(/\r?\n/);
  const findings = [];
  const findLine = (regex) => { for (let i = 0; i < lines.length; i++) if (regex.test(lines[i])) return i + 1; return 1; };

  if (/DISABLE\s+ROW\s+LEVEL\s+SECURITY/i.test(code)) {
    const line = findLine(/DISABLE\s+ROW\s+LEVEL\s+SECURITY/i);
    findings.push({ id: 'SUPABASE_RLS_DISABLED', severity: 'CRITICAL', category: 'Supabase RLS', line, snippet: lines[line - 1].trim(), issue: 'RLS is explicitly disabled, exposing all rows via public anon key.', fix: 'Replace with ALTER TABLE <table> ENABLE ROW LEVEL SECURITY; and add least-privilege policies.' });
  }
  for (const m of [...code.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s(]+)/gi)]) {
    const tableName = m[1].replace(/["`;]/g, '');
    const esc = tableName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`ALTER\\s+TABLE\\s+["'\`]?${esc}["'\`]?\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, 'i').test(code)) {
      const line = findLine(new RegExp(`CREATE\\s+TABLE.*${esc}`, 'i'));
      findings.push({ id: 'SUPABASE_RLS_MISSING', severity: 'HIGH', category: 'Supabase RLS', line, snippet: lines[line - 1].trim(), issue: `Table "${tableName}" is created without ENABLE ROW LEVEL SECURITY.`, fix: `Add: ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY; and auth.uid() policies.` });
    }
  }
  if (/CREATE\s+POLICY[\s\S]{0,200}(?:USING|WITH\s+CHECK)\s*\(\s*true\s*\)/i.test(code)) {
    const line = findLine(/(?:USING|WITH\s+CHECK)\s*\(\s*true\s*\)/i);
    findings.push({ id: 'SUPABASE_RLS_PERMISSIVE', severity: 'HIGH', category: 'Supabase RLS', line, snippet: lines[line - 1].trim(), issue: 'RLS policy uses USING (true) or WITH CHECK (true).', fix: 'Scope policy to owner: USING (auth.uid() = user_id).' });
  }
  const isClientFile = /'use client'|"use client"|\bNEXT_PUBLIC_|\bVITE_|\bwindow\.|\bdocument\./.test(code) || /\.(tsx|jsx)$/.test(file);
  if (/NEXT_PUBLIC_[A-Z0-9_]*SERVICE_ROLE|VITE_[A-Z0-9_]*SERVICE_ROLE/i.test(code) || (isClientFile && /service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(code))) {
    const line = findLine(/service_role|SUPABASE_SERVICE_ROLE_KEY/i);
    findings.push({ id: 'SUPABASE_SERVICE_ROLE_EXPOSED', severity: 'CRITICAL', category: 'Supabase RLS', line, snippet: lines[line - 1].trim(), issue: 'Supabase service_role key exposed to client bundle, bypassing RLS.', fix: 'Remove service_role from client code; move privileged operations to server routes.' });
  }
  if (/(stripe|creem)/i.test(code) && /(webhook|checkout\.session|payment_intent|subscription\.|invoice\.paid)/i.test(code) && !/(constructEvent|createHmac|verifySignature|stripe-signature|creem-signature|timingSafeEqual|verifyWebhook)/i.test(code)) {
    const line = findLine(/(stripe|creem|webhook)/i);
    findings.push({ id: 'WEBHOOK_NO_SIGNATURE_VERIFY', severity: 'CRITICAL', category: 'Payment Webhook', line, snippet: lines[line - 1].trim(), issue: 'Stripe/Creem webhook handler does not verify cryptographic signature.', fix: 'Read raw body (await req.text()) and verify constructEvent or HMAC-SHA256 with timingSafeEqual.' });
  }
  const secretPatterns = [
    { name: 'OpenAI API Key', regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/ },
    { name: 'Stripe Secret/Webhook Key', regex: /\b(?:sk_live|sk_test|whsec)_[A-Za-z0-9]{16,}\b/ },
    { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
    { name: 'GitHub Token', regex: /\bgh[ps]_[A-Za-z0-9]{20,}\b/ },
    { name: 'Hardcoded JWT', regex: /\beyJhbGciOi[A-Za-z0-9._-]{20,}\b/ },
    { name: 'Hardcoded Secret', regex: /(?:api_?key|secret_?key|service_?role_?key|webhook_?secret)\s*[:=]\s*['"](?!process\.env|YOUR_|example|placeholder|xxx)[A-Za-z0-9_\-/+=]{16,}['"]/i },
  ];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (/^\s*(\/\/|#|\*)/.test(ln)) continue;
    for (const pat of secretPatterns) {
      if (pat.regex.test(ln)) {
        findings.push({ id: 'HARDCODED_SECRET', severity: 'CRITICAL', category: 'Secrets', line: i + 1, snippet: ln.trim().slice(0, 120), issue: `Hardcoded ${pat.name} detected.`, fix: 'Rotate immediately and load from server-side environment variables.' });
        break;
      }
    }
  }
  if (/(export\s+async\s+function\s+(?:POST|GET|PUT)|app\.(?:post|all)\s*\(|router\.post\s*\()/i.test(code) && /(openai|anthropic|generativelanguage|generateText|streamText|chat\.completions|replicate\.run|@ai-sdk)/i.test(code) && !/(getUser|getSession|auth\(|verifyToken|authorization|x-api-key|currentUser|requireAuth|getServerSession)/i.test(code)) {
    const line = findLine(/(openai|anthropic|generateText|streamText|chat\.completions|replicate)/i);
    findings.push({ id: 'UNAUTH_AI_ROUTE', severity: 'HIGH', category: 'AI Route Security', line, snippet: lines[line - 1].trim(), issue: 'Public API route invokes paid AI model without auth verification.', fix: 'Verify user auth (supabase.auth.getUser()) and enforce rate limits + max_tokens.' });
  }

  let score = Math.max(0, 100 - findings.reduce((acc, f) => acc + (f.severity === 'CRITICAL' ? 30 : f.severity === 'HIGH' ? 18 : 10), 0));
  const riskLevel = findings.some((f) => f.severity === 'CRITICAL') ? 'CRITICAL' : findings.some((f) => f.severity === 'HIGH') ? 'HIGH' : findings.length > 0 ? 'MEDIUM' : 'SAFE';
  const cursorFixPrompt = findings.length === 0
    ? `No security issues detected in ${file}.`
    : [`Fix the following security vulnerabilities in \`${file}\`:`, ...findings.map((f, idx) => `${idx + 1}. [${f.severity} - ${f.id}] Line ${f.line}: ${f.issue} Required fix: ${f.fix}`)].join('\n');

  return { filename: file, riskLevel, score, findingCount: findings.length, findings, cursorFixPrompt };
}

const OAS_HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'trace'];
const OAS_MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);

function parseOpenApiInput(raw) {
  if (!raw) throw new Error('Provide valid OpenAPI 3.x JSON in both oldSpec and newSpec');
  let obj = raw;
  if (typeof obj === 'string') {
    const trimmed = obj.trim();
    if (!trimmed) throw new Error('Provide valid OpenAPI 3.x JSON in both oldSpec and newSpec');
    try {
      obj = JSON.parse(trimmed);
      if (typeof obj === 'string') obj = JSON.parse(obj);
    } catch {
      throw new Error('Provide valid OpenAPI 3.x JSON in both oldSpec and newSpec');
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || (!obj.openapi && !obj.swagger && !obj.paths)) {
    throw new Error('Provide valid OpenAPI 3.x JSON in both oldSpec and newSpec');
  }
  return obj;
}

function resolveOasRef(spec, node, depth = 0) {
  if (!node || typeof node !== 'object' || typeof node.$ref !== 'string' || depth > 6) return node;
  if (!node.$ref.startsWith('#/')) return node;
  const parts = node.$ref.slice(2).split('/').map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
  let cur = spec;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in cur) cur = cur[part];
    else return node;
  }
  return resolveOasRef(spec, cur, depth + 1);
}

function collectOperationParams(spec, pathItem, op) {
  const map = new Map();
  const list = [
    ...(Array.isArray(pathItem?.parameters) ? pathItem.parameters : []),
    ...(Array.isArray(op?.parameters) ? op.parameters : []),
  ];
  for (const rawParam of list) {
    const p = resolveOasRef(spec, rawParam);
    if (p && typeof p === 'object' && p.name && p.in) {
      map.set(`${String(p.in).toLowerCase()}:${p.name}`, p);
    }
  }
  return map;
}

function extractJsonSchema(spec, container) {
  const resolved = resolveOasRef(spec, container);
  const content = resolved?.content;
  if (!content || typeof content !== 'object') return null;
  const mediaKey = Object.keys(content).find((k) => k.toLowerCase().includes('json'));
  if (!mediaKey) return null;
  return resolveOasRef(spec, content[mediaKey]?.schema) || null;
}

function extractSchemaInfo(spec, schema) {
  const s = resolveOasRef(spec, schema);
  const required = new Set();
  const properties = {};
  if (!s || typeof s !== 'object') return { required, properties };
  const visit = (node, depth = 0) => {
    const cur = resolveOasRef(spec, node);
    if (!cur || typeof cur !== 'object' || depth > 4) return;
    if (Array.isArray(cur.required)) for (const r of cur.required) required.add(String(r));
    if (cur.properties && typeof cur.properties === 'object') {
      for (const [k, v] of Object.entries(cur.properties)) properties[k] = resolveOasRef(spec, v);
    }
    if (Array.isArray(cur.allOf)) for (const sub of cur.allOf) visit(sub, depth + 1);
  };
  visit(s);
  return { required, properties };
}

function hasEffectiveSecurity(spec, op) {
  const sec = Array.isArray(op?.security) ? op.security : (Array.isArray(spec?.security) ? spec.security : null);
  if (!sec || sec.length === 0) return false;
  return sec.every((reqObj) => reqObj && typeof reqObj === 'object' && Object.keys(reqObj).length > 0);
}

export function auditOpenApiDiff(input = {}) {
  const oldSpec = parseOpenApiInput(input?.oldSpec);
  const newSpec = parseOpenApiInput(input?.newSpec);
  const oldPaths = oldSpec.paths && typeof oldSpec.paths === 'object' ? oldSpec.paths : {};
  const newPaths = newSpec.paths && typeof newSpec.paths === 'object' ? newSpec.paths : {};
  const findings = [];

  for (const [pathKey, oldPathItem] of Object.entries(oldPaths)) {
    if (!oldPathItem || typeof oldPathItem !== 'object') continue;
    const newPathItem = newPaths[pathKey];
    const oldMethods = OAS_HTTP_METHODS.filter((m) => oldPathItem[m] && typeof oldPathItem[m] === 'object');

    if (!newPathItem || typeof newPathItem !== 'object') {
      if (oldMethods.length === 0) {
        findings.push({
          id: 'OPENAPI_ENDPOINT_REMOVED', severity: 'CRITICAL', category: 'BREAKING',
          method: 'ALL', path: pathKey,
          message: `Path ${pathKey} was removed from newSpec.paths.`,
          remediation: `Keep ${pathKey} with deprecated: true until clients migrate to a new API version.`,
        });
      } else {
        for (const m of oldMethods) {
          findings.push({
            id: 'OPENAPI_ENDPOINT_REMOVED', severity: 'CRITICAL', category: 'BREAKING',
            method: m.toUpperCase(), path: pathKey,
            message: `Endpoint ${m.toUpperCase()} ${pathKey} was removed in newSpec.`,
            remediation: `Restore ${m.toUpperCase()} ${pathKey} with deprecated: true and sunset headers before removal.`,
          });
        }
      }
      continue;
    }

    for (const m of oldMethods) {
      const methodUpper = m.toUpperCase();
      const oldOp = oldPathItem[m];
      const newOp = newPathItem[m];
      if (!newOp || typeof newOp !== 'object') {
        findings.push({
          id: 'OPENAPI_ENDPOINT_REMOVED', severity: 'CRITICAL', category: 'BREAKING',
          method: methodUpper, path: pathKey,
          message: `HTTP operation ${methodUpper} ${pathKey} was removed in newSpec.`,
          remediation: `Restore ${methodUpper} ${pathKey} or version the breaking change under a new path prefix.`,
        });
        continue;
      }

      const oldParams = collectOperationParams(oldSpec, oldPathItem, oldOp);
      const newParams = collectOperationParams(newSpec, newPathItem, newOp);
      for (const [key, newParam] of newParams.entries()) {
        const loc = String(newParam.in).toLowerCase();
        if (!['query', 'path', 'header', 'cookie'].includes(loc)) continue;
        if (newParam.required === true) {
          const oldParam = oldParams.get(key);
          if (!oldParam || oldParam.required !== true) {
            findings.push({
              id: 'OPENAPI_REQUIRED_PARAM_ADDED', severity: 'CRITICAL', category: 'BREAKING',
              method: methodUpper, path: pathKey,
              message: `Parameter "${newParam.name}" (in: ${loc}) is now required on ${methodUpper} ${pathKey}.`,
              remediation: `Make "${newParam.name}" optional with a server-side default value to preserve existing clients.`,
            });
          }
        }
      }

      const oldBodySchema = extractSchemaInfo(oldSpec, extractJsonSchema(oldSpec, oldOp.requestBody));
      const newBodySchema = extractSchemaInfo(newSpec, extractJsonSchema(newSpec, newOp.requestBody));
      for (const reqProp of newBodySchema.required) {
        if (!oldBodySchema.required.has(reqProp)) {
          findings.push({
            id: 'OPENAPI_REQUIRED_BODY_PROP_ADDED', severity: 'HIGH', category: 'BREAKING',
            method: methodUpper, path: pathKey,
            message: `Request body property "${reqProp}" became required on ${methodUpper} ${pathKey}.`,
            remediation: `Keep "${reqProp}" optional in requestBody schema and apply a fallback default on the server.`,
          });
        }
      }

      const oldResponses = oldOp.responses && typeof oldOp.responses === 'object' ? oldOp.responses : {};
      const newResponses = newOp.responses && typeof newOp.responses === 'object' ? newOp.responses : {};
      for (const [status, oldRespRaw] of Object.entries(oldResponses)) {
        if (!/^2(?:\d\d|XX)$/i.test(status)) continue;
        if (!(status in newResponses)) {
          findings.push({
            id: 'OPENAPI_RESPONSE_STATUS_REMOVED', severity: 'HIGH', category: 'BREAKING',
            method: methodUpper, path: pathKey,
            message: `Success response status ${status} on ${methodUpper} ${pathKey} was removed.`,
            remediation: `Preserve ${status} response contract on ${methodUpper} ${pathKey}.`,
          });
          continue;
        }
        const oldRespInfo = extractSchemaInfo(oldSpec, extractJsonSchema(oldSpec, oldRespRaw));
        const newRespInfo = extractSchemaInfo(newSpec, extractJsonSchema(newSpec, newResponses[status]));
        for (const [propName, oldPropSchema] of Object.entries(oldRespInfo.properties)) {
          const wasRequired = oldRespInfo.required.size === 0 || oldRespInfo.required.has(propName);
          const newPropSchema = newRespInfo.properties[propName];
          if (!newPropSchema && wasRequired) {
            findings.push({
              id: 'OPENAPI_RESPONSE_STATUS_REMOVED', severity: 'HIGH', category: 'BREAKING',
              method: methodUpper, path: pathKey,
              message: `Response ${status} property "${propName}" was removed on ${methodUpper} ${pathKey}.`,
              remediation: `Keep returning "${propName}" in ${status} responses to avoid breaking client deserializers.`,
            });
          } else if (newPropSchema && oldRespInfo.required.has(propName) && !newRespInfo.required.has(propName)) {
            findings.push({
              id: 'OPENAPI_RESPONSE_STATUS_REMOVED', severity: 'HIGH', category: 'BREAKING',
              method: methodUpper, path: pathKey,
              message: `Response ${status} required property "${propName}" became optional/nullable on ${methodUpper} ${pathKey}.`,
              remediation: `Keep "${propName}" guaranteed in the ${status} response required list.`,
            });
          } else if (newPropSchema && oldPropSchema?.type && newPropSchema?.type && oldPropSchema.type !== newPropSchema.type) {
            findings.push({
              id: 'OPENAPI_RESPONSE_STATUS_REMOVED', severity: 'HIGH', category: 'BREAKING',
              method: methodUpper, path: pathKey,
              message: `Response ${status} property "${propName}" changed type from "${oldPropSchema.type}" to "${newPropSchema.type}" on ${methodUpper} ${pathKey}.`,
              remediation: `Introduce a new property instead of changing "${propName}" type in place.`,
            });
          }
        }
      }
    }
  }

  for (const [pathKey, newPathItem] of Object.entries(newPaths)) {
    if (!newPathItem || typeof newPathItem !== 'object') continue;
    const oldPathItem = oldPaths[pathKey];
    for (const m of OAS_HTTP_METHODS) {
      const newOp = newPathItem[m];
      if (!newOp || typeof newOp !== 'object') continue;
      const methodUpper = m.toUpperCase();
      const oldOp = oldPathItem && typeof oldPathItem === 'object' ? oldPathItem[m] : null;
      const hadAuth = oldOp && typeof oldOp === 'object' ? hasEffectiveSecurity(oldSpec, oldOp) : false;
      const hasAuth = hasEffectiveSecurity(newSpec, newOp);

      if (hadAuth && !hasAuth) {
        findings.push({
          id: 'OPENAPI_AUTH_REMOVED_OR_MISSING', severity: 'HIGH', category: 'SECURITY',
          method: methodUpper, path: pathKey,
          message: `Authentication scheme was removed on ${methodUpper} ${pathKey} (previously protected in oldSpec).`,
          remediation: `Restore security requirement (e.g. bearerAuth/apiKey) on ${methodUpper} ${pathKey} or globally.`,
        });
      } else if (OAS_MUTATING_METHODS.has(m) && !hasAuth) {
        findings.push({
          id: 'OPENAPI_AUTH_REMOVED_OR_MISSING', severity: 'HIGH', category: 'SECURITY',
          method: methodUpper, path: pathKey,
          message: `State-mutating operation ${methodUpper} ${pathKey} has no effective security scheme.`,
          remediation: `Define components.securitySchemes and attach a non-empty security requirement to ${methodUpper} ${pathKey}.`,
        });
      }
    }
  }

  const servers = Array.isArray(newSpec.servers) ? newSpec.servers : [];
  for (const srv of servers) {
    const urlStr = String(srv?.url ?? '').trim();
    if (!urlStr) continue;
    const isWildcard = urlStr.includes('*');
    const isPlainHttp = /^http:\/\//i.test(urlStr) && !/^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(?:[:/]|$)/i.test(urlStr);
    if (isWildcard || isPlainHttp) {
      findings.push({
        id: 'OPENAPI_INSECURE_SERVER_URL', severity: 'MEDIUM', category: 'SECURITY',
        method: 'SERVER', path: urlStr,
        message: isPlainHttp
          ? `Server URL "${urlStr}" uses unencrypted http:// on a non-localhost host.`
          : `Server URL "${urlStr}" contains a wildcard host (*).`,
        remediation: 'Use an explicit https:// production hostname in servers[].url.',
      });
    }
  }

  const breakingCount = findings.filter((f) => f.category === 'BREAKING').length;
  const securityCount = findings.filter((f) => f.category === 'SECURITY').length;
  const riskLevel = findings.some((f) => f.severity === 'CRITICAL')
    ? 'CRITICAL'
    : findings.some((f) => f.severity === 'HIGH')
      ? 'HIGH'
      : findings.length > 0
        ? 'MEDIUM'
        : 'SAFE';
  const summary = findings.length === 0
    ? 'No breaking contract changes or API security flaws detected (SAFE).'
    : `Detected ${breakingCount} breaking change(s) and ${securityCount} security issue(s) (${riskLevel} risk).`;
  const ciGateCommand = 'uses: leijiexuray-art/openapi-breaking-diff-gate-action@v1 # fail-on: HIGH';

  return {
    riskLevel,
    breakingCount,
    securityCount,
    findingCount: findings.length,
    findings,
    summary,
    ciGateCommand,
  };
}

function decodeXmlEntities(s) {
  return String(s)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseXmlAttrs(attrStr) {
  const attrs = {};
  if (!attrStr) return attrs;
  for (const m of attrStr.matchAll(/([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    const key = m[1].includes(':') ? m[1].split(':').pop() : m[1];
    attrs[key] = decodeXmlEntities(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

function isValidCalendarDate(yStr, mStr, dStr) {
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isInteger(y) || y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function parseOptionalAmount(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(String(raw).trim());
  return Number.isFinite(n) ? round2(n) : NaN;
}

function parseXmlDocument(rawXml) {
  if (typeof rawXml !== 'string' || !rawXml.trim()) {
    throw new Error('Provide a non-empty XML string in "xml"');
  }
  const cleaned = rawXml
    .replace(/^\uFEFF/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, inner) => inner.replace(/</g, '&lt;').replace(/>/g, '&gt;'))
    .trim();

  if (!/^<[A-Za-z_][\w.:-]*[\s>/]/.test(cleaned)) {
    throw new Error('Provide valid XML in "xml"');
  }

  const tagRe = /<(\/?)([A-Za-z_][\w.:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  const stack = [];
  const nodes = [];
  let rootLocal = null;
  let lastIdx = 0;
  let match;

  while ((match = tagRe.exec(cleaned)) !== null) {
    const [fullMatch, slash, rawName, rest] = match;
    const isClose = slash === '/';
    const isSelfClose = !isClose && /\/\s*$/.test(rest);
    const attrPart = isSelfClose ? rest.replace(/\/\s*$/, '') : rest;
    const local = rawName.includes(':') ? rawName.split(':').pop() : rawName;

    if (stack.length > 0 && match.index > lastIdx) {
      stack[stack.length - 1].textChunks.push(cleaned.slice(lastIdx, match.index));
    }
    lastIdx = match.index + fullMatch.length;

    if (!isClose) {
      if (!rootLocal) rootLocal = local;
      const node = {
        local,
        attrs: parseXmlAttrs(attrPart),
        path: stack.length ? `${stack[stack.length - 1].path}/${local}` : local,
        textChunks: [],
        children: [],
        text: '',
      };
      if (stack.length > 0) stack[stack.length - 1].children.push(node);
      nodes.push(node);
      if (!isSelfClose) stack.push(node);
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].local === local) {
          stack[i].text = decodeXmlEntities(stack[i].textChunks.join('')).trim();
          stack.length = i;
          break;
        }
      }
    }
  }

  const firstExact = (p) => nodes.find((n) => n.path === p);
  const firstEnding = (suffix) => nodes.find((n) => n.path.endsWith(suffix));
  return { rootLocal, nodes, firstExact, firstEnding };
}

export function validateEuEInvoice(input = {}) {
  const rawXml = typeof input === 'string' ? input : input?.xml;
  const { rootLocal, nodes, firstExact, firstEnding } = parseXmlDocument(rawXml);

  const findings = [];
  const syntax = rootLocal === 'Invoice' ? 'UBL_2_1' : rootLocal === 'CrossIndustryInvoice' ? 'CII_FACTURX' : 'UNKNOWN';

  if (syntax === 'UNKNOWN') {
    findings.push({
      id: 'EN16931_FORMAT_UNRECOGNIZED', severity: 'CRITICAL', rule: 'EN 16931 Syntax',
      message: `Unrecognized root element <${rootLocal || 'unknown'}>. Expected UBL 2.1 <Invoice> or UN/CEFACT CII <rsm:CrossIndustryInvoice>.`,
      fix: 'Export the e-invoice as Peppol BIS Billing 3.0 / XRechnung UBL 2.1 (<Invoice>) or Factur-X 1.0 / ZUGFeRD 2.x CII (<rsm:CrossIndustryInvoice>).',
    });
    return {
      valid: false,
      riskLevel: 'CRITICAL',
      syntax: 'UNKNOWN',
      invoiceId: null,
      currency: null,
      totals: { lineTotal: null, taxExclusive: null, taxAmount: null, taxInclusive: null },
      errorCount: 1,
      warningCount: 0,
      findings,
      summary: 'Invalid e-invoice XML: unrecognized EN 16931 root syntax.',
    };
  }

  const VAT_RE = /^[A-Z]{2}[A-Z0-9]{2,12}$/;

  let invoiceId = null;
  let currency = null;
  let lineTotal = null;
  let taxExclusive = null;
  let taxAmount = null;
  let taxInclusive = null;

  if (syntax === 'UBL_2_1') {
    invoiceId = firstExact('Invoice/ID')?.text || null;
    if (!invoiceId) {
      findings.push({
        id: 'BT_01_INVOICE_ID_MISSING', severity: 'CRITICAL', rule: 'BT-1 / BR-02',
        message: 'Missing mandatory Invoice number (<cbc:ID> under <Invoice>).',
        fix: 'Add a non-empty <cbc:ID>INV-2026-0001</cbc:ID> element directly inside <Invoice>.',
      });
    }

    const issueDate = firstExact('Invoice/IssueDate')?.text || '';
    const dm = issueDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dm || !isValidCalendarDate(dm[1], dm[2], dm[3])) {
      findings.push({
        id: 'BT_02_ISSUE_DATE_INVALID', severity: 'CRITICAL', rule: 'BT-2 / BR-03',
        message: `Invalid or missing <cbc:IssueDate> "${issueDate || ''}" (must be YYYY-MM-DD).`,
        fix: 'Provide a valid ISO calendar date in <cbc:IssueDate>YYYY-MM-DD</cbc:IssueDate>.',
      });
    }

    const rawCurr = firstExact('Invoice/DocumentCurrencyCode')?.text || '';
    currency = rawCurr || null;
    if (!/^[A-Z]{3}$/.test(rawCurr)) {
      findings.push({
        id: 'BT_05_CURRENCY_INVALID', severity: 'HIGH', rule: 'BT-5 / BR-05',
        message: `Invalid or missing <cbc:DocumentCurrencyCode> "${rawCurr}" (must be 3-letter ISO 4217 code such as EUR).`,
        fix: 'Set <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode> using an uppercase 3-letter ISO 4217 currency code.',
      });
    }

    const customizationId = firstExact('Invoice/CustomizationID')?.text || '';
    const profileId = firstExact('Invoice/ProfileID')?.text || '';
    if (!customizationId && !profileId) {
      findings.push({
        id: 'BT_24_PROFILE_ID_MISSING', severity: 'MEDIUM', rule: 'BT-24 / BR-01',
        message: 'Missing EN 16931 specification/profile identifier (<cbc:CustomizationID> / <cbc:ProfileID>).',
        fix: 'Add <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID> and <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>.',
      });
    }

    const supplierTaxSchemes = nodes.filter((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.local === 'PartyTaxScheme');
    let sellerVat = '';
    for (const pts of supplierTaxSchemes) {
      const cid = pts.children.find((c) => c.local === 'CompanyID')?.text || '';
      const tsNode = pts.children.find((c) => c.local === 'TaxScheme');
      const schemeId = (tsNode?.children.find((c) => c.local === 'ID')?.text || '').toUpperCase();
      if (schemeId === 'VAT' || schemeId === 'VA') {
        sellerVat = cid;
        break;
      }
      if (!schemeId && !sellerVat) sellerVat = cid;
    }
    if (!VAT_RE.test(sellerVat)) {
      findings.push({
        id: 'BT_31_SELLER_VAT_INVALID', severity: 'HIGH', rule: 'BT-31',
        message: `Seller VAT identifier "${sellerVat}" is missing or does not match EU VAT format (^[A-Z]{2}[A-Z0-9]{2,12}$).`,
        fix: 'Include <cac:PartyTaxScheme><cbc:CompanyID>DE123456789</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme> under AccountingSupplierParty.',
      });
    }

    const sellerName =
      nodes.find((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.path.endsWith('/PartyLegalEntity/RegistrationName') && n.text)?.text ||
      nodes.find((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.path.endsWith('/PartyName/Name') && n.text)?.text || '';
    const buyerName =
      nodes.find((n) => n.path.startsWith('Invoice/AccountingCustomerParty/') && n.path.endsWith('/PartyLegalEntity/RegistrationName') && n.text)?.text ||
      nodes.find((n) => n.path.startsWith('Invoice/AccountingCustomerParty/') && n.path.endsWith('/PartyName/Name') && n.text)?.text || '';
    if (!sellerName || !buyerName) {
      findings.push({
        id: 'BT_27_44_PARTY_NAMES_MISSING', severity: 'HIGH', rule: 'BT-27 / BT-44',
        message: `Missing mandatory ${!sellerName && !buyerName ? 'Seller and Buyer names' : !sellerName ? 'Seller name (BT-27)' : 'Buyer name (BT-44)'}.`,
        fix: 'Provide <cac:PartyLegalEntity><cbc:RegistrationName>...</cbc:RegistrationName></cac:PartyLegalEntity> for both AccountingSupplierParty and AccountingCustomerParty.',
      });
    }

    lineTotal = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/LineExtensionAmount')?.text);
    taxExclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxExclusiveAmount')?.text);
    taxInclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxInclusiveAmount')?.text);
    const taxAmountNodes = nodes.filter((n) => n.path === 'Invoice/TaxTotal/TaxAmount');
    const chosenTaxNode = (currency && taxAmountNodes.find((n) => n.attrs.currencyID === currency)) || taxAmountNodes[0];
    taxAmount = parseOptionalAmount(chosenTaxNode?.text);

    const lineCount = nodes.filter((n) => n.path === 'Invoice/InvoiceLine').length;
    if (lineCount === 0) {
      findings.push({
        id: 'BR_25_NO_INVOICE_LINES', severity: 'CRITICAL', rule: 'BR-16 / BR-25',
        message: 'Invoice contains zero <cac:InvoiceLine> elements (at least one line item is mandatory).',
        fix: 'Add at least one <cac:InvoiceLine> with ID, InvoicedQuantity, LineExtensionAmount, and Item.',
      });
    }
  } else {
    invoiceId = firstExact('CrossIndustryInvoice/ExchangedDocument/ID')?.text || null;
    if (!invoiceId) {
      findings.push({
        id: 'BT_01_INVOICE_ID_MISSING', severity: 'CRITICAL', rule: 'BT-1 / BR-02',
        message: 'Missing mandatory Invoice number (<rsm:ExchangedDocument>/<ram:ID>).',
        fix: 'Add <ram:ID>INV-2026-0001</ram:ID> inside <rsm:ExchangedDocument>.',
      });
    }

    const dtNode = firstEnding('/ExchangedDocument/IssueDateTime/DateTimeString');
    const dtVal = dtNode?.text || '';
    const dtFmt = dtNode?.attrs?.format || '';
    const dm = dtVal.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (dtFmt !== '102' || !dm || !isValidCalendarDate(dm[1], dm[2], dm[3])) {
      findings.push({
        id: 'BT_02_ISSUE_DATE_INVALID', severity: 'CRITICAL', rule: 'BT-2 / BR-03',
        message: `Invalid or missing CII issue date "${dtVal}" (format="${dtFmt}"). Must be YYYYMMDD with format="102".`,
        fix: 'Use <ram:IssueDateTime><udt:DateTimeString format="102">YYYYMMDD</udt:DateTimeString></ram:IssueDateTime>.',
      });
    }

    const rawCurr = firstEnding('/ApplicableHeaderTradeSettlement/InvoiceCurrencyCode')?.text || '';
    currency = rawCurr || null;
    if (!/^[A-Z]{3}$/.test(rawCurr)) {
      findings.push({
        id: 'BT_05_CURRENCY_INVALID', severity: 'HIGH', rule: 'BT-5 / BR-05',
        message: `Invalid or missing <ram:InvoiceCurrencyCode> "${rawCurr}" (must be 3-letter ISO 4217 code such as EUR).`,
        fix: 'Add <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode> inside <ram:ApplicableHeaderTradeSettlement>.',
      });
    }

    const guidelineId = firstEnding('/GuidelineSpecifiedDocumentContextParameter/ID')?.text || '';
    if (!guidelineId) {
      findings.push({
        id: 'BT_24_PROFILE_ID_MISSING', severity: 'MEDIUM', rule: 'BT-24 / BR-01',
        message: 'Missing Factur-X / EN 16931 guideline ID (<ram:GuidelineSpecifiedDocumentContextParameter>/<ram:ID>).',
        fix: 'Add <ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter>.',
      });
    }

    const taxRegs = nodes.filter((n) => n.path.includes('/SellerTradeParty/') && n.local === 'SpecifiedTaxRegistration');
    let sellerVat = '';
    for (const reg of taxRegs) {
      const idNode = reg.children.find((c) => c.local === 'ID');
      const val = idNode?.text || '';
      const scheme = (idNode?.attrs?.schemeID || '').toUpperCase();
      if (scheme === 'VA' || scheme === 'VAT') {
        sellerVat = val;
        break;
      }
      if (!scheme && !sellerVat) sellerVat = val;
    }
    if (!VAT_RE.test(sellerVat)) {
      findings.push({
        id: 'BT_31_SELLER_VAT_INVALID', severity: 'HIGH', rule: 'BT-31',
        message: `Seller VAT identifier "${sellerVat}" is missing or does not match EU VAT format (^[A-Z]{2}[A-Z0-9]{2,12}$).`,
        fix: 'Add <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR12345678901</ram:ID></ram:SpecifiedTaxRegistration> inside <ram:SellerTradeParty>.',
      });
    }

    const sellerName = firstEnding('/SellerTradeParty/Name')?.text || '';
    const buyerName = firstEnding('/BuyerTradeParty/Name')?.text || '';
    if (!sellerName || !buyerName) {
      findings.push({
        id: 'BT_27_44_PARTY_NAMES_MISSING', severity: 'HIGH', rule: 'BT-27 / BT-44',
        message: `Missing mandatory ${!sellerName && !buyerName ? 'Seller and Buyer names' : !sellerName ? 'Seller name (BT-27)' : 'Buyer name (BT-44)'}.`,
        fix: 'Provide <ram:Name>...</ram:Name> in both <ram:SellerTradeParty> and <ram:BuyerTradeParty>.',
      });
    }

    lineTotal = parseOptionalAmount(firstEnding('/SpecifiedTradeSettlementHeaderMonetarySummation/LineTotalAmount')?.text);
    taxExclusive = parseOptionalAmount(firstEnding('/SpecifiedTradeSettlementHeaderMonetarySummation/TaxBasisTotalAmount')?.text);
    taxInclusive = parseOptionalAmount(firstEnding('/SpecifiedTradeSettlementHeaderMonetarySummation/GrandTotalAmount')?.text);
    const taxAmountNodes = nodes.filter((n) => n.path.endsWith('/SpecifiedTradeSettlementHeaderMonetarySummation/TaxTotalAmount'));
    const chosenTaxNode = (currency && taxAmountNodes.find((n) => n.attrs.currencyID === currency)) || taxAmountNodes[0];
    taxAmount = parseOptionalAmount(chosenTaxNode?.text);

    const lineCount = nodes.filter((n) => n.path.endsWith('/IncludedSupplyChainTradeLineItem')).length;
    if (lineCount === 0) {
      findings.push({
        id: 'BR_25_NO_INVOICE_LINES', severity: 'CRITICAL', rule: 'BR-16 / BR-25',
        message: 'Invoice contains zero <ram:IncludedSupplyChainTradeLineItem> elements.',
        fix: 'Include at least one <ram:IncludedSupplyChainTradeLineItem> inside <rsm:SupplyChainTradeTransaction>.',
      });
    }
  }

  if (taxExclusive !== null && taxInclusive !== null) {
    const effectiveTax = taxAmount ?? 0;
    const expectedInclusive = round2(taxExclusive + effectiveTax);
    const hasAllowanceOrCharge = nodes.some((n) =>
      n.local === 'AllowanceTotalAmount' || n.local === 'ChargeTotalAmount' ||
      n.path === 'Invoice/AllowanceCharge' || n.path.endsWith('/ApplicableHeaderTradeSettlement/SpecifiedTradeAllowanceCharge')
    );
    const lineMismatch = !hasAllowanceOrCharge && lineTotal !== null && (Number.isNaN(lineTotal) || Math.abs(lineTotal - taxExclusive) > 0.02);
    if (
      Number.isNaN(taxExclusive) ||
      Number.isNaN(effectiveTax) ||
      Number.isNaN(taxInclusive) ||
      Math.abs(expectedInclusive - taxInclusive) > 0.02 ||
      lineMismatch
    ) {
      findings.push({
        id: 'BR_CO_15_TOTALS_MISMATCH', severity: 'CRITICAL', rule: 'BR-CO-15 / BR-CO-13',
        message: lineMismatch && Math.abs(expectedInclusive - taxInclusive) <= 0.02
          ? `Line total (${lineTotal}) does not match tax-exclusive total (${taxExclusive}) with no document-level allowances/charges.`
          : `Monetary total mismatch: taxExclusive (${taxExclusive}) + taxAmount (${effectiveTax}) = ${expectedInclusive}, but taxInclusive is ${taxInclusive}.`,
        fix: 'Recalculate header totals so TaxInclusiveAmount / GrandTotalAmount equals TaxExclusiveAmount / TaxBasisTotalAmount + TaxAmount within ±0.02.',
      });
    }
  }

  const errorCount = findings.filter((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH').length;
  const warningCount = findings.filter((f) => f.severity !== 'CRITICAL' && f.severity !== 'HIGH').length;
  const riskLevel = findings.some((f) => f.severity === 'CRITICAL')
    ? 'CRITICAL'
    : findings.some((f) => f.severity === 'HIGH')
      ? 'HIGH'
      : findings.length > 0
        ? 'MEDIUM'
        : 'SAFE';
  const valid = errorCount === 0;
  const cleanNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

  return {
    valid,
    riskLevel,
    syntax,
    invoiceId,
    currency,
    totals: {
      lineTotal: cleanNum(lineTotal),
      taxExclusive: cleanNum(taxExclusive),
      taxAmount: cleanNum(taxAmount),
      taxInclusive: cleanNum(taxInclusive),
    },
    errorCount,
    warningCount,
    findings,
    summary: valid && warningCount === 0
      ? `Valid EN 16931 ${syntax === 'UBL_2_1' ? 'UBL 2.1 (Peppol/XRechnung)' : 'UN/CEFACT CII (Factur-X/ZUGFeRD)'} e-invoice.`
      : `Detected ${errorCount} error(s) and ${warningCount} warning(s) in ${syntax} e-invoice (${riskLevel} risk).`,
  };
}

function sanitizeDatevText(str, maxLen = 60) {
  return String(str || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/"/g, '')
    .replace(/;/g, ',')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
    .trim();
}

function mapVatToDatevBuSchluessel(vatRatePct) {
  if (typeof vatRatePct !== 'number' || !Number.isFinite(vatRatePct)) return '';
  if (Math.abs(vatRatePct - 19) <= 0.5) return '9';
  if (Math.abs(vatRatePct - 7) <= 0.5) return '8';
  if (Math.abs(vatRatePct) < 0.01) return '0';
  return '';
}

export function convertEInvoiceToDatevCsv(input = {}) {
  const opts = typeof input === 'string' ? { xml: input } : (input || {});
  const { rootLocal, nodes, firstExact, firstEnding } = parseXmlDocument(opts.xml);

  const isUbl = rootLocal === 'Invoice' || rootLocal === 'CreditNote';
  const isCii = rootLocal === 'CrossIndustryInvoice';
  const format = isUbl ? 'UBL_2_1' : isCii ? 'CII_ZUGFERD' : 'UNKNOWN';

  if (format === 'UNKNOWN') {
    return {
      valid: false,
      format: 'UNKNOWN',
      errors: [`Unrecognized XML root <${rootLocal || 'unknown'}>. Expected UBL 2.1 <Invoice>/<CreditNote> or ZUGFeRD/CII <CrossIndustryInvoice>.`],
      warnings: [],
      summary: 'Cannot convert to DATEV CSV: unrecognized EN 16931 e-invoice XML root.',
      bookingRow: null,
      datevExtfCsv: null,
    };
  }

  let invoiceId = '';
  let isoDate = '';
  let belegdatum = '';
  let yearStr = '2026';
  let currency = 'EUR';
  let sellerName = '';
  let buyerName = '';
  let sellerVat = '';
  let netAmount = null;
  let taxAmount = null;
  let grossAmount = null;
  let vatRatePct = null;

  if (isUbl) {
    const r = rootLocal;
    invoiceId = firstExact(`${r}/ID`)?.text || '';
    const rawDate = firstExact(`${r}/IssueDate`)?.text || '';
    const dm = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dm && isValidCalendarDate(dm[1], dm[2], dm[3])) {
      yearStr = dm[1];
      isoDate = rawDate;
      belegdatum = `${dm[3]}${dm[2]}`;
    }
    currency = (firstExact(`${r}/DocumentCurrencyCode`)?.text || 'EUR').trim().toUpperCase();
    sellerName =
      nodes.find((n) => n.path.startsWith(`${r}/AccountingSupplierParty/`) && n.path.endsWith('/PartyLegalEntity/RegistrationName') && n.text)?.text ||
      nodes.find((n) => n.path.startsWith(`${r}/AccountingSupplierParty/`) && n.path.endsWith('/PartyName/Name') && n.text)?.text || '';
    buyerName =
      nodes.find((n) => n.path.startsWith(`${r}/AccountingCustomerParty/`) && n.path.endsWith('/PartyLegalEntity/RegistrationName') && n.text)?.text ||
      nodes.find((n) => n.path.startsWith(`${r}/AccountingCustomerParty/`) && n.path.endsWith('/PartyName/Name') && n.text)?.text || '';
    sellerVat =
      nodes.find((n) => n.path.startsWith(`${r}/AccountingSupplierParty/`) && n.path.endsWith('/PartyTaxScheme/CompanyID') && n.text)?.text || '';

    netAmount = parseOptionalAmount(firstExact(`${r}/LegalMonetaryTotal/TaxExclusiveAmount`)?.text);
    const grossRaw = firstExact(`${r}/LegalMonetaryTotal/TaxInclusiveAmount`)?.text ?? firstExact(`${r}/LegalMonetaryTotal/PayableAmount`)?.text;
    grossAmount = parseOptionalAmount(grossRaw);
    const taxNodes = nodes.filter((n) => n.path === `${r}/TaxTotal/TaxAmount`);
    const chosenTax = taxNodes.find((n) => n.attrs.currencyID === currency) || taxNodes[0];
    taxAmount = parseOptionalAmount(chosenTax?.text);

    const pctNode =
      nodes.find((n) => n.path === `${r}/TaxTotal/TaxSubtotal/TaxCategory/Percent` && n.text) ||
      nodes.find((n) => n.path === `${r}/TaxTotal/TaxSubtotal/Percent` && n.text) ||
      nodes.find((n) => n.path.endsWith('/ClassifiedTaxCategory/Percent') && n.text);
    if (pctNode) {
      const p = Number(pctNode.text.trim());
      if (Number.isFinite(p)) vatRatePct = round2(p);
    }
  } else {
    invoiceId = firstExact('CrossIndustryInvoice/ExchangedDocument/ID')?.text || '';
    const dtVal = firstEnding('/ExchangedDocument/IssueDateTime/DateTimeString')?.text || '';
    const dm8 = dtVal.match(/^(\d{4})(\d{2})(\d{2})$/);
    const dmIso = dtVal.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const dm = dm8 || dmIso;
    if (dm && isValidCalendarDate(dm[1], dm[2], dm[3])) {
      yearStr = dm[1];
      isoDate = `${dm[1]}-${dm[2]}-${dm[3]}`;
      belegdatum = `${dm[3]}${dm[2]}`;
    }
    currency = (firstEnding('/ApplicableHeaderTradeSettlement/InvoiceCurrencyCode')?.text || 'EUR').trim().toUpperCase();
    sellerName = firstEnding('/SellerTradeParty/Name')?.text || '';
    buyerName = firstEnding('/BuyerTradeParty/Name')?.text || '';
    sellerVat = nodes.find((n) => n.path.includes('/SellerTradeParty/') && n.path.endsWith('/SpecifiedTaxRegistration/ID') && n.text)?.text || '';

    netAmount = parseOptionalAmount(firstEnding('/SpecifiedTradeSettlementHeaderMonetarySummation/TaxBasisTotalAmount')?.text);
    const grossRaw =
      firstEnding('/SpecifiedTradeSettlementHeaderMonetarySummation/GrandTotalAmount')?.text ??
      firstEnding('/SpecifiedTradeSettlementHeaderMonetarySummation/DuePayableAmount')?.text;
    grossAmount = parseOptionalAmount(grossRaw);
    const taxNodes = nodes.filter((n) => n.path.endsWith('/SpecifiedTradeSettlementHeaderMonetarySummation/TaxTotalAmount'));
    const chosenTax = taxNodes.find((n) => n.attrs.currencyID === currency) || taxNodes[0];
    taxAmount = parseOptionalAmount(chosenTax?.text);

    const pctNode = nodes.find((n) => n.path.endsWith('/ApplicableTradeTax/RateApplicablePercent') && n.text);
    if (pctNode) {
      const p = Number(pctNode.text.trim());
      if (Number.isFinite(p)) vatRatePct = round2(p);
    }
  }

  if (vatRatePct === null && typeof netAmount === 'number' && Number.isFinite(netAmount) && netAmount > 0 && typeof taxAmount === 'number' && Number.isFinite(taxAmount)) {
    vatRatePct = round2((taxAmount / netAmount) * 100);
  }

  const errors = [];
  const warnings = [];
  if (!invoiceId) errors.push('Missing invoice ID (Belegfeld 1).');
  if (!belegdatum) errors.push('Missing or invalid invoice issue date (Belegdatum DDMM).');
  if (grossAmount === null || Number.isNaN(grossAmount)) errors.push('Missing or non-numeric gross invoice amount (Umsatz).');
  if (!/^[A-Z]{3}$/.test(currency)) errors.push(`Invalid 3-letter ISO currency code "${currency}".`);

  if (typeof netAmount === 'number' && typeof taxAmount === 'number' && typeof grossAmount === 'number' &&
      Number.isFinite(netAmount) && Number.isFinite(taxAmount) && Number.isFinite(grossAmount) &&
      Math.abs(round2(netAmount + taxAmount) - grossAmount) > 0.02) {
    warnings.push(`BR-CO-15 rounding warning: net (${netAmount}) + tax (${taxAmount}) != gross (${grossAmount}).`);
  }
  if (currency !== 'EUR') {
    warnings.push(`Foreign currency ${currency} detected; confirm FX exchange rate (Kurs) in DATEV Rechnungswesen.`);
  }

  const defaultKonto = String(opts.bookingType || '').toLowerCase() === 'expense'
    ? '3400'
    : String(opts.chart || '').toUpperCase() === 'SKR04'
      ? '4400'
      : '8400';
  const konto = sanitizeDatevText(opts.konto || defaultKonto, 9).replace(/\D/g, '') || defaultKonto;
  const gegenkonto = sanitizeDatevText(opts.gegenkonto || '70000', 9).replace(/\D/g, '') || '70000';
  const beraterNr = String(opts.beraterNr || '1001').replace(/\D/g, '') || '1001';
  const mandantenNr = String(opts.mandantenNr || '10001').replace(/\D/g, '') || '10001';
  const buSchluessel = mapVatToDatevBuSchluessel(vatRatePct);
  if (!buSchluessel && vatRatePct !== null) {
    warnings.push(`Non-standard German VAT rate (${vatRatePct}%) has no automatic DATEV BU-Schlüssel (8/9/0); review tax key manually.`);
  }

  const isCredit = rootLocal === 'CreditNote' || (typeof grossAmount === 'number' && grossAmount < 0);
  const sollHaben = opts.sollHaben === 'H' || isCredit ? 'H' : 'S';
  const cleanGross = typeof grossAmount === 'number' && Number.isFinite(grossAmount) ? Math.abs(grossAmount) : 0;
  const umsatz = cleanGross.toFixed(2).replace('.', ',');
  const belegfeld1 = sanitizeDatevText(invoiceId, 36);
  const rawPartyText = sellerName && buyerName ? `${sellerName} - ${buyerName}` : (sellerName || buyerName || belegfeld1 || 'E-Rechnung');
  const buchungstext = sanitizeDatevText(rawPartyText, 60);

  const wjBeginn = `${yearStr}0101`;
  const ymdCompact = isoDate ? isoDate.replace(/-/g, '') : `${yearStr}1231`;
  const createdTs = `${ymdCompact}120000000`;

  const extfHeader = `EXTF;700;21;"Buchungsstapel";13;${createdTs};;"PG";"";"";${beraterNr};${mandantenNr};${wjBeginn};4;${ymdCompact};${ymdCompact};"PriceGate E-Rechnung";"";1;0;0;"${currency}";;"";;;"";;;"";""`;
  const colHeader = 'Umsatz (ohne Soll/Haben-Kz);Soll/Haben-Kennzeichen;WKZ Umsatz;Kurs;Basis-Umsatz;WKZ Basis-Umsatz;Konto;Gegenkonto (ohne BU-Schlüssel);BU-Schlüssel;Belegdatum;Belegfeld 1;Belegfeld 2;Skonto;Buchungstext';
  const dataRow = `${umsatz};"${sollHaben}";"${currency}";;;;${konto};${gegenkonto};${buSchluessel};${belegdatum};"${belegfeld1}";"";;"${buchungstext}"`;

  const valid = errors.length === 0;
  const bookingRow = {
    umsatz,
    sollHaben,
    wkz: currency,
    konto,
    gegenkonto,
    buSchluessel,
    belegdatum,
    isoDate: isoDate || null,
    belegfeld1,
    buchungstext,
    grossAmount: typeof grossAmount === 'number' && Number.isFinite(grossAmount) ? grossAmount : null,
    netAmount: typeof netAmount === 'number' && Number.isFinite(netAmount) ? netAmount : null,
    taxAmount: typeof taxAmount === 'number' && Number.isFinite(taxAmount) ? taxAmount : null,
    vatRatePct,
    sellerName: sellerName || null,
    buyerName: buyerName || null,
    sellerVat: sellerVat || null,
  };

  return {
    valid,
    format,
    errors,
    warnings,
    summary: valid
      ? `Converted ${format === 'UBL_2_1' ? 'XRechnung/UBL 2.1' : 'ZUGFeRD/CII'} invoice ${belegfeld1} (${umsatz} ${currency}, BU-Schlüssel ${buSchluessel || 'none'}) to DATEV EXTF 700 Buchungsstapel CSV.`
      : `DATEV conversion failed with ${errors.length} error(s): ${errors.join(' ')}`,
    bookingRow,
    datevExtfCsv: valid ? [extfHeader, colHeader, dataRow].join('\r\n') : null,
  };
}

export function validatePolishNip(rawNip) {
  const cleaned = String(rawNip || '').trim().toUpperCase().replace(/^PL\s*/, '').replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(cleaned) || /^0{10}$/.test(cleaned)) {
    return { valid: false, normalized: cleaned, expectedCheckDigit: null, reason: 'Polish NIP must contain exactly 10 digits.' };
  }
  const weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(cleaned[i]) * weights[i];
  const rem = sum % 11;
  if (rem === 10) {
    return { valid: false, normalized: cleaned, expectedCheckDigit: null, reason: 'Invalid NIP: Modulo-11 remainder is 10.' };
  }
  const actual = Number(cleaned[9]);
  const valid = rem === actual;
  return {
    valid,
    normalized: cleaned,
    expectedCheckDigit: rem,
    reason: valid ? 'Valid 10-digit Polish NIP (Modulo-11 passed).' : `Invalid NIP check digit: expected ${rem}, got ${actual}.`,
  };
}

export function validateJapanTNumber(rawT) {
  const cleaned = String(rawT || '').trim().toUpperCase().replace(/[\s-]/g, '');
  const m = cleaned.match(/^T([1-9])(\d{12})$/);
  if (!m) {
    return {
      valid: false,
      normalized: cleaned,
      checkDigit: null,
      expectedCheckDigit: null,
      reason: 'Japan Qualified Invoice T-Number must start with "T" followed by 13 digits (first digit 1-9).',
    };
  }
  const checkDigit = Number(m[1]);
  const base = m[2];
  let sum = 0;
  for (let n = 1; n <= 12; n++) {
    const digitFromRight = Number(base[12 - n]);
    const weight = n % 2 === 1 ? 1 : 2;
    sum += digitFromRight * weight;
  }
  const expectedCheckDigit = 9 - (sum % 9);
  const valid = checkDigit === expectedCheckDigit;
  return {
    valid,
    normalized: `T${m[1]}${base}`,
    checkDigit,
    expectedCheckDigit,
    reason: valid
      ? 'Valid Japan Qualified Invoice T-Number (NTA Modulo-9 passed).'
      : `Invalid Japan T-Number Modulo-9 check digit: expected ${expectedCheckDigit}, got ${checkDigit}.`,
  };
}

function passesLuhnMod10(digits) {
  if (!/^\d+$/.test(digits) || /^0+$/.test(digits)) return false;
  let sum = 0;
  let doubleDigit = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (doubleDigit) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

export function validateFrenchSirenSiret(rawId) {
  const cleaned = String(rawId || '').trim().toUpperCase().replace(/[\s.-]/g, '');
  const tvaMatch = cleaned.match(/^FR(\d{2})(\d{9})$/);
  if (tvaMatch) {
    const keyStr = tvaMatch[1];
    const siren = tvaMatch[2];
    if (!passesLuhnMod10(siren)) {
      return {
        valid: false,
        type: 'FR_TVA',
        normalized: cleaned,
        siren,
        reason: `French Intra-EU VAT SIREN "${siren}" failed INSEE Luhn mod-10 check.`,
      };
    }
    const expectedKey = (12 + 3 * (Number(siren) % 97)) % 97;
    const expectedKeyStr = String(expectedKey).padStart(2, '0');
    const valid = Number(keyStr) === expectedKey;
    return {
      valid,
      type: 'FR_TVA',
      normalized: cleaned,
      siren,
      reason: valid
        ? 'Valid 13-char French Intra-EU VAT (SIREN Luhn + mod-97 key passed).'
        : `Invalid French TVA 2-digit key: expected ${expectedKeyStr}, got ${keyStr}.`,
    };
  }
  if (/^\d{9}$/.test(cleaned)) {
    const valid = passesLuhnMod10(cleaned);
    return {
      valid,
      type: 'SIREN',
      normalized: cleaned,
      siren: cleaned,
      reason: valid
        ? 'Valid 9-digit French SIREN (INSEE Luhn mod-10 passed).'
        : `Invalid 9-digit French SIREN "${cleaned}" (Luhn mod-10 failed).`,
    };
  }
  if (/^\d{14}$/.test(cleaned)) {
    const siren = cleaned.slice(0, 9);
    if (!passesLuhnMod10(siren)) {
      return {
        valid: false,
        type: 'SIRET',
        normalized: cleaned,
        siren,
        reason: `Invalid 14-digit French SIRET: base 9-digit SIREN "${siren}" failed Luhn mod-10.`,
      };
    }
    const luhnOk = passesLuhnMod10(cleaned);
    let laPosteMod5Ok = false;
    if (!luhnOk && siren === '356000000') {
      let digitSum = 0;
      for (let i = 0; i < 14; i++) digitSum += Number(cleaned[i]);
      laPosteMod5Ok = digitSum % 5 === 0;
    }
    const valid = luhnOk || laPosteMod5Ok;
    return {
      valid,
      type: 'SIRET',
      normalized: cleaned,
      siren,
      reason: valid
        ? (laPosteMod5Ok && !luhnOk
          ? 'Valid 14-digit French SIRET (La Poste 356000000 INSEE mod-5 exception passed).'
          : 'Valid 14-digit French SIRET (SIREN + 14-digit Luhn mod-10 passed).')
        : `Invalid 14-digit French SIRET "${cleaned}" (failed Luhn mod-10${siren === '356000000' ? ' and La Poste mod-5 check' : ''}).`,
    };
  }
  return {
    valid: false,
    type: 'UNKNOWN',
    normalized: cleaned,
    siren: null,
    reason: 'French identifier must be a 9-digit SIREN, 14-digit SIRET, or 13-character Intra-EU VAT (FR + 2-digit key + 9-digit SIREN).',
  };
}

export function validateKoreanBrn(rawBrn) {
  const digits = String(rawBrn || '').trim().replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(digits) || digits === '0000000000') {
    return {
      valid: false,
      normalized: /^\d{10}$/.test(digits) ? `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}` : digits,
      digits,
      expectedCheckDigit: null,
      reason: 'South Korean Business Registration Number (사업자등록번호) must contain 10 non-zero digits.',
    };
  }
  const weights = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * weights[i];
  sum += Math.floor((Number(digits[8]) * 5) / 10);
  const expectedCheckDigit = (10 - (sum % 10)) % 10;
  const actual = Number(digits[9]);
  const valid = actual === expectedCheckDigit;
  const normalized = `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
  return {
    valid,
    normalized,
    digits,
    expectedCheckDigit,
    reason: valid
      ? 'Valid 10-digit Korean Business Registration Number (국세청 사업자등록번호 checksum passed).'
      : `Invalid Korean BRN check digit: expected ${expectedCheckDigit}, got ${actual}.`,
  };
}

export function validateBrazilCnpj(rawCnpj) {
  const cleaned = String(rawCnpj || '').trim().toUpperCase().replace(/[./-\s]/g, '');
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cleaned) || /^(\d)\1{13}$/.test(cleaned)) {
    return {
      valid: false,
      normalized: cleaned,
      expectedCheckDigits: null,
      reason: 'Brazilian CNPJ must contain 12 alphanumeric base characters ([0-9A-Z]) plus 2 numeric check digits (non-identical).',
    };
  }
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let s1 = 0;
  for (let i = 0; i < 12; i++) s1 += (cleaned.charCodeAt(i) - 48) * w1[i];
  const r1 = s1 % 11;
  const c1 = r1 < 2 ? 0 : 11 - r1;

  let s2 = 0;
  for (let i = 0; i < 12; i++) s2 += (cleaned.charCodeAt(i) - 48) * w2[i];
  s2 += c1 * w2[12];
  const r2 = s2 % 11;
  const c2 = r2 < 2 ? 0 : 11 - r2;

  const actual = cleaned.slice(12, 14);
  const expected = `${c1}${c2}`;
  const valid = actual === expected;
  const isAlpha = /[A-Z]/.test(cleaned.slice(0, 12));
  return {
    valid,
    normalized: cleaned,
    expectedCheckDigits: expected,
    reason: valid
      ? `Valid 14-char Brazilian ${isAlpha ? 'Alphanumeric ' : ''}CNPJ (2-digit Modulo-11 passed).`
      : `Invalid CNPJ check digits: expected ${expected}, got ${actual}.`,
  };
}

export function validateItalianTaxId(rawId) {
  const cleaned = String(rawId || '').trim().toUpperCase().replace(/^IT\s*/i, '').replace(/[\s.-]/g, '');
  if (/^\d{11}$/.test(cleaned)) {
    if (cleaned === '00000000000') {
      return { valid: false, type: 'PARTITA_IVA', normalized: cleaned, reason: 'Italian Partita IVA cannot be all zeros.' };
    }
    let s = 0;
    for (let i = 0; i < 10; i++) {
      const d = Number(cleaned[i]);
      if (i % 2 === 0) {
        s += d;
      } else {
        const dbl = d * 2;
        s += dbl > 9 ? dbl - 9 : dbl;
      }
    }
    const expected = (10 - (s % 10)) % 10;
    const actual = Number(cleaned[10]);
    const valid = actual === expected;
    return {
      valid,
      type: 'PARTITA_IVA',
      normalized: cleaned,
      expectedCheckChar: String(expected),
      reason: valid
        ? 'Valid 11-digit Italian Partita IVA (Agenzia delle Entrate Modulo-10 passed).'
        : `Invalid Italian Partita IVA check digit: expected ${expected}, got ${actual}.`,
    };
  }
  if (/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(cleaned)) {
    const oddMap = {
      '0': 1, '1': 0, '2': 5, '3': 7, '4': 9, '5': 13, '6': 15, '7': 17, '8': 19, '9': 21,
      A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21,
      K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14,
      U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23,
    };
    const evenMap = {
      '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
      A: 0, B: 1, C: 2, D: 3, E: 4, F: 5, G: 6, H: 7, I: 8, J: 9,
      K: 10, L: 11, M: 12, N: 13, O: 14, P: 15, Q: 16, R: 17, S: 18, T: 19,
      U: 20, V: 21, W: 22, X: 23, Y: 24, Z: 25,
    };
    let sum = 0;
    for (let i = 0; i < 15; i++) {
      const ch = cleaned[i];
      sum += (i % 2 === 0) ? oddMap[ch] : evenMap[ch];
    }
    const expected = String.fromCharCode(65 + (sum % 26));
    const actual = cleaned[15];
    const valid = actual === expected;
    return {
      valid,
      type: 'CODICE_FISCALE',
      normalized: cleaned,
      expectedCheckChar: expected,
      reason: valid
        ? 'Valid 16-character Italian Codice Fiscale (Modulo-26 CIN passed).'
        : `Invalid Codice Fiscale CIN check letter: expected ${expected}, got ${actual}.`,
    };
  }
  return {
    valid: false,
    type: 'UNKNOWN',
    normalized: cleaned,
    reason: 'Italian tax identifier must be an 11-digit Partita IVA (or IT + 11 digits) or a 16-character Codice Fiscale.',
  };
}

export function validateSpanishTaxId(rawId) {
  const cleaned = String(rawId || '').trim().toUpperCase().replace(/^ES[\s-]*/i, '').replace(/[\s.-]/g, '');
  const dniLetters = 'TRWAGMYFPDXBNJZSQVHLCKE';
  if (/^\d{8}[A-Z]$/.test(cleaned)) {
    const num = Number(cleaned.slice(0, 8));
    const expected = dniLetters[num % 23];
    const actual = cleaned[8];
    const valid = actual === expected;
    return {
      valid,
      type: 'NIF',
      normalized: cleaned,
      expectedCheckChar: expected,
      reason: valid ? 'Valid Spanish 9-character NIF/DNI (Modulo-23 passed).' : `Invalid Spanish NIF check letter: expected ${expected}, got ${actual}.`,
    };
  }
  if (/^[XYZ]\d{7}[A-Z]$/.test(cleaned)) {
    const prefixDigit = cleaned[0] === 'X' ? '0' : cleaned[0] === 'Y' ? '1' : '2';
    const num = Number(prefixDigit + cleaned.slice(1, 8));
    const expected = dniLetters[num % 23];
    const actual = cleaned[8];
    const valid = actual === expected;
    return {
      valid,
      type: 'NIE',
      normalized: cleaned,
      expectedCheckChar: expected,
      reason: valid ? 'Valid Spanish 9-character NIE (Modulo-23 passed).' : `Invalid Spanish NIE check letter: expected ${expected}, got ${actual}.`,
    };
  }
  if (/^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/.test(cleaned)) {
    const orgType = cleaned[0];
    const digits = cleaned.slice(1, 8);
    let evenSum = 0;
    let oddSum = 0;
    for (let i = 0; i < 7; i++) {
      const d = Number(digits[i]);
      if (i % 2 === 1) {
        evenSum += d;
      } else {
        const dbl = d * 2;
        oddSum += Math.floor(dbl / 10) + (dbl % 10);
      }
    }
    const unit = (evenSum + oddSum) % 10;
    const ctrlDigit = unit === 0 ? 0 : 10 - unit;
    const ctrlLetter = 'JABCDEFGHI'[ctrlDigit];
    const actual = cleaned[8];
    const mustBeLetter = 'PQRSNW'.includes(orgType);
    const mustBeDigit = 'ABEH'.includes(orgType);
    const valid = mustBeLetter
      ? actual === ctrlLetter
      : mustBeDigit
        ? actual === String(ctrlDigit)
        : (actual === String(ctrlDigit) || actual === ctrlLetter);
    const expected = mustBeLetter ? ctrlLetter : String(ctrlDigit);
    return {
      valid,
      type: 'CIF',
      normalized: cleaned,
      expectedCheckChar: expected,
      reason: valid
        ? 'Valid Spanish 9-character corporate CIF (AEAT control character passed).'
        : `Invalid Spanish corporate CIF control character: expected ${expected}, got ${actual}.`,
    };
  }
  return {
    valid: false,
    type: 'UNKNOWN',
    normalized: cleaned,
    reason: 'Spanish tax ID must be a 9-character NIF (8 digits + letter), NIE (X/Y/Z + 7 digits + letter), or corporate CIF (letter + 7 digits + control).',
  };
}

export function decodeZatcaQrBase64(b64Input) {
  const cleaned = String(b64Input || '').trim().replace(/\s+/g, '');
  if (!cleaned || cleaned.length < 8 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 !== 0) {
    return { valid: false, errors: ['Invalid Base64 string for ZATCA TLV QR payload.'], tagsPresent: [] };
  }
  let bin;
  try {
    bin = atob(cleaned);
  } catch {
    return { valid: false, errors: ['Failed to decode Base64 ZATCA QR payload.'], tagsPresent: [] };
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

  const dec = new TextDecoder('utf-8', { fatal: false });
  const tagMap = new Map();
  const errors = [];
  let offset = 0;

  while (offset < bytes.length) {
    if (offset + 2 > bytes.length) {
      errors.push('Truncated ZATCA TLV stream (missing tag/length header).');
      break;
    }
    const tag = bytes[offset++];
    const len = bytes[offset++];
    if (tag === 0 || offset + len > bytes.length) {
      errors.push(`Malformed TLV entry at tag ${tag} (declared length ${len} exceeds remaining bytes).`);
      break;
    }
    tagMap.set(tag, bytes.subarray(offset, offset + len));
    offset += len;
  }

  const readStr = (t) => (tagMap.has(t) ? dec.decode(tagMap.get(t)).trim() : null);
  const sellerName = readStr(1);
  const vatNumber = readStr(2);
  const timestamp = readStr(3);
  const invoiceTotal = readStr(4);
  const vatTotal = readStr(5);
  const tagsPresent = [...tagMap.keys()].sort((a, b) => a - b);
  const hasPhase2CryptoStamp = tagMap.has(6) && tagMap.has(7);

  for (const [t, label] of [[1, 'Seller Name'], [2, 'VAT Registration Number'], [3, 'Timestamp'], [4, 'Invoice Total'], [5, 'VAT Amount']]) {
    if (!readStr(t)) errors.push(`Missing mandatory ZATCA TLV Tag ${t} (${label}).`);
  }
  const vatValid = Boolean(vatNumber && /^3\d{13}3$/.test(vatNumber));
  if (vatNumber && !vatValid) {
    errors.push(`ZATCA TLV Tag 2 VAT TRN "${vatNumber}" must be 15 digits starting and ending with "3" (^3\\d{13}3$).`);
  }
  if (invoiceTotal && !Number.isFinite(Number(invoiceTotal))) {
    errors.push(`ZATCA TLV Tag 4 Invoice Total "${invoiceTotal}" is not a valid decimal amount.`);
  }
  if (vatTotal && !Number.isFinite(Number(vatTotal))) {
    errors.push(`ZATCA TLV Tag 5 VAT Total "${vatTotal}" is not a valid decimal amount.`);
  }

  return {
    valid: errors.length === 0,
    sellerName,
    vatNumber,
    vatValid,
    timestamp,
    invoiceTotal: invoiceTotal !== null && Number.isFinite(Number(invoiceTotal)) ? round2(Number(invoiceTotal)) : invoiceTotal,
    vatTotal: vatTotal !== null && Number.isFinite(Number(vatTotal)) ? round2(Number(vatTotal)) : vatTotal,
    hasPhase2CryptoStamp,
    tagsPresent,
    errors,
  };
}

function finalizeGlobalResult({ country, format, invoiceId = null, currency = null, taxId = null, taxIdValid = null, totals = {}, qrDecoded = null, taxBreakdown = null, findings }) {
  const errorCount = findings.filter((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH').length;
  const warningCount = findings.filter((f) => f.severity !== 'CRITICAL' && f.severity !== 'HIGH').length;
  const riskLevel = findings.some((f) => f.severity === 'CRITICAL')
    ? 'CRITICAL'
    : findings.some((f) => f.severity === 'HIGH')
      ? 'HIGH'
      : findings.length > 0
        ? 'MEDIUM'
        : 'SAFE';
  const valid = errorCount === 0;
  const cleanNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

  return {
    valid,
    riskLevel,
    country,
    format,
    invoiceId,
    currency,
    taxId,
    taxIdValid,
    totals: {
      taxExclusive: cleanNum(totals.taxExclusive),
      taxAmount: cleanNum(totals.taxAmount),
      taxInclusive: cleanNum(totals.taxInclusive),
    },
    qrDecoded,
    taxBreakdown,
    errorCount,
    warningCount,
    findings,
    summary: valid && warningCount === 0
      ? `Valid ${country} ${format} e-invoice / tax payload.`
      : `Detected ${errorCount} error(s) and ${warningCount} warning(s) in ${country} ${format} payload (${riskLevel} risk).`,
  };
}

export function validateUaeTrn(rawId) {
  const clean = String(rawId || '').replace(/[\s-]/g, '');
  if (!/^100\d{12}$/.test(clean)) {
    return { valid: false, normalized: clean, reason: `UAE FTA TRN "${rawId}" must be 15 digits starting with 100 (matching ^100\\d{12}$).` };
  }
  return { valid: true, normalized: clean };
}

export function validateIsraelTaxId(rawId) {
  const clean = String(rawId || '').replace(/[\s-]/g, '');
  if (!/^\d{5,9}$/.test(clean)) {
    return { valid: false, normalized: clean, reason: `Israeli Tax/Company ID "${rawId}" must be 5 to 9 digits (ח.פ. / ע.מ. / ת.ז.).` };
  }
  const padded = clean.padStart(9, '0');
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let step = Number(padded[i]) * (i % 2 === 0 ? 1 : 2);
    if (step > 9) step -= 9;
    sum += step;
  }
  if (sum % 10 !== 0) {
    return { valid: false, normalized: padded, reason: `Israeli Tax ID "${padded}" failed Modulo-10 (Luhn) check digit (sum ${sum}).` };
  }
  return { valid: true, normalized: padded };
}

export function validateSingaporeUen(rawId) {
  const clean = String(rawId || '').trim().toUpperCase().replace(/[\s-]/g, '');
  if (!/^(?:\d{8}[A-Z]|\d{9}[A-Z]|[TSR]\d{2}[A-Z]{2}\d{4}[A-Z])$/.test(clean)) {
    return { valid: false, normalized: clean, reason: `Singapore ACRA UEN "${rawId}" does not match valid 9-char or 10-char format.` };
  }
  return { valid: true, normalized: clean };
}

export function validateGlobalEInvoice(input = {}) {
  const opts = typeof input === 'string' ? { xml: input } : (input || {});
  const countryHint = String(opts.country || 'AUTO').trim().toUpperCase();
  const rawXml = typeof opts.xml === 'string' ? opts.xml.trim() : '';
  const rawQr = typeof opts.qrBase64 === 'string' ? opts.qrBase64.trim() : '';
  const rawTaxId = typeof opts.taxId === 'string' ? opts.taxId.trim() : '';

  // 1. Standalone ZATCA Base64 TLV QR decoding (passed in qrBase64, or non-XML Base64 passed in xml)
  if ((!rawXml && rawQr) || (rawXml && !rawXml.startsWith('<') && (countryHint === 'SA' || /^[A-Za-z0-9+/]{24,}={0,2}$/.test(rawXml)))) {
    const qrPayload = rawQr || rawXml;
    const qr = decodeZatcaQrBase64(qrPayload);
    const findings = qr.errors.map((msg) => ({
      id: 'ZATCA_QR_TLV_INVALID',
      severity: 'CRITICAL',
      rule: 'ZATCA Fatoora QR TLV',
      message: msg,
      fix: 'Encode ZATCA Phase 2 TLV tags 1..5 (Seller, 15-digit 3...3 VAT TRN, ISO Timestamp, Gross Total, VAT Total) + cryptographic tags 6..9 in Base64.',
    }));
    if (qr.valid && !qr.hasPhase2CryptoStamp) {
      findings.push({
        id: 'ZATCA_QR_PHASE2_STAMP_MISSING',
        severity: 'MEDIUM',
        rule: 'ZATCA Phase 2 Tags 6-9',
        message: 'QR TLV contains Phase 1 tags (1-5) without Phase 2 ECDSA cryptographic stamp tags (6-9).',
        fix: 'Append Tag 6 (SHA-256 Invoice Hash) and Tag 7-9 (ECDSA Signature & Public Key) for Fatoora Phase 2 B2C simplified invoices.',
      });
    }
    return finalizeGlobalResult({
      country: 'SA',
      format: 'ZATCA_QR_TLV',
      currency: 'SAR',
      taxId: qr.vatNumber || null,
      taxIdValid: Boolean(qr.vatValid),
      totals: {
        taxExclusive: typeof qr.invoiceTotal === 'number' && typeof qr.vatTotal === 'number' ? round2(qr.invoiceTotal - qr.vatTotal) : null,
        taxAmount: typeof qr.vatTotal === 'number' ? qr.vatTotal : null,
        taxInclusive: typeof qr.invoiceTotal === 'number' ? qr.invoiceTotal : null,
      },
      qrDecoded: qr,
      findings,
    });
  }

  // 2. Standalone Tax ID checksum validation (if taxId provided without XML)
  if (!rawXml && rawTaxId) {
    const compactId = rawTaxId.toUpperCase().replace(/[\s./-]/g, '');
    const inferred = countryHint !== 'AUTO'
      ? countryHint
      : /^T\d+$/i.test(compactId)
        ? 'JP'
        : /^100\d{12}$/.test(compactId)
          ? 'AE'
          : /^(?:[TSR]\d{2}[A-Z]{2}\d{4}[A-Z]|\d{8}[A-Z]|\d{9}[A-Z])$/.test(compactId)
            ? 'SG'
            : /^IT\d{11}$/.test(compactId) || /^\d{11}$/.test(compactId) || /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(compactId)
          ? 'IT'
          : /^ES[A-Z0-9]{9}$/.test(compactId) || /^(?:\d{8}[A-Z]|[XYZ]\d{7}[A-Z]|[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J])$/.test(compactId)
            ? 'ES'
            : /^FR[A-Z0-9]{2}\d{9}$/.test(compactId) || /^\d{9}$/.test(compactId) || /^\d{3}\s+\d{3}\s+\d{3}\s+\d{5}$/.test(rawTaxId)
              ? 'FR'
              : /^3\d{13}3$/.test(compactId)
                ? 'SA'
                : /^\d{3}-\d{2}-\d{5}$/.test(rawTaxId)
                  ? 'KR'
                  : /^[0-9A-Z]{12}\d{2}$/.test(compactId)
                    ? 'BR'
                    : 'PL';
    const findings = [];
    let taxIdValid = false;
    let normalized = rawTaxId;
    if (inferred === 'PL') {
      const r = validatePolishNip(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'PL_NIP_CHECKSUM_INVALID', severity: 'CRITICAL', rule: 'Poland NIP Modulo-11', message: r.reason, fix: 'Verify the 10-digit Polish NIP with weights [6,5,7,2,3,4,5,6,7] mod 11.' });
    } else if (inferred === 'JP') {
      const r = validateJapanTNumber(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'JP_T_NUMBER_INVALID', severity: 'CRITICAL', rule: 'Japan NTA Modulo-9', message: r.reason, fix: 'Provide a valid 14-character T-Number (T + 13 digits passing NTA Modulo-9 check).' });
    } else if (inferred === 'BR') {
      const r = validateBrazilCnpj(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'BR_CNPJ_CHECKSUM_INVALID', severity: 'CRITICAL', rule: 'Brazil CNPJ Modulo-11', message: r.reason, fix: 'Verify the 14-char Brazilian numeric or alphanumeric CNPJ 2-digit Modulo-11 verification digits.' });
    } else if (inferred === 'SA') {
      const cleanSa = rawTaxId.replace(/\s+/g, '');
      taxIdValid = /^3\d{13}3$/.test(cleanSa);
      normalized = cleanSa;
      if (!taxIdValid) findings.push({ id: 'SA_VAT_TRN_INVALID', severity: 'CRITICAL', rule: 'BR-KSA-40', message: `Saudi VAT TRN "${rawTaxId}" must be 15 digits starting and ending with 3.`, fix: 'Use the 15-digit ZATCA Group/TIN VAT number matching ^3\\d{13}3$.' });
    } else if (inferred === 'FR') {
      const r = validateFrenchSirenSiret(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'FR_SIREN_SIRET_INVALID', severity: 'CRITICAL', rule: 'France INSEE Luhn / FR TVA Key', message: r.reason, fix: 'Provide a valid 9-digit SIREN, 14-digit SIRET (Luhn mod 10 / La Poste mod 5), or 13-char FR Intra-EU VAT (FR + 2-digit key + SIREN).' });
    } else if (inferred === 'KR') {
      const r = validateKoreanBrn(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'KR_BRN_CHECKSUM_INVALID', severity: 'CRITICAL', rule: 'Korea NTS 사업자등록번호 Checksum', message: r.reason, fix: 'Provide a valid 10-digit South Korean Business Registration Number (사업자등록번호) passing NTS weights [1,3,7,1,3,7,1,3,5].' });
    } else if (inferred === 'IT') {
      const r = validateItalianTaxId(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'IT_TAX_ID_CHECKSUM_INVALID', severity: 'CRITICAL', rule: 'Italy Partita IVA / Codice Fiscale', message: r.reason, fix: 'Provide a valid 11-digit Italian Partita IVA (Modulo-10) or 16-char Codice Fiscale (Modulo-26 CIN).' });
    } else if (inferred === 'ES') {
      const r = validateSpanishTaxId(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'ES_NIF_CIF_CHECKSUM_INVALID', severity: 'CRITICAL', rule: 'Spain AEAT NIF / NIE / CIF', message: r.reason, fix: 'Provide a valid 9-character Spanish NIF/NIE (Modulo-23) or corporate CIF.' });
    } else if (inferred === 'AE') {
      const r = validateUaeTrn(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'AE_TRN_INVALID', severity: 'CRITICAL', rule: 'UAE FTA TRN (PINT-AE 2027)', message: r.reason, fix: 'Provide a valid 15-digit UAE Tax Registration Number starting with 100.' });
    } else if (inferred === 'IL') {
      const r = validateIsraelTaxId(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'IL_TAX_ID_CHECKSUM_INVALID', severity: 'CRITICAL', rule: 'Israel ITA ח.פ. / ע.מ. Modulo-10', message: r.reason, fix: 'Provide a valid 9-digit Israeli Company/VAT ID passing Luhn Modulo-10.' });
    } else if (inferred === 'SG') {
      const r = validateSingaporeUen(rawTaxId);
      taxIdValid = r.valid;
      normalized = r.normalized;
      if (!r.valid) findings.push({ id: 'SG_UEN_INVALID', severity: 'CRITICAL', rule: 'Singapore ACRA UEN (InvoiceNow PINT-SG)', message: r.reason, fix: 'Provide a valid 9-char (e.g. 201912345A) or 10-char (e.g. T20LL1234A) Singapore UEN.' });
    } else {
      throw new Error(`Unsupported standalone taxId country "${inferred}"`);
    }
    return finalizeGlobalResult({ country: inferred, format: `${inferred}_TAX_ID_CHECK`, taxId: normalized, taxIdValid, findings });
  }

  const { rootLocal, nodes, firstExact, firstEnding } = parseXmlDocument(rawXml);

  // Detect target country/profile
  let detected = countryHint;
  if (!detected || detected === 'AUTO') {
    if (rootLocal === 'Faktura') {
      detected = 'PL';
    } else if (rootLocal === 'nfeProc' || rootLocal === 'NFe' || rootLocal === 'infNFe') {
      detected = 'BR';
    } else if (rootLocal === 'TaxInvoice') {
      detected = 'KR';
    } else if (rootLocal === 'FatturaElettronica') {
      detected = 'IT';
    } else if (rootLocal === 'RegistroAlta' || rootLocal === 'RegFactuSistemaFacturacion' || nodes.some((n) => n.local === 'RegistroAlta' || n.local === 'Encadenamiento')) {
      detected = 'ES';
    } else if (rootLocal === 'Invoice') {
      const cust = (firstExact('Invoice/CustomizationID')?.text || '').toLowerCase();
      const prof = (firstExact('Invoice/ProfileID')?.text || '').toLowerCase();
      const curr = (firstExact('Invoice/DocumentCurrencyCode')?.text || '').toUpperCase();
      const hasKsaRef = nodes.some((n) => n.path === 'Invoice/AdditionalDocumentReference/ID' && ['ICV', 'PIH', 'QR'].includes(n.text.toUpperCase()));
      const hasSaVat = nodes.some((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.local === 'CompanyID' && /^3\d{13}3$/.test(n.text.trim()));
      const hasJpT = nodes.some((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.local === 'CompanyID' && /^T\d{13}$/i.test(n.text.trim().replace(/[\s-]/g, '')));
      const hasAeTrn = nodes.some((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.local === 'CompanyID' && /^100\d{12}$/.test(n.text.trim().replace(/[\s-]/g, '')));
      const hasFrSellerCountry = nodes.some((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.local === 'IdentificationCode' && n.text.trim().toUpperCase() === 'FR');
      const hasFrVat = nodes.some((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.local === 'CompanyID' && /^FR[A-Z0-9]{2}\d{9}$/i.test(n.text.trim().replace(/[\s.-]/g, '')));
      if (hasKsaRef || hasSaVat || prof.includes('reporting:1.0') || prof.includes('clearance:1.0') || curr === 'SAR') {
        detected = 'SA';
      } else if (hasAeTrn || cust.includes('pint:billing-1@ae-1') || cust.includes('pint-ae') || curr === 'AED') {
        detected = 'AE';
      } else if (cust.includes('pint:billing-1@sg-1') || cust.includes('pint-sg') || curr === 'SGD') {
        detected = 'SG';
      } else if (curr === 'ILS' || cust.includes('israel-invoice') || cust.includes('shaam')) {
        detected = 'IL';
      } else if (hasJpT || cust.includes('pint:billing-1@jp-1') || cust.includes('pint-jp') || curr === 'JPY') {
        detected = 'JP';
      } else if (cust.includes('xrechnung')) {
        detected = 'DE';
      } else if (cust.includes('factur-x') || prof.includes('factur-x') || hasFrSellerCountry || hasFrVat) {
        detected = 'FR';
      } else {
        detected = 'EU';
      }
    } else if (rootLocal === 'CrossIndustryInvoice') {
      const guide = (firstEnding('/GuidelineSpecifiedDocumentContextParameter/ID')?.text || '').toLowerCase();
      const hasFrSellerCountry = nodes.some((n) => n.path.includes('/SellerTradeParty/') && n.local === 'CountryID' && n.text.trim().toUpperCase() === 'FR');
      const hasFrVat = nodes.some((n) => n.path.includes('/SellerTradeParty/') && n.path.endsWith('/SpecifiedTaxRegistration/ID') && /^FR[A-Z0-9]{2,}/i.test(n.text.trim().replace(/[\s.-]/g, '')));
      if (guide.includes('xrechnung') || guide.includes('zugferd')) {
        detected = 'DE';
      } else if (guide.includes('factur-x') || hasFrSellerCountry || hasFrVat) {
        detected = 'FR';
      } else {
        detected = 'EU';
      }
    } else {
      detected = 'EU';
    }
  }

  // --- POLAND: KSeF FA(3) & NIP Checksum ---
  if (detected === 'PL') {
    const findings = [];
    if (rootLocal !== 'Faktura') {
      findings.push({
        id: 'KSEF_ROOT_INVALID', severity: 'CRITICAL', rule: 'KSeF FA(3) Schema',
        message: `Expected Polish KSeF root element <Faktura>, found <${rootLocal}>.`,
        fix: 'Use <Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/"> conforming to KSeF FA(3).',
      });
      return finalizeGlobalResult({ country: 'PL', format: 'KSEF_FA_3', findings });
    }

    const kodNode = firstEnding('Naglowek/KodFormularza');
    const kodSys = kodNode?.attrs?.kodSystemowy || '';
    if (!kodNode || (!kodSys.includes('FA (3)') && !kodSys.includes('FA(3)'))) {
      findings.push({
        id: 'KSEF_KOD_FORMULARZA_FA3_REQUIRED', severity: kodNode ? 'HIGH' : 'CRITICAL', rule: 'KSeF Naglowek / KodFormularza',
        message: kodNode
          ? `KodFormularza kodSystemowy="${kodSys}" is outdated or missing "FA (3)" for the 2026 KSeF mandate.`
          : 'Missing mandatory <Naglowek><KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E">FA</KodFormularza>.',
        fix: 'Set <KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E">FA</KodFormularza> inside <Naglowek>.',
      });
    }

    const p1 = firstEnding('Fa/P_1')?.text || '';
    const dm = p1.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dm || !isValidCalendarDate(dm[1], dm[2], dm[3])) {
      findings.push({
        id: 'KSEF_P1_DATE_INVALID', severity: 'CRITICAL', rule: 'KSeF Fa/P_1',
        message: `Missing or invalid invoice issue date <P_1> "${p1}" (must be YYYY-MM-DD).`,
        fix: 'Provide a valid ISO date in <Fa><P_1>YYYY-MM-DD</P_1>.',
      });
    }

    const invoiceId = firstEnding('Fa/P_2')?.text || null;
    if (!invoiceId) {
      findings.push({
        id: 'KSEF_P2_INVOICE_NUMBER_MISSING', severity: 'CRITICAL', rule: 'KSeF Fa/P_2',
        message: 'Missing mandatory invoice number <P_2> inside <Fa>.',
        fix: 'Add <P_2>FV/2026/12/001</P_2> inside <Fa>.',
      });
    }

    const currency = firstEnding('Fa/KodWaluty')?.text || 'PLN';
    const sellerNipRaw = nodes.find((n) => n.path.includes('Podmiot1/') && n.local === 'NIP')?.text || '';
    const sellerName = nodes.find((n) => n.path.includes('Podmiot1/') && n.local === 'Nazwa')?.text || '';
    const nipCheck = validatePolishNip(sellerNipRaw);

    if (!sellerNipRaw || !nipCheck.valid) {
      findings.push({
        id: 'KSEF_PODMIOT1_NIP_INVALID', severity: 'CRITICAL', rule: 'KSeF Podmiot1/NIP Modulo-11',
        message: sellerNipRaw ? `Seller Podmiot1 NIP "${sellerNipRaw}" failed checksum: ${nipCheck.reason}` : 'Missing mandatory Seller <NIP> in <Podmiot1>.',
        fix: 'Provide a valid 10-digit Polish seller <NIP> passing Modulo-11 weights [6,5,7,2,3,4,5,6,7].',
      });
    }
    if (!sellerName) {
      findings.push({
        id: 'KSEF_PODMIOT1_NAZWA_MISSING', severity: 'HIGH', rule: 'KSeF Podmiot1/DaneIdentyfikacyjne/Nazwa',
        message: 'Missing Seller legal name <Nazwa> under <Podmiot1>.',
        fix: 'Include <DaneIdentyfikacyjne><NIP>...</NIP><Nazwa>...</Nazwa></DaneIdentyfikacyjne> in <Podmiot1>.',
      });
    }

    const hasPodmiot2 = nodes.some((n) => n.local === 'Podmiot2');
    const buyerNipRaw = nodes.find((n) => n.path.includes('Podmiot2/') && n.local === 'NIP')?.text || '';
    if (!hasPodmiot2) {
      findings.push({
        id: 'KSEF_PODMIOT2_MISSING', severity: 'CRITICAL', rule: 'KSeF Podmiot2',
        message: 'Missing mandatory Buyer section <Podmiot2>.',
        fix: 'Add <Podmiot2> with buyer <DaneIdentyfikacyjne> (NIP, NrVatUE, NrID, or BrakID=1) and <Nazwa>.',
      });
    } else if (buyerNipRaw) {
      const buyerNipCheck = validatePolishNip(buyerNipRaw);
      if (!buyerNipCheck.valid) {
        findings.push({
          id: 'KSEF_PODMIOT2_NIP_INVALID', severity: 'HIGH', rule: 'KSeF Podmiot2/NIP Modulo-11',
          message: `Buyer Podmiot2 NIP "${buyerNipRaw}" failed checksum: ${buyerNipCheck.reason}`,
          fix: 'Correct the 10-digit buyer <NIP> or use <NrVatUE>/<BrakID> for foreign/B2C buyers.',
        });
      }
    }

    const p15 = parseOptionalAmount(firstEnding('Fa/P_15')?.text);
    const p13_1 = parseOptionalAmount(firstEnding('Fa/P_13_1')?.text);
    const p14_1 = parseOptionalAmount(firstEnding('Fa/P_14_1')?.text);
    if (p15 === null || Number.isNaN(p15)) {
      findings.push({
        id: 'KSEF_P15_GROSS_TOTAL_MISSING', severity: 'CRITICAL', rule: 'KSeF Fa/P_15',
        message: 'Missing or non-numeric gross total <P_15> inside <Fa>.',
        fix: 'Provide total amount due in <P_15>1230.00</P_15>.',
      });
    }

    return finalizeGlobalResult({
      country: 'PL',
      format: 'KSEF_FA_3',
      invoiceId,
      currency,
      taxId: sellerNipRaw || null,
      taxIdValid: nipCheck.valid,
      totals: { taxExclusive: p13_1, taxAmount: p14_1, taxInclusive: p15 },
      findings,
    });
  }

  // --- SAUDI ARABIA: ZATCA Fatoora Phase 2 UBL 2.1 + TLV QR ---
  if (detected === 'SA') {
    const findings = [];
    if (rootLocal !== 'Invoice') {
      findings.push({
        id: 'ZATCA_ROOT_INVALID', severity: 'CRITICAL', rule: 'BR-KSA-01',
        message: `ZATCA Fatoora requires UBL 2.1 <Invoice> root element, found <${rootLocal}>.`,
        fix: 'Generate UBL 2.1 <Invoice> XML conforming to ZATCA Phase 2 (Integration Phase).',
      });
      return finalizeGlobalResult({ country: 'SA', format: 'ZATCA_FATOORA_PHASE2', findings });
    }

    const invoiceId = firstExact('Invoice/ID')?.text || null;
    if (!invoiceId) {
      findings.push({ id: 'ZATCA_INVOICE_ID_MISSING', severity: 'CRITICAL', rule: 'BT-1', message: 'Missing <cbc:ID> invoice number.', fix: 'Add <cbc:ID>SME00023</cbc:ID>.' });
    }
    const uuid = firstExact('Invoice/UUID')?.text || '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)) {
      findings.push({
        id: 'BR_KSA_03_UUID_MISSING', severity: 'CRITICAL', rule: 'BR-KSA-03',
        message: `Missing or invalid <cbc:UUID> "${uuid}" (ZATCA mandates RFC 4122 UUID on every invoice).`,
        fix: 'Add <cbc:UUID>8e6000cf-1a98-4174-b3e7-b5d5954bc10d</cbc:UUID> directly under <Invoice>.',
      });
    }
    const issueDate = firstExact('Invoice/IssueDate')?.text || '';
    const dm = issueDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dm || !isValidCalendarDate(dm[1], dm[2], dm[3])) {
      findings.push({ id: 'ZATCA_ISSUE_DATE_INVALID', severity: 'CRITICAL', rule: 'BT-2', message: `Invalid or missing <cbc:IssueDate> "${issueDate}".`, fix: 'Use YYYY-MM-DD in <cbc:IssueDate>.' });
    }
    const currency = firstExact('Invoice/DocumentCurrencyCode')?.text || 'SAR';

    const sellerVat =
      nodes.find((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.path.endsWith('/PartyTaxScheme/CompanyID') && n.text)?.text?.trim() || '';
    const vatValid = /^3\d{13}3$/.test(sellerVat);
    if (!vatValid) {
      findings.push({
        id: 'BR_KSA_40_SELLER_VAT_INVALID', severity: 'CRITICAL', rule: 'BR-KSA-40',
        message: `Seller Saudi VAT TRN "${sellerVat}" is missing or invalid (must be 15 digits starting and ending with "3").`,
        fix: 'Set <cac:PartyTaxScheme><cbc:CompanyID>300123456700003</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>.',
      });
    }

    const addRefs = nodes.filter((n) => n.path === 'Invoice/AdditionalDocumentReference');
    const findRef = (refId) => addRefs.find((r) => (r.children.find((c) => c.local === 'ID')?.text || '').trim().toUpperCase() === refId);
    const icvRef = findRef('ICV');
    const pihRef = findRef('PIH');
    const qrRef = findRef('QR');

    const icvVal = icvRef?.children.find((c) => c.local === 'UUID')?.text?.trim() || '';
    if (!icvRef || !/^\d+$/.test(icvVal)) {
      findings.push({
        id: 'BR_KSA_33_ICV_MISSING', severity: 'CRITICAL', rule: 'BR-KSA-33 (ICV)',
        message: 'Missing or non-integer Invoice Counter Value (<cac:AdditionalDocumentReference><cbc:ID>ICV</cbc:ID><cbc:UUID>1</cbc:UUID>).',
        fix: 'Include monotonic integer counter ICV inside <cac:AdditionalDocumentReference>.',
      });
    }

    const findBinary = (refNode) => {
      if (!refNode) return '';
      const stackSearch = [...refNode.children];
      while (stackSearch.length) {
        const cur = stackSearch.shift();
        if (cur.local === 'EmbeddedDocumentBinaryObject' && cur.text) return cur.text.trim();
        stackSearch.push(...cur.children);
      }
      return '';
    };

    const pihB64 = findBinary(pihRef);
    if (!pihRef || !pihB64) {
      findings.push({
        id: 'BR_KSA_26_PIH_MISSING', severity: 'CRITICAL', rule: 'BR-KSA-26 (PIH)',
        message: 'Missing Previous Invoice Hash (<cbc:ID>PIH</cbc:ID> with Base64 SHA-256 <cbc:EmbeddedDocumentBinaryObject>).',
        fix: 'Add PIH AdditionalDocumentReference linking the SHA-256 hash of the preceding invoice.',
      });
    }

    const taxExclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxExclusiveAmount')?.text);
    const taxInclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxInclusiveAmount')?.text);
    const taxAmount = parseOptionalAmount(nodes.find((n) => n.path === 'Invoice/TaxTotal/TaxAmount')?.text);

    if (taxExclusive !== null && taxInclusive !== null && taxAmount !== null && Math.abs(round2(taxExclusive + taxAmount) - taxInclusive) > 0.02) {
      findings.push({
        id: 'ZATCA_TOTALS_MISMATCH', severity: 'CRITICAL', rule: 'BR-CO-15',
        message: `TaxExclusiveAmount (${taxExclusive}) + TaxAmount (${taxAmount}) != TaxInclusiveAmount (${taxInclusive}).`,
        fix: 'Reconcile UBL LegalMonetaryTotal and TaxTotal amounts.',
      });
    }

    const qrB64 = rawQr || findBinary(qrRef);
    let qrDecoded = null;
    if (!qrB64) {
      findings.push({
        id: 'BR_KSA_27_QR_MISSING', severity: 'HIGH', rule: 'BR-KSA-27 (QR)',
        message: 'Missing Base64 TLV QR code inside <cac:AdditionalDocumentReference><cbc:ID>QR</cbc:ID>.',
        fix: 'Embed ZATCA TLV Base64 QR code inside <cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">.',
      });
    } else {
      qrDecoded = decodeZatcaQrBase64(qrB64);
      for (const err of qrDecoded.errors) {
        findings.push({ id: 'ZATCA_QR_TLV_INVALID', severity: 'CRITICAL', rule: 'BR-KSA-27 TLV', message: err, fix: 'Regenerate Base64 TLV tags 1..5 matching the XML header.' });
      }
      if (qrDecoded.valid && vatValid && qrDecoded.vatNumber !== sellerVat) {
        findings.push({
          id: 'ZATCA_QR_VAT_MISMATCH', severity: 'HIGH', rule: 'BR-KSA-27 Consistency',
          message: `QR TLV Tag 2 VAT (${qrDecoded.vatNumber}) does not match XML Seller CompanyID (${sellerVat}).`,
          fix: 'Ensure QR Tag 2 encodes the exact Seller VAT TRN from AccountingSupplierParty.',
        });
      }
    }

    return finalizeGlobalResult({
      country: 'SA',
      format: 'ZATCA_FATOORA_PHASE2',
      invoiceId,
      currency,
      taxId: sellerVat || null,
      taxIdValid: vatValid,
      totals: { taxExclusive, taxAmount, taxInclusive },
      qrDecoded,
      findings,
    });
  }

  // --- JAPAN: Qualified Invoice (適格請求書 / PINT-JP) & T-Number Modulo-9 ---
  if (detected === 'JP') {
    const findings = [];
    if (rootLocal !== 'Invoice') {
      findings.push({
        id: 'JP_PINT_ROOT_INVALID', severity: 'CRITICAL', rule: 'PINT-JP Syntax',
        message: `Expected Peppol PINT-JP UBL <Invoice> root element, found <${rootLocal}>.`,
        fix: 'Export Digital Invoice as Peppol PINT-JP UBL 2.1 <Invoice>.',
      });
      return finalizeGlobalResult({ country: 'JP', format: 'JP_PINT_QUALIFIED_INVOICE', findings });
    }

    const invoiceId = firstExact('Invoice/ID')?.text || null;
    if (!invoiceId) findings.push({ id: 'JP_INVOICE_ID_MISSING', severity: 'CRITICAL', rule: 'ibr-002', message: 'Missing <cbc:ID> invoice number.', fix: 'Add <cbc:ID>JP-2026-001</cbc:ID>.' });
    const issueDate = firstExact('Invoice/IssueDate')?.text || '';
    const dm = issueDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dm || !isValidCalendarDate(dm[1], dm[2], dm[3])) {
      findings.push({ id: 'JP_ISSUE_DATE_INVALID', severity: 'CRITICAL', rule: 'ibr-003', message: `Invalid or missing <cbc:IssueDate> "${issueDate}".`, fix: 'Use YYYY-MM-DD in <cbc:IssueDate>.' });
    }
    const currency = firstExact('Invoice/DocumentCurrencyCode')?.text || 'JPY';

    const sellerTRaw =
      rawTaxId ||
      nodes.find((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.path.endsWith('/PartyTaxScheme/CompanyID') && n.text)?.text || '';
    const tCheck = validateJapanTNumber(sellerTRaw);
    if (!sellerTRaw || !tCheck.valid) {
      findings.push({
        id: 'JP_QUALIFIED_T_NUMBER_INVALID', severity: 'CRITICAL', rule: '適格請求書登録番号 (Modulo-9)',
        message: sellerTRaw ? `Seller registration number "${sellerTRaw}" failed validation: ${tCheck.reason}` : 'Missing Seller Qualified Invoice Registration Number (T + 13 digits).',
        fix: 'Provide NTA registered T-Number (e.g. T7000012050002) inside AccountingSupplierParty/Party/PartyTaxScheme/CompanyID.',
      });
    }

    const subtotals = nodes.filter((n) => n.path === 'Invoice/TaxTotal/TaxSubtotal');
    const taxBreakdown = [];
    if (subtotals.length === 0) {
      findings.push({
        id: 'JP_TAX_RATE_BREAKDOWN_MISSING', severity: 'HIGH', rule: '適格請求書 税率区分 (8% / 10%)',
        message: 'Missing <cac:TaxSubtotal> breakdown by consumption tax rate (8% reduced vs 10% standard).',
        fix: 'Include <cac:TaxSubtotal> entries grouping TaxableAmount and TaxAmount separately for 8% (軽減税率) and 10% (標準税率).',
      });
    } else {
      for (const sub of subtotals) {
        const taxable = parseOptionalAmount(sub.children.find((c) => c.local === 'TaxableAmount')?.text);
        const subTax = parseOptionalAmount(sub.children.find((c) => c.local === 'TaxAmount')?.text);
        const cat = sub.children.find((c) => c.local === 'TaxCategory');
        const pctRaw = cat?.children.find((c) => c.local === 'Percent')?.text ?? sub.children.find((c) => c.local === 'Percent')?.text;
        const pct = pctRaw !== undefined ? Number(String(pctRaw).trim()) : NaN;
        taxBreakdown.push({ ratePct: Number.isFinite(pct) ? pct : null, taxableAmount: taxable, taxAmount: subTax });

        if (![0, 8, 10].includes(pct)) {
          findings.push({
            id: 'JP_TAX_RATE_UNSUPPORTED', severity: 'HIGH', rule: 'JP Consumption Tax Rate',
            message: `Invalid Japanese consumption tax rate "${pctRaw ?? ''}%". Expected 10% (standard), 8% (reduced), or 0% (exempt).`,
            fix: 'Use <cbc:Percent>10</cbc:Percent> or <cbc:Percent>8</cbc:Percent> inside <cac:TaxCategory>.',
          });
        } else if (typeof taxable === 'number' && typeof subTax === 'number' && Number.isFinite(taxable) && Number.isFinite(subTax)) {
          const expectedTax = taxable * (pct / 100);
          if (Math.abs(expectedTax - subTax) > 1.0) {
            findings.push({
              id: 'JP_TAX_SUBTOTAL_ROUNDING_ERROR', severity: 'CRITICAL', rule: '適格請求書 端数処理',
              message: `For ${pct}% rate on ${taxable}, expected consumption tax ~${Math.floor(expectedTax)}–${Math.ceil(expectedTax)}, got ${subTax}.`,
              fix: 'Calculate consumption tax once per tax rate category (floor, round, or ceil within ±1 JPY).',
            });
          }
        }
      }
    }

    const taxExclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxExclusiveAmount')?.text);
    const taxInclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxInclusiveAmount')?.text);
    const taxAmount = parseOptionalAmount(nodes.find((n) => n.path === 'Invoice/TaxTotal/TaxAmount')?.text);
    if (taxExclusive !== null && taxInclusive !== null && taxAmount !== null && Math.abs(round2(taxExclusive + taxAmount) - taxInclusive) > 1.0) {
      findings.push({
        id: 'JP_TOTALS_MISMATCH', severity: 'CRITICAL', rule: 'ibr-co-15',
        message: `TaxExclusiveAmount (${taxExclusive}) + TaxAmount (${taxAmount}) != TaxInclusiveAmount (${taxInclusive}).`,
        fix: 'Ensure TaxInclusiveAmount equals TaxExclusiveAmount + TaxTotal/TaxAmount.',
      });
    }

    return finalizeGlobalResult({
      country: 'JP',
      format: 'JP_PINT_QUALIFIED_INVOICE',
      invoiceId,
      currency,
      taxId: tCheck.normalized || sellerTRaw || null,
      taxIdValid: tCheck.valid,
      totals: { taxExclusive, taxAmount, taxInclusive },
      taxBreakdown,
      findings,
    });
  }

  // --- BRAZIL: NF-e 4.00 Reforma Tributária (NT 2025.002 IBS/CBS) & CNPJ Modulo-11 ---
  if (detected === 'BR') {
    const findings = [];
    const infNode = nodes.find((n) => n.local === 'infNFe');
    if (!['nfeProc', 'NFe', 'infNFe'].includes(rootLocal) || !infNode) {
      findings.push({
        id: 'BR_NFE_ROOT_INVALID', severity: 'CRITICAL', rule: 'SEFAZ NF-e 4.00',
        message: `Expected Brazilian NF-e XML (<nfeProc> / <NFe> / <infNFe>), found <${rootLocal}>.`,
        fix: 'Provide SEFAZ NF-e layout 4.00 XML containing <infNFe versao="4.00">.',
      });
      return finalizeGlobalResult({ country: 'BR', format: 'BR_NFE_4_00_IBSCBS', findings });
    }

    const versao = infNode.attrs?.versao || '';
    if (versao && versao !== '4.00') {
      findings.push({
        id: 'BR_NFE_VERSION_INVALID', severity: 'HIGH', rule: 'NF-e Layout 4.00',
        message: `<infNFe versao="${versao}"> is outdated; SEFAZ requires versao="4.00".`,
        fix: 'Set versao="4.00" on <infNFe>.',
      });
    }

    const invoiceId = firstEnding('ide/nNF')?.text || null;
    const dhEmi = firstEnding('ide/dhEmi')?.text || '';
    if (!invoiceId) findings.push({ id: 'BR_NFE_NNF_MISSING', severity: 'CRITICAL', rule: 'NF-e ide/nNF', message: 'Missing mandatory NF-e number <nNF> under <ide>.', fix: 'Add <nNF>1042</nNF> inside <ide>.' });
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(dhEmi)) {
      findings.push({ id: 'BR_NFE_DHEMI_INVALID', severity: 'HIGH', rule: 'NF-e ide/dhEmi', message: `Missing or invalid emission timestamp <dhEmi> "${dhEmi}".`, fix: 'Format <dhEmi> as ISO-8601 with timezone offset (e.g. 2026-12-18T14:30:00-03:00).' });
    }

    const emitCnpjRaw = nodes.find((n) => n.path.endsWith('emit/CNPJ'))?.text || '';
    const emitCnpj = validateBrazilCnpj(emitCnpjRaw);
    if (!emitCnpjRaw || !emitCnpj.valid) {
      findings.push({
        id: 'BR_EMIT_CNPJ_INVALID', severity: 'CRITICAL', rule: 'SEFAZ Rejeição 207 (emit/CNPJ)',
        message: emitCnpjRaw ? `Issuer <emit><CNPJ> "${emitCnpjRaw}" failed Modulo-11: ${emitCnpj.reason}` : 'Missing mandatory issuer <CNPJ> inside <emit>.',
        fix: 'Provide a valid 14-digit issuer CNPJ passing 2-digit Modulo-11 verification.',
      });
    }

    const destCnpjRaw = nodes.find((n) => n.path.endsWith('dest/CNPJ'))?.text || '';
    if (destCnpjRaw) {
      const destCnpj = validateBrazilCnpj(destCnpjRaw);
      if (!destCnpj.valid) {
        findings.push({
          id: 'BR_DEST_CNPJ_INVALID', severity: 'HIGH', rule: 'SEFAZ Rejeição 208 (dest/CNPJ)',
          message: `Recipient <dest><CNPJ> "${destCnpjRaw}" failed Modulo-11: ${destCnpj.reason}`,
          fix: 'Correct the 14-digit recipient <CNPJ> in <dest>.',
        });
      }
    }

    const vProd = parseOptionalAmount(firstEnding('ICMSTot/vProd')?.text);
    const vNF = parseOptionalAmount(firstEnding('ICMSTot/vNF')?.text);
    if (vNF === null || Number.isNaN(vNF)) {
      findings.push({ id: 'BR_VNF_TOTAL_MISSING', severity: 'CRITICAL', rule: 'NF-e ICMSTot/vNF', message: 'Missing mandatory invoice total <vNF> inside <total><ICMSTot>.', fix: 'Include <total><ICMSTot><vNF>1000.00</vNF></ICMSTot></total>.' });
    }

    const ibsCbsNode = nodes.find((n) => n.local === 'IBSCBS' || n.local === 'IBSCBSTot');
    const vCBS = parseOptionalAmount(nodes.find((n) => n.local === 'vCBS')?.text);
    const vIBS = parseOptionalAmount(nodes.find((n) => n.local === 'vIBS' || n.local === 'vIBSUF')?.text);
    if (!ibsCbsNode) {
      findings.push({
        id: 'BR_NT_2025_002_IBSCBS_MISSING', severity: 'HIGH', rule: 'NT 2025.002 Reforma Tributária (IBS/CBS)',
        message: 'Missing 2026 Reforma Tributária <IBSCBS> tax group (CBS federal & IBS state/municipal split).',
        fix: 'Add <IBSCBS> under <imposto> and <IBSCBSTot> under <total> with <vCBS> and <vIBS> per Nota Técnica 2025.002.',
      });
    } else if (vCBS === null && vIBS === null) {
      findings.push({
        id: 'BR_IBSCBS_AMOUNTS_MISSING', severity: 'MEDIUM', rule: 'NT 2025.002 vCBS / vIBS',
        message: '<IBSCBS> group is present but neither <vCBS> nor <vIBS>/<vIBSUF> amount elements were found.',
        fix: 'Populate test/transition CBS (0.9%) and IBS (0.1%) values in <vCBS> and <vIBS>.',
      });
    }

    const totalTax = (typeof vCBS === 'number' ? vCBS : 0) + (typeof vIBS === 'number' ? vIBS : 0);
    return finalizeGlobalResult({
      country: 'BR',
      format: 'BR_NFE_4_00_IBSCBS',
      invoiceId,
      currency: 'BRL',
      taxId: emitCnpjRaw || null,
      taxIdValid: emitCnpj.valid,
      totals: { taxExclusive: vProd, taxAmount: (vCBS !== null || vIBS !== null) ? round2(totalTax) : null, taxInclusive: vNF },
      taxBreakdown: { ibsCbsReady: Boolean(ibsCbsNode), vCBS, vIBS },
      findings,
    });
  }

  // --- FRANCE: Factur-X 1.07.2 / DGFiP Sept 2026 Reform (SIREN/SIRET/TVA + BT-47 Buyer SIREN) ---
  if (detected === 'FR') {
    const eu = validateEuEInvoice({ xml: rawXml });
    if (eu.syntax === 'UNKNOWN') {
      return finalizeGlobalResult({ country: 'FR', format: 'FACTUR_X_FR_2026', findings: eu.findings });
    }
    const findings = [...eu.findings];

    const sellerVat = eu.syntax === 'UBL_2_1'
      ? (nodes.find((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.path.endsWith('/PartyTaxScheme/CompanyID') && n.text)?.text?.trim() || '')
      : (nodes.find((n) => n.path.includes('/SellerTradeParty/') && n.path.endsWith('/SpecifiedTaxRegistration/ID') && ((n.attrs?.schemeID || '').toUpperCase() === 'VA' || (n.attrs?.schemeID || '').toUpperCase() === 'VAT'))?.text?.trim() ||
         nodes.find((n) => n.path.includes('/SellerTradeParty/') && n.path.endsWith('/SpecifiedTaxRegistration/ID') && n.text)?.text?.trim() || '');

    const sellerLegalId = eu.syntax === 'UBL_2_1'
      ? (nodes.find((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.path.endsWith('/PartyLegalEntity/CompanyID') && n.text)?.text?.trim() || '')
      : (nodes.find((n) => n.path.includes('/SellerTradeParty/') && n.path.endsWith('/SpecifiedLegalOrganization/ID') && n.text)?.text?.trim() || '');

    const vatCheck = sellerVat ? validateFrenchSirenSiret(sellerVat) : null;
    const legalCheck = sellerLegalId ? validateFrenchSirenSiret(sellerLegalId) : null;

    if (sellerVat && /^FR/i.test(sellerVat) && !vatCheck.valid) {
      findings.push({
        id: 'FR_SELLER_TVA_CHECKSUM_INVALID', severity: 'HIGH', rule: 'France TVA Key / SIREN Luhn (BT-31)',
        message: `Seller French Intra-EU VAT "${sellerVat}" failed checksum: ${vatCheck.reason}`,
        fix: 'Verify Seller FR TVA key ((12 + 3 * (SIREN % 97)) % 97) and 9-digit SIREN Luhn mod 10.',
      });
    }
    if (sellerLegalId && !legalCheck.valid) {
      findings.push({
        id: 'FR_SELLER_SIREN_INVALID', severity: 'HIGH', rule: 'France Seller SIREN/SIRET (BT-30)',
        message: `Seller legal identifier (BT-30) "${sellerLegalId}" failed INSEE validation: ${legalCheck.reason}`,
        fix: 'Provide a valid 9-digit SIREN or 14-digit SIRET (schemeID="0002") for Seller.',
      });
    }
    if (!sellerLegalId && (!vatCheck || !vatCheck.valid)) {
      findings.push({
        id: 'FR_SELLER_SIREN_INVALID', severity: 'HIGH', rule: 'France Seller SIREN/TVA (BT-30 / BT-31)',
        message: 'Seller must carry a valid French 9-digit SIREN / 14-digit SIRET (BT-30) or valid 13-char FR Intra-EU VAT (BT-31).',
        fix: 'Include <ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">732829320</ram:ID></ram:SpecifiedLegalOrganization> and valid FR TVA.',
      });
    }
    if (vatCheck?.valid && legalCheck?.valid && vatCheck.siren !== legalCheck.siren) {
      findings.push({
        id: 'FR_SELLER_SIREN_TVA_MISMATCH', severity: 'HIGH', rule: 'France Seller SIREN vs FR TVA',
        message: `Seller SIREN "${legalCheck.siren}" (BT-30) does not match SIREN "${vatCheck.siren}" embedded in FR VAT "${sellerVat}" (BT-31).`,
        fix: 'Ensure Seller SpecifiedLegalOrganization/ID and FR VAT number reference the same 9-digit SIREN.',
      });
    }

    const buyerSirenRaw = eu.syntax === 'UBL_2_1'
      ? (nodes.find((n) => n.path.startsWith('Invoice/AccountingCustomerParty/') && n.path.endsWith('/PartyLegalEntity/CompanyID') && n.text)?.text?.trim() ||
         nodes.find((n) => n.path.startsWith('Invoice/AccountingCustomerParty/') && n.local === 'CompanyID' && n.text)?.text?.trim() || '')
      : (nodes.find((n) => n.path.includes('/BuyerTradeParty/') && n.path.endsWith('/SpecifiedLegalOrganization/ID') && n.text)?.text?.trim() || '');
    const buyerCheck = buyerSirenRaw ? validateFrenchSirenSiret(buyerSirenRaw) : null;

    if (!buyerSirenRaw || !buyerCheck.valid) {
      findings.push({
        id: 'FR_DGFIP_2026_BUYER_SIREN_MISSING', severity: 'HIGH', rule: 'DGFiP Sept 2026 Reform — BT-47 Buyer SIREN',
        message: buyerSirenRaw
          ? `Buyer legal identifier BT-47 "${buyerSirenRaw}" failed INSEE SIREN/SIRET check: ${buyerCheck.reason}`
          : 'Missing mandatory B2B Buyer SIREN (BT-47) required by French DGFiP Sept 2026 PPF / PDP e-invoicing mandate.',
        fix: eu.syntax === 'UBL_2_1'
          ? 'Add <cac:PartyLegalEntity><cbc:RegistrationName>...</cbc:RegistrationName><cbc:CompanyID schemeID="0002">552100554</cbc:CompanyID></cac:PartyLegalEntity> under AccountingCustomerParty.'
          : 'Add <ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">552100554</ram:ID></ram:SpecifiedLegalOrganization> inside <ram:BuyerTradeParty>.',
      });
    }

    const primaryTaxId = sellerVat || sellerLegalId || null;
    const taxIdValid = Boolean(
      (vatCheck?.valid || legalCheck?.valid) &&
      (!sellerVat || !/^FR/i.test(sellerVat) || vatCheck?.valid) &&
      (!sellerLegalId || legalCheck?.valid) &&
      !findings.some((f) => f.id === 'BT_31_SELLER_VAT_INVALID' || f.id === 'FR_SELLER_SIREN_TVA_MISMATCH')
    );

    return finalizeGlobalResult({
      country: 'FR',
      format: 'FACTUR_X_FR_2026',
      invoiceId: eu.invoiceId,
      currency: eu.currency,
      taxId: primaryTaxId,
      taxIdValid,
      totals: eu.totals,
      findings,
    });
  }

  // --- SOUTH KOREA: NTS Standard e-Tax Invoice (국세청 전자세금계산서) & 사업자등록번호 ---
  if (detected === 'KR') {
    const findings = [];
    if (rootLocal !== 'TaxInvoice') {
      findings.push({
        id: 'KR_ETAX_ROOT_INVALID', severity: 'CRITICAL', rule: 'Korea NTS e-Tax Invoice Schema',
        message: `Expected Korean NTS e-Tax Invoice root element <TaxInvoice>, found <${rootLocal}>.`,
        fix: 'Generate NIPA/NTS standard e-Tax Invoice XML with <TaxInvoice> root element.',
      });
      return finalizeGlobalResult({ country: 'KR', format: 'KR_NTS_ETAX_INVOICE', findings });
    }

    const issueId =
      firstEnding('TaxInvoiceDocument/IssueID')?.text?.trim() ||
      firstExact('TaxInvoice/IssueID')?.text?.trim() ||
      firstEnding('/IssueID')?.text?.trim() || null;
    if (!issueId) {
      findings.push({
        id: 'KR_ETAX_ISSUE_ID_MISSING', severity: 'CRITICAL', rule: 'TaxInvoiceDocument/IssueID (승인번호)',
        message: 'Missing mandatory e-Tax Invoice approval/issue ID (<IssueID>).',
        fix: 'Provide the 24-digit NTS approval number in <TaxInvoiceDocument><IssueID>202612204100000100000842</IssueID>.',
      });
    }

    const rawIssueDt =
      firstEnding('TaxInvoiceDocument/IssueDateTime')?.text?.trim() ||
      firstExact('TaxInvoice/IssueDateTime')?.text?.trim() ||
      firstEnding('/IssueDateTime')?.text?.trim() || '';
    const dmCompact = rawIssueDt.match(/^(\d{4})(\d{2})(\d{2})(?:\d{6})?$/);
    const dmIso = rawIssueDt.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
    const dm = dmCompact || dmIso;
    if (!dm || !isValidCalendarDate(dm[1], dm[2], dm[3])) {
      findings.push({
        id: 'KR_ETAX_ISSUE_DATE_INVALID', severity: 'CRITICAL', rule: 'TaxInvoiceDocument/IssueDateTime (작성일자)',
        message: `Missing or invalid <IssueDateTime> "${rawIssueDt}" (expected YYYYMMDD or YYYY-MM-DD).`,
        fix: 'Set <TaxInvoiceDocument><IssueDateTime>20261220</IssueDateTime> as an 8-digit calendar date.',
      });
    }

    const supplierBrnRaw =
      nodes.find((n) => n.path.includes('InvoicerParty/') && (n.path.endsWith('InvoicerParty/ID') || n.local === 'TaxRegistrationID') && n.text)?.text?.trim() || '';
    const supplierCheck = validateKoreanBrn(supplierBrnRaw);
    if (!supplierBrnRaw || !supplierCheck.valid) {
      findings.push({
        id: 'KR_INVOICER_BRN_INVALID', severity: 'CRITICAL', rule: 'InvoicerParty 사업자등록번호 Checksum',
        message: supplierBrnRaw
          ? `Supplier (공급자) BRN "${supplierBrnRaw}" failed NTS checksum: ${supplierCheck.reason}`
          : 'Missing mandatory Supplier (공급자) Business Registration Number (<InvoicerParty><ID>).',
        fix: 'Provide a valid 10-digit Korean 사업자등록번호 in <InvoicerParty><ID>1248100998</ID>.',
      });
    }

    const hasInvoicee = nodes.some((n) => n.local === 'InvoiceeParty');
    const buyerTypeCode = nodes.find((n) => n.path.includes('InvoiceeParty/') && n.local === 'TypeCode' && n.text)?.text?.trim() || '';
    const buyerBrnRaw =
      nodes.find((n) => n.path.includes('InvoiceeParty/') && (n.path.endsWith('InvoiceeParty/ID') || n.local === 'TaxRegistrationID') && n.text)?.text?.trim() || '';
    const buyerDigits = buyerBrnRaw.replace(/[\s-]/g, '');
    if (!hasInvoicee) {
      findings.push({
        id: 'KR_INVOICEE_MISSING', severity: 'CRITICAL', rule: 'InvoiceeParty (공급받는자)',
        message: 'Missing mandatory Buyer section (<InvoiceeParty>).',
        fix: 'Include <InvoiceeParty> with <ID>, <TypeCode> (01=사업자, 02=개인, 03=외국인), and <Name>.',
      });
    } else if (buyerTypeCode === '01' || /^\d{10}$/.test(buyerDigits) || (!buyerTypeCode && buyerBrnRaw)) {
      const buyerCheck = validateKoreanBrn(buyerBrnRaw);
      if (!buyerBrnRaw || !buyerCheck.valid) {
        findings.push({
          id: 'KR_INVOICEE_BRN_INVALID', severity: 'HIGH', rule: 'InvoiceeParty 사업자등록번호 Checksum',
          message: buyerBrnRaw
            ? `Buyer (공급받는자) BRN "${buyerBrnRaw}" failed NTS checksum: ${buyerCheck.reason}`
            : 'Missing B2B Buyer (공급받는자) 10-digit 사업자등록번호 in <InvoiceeParty><ID>.',
          fix: 'Provide a valid 10-digit buyer 사업자등록번호 or set <TypeCode>02</TypeCode> for B2C individual recipients.',
        });
      }
    }

    const chargeTotal = parseOptionalAmount(nodes.find((n) => n.local === 'ChargeTotalAmount' && n.text)?.text);
    const taxTotal = parseOptionalAmount(nodes.find((n) => n.local === 'TaxTotalAmount' && n.text)?.text);
    const grandTotal = parseOptionalAmount(nodes.find((n) => n.local === 'GrandTotalAmount' && n.text)?.text);
    if (chargeTotal === null || Number.isNaN(chargeTotal) || grandTotal === null || Number.isNaN(grandTotal)) {
      findings.push({
        id: 'KR_ETAX_TOTALS_MISSING', severity: 'CRITICAL', rule: 'SpecifiedMonetarySummation (합계금액)',
        message: 'Missing <ChargeTotalAmount> (공급가액) or <GrandTotalAmount> (총액) in <SpecifiedMonetarySummation>.',
        fix: 'Include <ChargeTotalAmount>, <TaxTotalAmount>, and <GrandTotalAmount> inside <SpecifiedMonetarySummation>.',
      });
    } else {
      const effectiveTax = taxTotal !== null && !Number.isNaN(taxTotal) ? taxTotal : 0;
      if (Number.isNaN(taxTotal) || Math.abs((chargeTotal + effectiveTax) - grandTotal) > 1.0) {
        findings.push({
          id: 'KR_ETAX_TOTALS_MISMATCH', severity: 'CRITICAL', rule: 'NTS 합계금액 검증 (공급가액 + 세액 = 총액)',
          message: `ChargeTotalAmount (${chargeTotal}) + TaxTotalAmount (${effectiveTax}) != GrandTotalAmount (${grandTotal}) within ±1 KRW.`,
          fix: 'Ensure GrandTotalAmount equals ChargeTotalAmount (공급가액) + TaxTotalAmount (세액) within 1 KRW.',
        });
      }
    }

    const currency = firstEnding('/CurrencyCode')?.text?.trim().toUpperCase() || 'KRW';
    return finalizeGlobalResult({
      country: 'KR',
      format: 'KR_NTS_ETAX_INVOICE',
      invoiceId: issueId,
      currency,
      taxId: supplierCheck.valid ? supplierCheck.normalized : (supplierBrnRaw || null),
      taxIdValid: supplierCheck.valid,
      totals: { taxExclusive: chargeTotal, taxAmount: taxTotal, taxInclusive: grandTotal },
      findings,
    });
  }

  // --- ITALY: FatturaPA v1.2.2 (SDI) & Partita IVA / Codice Fiscale ---
  if (detected === 'IT') {
    const findings = [];
    if (rootLocal !== 'FatturaElettronica') {
      findings.push({
        id: 'IT_FATTURAPA_ROOT_INVALID', severity: 'CRITICAL', rule: 'SDI FatturaPA v1.2.2 Schema',
        message: `Expected Italian SDI <FatturaElettronica> root element, found <${rootLocal}>.`,
        fix: 'Use <p:FatturaElettronica versione="FPR12"> conforming to Agenzia delle Entrate FatturaPA v1.2.2.',
      });
      return finalizeGlobalResult({ country: 'IT', format: 'FATTURAPA_1_2_2', findings });
    }

    const fmtTx = firstEnding('DatiTrasmissione/FormatoTrasmissione')?.text?.trim() || '';
    if (!['FPR12', 'FPA12', 'FSM10'].includes(fmtTx)) {
      findings.push({
        id: 'IT_SDI_00428_FORMATO_INVALID', severity: 'CRITICAL', rule: 'SDI Error 00428 (FormatoTrasmissione)',
        message: `Missing or invalid <FormatoTrasmissione> "${fmtTx}" (must be FPR12 for B2B/B2C, FPA12 for PA, or FSM10).`,
        fix: 'Set <FormatoTrasmissione>FPR12</FormatoTrasmissione> (and matching versione attribute on FatturaElettronica).',
      });
    }

    const codDest = firstEnding('DatiTrasmissione/CodiceDestinatario')?.text?.trim() || '';
    const pecDest = firstEnding('DatiTrasmissione/PECDestinatario')?.text?.trim() || '';
    const expectedLen = fmtTx === 'FPA12' ? 6 : 7;
    if (!codDest || (fmtTx === 'FPA12' ? !/^[A-Z0-9]{6}$/.test(codDest) : !/^[A-Z0-9]{7}$/.test(codDest))) {
      findings.push({
        id: 'IT_SDI_00311_CODICE_DESTINATARIO_INVALID', severity: 'CRITICAL', rule: 'SDI Error 00311 (CodiceDestinatario)',
        message: `Invalid <CodiceDestinatario> "${codDest}" (expected ${expectedLen} uppercase alphanumeric chars, e.g. "0000000" + PEC or 7-char SDI hub code, or "XXXXXXX" for foreign buyers).`,
        fix: 'Set a valid 7-character SDI CodiceDestinatario (or "0000000" with <PECDestinatario>).',
      });
    } else if (codDest === '0000000' && !pecDest) {
      findings.push({
        id: 'IT_SDI_PEC_RECOMMENDED', severity: 'MEDIUM', rule: 'SDI CodiceDestinatario 0000000',
        message: 'CodiceDestinatario is "0000000" without <PECDestinatario> (relies on buyer Cassetto Fiscale pre-registered address).',
        fix: 'Include <PECDestinatario>fatture@pec.cliente.it</PECDestinatario> or buyer 7-char SDI code.',
      });
    }

    const sellerPivaRaw = nodes.find((n) => n.path.includes('CedentePrestatore/') && n.path.endsWith('IdFiscaleIVA/IdCodice') && n.text)?.text?.trim() || '';
    const sellerPiva = validateItalianTaxId(sellerPivaRaw);
    if (!sellerPivaRaw || !sellerPiva.valid || sellerPiva.type !== 'PARTITA_IVA') {
      findings.push({
        id: 'IT_SDI_00301_CEDENTE_PIVA_INVALID', severity: 'CRITICAL', rule: 'SDI Error 00301 (CedentePrestatore Partita IVA)',
        message: sellerPivaRaw ? `Seller Partita IVA "${sellerPivaRaw}" failed Modulo-10: ${sellerPiva.reason}` : 'Missing mandatory Seller <IdFiscaleIVA><IdCodice> in <CedentePrestatore>.',
        fix: 'Provide a valid 11-digit Italian Partita IVA inside <CedentePrestatore><DatiAnagrafici><IdFiscaleIVA><IdCodice>.',
      });
    }

    const buyerCountry = nodes.find((n) => n.path.includes('CessionarioCommittente/') && n.path.endsWith('IdFiscaleIVA/IdPaese') && n.text)?.text?.trim().toUpperCase() || '';
    const buyerPivaRaw = nodes.find((n) => n.path.includes('CessionarioCommittente/') && n.path.endsWith('IdFiscaleIVA/IdCodice') && n.text)?.text?.trim() || '';
    const buyerCfRaw = nodes.find((n) => n.path.includes('CessionarioCommittente/') && n.local === 'CodiceFiscale' && n.text)?.text?.trim() || '';
    if (!buyerPivaRaw && !buyerCfRaw) {
      findings.push({
        id: 'IT_SDI_00417_CESSIONARIO_ID_MISSING', severity: 'CRITICAL', rule: 'SDI Error 00417 (CessionarioCommittente ID)',
        message: 'CessionarioCommittente (Buyer) must specify at least <IdFiscaleIVA> or <CodiceFiscale>.',
        fix: 'Include buyer 11-digit Partita IVA or 16-character Codice Fiscale under <CessionarioCommittente><DatiAnagrafici>.',
      });
    } else {
      if (buyerPivaRaw && (!buyerCountry || buyerCountry === 'IT')) {
        const bCheck = validateItalianTaxId(buyerPivaRaw);
        if (!bCheck.valid) {
          findings.push({
            id: 'IT_SDI_00305_CESSIONARIO_PIVA_INVALID', severity: 'HIGH', rule: 'SDI Error 00305 (Buyer Partita IVA)',
            message: `Buyer Italian Partita IVA "${buyerPivaRaw}" failed checksum: ${bCheck.reason}`,
            fix: 'Correct the 11-digit buyer <IdCodice> or set foreign <IdPaese> with CodiceDestinatario "XXXXXXX".',
          });
        }
      }
      if (buyerCfRaw) {
        const cfCheck = validateItalianTaxId(buyerCfRaw);
        if (!cfCheck.valid) {
          findings.push({
            id: 'IT_SDI_00306_CODICE_FISCALE_INVALID', severity: 'HIGH', rule: 'SDI Error 00306 (Buyer CodiceFiscale)',
            message: `Buyer Codice Fiscale "${buyerCfRaw}" failed checksum: ${cfCheck.reason}`,
            fix: 'Verify the 16-char alphanumeric Codice Fiscale CIN letter (or 11-digit numeric corporate Codice Fiscale).',
          });
        }
      }
    }

    const invoiceId = firstEnding('DatiGeneraliDocumento/Numero')?.text?.trim() || null;
    const issueDate = firstEnding('DatiGeneraliDocumento/Data')?.text?.trim() || '';
    const currency = firstEnding('DatiGeneraliDocumento/Divisa')?.text?.trim().toUpperCase() || 'EUR';
    if (!invoiceId) {
      findings.push({ id: 'IT_NUMERO_MISSING', severity: 'CRITICAL', rule: 'DatiGeneraliDocumento/Numero', message: 'Missing mandatory invoice number <Numero>.', fix: 'Add <Numero>FPR-2026/108</Numero> in <DatiGeneraliDocumento>.' });
    }
    const dm = issueDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dm || !isValidCalendarDate(dm[1], dm[2], dm[3])) {
      findings.push({ id: 'IT_DATA_INVALID', severity: 'CRITICAL', rule: 'DatiGeneraliDocumento/Data', message: `Invalid or missing <Data> "${issueDate}" (expected YYYY-MM-DD).`, fix: 'Set <Data>2026-12-20</Data>.' });
    }

    const riepiloghi = nodes.filter((n) => n.local === 'DatiRiepilogo');
    let sumImponibile = 0;
    let sumImposta = 0;
    for (const r of riepiloghi) {
      const imp = parseOptionalAmount(r.children.find((c) => c.local === 'ImponibileImporto')?.text);
      const aliq = parseOptionalAmount(r.children.find((c) => c.local === 'AliquotaIVA')?.text);
      const tax = parseOptionalAmount(r.children.find((c) => c.local === 'Imposta')?.text);
      const natura = r.children.find((c) => c.local === 'Natura')?.text?.trim() || '';
      if (typeof imp === 'number') sumImponibile += imp;
      if (typeof tax === 'number') sumImposta += tax;
      if (aliq === 0 && !natura) {
        findings.push({
          id: 'IT_SDI_00400_NATURA_MISSING', severity: 'CRITICAL', rule: 'SDI Error 00400 (AliquotaIVA 0% without Natura)',
          message: 'DatiRiepilogo has <AliquotaIVA>0.00</AliquotaIVA> without mandatory <Natura> exemption code (e.g. N2.2, N3.2, N4).',
          fix: 'Specify exact sub-code <Natura>N3.2</Natura> (N1..N7; top-level N2/N3/N6 require sub-codes in FatturaPA v1.2.2).',
        });
      }
      if (typeof imp === 'number' && typeof aliq === 'number' && typeof tax === 'number') {
        const expTax = round2(imp * (aliq / 100));
        if (Math.abs(expTax - tax) > 0.02) {
          findings.push({
            id: 'IT_SDI_00422_IMPOSTA_MISMATCH', severity: 'CRITICAL', rule: 'SDI Error 00422 (DatiRiepilogo Imposta)',
            message: `Imposta (${tax}) does not match ImponibileImporto (${imp}) * AliquotaIVA (${aliq}%) = ${expTax}.`,
            fix: 'Reconcile <Imposta> in <DatiRiepilogo> to within ±0.01 EUR.',
          });
        }
      }
    }

    const importoTotale = parseOptionalAmount(firstEnding('DatiGeneraliDocumento/ImportoTotaleDocumento')?.text);
    const computedGross = riepiloghi.length ? round2(sumImponibile + sumImposta) : null;

    return finalizeGlobalResult({
      country: 'IT',
      format: 'FATTURAPA_1_2_2',
      invoiceId,
      currency,
      taxId: sellerPivaRaw || null,
      taxIdValid: sellerPiva.valid,
      totals: {
        taxExclusive: riepiloghi.length ? round2(sumImponibile) : null,
        taxAmount: riepiloghi.length ? round2(sumImposta) : null,
        taxInclusive: importoTotale ?? computedGross,
      },
      findings,
    });
  }

  // --- SPAIN: AEAT VeriFactu 2026 (RD 1007/2023 / Orden HAC/1177/2024) & NIF/NIE/CIF ---
  if (detected === 'ES') {
    const findings = [];
    const hasAlta = rootLocal === 'RegistroAlta' || rootLocal === 'RegFactuSistemaFacturacion' || nodes.some((n) => n.local === 'RegistroAlta');
    if (!hasAlta) {
      findings.push({
        id: 'ES_VERIFACTU_ROOT_INVALID', severity: 'CRITICAL', rule: 'AEAT VeriFactu Orden HAC/1177/2024',
        message: `Expected Spanish AEAT VeriFactu <RegFactuSistemaFacturacion> or <RegistroAlta> XML, found <${rootLocal}>.`,
        fix: 'Generate AEAT VeriFactu XML containing <RegistroAlta> with <IDFactura>, <TipoFactura>, <CuotaTotal>, <ImporteTotal>, and SHA-256 <Huella>.',
      });
      return finalizeGlobalResult({ country: 'ES', format: 'ES_AEAT_VERIFACTU', findings });
    }

    const emisorNifRaw =
      firstEnding('IDEmisorFactura')?.text?.trim() ||
      nodes.find((n) => (n.path.includes('ObligadoEmision/') || n.path.includes('Cabecera/')) && n.local === 'NIF' && n.text)?.text?.trim() || '';
    const emisorCheck = validateSpanishTaxId(emisorNifRaw);
    if (!emisorNifRaw || !emisorCheck.valid) {
      findings.push({
        id: 'ES_VERIFACTU_EMISOR_NIF_INVALID', severity: 'CRITICAL', rule: 'AEAT VeriFactu IDEmisorFactura (NIF/CIF)',
        message: emisorNifRaw ? `Issuer NIF/CIF "${emisorNifRaw}" failed AEAT checksum: ${emisorCheck.reason}` : 'Missing mandatory issuer <IDEmisorFactura> / <ObligadoEmision><NIF>.',
        fix: 'Provide a valid 9-character Spanish NIF, NIE, or corporate CIF in <IDEmisorFactura>.',
      });
    }

    const invoiceId = firstEnding('NumSerieFactura')?.text?.trim() || null;
    if (!invoiceId) {
      findings.push({ id: 'ES_NUM_SERIE_MISSING', severity: 'CRITICAL', rule: 'IDFactura/NumSerieFactura', message: 'Missing <NumSerieFactura> invoice series & number.', fix: 'Add <NumSerieFactura>VF-2026-0001</NumSerieFactura> inside <IDFactura>.' });
    }

    const fechaExp = firstEnding('FechaExpedicionFactura')?.text?.trim() || '';
    const dmEs = fechaExp.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    const dmIso = fechaExp.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dmIso) {
      findings.push({
        id: 'ES_VERIFACTU_DATE_FORMAT_DDMMYYYY', severity: 'HIGH', rule: 'AEAT VeriFactu FechaExpedicionFactura (DD-MM-YYYY)',
        message: `<FechaExpedicionFactura> "${fechaExp}" uses YYYY-MM-DD; AEAT VeriFactu XSD strictly mandates DD-MM-YYYY.`,
        fix: `Format date as "${dmIso[3]}-${dmIso[2]}-${dmIso[1]}" (DD-MM-YYYY).`,
      });
    } else if (!dmEs || !isValidCalendarDate(dmEs[3], dmEs[2], dmEs[1])) {
      findings.push({
        id: 'ES_VERIFACTU_DATE_INVALID', severity: 'CRITICAL', rule: 'IDFactura/FechaExpedicionFactura',
        message: `Missing or invalid <FechaExpedicionFactura> "${fechaExp}" (must be DD-MM-YYYY).`,
        fix: 'Set <FechaExpedicionFactura>20-12-2026</FechaExpedicionFactura>.',
      });
    }

    const tipoFactura = firstEnding('TipoFactura')?.text?.trim() || '';
    if (!['F1', 'F2', 'F3', 'R1', 'R2', 'R3', 'R4', 'R5'].includes(tipoFactura)) {
      findings.push({
        id: 'ES_TIPO_FACTURA_INVALID', severity: 'CRITICAL', rule: 'RegistroAlta/TipoFactura',
        message: `Missing or invalid <TipoFactura> "${tipoFactura}" (expected F1 standard, F2 simplified, F3, or R1..R5 rectificativa).`,
        fix: 'Set <TipoFactura>F1</TipoFactura> for standard B2B invoices or <TipoFactura>F2</TipoFactura> for simplified tickets.',
      });
    }

    const destNifRaw = nodes.find((n) => n.path.includes('Destinatarios/') && n.local === 'NIF' && n.text)?.text?.trim() || '';
    const hasIdOtro = nodes.some((n) => n.path.includes('Destinatarios/') && n.local === 'IDOtro');
    if (tipoFactura === 'F1' && !destNifRaw && !hasIdOtro) {
      findings.push({
        id: 'ES_F1_DESTINATARIO_MISSING', severity: 'HIGH', rule: 'AEAT VeriFactu TipoFactura F1 Destinatarios',
        message: 'Standard B2B invoice (<TipoFactura>F1</TipoFactura>) requires <Destinatarios> with Spanish <NIF> or foreign <IDOtro>.',
        fix: 'Add <Destinatarios><IDDestinatario><NombreRazon>...</NombreRazon><NIF>B12345674</NIF></IDDestinatario></Destinatarios>.',
      });
    } else if (destNifRaw) {
      const destCheck = validateSpanishTaxId(destNifRaw);
      if (!destCheck.valid) {
        findings.push({
          id: 'ES_DESTINATARIO_NIF_INVALID', severity: 'HIGH', rule: 'Destinatarios/IDDestinatario/NIF',
          message: `Recipient NIF/CIF "${destNifRaw}" failed AEAT checksum: ${destCheck.reason}`,
          fix: 'Correct recipient 9-character Spanish NIF/NIE/CIF or use <IDOtro> for non-Spanish EU/foreign buyers.',
        });
      }
    }

    const huella = firstEnding('Huella')?.text?.trim() || '';
    const tipoHuella = firstEnding('TipoHuella')?.text?.trim() || '01';
    const primerRegistro = firstEnding('Encadenamiento/PrimerRegistro')?.text?.trim().toUpperCase() || '';
    const prevHuella = firstEnding('RegistroAnterior/Huella')?.text?.trim() || '';
    if (!/^[0-9A-F]{64}$/i.test(huella)) {
      findings.push({
        id: 'ES_VERIFACTU_HUELLA_SHA256_INVALID', severity: 'CRITICAL', rule: 'Orden HAC/1177/2024 Art. 13 (Huella SHA-256)',
        message: `Missing or invalid 64-hex-character SHA-256 invoice chain hash <Huella> "${huella}".`,
        fix: 'Compute 64-char uppercase hexadecimal SHA-256 hash (<TipoHuella>01</TipoHuella>) over canonical VeriFactu fields.',
      });
    }
    if (primerRegistro !== 'S' && !/^[0-9A-F]{64}$/i.test(prevHuella)) {
      findings.push({
        id: 'ES_VERIFACTU_ENCADENAMIENTO_MISSING', severity: 'HIGH', rule: 'VeriFactu Encadenamiento (Hash Chain)',
        message: 'Missing hash-chain anchor: specify either <PrimerRegistro>S</PrimerRegistro> or <RegistroAnterior> with 64-hex <Huella>.',
        fix: 'Include <Encadenamiento><RegistroAnterior><IDEmisorFactura>...</IDEmisorFactura><Huella>...</Huella></RegistroAnterior></Encadenamiento>.',
      });
    }
    if (tipoHuella && tipoHuella !== '01') {
      findings.push({ id: 'ES_TIPO_HUELLA_UNSUPPORTED', severity: 'MEDIUM', rule: 'TipoHuella', message: `Unexpected <TipoHuella> "${tipoHuella}" (AEAT specifies "01" for SHA-256).`, fix: 'Use <TipoHuella>01</TipoHuella>.' });
    }

    const baseInputs = nodes.filter((n) => n.local === 'BaseImponibleOimporteNoSujeto' && n.text).map((n) => parseOptionalAmount(n.text)).filter((v) => typeof v === 'number');
    const sumBase = baseInputs.length ? round2(baseInputs.reduce((a, b) => a + b, 0)) : null;
    const cuotaTotal = parseOptionalAmount(firstEnding('CuotaTotal')?.text);
    const importeTotal = parseOptionalAmount(firstEnding('ImporteTotal')?.text);
    if (cuotaTotal === null || importeTotal === null) {
      findings.push({
        id: 'ES_VERIFACTU_TOTALS_MISSING', severity: 'CRITICAL', rule: 'RegistroAlta CuotaTotal / ImporteTotal',
        message: 'Missing mandatory <CuotaTotal> or <ImporteTotal> on <RegistroAlta>.',
        fix: 'Provide <CuotaTotal>210.00</CuotaTotal> and <ImporteTotal>1210.00</ImporteTotal>.',
      });
    } else if (sumBase !== null && Math.abs(round2(sumBase + cuotaTotal) - importeTotal) > 0.02) {
      findings.push({
        id: 'ES_VERIFACTU_TOTALS_MISMATCH', severity: 'CRITICAL', rule: 'AEAT VeriFactu Desglose vs ImporteTotal',
        message: `Sum of BaseImponible (${sumBase}) + CuotaTotal (${cuotaTotal}) != ImporteTotal (${importeTotal}).`,
        fix: 'Reconcile <DetalleDesglose> bases, <CuotaTotal>, and <ImporteTotal>.',
      });
    }

    return finalizeGlobalResult({
      country: 'ES',
      format: 'ES_AEAT_VERIFACTU',
      invoiceId,
      currency: 'EUR',
      taxId: emisorCheck.normalized || emisorNifRaw || null,
      taxIdValid: emisorCheck.valid,
      totals: { taxExclusive: sumBase, taxAmount: cuotaTotal, taxInclusive: importeTotal },
      findings,
    });
  }

  // --- UAE: PINT-AE UBL 2.1 (Mandatory Jan 1, 2027 >= AED 50M / Jul 1, 2027 All B2B) ---
  if (detected === 'AE') {
    const findings = [];
    const invoiceId = firstExact('Invoice/ID')?.text?.trim() || null;
    const issueDate = firstExact('Invoice/IssueDate')?.text?.trim() || '';
    const currency = firstExact('Invoice/DocumentCurrencyCode')?.text?.trim().toUpperCase() || null;
    const custId = firstExact('Invoice/CustomizationID')?.text?.trim() || '';
    const sellerTrn = nodes.find((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.local === 'CompanyID' && n.text)?.text?.trim() || '';
    const trnCheck = validateUaeTrn(sellerTrn);
    if (!invoiceId) findings.push({ id: 'AE_INVOICE_ID_MISSING', severity: 'CRITICAL', rule: 'PINT-AE BT-1', message: 'Missing <cbc:ID> invoice number.', fix: 'Add <cbc:ID>INV-2027-0001</cbc:ID>.' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate)) findings.push({ id: 'AE_ISSUE_DATE_INVALID', severity: 'CRITICAL', rule: 'PINT-AE BT-2', message: `Invalid or missing <cbc:IssueDate> "${issueDate}".`, fix: 'Use ISO YYYY-MM-DD.' });
    if (!custId.toLowerCase().includes('pint')) findings.push({ id: 'AE_PINT_CUSTOMIZATION_MISSING', severity: 'HIGH', rule: 'UAE MoF PINT-AE', message: 'Missing PINT-AE <cbc:CustomizationID> (expected urn:peppol:pint:billing-1@ae-1).', fix: 'Add <cbc:CustomizationID>urn:peppol:pint:billing-1@ae-1</cbc:CustomizationID>.' });
    if (!trnCheck.valid) findings.push({ id: 'AE_TRN_INVALID', severity: 'CRITICAL', rule: 'UAE FTA TRN (15 digits)', message: trnCheck.reason, fix: 'Provide a 15-digit UAE TRN starting with 100 in AccountingSupplierParty/Party/PartyTaxScheme/CompanyID.' });
    const taxExclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxExclusiveAmount')?.text);
    const taxAmount = parseOptionalAmount(firstExact('Invoice/TaxTotal/TaxAmount')?.text);
    const taxInclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxInclusiveAmount')?.text);
    if (taxExclusive !== null && taxInclusive !== null && Math.abs(round2(taxExclusive + (taxAmount ?? 0)) - taxInclusive) > 0.02) {
      findings.push({ id: 'AE_TOTALS_MISMATCH', severity: 'CRITICAL', rule: 'PINT-AE Totals', message: `taxExclusive (${taxExclusive}) + taxAmount (${taxAmount ?? 0}) != taxInclusive (${taxInclusive}).`, fix: 'Reconcile LegalMonetaryTotal and TaxTotal.' });
    }
    return finalizeGlobalResult({ country: 'AE', format: 'AE_PINT_AE_UBL', invoiceId, currency: currency || 'AED', taxId: trnCheck.normalized || sellerTrn || null, taxIdValid: trnCheck.valid, totals: { taxExclusive, taxAmount, taxInclusive }, findings });
  }

  // --- ISRAEL: Israel Invoices / SHAAM Allocation Number (NIS 5,000 threshold since June 1, 2026) ---
  if (detected === 'IL') {
    const findings = [];
    const invoiceId = firstExact('Invoice/ID')?.text?.trim() || firstEnding('InvoiceID')?.text?.trim() || null;
    const currency = firstExact('Invoice/DocumentCurrencyCode')?.text?.trim().toUpperCase() || 'ILS';
    const sellerId = nodes.find((n) => (n.path.startsWith('Invoice/AccountingSupplierParty/') && n.local === 'CompanyID') || n.local === 'DealerNumber' || n.local === 'VatId')?.text?.trim() || '';
    const idCheck = validateIsraelTaxId(sellerId);
    if (!idCheck.valid) findings.push({ id: 'IL_TAX_ID_CHECKSUM_INVALID', severity: 'CRITICAL', rule: 'Israel ITA ח.פ. / ע.מ. Modulo-10', message: idCheck.reason, fix: 'Provide a valid 9-digit Israeli Company/VAT ID passing Luhn Modulo-10.' });
    const taxExclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxExclusiveAmount')?.text || firstEnding('AmountBeforeVAT')?.text);
    const taxAmount = parseOptionalAmount(firstExact('Invoice/TaxTotal/TaxAmount')?.text || firstEnding('VATAmount')?.text);
    const taxInclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxInclusiveAmount')?.text || firstEnding('TotalAmount')?.text);
    const hasAlloc = nodes.some((n) => (n.local === 'AllocationNumber' && n.text?.trim()) || (n.path === 'Invoice/AdditionalDocumentReference/ID' && /alloc/i.test(n.text || '')));
    if (taxExclusive !== null && taxExclusive >= 5000 && !hasAlloc) {
      findings.push({ id: 'IL_ALLOCATION_NUMBER_MISSING', severity: 'HIGH', rule: 'Israel Invoices (June 2026 NIS 5,000 Threshold)', message: `B2B invoice net amount ${taxExclusive} ${currency} meets/exceeds the NIS 5,000 threshold (since June 1, 2026) but no ITA Allocation Number was found.`, fix: 'Request an Allocation Number via the Israel Tax Authority (SHAAM) API and attach it to the invoice.' });
    }
    return finalizeGlobalResult({ country: 'IL', format: 'IL_ISRAEL_INVOICES', invoiceId, currency, taxId: idCheck.normalized || sellerId || null, taxIdValid: idCheck.valid, totals: { taxExclusive, taxAmount, taxInclusive }, findings });
  }

  // --- SINGAPORE: InvoiceNow (PINT-SG UBL 2.1) & ACRA UEN ---
  if (detected === 'SG') {
    const findings = [];
    const invoiceId = firstExact('Invoice/ID')?.text?.trim() || null;
    const issueDate = firstExact('Invoice/IssueDate')?.text?.trim() || '';
    const currency = firstExact('Invoice/DocumentCurrencyCode')?.text?.trim().toUpperCase() || null;
    const custId = firstExact('Invoice/CustomizationID')?.text?.trim() || '';
    const sellerUen = nodes.find((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.local === 'CompanyID' && n.text)?.text?.trim() || '';
    const uenCheck = validateSingaporeUen(sellerUen);
    if (!invoiceId) findings.push({ id: 'SG_INVOICE_ID_MISSING', severity: 'CRITICAL', rule: 'PINT-SG BT-1', message: 'Missing <cbc:ID> invoice number.', fix: 'Add <cbc:ID>INV-SG-2026-0001</cbc:ID>.' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate)) findings.push({ id: 'SG_ISSUE_DATE_INVALID', severity: 'CRITICAL', rule: 'PINT-SG BT-2', message: `Invalid or missing <cbc:IssueDate> "${issueDate}".`, fix: 'Use ISO YYYY-MM-DD.' });
    if (!custId.toLowerCase().includes('pint')) findings.push({ id: 'SG_PINT_CUSTOMIZATION_MISSING', severity: 'HIGH', rule: 'IMDA InvoiceNow PINT-SG', message: 'Missing PINT-SG <cbc:CustomizationID> (expected urn:peppol:pint:billing-1@sg-1).', fix: 'Add <cbc:CustomizationID>urn:peppol:pint:billing-1@sg-1</cbc:CustomizationID>.' });
    if (!uenCheck.valid) findings.push({ id: 'SG_UEN_INVALID', severity: 'CRITICAL', rule: 'Singapore ACRA UEN', message: uenCheck.reason, fix: 'Provide a valid 9-char or 10-char ACRA UEN.' });
    const taxExclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxExclusiveAmount')?.text);
    const taxAmount = parseOptionalAmount(firstExact('Invoice/TaxTotal/TaxAmount')?.text);
    const taxInclusive = parseOptionalAmount(firstExact('Invoice/LegalMonetaryTotal/TaxInclusiveAmount')?.text);
    if (taxExclusive !== null && taxInclusive !== null && Math.abs(round2(taxExclusive + (taxAmount ?? 0)) - taxInclusive) > 0.02) {
      findings.push({ id: 'SG_TOTALS_MISMATCH', severity: 'CRITICAL', rule: 'PINT-SG Totals', message: `taxExclusive (${taxExclusive}) + taxAmount (${taxAmount ?? 0}) != taxInclusive (${taxInclusive}).`, fix: 'Reconcile LegalMonetaryTotal and TaxTotal.' });
    }
    return finalizeGlobalResult({ country: 'SG', format: 'SG_PINT_SG_UBL', invoiceId, currency: currency || 'SGD', taxId: uenCheck.normalized || sellerUen || null, taxIdValid: uenCheck.valid, totals: { taxExclusive, taxAmount, taxInclusive }, findings });
  }

  // --- GERMANY / EU EN 16931 FALLBACK ---
  const eu = validateEuEInvoice({ xml: rawXml });
  const findings = [...eu.findings];
  if (detected === 'DE' && eu.syntax !== 'UNKNOWN') {
    const buyerRef = eu.syntax === 'UBL_2_1'
      ? firstExact('Invoice/BuyerReference')?.text
      : firstEnding('/BuyerTradeParty/BuyerReference')?.text;
    if (!buyerRef) {
      findings.push({
        id: 'DE_BT_10_LEITWEG_ID_MISSING', severity: 'MEDIUM', rule: 'XRechnung BR-DE-15 (BT-10)',
        message: 'German XRechnung recommends/requires BuyerReference (BT-10 / Leitweg-ID for B2G and routing reference for B2B).',
        fix: eu.syntax === 'UBL_2_1' ? 'Add <cbc:BuyerReference>991-12345-67</cbc:BuyerReference>.' : 'Add <ram:BuyerReference>991-12345-67</ram:BuyerReference> inside <ram:BuyerTradeParty>.',
      });
    }
  }
  const sellerVat = eu.syntax === 'UBL_2_1'
    ? nodes.find((n) => n.path.startsWith('Invoice/AccountingSupplierParty/') && n.path.endsWith('/PartyTaxScheme/CompanyID'))?.text || null
    : nodes.find((n) => n.path.includes('/SellerTradeParty/') && n.path.endsWith('/SpecifiedTaxRegistration/ID'))?.text || null;
  const sellerVatInvalid = findings.some((f) => f.id === 'BT_31_SELLER_VAT_INVALID');

  return finalizeGlobalResult({
    country: detected === 'DE' ? 'DE' : 'EU',
    format: eu.syntax,
    invoiceId: eu.invoiceId,
    currency: eu.currency,
    taxId: sellerVat,
    taxIdValid: Boolean(sellerVat && !sellerVatInvalid),
    totals: eu.totals,
    findings,
  });
}
