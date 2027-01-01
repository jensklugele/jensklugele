'use strict';
/* Der Ordnerplan, wie ihn der Mensch sieht. Innen rechnet Papierkontor mit festen Bereichen („5 Privat/Max Muster/Bank“), auf der Platte und in der
   Anzeige steht es so, wie man es ohne Erklärung findet („3 Privat/Bank und Kredite/Max Muster“). Hin und zurück geht es ohne Verlust.

   1 Firma             der Betrieb (Gewerbe, Verträge, Mitarbeiter, Büro, Objekte je Haus), Rechnungen (Ausgang, Eingang, je Jahr und Monat),
                       Bank, Fahrzeuge, Versicherungen, Steuerberater und Finanzamt
   2 Jahresabschluss   je Jahr
   3 Privat            Familie (je Mensch), Immobilien, Bank und Kredite, Versicherungen, Rente, Ämter und Steuern, Fahrzeuge
   4 Bilder            Privat, Hausmeister, Noch offen
   5 Zu klären */
const BILD_PRIVAT = /^(Urlaub|Landschaft|Familie|Tiere|Essen|Feiern|Menschen|Garten und Blumen|Reisen|Freizeit|Kinder|Hochzeit|Angeln)/i, BILD_OFFEN = /^(Verschiedenes|Autos|Papiere)/i;
const gruppe = (n) => (BILD_PRIVAT.test(n) ? 'Privat' : BILD_OFFEN.test(n) ? 'Noch offen' : 'Hausmeister');
/* Firma: name auf der Platte, eigen = so heißt es innen, auch = was noch hineingehört, haus = liegt beim Betrieb */
const FIRMA = [
  { name: 'Gewerbe', haus: true, eigen: 'Ämter und Kammern', auch: /^(Ordnungsamt|Gewerbeamt|Handwerkskammer|IHK|Berufsgenossenschaft)/ },
  { name: 'Mitarbeiter', haus: true, eigen: 'Personal', auch: /^(Deutsche Rentenversicherung|Rentenversicherung|Knappschaft|Krankenkasse|Minijob|Agentur für Arbeit)/ },
  { name: 'Verträge', haus: true, eigen: 'Andere Verträge', auch: /^(Kündigungen|Angebote von Firmen|Entwürfe|O2|Telekom|Vodafone|Vattenfall)/ },
  { name: 'Büro', haus: true, auch: /^(Schreiben|Vorlagen und Muster|Merkblätter|Notizen|Eigene Programme|Geräte und Werkstatt|Vorgänge)/ },
  { name: 'Bank', eigen: 'Bank und Kredite' }, { name: 'Fahrzeuge', eigen: 'Fahrzeuge', auch: /^(DKV|Garagen)/ }, { name: 'Versicherungen', eigen: 'Versicherungen' },
  { name: 'Steuerberater und Finanzamt', auch: /^(Steuerberater|Finanzamt|Gewerbesteuer|Stadt .*Gewerbesteuer)/ }
];
const BELEG = { Einnahmen: 'Ausgang', Ausgaben: 'Eingang' }, BELEG0 = { Ausgang: 'Einnahmen', Eingang: 'Ausgaben' };
/* Privat: diese Themen stehen für alle zusammen und darunter je Mensch. Alles andere liegt beim Menschen in „Familie“. */
const LEBEN = { Bank: 'Bank und Kredite', Versicherungen: 'Versicherungen', Rente: 'Rente', Auto: 'Fahrzeuge' }, LEBEN0 = Object.fromEntries(Object.entries(LEBEN).map(([a, b]) => [b, a])), AEMTER = 'Ämter und Steuern';
const BEIM = { 'Schule und Arbeit': 'Zeugnisse und Arbeit', Schreiben: 'Schriftverkehr' }, BEIM0 = Object.fromEntries(Object.entries(BEIM).map(([a, b]) => [b, a]));
const WOHN = { Schreiben: 'Schriftverkehr', 'Kauf und Grundbuch': 'Kauf, Grundbuch, Teilungserklärung' }, WOHN0 = Object.fromEntries(Object.entries(WOHN).map(([a, b]) => [b, a]));
const mensch = (p) => (p === 'Familie' ? 'Gemeinsam' : p), mensch0 = (p) => (p === 'Gemeinsam' ? 'Familie' : p), jahr = (x) => /^\d{4}$/.test(x || '');

