'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, Menu } = require('electron');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
if (app.isPackaged) for (const k of Object.keys(process.env)) if (/^PAPIERKONTOR_/.test(k)) delete process.env[k];
const { archiv, umziehen, wolke } = require('./archiv'), { werk } = require('./werk'), { scanner, verschraenken, eigenesNetz } = require('../scanner/escl'), { finden } = require('./suchen'), MISTRAL = require('./mistral'), LESEN = require('./lesen'), { BEREICHE } = require('../sortieren/welt');

const einstDatei = () => path.join(app.getPath('userData'), 'einstellungen.json');
const einst = () => { try { return JSON.parse(fs.readFileSync(einstDatei(), 'utf8')); } catch { return {}; } };
function merken(p) { const n = { ...einst(), ...p }; fs.mkdirSync(path.dirname(einstDatei()), { recursive: true }); fs.writeFileSync(einstDatei() + '.neu', JSON.stringify(n, null, 2)); fs.renameSync(einstDatei() + '.neu', einstDatei()); return n; }

let fenster = null, A = null, W = null, beschaeftigt = false, scan = null, abbruch = null;
const melden = (k, d) => { if (fenster && !fenster.isDestroyed()) fenster.webContents.send(k, d); };

/* PDFs ohne Text macht das Fenster zu Bildern, dort ist Chrome dafür zuständig */
const raster = new Map();
function rastern(bytes) { return new Promise((ja, nein) => { if (!fenster || fenster.isDestroyed()) return nein(new Error('Das Fenster ist zu.')); const id = crypto.randomUUID(), uhr = setTimeout(() => { raster.delete(id); nein(new Error('Das PDF ließ sich nicht in Bilder umwandeln.')); }, 300000); raster.set(id, { ja, nein, uhr }); melden('raster', { id, bytes }); }); }

/* Der Vorschlag liegt nie in einer Cloud. Unter Windows zeigt „Dokumente“ oft auf OneDrive, dann nehmen wir den Benutzerordner. */
const vorschlag = () => { const d = path.join(app.getPath('documents'), 'Papierkontor'); return wolke(d) ? path.join(app.getPath('home'), 'Papierkontor') : d; };
let umsortiert = 0;
function oeffnen(ordner) { A = archiv(ordner); try { umsortiert = A.neuErkennen(); } catch (e) { umsortiert = 0; console.error('Neu sortieren', e.message); } W = werk(A, { rastern, modell: MISTRAL.fragen, melde: (s) => melden('stand', s) }); merken({ ordner: A.wurzel }); gerettetes(); setTimeout(eingangSehen, 800); }
async function eingangSehen() {
  if (!A || beschaeftigt || scan) return; if (!fs.existsSync(A.eingang) || !A.wartend().length) return;
  beschaeftigt = true; try { const r = await W.eingang(); if (r.fehler.length) { melden('fehler', r.fehler); } if (r.fertig) melden('neu'); } catch (e) { melden('fehler', [{ datei: 'Eingang', grund: e.message }]); } finally { beschaeftigt = false; melden('stand', { schritt: 'ruhe' }); }
}
/* Jede gescannte Seite liegt sofort auf der Platte. Geht das Programm mitten im Scannen aus, sind sie beim nächsten Start noch da. */
const scanOrdner = () => path.join(A.wurzel, '.papierkontor', 'scan');
async function gerettetes() {
  try { const o = scanOrdner(); if (!fs.existsSync(o)) return; const L = fs.readdirSync(o).filter(n => /^[vh]\d{4}\.jpg$/.test(n)).sort(); if (!L.length) return;
    scan = { vorn: L.filter(n => n[0] === 'v').map(n => fs.readFileSync(path.join(o, n))), hinten: [], gerettet: true }; if (!scan.vorn.length) { scan = null; return; } melden('scan', { zustand: 'gelesen', vorn: scan.vorn.length, gerettet: true }); } catch { scan = null; }
}
const scanWeg = () => { scan = null; if (A) fs.rmSync(scanOrdner(), { recursive: true, force: true }); };

