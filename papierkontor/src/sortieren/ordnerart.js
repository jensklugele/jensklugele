'use strict';
const { bildVon } = require('./anbieter');
/* Welches Bild gehört zu welchem Ordner? Einmal festgelegt, gilt im Programm und im Windows-Explorer. */
const HAUPT = { 1: ['Hausmeisterservice', '#c07a3e'], 2: ['Firma', '#4478b8'], 3: ['Jahresabschluss', '#b8923a'], 4: ['Eigene Wohnungen', '#3f9670'], 5: ['Privat', '#8a4fd0'], 6: ['Zu klären', '#b0505c'], 7: ['Fotos', '#3a9aa8'] };
const VORN = [[/^Hausverwaltung/, 'Hausverwaltung'], [/^Buchhaltung/, 'Buchhaltung'], [/^Lohn \d/, 'Lohn'], [/^Kontoauszüge/, 'Kontoauszüge'], [/^Strom, Wasser|^(Strom|Wasser)(\s|$)/, 'Strom und Wasser'], [/^Rathaus/, 'Ämter und Abgaben'], [/^Steuerberater/, 'Abschluss'], [/^Reisen$/, 'Einkauf und Reisen'], [/^Knappschaft/, 'Rente'], [/^(Kündigungen|Kaufverträge und Garantien|Vorlagen und Muster|Entwürfe|Notizen und Auswertungen|Protokolle)$/, 'Verträge'], [/^(Finanzamt|Stadt \S+ Gewerbesteuer|Gewerbesteuer|Gewerbeamt|Zoll|Ordnungsamt)/, 'Finanzamt'], [/^(Deutsche Rentenversicherung|Berufsgenossenschaft|Handwerkskammer|IHK|Agentur für Arbeit|Minijob)/, 'Ämter und Kammern'], [/^Bescheide$/, 'Ämter und Abgaben'], [/^Vorgänge/, 'Vorgänge'], [/^Bank und Darlehen/, 'Bank und Kredite']];
/* teile: der Weg von oben, zum Beispiel ['1 Hausmeisterservice', 'Verträge', 'Lindenstraße 2'] */
function ordnerart(teile) {
  const n = teile[teile.length - 1], t = teile.length, h = HAUPT[(/^([1-7]) /.exec(teile[0]) || [])[1]], farbe = h ? h[1] : null; if (t === 1) return { bild: h ? h[0] : n, farbe, haupt: true };
  if (h && h[0] === 'Fotos') return { bild: 'Fotos', farbe }; if (/^Schaden \S/.test(n)) return { bild: 'Schäden', farbe }; if (teile[t - 2] === 'Versicherungen') return { bild: 'Versicherungen', farbe };
  if (/^\d{4}$/.test(n)) return { bild: 'Jahr', text: n, farbe }; const m = /^(0[1-9]|1[0-2]) \p{L}/u.exec(n); if (m) return { bild: 'Monat ' + m[1], text: String(Number(m[1])), farbe };
  if (h && /^[25] /.test(teile[0])) { const b = bildVon(n); if (b) return { bild: b, farbe }; }
  for (const [re, b] of VORN) if (re.test(n)) return { bild: b, farbe }; if (h && h[0] === 'Zu klären') return { bild: n === 'Vielleicht doppelt' ? n : 'Mappe', farbe };
  if (h && h[0] === 'Hausmeisterservice' && t === 3) return { bild: n === 'Ohne Haus' ? n : 'Haus', farbe }; if (h && h[0] === 'Eigene Wohnungen' && t === 2) return { bild: n === 'Noch ohne Wohnung' ? 'Ohne Haus' : /spanien|alicante|costa blanca|torrevieja|málaga|mallorca/i.test(n) ? 'Spanien' : 'Wohnung', farbe };
  if (h && h[0] === 'Privat' && t === 2) return n === 'Familie' ? { bild: n, farbe } : { bild: 'Mensch', text: n.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase(), farbe }; if (h && h[0] === 'Jahresabschluss' && t === 3) return { bild: n === 'Privat' ? 'Privat' : 'Firma', farbe }; return { bild: n, farbe };
}
module.exports = { ordnerart, HAUPT };
