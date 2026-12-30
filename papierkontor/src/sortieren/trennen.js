'use strict';
/* Papierkontor – ein Stapel enthält viele Briefe. Hier wird entschieden, wo ein neuer beginnt. Im Zweifel bleibt es zusammen: lieber zwei Briefe in einer Datei als ein zerrissener. */
const { erkennen } = require('./erkennen'), { empfaenger } = require('./welt');
const seitenzahl = (t) => { const m = /\b(?:seite|blatt)\s*:?\s*(\d{1,3})\s*(?:von|\/)\s*(\d{1,3})\b/i.exec(t); return m ? { nr: Number(m[1]), von: Number(m[2]) } : null; };
const brieflich = (t) => { const kopf = t.split('\n').filter(z => z.trim()).slice(0, 22).join('\n'); return (/\b\d{5}\s+[A-ZÄÖÜ][a-zäöüß]+/.test(kopf) ? 1 : 0) + (/\b\d{1,2}\.\s?(\d{1,2}\.|[A-Z][a-zä]+)\s?(19|20)?\d\d\b/.test(kopf) ? 1 : 0) + (/sehr geehrte|guten tag|hallo\b/i.test(t) ? 1 : 0) + (/\b(rechnung|bescheid|mahnung|vertrag|angebot|gutschrift|kündigung)\b/i.test(kopf) ? 1 : 0); };
function trennen(texte, wahl = {}) {
  const gruppen = []; let letzter = null, letzterE = null;
  texte.forEach((t, i) => {
    const z = seitenzahl(t), e = erkennen(t, wahl), m = empfaenger(t, wahl), an = m.block >= 0 ? m.wer.join() : null; let neu = i === 0;
    if (!neu) { if (z && z.nr === 1) neu = true; else if (z && z.nr > 1) neu = false; else { const p = brieflich(t); neu = p >= 3 || (p >= 2 && !!e.absender && !!letzter && e.absender !== letzter) || (p >= 2 && !!an && !!letzterE && an !== letzterE); } }
    if (neu) { gruppen.push([i]); letzter = e.absender; letzterE = an; } else { gruppen.at(-1).push(i); letzter = letzter || e.absender; letzterE = letzterE || an; }
  });
  return gruppen;
}
module.exports = { trennen, seitenzahl };