async function scannen({ seite = 'vorn', quelle = null } = {}) {
  const adr = einst().scanner; if (!adr) throw new Error('Es ist noch kein Scanner eingerichtet.'); if (beschaeftigt) throw new Error('Papierkontor arbeitet gerade. Bitte einen Moment.');
  if (seite === 'hinten' && !(scan && scan.vorn.length)) throw new Error('Bitte zuerst die Vorderseiten scannen.');
  if (seite === 'vorn') scanWeg(); const S = scan || { vorn: [], hinten: [] }; if (seite === 'hinten') S.hinten = []; const o = scanOrdner(), k = seite === 'hinten' ? 'h' : 'v'; fs.mkdirSync(o, { recursive: true });
  for (const n of fs.readdirSync(o)) if (n[0] === k) fs.unlinkSync(path.join(o, n));
  beschaeftigt = true; abbruch = new AbortController(); melden('scan', { zustand: 'laeuft', seite, nr: 0 }); let r;
  const sch = scanner(adr), nimm = (b, nr) => { fs.writeFileSync(path.join(o, k + String(nr).padStart(4, '0') + '.jpg'), b); S[seite].push(b); scan = S; melden('scan', { zustand: 'laeuft', seite, nr }); };
  try { r = await sch.scannen({ quelle: seite === 'hinten' ? 'einzug' : quelle, dpi: 300, farbe: einst().farbe !== false, abbruch: abbruch.signal, seite: nimm }); }
  catch (e) { if (seite === 'vorn' && !S.vorn.length) scanWeg(); melden('scan', S.vorn.length ? { zustand: 'gelesen', vorn: S.vorn.length, fehler: e.message } : { zustand: 'aus' }); throw e; }
  finally { beschaeftigt = false; abbruch = null; }
  if (r.quelle === 'glas') return fertig(); if (r.beidseitig) { S.beidseitig = true; return fertig(); }
  if (seite === 'hinten') { if (S.hinten.length !== S.vorn.length) { melden('scan', { zustand: 'gelesen', vorn: S.vorn.length, fehler: `Vorn waren es ${S.vorn.length} Seiten, hinten ${S.hinten.length}. Da sind Blätter zusammen eingezogen worden. Bitte die Rückseiten noch einmal einlegen.` }); return { offen: true }; } return fertig(); }
  melden('scan', { zustand: 'gelesen', vorn: S.vorn.length }); return { offen: true };
}
async function fertig() {
  if (!scan) throw new Error('Es liegt kein Scan bereit.'); if (beschaeftigt) throw new Error('Papierkontor arbeitet gerade. Bitte einen Moment.'); const S = scan, v = S.vorn.map(b => ({ bild: b, dpi: 300 })), h = S.hinten.map(b => ({ bild: b, dpi: 300, hinten: true }));
  const L = S.beidseitig ? v.map((x, i) => ({ ...x, hinten: i % 2 === 1 })) : h.length ? verschraenken(v, h) : v; beschaeftigt = true; melden('scan', { zustand: 'ablegen' });
  try { const r = await W.scan(L); scanWeg(); melden('scan', { zustand: 'aus' }); melden('neu'); return { abgelegt: r.abgelegt.length, doppelt: r.abgelegt.filter(x => x.doppelt).length, leer: r.leer }; }
  catch (e) { melden('scan', { zustand: 'gelesen', vorn: S.vorn.length, fehler: e.message }); throw e; } finally { beschaeftigt = false; }
}

