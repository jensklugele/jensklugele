'use strict';
/* Papierkontor – Text aus Word-, Excel- und LibreOffice-Dateien. Das sind ZIP-Dateien mit XML, dafür braucht es kein Office. Makros werden nie ausgeführt. */
const zlib = require('node:zlib'); const MAX = 30 * 1024 * 1024;
function teile(b, will) {
  let e = b.length - 22; while (e >= 0 && e > b.length - 66000 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0 || b.readUInt32LE(e) !== 0x06054b50) throw new Error('Beschädigte Datei'); const n = b.readUInt16LE(e + 10); let p = b.readUInt32LE(e + 16); const r = {};
  for (let i = 0; i < n && p + 46 <= b.length && b.readUInt32LE(p) === 0x02014b50; i++) {
    const art = b.readUInt16LE(p + 10), lang = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), kl = b.readUInt16LE(p + 32), o = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + nl);
    if (will.test(name) && o + 30 <= b.length) { const s = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28), d = b.subarray(s, s + lang); r[name] = art === 0 ? d.subarray(0, MAX) : zlib.inflateRawSync(d, { maxOutputLength: MAX }); }
    p += 46 + nl + xl + kl;
  } return r;
}
const ent = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Math.min(+d, 0x10ffff))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const klar = (x) => ent(x.replace(/<(?:w:tab|text:tab)\b[^>]*\/>/g, ' ').replace(/<(?:w:br|text:line-break)\b[^>]*\/>|<\/(?:w:p|text:p|text:h|table:table-row|w:tr)>/g, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
function officeText(b, name) {
  if (/\.docx$/i.test(name)) { const t = teile(b, /^word\/(document|header\d*|footer\d*)\.xml$/), k = Object.keys(t).sort((x, y) => (/header/.test(x) ? 0 : /document/.test(x) ? 1 : 2) - (/header/.test(y) ? 0 : /document/.test(y) ? 1 : 2)); return k.map(n => klar(t[n].toString('utf8'))).filter(Boolean).join('\n'); }
  if (/\.od[ts]$/i.test(name)) return klar((teile(b, /^content\.xml$/)['content.xml'] || Buffer.alloc(0)).toString('utf8'));
  if (/\.xlsx$/i.test(name)) { const t = teile(b, /^xl\/(sharedStrings|worksheets\/sheet[1-3])\.xml$/), S = [...(t['xl/sharedStrings.xml'] || Buffer.alloc(0)).toString('utf8').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => ent(m[1].replace(/<[^>]+>/g, ''))); return Object.keys(t).filter(n => /sheet\d/.test(n)).sort().map(n => [...t[n].toString('utf8').matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].slice(0, 3000).map(r => [...r[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)].map(c => { const v = /<v>([\s\S]*?)<\/v>/.exec(c[2]); return /t="s"/.test(c[1]) ? S[v && v[1]] || '' : v ? ent(v[1]) : ent(c[2].replace(/<[^>]+>/g, '')); }).join(' ')).join('\n')).join('\n'); }
  throw new Error('Dieses Format kann Papierkontor nicht lesen.');
}
module.exports = { officeText, OFFICE: /\.(docx|xlsx|odt|ods)$/i };
