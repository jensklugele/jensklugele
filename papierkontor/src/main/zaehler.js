'use strict';
/* Papierkontor – das Zeitkonto. Läuft still mit und hält fest, wie lange die Maschine wirklich gearbeitet hat.
   Gemessen: Zeit zum Lesen, Zeit der KI, Papiere, Seiten, Datenmenge. Geschätzt: was ein Mensch gebraucht und gekostet hätte.
   Die Schätzwerte stehen offen im Programm und lassen sich ändern. */
const fs = require('node:fs'), path = require('node:path');
/* stunde: Bürokraft, Median 3.627 € brutto im Monat (Bundesagentur für Arbeit) plus rund 21 % Arbeitgeberanteil, bei etwa 1.650 geleisteten Stunden im Jahr. strom: BDEW Oktober 2026. */
const ANNAHMEN = { minuten: 3, stunde: 32, wattLesen: 150, wattKi: 300, strom: .37 }, GRENZEN = { minuten: [.1, 120], stunde: [1, 500], wattLesen: [1, 3000], wattKi: [1, 5000], strom: [.01, 5] };
const tagVon = (d) => { d = new Date(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function zaehler(innen, akten = () => []) {
  const datei = path.join(innen, 'zeitkonto.json'); let v = { seit: new Date().toISOString(), tage: {}, annahmen: {} }, uhr = null; try { v = { ...v, ...JSON.parse(fs.readFileSync(datei, 'utf8')) }; } catch { /* beginnt heute */ }
  const sichern = () => { clearTimeout(uhr); uhr = null; try { fs.writeFileSync(datei + '.neu', JSON.stringify(v)); fs.renameSync(datei + '.neu', datei); } catch { /* der Zähler darf nie die Arbeit stören */ } };
  function zaehle(k, n) { if (!Number.isFinite(n) || n < 0) return; const t = v.tage[tagVon(Date.now())] = v.tage[tagVon(Date.now())] || {}; t[k] = (t[k] || 0) + n; if (!uhr) { uhr = setTimeout(sichern, 3000); if (uhr.unref) uhr.unref(); } }
  function stand() {
    const A = { ...ANNAHMEN, ...v.annahmen }, T = new Map(), t = (d) => { if (!T.has(d)) T.set(d, { tag: d, papiere: 0, seiten: 0, bytes: 0, msLesen: 0, msKi: 0, kiFragen: 0 }); return T.get(d); }; let klaeren = 0, vonHand = 0; const ordner = new Set();
    for (const a of akten()) { if (a.bytes == null) continue; const x = t(tagVon(a.am)); x.papiere++; x.seiten += a.seiten || 1; x.bytes += a.bytes; if (a.zweifel.length) klaeren++; else if (a.geaendert) vonHand++; const o = a.pfad.split('/').slice(0, -1); while (o.length) { ordner.add(o.join('/')); o.pop(); } }
    for (const [d, x] of Object.entries(v.tage)) for (const k of ['msLesen', 'msKi', 'kiFragen']) t(d)[k] += x[k] || 0;
    const tage = [...T.values()].sort((a, b) => a.tag.localeCompare(b.tag)), S = tage.reduce((s, x) => { for (const k of ['papiere', 'seiten', 'bytes', 'msLesen', 'msKi', 'kiFragen']) s[k] += x[k]; return s; }, { papiere: 0, seiten: 0, bytes: 0, msLesen: 0, msKi: 0, kiFragen: 0 });
    const mensch = S.papiere * A.minuten / 60, maschine = (S.msLesen + S.msKi) / 36e5, kwh = (S.msLesen * A.wattLesen + S.msKi * A.wattKi) / 36e8;
    return { ...S, seit: v.seit, tage, klaeren, vonHand, allein: S.papiere - klaeren - vonHand, ordner: ordner.size, annahmen: A, mensch, maschine, kwh, kostenMensch: mensch * A.stunde, kostenMaschine: kwh * A.strom };
  }
  function annahmen(w) { for (const k of Object.keys(ANNAHMEN)) if (w && w[k] !== undefined) { const n = Number(String(w[k]).trim().replace(',', '.')); if (!Number.isFinite(n) || n < GRENZEN[k][0] || n > GRENZEN[k][1]) throw new Error('Das ist kein brauchbarer Wert: ' + w[k]); v.annahmen[k] = n; } sichern(); return stand(); }
  return { zaehle, stand, annahmen, sichern };
}
module.exports = { zaehler, ANNAHMEN };