function ipc() {
  const h = (n, f) => ipcMain.handle(n, (e, ...a) => { if (e.senderFrame !== fenster.webContents.mainFrame) throw new Error('Nicht erlaubt'); return f(...a); });
  const da = () => { if (!A) throw new Error('Bitte zuerst einen Ordner wählen.'); return A; };
  h('start', async () => ({ ordner: A && A.wurzel, vorschlag: vorschlag(), wolke: A && wolke(A.wurzel), umsortiert, scanner: einst().scanner || null, scannerName: einst().scannerName || null, farbe: einst().farbe !== false, zahlen: A && A.zahlen(), ich: A && A.ich(), leute: A && A.leute(), bereiche: BEREICHE, version: app.getVersion(), mistral: await MISTRAL.bereit(), scan: scan && { zustand: 'gelesen', vorn: scan.vorn.length, gerettet: scan.gerettet } }));
  h('ordner', async (nimm) => { let p = nimm ? vorschlag() : null; if (!p) { const r = await dialog.showOpenDialog(fenster, { title: 'Wo sollen deine Papiere liegen?', properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; p = r.filePaths[0]; if (!fs.existsSync(path.join(p, '.papierkontor')) && fs.readdirSync(p).length) p = path.join(p, 'Papierkontor'); } if (beschaeftigt || scan) throw new Error('Bitte erst den laufenden Vorgang abschließen.'); oeffnen(p); return A.wurzel; });
  /* Umzug auf den eigenen Rechner: erst kopieren und vergleichen, dann den alten Ordner leeren */
  h('umziehen', async (wahl) => {
    const alt = da().wurzel; if (beschaeftigt || scan) throw new Error('Bitte erst den laufenden Vorgang abschließen.'); let ziel = path.join(app.getPath('home'), 'Papierkontor');
    if (wahl) { const r = await dialog.showOpenDialog(fenster, { title: 'Wohin sollen deine Papiere umziehen?', properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; ziel = path.join(r.filePaths[0], 'Papierkontor'); }
    if (wolke(ziel)) throw new Error('Dieser Ordner liegt auch in ' + wolke(ziel) + '. Bitte einen anderen wählen.'); if (beschaeftigt || scan) throw new Error('Bitte erst den laufenden Vorgang abschließen.');
    beschaeftigt = true; try { const r = umziehen(alt, ziel); oeffnen(ziel); return r; } finally { beschaeftigt = false; }
  });
  h('zahlen', () => ({ ...da().zahlen(), wartend: A.wartend().length })); h('eine', (id) => da().akte(id)); h('suchen', (q, w) => da().suchen(String(q || ''), { klaeren: !!(w && w.klaeren), monat: w && w.monat || null })); h('absender', () => da().absender()); h('ich', (l) => da().ich(Array.isArray(l) ? l : null));
  h('personen', () => da().personen()); h('leute', (l) => { if (beschaeftigt) throw new Error('Papierkontor arbeitet gerade. Bitte einen Moment.'); if (Array.isArray(l.ich)) da().ich(l.ich); da().leute(l); return A.neuErkennen(true); });
  h('aendern', (id, w) => da().aendern(id, w)); h('zurueck', (id) => { da().zuruecknehmen(id); return true; }); h('zeigen', (id) => shell.showItemInFolder(da().pfad(id))); h('auf', async (id) => { const f = await shell.openPath(da().pfad(id)); if (f) throw new Error(f); });
  h('eingangAuf', () => shell.openPath(da().eingang)); h('ablageAuf', () => shell.openPath(da().ablageort));
  h('dateien', async () => { const r = await dialog.showOpenDialog(fenster, { title: 'Dateien in den Eingang legen', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Papiere', extensions: ['pdf', 'jpg', 'jpeg', 'png'] }] }); return r.canceled ? 0 : hinein(r.filePaths); });
  /* Hereingezogene Dateien werden kopiert, das Original bleibt, wo es ist */
  const hinein = (L) => { let n = 0; const kopie = (p, o, t) => { const s = fs.statSync(p); if (s.isDirectory()) { if (t < 8 && !path.resolve(da().wurzel + path.sep).startsWith(path.resolve(p) + path.sep)) for (const x of fs.readdirSync(p)) if (!x.startsWith('.')) kopie(path.join(p, x), path.join(o, path.basename(p)), t + 1); return; } if (!/\.(pdf|jpe?g|png)$/i.test(p)) return; fs.mkdirSync(o, { recursive: true }); let z = path.join(o, path.basename(p)); for (let i = 2; fs.existsSync(z); i++) z = path.join(o, `${path.parse(p).name} (${i})${path.extname(p)}`); fs.copyFileSync(p, z); n++; }; for (const p of L) kopie(String(p), da().eingang, 0); setTimeout(eingangSehen, 100); return n; };
  h('hinein', (L) => hinein((L || []).slice(0, 5000)));
  h('monate', () => da().monate()); h('paket', async (m) => { const r = await dialog.showOpenDialog(fenster, { title: 'Wohin mit den Belegen?', properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; const p = da().monatspaket(m, r.filePaths[0]); shell.openPath(p.ordner); return p; });
  h('scanFinden', () => finden({ melde: (x) => melden('suche', x) })); h('scanWahl', async (a) => { a = String(a || '').trim(); if (!eigenesNetz(a)) throw new Error('Bitte die Adresse des Scanners im eigenen Netz eintragen, zum Beispiel 192.168.1.20.'); const f = await scanner(a).faehigkeiten(); merken({ scanner: a, scannerName: f.name }); return f; });
  h('scanStand', () => scanner(einst().scanner).stand()); h('scannen', scannen); h('scanFertig', fertig); h('scanAbbruch', () => { if (abbruch) abbruch.abort(); return true; }); h('scanVerwerfen', () => { if (beschaeftigt) throw new Error('Bitte erst abbrechen.'); scanWeg(); melden('scan', { zustand: 'aus' }); return true; }); h('farbe', (f) => { merken({ farbe: !!f }); return !!f; });
  ipcMain.on('rasterFertig', (_e, { id, bilder, fehler }) => { const r = raster.get(id); if (!r) return; raster.delete(id); clearTimeout(r.uhr); if (fehler) r.nein(new Error(fehler)); else r.ja(bilder.map(b => Buffer.from(b))); });
}

protocol.registerSchemesAsPrivileged([{ scheme: 'papier', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const ARTEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.png': 'image/png' };
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-src papier://akte; base-uri 'none'; form-action 'none'";
function geschirr() {
  const R = path.join(__dirname, '..', 'renderer'), P = path.dirname(require.resolve('pdfjs-dist/package.json'));
  protocol.handle('papier', async (q) => {
    const u = new URL(q.url), fehlt = () => new Response('Nicht gefunden', { status: 404 });
    if (u.host === 'akte') { try { return new Response(fs.readFileSync(A.pfad(u.pathname.slice(1).replace(/\.pdf$/, ''))), { headers: { 'content-type': 'application/pdf', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } }); } catch { return fehlt(); } }
    if (u.host !== 'app') return fehlt(); let rel; try { rel = decodeURIComponent(u.pathname).slice(1) || 'index.html'; } catch { return fehlt(); }
    const w = rel.startsWith('pdfjs/') ? P : R, p = path.resolve(w, rel.replace(/^pdfjs\//, '')); if (!p.startsWith(w + path.sep)) return fehlt();
    try { return new Response(fs.readFileSync(p), { headers: { 'content-type': ARTEN[path.extname(p)] || 'application/octet-stream', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff' } }); } catch { return fehlt(); }
  });
}
function fensterAuf() {
  fenster = new BrowserWindow({ width: 1320, height: 860, minWidth: 760, minHeight: 560, title: 'Papierkontor', backgroundColor: '#0b0711', autoHideMenuBar: true, icon: path.join(__dirname, '..', '..', 'build', 'icon.png'), webPreferences: { preload: path.join(__dirname, '..', 'preload', 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, plugins: true, backgroundThrottling: false } });
  const C = fenster.webContents; C.setWindowOpenHandler(() => ({ action: 'deny' })); C.on('will-navigate', (e, u) => { if (!u.startsWith('papier://app/')) e.preventDefault(); }); C.session.setPermissionRequestHandler((_w, _p, ja) => ja(false));
  fenster.on('close', (e) => { if (beschaeftigt && dialog.showMessageBoxSync(fenster, { type: 'question', buttons: ['Weiterarbeiten lassen', 'Trotzdem beenden'], defaultId: 0, cancelId: 0, message: 'Papierkontor arbeitet noch.', detail: 'Es geht nichts verloren. Was noch nicht abgelegt ist, kommt beim nächsten Start dran.' }) === 0) e.preventDefault(); });
  fenster.loadURL('papier://app/index.html');
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (fenster) { if (fenster.isMinimized()) fenster.restore(); fenster.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
    geschirr(); ipc(); const o = process.env.PAPIERKONTOR_ORDNER || einst().ordner;
    if (o) { if (fs.existsSync(o)) try { oeffnen(o); } catch (e) { dialog.showErrorBox('Papierkontor', e.message); } else dialog.showMessageBoxSync({ type: 'warning', message: 'Dein Papierkontor-Ordner ist nicht erreichbar.', detail: o + '\n\nIst das Laufwerk angeschlossen? Es wird nichts neu angelegt.' }); }
    fensterAuf(); setInterval(eingangSehen, 4000); setInterval(() => { if (A) try { A.altesWeg(); } catch { /* später */ } }, 36e5);
  });
  app.on('window-all-closed', () => { LESEN.schluss().finally(() => app.quit()); });
}

