import { calcUsHtsDuty, auditSqlMigration, auditVibeCode, auditOpenApiDiff, validateEuEInvoice } from './engines.js';
import { SITE, GUIDES } from './seo.js';

const SUPPORTED_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const MCP_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-session-id, mcp-protocol-version',
  'access-control-expose-headers': 'mcp-session-id, mcp-protocol-version',
  'x-robots-tag': 'noindex',
};

const READONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const MCP_TOOLS = [
  {
    name: 'calc_us_hts_duty',
    description: 'Calculate stacked US import duties (Base MFN + China Section 301 + Steel/Aluminum Section 232 + MPF min/max caps + Ocean HMF) and check 2025-2026 IEEPA tariff window flags.',
    annotations: { title: 'US HTS Tariff & Landed Cost Stack Calculator', ...READONLY_ANNOTATIONS },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['htsCode', 'customsValue'],
      properties: {
        htsCode: { type: 'string', description: '6-to-10 digit US HTS code (e.g. "8507.60.0020" or "7308.90.9590").' },
        originCountry: { type: 'string', description: '2-letter ISO country of origin (default "CN").' },
        customsValue: { type: 'number', description: 'Entered customs value in USD (e.g. 25000).' },
        transportMode: { type: 'string', enum: ['ocean', 'air', 'truck', 'rail'], description: 'Transport mode (ocean adds 0.125% HMF).' },
        entryDate: { type: 'string', description: 'ISO entry date YYYY-MM-DD (used for 2025-2026 IEEPA window check).' },
        baseMfnRate: { type: 'number', description: 'Optional explicit Base MFN duty percentage override.' },
      },
    },
  },
  {
    name: 'audit_postgres_migration',
    description: 'Audit a PostgreSQL SQL migration for production-blocking locks (non-concurrent indexes, ALTER COLUMN TYPE table rewrites, unsafe SET NOT NULL scans, DROP/TRUNCATE, unbounded writes) and generate zero-downtime safe rewrite SQL.',
    annotations: { title: 'PostgreSQL Migration Lock-Risk Checker', ...READONLY_ANNOTATIONS },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['sql'],
      properties: {
        sql: { type: 'string', description: 'PostgreSQL DDL/DML migration SQL text to audit.' },
      },
    },
  },
  {
    name: 'scan_vibe_app_security',
    description: 'Scan Next.js, TypeScript, and Supabase SQL code for missing Row Level Security (RLS), permissive USING(true) policies, client-exposed service_role keys, unverified Stripe/Creem webhooks, hardcoded secrets, and unauthenticated AI routes.',
    annotations: { title: 'Supabase RLS & Next.js Security Scanner', ...READONLY_ANNOTATIONS },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['code'],
      properties: {
        code: { type: 'string', description: 'SQL migration or Next.js/TypeScript route source code to scan.' },
        filename: { type: 'string', description: 'Optional file path hint (e.g. "app/api/webhook/route.ts").' },
      },
    },
  },
  {
    name: 'diff_openapi_contract',
    description: 'Compare two OpenAPI 3.0/3.1 JSON specifications to detect breaking API changes (removed endpoints, newly required parameters/body fields, removed 2xx responses) and security regressions (missing auth on mutations, HTTP/wildcard servers).',
    annotations: { title: 'OpenAPI 3.x Breaking-Change & Security Diff Gate', ...READONLY_ANNOTATIONS },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['oldSpec', 'newSpec'],
      properties: {
        oldSpec: { description: 'Baseline (old) OpenAPI 3.x specification as a JSON object or JSON string.' },
        newSpec: { description: 'Candidate (new) OpenAPI 3.x specification as a JSON object or JSON string.' },
      },
    },
  },
  {
    name: 'validate_eu_einvoice',
    description: 'Validate an EU EN 16931 electronic invoice XML payload (both Peppol BIS Billing 3.0 / XRechnung UBL 2.1 and Factur-X / ZUGFeRD UN/CEFACT CII) for mandatory BT business terms, EU VAT syntax, and BR-CO-15 tax rounding math.',
    annotations: { title: 'EU Factur-X & Peppol EN 16931 XML Validator', ...READONLY_ANNOTATIONS },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['xml'],
      properties: {
        xml: { type: 'string', description: 'Full UBL 2.1 (<Invoice>) or UN/CEFACT CII (<rsm:CrossIndustryInvoice>) XML string.' },
      },
    },
  },
];

function jsonRes(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...MCP_HEADERS, ...extra },
  });
}

