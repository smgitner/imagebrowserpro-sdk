'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { zipSync } = require('fflate');
const sdkRoot = path.resolve(__dirname, '..');
const idPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const versionPattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const MAX_FILE = 2 * 1024 * 1024;
const MAX_TOTAL = 16 * 1024 * 1024;

// Canonical containment and per-component lstat checks: never follow a plugin symlink.
function readProjectFile(root, relative, limit = MAX_FILE) {
  if (typeof relative !== 'string' || !relative || relative.includes('\\') || relative.includes('\0')
      || relative.split('/').some(part => !part || part === '.' || part === '..') || path.isAbsolute(relative)) {
    throw new Error('Invalid relative file path');
  }
  const base = fs.realpathSync(root);
  let current = base;
  for (const part of relative.split('/')) {
    current = path.join(current, part);
    if (fs.lstatSync(current).isSymbolicLink()) throw new Error('Symbolic links are not supported');
  }
  const stat = fs.statSync(current);
  if (!stat.isFile() || stat.size > limit) throw new Error('File missing, not regular, or over the size limit');
  return fs.readFileSync(current);
}

function allowedPackagePath(file) {
  return typeof file === 'string' && file.length <= 180
    && file.split('/').every(part => /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(part)
      && !['node_modules', 'electron', '.git'].includes(part)
      && !/^(?:settings|storage|credentials|secrets)(?:\.|$)/i.test(part))
    && /\.(?:cjs|mjs|js|json|css|svg|png|jpe?g|webp|md|txt|woff2)$/i.test(file);
}

function validateProject(root) {
  const errors = [];
  let manifest;
  try { manifest = JSON.parse(readProjectFile(root, 'plugin.json').toString('utf8')); }
  catch { return { valid: false, errors: ['Cannot read a regular, bounded plugin.json JSON file.'], files: [] }; }
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { valid: false, errors: ['plugin.json must be an object.'], files: [] };
  }
  if (!idPattern.test(manifest.name || '') || (manifest.name || '').length > 64) errors.push('Use a lowercase hyphenated plugin name, at most 64 characters.');
  if (!versionPattern.test(manifest.version || '')) errors.push('Use an IBP-compatible version, for example 0.1.0.');
  if (typeof manifest.displayName !== 'string' || !manifest.displayName.trim()) errors.push('displayName is required.');
  if (!/^\^1\.\d+\.\d+$/.test(manifest.imagebrowser?.version || '')) errors.push('This developer preview targets imagebrowser.version ^1.x.y.');
  if (!Array.isArray(manifest.permissions) || manifest.permissions.some(p => !['images:read', 'storage:local', 'network', 'filesystem', 'ui:commands'].includes(p))) {
    errors.push('Declare only documented SDK preview permissions.');
  }
  if (typeof manifest.main !== 'string' || !/\.cjs$/.test(manifest.main)) errors.push('Provide a CommonJS .cjs backend entry.');
  if (manifest.frontend && (typeof manifest.frontend !== 'object' || !/\.mjs$/.test(manifest.frontend.entry || ''))) errors.push('Use frontend.entry with a built .mjs module.');
  if (!Array.isArray(manifest.sdk?.files) || !manifest.sdk.files.length || manifest.sdk.files.length > 100) errors.push('sdk.files must list 1–100 distributable files.');
  if (Array.isArray(manifest.sdk?.files) && manifest.sdk.files.length > 100) return { valid: false, errors, files: [] };
  const files = ['plugin.json', ...(Array.isArray(manifest.sdk?.files) ? manifest.sdk.files : [])];
  if (new Set(files).size !== files.length) errors.push('Package file list contains duplicates.');
  for (const entry of [manifest.main, manifest.frontend?.entry, manifest.frontend?.style].filter(Boolean)) {
    if (!files.includes(entry)) errors.push('An entry point is missing from sdk.files.');
  }
  let total = 0;
  for (const file of files) {
    if (!allowedPackagePath(file)) { errors.push('Package file path is unsafe or outside supported file types.'); continue; }
    try { total += readProjectFile(root, file).length; }
    catch { errors.push(`Cannot package declared file: ${file}`); }
  }
  if (total > MAX_TOTAL) errors.push('Package exceeds the 16 MiB developer-preview limit.');
  const commands = manifest.contributes?.commands || [];
  if (!Array.isArray(commands) || commands.some(c => !c || !idPattern.test(c.id || '') || typeof c.title !== 'string')) errors.push('Commands need a local lowercase hyphenated id and title.');
  const settings = manifest.contributes?.settings || [];
  if (!Array.isArray(settings) || settings.some(s => !s || typeof s.key !== 'string' || !['string', 'boolean'].includes(s.type))) errors.push('Settings need a key and string/boolean type.');
  if (errors.length) return { valid: false, errors, files: files.filter(f => typeof f === 'string') };
  return { valid: true, errors: [], files, manifest };
}

