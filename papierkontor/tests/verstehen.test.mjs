/* Verstehen: Das Modell darf nur aus der Liste wählen und muss die Stelle zeigen. Alle Papiere hier sind erfunden. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), VS = req('../src/sortieren/verstehen.js'), { archiv } = req('../src/main/archiv.js'), { werk } = req('../src/main/werk.js'), F = req('../src/main/fotos.js');
const tmp = n => fs.mkdtempSync(path.join(os.tmpdir(), n)), pdf = t => Buffer.from('%PDF-' + t), LESEN = { pdfText: async b => [b.toString().replace('%PDF-', '')], bildmass: () => ({ b: 800, h: 600 }), bildLesen: async () => ({ text: '', sicher: 0, klar: 0, worte: [] }), pdfBauen: async () => pdf('x') };
const M = (thema, fundstelle, mehr = {}) => VS.putzen({ kurz: 'Es geht um etwas.', schlagworte: ['Wort'], fundstelle, thema, sicher: 'hoch', titel: 'Titel', absender: '', datum: '', art: 'Schreiben', person: '', ...mehr });
const bau = () => { const a = archiv(tmp('pkv-')); a.ich(['Max Muster']); a.leute({ firma: ['Hausservice Muster, Ahornallee 1'] }); a.kundenEinlesen({ kunden: [{ name: 'Verwaltung Beispiel', kdnr: '7', objekte: ['Lindenstraße 5'] }], rechnungsobjekte: ['Lindenstraße 5'] }); a.familieEinlesen({ format: 'papierkontor-familie', erstellt: '2026-01-01', wohnungen: [{ name: 'Spanien, Costa Muster', land: 'ES', verwaltung: { name: 'Fincas Sol', woran: ['fincas sol'] }, stellen: [{ name: 'Rathaus Costa Muster', art: 'Rathaus', woran: ['ayuntamiento'] }, { name: 'Steuerberater Luna', art: 'Steuerberater', woran: ['luna y asociados'] }, { name: 'Wasser Aguamar', art: 'Wasser', woran: ['aguamar'] }] }] }); return a; };
const leg = (a, text, modell, mehr = {}) => a.ablegen({ inhalt: pdf(text + Math.random()), text, modell, ...mehr }).akte;

test('Antwort des Modells: abgeschriebene Platzhalter fliegen raus, erfundene Themen auch', () => {
  const m = VS.putzen({ absender: 'Firma oder Behörde', datum: 'JJJJ-MM-TT', thema: 'Privat: Erfunden', schlagworte: ['a', 'Strom', 7], sicher: 'sehr' }); assert.equal(m.absender, undefined); assert.equal(m.datum, undefined); assert.equal(m.thema, undefined); assert.equal(m.sicher, 'niedrig'); assert.deepEqual(m.schlagworte, ['Strom']);
  assert.ok(VS.belegt(M('Privat: Bank', 'Ihr Sparbuch wurde aufgelöst'), 'Guten Tag, Ihr Sparbuch wurde\naufgelöst.')); assert.ok(!VS.belegt(M('Privat: Bank', 'Ihr Depot wurde eröffnet'), 'Ihr Sparbuch wurde aufgelöst')); assert.ok(VS.auszug('Kopf\n' + 'x'.repeat(90000) + '\nBetreff: Kündigung\n' + 'y'.repeat(9000) + 'ENDE').endsWith('ENDE'));
  assert.deepEqual(VS.echteWorte({ schlagworte: ['Mieterhöhung', 'Kündigung'] }, 'Wir erhöhen die Miete: Mieterhöhung', false).schlagworte, ['Mieterhöhung']);
});
test('Zusammenhang: ein unklarer Brief kommt an seinen Platz, aber nur mit Fundstelle', () => {
  const t = 'Guten Tag Max Muster,\nbitte kommen Sie nüchtern zur Blutabnahme und bringen Sie die Karte mit. Wir freuen uns auf Sie.'; let a = leg(bau(), t, M('Privat: Gesundheit', 'nüchtern zur Blutabnahme')); assert.match(a.pfad, /^5 Privat\/Max Muster\/Gesundheit\//); assert.equal(a.quellen.platz, 'ki');
  a = leg(bau(), t, M('Privat: Gesundheit', 'eine Stelle die nirgends steht')); assert.match(a.pfad, /^6 Zu klären/); a = leg(bau(), t, M('Betrieb: Schäden', 'nüchtern zur Blutabnahme')); assert.match(a.pfad, /^6 Zu klären/); assert.equal(a.meinung.ziel, null);
});
test('Firmenpost auf den eigenen Namen ist nicht privat, eine Rechnung ist eine Rechnung, eine Kündigung eine Kündigung', () => {
  let a = leg(bau(), 'Elektro Beispiel e.K.\nHausservice Max Muster\nMax Muster\n04109 Leipzig\n03.09.2025\nRechnung Nr. 881\nLampe 20,00 EUR'); assert.match(a.pfad, /^2 Firma\/Buchhaltung 2025\/09 September\/Ausgaben\//);
  a = leg(bau(), 'Kaufhaus Beispiel GmbH\nMax Muster\nRosenweg 9\n04109 Leipzig\n03.09.2025\nRechnung Nr. 882\nHose 20,00 EUR'); assert.match(a.pfad, /^5 Privat\/Max Muster\/Rechnungen\/2025\//); a = leg(bau(), 'Fitness Beispiel GmbH\nMax Muster\nRosenweg 9\n04109 Leipzig\n03.09.2025\nKündigung\nHiermit bestätigen wir Ihre Kündigung der Mitgliedschaft.'); assert.match(a.pfad, /^5 Privat\/Max Muster\/Kündigungen\//);
  a = leg(bau(), 'Paul Beispiel\n04.05.2025\nHausverwaltung Nord\nKündigung des Mietverhältnisses Wohnung Lindenstraße 5, 2. OG\nHiermit kündige ich die Wohnung.\nMax Muster zur Kenntnis'); assert.match(a.pfad, /^1 .*\/Lindenstraße 5\//);
});
test('Spanien: Rathaus, Steuerberater, Wasser und Verwaltung haben eigene Ordner', () => {
  const a = bau(), es = (k, r) => leg(a, `${k}\nFecha: 12/02/2026\nEstimado señor: le informamos de que debe pagar la factura de su vivienda. ${r} Importe del recibo: 96,00 euros. Gracias por su atención, saludos.`).pfad.split('/')[2];
  assert.equal(es('AYUNTAMIENTO DE COSTA MUSTER', 'Tasa de basura.'), 'Rathaus Costa Muster'); assert.equal(es('ASESORÍA LUNA Y ASOCIADOS', 'Honorarios modelo 210.'), 'Steuerberater Luna'); assert.equal(es('AGUAMAR S.A.', 'Consumo de agua, impuesto incluido.'), 'Wasser Aguamar'); assert.equal(es('Fincas Sol', 'Comunidad de propietarios, junta general.'), 'Hausverwaltung Fincas Sol'); assert.equal(es('IBERDROLA CLIENTES', 'Consumo de luz.'), 'Strom');
});
test('Gedächtnis: ähnliche Papiere ziehen ein unklares nach', () => {
  const a = bau(), w = 'Blütenhonig Imkerverein Bienenstock Schwarmzeit Honigernte Wabenbau Königin Drohnen Varroa Futterkranz Rähmchen Smoker Beute Stockmeißel Absperrgitter Mittelwand Zarge Bodenbrett Flugloch'; for (let i = 0; i < 6; i++) a.aendern(leg(a, `Imkerverein Musterstadt e.V.\nMax Muster\nRosenweg 9\n0${i + 1}.02.2026\nMitgliedschaft im Verein\n${w} Jahrgang ${'abcdef'[i].repeat(5)}`).id, { absender: 'Imkerverein Musterstadt e.V.', datum: '2026-02-01', welt: 'Privat', person: 'Max Muster', bereich: 'Mitgliedschaften und Abos' });
  for (let i = 0; i < 30; i++) leg(a, `Kaufhaus Beispiel GmbH\nMax Muster\nRosenweg 9\n04.0${i % 9 + 1}.2025\nRechnung Nr. ${900 + i}\n${Array.from({ length: 22 }, (_, k) => 'ware' + String.fromCharCode(97 + (i * 7 + k) % 26, 97 + (i * 3 + k * 5) % 26, 97 + k)).join(' ')}`);
  const x = leg(a, `${w} für Max zum Mitnehmen`); assert.match(x.pfad, /^5 Privat\/Max Muster\/Vereine und Verträge\//, x.pfad + JSON.stringify(x.zweifel)); assert.equal(x.quellen.platz, 'aehnlich');
});
test('Nachlesen: Unklares zieht um, übersteht den Neustart, und ein Vorschlag wird auf Klick zur Entscheidung', async () => {
  const a = bau(), t = 'Guten Tag Max Muster,\nbitte kommen Sie nüchtern zur Blutabnahme und bringen Sie die Karte mit.', k = leg(a, t); assert.ok(k.zweifel.length); assert.deepEqual(a.nachlesbar(), [k.id]);
  const W = werk(a, { lesen: LESEN, modell: async () => M('Privat: Gesundheit', 'nüchtern zur Blutabnahme') }), r = await W.nachlesen(k.id); assert.ok(r.klar && r.bewegt); assert.equal(a.nachlesbar().length, 0); const b = archiv(a.wurzel); assert.match(b.akte(k.id).pfad, /Gesundheit/); assert.ok(fs.existsSync(b.pfad(k.id)));
  const u = leg(b, 'Max Muster, die Blutwerte liegen in der Praxis bereit, bitte abholen.', M('Privat: Gesundheit', 'Blutwerte liegen in der Praxis', { sicher: 'niedrig' })); assert.ok(u.zweifel.length); assert.match(u.meinung.ziel, /Gesundheit$/); const n = b.meinungNehmen(u.id); assert.match(n.pfad, /^5 Privat\/Max Muster\/Gesundheit\//); assert.equal(n.zweifel.length, 0); b.neuErkennen(true); assert.match(b.akte(u.id).pfad, /Gesundheit/);
});
test('Der Eingang macht Platz, wenn jemand anderes drankommen will', async () => {
  const a = bau(); for (let i = 0; i < 4; i++) fs.writeFileSync(path.join(a.eingang, i + '.pdf'), pdf(`Kaufhaus Beispiel GmbH\nMax Muster\n0${i + 1}.09.2025\nRechnung Nr. 88${i}`)); let n = 0; const W = werk(a, { lesen: LESEN, melde: s => { if (s.schritt === 'eingang') n++; } }); const r = await W.eingang({ warten: 5, weiter: () => n < 2 }); assert.equal(r.fertig, 2); assert.equal(r.offen, 2); assert.equal((await W.eingang({ warten: 5 })).fertig, 2);
});
test('Mistral: Schema geht mit, nur der eigene Rechner wird gefragt, das beste vorhandene Modell gewinnt', async () => {
  let q = null; const alle = [], s = http.createServer((a, b) => { if (a.url.endsWith('tags')) return b.end(JSON.stringify({ models: [{ name: 'mistral-nemo:latest' }, { name: 'ministral-3:8b' }] })); let t = ''; a.on('data', d => { t += d; }).on('end', () => { q = JSON.parse(t); alle.push(q); b.end(JSON.stringify({ message: { content: JSON.stringify({ thema: 'Spanien: Rathaus', fundstelle: 'Tasa de basura', kurz: 'Müllgebühr', sicher: 'hoch', schlagworte: [] }) } })); }); }).listen(0, '127.0.0.1'); await new Promise(r => s.on('listening', r)); process.env.PAPIERKONTOR_KI_URL = 'http://127.0.0.1:' + s.address().port;
  const KI = req('../src/main/mistral.js'), r = await KI.fragen('Tasa de basura', { firma: ['Hausservice Muster'] }, { datei: 'scan.pdf' }); assert.equal(r.thema, 'Spanien: Rathaus'); assert.equal(q.model, 'ministral-3:8b'); assert.ok(q.format.properties.thema.enum.includes('Unbekannt')); assert.equal(alle.length, 2); assert.match(alle[0].messages[1].content, /scan\.pdf/); assert.ok(!q.format.properties.kurz); assert.match(q.messages[1].content, /So hast du es gelesen: Müllgebühr/); s.close(); delete process.env.PAPIERKONTOR_KI_URL;
});
test('Fotos: Thema, Reise, Haus und Umzug der alten Ordner', async () => {
  const wurzel = tmp('pkf-'), innen = path.join(wurzel, '.papierkontor'); fs.mkdirSync(innen); assert.deepEqual(F.einordnen({ name: 'Screenshot_1.png' }), ['Bildschirmfotos']); assert.deepEqual(F.einordnen({ name: 'a.jpg', woher: 'Urlaub Alicante' }), ['Urlaub und Reisen', 'Spanien']); assert.deepEqual(F.einordnen({ name: 'a.jpg', haus: 'Lindenstraße 5' }), ['Arbeit und Handwerk', 'Lindenstraße 5']); assert.equal(F.land({ br: 37.98, la: -.68 }), 'Spanien'); assert.equal(F.land({ br: 51.34, la: 12.4 }), 'zuhause'); assert.equal(F.land({ br: 38.7, la: -9.1 }), 'unterwegs');
  fs.mkdirSync(path.join(wurzel, 'Fotos/2024/2024-07'), { recursive: true }); fs.writeFileSync(path.join(wurzel, 'Fotos/2024/2024-07/a.jpg'), 'bild'); fs.writeFileSync(path.join(innen, 'fotos.jsonl'), JSON.stringify({ f: 'x', p: path.join('2024', '2024-07', 'a.jpg'), woher: path.join('C:', 'Urlaub', 'IMG_20240712.jpg'), lauf: 'l' }) + '\n'); const f = F.fotos(wurzel, innen); assert.equal(f.alte().length, 1); await f.nachziehen(f.alte()[0]); assert.ok(fs.existsSync(path.join(wurzel, 'Fotos/Privat/Urlaub und Reisen/2024/a.jpg'))); assert.ok(!fs.existsSync(path.join(wurzel, 'Fotos/2024'))); assert.equal(F.fotos(wurzel, innen).alte().length, 0);
});

test('Lernheft: Berichtigungen werden Vorbilder, Merksätze stehen im Auftrag, eigene Rechnungen haben keine Frist', async () => {
  const a = bau(), t = i => `Grüße aus dem Werkstoffhof, Lieferung Estrichbeton Sandkörnung Zuschlag Palette ${i}`; const x = leg(a, t('eins')), y = leg(a, t('zwei')); assert.ok(x.zweifel.length && y.zweifel.length); a.nachgelesen(y.id, { modell: M('Unbekannt', '') }); assert.ok(!a.nachlesbar().includes(y.id));
  const r = a.aendern(x.id, { absender: 'Werkstoffhof', datum: '2026-05-04', welt: 'Geschäftlich', art: 'Rechnung' }); assert.match(r.akte.pfad, /Ausgaben/); assert.equal(r.nochEinmal, 1); assert.ok(a.nachlesbar().includes(y.id)); assert.deepEqual(a.vorbilder(t('drei')).map(v => v.thema), ['Firma: Rechnung oder Beleg']); assert.deepEqual(a.vorbilder('Etwas ganz anderes über Katzen und Blumen im Garten'), []);
  let q = null; const W = werk(a, { lesen: LESEN, modell: async (_t, w) => { q = w; return M('Unbekannt', ''); } }); await W.nachlesen(y.id); assert.equal(q.vorbilder.length, 1); a.lernheft(['Der Werkstoffhof ist immer Firma.']); assert.match(VS.frage('x', q, a.wissen()), /das geht vor:\n- Der Werkstoffhof ist immer Firma\./); assert.match(VS.frage('Es geht um die Lindenstrasse 5 in Leipzig', {}, a.wissen()), /Haus eines Kunden: Lindenstraße 5/); assert.match(VS.frageWahl('x', {}, q), /Werkstoffhof.*=> Firma: Rechnung oder Beleg/); assert.equal(archiv(a.wurzel).lernheft().anzahl, 1);
  assert.equal(VS.themaAus('4 Eigene Wohnungen/Spanien, Costa Muster/Rathaus Costa Muster/x.pdf'), 'Spanien: Rathaus'); assert.equal(VS.themaAus('6 Zu klären/x.pdf'), null);
  const d = new Date().toISOString().slice(0, 10).split('-').reverse().join('.'); leg(a, `Hausservice Max Muster\nAhornallee 1\nVerwaltung Beispiel\n${d}\nRechnung Nr. 77\nBitte zahlen Sie bis zum ${d}.`, null, {}); assert.ok(a.fristen().every(f => !/^Hausservice/.test(f.absender)));
});

test('Eigene Rechnungen sind Einnahmen, Entwürfe kommen nicht in die Buchhaltung', () => {
  const a = bau(), r = 'Hausservice Muster\nAhornallee 1 · 04318 Leipzig\nTel. 0341 1 · info@hausservice-muster.example\nBeispiel & Partner GmbH\nParkstraße 2\n04109 Leipzig\nRechnungsdatum 05.03.2026\nRechnung Nr. 2026-77\nBitte zahlen Sie bis zum 19.03.2026.'; let x = leg(a, r); assert.match(x.pfad, /Buchhaltung 2026\/03 März\/Einnahmen\//); assert.equal(x.absender, 'Hausservice Muster'); assert.equal(x.beleg, false); assert.deepEqual(x.fristen, []);
  x = leg(a, 'ENTWURF\n' + r); assert.match(x.pfad, /^2 Firma\/Entwürfe\//); x = leg(a, 'Beispiel & Partner GmbH\nHausservice Muster\nAhornallee 1\n05.03.2026\nRechnung Nr. 9'); assert.match(x.pfad, /Ausgaben/);
});

test('Ein Wort im Text macht noch keine Rechnung', () => {
  const a = bau(); let x = leg(a, 'Wohnbau Beispiel GmbH\nHausservice Muster\n28.05.2024\nSehr geehrter Herr Muster, bitte erledigen Sie die Arbeit in der Wohnung Lindenstraße 5. Bei Rechnungslegung beachten Sie bitte unsere neue Anschrift.'); assert.equal(x.art, 'Schreiben'); assert.match(x.pfad, /^1 .*Lindenstraße 5/);
  x = leg(a, 'M I E T V E R T R A G\nzwischen Paul Beispiel und Hausservice Muster\n01.02.2024\nFür jede Mahnung werden Kosten berechnet.'); assert.equal(x.art, 'Vertrag'); assert.doesNotMatch(x.pfad, /Buchhaltung/);
  x = leg(a, 'Rechnung Nr. 2026-1119\n07.03.2026\nObjekt: Lindenstraße 5\nFrau Beispiel\n' + 'Reinigung und Pflege der Anlage. '.repeat(14) + '\nHausservice Muster · Bank'); assert.match(x.pfad, /Einnahmen/);
});
test('Familie: Schulzeit und Post der Kinder, die Wohnung der Tochter liegt bei ihr', () => {
  const a = bau(); a.familieEinlesen({ format: 'papierkontor-familie', erstellt: '2026-02-01', weitere: ['Rosa Muster', 'Emil Muster'], auch: { 'Max Altname': 'Max Muster' }, wohnungen: [{ name: 'Seedorf, Uferweg 18', anschrift: 'Uferweg 18', einheit: '4', bei: 'Rosa Muster' }] });
  let x = leg(a, 'Max Muster\nHausservice und Privat\nRosenweg 9\n11.05.2023\nBetreff: Sportbefreiung\nSehr geehrte Frau Beispiel, meine Tochter Rosa Muster, Klasse 9c, kann nicht am Sport teilnehmen.'); assert.match(x.pfad, /^5 Privat\/Rosa Muster\/Schule und Arbeit\//);
  x = leg(a, 'Oberschule Musterstadt\nZeugnis\nEmil Muster\nKlasse 10\n12.07.2012\nMathematik gut'); assert.match(x.pfad, /^5 Privat\/Emil Muster\/Schule und Arbeit\/Zeugnisse\//);
  x = leg(a, 'Verwaltung Nord GmbH\nRosa Muster\nUferweg 18\n01.03.2026\nWEG Uferweg 18, Einladung zur Eigentümerversammlung, Hausgeld'); assert.match(x.pfad, /^5 Privat\/Rosa Muster\/Eigentumswohnung Seedorf\/Hausverwaltung\//);
  x = leg(a, 'Rentenstelle Beispiel\n01.07.2023\nRentenanpassung zum 01.07.2023, neuer Betrag', null, { vonOrdner: 'Privat/Familie/Emil', quelle: 'scan.pdf' }); assert.match(x.pfad, /^5 Privat\/Emil Muster\//);
});

test('Ämter: jedes Amt hat seinen Ordner, Bescheide für sich, Verträge und Kündigungen getrennt', () => {
  const a = bau(); a.familieEinlesen({ format: 'papierkontor-familie', erstellt: '2026-03-01', aemter: [{ name: 'Finanzamt Musterstadt 1', woran: ['0341 000 77', '111/222/33333'] }] }); const an = 'Hausservice Muster\nAhornallee 1\n04109 Musterstadt\n';
  let x = leg(a, 'Stadt Musterstadt\nStadtkämmerei\n' + an + '26.02.2025\nBescheid über Gewerbesteuer für 2023\nFestgesetzt werden 100,00 EUR'); assert.match(x.pfad, /^2 Firma\/Stadt Musterstadt Gewerbesteuer\/Bescheide\//);
  x = leg(a, 'Finanzamt\nTelefon 0341 000 77\n' + an + '26.02.2025\nSteuernummer 111 / 222 / 33333\nBescheid für 2023 über Umsatzsteuer'); assert.match(x.pfad, /^2 Firma\/Finanzamt Musterstadt 1\/Bescheide\//, x.pfad);
  x = leg(a, 'Deutsche Rentenversicherung Mitte\n' + an + '13.03.2024\nBetriebsprüfung nach § 28p SGB IV\nSehr geehrte Damen und Herren, wir prüfen.'); assert.match(x.pfad, /^2 Firma\/Deutsche Rentenversicherung\//);
  x = leg(a, 'Vertragsangebot über Hausdienstleistungen\nzwischen\nWEG Lindenstraße 5\n04109 Leipzig\nAuftraggeber\nund Hausservice Muster, Auftragnehmer\nObjekt: Lindenstraße 5, 04109 Leipzig\n01.02.2024\n§ 2 Vergütung\n§ 5 Kündigung: drei Monate'); assert.match(x.pfad, /\/Verträge\/Lindenstraße 5\//); assert.notEqual(x.art, 'Kündigung');
  x = leg(a, 'Hausservice Muster\n01.02.2024\nVersicherung Beispiel AG\nKündigung des Vertrags 4711\nHiermit kündigen wir den Vertrag.'); assert.match(x.pfad, /^2 Firma\/Kündigungen\//);
});

test('Zwei Schritte: nur Themen des Bereichs, falscher Bereich wird noch einmal gefragt, Art und Thema passen zusammen', async () => {
  const E = VS.schemaWahl('Firma').properties.thema.enum; assert.ok(E.includes('Firma: Gewerbesteuer') && E.includes(VS.ANDERS) && !E.some(x => /^Privat/.test(x))); assert.equal(VS.stimmig({ art: 'Kündigung', thema: 'Betrieb: Verträge', sicher: 'hoch' }).thema, 'Betrieb: Kündigungen'); assert.equal(VS.stimmig({ art: 'Rechnung', thema: 'Betrieb: Technik' }).thema, 'Firma: Rechnung oder Beleg'); assert.equal(VS.stimmig({ art: 'Vertrag', thema: 'Firma: Kündigungen' }).thema, 'Firma: Andere Verträge');
  const antworten = [{ kurz: 'Zeugnis', bereich: 'Firma', art: 'Bescheinigung' }, { thema: VS.ANDERS, fundstelle: '', sicher: 'niedrig' }, { thema: 'Privat: Schule und Arbeit', fundstelle: 'Zeugnis der Klasse 9', sicher: 'hoch' }]; let n = 0; const s = http.createServer((a, b) => { if (a.url.endsWith('tags')) return b.end(JSON.stringify({ models: [{ name: 'ministral-3:8b' }] })); a.resume().on('end', () => b.end(JSON.stringify({ message: { content: JSON.stringify(antworten[n++]) } }))); }).listen(0, '127.0.0.1'); await new Promise(r => s.on('listening', r)); process.env.PAPIERKONTOR_KI_URL = 'http://127.0.0.1:' + s.address().port;
  const r = await req('../src/main/mistral.js').fragen('Oberschule Muster\nZeugnis der Klasse 9 für Tom Muster und noch mehr Text dazu, damit es lang genug ist'); s.close(); delete process.env.PAPIERKONTOR_KI_URL; assert.equal(n, 3); assert.equal(r.thema, 'Privat: Schule und Arbeit'); assert.equal(r.kurz, 'Zeugnis');
});

test('Abmahnung an einen Mieter ist kein Vertrag', () => {
  const x = leg(bau(), 'Paula Beispiel\nLindenstraße 5\n04109 Leipzig\n17.11.2023\nBetreff: Abmahnung und Ankündigung der Kündigung\nSehr geehrter Herr Mieter, Sie haben ohne Zustimmung untervermietet. Der Mietvertrag verbietet das.', 'Abmahnung', { ordner: 'Verträge' }); assert.doesNotMatch(x.pfad, /\/Verträge\//);
});

test('Neuer Auftrag: Was mit dem alten gelesen wurde und unklar blieb, kommt noch einmal dran', () => {
  const a = bau(), x = leg(a, 'Grüße aus dem Werkstoffhof, Lieferung Estrichbeton Sandkörnung'); a.nachgelesen(x.id, { modell: VS.putzen({ thema: 'Unbekannt' }) }); assert.ok(!a.nachlesbar().includes(x.id)); a.nachgelesen(x.id, { modell: { v: 2, sicher: 'niedrig', schlagworte: [] } }); const y = a.akte(x.id, true); assert.equal(y.auftrag, VS.AUFTRAG);
});

test('Spanisch wird erkannt, Deutsch mit spanischer Anschrift nicht', () => { assert.ok(VS.spanisch('Minuta de honorarios\nCliente: Max Muster\nConcepto: presentación del modelo 210, renta de no residentes')); assert.ok(!VS.spanisch('Sehr geehrter Herr Muster, die Wohnung in der Calle de la Luna, Playa de las Flores, ist für Sie reserviert und wir freuen uns.')); });

test('Kein Buchstabensalat ans Sprachmodell; Name und Bild helfen, wo der Text nichts sagt', async () => {
  const a = bau(), SALAT = 'EN N S ug SS la XR de OO SM no el WQN ESSEN su UI SEES una KA SR GG DS ZZ RD NN RM PQ ss kk';
  assert.ok(!VS.spanisch(SALAT)); let gefragt = 0;
  const lege = (alt, ordner, mehr = {}) => a.ablegen({ inhalt: Buffer.from('%PDF ' + alt + ordner), text: SALAT, quelle: alt + '.pdf', vonOrdner: ordner, sicher: 24, ...mehr }).akte;
  assert.match(lege('Transporter', 'Firma/Fahrzeugscheine').pfad, /^2 Firma\/Fahrzeuge\/Transporter\.pdf$/); assert.match(lege('Skizze', 'Objekte/Grundriss').pfad, /^7 Bilder\/Grundrisse\//); assert.match(lege('IMG_1', 'Sachen', { gesehen: 'Tiere' }).pfad, /^7 Bilder\/Tiere\//); assert.match(lege('IMG_2', 'Sachen', { gesehen: 'Papiere' }).pfad, /^6 Zu klären\//);
  const x = lege('IMG_3', 'Sachen'); const W = werk(a, { lesen: LESEN, modell: async () => { gefragt++; return M('Spanien: Rathaus', 'EN N S ug'); } }); await W.nachlesen(x.id); assert.equal(gefragt, 0); assert.ok(!a.akte(x.id, true).modell);
});

test('Musterpapiere: einmal gezeigt, für immer gemerkt, Ähnliches geht mit, Vergessen macht es rückgängig', () => {
  const a = bau(), brief = i => `Stadtwerke Beispielstadt\nKundenservice Abteilung Fernwärme\nMax Muster\nAhornallee 1\n0${i}.03.2026\nMitteilung zur Umstellung der Hausanschlussstation\nSehr geehrter Herr Muster, die Fernwärmeleitung in Ihrer Straße wird erneuert. Vorgang ${i}77. Kundenservice Fernwärme Hausanschlussstation`;
  const x = leg(a, brief(1), 's1'), y = leg(a, brief(2), 's2'), z = leg(a, 'Tierarztpraxis Beispiel\nMax Muster\n04.03.2026\nImpfung der Katze Mimi, bitte Termin vereinbaren. Sehr geehrter Herr Muster', 's3');
  const vor = a.akte(y.id).pfad, r = a.musterMerken(x.id, { thema: 'Privat: Wohnen', von: 'Stadtwerke Beispielstadt' }); assert.equal(r.treffer, 1); for (const i of [x.id, y.id]) assert.match(a.akte(i).pfad, /^5 Privat\/[^/]+\/Wohnen\//); assert.doesNotMatch(a.akte(z.id).pfad, /Wohnen/);
  const b = archiv(a.wurzel); assert.equal(b.musterListe().length, 1); assert.equal(b.musterListe()[0].treffer, 1); const neu = b.ablegen({ inhalt: Buffer.from('%PDF neu'), text: brief(5), quelle: 's5.pdf' }).akte; assert.match(neu.pfad, /^5 Privat\/[^/]+\/Wohnen\//); assert.equal(neu.zweifel.length, 0); assert.ok(!b.nachlesbar().includes(neu.id));
  assert.throws(() => b.musterMerken(x.id, { thema: 'Quatsch' }), /wohin/); assert.equal(b.musterWeg(b.musterListe()[0].id), 3); assert.equal(b.akte(y.id).pfad, vor); assert.equal(b.musterListe().length, 0);
});

test('Platz wählen: ein Feld genügt, der Steuerberater hat einen eigenen Ordner, von Hand Eingetragenes bleibt', () => {
  const a = bau(), x = leg(a, 'Kanzlei Beispiel Steuerberatung\nHausservice Muster\nRückfragen zur Finanzbuchhaltung November\nFehlende Belege: Tankstelle 45,10', 'zettel');
  assert.match(a.akte(x.id).pfad, /^2 Firma\/Steuerberater\//); assert.equal(a.akte(x.id).art, 'Rückfrage');
  const y = leg(a, 'Liste ohne Kopf\nMaterial Schrauben Dübel Farbe Pinsel Eimer Leiter Handschuhe', 'liste'); const r = a.aendern(y.id, { thema: 'Firma: Steuerberater', absender: 'Kanzlei Beispiel', datum: '2026-11-05', art: 'Offene Posten', welt: '', bereich: '' });
  assert.match(r.akte.pfad, /^2 Firma\/Steuerberater\/2026-11-05 Kanzlei Beispiel Offene Posten/); assert.equal(r.akte.zweifel.length, 0);
  const m = a.musterMerken(y.id, { thema: 'Firma: Steuerberater', von: 'Kanzlei Beispiel' }); assert.equal(m.akte.datum, '2026-11-05'); assert.equal(m.akte.art, 'Offene Posten'); assert.throws(() => a.aendern(y.id, { thema: 'Eigene Wohnung: Mieter' }), /Wohnung/); assert.equal(a.akte(y.id).datum, '2026-11-05');
  const k = leg(a, 'Unleserliche Zahlen Kolonne Saldo Übertrag Betrag Wertstellung', 'konto'); assert.match(a.aendern(k.id, { thema: 'Firma: Kontoauszüge', absender: 'Bank Beispiel', datum: '2009-04-02' }).akte.pfad, /^2 Firma\/Buchhaltung 2009\/04 April\/Kontoauszüge\//); assert.match(a.aendern(k.id, { thema: 'Privat: Kontoauszüge', absender: 'Bank Beispiel', datum: '' }).akte.pfad, /^5 Privat\/[^/]+\/Bank\/Kontoauszüge\/ohne Datum/);
});
