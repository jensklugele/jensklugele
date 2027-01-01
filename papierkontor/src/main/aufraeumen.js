'use strict';
/* Papierkontor – Rechner aufräumen. Geht selbst durch die Ordner, findet die Papiere und sortiert Kopien ein.
   Hier wird nichts verschoben, geändert oder gelöscht: Die Originale werden nur gelesen. */
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const TABU = /^(appdata|application data|lokale einstellungen|windows|windows\.old|program files.*|programme|programdata|\$.*|system volume information|recovery|perflogs|msocache|intel|amd|nvidia|drivers?|treiber|node_modules|vendor|site-packages|__pycache__|venv|steamlibrary|steam|steamapps|games|spiele|curseforge|library|applications|system|dist|release|.*backups?|.*sicherung(en)?|ashampoo.*|time machine.*|papierkorb|recycler|saved games|musik|music|videos|movies|filme|iphoto.*|.*\.(app|photoslibrary|lrdata|bundle|framework))$/i;
const { FOTO } = require('./fotos'), { OFFICE } = require('./office'), BILDNAME = /scan|beleg|rechnung|quittung|bescheid|brief|vertrag|kassenbon|police|urkunde|mahnung|dokument/i, GROSS = 80 * 1024 * 1024;
const pause = () => new Promise(r => setImmediate(r));

/* Wo könnte etwas liegen? Die üblichen Ordner und weitere Laufwerke. Backup-Platten sind nicht angehakt. */
function orte({ home = os.homedir(), eigen = {}, plattform = process.platform, laufwerke = null } = {}) {
  const L = [], zu = (p, name, an = true) => { try { p = path.resolve(p); if (fs.statSync(p).isDirectory() && !L.some(x => x.pfad.toLowerCase() === p.toLowerCase())) L.push({ pfad: p, name, an }); } catch { /* gibt es nicht */ } };
  for (const [n, k] of [['Dokumente', 'documents'], ['Schreibtisch', 'desktop'], ['Downloads', 'downloads']]) if (eigen[k]) zu(eigen[k], n);
  for (const v of [process.env.OneDrive, path.join(home, 'OneDrive')]) if (v) zu(v, 'OneDrive'); if (plattform === 'darwin') zu(path.join(home, 'Library/Mobile Documents/com~apple~CloudDocs'), 'iCloud Drive', false);
  const W = laufwerke || (plattform === 'win32' ? [...'DEFGHIJKLMNOPQRSTUVWXYZ'].map(b => b + ':\\') : []);
  for (const w of W) { let N; try { N = fs.readdirSync(w); } catch { continue; } if (N.length) zu(w, 'Laufwerk ' + w.replace(/[\\/]+$/, ''), !N.some(n => /backup|sicherung|ashampoo|time machine/i.test(n))); }
  /* Liegt ein Ort in einem anderen, reicht der größere */
  return L.map(x => ({ ...x, in: (L.find(y => y !== x && innen(x.pfad, y.pfad)) || {}).name || null }));
}
const innen = (p, o) => { const r = path.relative(o, p); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };

