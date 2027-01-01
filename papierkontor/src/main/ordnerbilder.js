'use strict';
/* Papierkontor – die Ordner bekommen auch im Windows-Explorer ihr Gesicht. Das macht eine kleine versteckte „desktop.ini“ je Ordner.
   Reiner Schmuck: Geht hier etwas schief, bleibt der Ordner einfach gelb. */
const fs = require('node:fs'), path = require('node:path'), { execFile } = require('node:child_process'), { ordnerart } = require('../sortieren/ordnerart'), BAUM = require('../sortieren/baum');
const QUELLE = path.join(__dirname, '..', '..', 'build', 'ordner'), INI = 'desktop.ini';
const attrib = (...a) => new Promise(r => execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'attrib.exe'), a, { windowsHide: true, timeout: 8000 }, () => r()));
function text(ordner, ico) { return '[.ShellClassInfo]\r\nIconResource=' + path.relative(ordner, ico).split(path.sep).join('\\') + ',0\r\n[ViewState]\r\nMode=\r\nVid=\r\nFolderType=Documents\r\n'; }
async function schmuecken(wurzel, { fest = false, setze = attrib } = {}) {
  if (process.platform !== 'win32' && !fest) return 0; const M = JSON.parse(fs.readFileSync(path.join(QUELLE, 'index.json'), 'utf8')), lager = path.join(wurzel, '.papierkontor', 'symbole'); fs.mkdirSync(lager, { recursive: true });
  for (const k of [...Object.values(M), 'wurzel']) { const z = path.join(lager, k + '.ico'); if (!fs.existsSync(z)) fs.writeFileSync(z, fs.readFileSync(k === 'wurzel' ? path.join(QUELLE, '..', 'icon.ico') : path.join(QUELLE, k + '.ico'))); }
  let n = 0; const gib = async (o, k) => { const i = path.join(o, INI); if (fs.existsSync(i)) return; try { fs.writeFileSync(i, text(o, path.join(lager, k + '.ico')), { flag: 'wx' }); await setze('+h', '+s', i); await setze('+r', o); n++; } catch { /* nur Schmuck */ } };
  await gib(wurzel, 'wurzel'); await gib(path.join(wurzel, 'Eingang'), M.Eingang);
  const S = [[path.join(wurzel, 'Ablage'), 0, []]]; while (S.length) { const [o, t, T] = S.pop(); let E; try { E = fs.readdirSync(o, { withFileTypes: true }); } catch { continue; } for (const e of E) if (e.isDirectory()) { const p = path.join(o, e.name); const k = M[ordnerart(BAUM.art([...T, e.name])).bild] || M[e.name] || M.Mappe; if (k) await gib(p, k); if (t < 6) S.push([p, t + 1, [...T, e.name]]); } } return n;
}
/* Gefressene Ordner bekommen eine Marke, damit man sieht: Den hatte die Bestie schon.
   Grün heißt, alles daraus liegt in der Ablage. Gelb heißt, einzelne Dateien sind nicht mitgekommen.
   Der Name bleibt, wie er ist. Hat der Ordner schon eine eigene desktop.ini, bleibt er unberührt und steht nur in der Liste im Programm. */
const ZEICHEN = '; Marke von Papierkontor', ini = (p) => path.join(p, INI), unsere = (p) => { try { return fs.readFileSync(ini(p), 'utf16le').includes(ZEICHEN); } catch { return false; } };
const TAG = 'com.apple.metadata:_kMDItemUserTags', lauf = (c, a) => new Promise(r => execFile(c, a, { timeout: 8000 }, (e, o) => r(e ? null : String(o))));
async function markiere(p, { voll, wurzel, am = new Date() }, { fest = false, setze = attrib } = {}) {
  try {
    if (process.platform === 'darwin' && !fest) { const alt = await lauf('/usr/bin/xattr', ['-p', TAG, p]); if (alt && !/Gefressen/.test(alt)) return false; const n = voll ? 'Gefressen\n2' : 'Teilweise gefressen\n5'; return (await lauf('/usr/bin/xattr', ['-w', TAG, `<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><array><string>${n}</string></array></plist>`, p])) !== null; }
    if (process.platform !== 'win32' && !fest) return false; if (fs.existsSync(ini(p)) && !unsere(p)) return false; const lager = path.join(wurzel, '.papierkontor', 'symbole'), k = voll ? 'gefressen' : 'teilweise', ico = path.join(lager, k + '.ico'); fs.mkdirSync(lager, { recursive: true }); if (!fs.existsSync(ico)) fs.writeFileSync(ico, fs.readFileSync(path.join(QUELLE, k + '.ico')));
    if (fs.existsSync(ini(p))) { await setze('-h', '-s', ini(p)); fs.unlinkSync(ini(p)); }
    fs.writeFileSync(ini(p), '\ufeff' + ['[.ShellClassInfo]', ZEICHEN, 'IconResource=' + ico + ',0', 'InfoTip=' + (voll ? 'Gefressen: Alles daraus liegt in der Papierkontor-Ablage. ' : 'Teilweise gefressen: Nicht alle Dateien sind mitgekommen. ') + 'Stand ' + am.toLocaleDateString('de-DE'), ''].join('\r\n'), 'utf16le'); await setze('+h', '+s', ini(p)); await setze('+r', p); return true;
  } catch { return false; }
}
async function entmarkiere(p, { fest = false, setze = attrib } = {}) { try { if (process.platform === 'darwin' && !fest) { const a = await lauf('/usr/bin/xattr', ['-p', TAG, p]); if (a && /gefressen/i.test(a)) await lauf('/usr/bin/xattr', ['-d', TAG, p]); return; } if (!unsere(p)) return; await setze('-h', '-s', ini(p)); fs.unlinkSync(ini(p)); await setze('-r', p); } catch { /* bleibt eben */ } }
/* Dem Explorer sagen, dass es neue Bilder gibt */
const auffrischen = () => { if (process.platform === 'win32') execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'ie4uinit.exe'), ['-show'], { windowsHide: true, timeout: 8000 }, () => {}); };
module.exports = { schmuecken, INI, markiere, entmarkiere, auffrischen };
