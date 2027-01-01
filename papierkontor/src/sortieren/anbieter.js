'use strict';
/* Papierkontor – Anbieter, die immer wieder schreiben, bekommen einen eigenen Ordner: Tankkarte, Handy, Strom, Einkauf.
   Hier stehen die bekannten Namen. Die eigene Liste ergänzt sie: Nummern, ob privat oder geschäftlich, und wem es gehört. */
const LISTE = [
  { name: 'DKV', ordner: 'DKV Tankkarte', von: /(?<!\p{L})dkv[ -]*(euro ?service|mobility)/iu, bild: 'Fahrzeuge' },
  { name: 'O2', ordner: 'O2 Handy und Internet', von: /^(o2|o₂)(?![\p{L}\d])|telef[oó]nica (germany|deutschland)|o2online\.de/iu, bild: 'Andere Verträge' },
  { name: 'Vodafone', ordner: 'Vodafone und Kabel Deutschland', von: /vodafone( gmbh| west| deutschland)?|kabel deutschland/iu, bild: 'Andere Verträge' },
  { name: 'Vattenfall', von: /vattenfall/iu, bild: 'Strom und Wasser' },
  { name: 'Klarna', von: /klarna/iu, bild: 'Einkauf und Reisen' },
  { name: 'Otto', von: /^otto( versand| \(gmbh| gmbh & co|$)|otto \(gmbh|service@otto\.de|www\.otto\.de/iu, bild: 'Einkauf und Reisen' },
  { name: 'PayPal', von: /paypal/iu, bild: 'Einkauf und Reisen' }
];
const klein = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/stra(ß|ss)e/g, 'str').replace(/str\./g, 'str').replace(/[\s\-\/]+/g, ' ');
const steht = (t, w) => { const x = klein(w).trim(); if (x.length < 3) return false; const i = t.indexOf(x); return i >= 0 && !/[\p{L}\d]/u.test(t[i - 1] || ' ') && !/[\p{L}\d]/u.test(t[i + x.length] || ' '); };
/* Die eigene Angabe geht vor. Was nicht dabei steht, kommt aus der Liste. */
const zusammen = (eigene = []) => { const M = new Map(eigene.filter(a => a && a.name).map(a => [klein(a.name), a])), L = LISTE.map(x => { const k = klein(x.name), a = M.get(k); M.delete(k); return a ? { ...x, ...Object.fromEntries(Object.entries(a).filter(([, w]) => w != null && !(Array.isArray(w) && !w.length))) } : x; }); return [...M.values(), ...L]; };
/* Ein Ordner im Eingang, der „Post von O2“ heißt, sagt es deutlich: alles darin gehört zu diesem Anbieter */
const postVon = (vonOrdner, L) => { const m = /(?:^|\/)post von ([^\/]+)/i.exec(String(vonOrdner || '')); return m ? L.find(a => klein(a.name) === klein(m[1]).trim() || klein(a.ordner) === klein(m[1]).trim()) || null : null; };
/* Wer hat geschrieben? Der Absender zählt, sonst der Briefkopf. In einem Kontoauszug steht PayPal nur als Buchung. */
function anbieterVon(e, text, eigene = []) {
  const L = zusammen(eigene), post = e && postVon(e.vonOrdner, L); if (post) return post;
  if (!e || (e.vonMir && ['Rechnung', 'Quittung', 'Mahnung'].includes(e.art)) || e.bereich === 'Objekte' || e.wohnungK || (e.art === 'Kontoauszug' && !/klarna|paypal/i.test(e.absender || ''))) return null; const kopf = String(text || '').split('\f')[0].slice(0, 1500), ab = String(e.absender || ''), offen = !ab || /^(unbekannt|eigenes)/i.test(ab), k = klein(kopf), alles = klein(String(text || '').slice(0, 9000));
  for (const a of L) {
    const da = (a.von && (a.von.test(ab) || (offen && a.von.test(kopf)))) || steht(klein(ab), a.name) || (a.woran || []).some(w => steht(klein(ab), w) || steht(/\d{4}/.test(w) ? alles : k, w)); if (!da) continue;
    if ((a.nur || []).length && !a.nur.some(w => steht(alles, w))) continue; return a;
  }
  return null;
}
/* Steht mein Name oben, ist es trotzdem nicht meine Rechnung, wenn darin meine Kundennummer beim Anbieter steht */
const anMich = (text, art, eigene) => !['Kündigung', 'Vertrag', 'Vollmacht', 'Angebot'].includes(art) && /kunden-?\s?(nr|nummer)|ihr konto bei uns|vertragskonto/i.test(String(text || '').slice(0, 1800)) && !!anbieterVon({ art, absender: null }, text, eigene);
/* Nummern entscheiden, ob ein Vertrag privat oder geschäftlich ist, etwa zwei Handyverträge beim selben Anbieter */
const weltVon = (a, text) => { const t = klein(String(text || '').slice(0, 9000)).replace(/ /g, ''), hat = (L) => (L || []).some(n => t.includes(klein(n).replace(/ /g, ''))); return hat(a.firmaNr) ? 'Geschäftlich' : hat(a.privatNr) ? 'Privat' : a.welt === 'Firma' ? 'Geschäftlich' : a.welt === 'Privat' ? 'Privat' : null; };
const bildVon = (ordner) => { const n = String(ordner || ''); if (/^LWB|Mietwohnung$/.test(n)) return 'Wohnen'; if (/^(Knappschaft|Deutsche Rentenversicherung)/.test(n)) return null; const a = LISTE.find(x => (x.ordner || x.name) === n); return a ? a.bild : null; };
module.exports = { LISTE, zusammen, anMich, postVon, anbieterVon, weltVon, bildVon };
