'use strict';
/* Nachtschicht: Ein Leser geht die ganze Ablage durch, Blatt für Blatt, am liebsten nachts, wenn keiner am Rechner sitzt.
   Er räumt nichts um. Er merkt sich nur, wo er anderer Meinung ist, und legt das morgens vor. Die Meinungen bleiben stehen:
   Hat jede Nacht ein anderer Dienst, zählt am Ende, was mehrere sagen. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), VS = require('../sortieren/verstehen'), { lage } = require('../sortieren/demokratie'), BAUM = require('../sortieren/baum');
const LESER = ['mistral', 'qwen', 'ibm'], LESEN = [...LESER, 'richter'], VON = 22, BIS = 6, STILLE = 600;

/* archiv: das offene Archiv · leser(): wer ist da · fragen(akte, leser): eine Antwort oder null · leerlauf(): Sekunden ohne Maus und Tastatur */
function nachtschicht(archiv, { leser, fragen, richter = async () => null, urteilen = async () => null, wecken = async () => {}, leerlauf = () => 0, uhr = () => new Date() }) {
  const datei = path.join(archiv.innen, 'nachtschicht.json'); let D = { v: 1, dienst: null, stimmen: {}, urteile: {}, fertig: {}, lassen: {}, bericht: null }, offen = 0, pauseBis = 0, patzer = 0, plan = null;
  try { const j = JSON.parse(fs.readFileSync(datei, 'utf8')); if (j && j.v === 1) D = { ...D, ...j }; } catch { /* noch nie gearbeitet */ }
  const sichern = () => { fs.writeFileSync(datei + '.neu', JSON.stringify(D)); fs.renameSync(datei + '.neu', datei); offen = 0; };
  /* Der Fingerabdruck hängt am Text. Wird ein Blatt besser gelesen, wird auch neu gefragt. */
  const druck = (a) => crypto.createHash('sha1').update(String(a.text || '')).digest('hex').slice(0, 12);
  const lesbar = (a) => !a.doppelt && !/^7 /.test(a.pfad) && String(a.text || '').trim().length >= 80;
  const selbst = (a) => !!(a.geaendert || a.bestaetigt);
  const stimme = (a, k) => { const s = (D.stimmen[a.id] || {})[k]; return s && s.d === druck(a) ? s : null; };
  const imOrdner = (a, wo) => !wo || (BAUM.aussenPfad(a.pfad, archiv.betrieb ? archiv.betrieb() : null) + '/').startsWith(wo + '/');
  const reihe = (k, wo = null) => archiv.alle().filter(a => imOrdner(a, wo) && lesbar(a) && !selbst(a) && !stimme(a, k));
  /* Streitfälle: mehrere Meinungen, keine doppelt. Dafür ist die Richterin da. Ändert sich eine Stimme, wird neu verhandelt. */
  const meinungen = (a) => (LESER.filter(k => (stimme(a, k) || {}).t).length > 1 ? LESER : LESEN).map(k => [k, stimme(a, k)]).filter(([, s]) => s && s.t);
  const sache = (E) => E.map(([, s]) => s.t).sort().join('|');
  const spruch = (a, E) => { const u = D.urteile[a.id]; return u && u.d === druck(a) && u.aus === sache(E) ? u : null; };
  const streit = () => archiv.alle().filter(a => { if (!D.stimmen[a.id] || D.lassen[a.id] || !lesbar(a) || selbst(a)) return false; const E = meinungen(a); return lage(E.map(([, s]) => ({ thema: s.t }))).art === 'streit' && !spruch(a, E); });
  const wer = () => (D.dienst ? (D.dienst.wer === 'richter' ? (D.dienst.lesen ? ['richter'] : []) : D.dienst.wer === 'alle' ? LESER : [D.dienst.wer]) : []);
  const nachts = () => { const h = uhr().getHours(); return h >= VON || h < BIS; };
  const darf = () => !!D.dienst && Date.now() > pauseBis && (D.dienst.art === 'jetzt' || (nachts() && leerlauf() >= STILLE));
  /* Damit der Rechner nicht einschläft, bevor die Schicht anfängt */
  const wachBleiben = () => !!D.dienst && (D.dienst.art === 'jetzt' || nachts() || uhr().getHours() >= VON - 2);

  function dienst(w, art = 'nacht', { wo = null, lesen = false } = {}) { if (!w) { if (D.dienst) { D.dienst = null; plan = null; sichern(); } return stand(); } if (w !== 'alle' && w !== 'richter' && !LESER.includes(w)) throw new Error('Diesen Leser gibt es nicht.'); D.dienst = { wer: w, art: art === 'jetzt' ? 'jetzt' : 'nacht', seit: new Date().toISOString(), gelesen: 0, ...(wo ? { wo } : {}), ...(lesen ? { lesen: true } : {}) }; plan = null; pauseBis = 0; patzer = 0; sichern(); return stand(); }
  /* Ein Blatt. → null, wenn gerade nichts geht, sonst wer was liest */
  async function schritt(melde = () => {}) {
    if (!D.dienst) return null; const alle = async () => [...await leser(), ...(D.dienst && D.dienst.lesen ? [await richter()] : [])].filter(Boolean), da = await alle(); let L = da.filter(x => x.modell && wer().includes(x.k)); if (!L.length && (D.dienst.wer !== 'richter' || D.dienst.lesen)) { await wecken(); L = (await alle()).filter(x => x.modell && wer().includes(x.k)); if (!L.length) { pauseBis = Date.now() + 300000; return null; } }
    if (!plan || !plan.ids.length) { plan = null; for (const k of LESEN) { const x = L.find(y => y.k === k); if (!x) continue; const ids = reihe(k, D.dienst.wo).map(a => a.id); if (ids.length) { plan = { x, ids, gesamt: ids.length, nr: 0, beginn: Date.now() }; break; } if (!D.dienst.wo) D.fertig[k] = D.fertig[k] || new Date().toISOString(); } if (!plan && !D.dienst.lesen) { const ri = await richter(), ids = ri && ri.modell ? streit().map(a => a.id) : []; if (ids.length) plan = { x: ri, recht: true, ids, gesamt: ids.length, nr: 0, beginn: Date.now() }; } if (!plan) { D.bericht = { am: new Date().toISOString(), wer: D.dienst.wer, gelesen: D.dienst.gelesen, wo: D.dienst.wo || null }; D.dienst = null; sichern(); return { fertig: true }; } }
    const id = plan.ids.shift(), x = plan.x; let a; try { a = archiv.akte(id, true); } catch { return { weiter: true }; } if (!lesbar(a) || selbst(a)) return { weiter: true };
    plan.nr++; melde({ leser: x.figur || x.name, recht: !!plan.recht, tracht: x.k, nr: plan.nr, gesamt: plan.gesamt, beginn: plan.beginn, datei: a.absender || a.quelle });
    if (plan.recht) { const E = meinungen(a); let u; try { u = await urteilen(a, E.map(([, s]) => ({ thema: s.t, fundstelle: s.q })), x); patzer = 0; } catch (e) { if (++patzer >= 3) { pauseBis = Date.now() + 300000; patzer = 0; plan = null; } return { fehler: e.message }; } D.urteile[id] = { d: druck(a), aus: sache(E), ...(u ? { t: u.thema, q: u.fundstelle, g: u.grund } : {}) }; if (++offen >= 5 || !plan.ids.length) sichern(); return { geurteilt: id }; }
    let m; try { m = await fragen(a, x); patzer = 0; } catch (e) { /* Ollama weg oder überlastet: Das Blatt kommt später noch einmal dran */ plan.ids.push(id); plan.nr--; if (++patzer >= 3) { pauseBis = Date.now() + 300000; patzer = 0; plan = null; } return { fehler: e.message }; }
    if (!D.dienst) return null; const s = { d: druck(a) }; if (m && m.thema && m.thema !== VS.UNBEKANNT) Object.assign(s, { t: m.thema, s: m.sicher, b: !!VS.belegt(m, a.text), q: String(m.fundstelle || '').slice(0, 140) }); (D.stimmen[id] = D.stimmen[id] || {})[x.k] = s; D.dienst.gelesen++; if (!plan.ids.length && !D.dienst.wo) D.fertig[x.k] = new Date().toISOString(); if (++offen >= 10 || !plan.ids.length) sichern(); return { gelesen: id };
  }
  function pause() { if (plan) plan = null; if (offen) sichern(); }

  /* Derselbe Ort unter anderem Namen ist kein Widerspruch: Die Wohnung in Spanien ist auch eine eigene Wohnung. */
  const gleich = (jetzt, t) => { if (!jetzt) return true; if (jetzt === t) return true; const [h, o] = jetzt.split(': '), [g, p] = t.split(': '); return (h === 'Spanien' && g !== 'Spanien') || (o === p && h !== 'Privat' && g !== 'Privat'); };
  const FEST = ['fein', 'muster', 'anbieter', 'zwilling', 'mensch'];
  /* Was kommt auf den Tisch? Sagt einer allein etwas anderes, muss er sich sicher sein und es belegen. Gegen eine feste Regel braucht es zwei. */
  function funde() {
    const G = new Map(); let n = 0; const namen = { mistral: 'Mistral', qwen: 'Qwen', ibm: 'IBM', richter: 'Richterin Gemma' };
    for (const a of archiv.alle()) {
      if (!D.stimmen[a.id] || D.lassen[a.id] || !lesbar(a) || selbst(a)) continue; const jetzt = VS.themaAus(a.pfad); if (!jetzt) continue; const E = meinungen(a); if (!E.length) continue;
      const P = E.map(([k, s]) => ({ k, s, thema: gleich(jetzt, s.t) ? jetzt : s.t })), W = lage(P), fest = FEST.includes((a.quellen || {}).platz); let t = W.thema, X = P.filter(p => p.thema === t), recht = null;
      if (W.art === 'streit') { const u = spruch(a, E); if (!u || !u.t || fest) continue; t = gleich(jetzt, u.t) ? jetzt : u.t; recht = u; X = P.filter(p => p.thema === t); } if (!t || t === jetzt) continue;
      if (W.art === 'einer' && (fest || !X[0].s.b || X[0].s.s !== 'hoch')) continue; if (!recht && !X.some(p => p.s.b)) continue; const beleg = X.find(p => p.s.b) || X[0];
      const ziel = archiv.zielVon(a, t); if (!ziel || ziel === a.pfad.split('/').slice(0, -1).join('/')) continue; n++; const key = jetzt + '>' + t; if (!G.has(key)) G.set(key, { von: jetzt, nach: t, blaetter: [] }); G.get(key).blaetter.push({ id: a.id, name: a.pfad.split('/').pop(), absender: a.absender, ordner: a.pfad.split('/').slice(0, -1).join('/'), ziel, wer: [...X.map(p => namen[p.k]), ...(recht ? ['Richterin Gemma'] : [])], stelle: (recht && recht.q) || beleg.s.q, grund: recht ? recht.g : null, recht: !!recht, stark: recht ? 1.5 : X.length });
    }
    const L = [...G.values()].map(g => ({ ...g, stark: Math.max(...g.blaetter.map(b => b.stark)), blaetter: g.blaetter.sort((x, y) => y.stark - x.stark) })).sort((x, y) => y.stark - x.stark || y.blaetter.length - x.blaetter.length); return { n, gruppen: L };
  }
  function nehmen(ids, thema) { let gut = 0; const nicht = []; for (const id of ids) try { archiv.platzNehmen(id, thema); gut++; } catch (e) { nicht.push({ id, grund: e.message }); } return { gut, nicht }; }
  function lassen(ids) { for (const id of ids) D.lassen[id] = 1; sichern(); return ids.length; }
  function stand() { const N = Object.fromEntries(LESER.map(k => [k, { offen: reihe(k).length, fertig: D.fertig[k] || null }])); return { dienst: D.dienst, leser: N, bericht: D.bericht, streit: streit().length, gerade: plan ? plan.x.k : null, arbeitet: !!plan && darf(), wartet: !!D.dienst && D.dienst.art === 'nacht' && !darf() }; }
  return { dienst, schritt, pause, darf, wachBleiben, funde, nehmen, lassen, stand, gesehen: () => { D.bericht = null; sichern(); return true; } };
}
module.exports = { nachtschicht };
