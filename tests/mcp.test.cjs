'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');
const { initProject, sdkRoot } = require('../lib/project.cjs');
test('real stdio MCP discovery and checks work without IBP source or credentials', async t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'ibp-sdk-mcp-'));
  const plugin = path.join(temporary, 'plugin');
  initProject('cms', plugin, 'custom-fixture');
  const transport = new StdioClientTransport({ command: process.execPath,
    args: [path.join(sdkRoot, 'bin/ibp-plugin-sdk.cjs'), 'mcp', '--workspace', plugin], stderr: 'pipe' });
  const client = new Client({ name: 'source-free-sdk-test', version: '0.1.0' });
  t.after(async () => { await client.close(); fs.rmSync(temporary, { recursive: true, force: true }); });
  await client.connect(transport);
  const tools = (await client.listTools()).tools;
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['sdk_get_guide', 'sdk_get_api', 'sdk_get_template', 'sdk_validate_plugin', 'sdk_check_security', 'sdk_check_accessibility'].sort());
  assert.ok(tools.every(tool => tool.annotations.readOnlyHint === true));
  async function call(name, args = {}) {
    const result = await client.callTool({ name, arguments: args });
    assert.notEqual(result.isError, true, JSON.stringify(result));
    return result.content[0].text;
  }
  assert.match(await call('sdk_get_guide', { topic: 'assistants' }), /Codex.*Claude/);
  assert.match(await call('sdk_get_api'), /getSelected\(\): Promise<string\[\]>/);
  assert.match(await call('sdk_get_template', { template: 'cms' }), /connector.cjs/);
  assert.equal(JSON.parse(await call('sdk_validate_plugin')).valid, true);
  assert.equal(JSON.parse(await call('sdk_check_security')).status, 'REVIEW_REQUIRED');
  assert.equal(JSON.parse(await call('sdk_check_accessibility')).status, 'NOT_TESTED');
  fs.writeFileSync(path.join(plugin, 'accessibility.html'), '<!doctype html><html lang="en"><head><title>Fixture</title></head><body><main><h1>Custom</h1><button></button></main></body></html>');
  assert.equal(JSON.parse(await call('sdk_check_accessibility')).status, 'FINDINGS');
  const rejected = await client.callTool({ name: 'sdk_get_guide', arguments: { topic: '../../private' } });
  assert.equal(rejected.isError, true);
  assert.equal(tools.some(tool => /install|upload|support|exec|shell/.test(tool.name)), false);
});
