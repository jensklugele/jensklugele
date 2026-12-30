'use strict';
/* Papierkontor – Scanner im eigenen Netz finden: jede Adresse im selben WLAN kurz fragen, ob sie eSCL spricht. */
const os = require('node:os'), { scanner, eigenesNetz } = require('../scanner/escl'), http = require('node:http');
const fragt = (h) => new Promise((ja) => { const r = http.get({ host: h, port: 80, path: '/eSCL/ScannerStatus', timeout: 1500 }, (a) => { a.resume(); ja(a.statusCode === 200 && /xml/.test(a.headers['content-type'] || 'xml')); }); r.on('timeout', () => r.destroy()); r.on('error', () => ja(false)); });
async function finden({ netze = null, melde = () => {} } = {}) {
  const N = netze || [...new Set(Object.values(os.networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal && eigenesNetz(n.address)).map(n => n.address.split('.').slice(0, 3).join('.')))].slice(0, 4);
  const alle = N.flatMap(n => Array.from({ length: 254 }, (_, i) => `${n}.${i + 1}`)), da = []; let i = 0, fertig = 0;
  await Promise.all(Array.from({ length: 64 }, async () => { while (i < alle.length) { const h = alle[i++]; if (await fragt(h)) try { da.push({ adresse: h, ...(await scanner(h).faehigkeiten()) }); } catch { /* kein Scanner */ } melde(++fertig / alle.length); } }));
  return da;
}
module.exports = { finden };
