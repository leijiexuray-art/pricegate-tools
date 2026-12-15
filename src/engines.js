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
