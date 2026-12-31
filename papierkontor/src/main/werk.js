'use strict';
/* Papierkontor – das Werk: nimmt Scans und Dateien, liest, trennt, erkennt und legt ab. Immer eins nach dem anderen. */
const fs = require('node:fs'), path = require('node:path');
const LESEN = require('./lesen'), { trennen } = require('../sortieren/trennen'), { officeText, OFFICE } = require('./office'), { sprache } = require('../sortieren/sprache'), VS = require('../sortieren/verstehen'), { bildthema } = require('./fotos');
const buchstaben = (t) => String(t || '').replace(/[^\p{L}\d]/gu, '').length;

/* rastern(bytes): PDF ohne Text → Bilder je Seite, macht das Fenster. modell(text): Mistral fragen oder null. melde(stand): Anzeige */
function werk(archiv, { rastern, foto = null, blick = async () => null, modell: frag = async () => null, melde = () => {}, lesen: L0 = LESEN, zaehle = () => {} } = {}) {
  /* Was der Professor schon gelesen hat, muss das Monster nicht noch einmal lesen */
  const gelesen = new Map(), gefragt = new Map(), merk = (m, k, v) => { if (m.size > 4000) m.delete(m.keys().next().value); m.set(k, v); return v; };
  /* Handyfotos mit 12 und mehr Megapixeln werden zum Lesen verkleinert. Ins PDF kommt trotzdem das Original. */
  const GROSS = 4300, bild = async (b) => { const m = L0.bildmass(b); if (!m || !m.b || Math.max(m.b, m.h) <= GROSS) return L0.bildLesen(b); const k = await blick(b, { max: 3600 }); if (!k || !k.klein) return L0.bildLesen(b); const l = await L0.bildLesen(Buffer.from(k.klein)), f = Math.max(m.b, m.h) / 3600; return { ...l, worte: k.breit === m.b ? (l.worte || []).map(w => ({ ...w, x0: w.x0 * f, y0: w.y0 * f, x1: w.x1 * f, y1: w.y1 * f })) : [] }; };
  const lesen = { ...L0, bildLesen: async (b) => { const k = archiv.sha(b); return gelesen.get(k) || merk(gelesen, k, await bild(b)); } };
  const modell = async (t, woher = {}) => { const vorbilder = archiv.vorbilder ? archiv.vorbilder(t) : [], k = archiv.sha(Buffer.from(t + JSON.stringify(vorbilder) + (archiv.lernheft ? archiv.lernheft().merksaetze.join() : ''))); woher = { ...woher, vorbilder }; if (gefragt.has(k)) return gefragt.get(k); const an = Date.now(); let r = null; try { r = VS.echteWorte(await frag(t, woher), t, sprache(t).es); } finally { if (r) { kiZeit += Date.now() - an; zaehle('msKi', Date.now() - an); zaehle('kiFragen', 1); } } return r ? merk(gefragt, k, r) : r; }; let kiZeit = 0;
  const gemessen = async (f) => { const an = Date.now(), k = kiZeit; try { return await f(); } finally { zaehle('msLesen', Math.max(0, Date.now() - an - (kiZeit - k))); } };
  let kette = Promise.resolve(); const nacheinander = (f) => { const p = kette.then(f, f); kette = p.catch(() => {}); return p; };

  async function lege(inhalt, text, mehr) {
    let r = null, m = null; const { erkennen } = require('../sortieren/erkennen'), e = erkennen(text, archiv.wahl());
    if ((e.zweifel.length || e.art === 'Schreiben' || sprache(text).es) && buchstaben(text) > 60) { melde({ schritt: 'erkennen', datei: mehr.quelle }); try { m = await modell(text, { datei: mehr.quelle, ordner: mehr.vonOrdner }); } catch { m = null; } }
    r = archiv.ablegen({ inhalt, text, modell: m, ...mehr }); melde({ schritt: r.ignoriert ? 'ignoriert' : 'abgelegt', akte: r.akte, doppelt: r.doppelt }); return r;
  }
  /* bilder: [{ bild, dpi, hinten }] in richtiger Reihenfolge */
  async function bilderAblegen(bilder, { quelle = 'Scan', einzeln = false, herkunft = [], mehr = {} } = {}) {
    const S = []; for (const [i, b] of bilder.entries()) { melde({ schritt: 'lesen', seite: i + 1, von: bilder.length }); S.push({ ...b, ...(await lesen.bildLesen(b.bild)) }); }
    /* Leere Rückseiten fallen weg: keine Zeichen und als Bild deutlich kleiner als die volle Seite. Ein Foto auf der Rückseite bleibt also. Vorderseiten bleiben immer. */
    const groesstes = Math.max(...S.map(s => s.bild.length)), leer = s => (s.klar ?? buchstaben(s.text)) < 6;
    const voll = S.filter(s => !(s.hinten && leer(s) && s.bild.length < groesstes * .7)), aus = [];
    const gruppen = einzeln ? [voll.map((_, i) => i)] : trennen(voll.map(s => s.text), archiv.wahl());
    for (const g of gruppen) {
      const T = g.map(i => voll[i]), text = T.map(s => s.text).join('\n\f\n'), mitText = T.filter(s => !leer(s)), sicher = mitText.length ? Math.round(mitText.reduce((a, s) => a + s.sicher, 0) / mitText.length) : 0;
      aus.push(await lege(await lesen.pdfBauen(T), text, { ...mehr, quelle, sicher, seiten: T.length, herkunft: [...herkunft.map(h => gruppen.length > 1 ? h + ':' + g[0] : h), archiv.sha(Buffer.concat(T.map(s => s.bild)))] }));
    }
    return { abgelegt: aus, leer: S.length - voll.length };
  }
  async function dateiAblegen(p) {
    const b = fs.readFileSync(p), name = path.basename(p); if (!b.length) throw new Error('Die Datei ist leer.');
    const schon = archiv.kennt(b); if (schon) { melde({ schritt: 'abgelegt', akte: schon, doppelt: true }); archiv.eingangErledigt(p); return { abgelegt: [{ doppelt: true, akte: schon }] }; }
    let r; const aus = path.relative(archiv.eingang, path.dirname(p)).split(path.sep).filter(x => x && x !== '..').slice(0, 4).join('/'), mehr = aus ? { vonOrdner: aus } : {};
    if (archiv.geloescht(b)) { archiv.eingangErledigt(p); return { abgelegt: [{ ignoriert: true, akte: { zweifel: [] } }] }; }
    if (OFFICE.test(name)) { const t = officeText(b, name); r = { abgelegt: [await lege(b, t, { quelle: name, endung: path.extname(name).toLowerCase(), seiten: 1, ...mehr })] }; }
    else if (foto && /\.(heic|heif|tiff?|webp)$/i.test(name)) { const f = await foto(p, { vonOrdner: aus }); melde({ schritt: 'foto', datei: name, thema: f && f.thema }); archiv.eingangErledigt(p); return { abgelegt: [], foto: 1 }; }
    else if (b.subarray(0, 1024).includes('%PDF-')) {
      melde({ schritt: 'lesen', datei: name }); let seiten = await lesen.pdfText(b), sicher = null;
      /* Heruntergeladene PDFs bleiben Byte für Byte, wie sie sind. Fehlt der Text, wird er nur fürs Suchen gelesen. */
      if (buchstaben(seiten.join('')) < 40 * Math.min(seiten.length, 3)) {
        const bilder = await rastern(b); seiten = []; let s = 0; for (const [i, x] of bilder.entries()) { melde({ schritt: 'lesen', datei: name, seite: i + 1, von: bilder.length }); const l = await lesen.bildLesen(x); seiten.push(l.text); s += l.sicher; } sicher = bilder.length ? Math.round(s / bilder.length) : 0;
      }
      r = { abgelegt: [await lege(b, seiten.join('\n\f\n'), { quelle: name, sicher, seiten: seiten.length, ...mehr })] };
    } else {
      /* Bilder aus dem Netz heißen oft .jpg und sind etwas anderes */ if (!lesen.bildmass(b) && foto && /\.(jpe?g|png)$/i.test(name) && (b.toString('latin1', 8, 12) === 'WEBP' || b.toString('latin1', 0, 3) === 'GIF' || /ftyp(heic|avif|mif1)/.test(b.toString('latin1', 4, 12)))) { const f = await foto(p, { vonOrdner: aus }); melde({ schritt: 'foto', datei: name, thema: f && f.thema }); archiv.eingangErledigt(p); return { abgelegt: [], foto: 1 }; }
      if (!lesen.bildmass(b)) throw new Error('Das ist kein PDF, JPG oder PNG.');
      /* Ein Foto ohne lesbaren Text ist ein Foto und kein Schriftstück */
      if (foto && b.length > 6000) {
        melde({ schritt: 'ansehen', datei: name }); let g = null; try { g = await blick(b, { sehen: true }); } catch { /* dann entscheidet der Text */ } const th = g && g.reihe ? bildthema(g.reihe) : null, klarFoto = th && th.sicher && !['Papiere', 'Bildschirmfotos', 'Grafiken und Logos'].includes(th.thema) && th.zweites !== 'Papiere';
        let l = null; if (!klarFoto) { melde({ schritt: 'lesen', datei: name }); l = await lesen.bildLesen(b); } if (klarFoto || buchstaben(l.text) < 40 || l.klar < 30) { const f = await foto(p, { gesehen: g, vonOrdner: aus }); melde({ schritt: 'foto', datei: name, thema: f && f.thema }); archiv.eingangErledigt(p); return { abgelegt: [], foto: 1 }; }
      }
      r = await bilderAblegen([{ bild: b }], { quelle: name, einzeln: true, herkunft: [archiv.sha(b)], mehr });
    }
    archiv.eingangErledigt(p); return r;
  }
  /* Beim Aufräumen des Rechners: nur lesen, das Original bleibt, wo es ist. Abgelegt wird nur, was eindeutig ein Papier von oder an uns ist. */
  async function vonPlatte(p, { trotzdem = false, lauf = null, vonOrdner = null, vorgabe = null, nurSchau = false } = {}) {
    const b = fs.readFileSync(p), name = path.basename(p), schon = archiv.kennt(b); if (schon) return { doppelt: true, id: schon.id }; if (archiv.geloescht(b)) return { ignoriert: true }; let texte, sicher = null, bild = null, seitenzahl, endung = null;
    if (b.subarray(0, 1024).includes('%PDF-')) {
      texte = await lesen.pdfText(b); seitenzahl = texte.length;
      if (buchstaben(texte.join('')) < 40 * Math.min(texte.length, 3)) { if (seitenzahl > 80 && !trotzdem) return { gelassen: ['Sehr viele Seiten ohne Text'] }; const B = await rastern(b); texte = []; let s = 0; for (const x of B) { const l = await lesen.bildLesen(x); texte.push(l.text); s += l.sicher; } sicher = B.length ? Math.round(s / B.length) : 0; }
    } else if (OFFICE.test(name)) { texte = [officeText(b, name)]; seitenzahl = 1; endung = path.extname(name).toLowerCase(); if (!texte[0]) return { gelassen: ['Kein Text darin'] };
    } else { if (!lesen.bildmass(b)) return { gelassen: ['Kein PDF und kein Bild'] }; const l = await lesen.bildLesen(b); if (!l.text && !trotzdem) return { gelassen: ['Kein Text darauf'] }; texte = [l.text]; sicher = l.sicher; seitenzahl = 1; bild = { bild: b, ...l }; }
    const text = texte.join('\n\f\n'), { erkennen } = require('../sortieren/erkennen'); let e = erkennen(text, archiv.wahl()), m = null;
    if ((e.zweifel.length || e.art === 'Schreiben' || (nurSchau && (!e.bereich || e.bereich === 'Briefe'))) && buchstaben(text) > 60 && (e.eigen || nurSchau || seitenzahl < 12)) { try { m = await modell(text, { datei: name, ordner: vonOrdner }); } catch { m = null; } if (m) e = erkennen(text, { ...archiv.wahl(), modell: m }); }
    if (nurSchau) return { ...archiv.vorschau({ inhalt: b, text, modell: m, sicher, quelle: name, endung, vonOrdner }), text, seiten: seitenzahl, sha: archiv.sha(b) };
    if (!trotzdem) {
      const amtlich = ['Urkunde', 'Bescheid', 'Versicherungsschein', 'Kontoauszug'].includes(e.art), beleg = ['Rechnung', 'Quittung', 'Mahnung'].includes(e.art) && seitenzahl <= 6;
      if (!e.eigen && !e.vonMir && !beleg && !(amtlich && seitenzahl <= 60)) return { gelassen: [seitenzahl > 20 ? 'Sieht nach Anleitung oder Buch aus' : 'Nicht an euch gerichtet'] };
      if (e.zweifel.length) return { gelassen: e.zweifel }; if (sicher !== null && sicher < 40) return { gelassen: ['Schlecht lesbar'] };
    }
    const r = archiv.ablegen({ inhalt: bild ? await lesen.pdfBauen([bild]) : b, text, modell: m, quelle: name, sicher, seiten: seitenzahl, woher: p, lauf, endung, vorgabe, vonOrdner: vonOrdner || path.basename(path.dirname(p)), herkunft: [archiv.sha(b)] }); return { ignoriert: r.ignoriert, doppelt: r.doppelt, id: r.akte.id };
  }
  const groesse = new Map();
  /* Eingang abarbeiten. Dateien, die noch wachsen (Download, Scanner schreibt), kommen erst beim nächsten Mal dran. */
  async function eingang({ warten = 1500, frist = 600000, weiter = () => true } = {}) {
    const L = archiv.wartend(); if (!L.length) return { fertig: 0, fehler: [] }; const beginn = Date.now();
    for (const p of L) { try { const s = fs.statSync(p); groesse.set(p, s.size + ':' + s.mtimeMs); } catch { groesse.delete(p); } } await new Promise(r => setTimeout(r, warten));
    let fertig = 0; const fehler = [];
    /* Nach jedem Blatt kann jemand anderes drankommen: ein Scan, der Professor, das Aufräumen */
    for (const [i, p] of L.entries()) {
      if (!weiter()) { groesse.clear(); break; }
      await nacheinander(async () => {
        try { const s = fs.statSync(p); if (groesse.get(p) !== s.size + ':' + s.mtimeMs) return; } catch { return; }
        melde({ schritt: 'eingang', datei: path.basename(p), nr: i + 1, gesamt: L.length, beginn });
        try { let uhr; await Promise.race([gemessen(() => dateiAblegen(p)), new Promise((_, n) => { uhr = setTimeout(() => n(new Error('Das Lesen dauert zu lange.')), frist); })]).finally(() => clearTimeout(uhr)); fertig++; }
        catch (e) { if (/EBUSY|EPERM|EACCES/.test(e.code)) return; fehler.push({ datei: path.basename(p), grund: /password|encrypt/i.test(e.name + e.message) ? 'Das PDF ist mit einem Passwort geschützt.' : /Invalid PDF|structure/i.test(e.message) ? 'Das PDF ist beschädigt.' : e.message }); if (fs.existsSync(p) && !/ENOSPC/.test(e.code)) archiv.gehtNicht(p); }
        finally { groesse.delete(p); }
      });
    }
    melde({ schritt: 'ruhe' }); return { fertig, fehler, offen: archiv.wartend().length };
  }
  /* Unklares noch einmal lesen: Ist der Text Buchstabensalat, wird das Blatt neu gelesen. Danach liest das Sprachmodell den Zusammenhang. */
  async function nachlesen(id) {
    const a = archiv.akte(id, true); let text = a.text, neu = null, sicher = null;
    if (!a.endung && !sprache(text).lesbar && a.seiten <= 12) try { const b = fs.readFileSync(archiv.pfad(id)); if (b.subarray(0, 1024).includes('%PDF-')) { const T = []; let s = 0; for (const x of await rastern(b)) { const l = await lesen.bildLesen(x); T.push(l.text); s += l.sicher; } const t = T.join('\n\f\n'); if (sprache(t).lesbar || buchstaben(t) > buchstaben(text) * 1.5) { text = neu = t; sicher = T.length ? Math.round(s / T.length) : null; } } } catch { /* dann bleibt der alte Text */ }
    let m = null; if (buchstaben(text) > 60) { try { m = await modell(text, { datei: a.quelle, ordner: a.vonOrdner }); } catch { m = null; } if (!m && !neu) return { ohneKi: true }; } return archiv.nachgelesen(id, { modell: m, text: neu, sicher });
  }
  return { vonPlatte: (p, w) => nacheinander(() => { let uhr; return Promise.race([gemessen(() => vonPlatte(p, w)), new Promise((_, n) => { uhr = setTimeout(() => n(new Error('Das Lesen dauert zu lange.')), 900000); })]).finally(() => clearTimeout(uhr)); }), eingang, nachlesen: (id) => nacheinander(() => gemessen(() => nachlesen(id))), scan: (b, w) => nacheinander(() => gemessen(() => bilderAblegen(b, w)).finally(() => melde({ schritt: 'ruhe' }))) };
}
module.exports = { werk };
