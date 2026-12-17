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

export function validateEuEInvoice(input = {}) {
  const rawXml = typeof input === 'string' ? input : input?.xml;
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

  const firstExact = (p) => nodes.find((n) => n.path === p);
  const firstEnding = (suffix) => nodes.find((n) => n.path.endsWith(suffix));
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