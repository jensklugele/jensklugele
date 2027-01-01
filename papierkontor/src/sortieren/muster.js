'use strict';
/* Papierkontor – Musterpapiere. Der Mensch zeigt ein Blatt und sagt: So sieht das aus, und dorthin gehört es.
   Verglichen werden Wörter, Internetadressen und lange Nummern. Seltenes zählt viel, Allerweltswörter fast nichts. */
const WORT = /[\p{L}]{4,}|(?<!\d)\d{6,}(?!\d)/gu;
const worte = (t) => new Set(String(t || '').slice(0, 6000).toLowerCase().normalize('NFC').replace(/(?<=\d)[ /.-](?=\d)/g, '').match(WORT) || []);
/* Bei diesen Arten muss auch die Art stimmen: Eine Kündigung ist keine Rechnung, auch wenn beide vom selben Absender kommen. */
const STRENG = new Set(['Rechnung', 'Quittung', 'Mahnung', 'Kündigung', 'Bescheid', 'Vertrag', 'Kontoauszug', 'Angebot', 'Versicherungsschein', 'Urkunde']), GLEICH = [['Rechnung', 'Quittung']];
const artPasst = (a, b) => a === b || (!STRENG.has(a) && !STRENG.has(b)) || GLEICH.some(g => g.includes(a) && g.includes(b));
function waage(texte) {
  const df = new Map(); let n = 0; for (const t of texte) { n++; for (const w of worte(t)) df.set(w, (df.get(w) || 0) + 1); }
  const gewicht = (w) => (n < 30 ? 1 : Math.max(0, Math.log((n + 1) / ((df.get(w) || 0) + 1)) - .7));
  const naehe = (A, B) => { let g = 0, a = 0, b = 0; for (const w of A) { const i = gewicht(w) ** 2; a += i; if (B.has(w)) g += i; } for (const w of B) b += gewicht(w) ** 2; return a && b ? g / Math.sqrt(a * b) : 0; };
  return { gewicht, naehe, n };
}
/* Worum geht es genau? Grundsteuer und Gewerbesteuer kommen vom selben Amt und sehen fast gleich aus, sind aber zwei Sachen. Nennt jedes Blatt oben eine andere, passt das Muster nicht. */
const SACHE = /\p{L}{3,}(?:steuer|versicherung|abrechnung|vertrag|kündigung|protokoll|bescheinigung|gebühr|beitrag|zeugnis|anmeldung|prüfung|mahnung|geld|nachweis|vollmacht)/giu, sachen = (t) => new Set((String(t || '').slice(0, 1800).toLowerCase().normalize('NFC').match(SACHE) || []));
const andereSache = (a, b) => { const A = a instanceof Set ? a : new Set(a || []), B = sachen(b); const st = X => new Set([...X].filter(w => /steuer$/.test(w))), x = st(A), y = st(B); if (x.size && y.size && ![...x].some(w => y.has(w))) return true; return A.size > 0 && B.size > 0 && ![...A].some(w => B.has(w)); };
const kern = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/\b(gmbh|co|kg|ag|mbh|ug|gbr|e\.?k|ohg)\b/g, '').replace(/[^\p{L}\d]/gu, '');
const vomSelben = (a, b) => { const x = kern(a), y = kern(b); return x.length > 3 && y.length > 3 && (x === y || x.includes(y) || y.includes(x)); };
const AB = { gleich: .25, fremd: .6 };
/* Das passende Muster oder null */
function passend(muster, { text, art, absender, vonMir }, W) {
  let best = null; const T = worte(text); if (T.size < 6) return null; const kopf = kern(String(text).slice(0, 700));
  for (const m of muster) { if (!!m.vonMir !== !!vonMir || !artPasst(m.art, art) || andereSache(m.sachen, text)) continue; const n = W.naehe(new Set(m.worte), T), selbe = vomSelben(m.von, absender) || (kern(m.von).length > 5 && kopf.includes(kern(m.von))); if (n >= (selbe ? AB.gleich : AB.fremd) && (!best || n + (selbe ? .25 : 0) > best.wert)) best = { m, naehe: n, wert: n + (selbe ? .25 : 0) }; }
  return best;
}
module.exports = { sachen, worte, waage, passend, artPasst, vomSelben, AB };
