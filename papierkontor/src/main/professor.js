'use strict';
/* Papierkontor – Professor Wirrwarr. Er liest einen Ordner Blatt für Blatt, ohne etwas anzufassen, und schlägt eine Ordnung vor.
   Es zählt, was auf dem Papier steht. Wie der Ordner oder die Datei heißt, ist nur ein Hinweis und kann falsch sein.
   Sein Plan ist danach die Vorgabe für das Papiermonster. */
const { HAUPT } = require('../sortieren/ordnung');
const fs = require('node:fs'), path = require('node:path');
const { sauber } = require('../sortieren/erkennen'), { OFFICE } = require('./office'), { FOTO } = require('./fotos'), { TABU } = require('./aufraeumen');
const klein = (s) => String(s || '').toLowerCase().normalize('NFC');
/* Was meint jemand, der einen Ordner so nennt? */
const NAMEN = [[/versicher/, ['Versicherungen', 'Krankenkasse', 'Kfz']], [/steuer|finanzamt/, ['Steuererklärung', 'Finanzamt', 'Steuern', 'Jahresabschluss']], [/bank|konto|sparkasse|kredit|darlehen/, ['Bank', 'Verträge', 'Grundbuch und Notar']], [/\bauto|kfz|fahrzeug|pkw/, ['Kfz', 'Versicherungen', 'Steuern']], [/arzt|medizin|gesundheit|kranken/, ['Medizin', 'Krankenkasse']], [/rechnung|beleg|quittung/, ['Rechnungen', 'Ausgangsrechnungen', 'Einkauf']], [/vertrag|verträge/, ['Verträge', 'Versicherungen', 'Telefon und Internet', 'Energie und Wasser', 'Personal', 'Wohnung und Haus', 'Grundbuch und Notar']], [/grundbuch|notar/, ['Grundbuch und Notar', 'Erbe und Überschreibung']], [/rente/, ['Rente']], [/lohn|gehalt|personal/, ['Personal', 'Arbeit']], [/strom|gas\b|wasser|energie|heizung/, ['Energie und Wasser', 'Abrechnungen', 'Wohnung und Haus']], [/telefon|internet|handy/, ['Telefon und Internet']], [/urlaub|reise/, ['Reisen']], [/zeugnis|schule|ausbildung/, ['Ausbildung und Zeugnisse']], [/erbe|erbschaft/, ['Erbe und Überschreibung', 'Grundbuch und Notar']], [/spanien|ausland/, ['Ausland']]];
function falscherName(ordner, bereiche) {
  const n = klein(path.basename(ordner)), t = NAMEN.find(([re]) => re.test(n)); if (!t) return null; const alle = Object.values(bereiche).reduce((a, b) => a + b, 0), passt = Object.entries(bereiche).filter(([b]) => t[1].includes(b)).reduce((a, [, x]) => a + x, 0), top = Object.entries(bereiche).sort((a, b) => b[1] - a[1])[0];
  return alle >= 3 && passt / alle < .25 && top ? { ordner, sagt: top[0], von: alle, passt } : null;
}
/* Die KI darf Blätter zu einem Vorgang bündeln. Ihr Name dafür muss in den Blättern stehen, sonst fliegt er raus. */
function mappenPruefen(roh, L) {
  const aus = [], weg = new Set(); for (const m of roh || []) {
    const name = sauber(m && m.name, 40), I = [...new Set((Array.isArray(m && m.nummern) ? m.nummern : []).map(Number))].filter(i => Number.isInteger(i) && L[i - 1] && !weg.has(i)), W = klein(name).split(/[^\p{L}\d]+/u).filter(w => w.length > 3); if (I.length < 2 || !W.length || name === 'Unbenannt') continue;
    const T = I.filter(i => { const t = klein(L[i - 1].text); return W.some(w => t.includes(w)); }); if (T.length < 2 || T.length < I.length * .6) continue; T.forEach(i => weg.add(i)); aus.push({ name, dateien: T.map(i => L[i - 1].p) });
  } return aus;
}
function professor(innen, { schau, mappen = async () => null, ki = async () => false, melde = () => {} }) {
  const datei = path.join(innen, 'professor.json'); let plan = null, an = false, halt = false; try { plan = JSON.parse(fs.readFileSync(datei, 'utf8')); } catch { /* noch nie geweckt */ }
  const sichern = () => { fs.writeFileSync(datei + '.neu', JSON.stringify(plan)); fs.renameSync(datei + '.neu', datei); };
  async function untersuche(orte, { ausser = [], warten = async () => {}, wer = null } = {}) {
    if (an) throw new Error('Der Professor untersucht gerade schon etwas.'); an = true; halt = false; const O = orte.map(o => path.resolve(o)), sperre = ausser.map(o => path.resolve(o));
    try {
      const D = [], leereOrdner = [], Z = { ordner: 0, bytes: 0, fotos: 0, andere: 0, wolke: 0, gesperrt: 0 }, schonWeg = new Set();
      /* Wer eine ganze Festplatte nimmt, meint seine Papiere, nicht Windows und die Programme */ const platte = (o) => O.some(w => path.parse(w).root === w && (o === w || o.startsWith(w)));
      const geh = (o, t) => { if (sperre.some(s => o === s || o.startsWith(s + path.sep)) || schonWeg.has(o)) return; schonWeg.add(o); let E; try { E = fs.readdirSync(o, { withFileTypes: true }); } catch { Z.gesperrt++; return; } Z.ordner++; E = E.filter(e => !e.isSymbolicLink() && !/^(desktop\.ini|thumbs\.db|\..*|~\$.*)$/i.test(e.name)); if (!E.length) leereOrdner.push(o);
        for (const e of E) { const p = path.join(o, e.name); if (e.isDirectory()) { if (t < 24 && !(platte(o) && TABU.test(e.name))) geh(p, t + 1); continue; } if (!e.isFile()) continue; let s; try { s = fs.statSync(p); } catch { continue; } Z.bytes += s.size; const papier = /\.pdf$/i.test(e.name) || OFFICE.test(e.name), foto = !papier && FOTO.test(e.name); if (!papier && !foto) { Z.andere++; continue; } if (foto) Z.fotos++; if (!s.size || s.size > 80 * 1024 * 1024) { Z.andere++; continue; } if (s.blocks === 0 && s.size > 4096) { Z.wolke++; continue; } if (papier || /scan|beleg|rechnung|quittung|bescheid|brief|vertrag|police|urkunde|mahnung|dokument/i.test(e.name)) { if (foto) Z.fotos--; D.push({ p, s: s.size, m: Math.round(s.mtimeMs) }); } } };
      for (const o of O) geh(o, 0); const L = [], texte = new Map(), erster = new Map(), kiDa = await ki(); let angehalten = false; const beginn = Date.now();
      for (const [i, d] of D.entries()) {
        await warten(); if (halt) { angehalten = true; break; } melde({ schritt: 'professor', datei: d.p, fertig: i, gesamt: D.length, beginn }); const wurzel = O.find(o => d.p.startsWith(o + path.sep)) || O[0], von = [path.basename(wurzel) || wurzel, ...path.relative(wurzel, path.dirname(d.p)).split(path.sep).filter(Boolean)].slice(0, 4).join('/'); let r;
        try { r = await schau(d.p, { vonOrdner: von }); } catch (e) { r = { unlesbar: /password|encrypt/i.test(e.name + e.message) ? 'Mit Passwort geschützt' : 'Ließ sich nicht lesen' }; }
        const { text, sha, ...rest } = r; if (sha) { const z = erster.get(sha); if (z) { L.push({ ...d, doppelt: true, wie: z }); continue; } erster.set(sha, d.p); } if (text) texte.set(d.p, text.slice(0, 20000)); L.push({ ...d, ...rest });
      }
      const gut = L.filter(x => x.ziel), M = []; let kiGefragt = false;
      if (kiDa && !halt) { const G = new Map(); for (const x of gut.filter(x => !x.felder.zweifel.length)) { const o = O.find(o => x.p.startsWith(o + path.sep)) || O[0], k = path.join(o, path.relative(o, path.dirname(x.p)).split(path.sep)[0] || ''); if (!G.has(k)) G.set(k, []); G.get(k).push(x); }
        for (const [k, g] of G) for (let i = 0; i < g.length && !halt; i += 30) { const T = g.slice(i, i + 30).map(x => ({ p: x.p, text: texte.get(x.p) || '', titel: [x.felder.absender, x.felder.art, x.felder.datum, x.felder.betreff, x.felder.lage].filter(Boolean).join(', ') })); if (T.length < 3) continue; melde({ schritt: 'professor', denkt: true, datei: k, fertig: L.length, gesamt: D.length, beginn }); try { const a = await mappen(T.map((x, n) => `${n + 1}. ${x.titel}: ${x.text.replace(/\s+/g, ' ').slice(0, 220)}`), path.basename(k)); kiGefragt = kiGefragt || !!a; M.push(...mappenPruefen(a, T)); } catch { /* dann eben ohne */ } } }
      const MM = []; for (const m of M) { const d = MM.find(x => klein(x.name) === klein(m.name)); if (d) d.dateien.push(...m.dateien); else MM.push(m); }
      const jeOrdner = new Map(); for (const x of gut) if (!x.felder.zweifel.length) { const o = path.dirname(x.p), b = jeOrdner.get(o) || {}; b[x.felder.bereich || 'Briefe'] = (b[x.felder.bereich || 'Briefe'] || 0) + 1; jeOrdner.set(o, b); }
      plan = { am: new Date().toISOString(), wer, orte: O, ...Z, papiere: D.length, angehalten, ki: kiDa, kiMappen: kiGefragt, dauer: Date.now() - beginn, leereOrdner: leereOrdner.slice(0, 200), falsch: [...jeOrdner].map(([o, b]) => falscherName(o, b)).filter(Boolean), mappen: MM, liste: L }; sichern(); return bericht();
    } finally { an = false; melde({ schritt: 'ruhe' }); }
  }
  /* Der Plan als Übersicht: Zielordner mit den Dateien, die hineinkommen */
  function bericht() {
    if (!plan) return null; const { liste, ...b } = plan, G = new Map(); for (const x of liste) if (x.ziel) { const k = x.ziel.join('/'); if (!G.has(k)) G.set(k, { ordner: k, klaeren: x.felder.zweifel.length > 0, dateien: [] }); G.get(k).dateien.push({ p: x.p, name: path.basename(x.p), neu: x.name, von: path.dirname(x.p), absender: x.felder.absender, art: x.felder.art, datum: x.felder.datum, zweifel: x.felder.zweifel }); }
    return { ...b, gruppen: [...G.values()].sort((a, z) => a.klaeren - z.klaeren || a.ordner.localeCompare(z.ordner, 'de')), namen: liste.filter(x => x.felder && x.felder.fremderName).map(x => ({ p: x.p, haus: x.felder.objekt })), doppelt: liste.filter(x => x.doppelt).map(x => ({ p: x.p, wie: x.wie || null })), geloescht: liste.filter(x => x.ignoriert).length, unlesbar: liste.filter(x => x.unlesbar).map(x => ({ p: x.p, grund: x.unlesbar })) };
  }
  /* Danach richtet sich das Papiermonster. Hat sich die Datei seitdem geändert, gilt der Plan für sie nicht mehr. */
  let gilt = null; function vorgeben({ ohne = [], mappen: mit = [] } = {}) { if (!plan) throw new Error('Der Professor hat noch keinen Plan.'); const W = new Set(ohne), N = new Map(); for (const m of plan.mappen) if (mit.includes(m.name)) for (const p of m.dateien) if (!N.has(p)) N.set(p, m.name); gilt = new Map(); for (const x of plan.liste) if (x.ziel && !W.has(x.p)) gilt.set(x.p, { s: x.s, m: x.m, felder: { ...x.felder, ...(N.has(x.p) && !x.felder.zweifel.length ? { ordner: `${x.felder.welt === 'Geschäftlich' ? HAUPT.firma : HAUPT.privat}/Vorgänge/${N.get(x.p)}` } : {}) } }); plan.gegeben = { am: new Date().toISOString(), ohne: [...W], mappen: mit }; sichern(); return { orte: plan.orte, ohne: [...W, ...plan.liste.filter(x => !x.ziel).map(x => x.p)] }; }
  if (plan && plan.gegeben) try { vorgeben(plan.gegeben); } catch { /* alter Plan */ }
  const vorgabe = (p) => { const x = gilt && gilt.get(p); if (!x) return null; try { const s = fs.statSync(p); return s.size === x.s && Math.round(s.mtimeMs) === x.m ? x.felder : null; } catch { return null; } };
  return { untersuche, bericht, vorgeben, vorgabe, halt: () => { halt = true; }, laeuft: () => an, kennt: (p) => !!(plan && plan.liste.some(x => x.p === p) || plan && plan.leereOrdner.includes(p)), vergiss: () => { plan = null; gilt = null; fs.rmSync(datei, { force: true }); } };
}
module.exports = { professor, falscherName, mappenPruefen };
