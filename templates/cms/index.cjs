'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const connector = require('./connector.cjs');
let busy = false;
/** @param {import('./ibp-api').PluginApi} api */
exports.activate = async function activate(api) {
  const config = async () => ({ endpoint: connector.checkedEndpoint(await api.settings.get('endpoint')), token: await api.settings.get('token') });
  api.commands.register('check', async () => connector.checkConnection(await config()), { rendererCallable: true });
  api.commands.register('run', async () => {
    if (busy) throw new Error('A delivery is already running.');
    busy = true;
    try {
      const options = await config();
      const { dialog } = require('electron');
      const selection = await dialog.showOpenDialog({ title: 'Choose approved JPEG export copies',
        properties: ['openFile', 'multiSelections'], filters: [{ name: 'JPEG export copies', extensions: ['jpg', 'jpeg'] }] });
      if (selection.canceled || !selection.filePaths.length) return { message: 'Delivery canceled.' };
      if (selection.filePaths.length > 25) throw new Error('Choose at most 25 export copies per batch.');
      const consent = await api.ui.showDialog({ type: 'question', title: 'Confirm delivery',
        message: `Send ${selection.filePaths.length} chosen JPEG export copies to ${new URL(options.endpoint).origin}?`,
        detail: 'Confirm these are approved delivery copies. Embedded captions and credits travel in the JPEG bytes. Originals are not needed. Successful deliveries are remembered locally to avoid repeats.',
        buttons: ['Cancel', 'Send export copies'], defaultId: 0, cancelId: 0, noLink: true });
      if (consent.response !== 1) return { message: 'Delivery canceled.' };
      let delivered = 0;
      let skipped = 0;
      for (const file of selection.filePaths) {
        const stat = await fs.lstat(file);
        if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 50 * 1024 * 1024) throw new Error('Choose regular JPEG export copies no larger than 50 MiB.');
        const bytes = await fs.readFile(file);
        const checksum = crypto.createHash('sha256').update(bytes).digest('hex');
        // Scope receipts to both endpoint and credential; never persist the raw credential.
        const receiptKey = 'delivery-' + crypto.createHash('sha256').update(JSON.stringify([options.endpoint, options.token, checksum])).digest('hex');
        const previous = await api.storage.get(receiptKey);
        if (previous?.checksum === checksum && typeof previous.remoteId === 'string' && previous.remoteId) { skipped++; continue; }
        const receipt = await connector.uploadJpeg({ ...options, bytes, filename: path.basename(file) });
        await api.storage.set(receiptKey, { ...receipt, checksum, deliveredAt: new Date().toISOString() });
        delivered++;
      }
      return { message: `${delivered} delivered; ${skipped} previously delivered copies skipped.` };
    } catch {
      // Do not echo provider bodies, tokens or private filenames into the renderer/logs.
      throw new Error('Delivery stopped. Earlier successful files retain their receipts. Check the destination before retrying an uncertain upload; review endpoint, credentials and connector mapping.');
    } finally { busy = false; }
  }, { rendererCallable: true });
};
exports.deactivate = async function deactivate() {};
