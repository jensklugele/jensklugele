/* Feinschliff: Papiere, die nach etwas anderem aussehen, als sie sind. Alle Papiere sind erfunden. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), { archiv } = R('../src/main/archiv.js'), VS = R('../src/sortieren/verstehen.js'), F = R('../src/sortieren/feinschliff.js'), O = R('../src/sortieren/ordnung.js');
let nr = 0; const pdf = t => Buffer.from('%PDF-1.4 ' + t + ++nr), ordner = x => x.pfad.split('/').slice(0, -1).join('/');
const bau = () => { const a = archiv(fs.mkdtempSync(path.join(os.tmpdir(), 'pkf-'))); a.ich(['Max Muster']); a.leute({ firma: ['Hausservice Muster, Ahornallee 1'] }); a.familieEinlesen({ format: 'papierkontor-familie', erstellt: '2026-01-01', gemeinsam: ['Eva Muster'], weitere: ['Lisa Muster'], aemter: [{ name: 'Finanzamt Seedorf 1', woran: ['999/111/22222'] }], wohnungen: [{ name: 'Seedorf, Am Birkenhain 7', einheit: '8', nutzung: 'vermietet', woran: ['birkenhain'] }, { name: 'Seedorf, Am Birkenhain 18', einheit: '42', bei: 'Lisa Muster', woran: ['am birkenhain 18'] }] }); return a; };
const leg = (a, text, quelle = 'x.pdf', vonOrdner = null, mehr = {}) => a.ablegen({ inhalt: pdf(text), text, quelle, vonOrdner, endung: path.extname(quelle), ...mehr }).akte;

test('Zahlenblatt der Kanzlei: Das Jahr steht in der Mandantennummer, und es ist keine Rechnung', () => {
  const a = bau(), x = leg(a, '12345/10001/2025 Kanzlei-Rechnungswesen V.13.45\n11.08.2025\nMuster, Max Jahreskonto Blatt 1\nKonto 1590 Durchlaufende Posten\n23.06.2025 1200 Hotel Beispiel 382,00\nRechnung 77'); assert.equal(ordner(x), '3 Jahresabschluss/2025/Geschäftlich/Abschluss'); assert.equal(x.beleg, false); assert.deepEqual(x.zweifel, []);
  assert.match(leg(a, '12345/10001/2024 04.03.2025\nMuster, Max 3 Jahresvergleich Blatt 1\nBWA-Form: DATEV-BWA\nUmsatzerlöse 1.000,00').pfad, /^3 Jahresabschluss\/2024\/Geschäftlich\/Abschluss\/.*BWA/);
});
test('Leere Vorlage ist kein Vertrag, die ausgefüllte und die mit Haus bleiben, wo sie hingehören', () => {
  const a = bau(), leer = 'Wohnungsübergabe- und Abnahmeprotokoll\nHausservice Muster\nAdresse der Wohnung: ______________\nName des Mieters: ______________\nDatum: ______________\nUnterschrift: ______________'; assert.equal(ordner(leg(a, leer, 'Abnahmeprotokoll Vorlage.pdf')), '2 Firma/Vorlagen und Muster');
  assert.match(ordner(leg(a, leer.replace('Adresse der Wohnung: ______________', 'Adresse der Wohnung: Lindenstraße 5, 01234 Seedorf').replace('Datum: ______________', 'Datum: 03.02.2026'), 'Abnahmeprotokoll Vorlage 2.pdf')), /^1 .*Wohnungsübergaben/);
});
test('Klingelschilder, Merkblätter, eigene Programme', () => {
  const a = bau(); assert.match(ordner(leg(a, 'Ahorn/Birke\nEiche\nFichte/Tanne\nLinde', 'Neu.docx', 'Haus/Klingelschilder')), /\/Klingelschilder\//); assert.equal(ordner(leg(a, 'Betriebskostenverordnung\nVerordnung über die Aufstellung von Betriebskosten\n§ 1 Betriebskosten', 'BK.pdf')), '2 Firma/Merkblätter und Anleitungen');
  assert.equal(ordner(leg(a, 'Kontor Rechnungsprogramm\nStartseite\nRechnungen\nRechnung 2026-1 Brutto 119,00\nKontakte', 'bild.pdf')), '2 Firma/Eigene Programme');
});
test('Mietvertrag der eigenen Wohnung und Abrechnung mit Wohnungsnummer', () => {
  const a = bau(); assert.match(ordner(leg(a, 'M I E T V E R T R A G\nObjekt: 01234 Seedorf, Am Birkenhain 7\nzwischen Max Muster und Frau Beispiel wird folgender Mietvertrag geschlossen. Beginn 01.06.2024', 'MV.docx')), /^4 Eigene Wohnungen\/Seedorf, Am Birkenhain 7.*\/Mieter$/);
  assert.match(ordner(leg(a, 'Beispiel Hausverwaltung GmbH\nBETRIEBSKOSTEN-ABRECHNUNG 01.01.2023 bis 31.12.2023\n29.10.2024\nObjekt 90 Seedorf Am Birkenhain 12-24\nNummer 0042.01 Beispiel\nIhr Guthaben 58,21')), /^5 Privat\/Lisa Muster\//);
});
test('Gleicher Text noch einmal gescannt: Das zweite Blatt liegt beim ersten', () => {
  const a = bau(), t = 'Fahrzeugschein kaum lesbar zzkt wert prsk '.repeat(6), x = leg(a, t, 'eins.pdf', 'Gewerbe/Flotte'), y = leg(a, t, 'zwei.pdf', 'Alt/Desktop'); assert.equal(ordner(x), '2 Firma/Fahrzeuge'); assert.equal(ordner(y), '2 Firma/Fahrzeuge');
});
test('Jahresrechnung mit Datum im Januar, und nur mein eigenes Rechnungsdatum darf voraus sein', () => {
  const E = R('../src/sortieren/erkennen.js').erkennen, t = 'Hausservice Muster\nAhornallee 1\nBeispiel GmbH\nLindenweg 2\nRechnungs-Nr. 2027-1003\nRechnungsdatum 02.01.2027\nJahresrechnung für Hausbetreuung\nSehr geehrte Damen und Herren,\nwir berechnen Ihnen 1.200,00 EUR\nMit freundlichen Grüßen Max Muster', o = { ich: ['Max Muster'], firma: ['Hausservice Muster, Ahornallee 1'], heute: '2026-12-31' }; const e = E(t, o); if (e.vonMir) assert.equal(e.datum, '2027-01-02'); assert.notEqual(E(t.replace('02.01.2027', '02.01.2028'), o).datum, '2028-01-02');
});
test('Umsatzliste der Bank: Das Konto sagt Firma oder privat', () => {
  const a = bau(), t = (k, z) => `Umsätze vom ${z}\nVertrag: 100 / ${k} / EUR\nVertragsinhaber: Muster / Eva / (77)\nSparkasse Musterstadt Saldo 10,00`; assert.match(ordner(leg(a, t('GiroFirm 20', '01.02.2025 bis 28.02.2025'))), /^2 Firma\/Buchhaltung 2025\/02 Februar\/Kontoauszüge$/); assert.equal(ordner(leg(a, t('GiroKomfort', '01.01.2019 bis 11.09.2023'))), '5 Privat/Eva Muster/Bank');
});
test('Finanzamt ohne Ort ist das eigene, und die Straße allein reicht nur, wenn es dort ein Haus gibt', () => {
  assert.deepEqual(O.amtOrdner({ absender: 'Finanzamt', art: 'Schreiben' }, 'FINANZAMT\nBegründet durch', [{ name: 'Finanzamt Seedorf 1', woran: ['x9'] }]), ['Finanzamt Seedorf 1']); const K = { 'lindenstr#5': { haus: 'Lindenstraße 5', betreut: true }, 'birkenstr#1': { haus: 'Birkenstraße 1', betreut: true }, 'birkenstr#2': { haus: 'Birkenstraße 2', betreut: true } }; assert.equal(F.hausNachStrasse(['Fotos Lindenstraße'], K).k, 'lindenstr#5'); assert.equal(F.hausNachStrasse(['Birkenstraße'], K), null);
});
test('Der Auftrag an das Sprachmodell kennt die neuen Themen und verbietet Raten', () => { const t = VS.auftrag({}); assert.match(t, /Buchstabensalat/); assert.match(t, /nie die Antwort/); for (const k of ['Betrieb: Klingelschilder', 'Firma: Vorlagen und Muster', 'Firma: Merkblätter und Anleitungen', 'Firma: Eigene Programme', 'Privat: Erinnerungen']) assert.ok(VS.NACH.has(k)); assert.match(VS.auftragWahl({}, 'Firma'), /12345\/10001\/2025/); });
test('Ein genanntes Haus gilt, auch wenn es nicht in der Kundenliste steht', () => {
  const a = archiv(fs.mkdtempSync(path.join(os.tmpdir(), 'pkh-'))); a.ich(['Max Muster']); a.familieEinlesen({ format: 'papierkontor-familie', erstellt: '2026-01-01', firma: ['Hausservice Muster, Ahornallee 1'], haeuser: [{ haus: 'Tannenweg 39', woran: ['Tannenweg 39'], ordner: ['Alt/Abrechnung'] }] });
  const x = leg(a, 'Beispiel Verwaltung GmbH\n12.12.2025\nRechnung Wasser und Heizung\nWohnung Tannenweg 39, 01234 Seedorf\nBetrag 120,00 EUR'); assert.equal(ordner(x), '1 Hausservice/Schreiben/Tannenweg 39'); assert.equal(x.beleg, false);
  assert.equal(ordner(leg(a, 'zkt wrp qqx lmn vvb rst', 'foto.pdf', 'Alt/Abrechnung')), '1 Hausservice/Schreiben/Tannenweg 39'); assert.doesNotMatch(ordner(leg(a, 'Hausservice Muster\nAushang Parkplatz gesperrt 14.12.2026', 'Aushang.pdf', 'Alt/Abrechnung')), /Tannenweg/);
});
test('Objektzeile schlägt eigene Anschrift, Verwalterwechsel ist kein Winterdienst, Ableseblatt kein Vertrag', () => {
  const fe = (e, t, alt = '') => F.feinschliff({ zweifel: [], quellen: {}, altname: alt, vonOrdner: '', ...e }, t, { kunden: { 'lindenstr#5': { haus: 'Lindenstraße 5', betreut: true } }, wohnungen: { 'ahornallee 1': { k: 'ahornallee#1', name: 'Ahornallee 1' } }, firma: [] });
  const a = fe({ wohnungK: 'ahornallee 1', welt: 'Privat', art: 'Schreiben', absender: 'Beispiel' }, 'Beispiel Verwaltung\nMax Muster\nAhornallee 1\nObjekt: WEG Lindenstraße 5, 01234 Seedorf\nneue Anschrift'); assert.equal(a.themaFest, 'Betrieb: Schreiben'); assert.equal(a.objektK, 'lindenstr#5'); assert.equal(a.wohnungK, null);
  assert.equal(fe({ objektK: 'lindenstr#5', objekt: 'Lindenstraße 5', dienst: 'Winterdienst', art: 'Schreiben', bereich: 'Objekte' }, 'Beispiel\nVerwalterwechsel zum 01.01.2027\nWinterdienst bleibt').themaFest, 'Betrieb: Schreiben');
  assert.equal(fe({ objektK: 'lindenstr#5', objekt: 'Lindenstraße 5', art: 'Vertrag', bereich: 'Objekte' }, 'Zähler-Nr. Stand Versorger Vertragskonto-Nr. abgelesen am').themaFest, 'Betrieb: Zähler');
});
test('Gemietete Garage: Dauermietrechnung und Betriebskosten liegen je Garage zusammen, nicht bei Steuer oder Wohnung', () => {
  const a = bau(), kopf = (g, v) => `Seedorf\nDer Oberbürgermeister\nStadt Seedorf Amt 99, Liegenschaftsamt\nHerrn Max Muster\nAhornallee 1\n01234 Seedorf\n21. Dezember 2026\nFichtenweg 16, Seedorf Flurstück 99, Garage ${g}\nVertragsnummer: ${v}\n`;
  const brief = (g, v) => kopf(g, v) + 'Anpassung der Betriebskostenpauschale rückwirkend zum 01.01.2026\nSehr geehrter Herr Muster,\nAnlässlich der Grundsteuerreform wurde das Grundstück neu bewertet. Die Neuberechnung der Grundsteuer erfordert die Anpassung.\nSie sind gebeten, den einmaligen Nachforderungsbetrag in Höhe von 11,11 € bis spätestens zum 51.\nJanuar 2027 auf die nachfolgend genannte Bankverbindung der Vermieterin zu zahlen';
  const x = leg(a, brief(6, '88XX1'), 'Scan.pdf'); assert.equal(ordner(x), '5 Privat/Max Muster/Garagen/Fichtenweg 16, Garage 6'); assert.match(x.pfad, /Neue Betriebskosten ab 2026/); assert.equal(x.art, 'Schreiben'); assert.deepEqual(x.fristen.map(f => [f.bis, f.was]), [['2027-01-31', 'Zahlen']]);
  const r = leg(a, kopf(3, '88XX2') + 'Dauermietrechnung mit Gültigkeit ab 01.01.2026\nSehr geehrter Herr Muster,\n30.06. eines jeden Kalenderjahres Miete 100,00 € 19,00 € 119,00 €', 'Scan.pdf'); assert.equal(ordner(r), '5 Privat/Max Muster/Garagen/Fichtenweg 16, Garage 3'); assert.match(r.pfad, /Rechnung Dauermietrechnung ab 2026|Dauermietrechnung ab 2026/); assert.equal(r.beleg, false); assert.equal(r.fristen[0].bis, '2027-06-30');
});
test('Garage aus der eigenen Liste: Die Vertragsnummer genügt, auch für die Firma, und ein Kontoauszug bleibt Kontoauszug', () => {
  const a = bau(); a.familieEinlesen({ format: 'papierkontor-familie', erstellt: '2026-01-02', garagen: [{ name: 'Fichtenweg 16, Garage 3', welt: 'Firma', woran: ['7.0700.011111.1'] }] });
  const t = 'Stadt Seedorf\nMax Muster\nAhornallee 1\n7.0700.011111.1\nDauermietrechnung\n29.07.2025\nSehr geehrte Damen und Herren,\nIhre neue Dauermietrechnung ab dem 01.01.2023\njährlich 30.06. 100,00'; assert.equal(ordner(leg(a, t)), '2 Firma/Garagen/Fichtenweg 16, Garage 3');
  assert.doesNotMatch(ordner(leg(a, 'Sparkasse Musterstadt\nKontoauszug 3/2023\nMax Muster\n01.03.2023 Lastschrift 7.0700.011111.1 -100,00\nKontostand am 31.03.2023 50,00')), /Garagen/);
});
test('Garage, die zu einem betreuten Haus gehört, bleibt beim Haus', () => { const G = R('../src/sortieren/garage.js'); assert.equal(G.garageVon({ art: 'Schreiben', objektK: 'lindenstr#5' }, 'Mietvertrag Lindenstraße 5, Garage 2', { kunden: { 'lindenstr#5': { haus: 'Lindenstraße 5' } } }), null); });
