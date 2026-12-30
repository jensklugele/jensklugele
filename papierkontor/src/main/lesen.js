'use strict';
/* Papierkontor – aus Bildern wird Text und ein durchsuchbares PDF. Alles läuft auf diesem Rechner, nichts wird nachgeladen. */
const path = require('node:path');
const entpackt = (p) => p.replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked');
const paket = (n) => entpackt(path.dirname(require.resolve(n + '/package.json')));
let arbeiter = null, ruhe = null;
async function leser() {
  clearTimeout(ruhe);
  if (!arbeiter) arbeiter = require('tesseract.js').createWorker('deu', 1, {
    workerPath: path.join(paket('tesseract.js'), 'src', 'worker-script', 'node', 'index.js'),
    langPath: path.join(paket('@tesseract.js-data/deu'), '4.0.0_best_int'), gzip: true, cacheMethod: 'none', logger: () => {}, errorHandler: () => {}
  }).catch((e) => { arbeiter = null; throw e; });
  return arbeiter;
}
async function schluss() { clearTimeout(ruhe); const a = arbeiter; arbeiter = null; if (a) try { await (await a).terminate(); } catch { /* schon weg */ } }
const spaeter = () => { clearTimeout(ruhe); ruhe = setTimeout(schluss, 60000); if (ruhe.unref) ruhe.unref(); };      // Speicher nach einer Minute Ruhe freigeben

const worte = (d) => (d.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words.map(w => ({ t: w.text, c: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 })))));
async function bildLesen(bild) {
  const w = await leser();
  try {
    const eins = (await w.recognize(bild, {}, { text: true, blocks: true })).data; let d = eins, kopf = false;
    /* Beim Umdrehen des Stapels kommen Rückseiten gern auf dem Kopf an */
    if (eins.confidence < 55 && eins.text.replace(/\s/g, '').length > 15) {
      const zwei = (await w.recognize(bild, { rotateRadians: Math.PI }, { text: true, blocks: true })).data;
      if (zwei.confidence > eins.confidence + 10) { d = zwei; kopf = true; }
    }
    /* Papierkörnung und Flecken ergeben Buchstabensalat: Zeilen, in denen kein Wort halbwegs sicher ist, zählen nicht */
    const W = worte(d).filter(x => x.c >= 25), klar = W.filter(x => x.c >= 60).reduce((n, x) => n + x.t.replace(/[^\p{L}\d]/gu, '').length, 0);
    return { text: klar < 6 ? '' : d.text || '', klar, sicher: Math.round(d.confidence || 0), worte: klar < 6 ? [] : W, kopf };
  } finally { spaeter(); }
}

/* Größe eines Bildes aus seinem Kopf lesen, ohne es zu öffnen */
function bildmass(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { art: 'png', b: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1]; if (m === 0xff) { i++; continue; } if (m >= 0xd0 && m <= 0xd9) { i += 2; continue; }
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { art: 'jpg', b: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

/* Das Bild selbst wird unverändert ins PDF gelegt, der gelesene Text liegt unsichtbar darüber */
async function pdfBauen(seiten, { titel = '' } = {}) {
  const { PDFDocument, StandardFonts, degrees, pushGraphicsState, popGraphicsState, setTextRenderingMode, TextRenderingMode } = require('pdf-lib');
  const doc = await PDFDocument.create(), schrift = await doc.embedFont(StandardFonts.Helvetica);
  if (titel) doc.setTitle(titel); doc.setProducer('Papierkontor'); doc.setCreator('Papierkontor');
  const geht = (t) => { try { schrift.encodeText(t); return true; } catch { return false; } };
  for (const s of seiten) {
    const m = bildmass(s.bild); if (!m) throw new Error('Dieses Bildformat kann Papierkontor nicht lesen.');
    const bild = m.art === 'png' ? await doc.embedPng(s.bild) : await doc.embedJpg(s.bild);
    const f = 72 / (s.dpi || Math.max(72, Math.round(Math.max(m.b, m.h) / 11.69))), B = m.b * f, H = m.h * f, blatt = doc.addPage([B, H]);
    blatt.drawImage(bild, { x: 0, y: 0, width: B, height: H }); if (s.kopf) blatt.setRotation(degrees(180));
    blatt.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.Invisible));
    for (const w of s.worte || []) {
      const t = [...w.t.normalize('NFC')].filter(geht).join(''), breit = t.trim() ? schrift.widthOfTextAtSize(t, 1) : 0; if (!breit) continue;
      const g = Math.max(1, Math.min(200, (w.x1 - w.x0) * f / breit));
      if (s.kopf) blatt.drawText(t, { x: B - w.x0 * f, y: w.y1 * f, size: g, font: schrift, rotate: degrees(180) });
      else blatt.drawText(t, { x: w.x0 * f, y: H - w.y1 * f, size: g, font: schrift });
    }
    blatt.pushOperators(popGraphicsState());
  }
  return Buffer.from(await doc.save());
}

let pdfjs = null;
/* Text eines vorhandenen PDFs, Seite für Seite. Zeilen bleiben Zeilen, sonst fehlt der Briefkopf */
async function pdfText(bytes) {
  pdfjs = pdfjs || await import('pdfjs-dist/legacy/build/pdf.mjs');
  const a = pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, useSystemFonts: true, verbosity: 0 });
  try {
    const d = await a.promise, seiten = [];
    for (let i = 1; i <= Math.min(d.numPages, 300); i++) {
      const s = await d.getPage(i), t = await s.getTextContent(); let z = '', y = null;
      for (const x of t.items) {
        if (x.str === undefined) continue; const yy = x.transform[5];
        if (y !== null && x.str.trim() && Math.abs(yy - y) > 3 && !z.endsWith('\n')) z += '\n';
        z += x.str + (x.hasEOL ? '\n' : ''); if (x.str.trim()) y = yy;
      }
      seiten.push(z.replace(/[ \t]+/g, ' ')); s.cleanup();
    }
    return seiten;
  } finally { await a.destroy(); }
}
module.exports = { bildLesen, pdfBauen, pdfText, bildmass, schluss };
