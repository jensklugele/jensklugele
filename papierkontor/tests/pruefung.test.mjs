/* Strenge Prüfung vom 31.12.2026: Jeder Test hier stand zuerst auf Rot. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), { archiv } = R('../src/main/archiv.js'), { werk } = R('../src/main/werk.js'), M = R('../src/main/mistral.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pkp-')), pdf = t => Buffer.from('%PDF-1.4 ' + t);
const bau = () => { const a = archiv(tmp()); a.ich(['Max Muster']); a.leute({ firma: ['Hausservice Muster, Ahornallee 1'] }); return a; };
const rg = n => `Baustoff Beispiel GmbH\nwww.baustoff-beispiel.de\nHausservice Muster\nAhornallee 1\nRechnung Nr. ${n}\n0${n}.03.2026\nNetto 100,00 EUR\nUSt 19 % 19,00 EUR\nBrutto 119,00 EUR`;
const leg = (a, n) => a.ablegen({ inhalt: pdf(rg(n)), text: rg(n), quelle: n + '.pdf' }).akte;
const kaputt = 'xq zzt kkw prr wvv qqs '.repeat(12), gut = 'Sehr geehrter Herr Muster, die Versammlung der Eigentümer findet am 4. März 2026 statt. Bitte bringen Sie Ihre Unterlagen mit. Mit freundlichen Grüßen, Ihre Verwaltung '.repeat(2);

test('Im Explorer verschoben: Papierkontor findet das Papier wieder und lässt es dort', () => {
  const a = bau(), x = leg(a, 1), y = leg(a, 2), neu = path.join(a.ablageort, '1 Firma', 'Mein Fach'); fs.mkdirSync(neu, { recursive: true }); fs.renameSync(a.pfad(x.id), path.join(neu, 'umbenannt.pdf')); fs.unlinkSync(a.pfad(y.id));
  const r = a.wiederfinden(); assert.equal(r.gefunden, 1); assert.deepEqual(r.fehlt.map(f => f.id), [y.id]); assert.equal(a.akte(x.id).pfad, '2 Firma/Mein Fach/umbenannt.pdf'); a.neuErkennen(true); assert.ok(fs.existsSync(path.join(neu, 'umbenannt.pdf')));
  assert.equal(archiv(a.wurzel).akte(x.id).pfad, '2 Firma/Mein Fach/umbenannt.pdf');
});
test('Fehlt eine Datei, wird nicht bei jedem Start die ganze Ablage neu erkannt', () => {
  const a = bau(), x = leg(a, 1); leg(a, 2); fs.unlinkSync(a.pfad(x.id)); for (const k of a.alle()) k.regeln = 0; assert.equal(a.neuErkennen(), 1); let n = 0; const t = a.alle().find(k => k.id !== x.id), text = t.text; Object.defineProperty(t, 'text', { get() { n++; return text; }, configurable: true }); a.neuErkennen(); assert.equal(n, 0);
});
test('Die Prüfung der Ablage vergleicht jede Datei', async () => {
  const a = bau(), x = leg(a, 1), y = leg(a, 2), z = leg(a, 3); fs.appendFileSync(a.pfad(x.id), 'verändert'); fs.unlinkSync(a.pfad(y.id)); fs.writeFileSync(path.join(a.ablageort, 'fremd.pdf'), 'x'); const r = await a.pruefen(); assert.equal(r.gut, 1); assert.deepEqual(r.veraendert.map(f => f.id), [x.id]); assert.deepEqual(r.fehlt.map(f => f.id), [y.id]); assert.deepEqual(r.fremd, ['fremd.pdf']); assert.ok(z);
});
test('Volle Platte: kein halbes Blatt bleibt liegen', () => {
  const a = bau(), echt = fs.fsyncSync; fs.fsyncSync = () => { throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' }); }; try { assert.throws(() => leg(a, 1), /ENOSPC/); } finally { fs.fsyncSync = echt; } const L = fs.readdirSync(a.wurzel, { recursive: true }).filter(n => /\.neu$/.test(n)); assert.deepEqual(L, []);
});
test('Geschäftspapiere bleiben im Papierkorb, solange die Aufbewahrungsfrist läuft', () => {
  const a = bau(), x = leg(a, 1), alt = a.ablegen({ inhalt: pdf('alt'), text: rg(2).replace('2026', '2009'), quelle: 'alt.pdf' }).akte; a.loeschen([x.id, alt.id]); assert.deepEqual(a.papierkorbLeeren(), { weg: 1, bleibt: 1 }); assert.deepEqual(a.papierkorb().map(k => k.id), [x.id]); assert.equal(a.zurueckholen([x.id]), 1); assert.ok(fs.existsSync(a.pfad(x.id)));
});
test('Löschen und Absturz dazwischen: das Papier ist noch da', () => {
  const a = bau(), x = leg(a, 1), p = a.pfad(x.id), echt = fs.renameSync; let n = 0; fs.renameSync = (v, z) => { if (/verzeichnis\.json$/.test(z) && ++n === 1) throw new Error('Strom weg'); return echt(v, z); }; try { assert.throws(() => a.loeschen([x.id]), /Strom/); } finally { fs.renameSync = echt; } assert.ok(fs.existsSync(p)); assert.equal(a.akte(x.id).id, x.id); assert.equal(archiv(a.wurzel).alle().length, 1);
});
test('Ohne Mistral werden quere Blätter trotzdem neu gelesen, und Mistral kommt später noch dran', async () => {
  const a = bau(), x = a.ablegen({ inhalt: pdf('quer'), text: kaputt, sicher: 20, quelle: 'quer.pdf' }).akte; let da = false, gelesen = 0, gefragt = 0;
  const w = werk(a, { rastern: async () => [Buffer.from('bild')], modell: async () => { gefragt++; return null; }, lesen: { pdfText: async () => [''], bildmass: () => ({ b: 10, h: 10 }), pdfBauen: async () => pdf('b'), bildLesen: async () => { gelesen++; return { text: gut, klar: 200, sicher: 90, worte: [] }; } } });
  assert.deepEqual(a.blattlesbar(), [x.id]); await w.nachlesen(x.id, { ohneKi: true }); assert.equal(gefragt, 0); assert.match(a.akte(x.id, true).text, /Versammlung/); assert.deepEqual(a.blattlesbar(), []); if (a.akte(x.id).zweifel.length) assert.ok(a.nachlesbar().includes(x.id)); const g = gelesen; await w.nachlesen(x.id); assert.equal(gelesen, g); assert.ok(!da);
});
test('Dauert das Lesen zu lange, wird nicht hinterher doch noch abgelegt', async () => {
  const a = bau(); fs.writeFileSync(path.join(a.eingang, 'lang.pdf'), pdf('lang')); let los; const w = werk(a, { rastern: async () => [], lesen: { pdfText: () => new Promise(r => { los = () => r([rg(4)]); }), bildmass: () => null, pdfBauen: async () => null, bildLesen: async () => null } });
  const r = await w.eingang({ warten: 1, frist: 40 }); assert.equal(r.fehler.length, 1); los(); await new Promise(r => setTimeout(r, 60)); assert.equal(a.alle().length, 0);
});
test('Mistral wecken: sucht Ollama nur an den üblichen Plätzen', () => {
  const env = { LOCALAPPDATA: 'C:\\Users\\Max\\AppData\\Local' }, da = [];
  const w = M.weckruf({ plattform: 'win32', env, gibt: p => { da.push(p); return /ollama app\.exe$/.test(p) && /Local/.test(p); } }); assert.deepEqual(w.args, ['hidden']); assert.match(w.datei, /Programs[\\/]Ollama[\\/]ollama app\.exe$/); assert.equal(M.weckruf({ plattform: 'win32', env, gibt: () => false }), null);
  assert.equal(M.weckruf({ plattform: 'darwin', env: {}, gibt: p => p === '/Applications/Ollama.app' }).datei, '/usr/bin/open');
});
const S = R('../src/sortieren/sauber.js'), P = R('../src/sortieren/puzzle.js'), D = R('../src/main/downloads.js');
test('Absender: Schmutz weg, Sätze und Buchstabensalat sind keine Namen', () => {
  const b = { bekannt: ['Muster Hausverwaltung'] }; for (const [a, z] of [['A] Stadt- und Kreissparkasse Musterstadt', 'Sparkasse Musterstadt'], ['Beispiel GmbH & Co. KG Gartenweg 27 06231 Bad Muster', 'Beispiel GmbH & Co. KG'], ['Schloss Beispiel GmbH <info@schloss-beispiel.de>', 'Schloss Beispiel GmbH'], ['4 Stadt Musterstadt', 'Stadt Musterstadt'], ['Ze Muster Hausverwaltung 12', 'Muster Hausverwaltung'], ['WEG Ahornallee 5 in Musterstadt', 'WEG Ahornallee 5'], ['von Muster Immobilien GmbH', 'von Muster Immobilien GmbH'], ['O2', 'O2']]) assert.equal(S.name(a, b), z, a);
  for (const a of ['Fensterbank wurde nicht gereinigt.', 'atenbank auf diesem PC 1 2 3', '15 Geo SE WE SI ea ESF AESE R', 'Herrn Mustermann', 'dass viele Menschen unserer Sparkasse', 'Gesamt (Brutto / Netto) 245 205.88', 'TE N I', 'ruckansicht https://www.beispiel.de/fi/home']) assert.equal(S.name(a, b), null, a);
});
test('Eine Postleitzahl, ein Telefon oder die eigene Steuernummer verbindet keine Papiere', () => { for (const x of ['04109 LEIPZIG', '0179 5550123', '232 / 111 / 22222', '040517']) assert.equal(S.istVorgang(x), false, x); for (const x of ['AS2024-60641111', '17279/25/148210', '81.470.785582/81.23']) assert.equal(S.istVorgang(x), true, x); assert.deepEqual(S.nummern({ vertrag: 'Winterdienst Vertrag Saison 20', kunde: 'Herr Beispiel', akte: '04109', rechnung: '7225' }), { rechnung: '7225' }); });
test('Puzzle: gleiche Schadensnummer führt zusammen, Datum und Beträge nicht', () => {
  const p = P.puzzle(), m = (id, text, x = {}) => ({ id, text, absender: 'Musterversicherung AG', datum: '2026-03-01', zweifel: [], ...x }), L = [m('a', 'Schadennummer: AS2026-7788991\nam 01.03.2026 1.234,56'), m('b', 'Ihr Schaden Nr. AS2026-7788991 Antwort', { datum: '2026-04-01' }), m('c', 'Rechnung vom 01.03.2026 über 1.234,56', { absender: 'Bäckerei' })]; p.bauen(L); assert.deepEqual(p.passt(L[0].text, { id: 'a', datum: '2026-03-01' }).map(x => x.a.id), ['b']); assert.equal(p.bilder(2).length, 1);
});
test('Briefkopf: Telefon und Internetadresse verraten den Absender', () => {
  const p = P.puzzle(), k = 'Tel.: 0341 5550199\nwww.klempner-beispiel.de\n'; p.bauen(['1', '2', '3'].map(id => ({ id, text: k + id, absender: 'Klempner Beispiel GmbH', zweifel: [], datum: null }))); assert.equal(p.absender('Unleserlich\nTelefon 0341/5550199').name, 'Klempner Beispiel GmbH'); assert.equal(p.absender('Telefon 0341/1234567'), null);
});
test('Geburtstag ist kein Briefdatum', () => { const { briefdatum } = R('../src/sortieren/erkennen.js'); assert.equal(briefdatum('Bescheinigung für\n15.05.1975\nZeitraum\n03.02.2024', '2026-12-31'), '2024-02-03'); });
test('Downloads: nur Neues, nur Papiere', () => { const o = tmp(); fs.writeFileSync(path.join(o, 'neu.pdf'), 'x'); fs.writeFileSync(path.join(o, 'film.mp4'), 'x'); fs.writeFileSync(path.join(o, 'halb.pdf.crdownload'), 'x'); assert.deepEqual(D.neueDownloads(o, Date.now() - 5000).map(x => path.basename(x.p)), ['neu.pdf']); assert.equal(D.neueDownloads(o, Date.now() + 5000).length, 0); assert.deepEqual(D.neueDownloads(o + 'x', 0), []); });