async function suchen(wurzeln, { ausser = [], kennt = () => false, holen = false, melde = () => {}, halt = () => false } = {}) {
  const Z = { gefunden: [], fotos: 0, fotosMB: 0, bilder: 0, wolke: 0, gross: 0, bekannt: 0, ordner: 0, gesperrt: 0, programme: 0 }, sperre = ausser.map(p => path.resolve(p).toLowerCase()), gesehen = new Set(); let n = 0;
  const W = wurzeln.map(w => path.resolve(w)).filter((w, i, a) => !a.some((x, j) => j !== i && (innen(w, x) || (x === w && j < i))));
  const S = W.map(w => ({ o: w, t: 0, w }));
  while (S.length) {
    if (halt()) return { ...Z, abgebrochen: true }; const { o, t, w } = S.pop(), k = o.toLowerCase(); if (gesehen.has(k) || sperre.includes(k)) continue; gesehen.add(k);
    let E; try { E = fs.readdirSync(o, { withFileTypes: true }); } catch { Z.gesperrt++; continue; } if (++n % 40 === 0) { melde({ schritt: 'suchen', ordner: n, gefunden: Z.gefunden.length, wo: o }); await pause(); } Z.ordner++;
    /* Programme und Softwareprojekte haben PDFs, aber keine Post */
    if (t > 0 && (E.some(e => /^(package\.json|\.git|\.papierkontor|pom\.xml|cargo\.toml)$/i.test(e.name)) || E.filter(e => /\.(dll|asar|pak|so|dylib)$/i.test(e.name)).length > 1)) { Z.programme++; continue; }
    for (const e of E) {
      const p = path.join(o, e.name); if (e.isSymbolicLink() || e.name.startsWith('.') || e.name.startsWith('~$')) continue;
      if (e.isDirectory()) { if (t < 24 && !TABU.test(e.name)) S.push({ o: p, t: t + 1, w }); continue; } if (!e.isFile()) continue;
      const pdf = /\.pdf$/i.test(e.name), bild = /\.(jpe?g|png)$/i.test(e.name) && BILDNAME.test(e.name), foto = !bild && FOTO.test(e.name), office = OFFICE.test(e.name); if (!pdf && !bild && !foto && !office) continue;
      let s; try { s = fs.statSync(p); } catch { continue; } if (!s.size) continue; if (foto && s.size < 60000) { Z.bilder++; continue; } if (!foto && s.size > GROSS) { Z.gross++; continue; }
      /* Dateien, die nur in der Wolke liegen, belegen hier keinen Platz. Lesen hieße herunterladen. */
      if (!holen && s.blocks === 0 && s.size > 4096) { Z.wolke++; continue; }
      if (kennt(p, s)) { Z.bekannt++; continue; } if (foto) { Z.fotos++; Z.fotosMB += s.size / 1048576; } Z.gefunden.push({ p, s: s.size, m: Math.round(s.mtimeMs), ...(foto ? { foto: 1 } : {}) });
    }
  }
  return Z;
}
/* Nach Oberordnern zusammengefasst, damit man einzelne abwählen kann */
function gruppen(L, wurzeln) {
  const g = new Map(); for (const x of L) { const w = wurzeln.find(w => innen(x.p, w)) || path.dirname(x.p), r = path.relative(w, path.dirname(x.p)).split(path.sep).filter(Boolean)[0], k = r ? path.join(w, r) : w; g.set(k, (g.get(k) || 0) + 1); }
  return [...g].map(([pfad, anzahl]) => ({ pfad, anzahl })).sort((a, b) => b.anzahl - a.anzahl);
}