function rpcOk(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function rpcErr(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function runTool(name, args = {}) {
  switch (name) {
    case 'calc_us_hts_duty':
      return { ...calcUsHtsDuty(args), links: { playground: `${SITE.origin}/hts`, n8nPack: 'https://leijiexura.gumroad.com/l/ptrflj' } };
    case 'audit_postgres_migration':
      return { ...auditSqlMigration(args.sql), links: { playground: `${SITE.origin}/sql`, ciAction: 'https://github.com/leijiexuray-art/sql-migration-safety-gate-action', proKit: 'https://leijiexura.gumroad.com/l/czrwen' } };
    case 'scan_vibe_app_security':
      return { ...auditVibeCode(args.code, args.filename), links: { playground: `${SITE.origin}/vibe`, ciAction: 'https://github.com/leijiexuray-art/vibe-security-gate-action', proKit: 'https://leijiexura.gumroad.com/l/fmvdpx' } };
    case 'diff_openapi_contract':
      return { ...auditOpenApiDiff(args), links: { playground: `${SITE.origin}/openapi`, ciAction: 'https://github.com/leijiexuray-art/openapi-breaking-diff-gate-action', proKit: 'https://leijiexura.gumroad.com/l/czrwen' } };
    case 'validate_eu_einvoice':
      return { ...validateEuEInvoice(args), links: { playground: `${SITE.origin}/einvoice`, apifyActor: 'https://apify.com/pricegate/pricegate-6', n8nPack: 'https://leijiexura.gumroad.com/l/ptrflj' } };
    default:
      return null;
  }
}

function handleRpcMessage(msg) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return rpcErr(msg?.id ?? null, -32600, 'Invalid JSON-RPC 2.0 request.');
  }
  const isNotification = msg.id === undefined;
  const { id, method, params = {} } = msg;

  if (isNotification || method.startsWith('notifications/')) return null;

  if (method === 'initialize') {
    const requested = params?.protocolVersion;
    const protocolVersion = SUPPORTED_VERSIONS.includes(requested) ? requested : '2025-03-26';
    return rpcOk(id, {
      protocolVersion,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'pricegate-edge-tools', title: 'PriceGate Edge Tools MCP', version: '1.2.0' },
      instructions: 'Stateless <2ms calculators and deterministic gates for US HTS duties, PostgreSQL migrations, Supabase RLS security, OpenAPI 3.x breaking diffs, and EU EN 16931 e-invoices.',
    });
  }
  if (method === 'ping') return rpcOk(id, {});
  if (method === 'tools/list') return rpcOk(id, { tools: MCP_TOOLS });
  if (method === 'resources/list') return rpcOk(id, { resources: [] });
  if (method === 'prompts/list') return rpcOk(id, { prompts: [] });

  if (method === 'tools/call') {
    const toolName = params?.name;
    if (!toolName || !MCP_TOOLS.some((t) => t.name === toolName)) {
      return rpcErr(id, -32602, `Unknown tool: ${String(toolName || '')}`);
    }
    try {
      const structuredContent = runTool(toolName, params?.arguments || {});
      return rpcOk(id, {
        content: [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }],
        structuredContent,
        isError: false,
      });
    } catch (err) {
      return rpcOk(id, {
        content: [{ type: 'text', text: `Validation error: ${err.message}` }],
        isError: true,
      });
    }
  }

  return rpcErr(id, -32601, `Method not found: ${method}`);
}

export function renderLlmsTxt() {
  const lines = [
    `# ${SITE.name}`,
    '',
    `> Deterministic, <2ms Cloudflare Workers web tools, CORS JSON REST APIs, and a Zero-Auth Remote Model Context Protocol (MCP) server (${SITE.origin}/mcp) for US HTS Tariff Stacking (MFN, Section 301, Section 232, MPF, HMF, IEEPA), EU EN 16931 E-Invoice XML Validation (Factur-X, ZUGFeRD, Peppol BIS 3.0, XRechnung), PostgreSQL Zero-Downtime Migration Lock Auditing, OpenAPI 3.x Breaking-Change & Security Diffing, and Supabase RLS / Next.js Security Scanning.`,
    '',
    '## Remote MCP Server (Streamable HTTP, No Authentication Required)',
    `- Endpoint: ${SITE.origin}/mcp`,
    `- Discovery Card: ${SITE.origin}/.well-known/mcp.json`,
    `- OpenAPI 3.1 Spec: ${SITE.origin}/openapi.json`,
    `- Claude Code Quickstart: \`claude mcp add --transport http pricegate ${SITE.origin}/mcp\``,
    ...MCP_TOOLS.map((t) => `- Tool \`${t.name}\`: ${t.description}`),
    '',
    '## Interactive Web Tools & Stateless JSON APIs',
    `- [US HTS Tariff & IEEPA Duty Stack Calculator](${SITE.origin}/hts): \`POST ${SITE.origin}/api/hts\``,
    `- [EU Factur-X & Peppol EN 16931 XML Validator](${SITE.origin}/einvoice): \`POST ${SITE.origin}/api/einvoice\``,
    `- [PostgreSQL Migration Lock-Risk Checker](${SITE.origin}/sql): \`POST ${SITE.origin}/api/sql\``,
    `- [OpenAPI 3.x Breaking-Change & Security Gate](${SITE.origin}/openapi): \`POST ${SITE.origin}/api/openapi\``,
    `- [Supabase RLS & Vibe-Coded App Security Scanner](${SITE.origin}/vibe): \`POST ${SITE.origin}/api/vibe\``,
    '',
    '## Engineering & Trade Compliance Guides',
    ...GUIDES.map((g) => `- [${g.title}](${SITE.origin}/guides/${g.slug}): ${g.description}`),
    '',
    '## Open-Source CI GitHub Actions & Automation Packs',
    '- [SQL Migration Safety Gate GitHub Action](https://github.com/leijiexuray-art/sql-migration-safety-gate-action)',
    '- [OpenAPI Breaking-Diff Gate GitHub Action](https://github.com/leijiexuray-art/openapi-breaking-diff-gate-action)',
    '- [Vibe Security Gate GitHub Action](https://github.com/leijiexuray-art/vibe-security-gate-action)',
    '- [PriceGate Apify Store Actors & Managed Scraper MCP](https://apify.com/pricegate)',
    '- [VibeGate Launch Security Kit ($19)](https://leijiexura.gumroad.com/l/fmvdpx)',
    '- [Cross-Border Tariff, EU E-Invoice & Pricing n8n Pack ($29)](https://leijiexura.gumroad.com/l/ptrflj)',
    '- [PostgreSQL Lock-Gate & OpenAPI CI Pro Kit ($29)](https://leijiexura.gumroad.com/l/czrwen)',
    '',
  ];
  return lines.join('\n');
}

