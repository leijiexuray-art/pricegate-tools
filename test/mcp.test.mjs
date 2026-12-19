import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import app from '../src/index.js';
import { SITE } from '../src/seo.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE = SITE.origin;

const postMcp = (payload, headers = {}) =>
  app.fetch(
    new Request(`${BASE}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    })
  );

test('MCP initialize handshake, notifications/initialized 202, and SSE GET 405 compliance', async () => {
  const initRes = await postMcp({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-code', version: '1.0.0' } },
  });
  assert.equal(initRes.status, 200);
  assert.equal(initRes.headers.get('x-robots-tag'), 'noindex');
  const initJson = await initRes.json();
  assert.equal(initJson.result.protocolVersion, '2025-03-26');
  assert.equal(initJson.result.serverInfo.name, 'pricegate-edge-tools');
  assert.ok(initJson.result.capabilities.tools);

  const notifRes = await postMcp({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(notifRes.status, 202);

  const sseGet = await app.fetch(new Request(`${BASE}/mcp`, { method: 'GET', headers: { accept: 'text/event-stream' } }));
  assert.equal(sseGet.status, 405);

  const browserGet = await app.fetch(new Request(`${BASE}/mcp`, { method: 'GET', headers: { accept: 'application/json' } }));
  assert.equal(browserGet.status, 200);
  assert.equal((await browserGet.json()).toolCount, 7);

  const wellKnown = await app.fetch(new Request(`${BASE}/.well-known/mcp.json`));
  assert.equal(wellKnown.status, 200);
  const wkJson = await wellKnown.json();
  assert.equal(wkJson.authentication, 'none');
  assert.equal(wkJson.version, '1.2.0');
  assert.equal(wkJson.tools.length, 7);

  const iconRes = await app.fetch(new Request(`${BASE}/icon.svg`));
  assert.equal(iconRes.status, 200);
  assert.match(iconRes.headers.get('content-type'), /image\/svg\+xml/);
  assert.match(await iconRes.text(), /<svg/);

  const llmsTxt = await app.fetch(new Request(`${BASE}/llms.txt`));
  assert.equal(llmsTxt.status, 200);
  const llmsBody = await llmsTxt.text();
  assert.ok(llmsBody.includes(`${BASE}/mcp`));
  assert.ok(llmsBody.includes('calc_us_hts_duty'));
  assert.ok(llmsBody.includes('convert_einvoice_to_datev_csv'));
  assert.ok(llmsBody.includes('validate_global_einvoice'));
  assert.ok(llmsBody.includes('/datev'));
  assert.ok(llmsBody.includes('/global-einvoice'));
  assert.ok(llmsBody.includes('/guides/factur-x-en16931-xml-validation-checklist'));
  assert.ok(llmsBody.includes('/guides/zugferd-xrechnung-datev-buchungsstapel-csv-konvertieren'));
  assert.ok(llmsBody.includes('/guides/zatca-qr-code-tlv-base64-decoder-explained-ar'));
});

test('MCP tools/list returns all 7 annotated tools and tools/call executes all 7 engines', async () => {
  const listRes = await postMcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const { tools } = (await listRes.json()).result;
  assert.equal(tools.length, 7);
  for (const t of tools) {
    assert.equal(t.annotations.readOnlyHint, true);
    assert.equal(t.inputSchema.type, 'object');
  }

  const htsCall = await postMcp({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'calc_us_hts_duty', arguments: { htsCode: '8507.60.0020', originCountry: 'CN', customsValue: 10000 } },
  });
  const htsData = (await htsCall.json()).result;
  assert.equal(htsData.isError, false);
  assert.equal(htsData.structuredContent.components.section301.ratePct, 25);

  const sqlCall = await postMcp({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: { name: 'audit_postgres_migration', arguments: { sql: 'CREATE INDEX idx_u ON users(email);' } },
  });
  assert.equal((await sqlCall.json()).result.structuredContent.riskLevel, 'CRITICAL');

  const vibeCall = await postMcp({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'scan_vibe_app_security', arguments: { code: 'ALTER TABLE t DISABLE ROW LEVEL SECURITY;' } },
  });
  assert.equal((await vibeCall.json()).result.structuredContent.riskLevel, 'CRITICAL');

  const oasCall = await postMcp({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: {
      name: 'diff_openapi_contract',
      arguments: {
        oldSpec: { openapi: '3.1.0', paths: { '/a': { get: { responses: { '200': { description: 'ok' } } } } } },
        newSpec: { openapi: '3.1.0', paths: {} },
      },
    },
  });
  assert.equal((await oasCall.json()).result.structuredContent.riskLevel, 'CRITICAL');

  const einvCall = await postMcp({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'validate_eu_einvoice', arguments: { xml: '<Invoice><cbc:ID>INV-1</cbc:ID></Invoice>' } },
  });
  assert.equal((await einvCall.json()).result.structuredContent.valid, false);

  const datevCall = await postMcp({
    jsonrpc: '2.0',
    id: 12,
    method: 'tools/call',
    params: {
      name: 'convert_einvoice_to_datev_csv',
      arguments: {
        konto: '8400',
        gegenkonto: '70000',
        xml: '<Invoice xmlns:cbc="urn:cbc" xmlns:cac="urn:cac"><cbc:ID>XR-1</cbc:ID><cbc:IssueDate>2026-12-18</cbc:IssueDate><cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode><cac:AccountingSupplierParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>Seller GmbH</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty><cac:TaxTotal><cbc:TaxAmount currencyID="EUR">19.00</cbc:TaxAmount></cac:TaxTotal><cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount>100.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount>119.00</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal></Invoice>',
      },
    },
  });
  const datevRes = (await datevCall.json()).result;
  assert.equal(datevRes.isError, false);
  assert.equal(datevRes.structuredContent.bookingRow.umsatz, '119,00');
  assert.equal(datevRes.structuredContent.bookingRow.buSchluessel, '9');

  const globalCall = await postMcp({
    jsonrpc: '2.0',
    id: 13,
    method: 'tools/call',
    params: {
      name: 'validate_global_einvoice',
      arguments: { country: 'JP', taxId: 'T7000012050002' },
    },
  });
  const globalRes = (await globalCall.json()).result;
  assert.equal(globalRes.isError, false);
  assert.equal(globalRes.structuredContent.valid, true);
  assert.equal(globalRes.structuredContent.taxIdValid, true);
});

test('MCP error handling: parse error, unknown method, unknown tool, tool validation error, batch RPC', async () => {
  const badJson = await postMcp('{bad');
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).error.code, -32700);

  const badMethod = await postMcp({ jsonrpc: '2.0', id: 8, method: 'does/notExist' });
  assert.equal((await badMethod.json()).error.code, -32601);

  const badTool = await postMcp({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'nope' } });
  assert.equal((await badTool.json()).error.code, -32602);

  const valErr = await postMcp({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'validate_eu_einvoice', arguments: { xml: '' } } });
  assert.equal((await valErr.json()).result.isError, true);

  const batch = await postMcp([
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 11, method: 'ping' },
  ]);
  const batchJson = await batch.json();
  assert.equal(batchJson.length, 1);
  assert.equal(batchJson[0].id, 11);
});

test('Official MCP Registry server.json and GitHub OIDC publish-mcp.yml conform to 2025-12-11 schema', () => {
  const serverJson = JSON.parse(readFileSync(join(__dirname, '..', 'server.json'), 'utf8'));
  assert.equal(serverJson.$schema, 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json');
  assert.equal(serverJson.name, 'io.github.leijiexuray-art/pricegate-tools');
  assert.equal(serverJson.title, 'PriceGate Global Compliance, DATEV & DevSecOps Edge MCP');
  assert.ok(serverJson.title.length >= 1 && serverJson.title.length <= 100);
  assert.ok(serverJson.description.length >= 1 && serverJson.description.length <= 100);
  assert.equal(serverJson.version, '1.2.0');
  assert.ok(Array.isArray(serverJson.icons) && serverJson.icons.length === 1);
  assert.equal(serverJson.icons[0].src, 'https://pricegate-tools.leijiexuray.workers.dev/icon.svg');
  assert.equal(serverJson.repository.url, 'https://github.com/leijiexuray-art/pricegate-tools');
  assert.equal(serverJson.repository.source, 'github');
  assert.equal(serverJson.remotes.length, 1);
  assert.equal(serverJson.remotes[0].type, 'streamable-http');
  assert.equal(serverJson.remotes[0].url, 'https://pricegate-tools.leijiexuray.workers.dev/mcp');

  const workflowYml = readFileSync(join(__dirname, '..', '.github', 'workflows', 'publish-mcp.yml'), 'utf8');
  assert.match(workflowYml, /workflow_dispatch:/);
  assert.match(workflowYml, /id-token:\s*write/);
  assert.match(workflowYml, /mcp-publisher_linux_amd64\.tar\.gz/);
  assert.match(workflowYml, /\.\/mcp-publisher login github-oidc/);
  assert.match(workflowYml, /\.\/mcp-publisher publish/);
});
