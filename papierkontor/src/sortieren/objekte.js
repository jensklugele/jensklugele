'use strict';
/* Papierkontor – um welches Haus geht es, und welches Papier stammt von mir selbst?
   Wer für Häuser arbeitet, sucht seine Verträge, Leistungsverzeichnisse und Angebote nach dem Haus und nicht nach dem Absender. */
const norm = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/ß/g, 'ss');
const STR = '(?:stra(?:ß|ss)e|str\\.?|allee|platz|weg|gasse|ring|ufer|damm|markt|chaussee|steig|hof)';
const ADRESSE = new RegExp(`(?<![\\p{L}\\d])((?:(?:Am|An der|Alte[r]?|Große[r]?|Kleine[r]?|Neue[r]?|Zum|Zur)\\s)?[A-ZÄÖÜ][\\p{L}]+(?:[- ][A-ZÄÖÜ][\\p{L}]+){0,2}?(?:[- ](?:Straße|Strasse|Str\\.?|Allee|Platz|Weg|Ring)|${STR}))\\s*(\\d{1,3})\\s?([a-zA-Z](?![\\p{L}]))?(?:\\s?(?:[-–+/]|u\\.|und)\\s?(\\d{1,3}\\s?[a-z]?)(?![\\p{L}\\d.]))?`, 'gu');
const schoen = (s) => s.replace(/\s+/g, ' ').replace(/([- ])Str(?:\.|asse)?$/i, '$1Straße').replace(/str(?:\.|asse)?$/, 'straße').trim();
const kern = (s) => norm(s).replace(/[-\s.]/g, '').replace(/str(asse)?$/, 'str');
/* „Musterdorfer Str. 6“, „Musterdorferstraße 6“ und „Musterdorfer-Straße 06“ sind dasselbe Haus */
const schluessel = (name, nr) => kern(name) + '#' + String(nr || '').toLowerCase().replace(/^0+/, '').replace(/\s/g, '');
const VORNE = /^(?:(?:objekt|liegenschaft|vertrag|angebot|adresse|weg|leistungsverzeichnis|hausmeistervertrag|leipzig|kunde|haus|jahresrechnung|vertragsangebot|leistungskatalog|hausbetreuung|scan|firma|herrn?|frau)[\s-]+)+/i;
function adressen(text, namen = []) {
  const r = []; for (const m of String(text || '').replace(/_/g, ' ').matchAll(ADRESSE)) { let roh = m[1].replace(VORNE, ''); for (let i = 0; i < 2; i++) for (const n of namen) if (roh.toLowerCase().startsWith(n.toLowerCase() + ' ')) roh = roh.slice(n.length + 1); if (roh.length < 6 || kern(roh).length < 6 || /^(str|straße)/i.test(roh)) continue; const nr = m[2].replace(/^0+/, '') + (m[3] || ''), bis = m[4] && parseInt(m[4], 10) > Number(m[2]) ? '-' + m[4].replace(/\s/g, '') : ''; r.push({ name: schoen(roh), nr: nr + bis, k: schluessel(roh, nr), i: m.index }); } return r;
}
const ZEIGER = /(adresse der (?:wohnung|mietsache|immobilie)|mietobjekt|objekt(?:es?)?|liegenschaft|im objekt|zum objekt|wohnanlage|weg|eigentümergemeinschaft|haus(?:dienstleistung|betreuung|meister\p{L}*)\p{L}*|leistungsort|einsatzort|anwesen|mfh)\s*(?:in|der|nr\.?)?\s*[:–-]?\s*$/iu;
/* → { name: 'Lindenstraße 5', k } oder null. eigene: Anschriften, die mir gehören und deshalb nicht das Objekt sind */
const KEINHAUS = /^(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|jan|feb|okt|nov|dez|variante|angebot|anlage|seite|teil|version|jahre?|steuer|jahresabschluss|vertrag|scan|kopie|nummer|leipzig|rechnung|quartal|kw)$/i;
/* „Schilling 12“ oder „Riedel 10“: So heißen Ordner im Alltag */
const kurz = (o) => [...String(o || '').replace(/_/g, ' ').matchAll(/(?<![\p{L}\d])([A-ZÄÖÜ]\p{L}{2,})\s(\d{1,3})([a-zA-Z])?(?![\d.\p{L}])/gu)].filter(m => !KEINHAUS.test(m[1]) && !/(stra(ß|ss)e|str|allee|weg|platz|ring)$/i.test(m[1])).map(m => ({ name: m[1], nr: m[2] + (m[3] || '') }));
const fast = (a, b) => { if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 8) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return Math.max(a.length, b.length) - i - j <= 1; };
function objektVon(text, { altname = '', vonOrdner = '', eigene = [], bekannt = {}, namen = [], kurznamen = false } = {}) {
  const P = new Map(), zu = (a, p) => { if (istEigen(a.k, eigene) || verlesen(a.k, eigene)) return; { const [s0, n0] = a.k.split('#'), q = [...P.keys(), ...Object.keys(bekannt)].find(k => k !== a.k && k.split('#')[1] === n0 && fast(k.split('#')[0], s0)); if (q) a = { ...a, k: q }; } const x = P.get(a.k) || { ...a, p: 0 }; x.p += p; if (/ /.test(a.name) && !/ /.test(x.name)) x.name = a.name; if (a.nr.length > x.nr.length) x.nr = a.nr; P.set(a.k, x); };
  const s = String(text || '').split('\f').slice(0, 2).join('\n').slice(0, 9000); for (const a of adressen(s)) { const vor = s.slice(Math.max(0, a.i - 60), a.i).replace(/\s+/g, ' '); zu(a, ZEIGER.test(vor) ? 10 : /\b(objekt|liegenschaft|dienstleistung)/i.test(vor) ? 6 : 1); }
  const viele = P.size > 3 && ![...P.values()].some(x => x.p >= 6);
  for (const a of adressen(altname, namen)) zu(a, 7); const O = String(vonOrdner || '').split('/').reverse(); O.forEach((o, i) => { for (const a of adressen(o, namen)) zu(a, i ? 3 : 5); }); if (viele && ![...P.values()].some(x => x.p >= 7)) return null;
  const K = [...kurz(altname).map(x => [x, 5]), ...O.flatMap(o => kurz(o).map(x => [x, 4]))]; for (const [x, p] of K) { const s0 = kern(x.name), t = [...P.entries()].map(([k, v]) => [k, v.name]).concat(Object.entries(bekannt).map(([k, v]) => [k, v.replace(/ \d.*$/, '')])).find(([k]) => k.split('#')[1] === x.nr.toLowerCase() && k.startsWith(s0)); if (t) zu({ name: t[1], nr: x.nr, k: t[0], i: 0 }, p + (bekannt[t[0]] ? 2 : 0)); }
  const b = [...P.values()].sort((x, y) => y.p - x.p || x.i - y.i)[0]; if (b && b.p >= (kurznamen ? 3 : 5)) { const alt = adressen(altname, namen).filter(a => !eigene.includes(a.k)); return { name: bekannt[b.k] && bekannt[b.k].length >= (b.name + ' ' + b.nr).length ? bekannt[b.k] : `${b.name} ${b.nr}`, k: b.k, p: b.p, fremderName: alt.length > 0 && !alt.some(a => a.k === b.k || (a.k.split('#')[1] === b.k.split('#')[1] && fast(a.k.split('#')[0], b.k.split('#')[0]))) }; }
  if (kurznamen && K.length) { const x = K.find(k => k[1] === 4) || K[0]; return { name: x[0].name + ' ' + x[0].nr, k: kern(x[0].name) + '#' + x[0].nr.toLowerCase(), p: 5, fremderName: false }; } return null;
}
const DIENST = /(?<!\p{L})(hausdienstleistung\p{L}*|hausmeister(vertrag|dienst|leistung|tätigkeit)\p{L}*|dienstleistungsvertrag|gebäudeservice|leistungsverzeichnis\p{L}*|leistungskatalog|werkvertrag|wartungsvertrag|hausbetreuung|haushinweis|winterdienst\p{L}*|treppenhausreinigung|vertragsangebot)/iu;
/* Mein eigenes Papier? Meine Firma steht vorn, und es geht um meine Leistung. */
function eigenes(text, { firma = [], altname = '' } = {}) {
  const s = String(text || '').split('\f').slice(0, 2).join('\n').slice(0, 6000), n = ' ' + norm(s).replace(/[^\p{L}\d]+/gu, ' ') + ' ', namen = firma.filter(x => !/\d/.test(x) && !x.includes('.')), ist = namen.some(f => { const W = norm(f).replace(/[^\p{L}\d]+/gu, ' ').trim().split(' ').filter(w => w.length > 2); return W.length > 1 && (n.includes(' ' + W.join(' ') + ' ') || (W.every(w => n.includes(w)) && /auftragnehmer|hausmeister|service/i.test(s))); });
  const Z = s.split('\n').filter(z => z.trim()), oben = Z.slice(0, 10).join(' '), fremd = /\b(GmbH|AG|KG|UG|mbH|e\.\s?V\.|S\.L\.)(?!\p{L})/u.test(Z[0] || '') && !namen.some(f => norm(Z[0]).includes(norm(f))), kopf = ist && !fremd && namen.some(f => norm(oben).replace(/[^\p{L}\d]+/gu, ' ').includes(norm(f).replace(/[^\p{L}\d]+/gu, ' ').trim())); const dienst = DIENST.test(s.slice(0, 2500)) || DIENST.test(altname.replace(/_/g, ' ')); return { ist, dienst, kopf };
}
/* Wer steht auf der anderen Seite des Vertrags? */
function gegenueber(text, { firma = [], ich = [] } = {}) {
  const s = String(text || '').split('\f')[0], m = /(?:^|\n)\s*(?:z\s?w\s?i\s?s\s?c\s?h\s?e\s?n)\b[\s:]*/i.exec(s); if (!m) return null; const mein = [...firma, ...ich].map(norm).filter(x => x.length > 4);
  for (const z of s.slice(m.index + m[0].length).split('\n').map(z => z.replace(/^\s*(c\s?\.?\s?\/\s?\.?\s?o\.?|der|dem|die|firma)\s*/i, '').trim()).filter(Boolean).slice(0, 6)) { if (/^(und|vertreten|nachfolgend|auftrag(geber|nehmer))\b/i.test(z)) continue; if (z.length < 4 || z.length > 70 || /\d{5}/.test(z) || mein.some(x => norm(z).includes(x))) continue; return z.replace(/\s+(?:tel\.?|telefon|fax)\b.*$/i, '').replace(/\s*[–(,].*$/, '').trim().slice(0, 50) || null; } return null;
}
/* Vertragsbeginn, auch wenn er noch in der Zukunft liegt */
const beginn = (t, daten) => { const s = String(t).split('\f').slice(0, 2).join('\n'); for (const x of daten(s)) if (/(\bab(?: dem)?|beginn\w*|beginnt am|wirkung (?:vom|zum))\s*:?\s*$/i.test(s.slice(Math.max(0, x.i - 30), x.i))) return x.d; return null; };
/* Niemand muss seine Firma eintragen, wenn sie auf den eigenen Papieren steht: „Hausmeisterservice Max Muster“ */
function firmaFinden(texte, nachnamen) {
  const n = new Map(); for (const t of texte) { const da = new Set(); for (const nn of nachnamen) for (const m of String(t || '').slice(0, 4000).matchAll(new RegExp(`(?<![\\p{L}])((?:[A-ZÄÖÜ][\\p{L}-]*)?(?:[Ss]ervice|[Bb]etrieb|[Mm]eisterei|[Tt]echnik|[Ii]nstallation|[Rr]einigung|[Hh]andwerk|[Bb]au)\\s+(?:[A-ZÄÖÜ][\\p{L}-]+\\s+)?${nn})(?![\\p{L}])`, 'gu'))) da.add(m[1].replace(/\s+/g, ' ')); for (const x of da) n.set(x, (n.get(x) || 0) + 1); }
  return [...n].filter(x => x[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
}
/* „Hausmeisterservice Max Muster“ → „Hausmeisterservice“: so heißt der Ordner für die eigene Arbeit */
const betriebsname = (firma = [], namen = []) => { const f = firma.find(x => !/\d/.test(x) && !x.includes('.')); if (!f) return 'Aufträge'; const w = f.split(/\s+/).filter(x => !namen.some(n => norm(n) === norm(x))).join(' ').trim(); return w.length > 3 ? w : f; };
/* Was für ein Papier aus der eigenen Arbeit? Es zählt die Überschrift oder der Dateiname, nicht ein Wort mitten im Vertrag. */
function dienstart(text, altname = '') {
  const alt = altname.replace(/_/g, ' '), kopf = String(text || '').split('\f')[0].split('\n').filter(z => z.trim()).slice(0, 14).filter(z => z.trim().length < 90).join('\n') + '\n' + alt;
  if (/schlüssel\s?-?(übergabe|protokoll|quittung|liste|empfang|ausgabe|rückgabe)/i.test(kopf)) return 'Schlüsselprotokolle'; if (/(wohnungs?|zimmer|objekt)\s?-?(übergabe|abnahme|rückgabe)|übergabe-?\s?protokoll|abnahme-?\s?protokoll/i.test(kopf)) return 'Wohnungsübergaben';
  if (/winterdienst/i.test(alt) || /^(?!\s*(§|\d))[^\n]{0,30}winterdienst(vertrag|vereinbarung|angebot)?[^\n]{0,25}$/im.test(kopf)) return 'Winterdienst'; return null;
}
/* Verlesener eigener Briefkopf: „Naußiggr-Straße 1“ ist immer noch die eigene Anschrift */
const abstand = (a, b) => { let v = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); v = n; } return v[b.length]; };
const verlesen = (k, L) => L.some(e => { const [s, n] = k.split('#'), [t, m] = e.split('#'); if (n.replace(/[a-z]$/, '') !== m.replace(/[a-z]$/, '') || t.length < 9) return false; for (let i = 0; i <= Math.min(8, s.length - 6); i++) if (abstand(s.slice(i), t) <= Math.floor(t.length / 3)) return true; return false; });
const istEigen = (k, L) => L.some(e => e === k || (e.split('#')[1] === k.split('#')[1] && fast(e.split('#')[0], k.split('#')[0])));
/* „leipzigplaussigerstr#1“ endet auf „plaussigerstr#1“ */
const kernEnde = (k, w) => { const [a, n] = k.split('#'), [b, m] = w.split('#'); return n === m && b.length >= 7 && a.endsWith(b); };
module.exports = { kernEnde, verlesen, abstand, betriebsname, dienstart, istEigen, objektVon, eigenes, gegenueber, beginn, firmaFinden, adressen, schluessel };
