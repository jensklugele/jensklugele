'use strict';
/* Papierkontor – Fotos nach Themen und Jahr. Fotos sind keine Akten: Sie liegen neben der Ablage in „Fotos“, unverändert und jedes nur einmal. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { pipeline } = require('node:stream/promises');
const FOTO = /\.(jpe?g|heic|heif|png|webp|tiff?|dng|cr2|nef|arw)$/i;
const fp = async (p) => { const h = crypto.createHash('sha256'); await pipeline(fs.createReadStream(p), h); return h.digest('hex'); };
const gut = (j, m, t) => { const d = new Date(Date.UTC(j, m - 1, t)); return j >= 1990 && d.getTime() < Date.now() + 864e5 && d.getUTCMonth() === m - 1 && d.getUTCDate() === t ? `${j}-${String(m).padStart(2, '0')}-${String(t).padStart(2, '0')}` : null; };
/* Aufnahmetag: aus der Kamera (EXIF), sonst aus dem Dateinamen, sonst das Dateidatum */
function tag(kopf, name, mtime) {
  let best = null; for (const m of kopf.toString('latin1').matchAll(/((?:19|20)\d\d):(\d\d):(\d\d) \d\d:\d\d:\d\d/g)) { const d = gut(+m[1], +m[2], +m[3]); if (d && (!best || d < best)) best = d; } if (best) return { d: best, aus: 'kamera' };
  const n = /(?<!\d)((?:19|20)\d\d)[-_.]?(\d\d)[-_.]?(\d\d)(?!\d)/.exec(name), d = n && gut(+n[1], +n[2], +n[3]); if (d) return { d, aus: 'name' };
  const z = new Date(mtime); return { d: gut(z.getFullYear(), z.getMonth() + 1, z.getDate()) || 'ohne Datum', aus: 'datei' };
}
/* Wo wurde das Foto gemacht? Nur Breite und Länge aus der Kamera, nachgeschlagen wird nirgends. */
function ortVon(b) {
  const i = b.indexOf('Exif\0\0', 0, 'latin1'); if (i < 0) return null; const T = b.subarray(i + 6), le = T.toString('latin1', 0, 2) === 'II', u2 = (o) => (le ? T.readUInt16LE(o) : T.readUInt16BE(o)), u4 = (o) => (le ? T.readUInt32LE(o) : T.readUInt32BE(o));
  try { const such = (o, w) => { const n = u2(o); for (let k = 0; k < n && k < 200; k++) { const e = o + 2 + k * 12; if (u2(e) === w) return e; } return -1; }; const g = such(u4(4), 0x8825); if (g < 0) return null; const G = u4(g + 8), grad = (w) => { const e = such(G, w); if (e < 0) return null; const o = u4(e + 8); let s = 0; for (let k = 0; k < 3; k++) { const n = u4(o + k * 8), z = u4(o + k * 8 + 4); s += (z ? n / z : 0) / 60 ** k; } return s; }, r = (w) => { const e = such(G, w); return e < 0 ? '' : String.fromCharCode(T[e + 8]); };
    let br = grad(2), la = grad(4); if (br === null || la === null || (!br && !la)) return null; if (r(1) === 'S') br = -br; if (r(3) === 'W') la = -la; return Math.abs(br) <= 90 && Math.abs(la) <= 180 ? { br, la } : null; } catch { return null; }
}
/* Grobe Kästen. Die Balearen und Kanaren gehören zu Spanien, Portugal nicht. */
const land = (o) => { if (!o) return null; const { br, la } = o; if ((br > 36 && br < 43.8 && la > -9.3 && la < 4.4 && !(la < -7 && br < 41.8) && !(br > 42.6 && la > 1.8)) || (br > 27.5 && br < 29.5 && la > -18.3 && la < -13.3)) return 'Spanien'; return br > 47.2 && br < 55.1 && la > 5.8 && la < 15.1 ? 'zuhause' : 'unterwegs'; };
let THEMEN = null; const themen = () => THEMEN || (THEMEN = Object.entries(require('../sortieren/fotothemen.json')).map(([n, b]) => { const p = Buffer.from(b, 'base64'), f = new Int16Array(p.buffer.slice(p.byteOffset, p.byteOffset + p.length)); return [n, f]; }));
/* Ob Schaden oder Heizung, beides ist Hausmeister: Unsicher ist nur, wer zwischen verschiedenen Lagern schwankt */
const { gruppe } = require('../sortieren/baum'), EINZELN = ['Papiere', 'Bildschirmfotos', 'Grafiken und Logos'], lager = (n) => (EINZELN.includes(n) ? n : gruppe(n)), AMHAUS = ['Arbeit und Handwerk', 'Häuser und Räume', 'Autos und Fahrzeuge', 'Zähler', 'Schäden', 'Graffiti und Müll', 'Heizung und Technik'];
/* Zahlenreihe des Bildes mit den Themen vergleichen. Zu knapp oder zu schwach heißt: unsicher. */
function bildthema(reihe) {
  if (!Array.isArray(reihe) || reihe.length !== 768) return null; const L = themen().map(([n, f]) => { let best = -1; for (let i = 0; i < f.length; i += 768) { let s = 0; for (let j = 0; j < 768; j++) s += f[i + j] * reihe[j]; if (s / 32767 > best) best = s / 32767; } return [n, best]; }).sort((a, b) => b[1] - a[1]); return { thema: L[0][0], wert: L[0][1], sicher: L[0][1] > .018 && L[0][1] - (L.find(x => lager(x[0]) !== lager(L[0][0])) || [0, 0])[1] > .004, zweites: L[1][0] };
}
const LEUTE = ['Familie und Menschen', 'Landschaft und Natur', 'Essen und Trinken', 'Häuser und Räume', 'Verschiedenes'];
function einordnen({ reihe = null, ort = null, name = '', woher = '', haus = null }) {
  const w = String(woher || '').replace(/_/g, ' '), alles = w + '/' + name, b = bildthema(reihe), wo = land(ort); let t = b && b.sicher ? b.thema : null;
  if (/screenshot|bildschirmfoto|screen shot/i.test(name)) return ['Bildschirmfotos']; if (t === 'Bildschirmfotos' || t === 'Grafiken und Logos' || t === 'Papiere') return [t];
  if (haus && (!t || AMHAUS.includes(t))) return [!t || t === 'Häuser und Räume' || t === 'Autos und Fahrzeuge' ? 'Arbeit und Handwerk' : t, haus];
  const reise = /urlaub|reise|ferien|spanien|alicante|costa blanca|torrevieja|málaga|mallorca|strand|vacation|holiday/i.test(alles); if ((wo && wo !== 'zuhause') || (reise && (!t || [...LEUTE, 'Urlaub und Reisen'].includes(t)))) { if (!t || [...LEUTE, 'Urlaub und Reisen'].includes(t)) return ['Urlaub und Reisen', wo === 'Spanien' || /spanien|alicante|costa blanca|torrevieja|málaga|mallorca/i.test(alles) ? 'Spanien' : null]; }
  if (!t && /hochzeit|geburtstag|weihnacht|silvester|ostern|jugendweihe/i.test(alles)) t = 'Feiern'; return [t || 'Verschiedenes'];
}
/* blick(bytes) → { reihe } oder null; haus(name, ordner) → Name eines betreuten Hauses oder null */
function fotos(wurzel, innen, { blick = async () => null, haus = () => null } = {}) {
  const ziel = path.join(wurzel, 'Fotos'), liste = path.join(innen, 'fotos.jsonl'), da = new Map(); try { for (const z of fs.readFileSync(liste, 'utf8').split('\n')) if (z) try { const x = JSON.parse(z); if (x.weg) da.delete(x.f); else da.set(x.f, x); } catch { /* halbe Zeile */ } } catch { /* noch keine */ }
  const notiz = (x) => fs.appendFileSync(liste, JSON.stringify(x) + '\n'), putz = (o) => { for (; o.startsWith(wurzel + path.sep); o = path.dirname(o)) try { const N = fs.readdirSync(o); if (N.length && N.every(n => /^desktop\.ini$/i.test(n))) for (const n of N) { try { fs.chmodSync(path.join(o, n), 0o666); } catch { /* egal */ } fs.unlinkSync(path.join(o, n)); } fs.rmdirSync(o); } catch { break; } };
  const kopf = (p, s) => { const fd = fs.openSync(p, 'r'), k = Buffer.alloc(Math.min(262144, s.size)); try { fs.readSync(fd, k, 0, k.length, 0); } finally { fs.closeSync(fd); } return k; };
  async function wohin(p, woher, gesehen) {
    const s = fs.statSync(p), k = kopf(p, s), t = tag(k, path.basename(woher || p), s.mtimeMs); let r = gesehen || null; if (!r && s.size < 60e6 && /\.(jpe?g|png|webp)$/i.test(p)) try { r = await blick(fs.readFileSync(p)); } catch { r = null; }
    const name = path.basename(woher || p), alt = path.dirname(woher || p).split(/[\\/]/).slice(-3).join('/'); let h = null; try { h = haus(name, alt); } catch { /* ohne */ } const T = einordnen({ reihe: r && r.reihe, ort: ortVon(k), name, woher: alt, haus: h }).filter(Boolean); return { teile: [gruppe(T[0]), T[0], ...(T[1] && AMHAUS.includes(T[0]) ? [T[1]] : [[t.d === 'ohne Datum' ? t.d : t.d.slice(0, 4), T[1]].filter(Boolean).join(' ')])].map(x => x.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').slice(0, 80)), s, gesehen: !!(r && r.reihe) };
  }
  const frei = (o, n) => { const e = path.extname(n), stamm = path.basename(n, e).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').slice(0, 80); let z = path.join(o, stamm + e); for (let i = 2; fs.existsSync(z); i++) z = path.join(o, `${stamm} (${i})${e}`); return z; };
  async function nimm(p, lauf, { gesehen = null, vonOrdner = '' } = {}) {
    const f = await fp(p), alt = da.get(f); if (alt && fs.existsSync(path.join(ziel, alt.p))) return { doppelt: true, id: 'foto:' + f };
    const w = await wohin(p, vonOrdner ? path.join(vonOrdner, path.basename(p)) : p, gesehen), ordner = path.join(ziel, ...w.teile); fs.mkdirSync(ordner, { recursive: true });
    const z = frei(ordner, path.basename(p)), tmp = z + '.neu'; try { fs.copyFileSync(p, tmp); if (await fp(tmp) !== f) throw new Error('Die Kopie stimmt nicht.'); fs.utimesSync(tmp, w.s.atime, w.s.mtime); fs.renameSync(tmp, z); } catch (x) { fs.rmSync(tmp, { force: true }); throw x; }
    const x = { f, p: path.relative(ziel, z), woher: vonOrdner ? path.join(vonOrdner, path.basename(p)) : p, lauf, th: 2 }; da.set(f, x); notiz(x); return { id: 'foto:' + f, foto: true, thema: w.teile[1] };
  }
  /* Fotos aus der Zeit vor den Themen ziehen nach und nach um. Verschoben wird nur, was noch genau dort liegt, wo Papierkontor es hingelegt hat. */
  const alte = () => [...da.values()].filter(x => (x.th || 0) < 2 && fs.existsSync(path.join(ziel, x.p)));
  async function nachziehen(x) { const von = path.join(ziel, x.p), w = await wohin(von, x.woher), o = path.join(ziel, ...w.teile); let neu = von; if (path.dirname(von) !== o) { fs.mkdirSync(o, { recursive: true }); neu = frei(o, path.basename(von)); fs.renameSync(von, neu); } const y = { ...x, p: path.relative(ziel, neu), th: 2 }; try { notiz(y); } catch (e) { if (neu !== von) fs.renameSync(neu, von); throw e; } da.set(x.f, y); if (neu !== von) putz(path.dirname(von)); return w.teile[1]; }
  /* Zurücknehmen löscht nur die Kopie, und nur, wenn das Original noch genauso da ist */
  async function zurueck(lauf) { let n = 0, blieb = 0; for (const x of [...da.values()]) { if (x.lauf !== lauf) continue; const z = path.join(ziel, x.p); try { if (fs.existsSync(z)) { if (!fs.existsSync(x.woher) || await fp(x.woher) !== x.f) { blieb++; continue; } fs.unlinkSync(z); putz(path.dirname(z)); } da.delete(x.f); notiz({ f: x.f, weg: true }); n++; } catch { blieb++; } } return { n, blieb }; }
  const uebersicht = () => { const M = new Map(); for (const x of da.values()) { const t = x.th ? x.p.split(/[\\/]/)[x.th > 1 ? 1 : 0] : 'Noch nach Datum'; M.set(t, (M.get(t) || 0) + 1); } return [...M].map(([name, anzahl]) => ({ name, anzahl })).sort((a, b) => b.anzahl - a.anzahl); };
  return { nimm, zurueck, alte, nachziehen, uebersicht, anzahl: () => da.size, ziel };
}
module.exports = { fotos, tag, FOTO, bildthema, einordnen, ortVon, land };