/* Der Stand liegt auf der Platte. Geht der Rechner aus, geht es danach an derselben Stelle weiter. */
function aufraeumer(innenordner, { nimm, markiere = async () => false, entmarkiere = async () => {}, zurueck = async () => ({ n: 0, blieb: 0 }), platz = () => null, melde = () => {} }) {
  const f = path.join(innenordner, 'aufraeumen'), PLAN = path.join(f, 'plan.json'), STAND = path.join(f, 'stand.json'), LOG = path.join(f, 'gesehen.jsonl'); fs.mkdirSync(f, { recursive: true });
  const lies = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } }, schreib = (p, o) => { fs.writeFileSync(p + '.neu', JSON.stringify(o)); fs.renameSync(p + '.neu', p); };
  const gesehen = new Map(); try { for (const z of fs.readFileSync(LOG, 'utf8').split('\n')) if (z) try { const x = JSON.parse(z); gesehen.set(x.p, x); } catch { /* halbe Zeile nach Stromausfall */ } } catch { /* noch nichts */ }
  let plan = lies(PLAN, null), stand = lies(STAND, null), an = false, haltAn = false, suchtAn = false, sucheHalt = false;
  const MARKEN = path.join(f, 'marken.json'); let marken = lies(MARKEN, []);
  /* Welche Ordner sind durch? Gezählt wird jede Datei darin, auch die, mit denen Papierkontor nichts anfangen kann. Sonst wirft jemand einen Ordner weg, in dem noch etwas liegt. */
  async function marken_setzen(lauf) {
    const kandidaten = new Set(); for (const x of gesehen.values()) { if (x.lauf !== lauf || x.grund) continue; for (let o = path.dirname(x.p); ; o = path.dirname(o)) { const ganz = (plan.ganz || []).some(g => o === g || innen(o, g)), drin = plan.orte.some(w => innen(o, path.resolve(w))); if (!ganz && !drin || path.dirname(o) === o) break; kandidaten.add(o); } }
    const rest = (o, t = 0) => { let n = 0; if (t > 24) return 1; let E; try { E = fs.readdirSync(o, { withFileTypes: true }); } catch { return 1; } for (const e of E) { const p = path.join(o, e.name); if (e.isDirectory()) n += rest(p, t + 1); else if (!/^(desktop\.ini|thumbs\.db|\.ds_store)$/i.test(e.name)) { const g = gesehen.get(p); if (!g || g.grund) n++; } } return n; };
    for (const o of kandidaten) { const r = rest(o), m = { pfad: o, voll: r === 0, rest: r, am: new Date().toISOString(), lauf }; m.sichtbar = await markiere(o, { voll: m.voll }); marken = marken.filter(x => x.pfad !== o); marken.push(m); } schreib(MARKEN, marken);
  }
  const merke = (x) => { gesehen.set(x.p, x); fs.appendFileSync(LOG, JSON.stringify(x) + '\n'); };
  const kennt = (p, s) => { const x = gesehen.get(p); return !!x && x.s === s.size && x.m === Math.round(s.mtimeMs); };
  const bild = () => ({ plan: plan && { anzahl: plan.liste.length - (plan.fotos || 0), mitFotos: !!plan.mitFotos, fotos: plan.fotos || 0, fotosMB: Math.round(plan.fotosMB || 0), frei: platz(), gruppen: plan.gruppen, orte: plan.orte, bilder: plan.bilder, wolke: plan.wolke, gross: plan.gross, bekannt: plan.bekannt }, stand, laeuft: an, sucht: suchtAn });
  async function suche(wurzeln, w = {}) {
    if (an || suchtAn) throw new Error('Papierkontor räumt gerade schon auf.'); suchtAn = true; sucheHalt = false;
    try { const r = await suchen(wurzeln, { ...w, kennt, melde, halt: () => sucheHalt }); if (r.abgebrochen) return null; const { gefunden, ...rest } = r; plan = { ...rest, ganz: (w.ganz || []).map(x => path.resolve(x)), orte: wurzeln, liste: gefunden, gruppen: gruppen(gefunden, wurzeln) }; stand = null; fs.rmSync(STAND, { force: true }); schreib(PLAN, plan); return bild().plan; } finally { suchtAn = false; }
  }
  /* weg: abgewählte Ordner. probe: nur so viele, über alle Ordner verteilt */
  async function los({ ohne = null, weg = null, probe = 0, fotos = false, warten = async () => {} } = {}) {
    if (!plan) throw new Error('Bitte zuerst suchen.'); if (an) return bild(); an = true; haltAn = false;
    if (weg && weg.length) { const wo = weg.map(x => path.resolve(x)); plan.liste = plan.liste.filter(x => !wo.some(o => plan.orte.some(w => path.resolve(w) === o) ? path.dirname(x.p) === o : innen(x.p, o))); plan.gruppen = gruppen(plan.liste, plan.orte); schreib(PLAN, plan); }
    if (ohne && ohne.length) { const O = new Set(ohne); plan.liste = plan.liste.filter(x => x.foto || !O.has(x.p)); plan.gruppen = gruppen(plan.liste, plan.orte); schreib(PLAN, plan); }
    if (fotos !== !!plan.mitFotos) { plan.mitFotos = !!fotos; schreib(PLAN, plan); } const offen = plan.liste.filter(x => !x.foto || fotos).filter(x => !kennt(x.p, { size: x.s, mtimeMs: x.m })); let L = offen; if (probe && offen.length > probe) { const s = offen.length / probe; L = Array.from({ length: probe }, (_, i) => offen[Math.floor(i * s)]); }
    const F = platz(), braucht = L.reduce((n, x) => n + x.s, 0) / 1048576; if (F !== null && braucht > F - 2048) { an = false; throw new Error(`Dafür ist zu wenig Platz: Gebraucht werden etwa ${Math.ceil(braucht / 1024)} GB, frei sind ${Math.floor(F / 1024)} GB.`); }
    const lauf = Date.now().toString(36); const wo = new Map(); { const G = [...plan.gruppen].sort((a, b) => b.pfad.length - a.pfad.length); for (const x of L) wo.set(x.p, (G.find(g => path.dirname(x.p) === g.pfad || (!plan.orte.some(o => path.resolve(o) === g.pfad) && innen(x.p, g.pfad))) || { pfad: path.dirname(x.p) }).pfad); const rang = new Map(plan.gruppen.map((g, i) => [g.pfad, i])); L.sort((a, b) => (rang.get(wo.get(a.p)) ?? 1e9) - (rang.get(wo.get(b.p)) ?? 1e9)); }
    const ordner = []; for (const x of L) { const k = wo.get(x.p); let o = ordner.at(-1); if (!o || o.pfad !== k) ordner.push(o = { pfad: k, gesamt: 0, fertig: 0 }); o.gesamt++; }
    stand = { ordner, lauf, fotos: 0, ignoriert: 0, gesamt: L.length, fertig: 0, abgelegt: 0, doppelt: 0, gelassen: 0, probe: !!probe, beginn: Date.now(), ende: null, fehler: null }; schreib(STAND, stand);
    /* Hat jemand genau diesen Ordner gewählt, kommt alles daraus mit. Der alte Ordnername geht als Hinweis mit. */
    const aus = (p) => { const g = (plan.ganz || []).find(o => innen(p, o)); return g ? { alles: true, vonOrdner: [path.basename(g) || g, ...path.relative(g, path.dirname(p)).split(path.sep).filter(Boolean)].slice(0, 4).join('/') } : {}; };
    try {
      for (const x of L) {
        await warten(); if (haltAn) break; const oo = ordner.find(o => o.pfad === wo.get(x.p)); melde({ schritt: 'aufraeumen', datei: x.p, jetzt: oo.pfad, ...stand }); let r;
        try { const s = fs.statSync(x.p); r = s.size === x.s && Math.round(s.mtimeMs) === x.m ? await nimm(x.p, { foto: !!x.foto, lauf, ...aus(x.p) }) : { spaeter: true }; }
        catch (e) { if (e.code === 'ENOSPC' || /ENOSPC/.test(e.message)) { stand.fehler = 'Die Festplatte ist voll. Papierkontor hat angehalten.'; break; } r = e.code === 'ENOENT' ? { spaeter: true } : { gelassen: [/password|encrypt/i.test(e.name + e.message) ? 'Mit Passwort geschützt' : /Invalid PDF|structure/i.test(e.message) ? 'Beschädigte Datei' : 'Ließ sich nicht lesen'] }; }
        if (haltAn && r.abbruch) break; stand.fertig++; oo.fertig++; if (r.spaeter) continue; if (r.gelassen) stand.gelassen++; else if (r.ignoriert) stand.ignoriert++; else if (r.doppelt) stand.doppelt++; else if (r.foto) stand.fotos++; else stand.abgelegt++;
        merke({ p: x.p, s: x.s, m: x.m, ...(r.gelassen ? { grund: r.gelassen.join(', '), lauf } : { id: r.id, lauf }) }); if (stand.fertig % 10 === 0) schreib(STAND, stand);
      }
      if (stand.abgelegt + stand.fotos + stand.doppelt) await marken_setzen(lauf);
    } finally { an = false; stand.ende = Date.now(); stand.angehalten = haltAn; stand.offen = plan.liste.filter(x => (!x.foto || plan.mitFotos) && !gesehen.has(x.p)).length; schreib(STAND, stand); melde({ schritt: 'ruhe' }); }
    return bild();
  }
  /* Gefällt das Ergebnis nicht, verschwinden die Kopien dieses Durchgangs wieder. Die Originale waren nie weg. */
  async function verwerfen() {
    if (an || suchtAn) throw new Error('Bitte erst anhalten.'); if (!stand || !stand.lauf) throw new Error('Es gibt keinen Durchgang zum Zurücknehmen.'); an = true;
    try { const lauf = stand.lauf, r = await zurueck(lauf); for (const m of marken) if (m.lauf === lauf) await entmarkiere(m.pfad); marken = marken.filter(m => m.lauf !== lauf); schreib(MARKEN, marken); if (!r.blieb) for (const x of [...gesehen.values()]) if (x.lauf === stand.lauf) gesehen.delete(x.p); fs.writeFileSync(LOG + '.neu', [...gesehen.values()].map(x => JSON.stringify(x) + '\n').join('')); fs.renameSync(LOG + '.neu', LOG); stand = null; fs.rmSync(STAND, { force: true }); return r; } finally { an = false; }
  }
  return { marken: () => [...marken].sort((a, b) => b.am.localeCompare(a.am)), nachmalen: async () => { for (const m of marken) if (fs.existsSync(m.pfad)) m.sichtbar = await markiere(m.pfad, { voll: m.voll }); }, markenWeg: async () => { for (const m of marken) await entmarkiere(m.pfad); const n = marken.length; marken = []; schreib(MARKEN, marken); return n; }, verwerfen, mitFotos: () => !!(plan && plan.mitFotos), suche, los, bild, halt() { haltAn = true; sucheHalt = true; }, gelassen: () => [...gesehen.values()].filter(x => x.grund).map(x => ({ p: x.p, grund: x.grund })), dazu: (p, id) => { const x = gesehen.get(p); if (x) merke({ p, s: x.s, m: x.m, id }); }, warGelassen: (p) => !!(gesehen.get(p) || {}).grund, laeuft: () => an || suchtAn };
}
module.exports = { TABU, orte, suchen, gruppen, aufraeumer, TABU };
