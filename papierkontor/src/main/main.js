'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, Menu } = require('electron');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
if (app.isPackaged) for (const k of Object.keys(process.env)) if (/^PAPIERKONTOR_/.test(k)) delete process.env[k];
const { archiv, umziehen, wolke } = require('./archiv'), { werk } = require('./werk'), { scanner, verschraenken, eigenesNetz } = require('../scanner/escl'), { finden } = require('./suchen'), MISTRAL = require('./mistral'), AUF = require('./aufraeumen'), { fotos } = require('./fotos'), BILDER = require('./ordnerbilder'), LESEN = require('./lesen'), { professor } = require('./professor'), { zaehler } = require('./zaehler'), { BEREICHE } = require('../sortieren/welt');

const einstDatei = () => path.join(app.getPath('userData'), 'einstellungen.json');
const einst = () => { try { return JSON.parse(fs.readFileSync(einstDatei(), 'utf8')); } catch { return {}; } };
function merken(p) { const n = { ...einst(), ...p }; fs.mkdirSync(path.dirname(einstDatei()), { recursive: true }); fs.writeFileSync(einstDatei() + '.neu', JSON.stringify(n, null, 2)); fs.renameSync(einstDatei() + '.neu', einstDatei()); return n; }

let fenster = null, A = null, W = null, R = null, PR = null, ZK = null, FO = null, beschaeftigt = false, werGerade = null, vorrang = 0, scan = null, abbruch = null;
const melden = (k, d) => { if (k === 'neu' || (k === 'stand' && d.schritt === 'ruhe')) schmuck(); if (fenster && !fenster.isDestroyed()) fenster.webContents.send(k, d); };

/* PDFs ohne Text macht das Fenster zu Bildern, dort ist Chrome dafür zuständig */
const raster = new Map();
function rastern(bytes) { return new Promise((ja, nein) => { if (!fenster || fenster.isDestroyed()) return nein(new Error('Das Fenster ist zu.')); const id = crypto.randomUUID(), uhr = setTimeout(() => { raster.delete(id); nein(new Error('Das PDF ließ sich nicht in Bilder umwandeln.')); }, 300000); raster.set(id, { ja, nein, uhr }); melden('raster', { id, bytes }); }); }

/* Fotos ansehen und riesige Bilder verkleinern: auch das macht das Fenster, in einem eigenen Arbeiter */
function blick(bytes, w = {}) { return new Promise((ja) => { if (!fenster || fenster.isDestroyed()) return ja(null); const id = crypto.randomUUID(), uhr = setTimeout(() => { raster.delete(id); ja(null); }, 90000); raster.set(id, { ja, nein: () => ja(null), uhr, blick: true }); melden('blick', { id, bytes, ...w }); }); }

