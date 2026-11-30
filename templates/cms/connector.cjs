'use strict';
// Adapt ONLY the request/response mapping here to your CMS/DAM's documented API.
// This sample protocol is not a claim of compatibility with a named vendor.
function checkedEndpoint(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search) {
    throw new Error('Configure an HTTPS media endpoint without credentials, query or fragment.');
  }
  return url.href;
}
async function requestJson({ endpoint, token, method = 'GET', bytes, filename, fetchImpl = globalThis.fetch }) {
  const url = checkedEndpoint(endpoint);
  if (typeof token !== 'string' || !token.trim() || /[\r\n]/.test(token)) throw new Error('Configure a valid API token in plugin settings.');
  const response = await fetchImpl(url, {
    method, redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`,
      ...(bytes ? { 'Content-Type': 'image/jpeg', 'X-Filename': encodeURIComponent(filename) } : {}) },
    ...(bytes ? { body: bytes } : {})
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`CMS/DAM request failed (HTTP ${response.status}).`);
  }
  if (!response.body) throw new Error('CMS/DAM returned an empty response.');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) throw new Error('CMS/DAM response exceeds 64 KiB.');
      chunks.push(Buffer.from(value));
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new Error('CMS/DAM returned invalid JSON.'); }
}
async function checkConnection(options) {
  await requestJson(options);
  return { message: 'Connection responded with valid JSON. Upload permission still needs a delivery test.' };
}
async function uploadJpeg(options) {
  const bytes = options.bytes;
  if (!Buffer.isBuffer(bytes) || bytes.length < 3 || bytes.length > 50 * 1024 * 1024
      || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Error('Choose a JPEG export copy no larger than 50 MiB.');
  const result = await requestJson({ ...options, method: 'POST' });
  if (!['string', 'number'].includes(typeof result?.id) || !String(result.id).trim() || String(result.id).length > 256) {
    throw new Error('Upload response has no valid remote id. Verify on the server before retrying.');
  }
  return { remoteId: String(result.id) };
}
module.exports = { checkedEndpoint, checkConnection, uploadJpeg };
