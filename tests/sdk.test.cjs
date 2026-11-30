'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const { unzipSync } = require('fflate');
const { initProject, validateProject, packageProject, exportSdk, sdkRoot } = require('../lib/project.cjs');
const { reviewSecurity, checkAccessibility } = require('../lib/review.cjs');
function fixture(t, template = 'cms') {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'ibp-sdk-test-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const plugin = path.join(temporary, 'plugin');
  initProject(template, plugin, 'organization-test');
  return { temporary, plugin };
}
function modifyManifest(plugin, update) {
  const manifest = JSON.parse(fs.readFileSync(path.join(plugin, 'plugin.json')));
  update(manifest);
  fs.writeFileSync(path.join(plugin, 'plugin.json'), JSON.stringify(manifest));
}
test('scaffold both source-free starters and package only explicit runtime files', t => {
  for (const template of ['workflow', 'cms']) {
    const { plugin, temporary } = fixture(t, template);
    assert.equal(validateProject(plugin).valid, true);
    fs.writeFileSync(path.join(plugin, '.env'), 'NEVER_PACKAGE_THIS=yes');
    fs.writeFileSync(path.join(plugin, 'private-photo.jpg'), 'not part of runtime');
    const packaged = packageProject(plugin, path.join(temporary, 'dist'));
    const entries = unzipSync(fs.readFileSync(packaged.archivePath));
    assert.deepEqual(Object.keys(entries).sort(), packaged.files.map(f => `organization-test/${f}`).sort());
    assert.match(packaged.sha256, /^[a-f0-9]{64}$/);
    assert.equal(packaged.installedAppAcceptance, 'NOT_TESTED');
    assert.throws(() => packageProject(plugin, path.join(temporary, 'dist')), /EEXIST/);
    assert.throws(() => initProject(template, plugin, 'organization-test'), /EEXIST/);
    assert.equal(Object.keys(entries).some(f => /\.env|private-photo|ibp-api|AGENTS/.test(f)), false);
    assert.match(Buffer.from(entries['organization-test/SDK-NOTICE.txt']).toString(), /MIT License/);
    assert.equal(Buffer.from(entries['organization-test/workspace.mjs']).toString().includes('__IS_CMS__'), false);
  }
});
test('validation rejects traversal, symlinks, secret files, absent entries and malformed manifests', t => {
  for (const badFile of ['../outside.cjs', '/outside.cjs', 'secret.env', 'settings.json', 'node_modules/a.js', 'electron/main.js']) {
    const { plugin } = fixture(t);
    modifyManifest(plugin, m => m.sdk.files.push(badFile));
    assert.equal(validateProject(plugin).valid, false);
  }
  const { plugin, temporary } = fixture(t);
  const outside = path.join(temporary, 'outside.cjs');
  fs.writeFileSync(outside, 'throw new Error("must not execute")');
  fs.unlinkSync(path.join(plugin, 'index.cjs'));
  fs.symlinkSync(outside, path.join(plugin, 'index.cjs'));
  assert.equal(validateProject(plugin).valid, false);
  fs.writeFileSync(path.join(plugin, 'plugin.json'), 'null');
  assert.equal(validateProject(plugin).valid, false);
});
test('validation and packaging never execute a plugin entry', t => {
  const { plugin, temporary } = fixture(t);
  const sentinel = path.join(temporary, 'executed');
  fs.writeFileSync(path.join(plugin, 'index.cjs'), `require('node:fs').writeFileSync(${JSON.stringify(sentinel)}, 'bad');`);
  assert.equal(validateProject(plugin).valid, true);
  packageProject(plugin, path.join(temporary, 'dist'));
  assert.equal(fs.existsSync(sentinel), false);
});
test('security findings are scoped, flag insecure configuration and never echo secrets', t => {
  const { plugin } = fixture(t);
  assert.equal(reviewSecurity(plugin).status, 'REVIEW_REQUIRED');
  assert.deepEqual(reviewSecurity(plugin).findings, []);
  modifyManifest(plugin, m => { m.contributes.settings[1].secure = false; });
  fs.appendFileSync(path.join(plugin, 'connector.cjs'), '\nconst apiKey = "sdk-fixture-secret-123456"; const url = "http://cms.example.test";\n');
  const report = reviewSecurity(plugin);
  assert.equal(report.status, 'FINDINGS');
  for (const rule of ['credential-setting', 'embedded-credential', 'insecure-transport']) assert.ok(report.findings.some(f => f.rule === rule));
  assert.equal(JSON.stringify(report).includes('sdk-fixture-secret-123456'), false);
});
test('axe checks actual starter-rendered HTML and flags an unlabeled button', async t => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  globalThis.__IBP_PLUGIN_HOST__ = { react: React };
  for (const template of ['workflow', 'cms']) {
    const { plugin } = fixture(t, template);
    const { Workspace } = await import(pathToFileURL(path.join(plugin, 'workspace.mjs')).href);
    const body = renderToStaticMarkup(React.createElement(Workspace));
    const html = `<!doctype html><html lang="en"><head><title>Plugin acceptance fixture</title></head><body><main>${body}</main></body></html>`;
    fs.writeFileSync(path.join(plugin, 'accessibility.html'), html);
    const report = await checkAccessibility(plugin);
    assert.equal(report.status, 'AUTOMATED_CHECKS_PASSED', JSON.stringify(report.violations));
    assert.equal(report.installedAppAcceptance, 'NOT_TESTED');
    if (template === 'workflow') assert.equal(body.includes('Test CMS / DAM connection'), false);
    fs.writeFileSync(path.join(plugin, 'accessibility.html'), html.replace('</main>', '<button></button></main>'));
    assert.ok((await checkAccessibility(plugin)).violations.some(v => v.id === 'button-name'));
  }
  delete globalThis.__IBP_PLUGIN_HOST__;
});
test('accessibility never executes snapshot scripts and rejects missing/symlinked input', async t => {
  const { plugin, temporary } = fixture(t);
  assert.equal((await checkAccessibility(plugin)).status, 'NOT_TESTED');
  const target = path.join(temporary, 'external.html');
  fs.writeFileSync(target, '<html lang="en"><head><title>Fixture</title></head><body><main><script>throw new Error("PLUGIN_SCRIPT_EXECUTED")</script><h1>Fixture</h1></main></body></html>');
  fs.symlinkSync(target, path.join(plugin, 'accessibility.html'));
  assert.equal((await checkAccessibility(plugin)).status, 'NOT_TESTED');
  fs.unlinkSync(path.join(plugin, 'accessibility.html'));
  fs.copyFileSync(target, path.join(plugin, 'accessibility.html'));
  assert.equal((await checkAccessibility(plugin)).status, 'AUTOMATED_CHECKS_PASSED');
});
test('actual workspace disables duplicate actions, shows results and recovers after bridge errors', async t => {
  const { JSDOM } = require('jsdom');
  const React = require('react');
  const { plugin } = fixture(t);
  const dom = new JSDOM('<!doctype html><html lang="en"><head><title>Interaction fixture</title></head><body><main id="root"></main></body></html>');
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  global.__IBP_PLUGIN_HOST__ = { react: React };
  const { createRoot } = require('react-dom/client');
  const root = createRoot(document.getElementById('root'));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    delete global.window; delete global.document; delete global.IS_REACT_ACT_ENVIRONMENT; delete global.__IBP_PLUGIN_HOST__;
  });
  const { Workspace } = await import(pathToFileURL(path.join(plugin, 'workspace.mjs')).href);
  let resolve;
  let calls = 0;
  dom.window.api = { pluginExecuteCommand: async id => {
    calls++;
    assert.equal(id, 'organization-test.run');
    return new Promise(complete => { resolve = complete; });
  } };
  await React.act(async () => root.render(React.createElement(Workspace)));
  const buttons = [...document.querySelectorAll('button')];
  await React.act(async () => buttons[0].click());
  assert.ok(buttons.every(button => button.disabled));
  assert.equal(document.querySelector('[role="status"]').textContent, 'Working…');
  await React.act(async () => buttons[0].click());
  assert.equal(calls, 1);
  await React.act(async () => resolve({ message: 'Fixture response received.' }));
  assert.ok(buttons.every(button => !button.disabled));
  assert.equal(document.querySelector('[role="status"]').textContent, 'Fixture response received.');
  dom.window.api.pluginExecuteCommand = async () => { throw new Error('synthetic failure'); };
  await React.act(async () => buttons[1].click());
  assert.match(document.querySelector('[role="status"]').textContent, /Command failed/);
  assert.ok(buttons.every(button => !button.disabled));
});
test('workflow reads real host selection contract without inventing image objects', async t => {
  const { plugin } = fixture(t, 'workflow');
  const commands = new Map();
  await require(path.join(plugin, 'index.cjs')).activate({ images: { getSelected: async () => ['/fixture/a.jpg', '/fixture/b.jpg'] },
    commands: { register: (id, handler) => commands.set(id, handler) } });
  assert.deepEqual(await commands.get('run')(), { message: '2 selected photographs available for review.' });
});
test('CMS mapping enforces HTTPS, request limits, redirects and remote receipt validation', async t => {
  const { plugin } = fixture(t);
  const { checkedEndpoint, checkConnection, uploadJpeg } = require(path.join(plugin, 'connector.cjs'));
  for (const url of ['http://cms.example.test/media', 'https://user:pass@cms.example.test/media', 'https://cms.example.test/media?key=bad']) {
    assert.throws(() => checkedEndpoint(url));
  }
  const calls = [];
  const options = { endpoint: 'https://cms.example.test/media', token: 'synthetic-test-token', bytes: Buffer.from([0xff, 0xd8, 0xff, 0x00]), filename: 'fixture.jpg',
    fetchImpl: async (url, request) => { calls.push({ url, request }); return new Response(JSON.stringify({ id: 'fixture-42' })); } };
  assert.deepEqual(await uploadJpeg(options), { remoteId: 'fixture-42' });
  assert.equal(calls[0].request.method, 'POST');
  assert.equal(calls[0].request.redirect, 'error');
  assert.ok(calls[0].request.signal instanceof AbortSignal);
  await checkConnection({ ...options, bytes: undefined });
  assert.equal(calls[1].request.method, 'GET');
  await assert.rejects(uploadJpeg({ ...options, bytes: Buffer.from('not jpeg') }), /JPEG/);
  await assert.rejects(uploadJpeg({ ...options, fetchImpl: async () => new Response('{}') }), /remote id/);
  await assert.rejects(uploadJpeg({ ...options, fetchImpl: async () => new Response('x'.repeat(65537)) }), /64 KiB/);
  await assert.rejects(uploadJpeg({ ...options, fetchImpl: async () => new Response('no', { status: 401 }) }), /HTTP 401/);
});
test('CMS batch test doubles prove cancel has no upload, receipts skip repeats, originals stay unchanged', async t => {
  const { plugin, temporary } = fixture(t);
  const vm = require('node:vm');
  const commands = new Map();
  const receipts = new Map();
  let consent = 0;
  let uploads = 0;
  let fileChosen = false;
  const photo = path.join(temporary, 'export-copy.jpg');
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0x01]);
  fs.writeFileSync(photo, bytes);
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(plugin, 'index.cjs'), 'utf8'), { module, exports: module.exports, URL,
    require: name => name === 'electron' ? { dialog: { showOpenDialog: async () => ({ canceled: !fileChosen, filePaths: fileChosen ? [photo] : [] }) } }
      : name === './connector.cjs' ? { checkedEndpoint: v => v, uploadJpeg: async () => { uploads++; return { remoteId: 'fixture-asset' }; } }
      : require(name) });
  await module.exports.activate({ commands: { register: (id, handler) => commands.set(id, handler) },
    settings: { get: async key => key === 'endpoint' ? 'https://cms.example.test/media' : 'synthetic-test-token' },
    storage: { get: async key => receipts.get(key), set: async (key, value) => receipts.set(key, value) },
    ui: { showDialog: async () => ({ response: consent }) } });
  assert.equal(uploads, 0);
  await commands.get('run')();
  assert.equal(uploads, 0);
  fileChosen = true;
  await commands.get('run')();
  assert.equal(uploads, 0);
  consent = 1;
  assert.match((await commands.get('run')()).message, /1 delivered/);
  assert.match((await commands.get('run')()).message, /1 previously delivered/);
  assert.equal(uploads, 1);
  assert.deepEqual(fs.readFileSync(photo), bytes);
  assert.equal(JSON.stringify([...receipts]).includes('synthetic-test-token'), false);
});
test('CLI rejects wrong invocation and produces nonzero validation failures', t => {
  const { plugin } = fixture(t);
  const cli = path.join(sdkRoot, 'bin/ibp-plugin-sdk.cjs');
  const help = execFileSync(process.execPath, [cli, 'help'], { encoding: 'utf8' });
  assert.match(help, /mcp --workspace/);
  modifyManifest(plugin, m => { m.name = '../invalid'; });
  assert.throws(() => execFileSync(process.execPath, [cli, 'validate', plugin], { stdio: 'pipe' }));
});
test('GitHub export includes the standalone kit, AI instructions and registration, with no app source', t => {
  const { temporary } = fixture(t);
  const destination = path.join(temporary, 'sdk-only');
  const result = exportSdk(destination);
  assert.equal(result.applicationSourceIncluded, false);
  const inventory = JSON.parse(fs.readFileSync(path.join(destination, 'SDK-CONTENTS.json')));
  const files = inventory.files.map(entry => entry.file);
  for (const required of ['README.md', 'AGENTS.md', 'CLAUDE.md', 'docs/ECOSYSTEM.md', 'docs/REGISTRATION.md',
    '.github/ISSUE_TEMPLATE/plugin-registration.yml', '.github/workflows/check.yml', 'npm-shrinkwrap.json']) assert.ok(files.includes(required), required);
  assert.equal(files.some(f => /^(?:src|electron|plugins|node_modules|\.git)\//.test(f)), false);
  for (const { file, sha256 } of inventory.files) {
    const bytes = fs.readFileSync(path.join(destination, file));
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), sha256);
  }
  assert.throws(() => exportSdk(destination), /EEXIST/);
});
test('public Markdown links resolve entirely within the SDK or to explicit web URLs', () => {
  function inspect(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) { if (['docs'].includes(entry.name)) inspect(file); continue; }
      if (!file.endsWith('.md')) continue;
      const source = fs.readFileSync(file, 'utf8');
      for (const [, target] of source.matchAll(/\]\(([^)]+)\)/g)) {
        if (/^https?:|^#/.test(target)) continue;
        const resolved = path.resolve(path.dirname(file), target.split('#')[0]);
        assert.ok(resolved.startsWith(sdkRoot + path.sep), `${file}: ${target}`);
        assert.ok(fs.existsSync(resolved), `${file}: ${target}`);
      }
    }
  }
  inspect(sdkRoot);
});
