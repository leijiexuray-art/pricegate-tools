import { test } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/index.js';
import { SITE } from '../src/seo.js';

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
  assert.equal((await browserGet.json()).toolCount, 5);

  const wellKnown = await app.fetch(new Request(`${BASE}/.well-known/mcp.json`));
  assert.equal(wellKnown.status, 200);
  assert.equal((await wellKnown.json()).authentication, 'none');

  const llmsTxt = await app.fetch(new Request(`${BASE}/llms.txt`));
  assert.equal(llmsTxt.status, 200);
  const llmsBody = await llmsTxt.text();
  assert.ok(llmsBody.includes(`${BASE}/mcp`));
  assert.ok(llmsBody.includes('calc_us_hts_duty'));
  assert.ok(llmsBody.includes('/guides/factur-x-en16931-xml-validation-checklist'));
});

test('MCP tools/list returns all 5 annotated tools and tools/call executes all 5 engines', async () => {
  const listRes = await postMcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const { tools } = (await listRes.json()).result;
  assert.equal(tools.length, 5);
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