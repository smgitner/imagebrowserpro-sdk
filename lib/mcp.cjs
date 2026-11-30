'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { sdkRoot, validateProject } = require('./project.cjs');
const { reviewSecurity, checkAccessibility } = require('./review.cjs');
const guides = { start: 'README.md', api: 'docs/API.md', assistants: 'docs/AI-ASSISTANTS.md', connectors: 'docs/CONNECTORS.md', acceptance: 'docs/ACCEPTANCE.md', ecosystem: 'docs/ECOSYSTEM.md', registration: 'docs/REGISTRATION.md' };

async function startMcp(workspace) {
  const root = fs.realpathSync(workspace);
  if (!fs.statSync(root).isDirectory()) throw new Error('MCP workspace must be an existing plugin directory.');
  const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
  const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
  const { z } = require('zod');
  const server = new McpServer({ name: 'ibp-plugin-sdk', version: '0.1.0' });
  let accessibilityRunning = false;
  function register(name, description, shape, handler) {
    const schema = z.object(shape).strict();
    server.registerTool(name, { description, inputSchema: shape,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }, async raw => {
      try {
        const result = await handler(schema.parse(raw));
        return { content: [{ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result) }] };
      } catch { return { isError: true, content: [{ type: 'text', text: 'SDK check failed safely. Check the configured plugin workspace and SDK guide.' }] }; }
    });
  }
  register('sdk_get_guide', 'Read a bundled public SDK guide. Requires no IBP source or account.', { topic: z.enum(Object.keys(guides)) }, ({ topic }) => fs.readFileSync(path.join(sdkRoot, guides[topic]), 'utf8'));
  register('sdk_get_api', 'Read the developer-preview TypeScript API contract; no app internals.', {}, () => fs.readFileSync(path.join(sdkRoot, 'types/index.d.ts'), 'utf8'));
  register('sdk_get_template', 'Read a public workflow or custom CMS/DAM starter. No project files are executed.', { template: z.enum(['workflow', 'cms']) }, ({ template }) => {
    const directory = path.join(sdkRoot, 'templates', template);
    const sources = Object.fromEntries(fs.readdirSync(directory).map(file => [file, fs.readFileSync(path.join(directory, file), 'utf8')]));
    for (const file of ['workspace.mjs', 'workspace.css']) sources[file] = fs.readFileSync(path.join(sdkRoot, 'templates/common', file), 'utf8');
    sources['SDK-NOTICE.txt'] = fs.readFileSync(path.join(sdkRoot, 'LICENSE'), 'utf8');
    return sources;
  });
  register('sdk_validate_plugin', 'Validate manifest, paths and declared package files in the fixed workspace. Does not run or install plugin code.', {}, () => {
    const result = validateProject(root); delete result.manifest; return result;
  });
  register('sdk_check_security', 'Static risk checks of declared workspace files. Always requires human review; not a security certification or dependency audit.', {}, () => reviewSecurity(root));
  register('sdk_check_accessibility', 'Run axe on workspace accessibility.html without executing plugin scripts. Layout/contrast, keyboard and VoiceOver need app testing.', {}, async () => {
    if (accessibilityRunning) return { status: 'NOT_TESTED', reason: 'An accessibility check is already running.' };
    accessibilityRunning = true;
    try { return await checkAccessibility(root); } finally { accessibilityRunning = false; }
  });
  await server.connect(new StdioServerTransport());
  return server;
}
module.exports = { startMcp };
