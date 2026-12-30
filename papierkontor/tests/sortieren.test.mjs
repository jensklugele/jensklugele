/* Alle Briefe sind erfunden. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const { trennen } = createRequire(import.meta.url)('../src/sortieren/trennen.js'); const { erkennen, ablage, sauber } = createRequire(import.meta.url)('../src/sortieren/erkennen.js'), heute = '2026-12-29', ich = ['Muster Hausservice'];
const weg = (t, w = {}) => { const e = erkennen(t, { heute, ich, ...w }); const a = ablage(e); return [...a.ordner, a.name].join('/'); };
const ALLIANZ = 'Allianz Versicherungs-AG\n10900 Berlin\n\nHerrn Max Muster\n\nBerlin, 03.11.2026\n\nBeitragsrechnung\nVersicherungsschein-Nr.: AS-1234567890\nRechnungsnummer: 77-2026-01\nfällig am 01.01.2027\nVersicherungszeitraum vom 01.01.2027 bis 31.12.2027';
const FA = 'Finanzamt Leipzig II\n04107 Leipzig\n\nSteuernummer 232/000/00000\n\n15.07.2026\n\nBescheid für 2024 über Einkommensteuer\nFestgesetzt werden ...  bitte zahlen Sie bis 18.08.2026';
test('Allianz: nach Vertrag und Jahr, Fälligkeit ist nicht das Briefdatum', () => {
  assert.equal(weg(ALLIANZ, { kontakte: [{ name: 'Allianz' }] }), 'Privat/Versicherungen/Allianz/Vertrag AS-1234567890/2026/2026-11-03 Allianz Rechnung 77-2026-01.pdf');
});
test('Finanzamt: nach Steuerjahr, nicht nach Briefjahr', () => assert.equal(weg(FA), 'Privat/Steuererklärung/Steuererklärung 2024/Bescheide/2026-07-15 Finanzamt Leipzig II Bescheid Einkommensteuer.pdf'));
test('Unleserlich oder ohne Absender: Zu klären', () => { assert.match(weg('x7 ..'), /^Zu klären\//); assert.match(weg('Hallo, anbei wie besprochen die Unterlagen für das Haus. Leipzig, 01.02.2026'), /^Zu klären\//); });
test('Die eigene Firma ist nie der Absender', () => { const e = erkennen('Muster Hausservice GmbH\nBauhaus Muster KG\nRechnung\nLeipzig, 02.03.2026 und noch etwas Text, damit genug zu lesen ist', { heute, ich }); assert.equal(e.absender, 'Bauhaus Muster KG'); });
test('Das Sprachmodell darf nichts erfinden', () => {
  const t = 'Frau Gerda Beispiel\nLeipzig, 02.03.2026\nich schicke Ihnen die Unterlagen für das Haus zurück';
  const e = erkennen(t, { heute, ich, modell: { absender: 'Erfunden GmbH', rechnung: '4711', datum: '2026-01-01', art: 'Unsinn' } }); assert.equal(e.absender, null); assert.equal(e.nummern.rechnung, undefined); assert.equal(e.datum, '2026-03-02'); assert.equal(e.art, 'Schreiben');
  assert.equal(erkennen(t, { heute, ich, modell: { absender: 'Gerda Beispiel' } }).absender, 'Gerda Beispiel');
});
test('Ein Vertrag mit Kündigungsfrist ist keine Kündigung, eine Mahnung keine Rechnung', () => {
  assert.equal(erkennen('Stadtwerke Muster GmbH\nLiefervertrag\n02.03.2026\nDie Kündigungsfrist beträgt drei Monate, Kündigung schriftlich', { heute }).art, 'Vertrag'); assert.equal(erkennen('Muster GmbH\nMahnung\nzur Rechnung 12\n02.03.2026', { heute }).art, 'Mahnung');
});
test('Kurze Kontaktnamen treffen nur ganze Wörter', () => assert.equal(erkennen('Kaisers Laden GmbH\n02.03.2026\nRechnung für Verschiedenes und Allerlei im Haus', { heute, kontakte: [{ name: 'Kai' }] }).absender, 'Kaisers Laden GmbH'));
test('Namen führen nie aus dem Ordner hinaus', () => { assert.equal(sauber('../../Windows'), 'Windows'); assert.equal(sauber('CON'), '_CON'); assert.equal(sauber('A:B/C?'), 'A-B-C'); assert.equal(sauber('...'), 'Unbenannt'); });

test('Fleckensalat ist kein Absender, echte Firmen bleiben es', () => {
  const a = t => erkennen(t + '\n12.03.2025\nund genug lesbarer Text darunter, damit es reicht', { heute, ich }).absender;
  for (const t of ['EEE . Se', 'EEE.SE', 'll | SE', 'BE SE', 'a ag', '— ug —']) assert.equal(a(t), null, t); for (const t of ['Allianz SE', 'E.ON SE', 'KSB AG', 'Muster Bau KG', '| Muster GmbH']) assert.ok(a(t), t);
});
const URK = 'EEE . Se\nurur. 2028 X/1994 Boglaubigie Abschrift. a\n| 05. September 1994 ;\n Urkundenrollenummer 2028 X/1994 ;\n1. Nachtrag\nzur Urkunde des Notars Dr. Karl Beispiel in Musterstadt\nvom 27.11.1992, URNr, 2805 X/1992\n(Teilungserklärung)\n\f\nWarmflächenberechnung, Abrechnungsergebnisse, Rechnung über 28.04.1993, den 28.04.1993';
test('Notarurkunde: Notar, Tag der Urkunde und Thema, nicht irgendein Wort von Seite zwei', () => assert.equal(weg(URK), 'Privat/Grundbuch und Notar/Notar Dr. Karl Beispiel/1994-09-05 Notar Dr. Karl Beispiel Teilungserklärung.pdf'));
test('Berechnung und Abrechnung sind keine Rechnung', () => { const a = t => erkennen(t, { heute }).art; assert.equal(a('Muster GmbH\nWärmeberechnung'), 'Schreiben'); assert.equal(a('Muster GmbH\nBetriebskostenabrechnung 2025'), 'Abrechnung'); assert.equal(a('Muster GmbH\nSchlussrechnung'), 'Rechnung'); assert.equal(a('Muster GmbH\nAnrechnung'), 'Schreiben'); });
test('Eigener Ordner und ganze Anschriften unter „Das bist du“', () => { const E = createRequire(import.meta.url)('../src/sortieren/erkennen.js'); assert.deepEqual(E.ordnerTeile('../Immobilien\\Wohnung am See/..'), ['Immobilien', 'Wohnung am See']); assert.ok(E.ichNamen(['Max Muster Ahornweg 1 in 04109 Leipzig / Max Muster Parkstr. 2']).includes('Max Muster')); assert.deepEqual(ablage({ ...erkennen(URK, { heute }), ordner: 'Immobilien/See' }).ordner, ['Immobilien', 'See']); });

test('Oben steht, was es ist: jede Art hat ihren Bereich, Grundbücher nach Ort', () => {
  const o = t => ablage(erkennen(t + '\nund noch etwas Text, damit genug zu lesen ist', { heute })).ordner.join('/');
  assert.equal(o('Amtsgericht Musterstadt\nGrundbuchamt\n01.02.2020\nGrundbuch von Seedorf Blatt 123\nGemarkung Seedorf'), 'Privat/Grundbuch und Notar/Seedorf');
  assert.equal(o('Notar Paul Beispiel\nUrkundenrolle Nr. 5/2020\nLeipzig, 01.02.2020\nKaufvertrag\nIm Grundbuch des Amtsgerichts Musterstadt für\nTalheim\nBlatt 2718'), 'Privat/Grundbuch und Notar/Talheim');
  assert.equal(o('Muster Bank AG\n01.02.2020\nKontoauszug'), 'Privat/Bank/Muster Bank AG/2020'); assert.equal(o('Baustoff Muster GmbH\n01.02.2020\nRechnung'), 'Privat/Rechnungen/Baustoff Muster GmbH/2020'); assert.equal(o('Stadtwerke Muster GmbH\n01.02.2020\nLiefervertrag'), 'Privat/Verträge/Stadtwerke Muster GmbH');
  assert.equal(o('Landratsamt Musterkreis\n01.02.2020\nGebührenbescheid'), 'Privat/Behörden/Landratsamt Musterkreis/2020'); assert.equal(o('Verein Muster e.V.\n01.02.2020\nEinladung'), 'Privat/Briefe/Verein Muster e.V/2020');
});

const FAM = { ich: ['Max Mustermann'], firma: ['Mustermann Hausdienste', 'Ahornstraße 1'], gemeinsam: ['Erika Mustermann'], weitere: ['Paul Beispiel'], heute };
const brief = (von, an, rest, d = '03.02.2026') => `${von}\n${an}\nLeipzig, ${d}\n${rest}\nund noch einiges an Text, damit genug zu lesen ist`;
const AN = (n, str = 'Lindenweg 5') => `${n}\n${str}\n04109 Leipzig`;
const pfad = t => { const e = erkennen(t, FAM), a = ablage(e); return [...a.ordner, a.name].join('/') + (e.zweifel.length ? ' ? ' + e.zweifel : ''); };
test('Familie: Jeder bekommt seinen Ordner, auch wer nirgends eingetragen ist, und auch bei verlesenem Nachnamen', () => {
  assert.match(pfad(brief('AOK PLUS Krankenkasse', AN('Frau\nLena Mustermann'), 'Ihre Gesundheitskarte')), /^Privat\/Lena Mustermann\/Krankenkasse\/AOK PLUS/);
  assert.match(pfad(brief('Musterbank AG', AN('Herrn Tom Musterman', 'Ahornstr. 1'), 'Ihr Konto')), /^Privat\/Tom Mustermann\/Bank/); assert.match(pfad(brief('Muster Versicherung AG', AN('Herrn\nPaul Beispiel'), 'Hausrat')), /^Privat\/Paul Beispiel\/Versicherungen/);
  assert.match(pfad(brief('Klinikum Musterstadt GmbH', 'Station 3', 'Patientin: Mustermann, Lena geb. 01.02.2001\nBefundbericht')), /^Privat\/Lena Mustermann\/Medizin/); assert.match(pfad(brief('Stadtwerke Muster GmbH', AN('Max und Erika Mustermann'), 'Hinweis')), /^Privat\/Familie\//);
});
test('Geschäftlich: Firmenname oder Firmensitz im Anschriftenfeld, private Post im selben Haus bleibt privat', () => {
  assert.match(pfad(brief('Baustoff Muster GmbH', AN('Mustermann Hausdienste\nMax Mustermann', 'Ahornstr. 1'), 'Rechnung Nr. 4711')), /^Geschäftlich\/Rechnungen\/Baustoff Muster GmbH\/2026/); assert.match(pfad(brief('Muster Versicherung AG', AN('Herrn Max Mustermann', 'Ahornstraße 1'), 'Betriebshaftpflicht')), /^Geschäftlich\/Versicherungen/);
  assert.match(pfad(brief('Muster Versicherung AG', AN('Herrn Max Mustermann'), 'Hausrat')), /^Privat\/Max Mustermann\/Versicherungen/); assert.match(pfad(brief('Handwerkskammer zu Leipzig', AN('Herrn Max Mustermann'), 'Beitragsbescheid')), /^Geschäftlich\/Kammer/);
  assert.match(pfad(brief('Muster Verein GmbH', 'Aushang', 'Einladung')), /Zu klären.*Privat oder geschäftlich/); assert.match(pfad(brief('Tankstelle Muster GmbH', 'Zapfsäule 3', 'Quittung')), /^Geschäftlich\/Rechnungen/);
});
test('Stapel: Wechselt der Empfänger, beginnt ein neuer Brief', () => { const a = brief('AOK PLUS', AN('Frau Lena Mustermann'), 'Hinweis'), b = brief('AOK PLUS', AN('Herrn Tom Mustermann'), 'Hinweis'); assert.equal(trennen([a, 'Fortsetzung ohne Kopf', b], FAM).length, 2); });
test('Steuer: gemeinsame Erklärung nach Jahren, Kinder für sich, Firma und Jahresabschluss getrennt', () => {
  const FA = 'Finanzamt Musterstadt';
  assert.match(pfad(brief(FA, AN('Herrn und Frau\nMax und Erika Mustermann'), 'Bescheid für 2024 über Einkommensteuer')), /^Privat\/Steuererklärung\/Steuererklärung 2024\/Bescheide\//); assert.match(pfad(brief('Muster Klinik GmbH', AN('Frau Erika Mustermann'), 'Lohnsteuerbescheinigung für das Kalenderjahr 2025')), /^Privat\/Steuererklärung\/Steuererklärung 2025\/Unterlagen\/.*\(Erika Mustermann\)\.pdf$/);
  assert.match(pfad(brief(FA, AN('Frau Lena Mustermann'), 'Bescheid für 2024 über Einkommensteuer')), /^Privat\/Lena Mustermann\/Steuererklärung\/Steuererklärung 2024/); assert.match(pfad(brief(FA, AN('Herrn Max Mustermann'), 'Bescheid für 2024 über Umsatzsteuer')), /^Geschäftlich\/Finanzamt\/Steuerjahr 2024/);
  assert.match(pfad(brief('Steuerkanzlei Muster GmbH', AN('Herrn Max Mustermann'), 'Jahresabschluss zum 31.12.2024')), /^Geschäftlich\/Jahresabschluss\/Jahresabschluss 2024/); assert.match(pfad(brief('Verein Muster e.V.', AN('Herrn Max Mustermann'), 'Zuwendungsbestätigung')), /Welches Steuerjahr/);
});

test('Eine Firma mit demselben Namen wird kein Familienmitglied', () => { for (const n of ['Tankstelle Mustermann GmbH', 'Bäckerei Mustermann', 'Autohaus Mustermann']) { const e = erkennen(brief(AN(n), 'Bon 12', 'Quittung'), FAM); assert.notEqual(e.person, n.replace(' GmbH', ''), n); } });