/* Der Vorschlag liegt nie in einer Cloud. Unter Windows zeigt „Dokumente“ oft auf OneDrive, dann nehmen wir den Benutzerordner. */
/* Gibt es ein eigenes Datenlaufwerk, kommt alles dorthin. Sonst in die Dokumente, aber nie in eine Cloud. */
const daten = () => { if (process.platform !== 'win32') return null; try { if (!fs.statSync('D:\\').isDirectory() || fs.readdirSync('D:\\').some(n => /backup|sicherung|ashampoo/i.test(n))) return null; const p = 'D:\\.papierkontor-probe'; fs.writeFileSync(p, ''); fs.unlinkSync(p); return 'D:\\Papierkontor'; } catch { return null; } };
const vorschlag = () => { const e = daten(); if (e) return e; const d = path.join(app.getPath('documents'), 'Papierkontor'); return wolke(d) ? path.join(app.getPath('home'), 'Papierkontor') : d; };
const umzugsziel = () => { let z = vorschlag(); if (wolke(z)) z = path.join(app.getPath('home'), 'Papierkontor'); const s = z; for (let i = 2; fs.existsSync(z) && fs.readdirSync(z).length; i++) z = s + ' ' + i; return z; };
let putz = null; const schmuck = (ms = 4000) => { clearTimeout(putz); putz = setTimeout(() => { if (A) BILDER.schmuecken(A.wurzel).catch(e => console.error('Ordnerbilder', e.message)); }, ms); };
let umsortiert = 0;
function oeffnen(ordner) { A = archiv(ordner); const archivF = A, Fo = FO = fotos(A.wurzel, A.innen, { blick: (b) => blick(b, { sehen: true }), haus: (n, o) => archivF.hausAus(n, o) }); schmuck(2000); try { umsortiert = A.neuErkennen([kundenVonSelbst(), familieVonSelbst()].some(Boolean)); } catch (e) { umsortiert = 0; console.error('Neu sortieren', e.message); } ZK = zaehler(A.innen, () => A.alle()); const ZH = ZK; W = werk(A, { zaehle: ZH.zaehle, foto: (p, w) => Fo.nimm(p, 'eingang', w), blick, rastern, modell: (t, woher) => MISTRAL.fragen(t, archivF.wissen(), woher), melde: (s) => melden('stand', s) }); if (R) R.halt(); if (PR) PR.halt(); const werkHier = W, archivHier = A, F = Fo, profHier = PR = professor(A.innen, { schau: (p, w) => werkHier.vonPlatte(p, { ...w, trotzdem: true, nurSchau: true }), ki: MISTRAL.bereit, mappen: async (z, o) => { const an = Date.now(), r = await MISTRAL.mappen(z, o); if (r) { ZH.zaehle('msKi', Date.now() - an); ZH.zaehle('kiFragen', 1); } return r; }, melde: (s) => melden('prof', s) }); R = AUF.aufraeumer(A.innen, { nimm: (p, w) => (w.foto ? F.nimm(p, w.lauf) : werkHier.vonPlatte(p, { lauf: w.lauf, trotzdem: !!w.alles, vonOrdner: w.vonOrdner, vorgabe: profHier.vorgabe(p) })), zurueck: async (l) => { const x = archivHier.laufZurueck(l), y = await F.zurueck(l); return { n: x.n + y.n, blieb: x.blieb + y.blieb }; }, markiere: async (p, w) => { const x = await BILDER.markiere(p, { ...w, wurzel: archivHier.wurzel }); BILDER.auffrischen(); return x; }, entmarkiere: BILDER.entmarkiere, platz: () => { try { const s = fs.statfsSync(archivHier.wurzel); return s.bavail * s.bsize / 1048576; } catch { return null; } }, melde: (s) => melden('auf', s) }); merken({ ordner: A.wurzel }); gerettetes(); setTimeout(eingangSehen, 800); }
function kundenLesen(p) { let b = fs.readFileSync(p); if (b.length > 2e8) throw new Error('Die Datei ist zu groß.'); if (b[0] === 0x1f && b[1] === 0x8b) b = require('node:zlib').gunzipSync(b, { maxOutputLength: 1e9 }); let j; try { j = JSON.parse(b.toString('utf8').replace(/^\ufeff/, '')); } catch { throw new Error('Das ist keine Kundenliste aus Kontor.'); } if (j && j.daten && Array.isArray(j.daten.kunden)) j = j.daten; const erstellt = j.erstellt || fs.statSync(p).mtime.toISOString(); if (Array.isArray(j.kunden) && Array.isArray(j.rechnungen)) j = { erstellt, kunden: j.kunden.map(k => k.doc || k), rechnungsobjekte: [...new Set(j.rechnungen.map(r => (r.doc || r).objekt).filter(Boolean))] }; return A.kundenEinlesen({ ...j, erstellt }); }
function kundenVonSelbst() { const p = path.join(path.dirname(A.wurzel), 'kontor', 'Papierkontor-Kunden.json'); try { if (!fs.existsSync(p)) return false; const j = JSON.parse(fs.readFileSync(p, 'utf8')); if (j.format !== 'papierkontor-kunden' || (A.kundenStand() && A.kundenStand() >= j.erstellt)) return false; kundenLesen(p); return true; } catch (e) { console.error('Kundenliste', e.message); return false; } }
/* Familie, Wohnungen und Hausverwaltungen: liegt die Liste neben Kontor, wird sie von selbst übernommen */
function familieVonSelbst() { const p = path.join(path.dirname(A.wurzel), 'kontor', 'Papierkontor-Familie.json'); try { if (!fs.existsSync(p)) return false; const j = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\ufeff/, '')); if (j.format !== 'papierkontor-familie' || (A.familieStand() && A.familieStand() >= j.erstellt && !(j.aemter && !A.aemterDa()))) return false; A.familieEinlesen(j); return true; } catch (e) { console.error('Familienliste', e.message); return false; } }
const still = () => !A || beschaeftigt || scan || vorrang > 0;
async function eingangSehen() {
  if (still()) return; if (!fs.existsSync(A.eingang) || !A.wartend().length) return nachlesenSehen();
  beschaeftigt = true; werGerade = 'eingang'; try { const r = await W.eingang({ weiter: () => !vorrang }); if (r.fehler.length) { melden('fehler', r.fehler); } if (r.fertig) melden('neu'); } catch (e) { melden('fehler', [{ datei: 'Eingang', grund: e.message }]); } finally { beschaeftigt = false; werGerade = null; melden('stand', { schritt: 'ruhe' }); }
}
/* Ist nichts zu fressen da, liest der Professor still noch einmal, was unklar geblieben ist. Danach kommen alte Fotos nach Themen an ihren Platz. */
let ohneKiBis = 0;
async function lesenLassen(L, { ende = () => false } = {}) {
  let klar = 0, bewegt = 0, n = 0, ohneKi = false; const beginn = Date.now(), alle = L.length;
  for (const id of L) { if (ende()) break; let a; try { a = A.akte(id); } catch { continue; } melden('stand', { schritt: 'nachlesen', nr: n + 1, gesamt: alle, datei: a.quelle || a.pfad.split('/').pop(), beginn, klar }); try { const r = await W.nachlesen(id); if (r.ohneKi) { ohneKi = true; if (!(await MISTRAL.bereit())) break; A.nachgelesen(id, {}); } else { if (r.klar) klar++; if (r.bewegt) bewegt++; } } catch (e) { console.error('Nachlesen', e.message); try { A.nachgelesen(id, {}); } catch { /* weg */ } } n++; }
  return { n, klar, bewegt, ohneKi };
}
async function nachlesenSehen() {
  if (still() || R.laeuft() || PR.laeuft()) return; const ki = Date.now() > ohneKiBis && await MISTRAL.bereit(), L = ki ? A.nachlesbar() : [], F = L.length ? [] : FO.alte(); if (still() || (!L.length && !F.length)) return; const ende = () => vorrang > 0 || !!scan || A.wartend().length > 0;
  beschaeftigt = true; werGerade = 'nachlesen'; try {
    if (L.length) { const r = await lesenLassen(L, { ende }); if (r.ohneKi) ohneKiBis = Date.now() + 600000; if (r.klar) melden('hinweis', `${r.klar} ${r.klar === 1 ? 'unklares Papier hat' : 'unklare Papiere haben'} jetzt ${r.klar === 1 ? 'seinen' : 'ihren'} Platz.`); if (r.bewegt) melden('neu'); }
    else { let n = 0; const beginn = Date.now(); for (const x of F) { if (ende()) break; melden('stand', { schritt: 'fotos', nr: ++n, gesamt: F.length, datei: path.basename(x.p), beginn }); try { await FO.nachziehen(x); } catch (e) { console.error('Foto', e.message); if (n > 3 && /ENOSPC|EROFS/.test(e.code)) break; } } melden('hinweis', 'Deine Fotos liegen jetzt nach Themen: Urlaub, Landschaft, Familie, Tiere und so weiter.'); }
  } finally { beschaeftigt = false; werGerade = null; melden('stand', { schritt: 'ruhe' }); }
}
/* Wer etwas anklickt, kommt sofort nach dem aktuellen Blatt dran. Eingang und Nachlesen machen danach von selbst weiter. */
async function dran(f) { if (scan) throw new Error('Bitte erst den laufenden Scan abschließen.'); vorrang++; try { while (beschaeftigt) await new Promise(r => setTimeout(r, 150)); return await f(); } finally { vorrang--; } }
/* Wer scannt, kommt zuerst dran. Das Aufräumen wartet so lange. */
async function platzMachen() { while (beschaeftigt || scan) await new Promise(r => setTimeout(r, 500)); }
/* Auf Wunsch: Neues in denselben Ordnern findet Papierkontor von allein */
async function vonAllein() {
  const e = einst(); if (!e.aufAuto || !A || !R || R.laeuft() || PR.laeuft() || still() || !(e.aufOrte || []).length) return; const b = R.bild(); if (b.stand && b.stand.offen) return;
  try { const p = await R.suche(e.aufOrte, { ausser: [A.wurzel] }); if (p && p.anzahl) { await R.los({ fotos: !!e.aufFotos, warten: platzMachen }); melden('neu'); } } catch (x) { console.error('Von allein', x.message); }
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
  try { const r = await W.scan(L); scanWeg(); melden('scan', { zustand: 'aus' }); melden('neu'); return { ignoriert: r.abgelegt.filter(x => x.ignoriert).length, abgelegt: r.abgelegt.filter(x => !x.ignoriert).length, doppelt: r.abgelegt.filter(x => x.doppelt).length, leer: r.leer }; }
  catch (e) { melden('scan', { zustand: 'gelesen', vorn: S.vorn.length, fehler: e.message }); throw e; } finally { beschaeftigt = false; }
}

