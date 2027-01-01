'use strict';
/* Papierkontor – das Puzzle. Was gehört zusammen? Drei Sorten Teile:
   Nummern (Rechnung, Vertrag, Schaden, Aktenzeichen, Kunde), der Briefkopf (Internetadresse, Telefon, Bankverbindung, Registernummer) und das Datum.
   Eine Nummer, die auf sehr vielen Blättern oder bei vielen Absendern steht, ist die eigene und sagt nichts. */
const DATUM = /(?<!\d)\d{1,2}\s?[./-]\s?\d{1,2}\s?[./-]\s?(?:19|20)?\d\d(?!\d)|(?<!\d)(?:19|20)\d\d-\d\d-\d\d(?!\d)/g, BETRAG = /(?<!\d)\d{1,3}(?:[. ]\d{3})*,\d\d(?!\d)/g;
const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,4})?\b/g, TEL = /(?:tel(?:efon)?|fon|fax|telefax|mobil|hotline|service|durchwahl|tlf|tfno)[.:\s/-]{0,6}((?:\+|00|\(?0)[\d\s()/.-]{6,20}\d)/gi, REG = /\b(HR[AB])\s?-?\s?(?:Nr\.?\s?)?(\d{2,6})\b/gi, UST = /\b(DE ?\d{3} ?\d{3} ?\d{3})\b/g, DOM = /(?:www\.|@|https?:\/\/)([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})/gi;
const FREI = /^(gmail|googlemail|gmx|web|t-online|outlook|hotmail|yahoo|icloud|freenet|posteo|mailbox)\./;
const NAME = '(rechnungs?|re|beleg|vertrags?|versicherungs(?:schein)?|police|schaden(?:s|fall)?|vorgangs?|akten|geschäfts|buchungs|auftrags?|angebots?|kunden|mandats?|mitglieds?|debitoren|objekt|kassen|steuer|zähler|bescheid|bestell|ticket|fall|urkunden(?:rollen)?|darlehens|konto|referenz|expediente|contrato|factura|póliza|cliente|siniestro)';
const BENANNT = new RegExp('(?<!\\p{L})' + NAME + '[\\s-]{0,2}(?:nummer|nr|zeichen|kennzeichen|n[úu]m(?:ero)?|n[º°])?\\.?\\s{0,3}[:#]?\\s{0,4}([A-Z]{0,4}[\\s./-]?\\d[A-Z0-9]*(?:[./ -][A-Z0-9]*\\d[A-Z0-9]*){0,5})', 'giu');
const blank = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+(?=\d{6})/, '');
/* Kundennummern und Steuernummern begleiten jemanden über Jahre. Sie zeigen den Absender, aber keine einzelne Sache. */
const DAUER = /^(kunden|cliente|debitoren|mandat|mitglied|steuer|konto|objekt|kassen|zähler)/i;
function teile(text) {
  let t = String(text || '').slice(0, 12000).normalize('NFC'); const kopf = new Set(), N = new Map(); const nimm = (re, k, w = m => m[0]) => { t = t.replace(re, (...m) => { const x = blank(w(m)); if (x.length > 4) kopf.add(k + x); return ' '; }); };
  for (const m of t.matchAll(DOM)) { const d = m[1].toLowerCase().replace(/^www\./, ''); if (!FREI.test(d)) kopf.add('w:' + d); }
  nimm(IBAN, 'i:'); nimm(UST, 'u:'); nimm(REG, 'r:', m => m[1] + m[2]); nimm(TEL, 't:', m => m[1].replace(/^\+49|^0049/, '0').replace(/\(0\)/, ''));
  t = t.replace(DATUM, ' ').replace(BETRAG, ' ');
  for (const m of t.matchAll(BENANNT)) { const n = blank(m[2].split(/\n|\s{2,}/)[0]); if (n.replace(/\D/g, '').length >= 5 && n.length <= 24 && !/^(19|20)\d\d$/.test(n)) N.set(n, DAUER.test(m[1]) ? 'dauer' : 'sache'); }
  /* Lange Nummern ohne Beschriftung zählen auch, etwa im Fuß von Folgeseiten */
  for (const m of t.matchAll(/(?<![\w.,/-])\d{8,16}(?![\w,])/g)) { const n = blank(m[0]); if (!N.has(n)) N.set(n, 'offen'); }
  return { nummern: N, kopf };
}
const tage = (a, b) => (a && b ? Math.abs(Date.parse(a) - Date.parse(b)) / 864e5 : null);
/* akten: [{ id, text, absender, datum, zweifel, … }] */
function puzzle() {
  let T = new Map(), wo = new Map(), kopf = new Map(), stand = -1; const HEU = new WeakMap();
  const von = (a) => { let h = HEU.get(a); if (!h || h.l !== (a.text || '').length) HEU.set(a, h = { l: (a.text || '').length, t: teile(a.text) }); return h.t; };
  const klar = (a) => a.absender && a.absender !== 'Unbekannt' && !a.vonMir && !(a.zweifel || []).some(z => /Absender/.test(z)) && !(a.quellen && ['ki', 'kopf'].includes(a.quellen.absender)), glatt = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\d]/gu, '').slice(0, 12);
  function bauen(akten, zahl = akten.length) {
    if (stand >= 0 && Math.abs(zahl - stand) < 10) return; stand = zahl; T = new Map(); wo = new Map(); const K = new Map();
    for (const a of akten) { const t = von(a); T.set(a.id, a); for (const n of t.nummern.keys()) { if (!wo.has(n)) wo.set(n, []); wo.get(n).push(a); } if (klar(a)) for (const k of t.kopf) { const z = K.get(k) || new Map(), g = glatt(a.absender), x = z.get(g) || { n: 0, name: a.absender }; x.n++; z.set(g, x); K.set(k, z); } }
    /* Ein Merkmal im Briefkopf gehört zu einem Absender, wenn fast nur er es trägt */
    kopf = new Map(); for (const [k, z] of K) { const S = [...z.values()].sort((a, b) => b.n - a.n), n = S.reduce((s, x) => s + x.n, 0); if (S[0].n >= 2 && S[0].n / n >= .85) kopf.set(k, { name: S[0].name, n: S[0].n }); }
  }
  const selten = (n) => { const L = wo.get(n) || []; if (L.length < 2) return L.length === 1; if (L.length > 60) return false; return new Set(L.filter(klar).map(a => glatt(a.absender))).size <= Math.max(3, L.length * .25); };
  /* Blätter, die zur selben Sache gehören. Jede Verbindung nennt ihren Grund. */
  function passt(text, { id = null, datum = null } = {}) {
    const t = teile(text), P = new Map(); for (const [n, art] of t.nummern) { if (!selten(n)) continue; for (const a of wo.get(n) || []) { if (a.id === id) continue; const b = von(a).nummern.get(n), art2 = art === 'dauer' || b === 'dauer' ? 'dauer' : art === 'sache' || b === 'sache' ? 'sache' : 'offen', x = P.get(a) || { a, gruende: [], wert: 0 }; x.gruende.push(n); x.wert += art2 === 'sache' ? 3 : art2 === 'offen' ? 2 : 1; P.set(a, x); } }
    for (const x of P.values()) { const d = tage(datum, x.a.datum); if (d !== null) x.wert += d < 45 ? 1 : d > 1100 ? -1 : 0; } return [...P.values()].sort((x, y) => y.wert - x.wert);
  }
  /* Von wem ist das? Der Briefkopf sagt es auch ohne Namen: Telefon, Internetadresse, Bank, Register */
  function absender(text) { const Z = new Map(); for (const k of teile(text).kopf) { const x = kopf.get(k); if (!x) continue; const z = Z.get(glatt(x.name)) || { name: x.name, n: 0, woran: [] }; z.n += k[0] === 'w' || k[0] === 'r' || k[0] === 'u' ? 2 : 1.5; z.woran.push(k); Z.set(glatt(x.name), z); } const S = [...Z.values()].sort((a, b) => b.n - a.n); return S.length && (S.length === 1 || S[0].n > S[1].n * 1.6) ? S[0] : null; }
  /* Ganze Bilder: alles, was über Nummern einer Sache verbunden ist */
  function bilder(min = 3) {
    const U = new Map(), wurzel = (x) => { while (U.get(x) !== x) { U.set(x, U.get(U.get(x))); x = U.get(x); } return x; }; for (const id of T.keys()) U.set(id, id); const nr = new Map();
    for (const [n, L] of wo) { if (L.length < 2 || L.length > 40 || !selten(n)) continue; if (!L.some(a => von(a).nummern.get(n) === 'sache')) continue; if (L.some(a => von(a).nummern.get(n) === 'dauer')) continue; for (const a of L.slice(1)) U.set(wurzel(a.id), wurzel(L[0].id)); nr.set(n, L[0].id); }
    const G = new Map(); for (const [id, a] of T) { const w = wurzel(id); if (!G.has(w)) G.set(w, { nummern: [], akten: [] }); G.get(w).akten.push(a); } for (const [n, id] of nr) G.get(wurzel(id)).nummern.push(n); return [...G.values()].filter(g => g.akten.length >= min).sort((a, b) => b.akten.length - a.akten.length);
  }
  return { bauen, passt, absender, bilder, vergessen: () => { stand = -1; } };
}
module.exports = { puzzle, teile };
