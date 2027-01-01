'use strict';
/* Papierkontor – aus Bildern wird Text und ein durchsuchbares PDF. Alles läuft auf diesem Rechner, nichts wird nachgeladen. */
const path = require('node:path');
const entpackt = (p) => p.replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked');
const paket = (n) => entpackt(path.dirname(require.resolve(n + '/package.json')));
const A = {}; let ruhe = null;
async function leser(sprache = 'deu') {
  clearTimeout(ruhe);
  if (!A[sprache]) A[sprache] = require('tesseract.js').createWorker(sprache, 1, {
    workerPath: path.join(paket('tesseract.js'), 'src', 'worker-script', 'node', 'index.js'),
    langPath: path.join(paket('@tesseract.js-data/' + sprache), '4.0.0_best_int'), gzip: true, cacheMethod: 'none', logger: () => {}, errorHandler: () => {}
  }).catch((e) => { delete A[sprache]; throw e; });
  return A[sprache];
}
async function schluss() { clearTimeout(ruhe); for (const k of Object.keys(A)) { const a = A[k]; delete A[k]; try { await (await a).terminate(); } catch { /* schon weg */ } } }
const spaeter = () => { clearTimeout(ruhe); ruhe = setTimeout(schluss, 60000); if (ruhe.unref) ruhe.unref(); };      // Speicher nach einer Minute Ruhe freigeben

const worte = (d) => (d.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words.map(w => ({ t: w.text, c: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 })))));
/* Klingt es spanisch, liest der spanische Leser noch einmal. Der kennt ñ, Akzente und die Wörter. */
const SPANISCH = /(?<!\p{L})(de la|de los|del|el|los|las|para|por|fecha|factura|importe|recibo|comunidad|propietarios|ayuntamiento|calle|euros|usted|señor|impuesto|vivienda|contrato|agua|luz)(?!\p{L})/giu, spanisch = (t) => { const w = String(t).match(/\p{L}+/gu) || [], m = String(t).match(SPANISCH) || []; return w.length > 8 && m.length >= 5 && m.length / w.length > .06; };
async function bildLesen(bild) {
  const w = await leser();
  try {
    const eins = (await w.recognize(bild, {}, { text: true, blocks: true })).data; let d = eins, kopf = false;
    /* Beim Umdrehen des Stapels kommen Rückseiten gern auf dem Kopf an */
    if (eins.confidence < 55 && eins.text.replace(/\s/g, '').length > 15) {
      const zwei = (await w.recognize(bild, { rotateRadians: Math.PI }, { text: true, blocks: true })).data;
      if (zwei.confidence > eins.confidence + 10) { d = zwei; kopf = true; }
    }
    if (spanisch(d.text)) { const es = (await (await leser('spa')).recognize(bild, kopf ? { rotateRadians: Math.PI } : {}, { text: true, blocks: true })).data; if (es.confidence >= d.confidence - 3) d = es; }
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
    blatt.drawImage(bild, { x: 0, y: 0, width: B, height: H }); if (s.kopf) blatt.setRotation(degrees(180)); if (s.dreh) blatt.setRotation(degrees(s.dreh));
    blatt.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.Invisible));
    for (const w of s.worte || []) {
      const t = [...w.t.normalize('NFC')].filter(geht).join(''), breit = t.trim() ? schrift.widthOfTextAtSize(t, 1) : 0; if (!breit) continue;
      /* Bei quer eingescannten Blättern läuft die Zeile senkrecht. Die Stellen stammen vom aufgerichteten Bild. */
      if (s.dreh) { const g = Math.max(1, Math.min(200, (w.x1 - w.x0) * f / breit)); blatt.drawText(t, s.dreh === 90 ? { x: w.y1 * f, y: w.x0 * f, size: g, font: schrift, rotate: degrees(90) } : { x: (m.b - w.y1) * f, y: H - w.x0 * f, size: g, font: schrift, rotate: degrees(-90) }); continue; }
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