/* T sind nur Ordner, ohne Dateinamen. B: wie der eigene Betrieb heißt */
function aussen(T, B = null) {
  const [h = '', ...r] = T, n = r[0] || '';
  if (/^1 (?!Firma$)/.test(h)) { const b = h.slice(2); return r.length < 2 ? ['1 Firma', b, ...r] : ['1 Firma', b, 'Objekte', r[1], r[0], ...r.slice(2)]; }
  if (h === '2 Firma') {
    const m = /^Buchhaltung (\d{4})$/.exec(n); if (m) { const [mo, art, ...x] = r.slice(1); return !mo ? ['1 Firma', 'Rechnungen', m[1]] : !art ? ['1 Firma', 'Rechnungen', m[1], mo] : art === 'Kontoauszüge' ? ['1 Firma', 'Bank', 'Kontoauszüge', m[1], mo, ...x] : ['1 Firma', 'Rechnungen', BELEG[art] || art, m[1], mo, ...x]; }
    const g = FIRMA.find(x => x.eigen === n) || FIRMA.find(x => x.auch && x.auch.test(n)); return !g ? ['1 Firma', ...r] : ['1 Firma', ...(g.haus && B ? [B] : []), g.name, ...(g.eigen === n ? r.slice(1) : r)];
  }
  if (h === '3 Jahresabschluss') return ['2 Jahresabschluss', ...r];
  if (h === '4 Eigene Wohnungen') { const m = /^([^,]+), (Haus und Gemeinschaft|Wohnung .+)$/.exec(n); return ['3 Privat', 'Immobilien', ...(m ? [m[1], m[2]] : n ? [n] : []), ...(r[1] ? [WOHN[r[1]] || r[1]] : []), ...r.slice(2)]; }
  if (h === '5 Privat') {
    if (!r.length) return ['3 Privat']; const p = mensch(n), th = r[1], x = r.slice(2); if (!th) return ['3 Privat', 'Familie', p];
    if (th === 'Garagen' && x[0]) { const m = /^(.+ \d+\s?[a-z]?), (Garage.*|Stellplatz.*)$/i.exec(x[0]); return ['3 Privat', 'Immobilien', m ? 'Garagen ' + m[1] : 'Garagen', `${m ? m[2] : x[0]} (${p})`, ...x.slice(1)]; }
    if (LEBEN[th]) return ['3 Privat', LEBEN[th], p, ...x]; if (th === 'Ämter' || th === 'Steuern') return ['3 Privat', AEMTER, p, th, ...x]; return ['3 Privat', 'Familie', p, BEIM[th] || th, ...x];
  }
  if (h === '6 Zu klären') return ['5 Zu klären', ...r]; if (h === '7 Bilder') return r.length ? ['4 Bilder', gruppe(n), ...r] : ['4 Bilder']; return T;
}
function zurueck(T) {
  const [h = '', a, b, ...x] = T; if (h === '2 Jahresabschluss') return ['3 Jahresabschluss', ...T.slice(1)]; if (h === '5 Zu klären') return ['6 Zu klären', ...T.slice(1)]; if (h === '4 Bilder') return ['7 Bilder', ...T.slice(2)];
  if (h === '1 Firma') {
    if (!a) return ['2 Firma']; if (a === 'Rechnungen') return jahr(b) ? ['2 Firma', 'Buchhaltung ' + b, ...x] : jahr(x[0]) ? ['2 Firma', 'Buchhaltung ' + x[0], x[1], BELEG0[b] || b, ...x.slice(2)] : T; if (a === 'Bank' && b === 'Kontoauszüge' && jahr(x[0]) && x[1]) return ['2 Firma', 'Buchhaltung ' + x[0], x[1], b, ...x.slice(2)];
    const in_ = (g, R) => (R[0] && g.auch && g.auch.test(R[0]) ? ['2 Firma', ...R] : g.eigen ? ['2 Firma', g.eigen, ...R] : null), g = FIRMA.find(y => y.name === a); if (g) return in_(g, T.slice(2)) || T; if (!b) return ['2 Firma', a];
    if (b === 'Objekte') return x.length >= 2 ? ['1 ' + a, x[1], x[0], ...x.slice(2)] : T; const k = FIRMA.find(y => y.haus && y.name === b); return (k && in_(k, x)) || (k ? T : ['2 Firma', ...T.slice(1)]);
  }
  if (h === '3 Privat') {
    if (!a) return ['5 Privat']; if (a === 'Familie') return b ? ['5 Privat', mensch0(b), ...(x[0] ? [BEIM0[x[0]] || x[0]] : []), ...x.slice(1)] : T; if (LEBEN0[a]) return b ? ['5 Privat', mensch0(b), LEBEN0[a], ...x] : T; if (a === AEMTER) return x[0] ? ['5 Privat', mensch0(b), ...x] : T;
    if (a === 'Immobilien') { if (!b) return ['4 Eigene Wohnungen']; if (/^Garagen( |$)/.test(b)) { const m = /^(.+) \(([^()]+)\)$/.exec(x[0] || ''); return m ? ['5 Privat', mensch0(m[2]), 'Garagen', (b === 'Garagen' ? '' : b.slice(8) + ', ') + m[1], ...x.slice(1)] : T; } const teil = /^(Haus und Gemeinschaft|Wohnung .+)$/.test(x[0] || '') && !b.includes(','), y = teil ? x.slice(1) : x; return ['4 Eigene Wohnungen', teil ? `${b}, ${x[0]}` : b, ...(y[0] ? [WOHN0[y[0]] || y[0]] : []), ...y.slice(1)]; }
  }
  return T;
}
/* Selbst angelegte Ordner bleiben, wie sie sind: Nur was auf demselben Weg wieder herauskommt, wird übersetzt. */
const innen = (T) => { const e = zurueck(T), b = T[0] === '1 Firma' && T[2] && !FIRMA.some(g => g.name === T[1]) && T[1] !== 'Rechnungen' ? T[1] : null; return aussen(e, b).join('/') === T.join('/') ? e : T; };
const mitDatei = (f) => (p, B) => { const T = String(p || '').split('/'), n = T.pop(); return [...f(T, B), n].join('/'); };
/* Für das Bild am Ordner: auch die Ebenen, die es innen nicht gibt, bekommen ein passendes */
function art(T) {
  const [h, a, b, c] = T, e = innen(T); if (h === '1 Firma') { const g = (n) => ({ Gewerbe: 'Ämter und Kammern', Büro: 'Schreiben', Verträge: 'Andere Verträge', 'Steuerberater und Finanzamt': 'Finanzamt', Rechnungen: 'Buchhaltung' })[n]; if (T.length === 2 && g(a)) return ['2 Firma', g(a)]; if (T.length === 3 && g(b) && a !== 'Rechnungen') return ['2 Firma', g(b)]; if (a === 'Rechnungen' && T.length === 3) return ['2 Firma', 'x', BELEG0[b] || b]; if (a === 'Rechnungen') return ['2 Firma', ...T.slice(3)]; if (b === 'Objekte') return T.length <= 4 ? ['1 ' + a, 'Verträge', c || 'Objekte'] : T.length === 5 ? ['1 ' + a, T[4]] : e; }
  if (h === '3 Privat') { if (T.length === 2) return a === 'Familie' ? ['5 Privat', a] : a === 'Immobilien' ? ['4 Eigene Wohnungen'] : ['5 Privat', 'x', a === AEMTER ? 'Ämter' : LEBEN0[a] || a]; if (T.length === 3 && a !== 'Immobilien') return ['5 Privat', mensch0(b)]; if (/^Garagen/.test(b || '') && T.length <= 4) return ['5 Privat', 'x', 'Garagen']; if (a === 'Immobilien' && T.length === 3) return ['4 Eigene Wohnungen', b]; }
  if (h === '4 Bilder' && T.length === 2) return [{ Privat: '5 Privat', Hausmeister: '1 Hausmeisterservice' }[a] || '6 Zu klären']; return e;
}
module.exports = { aussen, innen, art, aussenPfad: mitDatei(aussen), innenPfad: mitDatei(innen), gruppe, fuer: (b) => ({ aussen: (T) => aussen(T, b()), aussenPfad: (p) => mitDatei(aussen)(p, b()), innen, innenPfad: mitDatei(innen), art }) };
