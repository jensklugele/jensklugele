/* Alle Briefe sind erfunden. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const { trennen } = createRequire(import.meta.url)('../src/sortieren/trennen.js'); const { erkennen, ablage, sauber } = createRequire(import.meta.url)('../src/sortieren/erkennen.js'), heute = '2026-12-29', ich = ['Muster Hausservice'];
const weg = (t, w = {}) => { const e = erkennen(t, { heute, ich, ...w }); const a = ablage(e); return [...a.ordner, a.name].join('/'); };
const ALLIANZ = 'Allianz Versicherungs-AG\n10900 Berlin\n\nHerrn Max Muster\n\nBerlin, 03.11.2026\n\nBeitragsrechnung\nVersicherungsschein-Nr.: AS-1234567890\nRechnungsnummer: 77-2026-01\nfällig am 01.01.2027\nVersicherungszeitraum vom 01.01.2027 bis 31.12.2027';
const FA = 'Finanzamt Leipzig II\n04107 Leipzig\n\nSteuernummer 232/000/00000\n\n15.07.2026\n\nBescheid für 2024 über Einkommensteuer\nFestgesetzt werden ...  bitte zahlen Sie bis 18.08.2026';
test('Allianz: nach Vertrag und Jahr, Fälligkeit ist nicht das Briefdatum', () => {
  assert.equal(weg(ALLIANZ, { kontakte: [{ name: 'Allianz' }] }), '5 Privat/Familie/Versicherungen/Allianz/2026-11-03 Allianz Rechnung 77-2026-01.pdf');
});
test('Finanzamt: nach Steuerjahr, nicht nach Briefjahr', () => assert.equal(weg(FA), '3 Jahresabschluss/2024/Privat/Finanzamt/2026-07-15 Finanzamt Leipzig II Bescheid Einkommensteuer.pdf'));
test('Unleserlich oder ohne Absender: Zu klären', () => { assert.match(weg('x7 ..'), /^6 Zu klären\//); assert.match(weg('Hallo, anbei wie besprochen die Unterlagen für das Haus. Leipzig, 01.02.2026'), /^6 Zu klären\//); });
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
test('Notarurkunde: Notar, Tag der Urkunde und Thema, nicht irgendein Wort von Seite zwei', () => assert.equal(weg(URK), '4 Eigene Wohnungen/Noch ohne Wohnung/Kauf und Grundbuch/1994-09-05 Notar Dr. Karl Beispiel Teilungserklärung.pdf'));
test('Berechnung und Abrechnung sind keine Rechnung', () => { const a = t => erkennen(t, { heute }).art; assert.equal(a('Muster GmbH\nWärmeberechnung'), 'Schreiben'); assert.equal(a('Muster GmbH\nBetriebskostenabrechnung 2025'), 'Abrechnung'); assert.equal(a('Muster GmbH\nSchlussrechnung'), 'Rechnung'); assert.equal(a('Muster GmbH\nAnrechnung'), 'Schreiben'); });
test('Eigener Ordner und ganze Anschriften unter „Das bist du“', () => { const E = createRequire(import.meta.url)('../src/sortieren/erkennen.js'); assert.deepEqual(E.ordnerTeile('../Immobilien\\Wohnung am See/..'), ['Immobilien', 'Wohnung am See']); assert.ok(E.ichNamen(['Max Muster Ahornweg 1 in 04109 Leipzig / Max Muster Parkstr. 2']).includes('Max Muster')); assert.deepEqual(ablage({ ...erkennen(URK, { heute }), ordner: 'Immobilien/See' }).ordner, ['Immobilien', 'See']); });

test('Oben steht, was es ist: jede Art hat ihren Bereich, Grundbücher nach Ort', () => {
  const o = t => ablage(erkennen(t + '\nund noch etwas Text, damit genug zu lesen ist', { heute })).ordner.join('/');
  assert.equal(o('Amtsgericht Musterstadt\nGrundbuchamt\n01.02.2020\nGrundbuch von Seedorf Blatt 123\nGemarkung Seedorf'), '4 Eigene Wohnungen/Seedorf/Kauf und Grundbuch');
  assert.equal(o('Notar Paul Beispiel\nUrkundenrolle Nr. 5/2020\nLeipzig, 01.02.2020\nKaufvertrag\nIm Grundbuch des Amtsgerichts Musterstadt für\nTalheim\nBlatt 2718'), '4 Eigene Wohnungen/Talheim/Kauf und Grundbuch');
  assert.equal(o('Muster Bank AG\n01.02.2020\nKontoauszug'), '5 Privat/Familie/Bank/Kontoauszüge 2020'); assert.equal(o('Baustoff Muster GmbH\n01.02.2020\nRechnung'), '5 Privat/Familie/Rechnungen/2020'); assert.equal(o('Stadtwerke Muster GmbH\n01.02.2020\nLiefervertrag'), '5 Privat/Familie/Wohnen');
  assert.equal(o('Landratsamt Musterkreis\n01.02.2020\nGebührenbescheid'), '5 Privat/Familie/Ämter'); assert.equal(o('Verein Muster e.V.\n01.02.2020\nEinladung'), '5 Privat/Familie/Vereine und Verträge');
});

const FAM = { ich: ['Max Mustermann'], firma: ['Mustermann Hausdienste', 'Ahornstraße 1'], gemeinsam: ['Erika Mustermann'], weitere: ['Paul Beispiel'], heute };
const brief = (von, an, rest, d = '03.02.2026') => `${von}\n${an}\nLeipzig, ${d}\n${rest}\nund noch einiges an Text, damit genug zu lesen ist`;
const AN = (n, str = 'Lindenweg 5') => `${n}\n${str}\n04109 Leipzig`;
const pfad = t => { const e = erkennen(t, FAM), a = ablage(e); return [...a.ordner, a.name].join('/') + (e.zweifel.length ? ' ? ' + e.zweifel : ''); };
test('Familie: Jeder bekommt seinen Ordner, auch wer nirgends eingetragen ist, und auch bei verlesenem Nachnamen', () => {
  assert.match(pfad(brief('AOK PLUS Krankenkasse', AN('Frau\nLena Mustermann'), 'Ihre Gesundheitskarte')), /^5 Privat\/Lena Mustermann\/Gesundheit\/Krankenkasse\/.*AOK PLUS/);
  assert.match(pfad(brief('Musterbank AG', AN('Herrn Tom Musterman', 'Ahornstr. 1'), 'Ihr Konto')), /^5 Privat\/Tom Mustermann\/Bank/); assert.match(pfad(brief('Muster Versicherung AG', AN('Herrn\nPaul Beispiel'), 'Hausrat')), /^5 Privat\/Paul Beispiel\/Versicherungen/);
  assert.match(pfad(brief('Klinikum Musterstadt GmbH', 'Station 3', 'Patientin: Mustermann, Lena geb. 01.02.2001\nBefundbericht')), /^5 Privat\/Lena Mustermann\/Gesundheit/); assert.match(pfad(brief('Stadtwerke Muster GmbH', AN('Max und Erika Mustermann'), 'Hinweis')), /^5 Privat\/Familie\//);
});
test('Geschäftlich: Firmenname oder Firmensitz im Anschriftenfeld, private Post im selben Haus bleibt privat', () => {
  assert.match(pfad(brief('Baustoff Muster GmbH', AN('Mustermann Hausdienste\nMax Mustermann', 'Ahornstr. 1'), 'Rechnung Nr. 4711')), /^2 Firma\/Buchhaltung 2026\/02 Februar\/Ausgaben/); assert.match(pfad(brief('Muster Versicherung AG', AN('Herrn Max Mustermann', 'Ahornstraße 1'), 'Betriebshaftpflicht')), /^2 Firma\/Versicherungen/);
  assert.match(pfad(brief('Muster Versicherung AG', AN('Herrn Max Mustermann'), 'Hausrat')), /^5 Privat\/Max Mustermann\/Versicherungen/); assert.match(pfad(brief('Handwerkskammer zu Leipzig', AN('Herrn Max Mustermann'), 'Beitragsbescheid')), /^2 Firma\/Handwerkskammer\/Bescheide/);
  assert.match(pfad(brief('Muster Verein GmbH', 'Aushang', 'Einladung')), /Zu klären.*Privat oder geschäftlich/); assert.match(pfad(brief('Tankstelle Muster GmbH', 'Zapfsäule 3', 'Quittung')), /^2 Firma\/Buchhaltung 2026\/02 Februar\/Ausgaben/);
});
test('Stapel: Wechselt der Empfänger, beginnt ein neuer Brief', () => { const a = brief('AOK PLUS', AN('Frau Lena Mustermann'), 'Hinweis'), b = brief('AOK PLUS', AN('Herrn Tom Mustermann'), 'Hinweis'); assert.equal(trennen([a, 'Fortsetzung ohne Kopf', b], FAM).length, 2); });
test('Steuer: gemeinsame Erklärung nach Jahren, Kinder für sich, Firma und Jahresabschluss getrennt', () => {
  const FA = 'Finanzamt Musterstadt';
  assert.match(pfad(brief(FA, AN('Herrn und Frau\nMax und Erika Mustermann'), 'Bescheid für 2024 über Einkommensteuer')), /^3 Jahresabschluss\/2024\/Privat\/Finanzamt\//); assert.match(pfad(brief('Muster Klinik GmbH', AN('Frau Erika Mustermann'), 'Lohnsteuerbescheinigung für das Kalenderjahr 2025')), /^3 Jahresabschluss\/2025\/Privat\/Lohn\/.*\(Erika Mustermann\)\.pdf$/);
  assert.match(pfad(brief(FA, AN('Frau Lena Mustermann'), 'Bescheid für 2024 über Einkommensteuer')), /^5 Privat\/Lena Mustermann\/Steuern\//); assert.match(pfad(brief(FA, AN('Herrn Max Mustermann'), 'Bescheid für 2024 über Umsatzsteuer')), /^2 Firma\/Finanzamt Musterstadt\/Bescheide/);
  assert.match(pfad(brief('Steuerkanzlei Muster GmbH', AN('Herrn Max Mustermann'), 'Jahresabschluss zum 31.12.2024')), /^3 Jahresabschluss\/2024\/Geschäftlich\/Abschluss/); assert.match(pfad(brief('Verein Muster e.V.', AN('Herrn Max Mustermann'), 'Zuwendungsbestätigung')), /Welches Steuerjahr/);
});

test('Eine Firma mit demselben Namen wird kein Familienmitglied', () => { for (const n of ['Tankstelle Mustermann GmbH', 'Bäckerei Mustermann', 'Autohaus Mustermann']) { const e = erkennen(brief(AN(n), 'Bon 12', 'Quittung'), FAM); assert.notEqual(e.person, n.replace(' GmbH', ''), n); } });

test('Das ganze Leben: jedes Thema hat seine Schublade', () => {
  const P = AN('Herrn Max Mustermann'), o = (v, r) => ablage(erkennen(brief(v, P, r), FAM)).ordner.slice(1).join('/').replace('Max Mustermann/', '');
  const F = [['Hauptzollamt Musterstadt', 'Kraftfahrzeugsteuer Bescheid', 'Auto'], ['Finanzamt Musterstadt', 'Bescheid über Grunderwerbsteuer', 'Ämter'], ['Stadt Musterstadt', 'Grundsteuerbescheid', 'Ämter'], ['Muster Bank AG', 'Jahressteuerbescheinigung für das Kalenderjahr 2025\nKapitalertragsteuer', '2025/Privat/Kapitalerträge'],
    ['Muster Bank AG', 'Ihr Darlehen', 'Bank'], ['Justizkasse Musterland', 'Kostenrechnung der Justiz\nKassenzeichen: 1234567890', 'Ämter'], ['Stadtkasse Musterstadt', 'Gebührenbescheid', 'Ämter'],
    ['Muster Versicherung AG', 'Hausratversicherung', 'Versicherungen/Muster'], ['ADAC', 'Ihre Mitgliedschaft', 'Vereine und Verträge'], ['Fitness Muster GmbH', 'Ihr Beitrag', 'Vereine und Verträge'], ['amazon.de', 'Rechnung Nr. DE4711', 'Rechnungen/2026'],
    ['Muster Hotel GmbH', 'Buchungsbestätigung', 'Reisen'], ['Amtsgericht Musterstadt', 'Nachlassgericht\nErbschein', 'Vorsorge und Erbe'], ['Comunidad de Propietarios Muster', 'Junta general', 'Spanien'], ['Muster Agua S.L.', 'Factura número 77\nbase imponible', 'Spanien'], ['Stadtwerke Muster GmbH', 'Zählerstand', 'Wohnen'], ['Vodafone GmbH', 'Mobilfunkrechnung\nRechnung Nr. 88112', 'Vodafone und Kabel Deutschland/2026']];
  for (const [v, r, s] of F) assert.equal(o(v, r), s, v);
});
test('Eigene Rechnungen an Kunden sind keine Ausgaben', () => {
  const T = 'Mustermann Hausdienste\nTel. 0341 000\nMustermann Hausdienste · Ahornstraße 1 · 04109 Leipzig\nWEG Parkweg 2\nc/o Muster Verwaltung e.K.\nHauptstr. 9\n04157 Leipzig\nRechnungs-Nr.\n2026-1045\nRechnungsdatum\n02.02.2026\nRechnungsbetrag 100,00'; const e = erkennen(T, FAM), a = ablage(e); assert.equal(e.vonMir, true); assert.deepEqual(a.ordner, ['2 Firma', 'Buchhaltung 2026', '02 Februar', 'Einnahmen']); assert.match(a.name, /WEG Parkweg 2/);
  assert.equal(erkennen(brief('Baustoff Muster GmbH\nWeg 3\n04109 Leipzig', AN('Mustermann Hausdienste\nMax Mustermann', 'Ahornstr. 1'), 'Rechnung'), FAM).vonMir, false); assert.deepEqual(erkennen('Muster S.L.\nAlicante, 12 de marzo de 2025', { heute }).datum, '2025-03-12');
});
/* Eigene Papiere: ein Haus, ein Ordner. Alle Namen und Anschriften sind erfunden. */
{ const O = (await import('node:module')).createRequire(import.meta.url)('../src/sortieren/objekte.js'), E = (await import('node:module')).createRequire(import.meta.url)('../src/sortieren/erkennen.js'), W = { ich: ['Max Mustermann'], firma: ['Hausservice Max Mustermann'], eigeneAdressen: ['ahornweg#1'] };
  const vertrag = (haus, ab = '01.03.2026') => `Vertrag über Hausdienstleistungen\nzwischen\nObjektgesellschaft Beispiel GbR\nc/o Muster Immobilien GmbH\nPostweg 8\n10115 Berlin\nAuftraggeber\nund Hausservice Max Mustermann\nAhornweg 1\n04109 Leipzig\nAuftragnehmer\nDer Auftraggeber überträgt dem Unternehmer ab ${ab} die Dienstleistungen im Objekt:\n${haus} in 04109 Leipzig`;
  const wo = (t, altname, vonOrdner = '') => { const e = E.erkennen(t, { ...W, altname, vonOrdner }); Object.assign(e, { altname, vonOrdner }); return { e, p: E.ablage(e) }; };
  test('Eigener Vertrag liegt beim Haus, mit Vertragsbeginn und Gegenüber', () => { const { e, p } = wo(vertrag('Testfurther Str. 6'), 'Scan2026-01-01'); assert.deepEqual(p.ordner, ['1 Hausservice', 'Verträge', 'Testfurther Straße 6']); assert.equal(e.datum, '2026-03-01'); assert.match(p.name, /Objektgesellschaft Beispiel GbR/); assert.deepEqual(e.zweifel, []); });
  test('Der Inhalt schlägt den Dateinamen, und der falsche Name wird nicht übernommen', () => { const { e, p } = wo(vertrag('Lindenallee 12'), 'Vertrag Rosenstraße 99'); assert.equal(p.ordner[2], 'Lindenallee 12'); assert.equal(e.fremderName, true); assert.doesNotMatch(p.name, /Rosen/); });
  test('Schlüsselprotokoll, Wohnungsübergabe und Winterdienst gehören zur eigenen Arbeit, andere Verträge nicht', () => {
    assert.deepEqual(wo('Schlüsselprotokoll\nObjekt: Lindenallee 12\n3 Schlüssel übergeben am 02.02.2026', 'Scan').p.ordner, ['1 Hausservice', 'Schlüsselprotokolle', 'Lindenallee 12']); assert.deepEqual(wo('Wohnungsübergabeprotokoll\nObjekt: Lindenallee 12, 2. OG links\nZählerstände', 'Scan').p.ordner, ['1 Hausservice', 'Wohnungsübergaben', 'Lindenallee 12']);
    assert.deepEqual(wo('Winterdienstvertrag\n' + vertrag('Lindenallee 12'), 'Scan').p.ordner, ['1 Hausservice', 'Winterdienst', 'Lindenallee 12']); assert.equal(wo(vertrag('Lindenallee 12') + '\n§ 5 Winterdienst nach Satzung', 'Scan').p.ordner[1], 'Verträge');
    assert.deepEqual(wo('Muster Bürotechnik GmbH\nHausservice Max Mustermann\nMax Mustermann\nAhornweg 1\n04109 Leipzig\n02.02.2026\nVertrag über die Miete eines Kopierers\nVertragsnummer: AB-12345', 'Scan').p.ordner.slice(0, 2), ['2 Firma', 'Andere Verträge']); });
  test('Was im alten Ordner Jahresabschluss/24 lag, bleibt beim Jahr 2024, auch ohne Datum', () => { const { p } = wo('Muster Bank AG\nKontoauszug\nHerrn\nMax Mustermann\nLindenweg 5\n04109 Leipzig\nKontostand 100,00', 'Scan', 'Steuer/Jahresabschluss/24/Bank'); assert.deepEqual(p.ordner.slice(0, 3), ['3 Jahresabschluss', '2024', 'Privat']); });
  test('Schreibweisen desselben Hauses', () => { const k = s => O.adressen(s)[0].k; assert.equal(k('Testfurther Str. 6'), k('Testfurtherstraße 06')); assert.equal(k('Testfurther-Straße 6'), k('Testfurther Straße 6')); assert.equal(O.adressen('Eichenstraße 175A, 04315')[0].nr, '175A'); assert.equal(O.adressen('Eichenstraße 3-1')[0].nr, '3'); assert.equal(O.adressen('Eichenstraße 15 und 17')[0].nr, '15-17'); });
  test('Leistungsverzeichnis ohne Datum und ohne Anschrift: der Ordner sagt, welches Haus', () => { const { p } = wo('Leistungsverzeichnis\n1. Kehrdienst wöchentlich\n2. Treppenhaus reinigen wöchentlich und nass wischen', 'Leistungsverzeichnis', 'Verträge/Eiche 10'); assert.deepEqual(p.ordner, ['1 Hausservice', 'Verträge', 'Eiche 10']); assert.equal(wo('Leistungsverzeichnis\n1. Kehrdienst wöchentlich und Treppenhaus reinigen', 'LV', 'Verträge/Oktober 26').p.ordner[0], '6 Zu klären'); });
  test('Eigene Rechnung an Kunden ist keine Ausgabe', () => { const { p } = wo('Hausservice Max Mustermann - Ahornweg 1 - 04109 Leipzig\nRechnungs-Nr. 028/26\nFrau Erna Beispiel\nRechnungsdatum 02.01.2026\n13409 Berlin\nJahresrechnung Hausdienstleistung Jägerweg 15 in 04157 Leipzig\nGesamtbetrag brutto 100,00 EUR', 'RE'); assert.deepEqual(p.ordner, ['2 Firma', 'Buchhaltung 2026', '01 Januar', 'Einnahmen']); });
  test('Bankdaten, Zinsen und Hinweise sind keine Absender', () => { const { e } = wo('Muster Installation\nMax Beispiel Tel.: 0341 1\nNeue Bankverbindung - Sparkasse Musterstadt\nIBAN DE00\nAhornweg 1\nRechnung Nr. 5\n02.02.2026', 'x'); assert.equal(e.absender, 'Muster Installation'); });
  test('Die eigene Firma findet sich von selbst, erst ab drei Papieren', () => { const t = 'Hausservice Max Mustermann\nAhornweg 1'; assert.deepEqual(O.firmaFinden([t, t], ['Mustermann']), []); assert.deepEqual(O.firmaFinden([t, t, t], ['Mustermann']), ['Hausservice Max Mustermann']); });
}