export async function handleMcpRoute(request, url) {
  const method = request.method.toUpperCase();

  if (url.pathname === '/llms.txt') {
    if (method !== 'GET' && method !== 'HEAD') return jsonRes({ error: 'Method Not Allowed' }, 405);
    const headers = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' };
    return new Response(method === 'HEAD' ? null : renderLlmsTxt(), { status: 200, headers });
  }

  if (url.pathname === '/.well-known/mcp.json') {
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: MCP_HEADERS });
    if (method !== 'GET' && method !== 'HEAD') return jsonRes({ error: 'Method Not Allowed' }, 405);
    const card = {
      name: 'pricegate-edge-tools',
      title: 'PriceGate Edge Tools Remote MCP Server',
      version: '1.2.0',
      endpoint: `${SITE.origin}/mcp`,
      transport: 'streamable-http',
      authentication: 'none',
      tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    };
    return method === 'HEAD' ? new Response(null, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', ...MCP_HEADERS } }) : jsonRes(card);
  }

  if (url.pathname !== '/mcp') return null;

  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: MCP_HEADERS });
  if (method === 'DELETE') return new Response(null, { status: 204, headers: MCP_HEADERS });

  if (method === 'GET' || method === 'HEAD') {
    const accept = request.headers.get('accept') || '';
    if (accept.includes('text/event-stream') && !accept.includes('text/html')) {
      return new Response(null, { status: 405, headers: { allow: 'POST, DELETE, OPTIONS', ...MCP_HEADERS } });
    }
    const discovery = {
      status: 'ok',
      name: 'pricegate-edge-tools',
      protocol: 'Model Context Protocol (Streamable HTTP)',
      protocolVersions: SUPPORTED_VERSIONS,
      authentication: 'none',
      endpoint: `${SITE.origin}/mcp`,
      toolCount: MCP_TOOLS.length,
      tools: MCP_TOOLS.map((t) => t.name),
      quickstart: {
        claudeCode: `claude mcp add --transport http pricegate ${SITE.origin}/mcp`,
        cursorMcpJson: { mcpServers: { pricegate: { url: `${SITE.origin}/mcp` } } },
      },
    };
    return method === 'HEAD' ? new Response(null, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', ...MCP_HEADERS } }) : jsonRes(discovery);
  }

  if (method !== 'POST') {
    return jsonRes({ error: 'Method Not Allowed. Send JSON-RPC 2.0 POST requests.' }, 405, { allow: 'GET, POST, DELETE, OPTIONS' });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonRes(rpcErr(null, -32700, 'Parse error: invalid JSON.'), 400);
  }

  if (Array.isArray(body)) {
    if (body.length === 0) return jsonRes(rpcErr(null, -32600, 'Empty JSON-RPC batch.'), 400);
    const results = body.map(handleRpcMessage).filter(Boolean);
    if (results.length === 0) return new Response(null, { status: 202, headers: MCP_HEADERS });
    return jsonRes(results);
  }

  const reply = handleRpcMessage(body);
  if (!reply) return new Response(null, { status: 202, headers: MCP_HEADERS });
  return jsonRes(reply);
}