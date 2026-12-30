'use strict';
/* Papierkontor – das Werk: nimmt Scans und Dateien, liest, trennt, erkennt und legt ab. Immer eins nach dem anderen. */
const fs = require('node:fs'), path = require('node:path');
const LESEN = require('./lesen'), { trennen } = require('../sortieren/trennen');
const buchstaben = (t) => String(t || '').replace(/[^\p{L}\d]/gu, '').length;

/* rastern(bytes): PDF ohne Text → Bilder je Seite, macht das Fenster. modell(text): Mistral fragen oder null. melde(stand): Anzeige */
function werk(archiv, { rastern, modell = async () => null, melde = () => {}, lesen = LESEN } = {}) {
  let kette = Promise.resolve(); const nacheinander = (f) => { const p = kette.then(f, f); kette = p.catch(() => {}); return p; };

  async function lege(inhalt, text, mehr) {
    let r = null, m = null; const { erkennen } = require('../sortieren/erkennen'), e = erkennen(text, archiv.wahl());
    if ((e.zweifel.length || e.art === 'Schreiben') && buchstaben(text) > 60) { melde({ schritt: 'erkennen' }); try { m = await modell(text); } catch { m = null; } }
    r = archiv.ablegen({ inhalt, text, modell: m, ...mehr }); melde({ schritt: 'abgelegt', akte: r.akte, doppelt: r.doppelt }); return r;
  }
  /* bilder: [{ bild, dpi, hinten }] in richtiger Reihenfolge */
  async function bilderAblegen(bilder, { quelle = 'Scan', einzeln = false, herkunft = [] } = {}) {
    const S = []; for (const [i, b] of bilder.entries()) { melde({ schritt: 'lesen', seite: i + 1, von: bilder.length }); S.push({ ...b, ...(await lesen.bildLesen(b.bild)) }); }
    /* Leere Rückseiten fallen weg: keine Zeichen und als Bild deutlich kleiner als die volle Seite. Ein Foto auf der Rückseite bleibt also. Vorderseiten bleiben immer. */
    const groesstes = Math.max(...S.map(s => s.bild.length)), leer = s => (s.klar ?? buchstaben(s.text)) < 6;
    const voll = S.filter(s => !(s.hinten && leer(s) && s.bild.length < groesstes * .7)), aus = [];
    const gruppen = einzeln ? [voll.map((_, i) => i)] : trennen(voll.map(s => s.text), archiv.wahl());
    for (const g of gruppen) {
      const T = g.map(i => voll[i]), text = T.map(s => s.text).join('\n\f\n'), mitText = T.filter(s => !leer(s)), sicher = mitText.length ? Math.round(mitText.reduce((a, s) => a + s.sicher, 0) / mitText.length) : 0;
      aus.push(await lege(await lesen.pdfBauen(T), text, { quelle, sicher, seiten: T.length, herkunft: [...herkunft.map(h => gruppen.length > 1 ? h + ':' + g[0] : h), archiv.sha(Buffer.concat(T.map(s => s.bild)))] }));
    }
    return { abgelegt: aus, leer: S.length - voll.length };
  }
  async function dateiAblegen(p) {
    const b = fs.readFileSync(p), name = path.basename(p); if (!b.length) throw new Error('Die Datei ist leer.');
    const schon = archiv.kennt(b); if (schon) { melde({ schritt: 'abgelegt', akte: schon, doppelt: true }); archiv.eingangErledigt(p); return { abgelegt: [{ doppelt: true, akte: schon }] }; }
    let r;
    if (b.subarray(0, 1024).includes('%PDF-')) {
      melde({ schritt: 'lesen', datei: name }); let seiten = await lesen.pdfText(b), sicher = null;
      /* Heruntergeladene PDFs bleiben Byte für Byte, wie sie sind. Fehlt der Text, wird er nur fürs Suchen gelesen. */
      if (buchstaben(seiten.join('')) < 40 * Math.min(seiten.length, 3)) {
        const bilder = await rastern(b); seiten = []; let s = 0; for (const [i, x] of bilder.entries()) { melde({ schritt: 'lesen', datei: name, seite: i + 1, von: bilder.length }); const l = await lesen.bildLesen(x); seiten.push(l.text); s += l.sicher; } sicher = bilder.length ? Math.round(s / bilder.length) : 0;
      }
      r = { abgelegt: [await lege(b, seiten.join('\n\f\n'), { quelle: name, sicher, seiten: seiten.length })] };
    } else {
      if (!lesen.bildmass(b)) throw new Error('Das ist kein PDF, JPG oder PNG.');
      r = await bilderAblegen([{ bild: b }], { quelle: name, einzeln: true, herkunft: [archiv.sha(b)] });
    }
    archiv.eingangErledigt(p); return r;
  }
  const groesse = new Map();
  /* Eingang abarbeiten. Dateien, die noch wachsen (Download, Scanner schreibt), kommen erst beim nächsten Mal dran. */
  async function eingang({ warten = 1500, frist = 600000 } = {}) {
    return nacheinander(async () => {
      const L = archiv.wartend(); if (!L.length) return { fertig: 0, fehler: [] };
      for (const p of L) { try { const s = fs.statSync(p); groesse.set(p, s.size + ':' + s.mtimeMs); } catch { groesse.delete(p); } } await new Promise(r => setTimeout(r, warten));
      let fertig = 0; const fehler = [];
      for (const [i, p] of L.entries()) {
        try { const s = fs.statSync(p); if (groesse.get(p) !== s.size + ':' + s.mtimeMs) continue; } catch { continue; }
        melde({ schritt: 'eingang', datei: path.basename(p), nr: i + 1, gesamt: L.length });
        try { let uhr; await Promise.race([dateiAblegen(p), new Promise((_, n) => { uhr = setTimeout(() => n(new Error('Das Lesen dauert zu lange.')), frist); })]).finally(() => clearTimeout(uhr)); fertig++; }
        catch (e) { if (/EBUSY|EPERM|EACCES/.test(e.code)) continue; fehler.push({ datei: path.basename(p), grund: /password|encrypt/i.test(e.name + e.message) ? 'Das PDF ist mit einem Passwort geschützt.' : /Invalid PDF|structure/i.test(e.message) ? 'Das PDF ist beschädigt.' : e.message }); if (fs.existsSync(p) && !/ENOSPC/.test(e.code)) archiv.gehtNicht(p); }
        finally { groesse.delete(p); }
      }
      melde({ schritt: 'ruhe' }); return { fertig, fehler };
    });
  }
  return { eingang, scan: (b, w) => nacheinander(() => bilderAblegen(b, w).finally(() => melde({ schritt: 'ruhe' }))) };
}
module.exports = { werk };