function initProject(template, destination, id) {
  if (!['workflow', 'cms'].includes(template)) throw new Error('Choose workflow or cms.');
  if (typeof id !== 'string' || !idPattern.test(id) || id.length > 64) throw new Error('Supply a lowercase hyphenated plugin id, at most 64 characters.');
  const target = path.resolve(destination);
  fs.mkdirSync(target); // Do not merge into or overwrite an existing directory.
  for (const name of ['plugin.json', 'index.cjs', ...(template === 'cms' ? ['connector.cjs'] : [])]) {
    const source = fs.readFileSync(path.join(sdkRoot, 'templates', template, name), 'utf8');
    fs.writeFileSync(path.join(target, name), source.replaceAll('__PLUGIN_ID__', id), { flag: 'wx' });
  }
  for (const name of ['workspace.mjs', 'workspace.css']) {
    const source = fs.readFileSync(path.join(sdkRoot, 'templates', 'common', name), 'utf8');
    fs.writeFileSync(path.join(target, name), source.replaceAll('__PLUGIN_ID__', id).replaceAll('__IS_CMS__', String(template === 'cms')), { flag: 'wx' });
  }
  fs.copyFileSync(path.join(sdkRoot, 'types/index.d.ts'), path.join(target, 'ibp-api.d.ts'));
  fs.copyFileSync(path.join(sdkRoot, 'LICENSE'), path.join(target, 'SDK-NOTICE.txt'));
  for (const name of ['AGENTS.md', 'CLAUDE.md']) fs.copyFileSync(path.join(sdkRoot, name), path.join(target, name));
  fs.writeFileSync(path.join(target, 'README.md'), `# ${id}\n\nCreated with the standalone IBP Plugin SDK (${template} template).\n\nRead the SDK README, docs/API.md, docs/AI-ASSISTANTS.md, and docs/ACCEPTANCE.md. No app source is required.\n\nValidate and package with the SDK CLI. Request approval for this plugin ID/build/license before installed-app acceptance. CMS developers adapt connector.cjs to their own API. Never put credentials in this folder.\n`);
  return { directory: target, id, template };
}

function packageProject(root, output) {
  const result = validateProject(root);
  if (!result.valid) throw new Error(result.errors.join('\n'));
  const { manifest, files } = result;
  const entries = {};
  for (const file of files) entries[`${manifest.name}/${file}`] = new Uint8Array(readProjectFile(root, file));
  const archive = zipSync(entries, { level: 6 });
  fs.mkdirSync(output, { recursive: true });
  const archivePath = path.join(output, `${manifest.name}-${manifest.version}.ibplugin`);
  fs.writeFileSync(archivePath, archive, { flag: 'wx' });
  return { archivePath, sha256: crypto.createHash('sha256').update(archive).digest('hex'), files,
    status: 'PACKAGED_ONLY', installedAppAcceptance: 'NOT_TESTED' };
}
// Export only this SDK's explicit public surface, never the parent application.
function exportSdk(destination) {
  const target = path.resolve(destination);
  if (target === sdkRoot || target.startsWith(sdkRoot + path.sep)) throw new Error('Export to a new folder outside the SDK.');
  const roots = ['bin', 'lib', 'types', 'templates', 'docs', 'tests', '.github', '.gitignore', 'README.md', 'AGENTS.md', 'CLAUDE.md', 'LICENSE', 'package.json', 'npm-shrinkwrap.json'];
  const files = [];
  function collect(relative) {
    const stat = fs.lstatSync(path.join(sdkRoot, relative));
    if (stat.isSymbolicLink()) throw new Error('SDK export cannot contain symbolic links.');
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(path.join(sdkRoot, relative)).sort()) collect(`${relative}/${entry}`);
    } else if (stat.isFile()) files.push(relative);
    else throw new Error('SDK export contains a nonregular file.');
  }
  roots.forEach(collect);
  fs.mkdirSync(target);
  const inventory = [];
  for (const file of files) {
    const bytes = readProjectFile(sdkRoot, file);
    fs.mkdirSync(path.dirname(path.join(target, file)), { recursive: true });
    fs.writeFileSync(path.join(target, file), bytes, { flag: 'wx' });
    inventory.push({ file, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
  }
  fs.writeFileSync(path.join(target, 'SDK-CONTENTS.json'), JSON.stringify({ version: '0.1.0', files: inventory }, null, 2) + '\n', { flag: 'wx' });
  return { directory: target, fileCount: files.length + 1, applicationSourceIncluded: false, published: false };
}
module.exports = { sdkRoot, readProjectFile, validateProject, initProject, packageProject, exportSdk };
