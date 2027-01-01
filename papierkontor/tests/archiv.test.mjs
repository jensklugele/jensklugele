/* Alle Briefe und Namen sind erfunden. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { archiv } = req('../src/main/archiv.js'), { werk } = req('../src/main/werk.js'), { trennen } = req('../src/sortieren/trennen.js'), { betraege } = req('../src/sortieren/betrag.js');
const neu = () => archiv(fs.mkdtempSync(path.join(os.tmpdir(), 'pka-'))), B = s => Buffer.from(s);
const TANK = 'Tankstelle Muster GmbH\nHauptstr. 1, 04109 Leipzig\nQuittung\n03.12.2026 14:05\nDiesel 40,00 L\nNetto 50,42 EUR\nMwSt 19 % 9,58 EUR\nGesamtbetrag 60,00 EUR';
test('Beträge: nur was aufgeht, gilt als geprüft', () => {
  assert.deepEqual(betraege(TANK), { brutto: 60, netto: 50.42, steuer: 9.58, satz: 19, geprueft: true }); assert.deepEqual(betraege('Rechnungsbetrag: 1.234,50 €'), { brutto: 1234.5, netto: null, steuer: null, satz: null, geprueft: false }); assert.equal(betraege('Hallo').brutto, null);
  assert.equal(betraege('Gesamtbetrag netto 100,00\nUmsatzsteuer 19 % 19,00\nGesamtbetrag brutto 119,00').geprueft, true);
});
test('Ablegen, doppelt erkennen, nichts überschreiben, zurücknehmen', () => {
  const a = neu(), r = a.ablegen({ inhalt: B('eins'), text: TANK }); assert.equal(r.akte.pfad, '5 Privat/Familie/Rechnungen/2026/2026-12-03 Tankstelle Muster GmbH Quittung.pdf'); assert.ok(a.ablegen({ inhalt: B('eins'), text: 'x' }).doppelt);
  assert.match(a.ablegen({ inhalt: B('zwei'), text: TANK + '\nSäule 4' }).akte.pfad, / \(2\)\.pdf$/); assert.equal(fs.readFileSync(a.pfad(r.akte.id), 'utf8'), 'eins');
  const p = a.zuruecknehmen(r.akte.id); assert.equal(fs.readFileSync(p, 'utf8'), 'eins'); assert.equal(archiv(a.wurzel).zahlen().gesamt, 1);
});
test('Korrektur wird gelernt und gilt beim nächsten Brief', () => {
  const a = neu(), T = d => `Kundenservice\n${d}\nIhr Tarif ändert sich, alle Einzelheiten finden Sie auf www.strom-muster.example im Bereich Verträge`;
  const r = a.ablegen({ inhalt: B('1'), text: T('01.02.2026') }); assert.match(r.akte.pfad, /^6 Zu klären\//); const k = a.aendern(r.akte.id, { absender: 'Stromwerk', art: 'Schreiben' }); assert.ok(k.gelernt); assert.equal(k.akte.pfad, '5 Privat/Familie/Schreiben/2026-02-01 Stromwerk Schreiben.pdf'); assert.ok(!fs.existsSync(path.join(a.ablageort, '6 Zu klären')));
  assert.equal(a.ablegen({ inhalt: B('2'), text: T('01.03.2026') }).akte.absender, 'Stromwerk'); assert.throws(() => a.aendern(r.akte.id, { absender: ' ' }), /Absender/); assert.throws(() => a.aendern(r.akte.id, { datum: 'x' }), /Datum/); assert.throws(() => a.aendern(r.akte.id, { brutto: 'abc' }), /Zahl/);
});
test('Kein Name führt aus der Ablage hinaus', () => { const a = neu(), r = a.ablegen({ inhalt: B('1'), text: TANK }); const k = a.aendern(r.akte.id, { absender: '../../../weg' }); assert.ok(a.pfad(k.akte.id).startsWith(a.ablageort + path.sep)); });
test('Suche und Monatspaket', () => {
  const a = neu(); a.ablegen({ inhalt: B('1'), text: TANK }); a.ablegen({ inhalt: B('2'), text: 'Baustoff Muster GmbH\n10.11.2026\nRechnung\nRechnungsnummer: =4711-A\nRechnungsbetrag 20,00' });
  assert.equal(a.suchen('diesel tankstelle').length, 1); assert.equal(a.suchen('03.12.2026').length, 1); assert.equal(a.suchen('gibtsnicht').length, 0); assert.deepEqual(a.monate().map(m => [m.monat, m.anzahl, m.brutto]), [['2026-12', 1, 60], ['2026-11', 1, 20]]);
  const z = a.monatspaket('2026-12', a.wurzel), c = fs.readFileSync(path.join(z.ordner, 'Ausgaben 2026-12.csv'), 'utf8'); assert.match(c, /"60,00";"Summe geht auf"/); assert.equal(fs.readdirSync(z.ordner).length, 2); assert.match(a.monatspaket('2026-12', a.wurzel).ordner, /\(2\)$/);
});
test('Beschädigtes Verzeichnis: der vorige Stand hilft', () => { const a = neu(); a.ablegen({ inhalt: B('1'), text: TANK }); a.ablegen({ inhalt: B('2'), text: TANK }); fs.writeFileSync(path.join(a.wurzel, '.papierkontor', 'verzeichnis.json'), '{kaputt'); assert.equal(archiv(a.wurzel).zahlen().gesamt, 2); });
test('Stapel trennen', () => {
  const brief = (f, d) => `${f} GmbH\nMusterweg 1\n04109 Leipzig\n${d}\nRechnung\nSehr geehrte Damen und Herren`;
  assert.deepEqual(trennen([brief('Alpha', '01.02.2026'), 'weiterer Text ohne Kopf', brief('Beta', '05.02.2026')]), [[0, 1], [2]]); assert.deepEqual(trennen(['Seite 1 von 2 Text', 'Seite 2 von 2 ' + brief('Alpha', '01.02.2026'), 'Seite 1 von 1 neu']), [[0, 1], [2]]);
});
const L = texte => ({ bildLesen: async b => ({ text: texte[b.toString()] || '', sicher: 90, worte: [], kopf: false }), pdfBauen: async s => Buffer.concat(s.map(x => x.bild)), pdfText: async b => [b.toString().slice(5)], bildmass: b => (b.toString().startsWith('bild') ? {} : null) });
test('Eingang: Reihenfolge, Unterordner, Unlesbares, wachsende Datei bleibt liegen', async () => {
  const a = neu(), w = werk(a, { lesen: L({}), rastern: async () => [] }); fs.mkdirSync(path.join(a.eingang, 'Alt', 'tief'), { recursive: true });
  fs.writeFileSync(path.join(a.eingang, 'Alt', 'tief', 'x.pdf'), '%PDF-' + TANK); fs.writeFileSync(path.join(a.eingang, 'k.jpg'), 'keinfoto'); fs.writeFileSync(path.join(a.eingang, 'notiz.txt'), 'bleibt'); const g = path.join(a.eingang, 'z.pdf'); fs.writeFileSync(g, '%PDF-halb'); setTimeout(() => fs.appendFileSync(g, 'mehr'), 40);
  const r = await w.eingang({ warten: 150 }); assert.equal(r.fertig, 1); assert.equal(r.fehler.length, 1); assert.ok(fs.existsSync(g)); assert.ok(fs.existsSync(path.join(a.eingang, 'Geht nicht', 'k.jpg'))); assert.ok(!fs.existsSync(path.join(a.eingang, 'Alt'))); assert.ok(fs.existsSync(path.join(a.eingang, 'notiz.txt')));
  fs.writeFileSync(path.join(a.eingang, 'nochmal.pdf'), '%PDF-' + TANK); await w.eingang({ warten: 10 }); assert.equal(a.suchen('diesel').length, 1);
});
test('Scan: leere Rückseiten fallen weg, leere Vorderseiten nicht', async () => {
  const a = neu(), gross = n => B('bild' + n + 'x'.repeat(500)), t = { [gross(1)]: TANK, [gross(2)]: 'Rückseite mit Kleingedrucktem' }; const w = werk(a, { lesen: L(t) });
  const r = await w.scan([{ bild: gross(1) }, { bild: B('bildleer'), hinten: true }, { bild: gross(2) }]); assert.equal(r.leer, 1); assert.equal(r.abgelegt.length, 1); assert.equal(r.abgelegt[0].akte.seiten, 2); assert.equal((await w.scan([{ bild: B('bildleer2') }])).leer, 0);
});
test('Mistral wird nur gefragt, wenn die Regeln nicht reichen, und darf ausfallen', async () => {
  const a = neu(); let n = 0; const w = werk(a, { lesen: L({ bild1: TANK, bild2: 'Frau Gerda Beispiel schreibt am 02.03.2026 einen langen Brief über den Garten und die Hecke im Hof' }), modell: async () => { n++; if (n > 1) throw new Error('aus'); return { absender: 'Gerda Beispiel' }; } });
  await w.scan([{ bild: B('bild1') }]); assert.equal(n, 0); assert.equal((await w.scan([{ bild: B('bild2') }])).abgelegt[0].akte.absender, 'Gerda Beispiel');
});

test('Bessere Regeln: alte Einträge ziehen um, von Hand geänderte nicht', () => {
  const a = neu(), T = 'EEE . Se\nUrkundenrolle 5/1994\n05. September 1994\nUrkunde des Notars Karl Beispiel in Musterstadt\n(Teilungserklärung)\nGemarkung Seedorf'; const x = a.ablegen({ inhalt: B('1'), text: T }).akte, y = a.ablegen({ inhalt: B('2'), text: TANK }).akte; a.aendern(y.id, { absender: 'Meine Tanke' });
  const d = path.join(a.wurzel, '.papierkontor', 'verzeichnis.json'), j = JSON.parse(fs.readFileSync(d)); const falsch = path.join(a.ablageort, 'EEE . Se', '1993', 'x.pdf'); fs.mkdirSync(path.dirname(falsch), { recursive: true }); fs.renameSync(a.pfad(x.id), falsch); for (const k of j.akten) { delete k.regeln; if (k.id === x.id) Object.assign(k, { pfad: 'EEE . Se/1993/x.pdf', absender: 'EEE . Se', bereich: undefined }); } fs.writeFileSync(d, JSON.stringify(j));
  const b = archiv(a.wurzel); assert.equal(b.neuErkennen(), 1); assert.equal(b.akte(x.id).pfad, '4 Eigene Wohnungen/Seedorf/Kauf und Grundbuch/1994-09-05 Notar Karl Beispiel Teilungserklärung.pdf'); assert.ok(!fs.existsSync(path.join(a.ablageort, 'EEE . Se'))); assert.equal(b.akte(y.id).absender, 'Meine Tanke'); assert.equal(b.neuErkennen(), 0);
});
test('Umzug aus der Cloud: alles da, alter Ordner weg', () => {
  const { umziehen, wolke } = req('../src/main/archiv.js'), a = neu(); const x = a.ablegen({ inhalt: B('1'), text: TANK }).akte; const z = a.wurzel + '-neu', r = umziehen(a.wurzel, z); assert.equal(r.rest, false); assert.ok(!fs.existsSync(a.wurzel)); assert.equal(fs.readFileSync(archiv(z).pfad(x.id), 'utf8'), '1'); assert.throws(() => umziehen(z, path.join(z, 'innen')), /nicht im alten/); assert.throws(() => umziehen(z, os.tmpdir()), /alten|leer/);
  assert.equal(wolke('/Users/x/OneDrive/Dokumente/P', {}), 'OneDrive'); assert.equal(wolke('/Users/x/Library/Mobile Documents/P', {}), 'iCloud'); assert.equal(wolke('/data/Papiere', {}), null); assert.equal(wolke('/wolke/Dokumente/P', { OneDrive: '/wolke' }), 'OneDrive');
});

test('Löschen: Papierkorb, dieselbe Datei kommt nicht wieder, Zurückholen hebt das auf', () => {
  const a = neu(), r = a.ablegen({ inhalt: B('1'), text: TANK }), id = r.akte.id, pfad = a.pfad(id); assert.equal(a.loeschen([id]), 1); assert.ok(!fs.existsSync(pfad)); assert.ok(a.ablegen({ inhalt: B('1'), text: 'x' }).ignoriert); assert.ok(a.ablegen({ inhalt: B('andere Datei'), text: TANK }).ignoriert);
  const b = archiv(a.wurzel); assert.equal(b.zahlen().gesamt, 0); assert.equal(b.papierkorb().length, 1); assert.equal(b.zurueckholen([id]), 1); assert.equal(fs.readFileSync(b.pfad(id), 'utf8'), '1'); assert.ok(b.ablegen({ inhalt: B('1'), text: 'x' }).doppelt); assert.equal(archiv(a.wurzel).zahlen().gesamt, 1);
  b.loeschen(b.idsIn('3 Privat')); assert.equal(b.papierkorbLeeren().weg, 1); assert.ok(b.ablegen({ inhalt: B('1'), text: 'x' }).ignoriert); assert.throws(() => b.idsIn(''));
});
test('Dubletten: gleicher Text in anderer Datei wird gemeldet, nicht verschluckt; ähnliche Rechnungen bleiben zwei', () => {
  const a = neu(), T = n => `Baustoff Muster GmbH\n10.11.2026\nRechnung\nRechnungsnummer: R-${n}\nRechnungsbetrag ${n},00\nLieferung von Farbe, Rollen, Pinsel, Abdeckfolie, Klebeband, Spachtel, Schleifpapier und Eimer an die Baustelle im Lindenweg`; a.ablegen({ inhalt: B('1'), text: T(4711), sicher: 90 });
  assert.deepEqual(a.ablegen({ inhalt: B('2'), text: T(4711) + '.', sicher: 90 }).akte.doppelt, true); assert.deepEqual(a.ablegen({ inhalt: B('3'), text: T(4711).replace('Klebeband', 'Klebebanb'), sicher: 88 }).akte.doppelt, true); assert.deepEqual(a.ablegen({ inhalt: B('4'), text: T(5822), sicher: 90 }).akte.zweifel, []); assert.equal(a.zahlen().gesamt, 4);
});
/* Kunden aus Kontor und eigene Verträge, alles erfunden */
test('Abgleich: Verträge finden ihr Haus in den Kundendaten, das Kundenblatt liegt daneben, Fehlendes wird genannt', () => {
  const o = fs.mkdtempSync(path.join(os.tmpdir(), 'pkk-')), A = archiv(o); A.ich(['Max Mustermann']); A.leute({ firma: ['Hausservice Max Mustermann'] });
  assert.equal(A.kundenEinlesen({ erstellt: '2026-12-30T00:00:00Z', kunden: [{ kdnr: '7', name: 'WEG Testfurther Straße 6', objekte: ['Testfurther Straße 6'], adresse: ['WEG', 'Leipzig'], verwaltung: 'Muster Verwaltung' }, { kdnr: '8', name: 'WEG Lindenallee 12', objekte: ['Lindenallee 12'] }], rechnungsobjekte: [] }), 2); assert.throws(() => A.kundenEinlesen({}));
  const r = A.ablegen({ inhalt: Buffer.from('%PDF-1'), quelle: 'Vertrag.pdf', text: 'Vertrag über Hausdienstleistungen\nzwischen\nBeispiel GbR\nPostweg 8\n10115 Berlin\nund Hausservice Max Mustermann\nAhornweg 1\n04109 Leipzig\nDienstleistungen im Objekt:\nTestfurther Str. 6 in 04109 Leipzig' }); assert.match(r.akte.pfad, /^1 Hausservice\/Verträge\/Testfurther Straße 6\//); A.kundenblaetter(); const b = path.join(o, 'Ablage/1 Firma/Hausservice/Objekte/Testfurther Straße 6/Kundendaten.txt'); assert.match(fs.readFileSync(b, 'utf8'), /Kundennummer: 7/);
  const h = Object.fromEntries(A.abgleich().haeuser.map(x => [x.haus, [x.betreut, x.vertraege]])); assert.deepEqual(h, { 'Lindenallee 12': [true, 0], 'Testfurther Straße 6': [true, 1] }); A.loeschen([r.akte.id]); assert.equal(fs.existsSync(path.dirname(b)), false);
});
