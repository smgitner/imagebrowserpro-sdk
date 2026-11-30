'use strict';
const { validateProject, readProjectFile } = require('./project.cjs');

function reviewSecurity(root) {
  const validation = validateProject(root);
  const findings = validation.errors.map(message => ({ severity: 'error', rule: 'manifest-or-package', message }));
  if (validation.valid) {
    const { manifest, files } = validation;
    for (const setting of manifest.contributes?.settings || []) {
      if (/token|password|secret|api.?key/i.test(setting.key) && (setting.secure !== true || setting.default)) {
        findings.push({ severity: 'error', rule: 'credential-setting', message: 'Credential settings must be secure:true with an empty default.' });
      }
    }
    const rules = [
      ['dynamic-execution', /\beval\s*\(|\bnew\s+Function\s*\(|\bchild_process\b|\bexecSync\s*\(/, 'review', 'Review dynamic execution or subprocess use.'],
      ['insecure-transport', /http:\/\/(?!localhost\b|127\.0\.0\.1\b)|rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED/, 'error', 'Use HTTPS and certificate validation.'],
      ['embedded-credential', /(?:Bearer\s+[A-Za-z0-9_-]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:token|password|apiKey)\s*[:=]\s*['"][^'"\s]{8,}['"])/i, 'error', 'Possible embedded credential; remove it and rotate if real.'],
      ['unsafe-html', /dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\s*\(/, 'review', 'Review untrusted HTML handling.'],
      ['file-write', /\b(?:writeFile|unlink|rm|rename|chmod|chown)(?:Sync)?\s*\(/, 'review', 'Review file mutation, path scope, and original preservation.'],
      ['host-internals', /require\s*\(\s*['"][^'"]*(?:electron\/main|\.\.\/|src\/)/, 'error', 'Use the public API; do not import host internals.'],
    ];
    for (const file of files.filter(f => /\.(?:cjs|mjs|js|json|html|css)$/.test(f))) {
      const source = readProjectFile(root, file).toString('utf8');
      for (const [rule, pattern, severity, message] of rules) {
        if (pattern.test(source)) findings.push({ file, rule, severity, message });
      }
    }
  }
  return { status: findings.some(f => f.severity === 'error') ? 'FINDINGS' : 'REVIEW_REQUIRED', findings,
    scope: 'Bounded static pattern checks of declared package files; plugin code was not executed.',
    requiredReview: ['Backend plugins run with main-process privileges; permission declarations are not a sandbox.',
      'Review authentication, authorization, destination scope, response validation, redirects, timeouts, cancellation, logs, and dependency advisories.',
      'Test original preservation and the exact installed build/license. No certification or release clearance is provided.'] };
}

async function checkAccessibility(root) {
  let html;
  try { html = readProjectFile(root, 'accessibility.html', 256 * 1024).toString('utf8'); }
  catch { return { status: 'NOT_TESTED', reason: 'Provide accessibility.html rendered from the plugin UI; see docs/ACCEPTANCE.md.' }; }
  const { JSDOM, VirtualConsole } = require('jsdom');
  const axe = require('axe-core');
  // No resources option: external resources are not fetched. Plugin scripts do not run.
  const dom = new JSDOM(html, { runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  try {
    if (dom.window.document.querySelectorAll('*').length > 5000) return { status: 'NOT_TESTED', reason: 'Snapshot exceeds the 5,000 element limit; check one UI state at a time.' };
    dom.window.eval(axe.source); // Only the pinned SDK-owned axe engine is evaluated.
    const result = await dom.window.axe.run(dom.window.document, { rules: { 'color-contrast': { enabled: false } } });
    return { status: result.violations.length ? 'FINDINGS' : 'AUTOMATED_CHECKS_PASSED',
      scope: 'axe on a supplied HTML snapshot in jsdom; plugin scripts, network resources and layout were not executed.',
      violations: result.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl,
        nodes: v.nodes.map(n => ({ target: n.target, failureSummary: n.failureSummary })) })),
      incomplete: result.incomplete.map(v => ({ id: v.id, help: v.help })),
      requiredReview: ['Snapshot freshness and all UI states', 'Keyboard order, visible focus and focus recovery',
        'VoiceOver announcements and native typing', 'Contrast, zoom, reduced motion and target sizes in the actual app'],
      installedAppAcceptance: 'NOT_TESTED' };
  } finally { dom.window.close(); }
}
module.exports = { reviewSecurity, checkAccessibility };