function ipc() {
  const h = (n, f) => ipcMain.handle(n, (e, ...a) => { if (e.senderFrame !== fenster.webContents.mainFrame) throw new Error('Nicht erlaubt'); return f(...a); });
  const da = () => { if (!A) throw new Error('Bitte zuerst einen Ordner wählen.'); return A; };
  h('start', async () => ({ ordner: A && A.wurzel, vorschlag: vorschlag(), thema: einst().thema || 'kontor', schoner: einst().schoner ?? 3, umzug: A && (wolke(A.wurzel) || (daten() && !/^D:/i.test(A.wurzel))) ? umzugsziel() : null, wolke: A && wolke(A.wurzel), umsortiert, scanner: einst().scanner || null, scannerName: einst().scannerName || null, farbe: einst().farbe !== false, zahlen: A && A.zahlen(), ich: A && A.ich(), leute: A && A.leute(), bereiche: BEREICHE, version: app.getVersion(), mistral: await MISTRAL.bereit(), modell: await MISTRAL.modell(), scan: scan && { zustand: 'gelesen', vorn: scan.vorn.length, gerettet: scan.gerettet } }));
  h('ordner', async (nimm) => { let p = nimm ? vorschlag() : null; if (!p) { const r = await dialog.showOpenDialog(fenster, { title: 'Wo sollen deine Papiere liegen?', properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; p = r.filePaths[0]; if (!fs.existsSync(path.join(p, '.papierkontor')) && fs.readdirSync(p).length) p = path.join(p, 'Papierkontor'); } if (beschaeftigt || scan || (R && R.laeuft()) || (PR && PR.laeuft())) throw new Error('Bitte erst den laufenden Vorgang abschließen.'); oeffnen(p); return A.wurzel; });
  /* Umzug auf den eigenen Rechner: erst kopieren und vergleichen, dann den alten Ordner leeren */
  h('umziehen', async (wahl) => {
    const alt = da().wurzel; if (beschaeftigt || scan || R.laeuft() || PR.laeuft()) throw new Error('Bitte erst den laufenden Vorgang abschließen.'); let ziel = umzugsziel();
    if (wahl) { const r = await dialog.showOpenDialog(fenster, { title: 'Wohin sollen deine Papiere umziehen?', properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; ziel = path.join(r.filePaths[0], 'Papierkontor'); }
    if (wolke(ziel)) throw new Error('Dieser Ordner liegt auch in ' + wolke(ziel) + '. Bitte einen anderen wählen.'); if (beschaeftigt || scan) throw new Error('Bitte erst den laufenden Vorgang abschließen.');
    beschaeftigt = true; try { const r = umziehen(alt, ziel); oeffnen(ziel); R.nachmalen().then(() => BILDER.auffrischen()).catch(() => {}); return r; } finally { beschaeftigt = false; }
  });
  const besetzt = () => beschaeftigt && !werGerade, frei = () => { if (besetzt() || scan) throw new Error('Bitte erst den laufenden Vorgang abschließen.'); }, eigen = () => Object.fromEntries(['documents', 'desktop', 'downloads'].map(k => [k, app.getPath(k)]));
  h('aufOrte', () => { da(); return { orte: AUF.orte({ home: app.getPath('home'), eigen: eigen() }), auto: !!einst().aufAuto, ...R.bild(), gelassen: R.gelassen().slice(-400).reverse(), marken: R.marken().slice(0, 300) }; });
  h('aufOrdner', async () => { const r = await dialog.showOpenDialog(fenster, { title: 'Welcher Ordner soll aufgeräumt werden?', properties: ['openDirectory', 'multiSelections'] }); return r.canceled ? null : r.filePaths.map(p => ({ pfad: p, name: path.basename(p) || p, an: true })); });
  h('blick', (w) => da().blick(w)); h('fristen', () => da().fristen()); h('fristErledigt', (id, bis) => da().fristErledigt(id, String(bis))); h('archivSetzen', (id, an) => da().archivSetzen(id, an)); h('vorgang', (id) => da().vorgang(id)); h('marken', (id) => da().marken(id)); h('mitMarke', (m) => da().mitMarke(String(m))); h('markenListe', () => da().markenListe());
  h('wohnungen', () => da().wohnungen()); h('wohnungSetzen', (w) => { if (besetzt() || R.laeuft() || PR.laeuft()) throw new Error('Papierkontor arbeitet gerade. Bitte einen Moment.'); da().wohnungSetzen(w); schmuck(); return A.wohnungen(); }); h('wohnungWeg', (id) => { da().wohnungWeg(String(id)); return A.wohnungen(); }); h('ordnerAuf', (w) => { const o = path.resolve(da().ablageort, ...String(w || '').split('/').filter(Boolean)); if (o !== A.ablageort && !o.startsWith(A.ablageort + path.sep)) throw new Error('Nicht erlaubt'); return ordnerAuf(o); });
  h('aufSuche', (orte, holen, ganz) => { da(); if (!Array.isArray(orte) || !orte.length) throw new Error('Bitte mindestens einen Ort ankreuzen.'); merken({ aufOrte: orte.map(String) }); return R.suche(orte.map(String), { ausser: [A.wurzel], holen: !!holen, ganz: (Array.isArray(ganz) ? ganz : []).map(String) }); });
  h('markenWeg', () => { frei(); return R.markenWeg(); }); h('markeZeigen', (p) => { if (!R.marken().some(m => m.pfad === p)) throw new Error('Diesen Ordner kennt Papierkontor nicht.'); shell.showItemInFolder(p); return true; });
  h('aufVerwerfen', async () => { frei(); da(); const r = await dran(() => R.verwerfen()); melden('neu'); return r; }); h('thema', (t) => { if (!['kontor', 'gold', 'stahl', 'mitternacht', 'germaine'].includes(t)) throw new Error('Diese Farbwelt gibt es nicht.'); merken({ thema: t }); return t; });
  /* Eine Verknüpfung zum Eingang auf den Schreibtisch, damit man auch ohne das Programm alles hineinwerfen kann */
  h('eingangSchreibtisch', () => { const z = path.join(app.getPath('desktop'), 'Papierkontor Eingang'); if (process.platform === 'win32') { if (!shell.writeShortcutLink(z + '.lnk', 'create', { target: da().eingang, description: 'Alles hier hinein, Papierkontor sortiert es', icon: path.join(A.innen, 'symbole', 'eingang.ico'), iconIndex: 0 })) throw new Error('Die Verknüpfung ließ sich nicht anlegen.'); } else if (!fs.existsSync(z)) fs.symlinkSync(da().eingang, z); return true; });
  h('fotosAuf', async () => { const o = path.join(da().wurzel, 'Fotos'); return ordnerAuf(o); });
  h('aufLos', (w) => { frei(); da(); merken({ aufFotos: !!(w && w.fotos) }); dran(() => R.los({ weg: (w && w.weg || []).map(String), probe: w && w.probe ? 30 : 0, fotos: !!(w && w.fotos), warten: platzMachen })).then(() => melden('neu')).catch(e => melden('fehlerText', e.message)); return true; });
  const ruhe = () => { frei(); da(); if (R.laeuft() || PR.laeuft()) throw new Error('Bitte erst den laufenden Vorgang abschließen.'); };
  h('profLos', (orte) => { ruhe(); const O = (Array.isArray(orte) ? orte : []).map(String).filter(p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } }); if (!O.length) throw new Error('Bitte einen Ordner wählen.'); 
    /* Die eigene Ablage wird nicht noch einmal gefressen. Der Professor liest dort nach, was unklar ist, und legt es gleich an seinen Platz. */
    const innen = O.filter(o => (path.resolve(o) + path.sep).toLowerCase().startsWith((A.wurzel + path.sep).toLowerCase())), wo = innen.map(o => path.relative(A.ablageort, path.resolve(o))).map(x => (x.startsWith('..') ? '' : x.split(path.sep).join('/') + (x ? '/' : '')));
    if (innen.length) return nachlesenWo(wo); return dran(() => PR.untersuche(O, { ausser: [A.wurzel], warten: platzMachen })); });
  const nachlesenWo = async (wo) => { if (!(await MISTRAL.bereit())) throw new Error('Dafür muss Ollama mit Mistral laufen. Gerade antwortet es nicht.'); nlHalt = false; return dran(async () => { for (const w of wo) A.nochmalLesen(w); const L = [...new Set(wo.flatMap(w => A.nachlesbar(w)))]; beschaeftigt = true; werGerade = 'nachlesen'; try { const r = await lesenLassen(L, { ende: () => nlHalt }); melden('neu'); return { nachgelesen: true, ...r }; } finally { beschaeftigt = false; werGerade = null; melden('stand', { schritt: 'ruhe' }); } }); }; let nlHalt = false;
  h('nachlesen', async () => { ruhe(); return nachlesenWo(['']); }); h('nachlesenOffen', () => da().nachlesbar().length); h('meinungNehmen', (id) => da().meinungNehmen(String(id)));
  h('aufDeutsch', async (id) => { const a = da().akte(String(id), true); if (a.deutsch) return a.deutsch; if (!(await MISTRAL.bereit())) throw new Error('Zum Übersetzen muss Ollama mit Mistral laufen. Gerade antwortet es nicht.'); const t = await MISTRAL.uebersetzen(a.text); if (!t) throw new Error('Die Übersetzung hat nicht geklappt. Bitte noch einmal versuchen.'); return A.deutsch(a.id, t); });
  h('lernheft', (neu) => ({ ...da().lernheft(Array.isArray(neu) ? neu.map(String) : null), auftrag: require('../sortieren/verstehen').auftrag(A.wissen()) }));
  h('fotoThemen', () => { da(); return FO.uebersicht(); });
  h('nurOrdner', (L) => (L || []).slice(0, 200).map(String).filter(p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } }));
  h('profStand', () => { da(); return { laeuft: PR.laeuft() || (werGerade === 'nachlesen' && vorrang > 0), nachlesen: werGerade === 'nachlesen', bericht: PR.bericht() }; }); h('profHalt', () => { nlHalt = true; PR && PR.halt(); return true; }); h('profWeg', () => { ruhe(); PR.vergiss(); return true; });
  h('profZeigen', (p) => { p = String(p); if (!PR.kennt(p)) throw new Error('Diese Datei steht nicht im Bericht.'); shell.showItemInFolder(p); return true; });
  /* Der Professor gibt vor, das Papiermonster führt es genau so aus */
  h('profGeben', async (w) => { ruhe(); const v = PR.vorgeben({ ohne: (w && w.ohne || []).map(String), mappen: (w && w.mappen || []).map(String) }), p = await R.suche(v.orte, { ausser: [A.wurzel], ganz: v.orte }); if (!p || !p.anzahl) return 0; dran(() => R.los({ ohne: v.ohne, warten: platzMachen })).then(() => melden('neu')).catch(e => melden('fehlerText', e.message)); return p.anzahl; });
  /* Kunden aus Kontor: liegt neben dem Papierkontor-Ordner eine Liste, wird sie von selbst gelesen. Sonst wählt man eine Kontor-Sicherung aus. */
  h('kundenWahl', async () => { ruhe(); const r = await dialog.showOpenDialog(fenster, { title: 'Kundenliste oder Sicherung aus Kontor wählen', properties: ['openFile'], filters: [{ name: 'Kontor', extensions: ['json', 'gz'] }] }); if (r.canceled) return null; const n = kundenLesen(r.filePaths[0]); A.neuErkennen(true); melden('neu'); return n; }); h('abgleich', () => da().abgleich());
  h('zeitkonto', () => { da(); return ZK.stand(); }); h('annahmen', (w) => { da(); return ZK.annahmen(w); });
  h('bildSpeichern', async (d) => { const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(d)); if (!m || m[1].length > 4e7) throw new Error('Das ist kein Bild.'); const r = await dialog.showSaveDialog(fenster, { title: 'Zeitkonto als Bild speichern', defaultPath: path.join(app.getPath('pictures'), 'Papierkontor Zeitkonto.png'), filters: [{ name: 'Bild', extensions: ['png'] }] }); if (r.canceled) return null; fs.writeFileSync(r.filePath, Buffer.from(m[1], 'base64')); shell.showItemInFolder(r.filePath); return r.filePath; });
  h('schoner', (n) => { n = Number(n); if (![0, 1, 3, 10].includes(n)) throw new Error('Diese Zeit gibt es nicht.'); merken({ schoner: n }); return n; });
  h('aufHalt', () => { R && R.halt(); return true; }); h('aufAuto', (an) => { merken({ aufAuto: !!an }); return !!an; });
  h('aufDazu', async (p) => { p = String(p); if (!R.warGelassen(p)) throw new Error('Diese Datei gehört nicht zur Liste.'); const r = await W.vonPlatte(p, { trotzdem: true }); R.dazu(p, r.id); melden('neu'); return r; });
  h('aufZeigen', (p) => { p = String(p); if (!R.warGelassen(p)) throw new Error('Diese Datei gehört nicht zur Liste.'); shell.showItemInFolder(p); return true; });
  h('zahlen', () => ({ ...da().zahlen(), wartend: A.wartend().length })); h('eine', (id) => da().akte(id)); h('suchen', (q, w) => da().suchen(String(q || ''), { klaeren: !!(w && w.klaeren), monat: w && w.monat || null })); h('absender', () => da().absender()); h('ich', (l) => da().ich(Array.isArray(l) ? l : null));
  h('personen', () => da().personen()); h('leute', (l) => { if (besetzt() || R.laeuft() || PR.laeuft()) throw new Error('Papierkontor arbeitet gerade. Bitte einen Moment.'); if (Array.isArray(l.ich)) da().ich(l.ich); da().leute(l); return A.neuErkennen(true); });
  h('aendern', (id, w) => { const r = da().aendern(id, w); if (r.gelernt && !besetzt() && !R.laeuft() && !PR.laeuft()) { const n = A.nochmal(); if (n > 0) r.mit = n; } r.geschwister = A.geschwister(id); return r; }); h('wieDieses', (id) => { if (besetzt() || R.laeuft() || PR.laeuft()) throw new Error('Papierkontor frisst gerade. Bitte danach noch einmal.'); return da().wieDieses(String(id)); }); h('doppelte', () => da().doppelte()); h('zwillingWeg', (id) => da().zwillingWeg(String(id))); h('zurueck', (id) => { da().zuruecknehmen(id); return true; }); h('zeigen', (id) => shell.showItemInFolder(da().pfad(id))); h('auf', async (id) => { const f = await shell.openPath(da().pfad(id)); if (f) throw new Error(f); });
  /* Der Ordner wird bei Bedarf angelegt. Klappt das Öffnen nicht, sagt Papierkontor es, statt still zu bleiben. */
  const ordnerAuf = async (o) => { fs.mkdirSync(o, { recursive: true }); const f = await shell.openPath(o); if (f) throw new Error('Der Ordner ließ sich nicht öffnen: ' + o + ' (' + f + ')'); return true; };
  h('eingangAuf', () => ordnerAuf(da().eingang)); h('ablageAuf', () => ordnerAuf(da().ablageort));
  const L = (x) => (Array.isArray(x) ? x : [x]).map(String); h('loeschen', (ids) => da().loeschen(L(ids))); h('loeschenOrdner', (wo) => da().loeschen(da().idsIn(wo))); h('papierkorb', () => da().papierkorb()); h('zurueckholen', (ids) => da().zurueckholen(L(ids))); h('papierkorbLeeren', () => da().papierkorbLeeren());
  h('dateien', async () => { const r = await dialog.showOpenDialog(fenster, { title: 'Dateien in den Eingang legen', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Papiere', extensions: ['pdf', 'jpg', 'jpeg', 'png'] }] }); return r.canceled ? 0 : hinein(r.filePaths); });
  /* Hereingezogene Dateien werden kopiert, das Original bleibt, wo es ist */
  const hinein = (L) => { let n = 0; const kopie = (p, o, t) => { const s = fs.statSync(p); if (s.isDirectory()) { if (t < 8 && !path.resolve(da().wurzel + path.sep).startsWith(path.resolve(p) + path.sep)) for (const x of fs.readdirSync(p)) if (!x.startsWith('.')) kopie(path.join(p, x), path.join(o, path.basename(p)), t + 1); return; } if (!/\.(pdf|jpe?g|png)$/i.test(p)) return; fs.mkdirSync(o, { recursive: true }); let z = path.join(o, path.basename(p)); for (let i = 2; fs.existsSync(z); i++) z = path.join(o, `${path.parse(p).name} (${i})${path.extname(p)}`); fs.copyFileSync(p, z); n++; }; for (const p of L) kopie(String(p), da().eingang, 0); setTimeout(eingangSehen, 100); return n; };
  /* Einzelne Dateien kommen in den Eingang. Ganze Ordner gehen den Weg des Aufräumens, sonst stünde bei großen Ordnern alles still. */
  h('hinein', (L) => { L = (L || []).slice(0, 5000).map(String); const ist = p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } }, O = L.filter(ist), D = L.filter(p => !O.includes(p)); return { n: D.length ? hinein(D) : 0, ordner: O.map(p => ({ pfad: p, name: path.basename(p) || p, an: true })) }; });
  h('monate', () => da().monate()); h('paket', async (m) => { const r = await dialog.showOpenDialog(fenster, { title: 'Wohin mit den Belegen?', properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; const p = da().monatspaket(m, r.filePaths[0]); shell.openPath(p.ordner); return p; });
  h('scanFinden', () => finden({ melde: (x) => melden('suche', x) })); h('scanWahl', async (a) => { a = String(a || '').trim(); if (!eigenesNetz(a)) throw new Error('Bitte die Adresse des Scanners im eigenen Netz eintragen, zum Beispiel 192.168.1.20.'); const f = await scanner(a).faehigkeiten(); merken({ scanner: a, scannerName: f.name }); return f; });
  h('scanStand', () => scanner(einst().scanner).stand()); h('scannen', async (w) => { if (scan && w && w.seite === 'hinten') return scannen(w); vorrang++; try { while (beschaeftigt && werGerade) await new Promise(r => setTimeout(r, 150)); return await scannen(w); } finally { vorrang--; } }); h('scanFertig', fertig); h('scanAbbruch', () => { if (abbruch) abbruch.abort(); return true; }); h('scanVerwerfen', () => { if (beschaeftigt) throw new Error('Bitte erst abbrechen.'); scanWeg(); melden('scan', { zustand: 'aus' }); return true; }); h('farbe', (f) => { merken({ farbe: !!f }); return !!f; });
  ipcMain.on('rasterFertig', (_e, { id, bilder, fehler, gesehen }) => { const r = raster.get(id); if (!r) return; raster.delete(id); clearTimeout(r.uhr); if (r.blick) return r.ja(fehler ? null : gesehen); if (fehler) r.nein(new Error(fehler)); else r.ja(bilder.map(b => Buffer.from(b))); });
}

protocol.registerSchemesAsPrivileged([{ scheme: 'papier', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const ARTEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.png': 'image/png' };
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-src papier://akte; base-uri 'none'; form-action 'none'";
function geschirr() {
  const R = path.join(__dirname, '..', 'renderer'), P = path.dirname(require.resolve('pdfjs-dist/package.json')), O = path.join(P, '..', 'onnxruntime-web', 'dist'), M = path.join(__dirname, '..', '..', 'modelle');
  protocol.handle('papier', async (q) => {
    const u = new URL(q.url), fehlt = () => new Response('Nicht gefunden', { status: 404 });
    if (u.host === 'akte') { try { const id = u.pathname.slice(1).replace(/\.pdf$/, ''); if (A.akte(id).endung) return new Response(A.akte(id, true).text, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } }); return new Response(fs.readFileSync(A.pfad(id)), { headers: { 'content-type': 'application/pdf', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } }); } catch { return fehlt(); } }
    if (u.host !== 'app') return fehlt(); let rel; try { rel = decodeURIComponent(u.pathname).slice(1) || 'index.html'; } catch { return fehlt(); }
    const w = rel.startsWith('pdfjs/') ? P : rel.startsWith('ort/') ? O : rel.startsWith('modelle/') ? M : R, p = path.resolve(w, rel.replace(/^(pdfjs|ort|modelle)\//, '')); if (!p.startsWith(w + path.sep)) return fehlt();
    try { return new Response(fs.readFileSync(p), { headers: { 'content-type': ARTEN[path.extname(p)] || 'application/octet-stream', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff' } }); } catch { return fehlt(); }
  });
}
function fensterAuf() {
  fenster = new BrowserWindow({ width: 1320, height: 860, minWidth: 420, minHeight: 480, title: 'Papierkontor', backgroundColor: '#0b0711', autoHideMenuBar: true, icon: path.join(__dirname, '..', '..', 'build', 'icon.png'), webPreferences: { preload: path.join(__dirname, '..', 'preload', 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, plugins: true, backgroundThrottling: false } });
  const C = fenster.webContents; C.setWindowOpenHandler(() => ({ action: 'deny' })); C.on('will-navigate', (e, u) => { if (!u.startsWith('papier://app/')) e.preventDefault(); }); C.session.setPermissionRequestHandler((_w, _p, ja) => ja(false));
  fenster.on('close', (e) => { if (beschaeftigt && werGerade !== 'nachlesen' && dialog.showMessageBoxSync(fenster, { type: 'question', buttons: ['Weiterarbeiten lassen', 'Trotzdem beenden'], defaultId: 0, cancelId: 0, message: 'Papierkontor arbeitet noch.', detail: 'Es geht nichts verloren. Was noch nicht abgelegt ist, kommt beim nächsten Start dran.' }) === 0) e.preventDefault(); });
  fenster.on('closed', () => { fenster = null; }); fenster.webContents.on('render-process-gone', () => { if (fenster && !fenster.isDestroyed()) fenster.reload(); });
  fenster.loadURL('papier://app/index.html');
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (!fenster || fenster.isDestroyed()) { if (app.isReady()) fensterAuf(); return; } { if (fenster.isMinimized()) fenster.restore(); fenster.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
    geschirr(); ipc(); const o = process.env.PAPIERKONTOR_ORDNER || einst().ordner;
    if (o) { if (fs.existsSync(o)) try { oeffnen(o); } catch (e) { dialog.showErrorBox('Papierkontor', e.message); } else dialog.showMessageBoxSync({ type: 'warning', message: 'Dein Papierkontor-Ordner ist nicht erreichbar.', detail: o + '\n\nIst das Laufwerk angeschlossen? Es wird nichts neu angelegt.' }); }
    fensterAuf(); setInterval(eingangSehen, 4000); setTimeout(vonAllein, 60000); setInterval(vonAllein, 6 * 36e5); setInterval(() => { if (A) try { A.altesWeg(); } catch { /* später */ } }, 36e5);
  });
  /* Beim Beenden höchstens drei Sekunden auf den Leser warten. Sonst bliebe Papierkontor unsichtbar im Speicher und ließe sich nicht neu starten. */
  app.on('window-all-closed', () => { if (R) R.halt(); if (PR) PR.halt(); if (ZK) ZK.sichern(); setTimeout(() => app.exit(0), 3000); LESEN.schluss().finally(() => app.quit()); });
}

