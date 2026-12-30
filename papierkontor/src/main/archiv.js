'use strict';
/* Papierkontor – das Archiv. Ganz normale Ordner auf der Festplatte, dazu ein Verzeichnis zum Suchen.
   Regel Nummer eins: Kein Blatt geht verloren. Erst schreiben, dann zurücklesen, dann erst den Eingang leeren.
   Was der Eingang hergibt, liegt noch 30 Tage in „.papierkontor/eingang-erledigt“. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { erkennen, ablage, ichNamen, REGELN } = require('../sortieren/erkennen'), { betraege } = require('../sortieren/betrag'), { einordnen, personen } = require('../sortieren/welt');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const glatt = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();
const gleich = (a, b) => glatt(a) === glatt(b);
const FREI = /^(gmail|googlemail|gmx|web|t-online|outlook|hotmail|yahoo|icloud|freenet|posteo|mailbox)\./;
const DATEIEN = /\.(pdf|jpe?g|png)$/i, BELEG = new Set(['Rechnung', 'Quittung']);

/* In eine Nebendatei schreiben, auf die Platte zwingen, zurücklesen. Der Aufrufer benennt sie dann um. */
function sicherSchreiben(ziel, daten) {
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  const tmp = ziel + '.' + crypto.randomBytes(4).toString('hex') + '.neu', fd = fs.openSync(tmp, 'wx');
  try { let n = 0; while (n < daten.length) n += fs.writeSync(fd, daten, n, daten.length - n); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  if (sha(fs.readFileSync(tmp)) !== sha(daten)) { fs.unlinkSync(tmp); throw new Error('Die Datei ließ sich nicht richtig schreiben. Ist das Laufwerk in Ordnung?'); }
  return tmp;
}
/* Nie etwas überschreiben: Gibt es den Namen schon, kommt eine Zahl dahinter */
function freierName(ordner, name) {
  const e = path.extname(name), s = name.slice(0, name.length - e.length);
  for (let i = 1; ; i++) { const p = path.join(ordner, i === 1 ? name : `${s} (${i})${e}`); if (!fs.existsSync(p)) return p; }
}
/* Verschieben, auch über Laufwerke hinweg */
function schieben(a, b) {
  fs.mkdirSync(path.dirname(b), { recursive: true });
  try { fs.renameSync(a, b); } catch (e) { if (e.code !== 'EXDEV') throw e; const t = sicherSchreiben(b, fs.readFileSync(a)); fs.renameSync(t, b); fs.unlinkSync(a); }
}

function archiv(wurzel) {
  wurzel = path.resolve(wurzel);
  const innen = path.join(wurzel, '.papierkontor'), datei = path.join(innen, 'verzeichnis.json'), eingang = path.join(wurzel, 'Eingang'), ablageort = path.join(wurzel, 'Ablage'), erledigt = path.join(innen, 'eingang-erledigt'), nichtgeht = path.join(eingang, 'Geht nicht');
  for (const o of [innen, eingang, ablageort, erledigt]) fs.mkdirSync(o, { recursive: true });

  let v = { fassung: 1, akten: [], kontakte: [], ich: [], leute: {} };
  if (fs.existsSync(datei) || fs.existsSync(datei + '.vorher')) {
    let gut = null; for (const d of [datei, datei + '.vorher']) { try { gut = JSON.parse(fs.readFileSync(d, 'utf8')); break; } catch { /* nächste */ } }
    if (!gut) throw new Error('Das Verzeichnis ist beschädigt: ' + datei); v = { ...v, ...gut };
  }
  const speichern = () => { const t = sicherSchreiben(datei, Buffer.from(JSON.stringify(v))); if (fs.existsSync(datei)) fs.copyFileSync(datei, datei + '.vorher'); fs.renameSync(t, datei); };
  const drin = (p) => { const r = path.relative(ablageort, p); if (!r || r.startsWith('..') || path.isAbsolute(r)) throw new Error('Dieser Platz liegt außerhalb der Ablage.'); return p; };
  const finde = (id) => { const a = v.akten.find(x => x.id === id); if (!a) throw new Error('Dieses Schriftstück gibt es nicht mehr.'); return a; };
  const ort = (a) => drin(path.join(ablageort, ...a.pfad.split('/')));
  const relativ = (p) => path.relative(ablageort, p).split(path.sep).join('/');
  const ohneText = ({ text, finger, ...a }) => a;
  /* Leere Ordner verschwinden, der oberste bleibt */
  const leereWeg = (o, oben) => { o = path.resolve(o); while (o !== oben && o.startsWith(oben + path.sep)) { try { fs.rmdirSync(o); } catch { return; } o = path.dirname(o); } };

  /* inhalt: fertiges PDF. herkunft: Fingerabdrücke dessen, woraus es entstand, damit nichts doppelt abgelegt wird */
  const felder = (e, text) => { /* Private Rechnungen gehören nicht in die Buchhaltung */ const beleg = BELEG.has(e.art) && (e.welt === 'Geschäftlich' || !(v.leute.firma || []).length); return { welt: e.welt, person: e.person, gemein: !!e.gemein, absender: e.absender, art: e.art, datum: e.datum, nummern: e.nummern, steuerjahr: e.steuerjahr, betreff: e.betreff, bereich: e.bereich, lage: e.lage || null, zweifel: e.zweifel, beleg, betrag: beleg ? betraege(text) : null, regeln: REGELN }; };
  const wahl = () => ({ kontakte: v.kontakte, ich: ichNamen(v.ich), firma: ichNamen(v.leute.firma), weitere: ichNamen(v.leute.weitere), gemeinsam: ichNamen(v.leute.gemeinsam) });
  function ablegen({ inhalt, text, herkunft = [], quelle = '', modell = null, sicher = null, seiten = 1 }) {
    const finger = [...new Set([sha(inhalt), ...herkunft])], schon = v.akten.find(a => a.finger.some(f => finger.includes(f)));
    if (schon) return { doppelt: true, akte: ohneText(schon) };
    const e = erkennen(text, { ...wahl(), modell }); if (sicher !== null && sicher < 40) e.zweifel.push('Schlecht lesbar');
    const z = ablage(e), ziel = drin(freierName(path.join(ablageort, ...z.ordner), z.name)); fs.renameSync(sicherSchreiben(ziel, inhalt), ziel);
    const a = { id: crypto.randomUUID(), pfad: relativ(ziel), finger, quelle, seiten, am: new Date().toISOString(), ...felder(e, text), modell, sicher, text: String(text).slice(0, 400000) };
    v.akten.push(a); try { speichern(); } catch (x) { v.akten.pop(); fs.unlinkSync(ziel); throw x; }
    return { doppelt: false, akte: ohneText(a) };
  }

  /* Die Regeln sind besser geworden: Was niemand von Hand geändert hat, wird neu erkannt und zieht um */
  function neuErkennen(alle = false) {
    let n = 0; for (const a of v.akten) {
      if (a.geaendert || (!alle && (a.regeln || 0) >= REGELN)) continue; const alt = ort(a); if (!fs.existsSync(alt)) continue; const e = erkennen(a.text, { ...wahl(), modell: a.modell || null }); if (a.sicher != null && a.sicher < 40) e.zweifel.push('Schlecht lesbar');
      const z = ablage(e), soll = path.join(ablageort, ...z.ordner, z.name), vorher = { ...a }; let neu = alt;
      try { if (path.resolve(soll) !== path.resolve(alt)) { neu = drin(freierName(path.dirname(soll), path.basename(soll))); schieben(alt, neu); } Object.assign(a, felder(e, a.text), { pfad: relativ(neu) }); speichern(); n++; } catch (x) { if (neu !== alt && fs.existsSync(neu) && !fs.existsSync(alt)) schieben(neu, alt); Object.assign(a, vorher); throw x; }
      leereWeg(path.dirname(alt), ablageort);
    } return n;
  }

  /* Woran erkennt man den Absender beim nächsten Mal? An der eigenen Internetadresse oder an der Zeile im Briefkopf */
  function lernen(a, name) {
    const eigen = ichNamen(v.ich).map(glatt), t = glatt(a.text), neu = new Set();
    for (const x of a.text.matchAll(/(?:www\.|@|https?:\/\/)([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})/gi)) { const d = x[1].toLowerCase().replace(/^www\./, ''); if (!FREI.test(d) && !eigen.some(i => i.includes(d) || d.includes(i))) neu.add(d); }
    if (t.includes(glatt(name))) neu.add(name);
    if (a.absender && !gleich(a.absender, name) && t.includes(glatt(a.absender)) && !eigen.some(i => glatt(a.absender).includes(i))) neu.add(a.absender);
    let k = v.kontakte.find(x => gleich(x.name, name)); if (!k) v.kontakte.push(k = { name, auch: [] });
    const liste = [...neu].slice(0, 6); for (const o of v.kontakte) if (o !== k) o.auch = o.auch.filter(x => !liste.some(n => gleich(n, x)));      // ein Merkmal gehört nur einem
    k.auch = [...new Set([...k.auch, ...liste])]; return liste.length > 0;
  }

  function aendern(id, w) {
    const vorher = JSON.stringify(v), a = finde(id), alt = ort(a); if (!fs.existsSync(alt)) throw new Error('Die Datei wurde außerhalb von Papierkontor verschoben: ' + a.pfad);
    const name = String(w.absender ?? a.absender ?? '').trim(), datum = w.datum ?? a.datum;
    if (!name) throw new Error('Bitte den Absender eintragen.'); if (!/^\d{4}-\d\d-\d\d$/.test(datum || '')) throw new Error('Bitte das Datum des Briefes eintragen.');
    const welt = w.welt === undefined ? a.welt : w.welt; if (!welt && (v.leute.firma || []).length) throw new Error('Bitte wählen: privat oder geschäftlich.');
    const gelernt = !gleich(name, a.absender) || a.zweifel.length ? lernen(a, name) : false;
    Object.assign(a, { absender: name, datum, art: w.art || a.art, zweifel: [], geaendert: new Date().toISOString() });
    a.welt = welt || 'Privat'; if (w.person !== undefined) a.person = String(w.person).trim().slice(0, 60) || null; if (a.welt === 'Geschäftlich') a.person = null; if (w.welt) { const k = v.kontakte.find(x => gleich(x.name, name)); if (k) k.welt = w.welt; }
    if (w.steuerjahr !== undefined) a.steuerjahr = /^\d{4}$/.test(w.steuerjahr) ? w.steuerjahr : null;
    if (w.betreff !== undefined) a.betreff = String(w.betreff).trim().slice(0, 60) || null;
    if (w.vertrag !== undefined) { const x = String(w.vertrag).trim(); if (x) a.nummern.vertrag = x; else delete a.nummern.vertrag; }
    if (w.beleg !== undefined) a.beleg = !!w.beleg; if (a.beleg && !a.betrag) a.betrag = betraege(a.text);
    if (w.brutto !== undefined) { const t = String(w.brutto).trim(); if (!t) a.betrag = null; else { const n = Number(t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); if (!Number.isFinite(n)) { v = JSON.parse(vorher); throw new Error('Der Betrag ist keine Zahl.'); } if (!a.betrag || a.betrag.brutto !== n) a.betrag = { brutto: n, netto: null, steuer: null, satz: null, geprueft: false, vonHand: true }; } }
    if (w.bereich !== undefined) a.bereich = w.bereich || null; else if (w.art && w.art !== JSON.parse(vorher).akten.find(x => x.id === id).art) a.bereich = null; if (!a.bereich) a.bereich = einordnen(a, a.text, wahl()).bereich; if (a.bereich === 'Steuererklärung') { const z = [...personen(ichNamen(v.ich)), ...personen(ichNamen(v.leute.gemeinsam)), 'Familie']; a.gemein = !a.person || z.some(x => gleich(x, a.person)); } if (w.lage !== undefined) a.lage = String(w.lage).trim().slice(0, 60) || null;
    const z = ablage({ ...a, zweifel: [] }), soll = path.join(ablageort, ...z.ordner, z.name); let neu = alt;
    try { if (path.resolve(soll) !== path.resolve(alt)) { neu = drin(freierName(path.dirname(soll), path.basename(soll))); schieben(alt, neu); a.pfad = relativ(neu); } speichern(); }
    catch (e) { if (neu !== alt && fs.existsSync(neu) && !fs.existsSync(alt)) schieben(neu, alt); v = JSON.parse(vorher); throw e; }
    leereWeg(path.dirname(alt), ablageort); return { akte: ohneText(a), gelernt };
  }

  /* Zurücknehmen: aus Ablage und Verzeichnis heraus, das PDF bleibt unter „.papierkontor/zurueckgenommen“ liegen */
  function zuruecknehmen(id) {
    const a = finde(id), p = ort(a), ziel = freierName(path.join(innen, 'zurueckgenommen'), path.basename(p)); schieben(p, ziel);
    v.akten = v.akten.filter(x => x !== a); try { speichern(); } catch (e) { schieben(ziel, p); v.akten.push(a); throw e; }
    leereWeg(path.dirname(p), ablageort); return ziel;
  }

  function eingangErledigt(p) { const z = freierName(path.join(erledigt, new Date().toISOString().slice(0, 10)), path.basename(p)); schieben(p, z); leereWeg(path.dirname(p), eingang); return z; }
  function gehtNicht(p) { const z = freierName(nichtgeht, path.basename(p)); schieben(p, z); leereWeg(path.dirname(p), eingang); return z; }
  function altesWeg(tage = 30, jetzt = Date.now()) { for (const n of fs.readdirSync(erledigt)) if (/^\d{4}-\d\d-\d\d$/.test(n) && jetzt - Date.parse(n) > tage * 864e5) fs.rmSync(path.join(erledigt, n), { recursive: true, force: true }); }
  function wartend() {
    const r = []; (function g(o, tiefe) { if (tiefe > 8) return; for (const e of fs.readdirSync(o, { withFileTypes: true })) { const p = path.join(o, e.name); if (e.name.startsWith('.') || p === nichtgeht) continue; if (e.isDirectory()) g(p, tiefe + 1); else if (e.isFile() && DATEIEN.test(e.name)) r.push(p); } })(eingang, 0); return r.sort();
  }

  const heu = (a) => glatt([a.absender, a.art, a.datum, a.datum && a.datum.split('-').reverse().join('.'), a.betreff, Object.values(a.nummern).join(' '), a.pfad, a.text].join(' '));
  function suchen(q = '', { klaeren = false, monat = null, max = 300 } = {}) {
    const w = glatt(q).split(' ').filter(Boolean); let L = v.akten;
    if (klaeren) L = L.filter(a => a.zweifel.length); if (monat) L = L.filter(a => a.beleg && !a.zweifel.length && String(a.datum).startsWith(monat));
    if (w.length) L = L.filter(a => { const h = heu(a); return w.every(x => h.includes(x)); });
    return [...L].sort((a, b) => (monat ? String(a.datum).localeCompare(b.datum) : b.am.localeCompare(a.am))).slice(0, max).map(ohneText);
  }
  function monate() {
    const m = {}; for (const a of v.akten) { if (!a.beleg || a.zweifel.length || !a.datum) continue; const k = a.datum.slice(0, 7), x = m[k] = m[k] || { monat: k, anzahl: 0, brutto: 0, ohne: 0 }; x.anzahl++; if (a.betrag && a.betrag.brutto != null) x.brutto = Math.round((x.brutto + a.betrag.brutto) * 100) / 100; else x.ohne++; }
    return Object.values(m).sort((a, b) => b.monat.localeCompare(a.monat));
  }
  /* Ein Ordner je Monat für die Buchhaltung: alle Belege unverändert und eine Liste dazu */
  function monatspaket(monat, nach) {
    if (!/^\d{4}-\d\d$/.test(monat)) throw new Error('Kein Monat gewählt.'); const L = suchen('', { monat, max: Infinity }); if (!L.length) throw new Error('In diesem Monat gibt es keine Belege.');
    let o = path.join(nach, 'Ausgaben ' + monat); for (let i = 2; fs.existsSync(o); i++) o = path.join(nach, `Ausgaben ${monat} (${i})`); fs.mkdirSync(o, { recursive: true });
    const f = (n) => (n == null ? '' : n.toFixed(2).replace('.', ',')), q = (s) => { s = String(s ?? ''); return '"' + (/^[=+@\t\r]|^-(?!\d)/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"'; };
    const z = [['Nr.', 'Belegdatum', 'Lieferant', 'Art', 'Rechnungsnummer', 'Netto', 'Steuer', 'Brutto', 'Geprüft', 'Datei']];
    L.forEach((a, i) => { const n = String(i + 1).padStart(3, '0') + ' ' + path.basename(a.pfad), b = a.betrag || {}; fs.copyFileSync(ort(a), path.join(o, n), fs.constants.COPYFILE_EXCL); z.push([i + 1, a.datum.split('-').reverse().join('.'), a.absender, a.art, a.nummern.rechnung || '', f(b.netto), f(b.steuer), f(b.brutto), b.geprueft ? 'Summe geht auf' : 'bitte ansehen', n]); });
    fs.writeFileSync(path.join(o, `Ausgaben ${monat}.csv`), '\ufeff' + z.map(r => r.map(q).join(';')).join('\r\n') + '\r\n'); return { ordner: o, anzahl: L.length };
  }

  altesWeg();
  return {
    wurzel, eingang, ablageort, ablegen, aendern, zuruecknehmen, eingangErledigt, gehtNicht, altesWeg, wartend, suchen, monate, monatspaket, sha,
    pfad: (id) => ort(finde(id)), akte: (id) => ohneText(finde(id)), wahl, neuErkennen,
    kennt: (b) => { const f = sha(b), a = v.akten.find(x => x.finger.includes(f)); return a ? ohneText(a) : null; },
    absender: () => [...new Set([...v.kontakte.map(k => k.name), ...v.akten.map(a => a.absender)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de')),
    ich: (l) => { if (l) { v.ich = l.map(s => String(s).trim()).filter(s => s.length > 2).slice(0, 20); speichern(); } return v.ich; },
    leute: (l) => { if (l) { for (const k of ['firma', 'weitere', 'gemeinsam']) if (Array.isArray(l[k])) v.leute[k] = l[k].map(x => String(x).trim()).filter(x => x.length > 2).slice(0, 40); speichern(); } return { firma: v.leute.firma || [], weitere: v.leute.weitere || [], gemeinsam: v.leute.gemeinsam || [] }; },
    personen: () => [...new Set([...personen(ichNamen(v.ich)), ...personen(ichNamen(v.leute.gemeinsam)), ...personen(ichNamen(v.leute.weitere)), ...v.akten.map(a => a.person)].filter(Boolean))],
    zahlen: () => ({ gesamt: v.akten.length, klaeren: v.akten.filter(a => a.zweifel.length).length })
  };
}
/* Das ganze Archiv an einen anderen Ort bringen: kopieren, jede Datei vergleichen, und erst dann den alten Ordner leeren */
function umziehen(von, nach) {
  von = path.resolve(von); nach = path.resolve(nach); if (nach === von || nach.startsWith(von + path.sep) || von.startsWith(nach + path.sep)) throw new Error('Der neue Ordner darf nicht im alten liegen.');
  if (fs.existsSync(nach) && fs.readdirSync(nach).length) throw new Error('Der neue Ordner ist nicht leer: ' + nach);
  const L = []; (function g(o) { for (const e of fs.readdirSync(o, { withFileTypes: true })) { const p = path.join(o, e.name); if (e.isDirectory()) g(p); else if (e.isFile()) L.push(path.relative(von, p)); } })(von);
  for (const r of L) { const b = fs.readFileSync(path.join(von, r)); const z = path.join(nach, r); fs.renameSync(sicherSchreiben(z, b), z); } archiv(nach);
  for (const r of L) if (sha(fs.readFileSync(path.join(von, r))) !== sha(fs.readFileSync(path.join(nach, r))) && !/verzeichnis\.json/.test(r)) throw new Error('Beim Umzug stimmt eine Datei nicht überein: ' + r);
  let rest = false; try { fs.rmSync(von, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { rest = true; } return { ordner: nach, dateien: L.length, rest: rest || fs.existsSync(von) };
}
/* Liegt der Ordner in einer Cloud? Dann verlassen die Papiere den Rechner. */
function wolke(p, env = process.env) { const n = path.resolve(p); for (const k of ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) if (env[k] && (n + path.sep).toLowerCase().startsWith(path.resolve(env[k]).toLowerCase() + path.sep)) return 'OneDrive'; const m = /(onedrive|dropbox|google ?drive|icloud ?drive|mobile documents|cloudstorage|nextcloud)/i.exec(n); return m ? ({ onedrive: 'OneDrive', dropbox: 'Dropbox', nextcloud: 'Nextcloud', 'mobile documents': 'iCloud', 'icloud drive': 'iCloud', iclouddrive: 'iCloud' }[m[1].toLowerCase()] || (/google/i.test(m[1]) ? 'Google Drive' : 'einer Cloud')) : null; }
module.exports = { archiv, sha, umziehen, wolke };
