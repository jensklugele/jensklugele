'use strict';
/* Papierkontor – Beträge aus Rechnungen und Kassenzetteln, für die Belegliste. Was nicht zusammenpasst, bleibt leer. */
const zahl = (s) => Math.round(Number(String(s).replace(/[.\s](?=\d{3}(\D|$))/g, '').replace(',', '.')) * 100) / 100;
const G = '(-?\\d{1,3}(?:[. ]\\d{3})*,\\d{2}|-?\\d+,\\d{2})';
const suche = (t, worte) => { const r = []; for (const m of t.matchAll(new RegExp(`(?:${worte})[^\\n\\d-]{0,45}?(?:\\d{1,2}(?:,\\d{1,2})?\\s?%[^\\n\\d-]{0,25})?${G}(?!\\s?%)`, 'gi'))) r.push(zahl(m[1])); return r; };
function betraege(text) {
  const t = String(text || '').replace(/\u00a0/g, ' ');
  const brutto = suche(t, 'zu zahlen|zahlbetrag|rechnungsbetrag|gesamtbetrag(?!\\s*netto)|endbetrag|bruttobetrag|gesamt\\s*brutto|summe\\s*brutto|gesamtsumme|\\btotal\\b|\\bsumme\\b(?!\\s*netto)|\\bbrutto\\b'), netto = suche(t, 'gesamtbetrag\\s*netto|nettobetrag|summe\\s*netto|zwischensumme|\\bnetto\\b'), steuer = suche(t, 'umsatzsteuer|mehrwertsteuer|mwst\\.?|ust\\.?(?!-?id)');
  const satz = (/\b(19|7)(?:,0{1,2})?\s?%/.exec(t) || [])[1];
  /* Erst die Rechnung, die aufgeht: netto + Steuer = brutto */
  for (const b of brutto) for (const n of netto) for (const s of steuer) if (s > 0 && n < b && Math.abs(n + s - b) < 0.015) return { brutto: b, netto: n, steuer: s, satz: Number(satz) || null, geprueft: true };
  const b = brutto.length ? Math.max(...brutto) : null; return { brutto: b, netto: null, steuer: null, satz: null, geprueft: false };
}
module.exports = { betraege, zahl };
