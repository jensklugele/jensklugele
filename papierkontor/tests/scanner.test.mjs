/* Scanner-Teil gegen einen nachgebauten Brother. Die Fähigkeiten sind die echten des MFC-L3740CDW, Seriennummer und Namen entfernt. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../src/scanner/escl.js'), CAP = fs.readFileSync(new URL('./brother-l3740.xml', import.meta.url), 'utf8');
function geraet({ seiten = 3, adf = 'ScannerAdfLoaded', bruch = 0, pause = 0 } = {}) {
  const g = { auftraege: [], geloescht: 0, n: 0, pause };
  g.srv = http.createServer((a, b) => {
    const antwort = (c, t = '', k = {}) => { b.writeHead(c, k); b.end(t); };
    if (a.url.endsWith('Capabilities')) return antwort(200, CAP);
    if (a.url.endsWith('Status')) return antwort(200, `<scan:ScannerStatus xmlns:scan="s" xmlns:pwg="p"><pwg:State>Idle</pwg:State><scan:AdfState>${adf}</scan:AdfState></scan:ScannerStatus>`);
    if (a.method === 'POST') { let d = ''; a.on('data', x => d += x); a.on('end', () => { g.auftraege.push(d); g.n = 0; antwort(201, '', { location: 'http://BRWTEST.local./eSCL/ScanJobs/7' }); }); return; }
    if (a.method === 'DELETE') { g.geloescht++; return antwort(200); }
    if (a.url === '/eSCL/ScanJobs/7/NextDocument') { if (g.pause-- > 0) return antwort(503); if (bruch && g.n + 1 === bruch) return antwort(500); return ++g.n > seiten ? antwort(404) : antwort(200, Buffer.from('bild' + g.n)); }
    antwort(404);
  });
  return new Promise(r => g.srv.listen(0, '127.0.0.1', () => { g.s = S.scanner('127.0.0.1:' + g.srv.address().port); r(g); }));
}
test('Der echte Brother: Einzug mit 50 Blatt, aber nur einseitig', () => {
  const f = S.faehigkeitenLesen(CAP);
  assert.equal(f.name, 'Brother MFC-L3740CDW series'); assert.equal(f.blatt, 50); assert.equal(f.beidseitig, false); assert.equal(f.leereWeg, true);
  assert.deepEqual(f.einzug.dpi, [100, 200, 300, 600]); assert.ok(f.glas);
});
test('Stapel: alle Seiten kommen, der Auftrag stimmt, danach wird aufgeräumt', async () => {
  const g = await geraet({ pause: 1 }); const nr = [];
  const r = await g.s.scannen({ seite: (_b, n) => nr.push(n) });
  assert.deepEqual(r.bilder.map(String), ['bild1', 'bild2', 'bild3']); assert.deepEqual(nr, [1, 2, 3]); assert.equal(r.quelle, 'einzug');
  assert.match(g.auftraege[0], /<pwg:InputSource>Feeder</); assert.match(g.auftraege[0], /<scan:XResolution>300</); assert.match(g.auftraege[0], /<pwg:Height>3508</); assert.equal(g.geloescht, 1); g.srv.close();
});
test('Kein Papier im Einzug: das Glas wird genommen, genau eine Seite', async () => {
  const g = await geraet({ adf: 'ScannerAdfEmpty' }); const r = await g.s.scannen(); assert.equal(r.quelle, 'glas'); assert.equal(r.bilder.length, 1); assert.match(g.auftraege[0], /Platen/); assert.match(g.auftraege[0], /<pwg:Height>3507</);
  await assert.rejects(g.s.scannen({ quelle: 'einzug' }), /kein Papier/); g.srv.close();
});
test('Papierstau und Abbruch: klare Meldung, gelesene Seiten bleiben erhalten', async () => {
  const a = await geraet({ adf: 'ScannerAdfJam' }); await assert.rejects(a.s.scannen(), /klemmt/); a.srv.close();
  const g = await geraet({ bruch: 3 }); await assert.rejects(g.s.scannen(), (e) => e.bilder.length === 2 && /nach Seite 2/.test(e.message)); assert.equal(g.geloescht, 1); g.srv.close();
});
test('Beidseitig in zwei Durchgängen: richtige Reihenfolge, bei fehlender Seite wird nicht geraten', () => {
  assert.deepEqual(S.verschraenken(['1v', '2v', '3v'], ['3r', '2r', '1r']), ['1v', '1r', '2v', '2r', '3v', '3r']); assert.throws(() => S.verschraenken(['1v', '2v'], ['1r']), /noch einmal/);
});
test('Nur Geräte im eigenen Netz', async () => {
  for (const h of ['192.168.1.60', '10.0.0.4', 'BRW123.local', '172.20.1.1']) assert.ok(S.eigenesNetz(h), h);
  for (const h of ['8.8.8.8', 'example.com', '192.168.1.999', '172.32.0.1', '192.168.1.1.evil.example']) assert.ok(!S.eigenesNetz(h), h);
  await assert.rejects(S.scanner('example.com').faehigkeiten(), /eigenen Netz/);
});
