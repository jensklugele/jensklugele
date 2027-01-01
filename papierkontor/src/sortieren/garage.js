'use strict';
/* Papierkontor – Gemietete Garagen und Stellplätze. Jede Garage hat ihren Ordner, darin liegen Dauermietrechnung, Betriebskosten und Kündigung zusammen.
   Die eigene Liste kennt Vertragsnummern. Ohne Liste genügt es, wenn im Brief Anschrift und Nummer der Garage stehen. */
const OBJ = require('./objekte');
const klar = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/stra(ß|ss)e/g, 'str').replace(/str\./g, 'str').replace(/[„“”"»«]/g, '').replace(/\s+/g, ' ');
const MIETE = /dauermietrechnung|garagen-?\s?(miet|pacht|nutzung|und stellplatz)|stellplatz-?\s?(miet|pacht)|betriebskosten-?\s?pauschale|mietvertrag|pachtvertrag|nutzungsentgelt/i;
const WORT = /(garage|tiefgaragenplatz|stellplatz)(?:n?stellplatz)?\s*(?:mit der nummer|nummer|nr\.?|no\.?)?\s*(\d{1,4}[a-z]?)(?![\d.,])/gi;

/* → { name, person, welt } oder null */
function garageVon(e, text, { garagen = [], kunden = {}, eigeneAdressen = [] } = {}) {
  if (!e || ['Kontoauszug', 'Angebot'].includes(e.art) || (e.vonMir && ['Rechnung', 'Mahnung'].includes(e.art)) || e.betreff === 'Umsatzliste' || (e.objektK && kunden[e.objektK])) return null;
  const t = String(text || '').slice(0, 3500), k = klar(t);
  /* Stehen zwei Garagen auf einem Blatt, zählt die, die zuerst genannt wird */
  const T = garagen.map(g => [g, Math.min(...(g.woran || []).map(w => { const i = k.indexOf(klar(w)); return i < 0 ? Infinity : i; }))]).filter(x => x[1] < Infinity).sort((a, b) => a[1] - b[1]); for (const [g] of T) return { name: g.name, person: g.person || null, welt: g.welt === 'Firma' ? 'Geschäftlich' : g.welt === 'Privat' ? 'Privat' : null };
  if (!MIETE.test(t) || e.vonMir && e.art !== 'Kündigung' && e.art !== 'Schreiben') return null;
  for (const m of t.matchAll(WORT)) {
    const vor = t.slice(Math.max(0, m.index - 110), m.index).split('\n').pop(), nach = t.slice(m.index, m.index + m[0].length + 90).replace(/\s+/g, ' '), a = [...OBJ.adressen(vor).reverse(), ...OBJ.adressen(nach.replace(/^.*?\b(?:garagenhof|garagenanlage|in der|im|objekt)\s+/i, ''))].find(x => !kunden[x.k] && !OBJ.istEigen(x.k, eigeneAdressen)); if (!a) continue;
    return { name: `${a.name}${/\d$/.test(a.name) ? '' : ' ' + a.nr}, ${/stell/i.test(m[1]) ? 'Stellplatz' : 'Garage'} ${m[2]}`, person: null, welt: null };
  }
  return null;
}
/* Was steht drin? Ein Name, der im Ordner sofort sagt, worum es geht */
function worum(e, text) {
  const t = String(text || '').slice(0, 5000), jahr = (/(?:gültigkeit ab|ab dem|rückwirkend zum|rückwirkend ab dem|zum)\s+\d{1,2}\.\s?(?:\d{1,2}\.|\p{L}+)\s?(20\d\d)/iu.exec(t) || [])[1], ab = jahr ? ' ab ' + jahr : '';
  if (/kündig/i.test(e.art || '')) return { art: 'Kündigung', betreff: e.betreff }; if (/anpassung[^\n]{0,30}betriebskosten/i.test(t)) return { art: 'Schreiben', betreff: 'Neue Betriebskosten' + ab }; if (/dauermietrechnung/i.test(t)) return { art: 'Rechnung', betreff: 'Dauermietrechnung' + ab };
  return { art: e.art === 'Bescheid' ? 'Schreiben' : e.art, betreff: e.betreff };
}
/* Miete für eine Garage ist meist einmal im Jahr fällig: „30.06. eines jeden Kalenderjahres“ oder „jährlich 30.06.“ */
function faellig(text, datum) { const m = /(?:jährlich\s+(\d{1,2})\.\s?(\d{1,2})\.)|(?:(\d{1,2})\.\s?(\d{1,2})\.\s+eines\s+jeden)/i.exec(String(text || '')); if (!m || !datum) return null; const tag = String(m[1] || m[3]).padStart(2, '0'), mon = String(m[2] || m[4]).padStart(2, '0'); if (+mon < 1 || +mon > 12 || +tag < 1 || +tag > 31) return null; const j = +datum.slice(0, 4), x = `${j}-${mon}-${tag}`; return x >= datum ? x : `${j + 1}-${mon}-${tag}`; }
module.exports = { garageVon, worum, faellig };
