/* Anbieter mit eigenem Ordner: Tankkarte, Handy, Strom, Einkauf. Alle Papiere sind erfunden. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), { archiv } = R('../src/main/archiv.js'), AN = R('../src/sortieren/anbieter.js'), E = R('../src/sortieren/erkennen.js');
const pdf = t => Buffer.from('%PDF-1.4 ' + t), liste = { format: 'papierkontor-familie', erstellt: '2026-01-01', wohnungen: [{ name: 'Seedorf, Am Birkenhain 7', einheit: '3', nutzung: 'vermietet' }, { name: 'Haus am Meer', land: 'ES', nutzung: 'ferien', woran: ['calle ejemplo'] }], anbieter: [{ name: 'DKV', welt: 'Firma', woran: ['4711000815'] }, { name: 'O2', firmaNr: ['600111'], privatNr: ['600222'] }, { name: 'Vattenfall', welt: 'Privat', person: 'Familie' }, { name: 'Kanzlei Beispiel', ordner: 'Steuerberater', welt: 'Firma', nur: ['nur über den Eingangsordner'] }] };
const bau = () => { const a = archiv(fs.mkdtempSync(path.join(os.tmpdir(), 'pka-'))); a.ich(['Max Muster']); a.leute({ firma: ['Hausservice Muster, Ahornallee 1'] }); a.familieEinlesen(liste); return a; };
let nr = 0; const leg = (a, text, quelle = 'x.pdf', vonOrdner = null) => a.ablegen({ inhalt: pdf(text + ++nr), text, quelle, vonOrdner }).akte, ordner = x => x.pfad.split('/').slice(0, -1).join('/');
const tank = (n, titel, rest) => `DKV EURO SERVICE GmbH + Co. KG\nMax Muster\nHausservice Muster\nAhornallee 1\nKundennummer: 4711000815\nRechnungsnummer: 26/${n}\nRechnungsdatum: 30.04.2026\n${titel}\n${rest}\nGesamtsumme 119,00 EUR`;

test('Die Tankrechnung steht auf meinen Namen und ist trotzdem keine Einnahme', () => {
  const a = bau(), x = leg(a, tank('100001', 'E-RECHNUNG', 'Diesel 50 Liter')); assert.equal(ordner(x), '2 Firma/DKV Tankkarte/2026'); assert.match(x.absender, /^DKV/); assert.equal(x.vonMir, false); assert.equal(x.beleg, true); assert.equal(x.art, 'Rechnung');
});
test('Zusammenstellung und Lastschriftankündigung sind keine zweite Rechnung', () => {
  const a = bau(), z = leg(a, tank('100002', 'E-ZUSAMMENSTELLUNG', 'Gilt nicht als Umsatzsteuererstattungsbeleg und berechtigt nicht zum Vorsteuerabzug')), l = leg(a, 'DKV EURO SERVICE GmbH + Co. KG\nMax Muster   Lastschriftankündigung\nHausservice Muster\nDatum: 10.05.2026\nIhr Konto bei uns: 4711000815\nSehr geehrte Damen und Herren, die Forderung ziehen wir ein.\nRechnungsnr. 100001');
  for (const x of [z, l]) { assert.equal(ordner(x), '2 Firma/DKV Tankkarte/2026'); assert.equal(x.beleg, false); assert.equal(x.art, 'Schreiben'); }
});
test('Zwei Handyverträge beim selben Anbieter: die Nummer trennt privat und geschäftlich', () => {
  const a = bau(), t = n => `Telefónica Germany GmbH & Co. OHG\nMax Muster\nAhornallee 1\nRechnung\nKundennummer: ${n}\nRechnungsdatum: 03.02.2026\nBetrag 29,99 EUR`; assert.equal(ordner(leg(a, t('600111'))), '2 Firma/O2 Handy und Internet/2026'); assert.match(ordner(leg(a, t('600222'))), /^5 Privat\/[^/]+\/O2 Handy und Internet\/2026$/);
});
test('Meine Kündigung an den Anbieter bleibt mein Schreiben, und PayPal im Kontoauszug ist nur eine Buchung', () => {
  assert.equal(AN.anMich('Hausservice Muster\nan Vodafone GmbH\nKundennummer 12345\nKündigung', 'Kündigung', []), false); assert.equal(AN.anbieterVon({ art: 'Kontoauszug', absender: 'Sparkasse Musterstadt' }, 'Sparkasse Musterstadt\nPayPal Europe 12,00', []), null); assert.equal(AN.anbieterVon({ art: 'Schreiben', absender: 'Autohaus Ottomann' }, 'Autohaus Ottomann', []), null);
});
test('Ein Ordner „Post von …“ im Eingang entscheidet, auch ohne Briefkopf, und das Datum vorn im Namen gilt', () => {
  const a = bau(), x = leg(a, 'Konto 1200 Bank Klärung Betrag 12,00 Gegenkonto 1590 bitte Beleg nachreichen für diese Buchung danke sehr', '2026-03-05 Rückfrage.pdf', 'Mails/Post von Kanzlei Beispiel'); assert.equal(ordner(x), '2 Firma/Steuerberater/2026'); assert.equal(x.datum, '2026-03-05'); assert.deepEqual(x.zweifel, []); a.neuErkennen(true); assert.equal(ordner(a.akte(x.id)), '2 Firma/Steuerberater/2026');
});
test('Strom für die vermietete Wohnung gehört zur Wohnung, egal wohin die Rechnung ging', () => {
  const a = bau(), x = leg(a, 'Beispiel Energie AG\nKunde: Max Muster\nLieferstelle: Am Birkenhain 7, 01234 Seedorf\nRechnungsnummer: B 1001\nDatum: 26.04.2026\nIhre Schlussrechnung Strom 40,00 EUR'); assert.match(ordner(x), /^4 Eigene Wohnungen\/Seedorf/);
  const y = leg(a, 'Beispiel Energie AG\nKunde: Max Muster\nLieferstelle: Am Birkenhain 71, 01234 Seedorf\nRechnungsnummer: B 1002\nDatum: 26.04.2026\nIhre Schlussrechnung Strom 40,00 EUR'); assert.doesNotMatch(ordner(y), /^4 /);
});
test('Spanische Urkunden: ausgeschriebenes Datum, kurzes Datum, Urkunde zum Kauf', () => {
  const T = s => E.erkennen(s, { ich: ['Max Muster'] }).datum; assert.equal(T('ESCRITURA DE DONACIÓN\nEn Playa Ejemplo, a once de julio de dos mil diecinueve. Nacido 12.10.1970'), '2019-07-11'); assert.equal(T('ACTA a treinta y uno de marzo de dos mil veintidós'), '2022-03-31'); assert.equal(T('FACTURA\nFecha 03/03/25\nTotal 104,00'), '2025-03-03');
  const a = bau(), x = leg(a, '«ESCRITURA DE COMPRAVENTA» NÚMERO MIL. En Playa Ejemplo, a once de julio de dos mil diecinueve, el señor de la vivienda con fecha y por la comunidad de propietarios para el cliente que no comparece en la calle'); assert.equal(ordner(x), '4 Eigene Wohnungen/Haus am Meer/Kauf und Grundbuch');
});
test('Für die eigenen Anbieter stehen die Ordner schon bereit', () => { const a = bau(); a.neuErkennen(); assert.ok(fs.existsSync(path.join(a.ablageort, '1 Firma', 'Fahrzeuge', 'DKV Tankkarte')) || fs.existsSync(path.join(a.ablageort, '1 Firma', 'Fahrzeuge', 'DKV'))); assert.ok(fs.existsSync(path.join(a.ablageort, '3 Privat', 'Familie', 'Gemeinsam', 'Vattenfall'))); });
