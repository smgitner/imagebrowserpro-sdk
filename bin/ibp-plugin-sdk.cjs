#!/usr/bin/env node
'use strict';
const path = require('node:path');
const { initProject, validateProject, packageProject, exportSdk } = require('../lib/project.cjs');
const { reviewSecurity, checkAccessibility } = require('../lib/review.cjs');
async function main() {
  const [command = 'help', ...args] = process.argv.slice(2);
  let result;
  if (command === 'init' && args.length === 3) result = initProject(args[0], args[1], args[2]);
  else if (command === 'validate' && args.length === 1) {
    result = validateProject(args[0]);
    delete result.manifest;
    if (!result.valid) process.exitCode = 1;
  } else if (command === 'package' && args.length === 2) result = packageProject(args[0], args[1]);
  else if (command === 'export-sdk' && args.length === 1) result = exportSdk(args[0]);
  else if (command === 'security' && args.length === 1) {
    result = reviewSecurity(args[0]);
    if (result.findings.some(f => f.severity === 'error')) process.exitCode = 1;
  } else if (command === 'accessibility' && args.length === 1) {
    result = await checkAccessibility(args[0]);
    if (result.status !== 'AUTOMATED_CHECKS_PASSED') process.exitCode = 1;
  } else if (command === 'mcp' && args.length === 2 && args[0] === '--workspace') {
    await require('../lib/mcp.cjs').startMcp(path.resolve(args[1]));
    return;
  } else if (command === 'help') {
    console.log('IBP Plugin SDK — developer preview\ninit workflow|cms <new-folder> <plugin-id>\nvalidate <plugin-folder>\npackage <plugin-folder> <output-folder>\nsecurity <plugin-folder>\naccessibility <plugin-folder>  (reads accessibility.html)\nmcp --workspace <plugin-folder>\nexport-sdk <new-folder>  (SDK-only GitHub handoff; never publishes)\n\nRead README.md. Packaging does not grant installation or certify a plugin.');
    return;
  } else throw new Error('Invalid command or arguments. Run: ibp-plugin-sdk help');
  console.log(JSON.stringify(result, null, 2));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
