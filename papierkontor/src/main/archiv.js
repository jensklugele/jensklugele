'use strict';
/* Papierkontor – das Archiv. Ganz normale Ordner auf der Festplatte, dazu ein Verzeichnis zum Suchen.
   Regel Nummer eins: Kein Blatt geht verloren. Erst schreiben, dann zurücklesen, dann erst den Eingang leeren.
   Was der Eingang hergibt, liegt noch 30 Tage in „.papierkontor/eingang-erledigt“. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { erkennen, ordnen, ablage, ichNamen, REGELN } = require('../sortieren/erkennen'), { betraege } = require('../sortieren/betrag'), { einordnen, personen } = require('../sortieren/welt'), OBJ = require('../sortieren/objekte'), ORD = require('../sortieren/ordnung'), { ordnerart } = require('../sortieren/ordnerart'), { gedaechtnis } = require('./gedaechtnis'), VS = require('../sortieren/verstehen');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const glatt = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();
const gleich = (a, b) => glatt(a) === glatt(b);
const FREI = /^(gmail|googlemail|gmx|web|t-online|outlook|hotmail|yahoo|icloud|freenet|posteo|mailbox)\./;
const DATEIEN = /\.(pdf|jpe?g|png|docx|xlsx|odt|ods|heic|heif|tiff?|webp)$/i, BELEG = new Set(['Rechnung', 'Quittung']);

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
  const innen = path.join(wurzel, '.papierkontor'), datei = path.join(innen, 'verzeichnis.json'), zugang = path.join(innen, 'zugang.jsonl'), eingang = path.join(wurzel, 'Eingang'), ablageort = path.join(wurzel, 'Ablage'), erledigt = path.join(innen, 'eingang-erledigt'), nichtgeht = path.join(eingang, 'Geht nicht');
  for (const o of [innen, eingang, ablageort, erledigt]) fs.mkdirSync(o, { recursive: true });

  let alterStand = false, v = { fassung: 1, akten: [], kontakte: [], ich: [], leute: {} };
  if (fs.existsSync(datei) || fs.existsSync(datei + '.vorher')) {
    let gut = null; for (const d of [datei, datei + '.vorher']) { try { gut = JSON.parse(fs.readFileSync(d, 'utf8')); alterStand = d !== datei; break; } catch { /* nächste */ } }
    if (!gut && fs.existsSync(zugang)) gut = {}; if (!gut) throw new Error('Das Verzeichnis ist beschädigt: ' + datei); v = { ...v, ...gut };
  }
  /* Neues kommt als Zeile in „zugang.jsonl“, das ganze Verzeichnis wird nur ab und zu geschrieben. Sonst wären es bei tausenden Papieren jedes Mal viele Megabyte. */
  let offen = 0; for (const q of alterStand ? [zugang + '.vorher', zugang] : [zugang]) if (fs.existsSync(q)) { const da = new Map(v.akten.map((a, i) => [a.id, i])), wegIds = new Set(v.weg || []); for (const z of fs.readFileSync(q, 'utf8').split('\n')) if (z) try { const a = JSON.parse(z); if (wegIds.has(a.id)) continue; const i = da.get(a.id); if (i === undefined) { da.set(a.id, v.akten.push(a) - 1); offen++; } else if (a.stand && a.stand > (v.akten[i].stand || '')) { v.akten[i] = a; offen++; } } catch { /* halbe Zeile nach Stromausfall */ } }
  const anhaengen = (a) => { const fd = fs.openSync(zugang, 'a'); try { fs.writeSync(fd, '\n' + JSON.stringify(a) + '\n'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } if (++offen >= 100) speichern(); };
  const speichern = () => { const t = sicherSchreiben(datei, Buffer.from(JSON.stringify(v))); if (fs.existsSync(datei)) fs.copyFileSync(datei, datei + '.vorher'); fs.renameSync(t, datei); offen = 0; if (fs.existsSync(zugang)) fs.renameSync(zugang, zugang + '.vorher'); };
  /* Beim großen Umräumen steht jeder Umzug erst in „umzug.jsonl“, dann zieht die Datei. So findet sich nach einem Stromausfall alles wieder, ohne das ganze Verzeichnis tausendmal zu schreiben. */
  const umzugDatei = path.join(innen, 'umzug.jsonl'), umzugNotiz = (a, neu) => fs.appendFileSync(umzugDatei, JSON.stringify({ id: a.id, von: a.pfad, nach: neu }) + '\n');
  if (fs.existsSync(umzugDatei)) { const M = new Map(v.akten.map(a => [a.id, a])), da = (p) => fs.existsSync(path.join(ablageort, ...p.split('/'))); for (const z of fs.readFileSync(umzugDatei, 'utf8').split('\n')) if (z) try { const u = JSON.parse(z), a = M.get(u.id); if (a && a.pfad === u.von && !da(u.von) && da(u.nach)) { a.pfad = u.nach; a.regeln = 0; } } catch { /* halbe Zeile */ } speichern(); fs.unlinkSync(umzugDatei); }
  if (!fs.existsSync(datei) && !alterStand) speichern();
  const drin = (p) => { const r = path.relative(ablageort, p); if (!r || r.startsWith('..') || path.isAbsolute(r)) throw new Error('Dieser Platz liegt außerhalb der Ablage.'); return p; };
  const finde = (id) => { const a = v.akten.find(x => x.id === id); if (!a) throw new Error('Dieses Schriftstück gibt es nicht mehr.'); return a; };
  const ort = (a) => drin(path.join(ablageort, ...a.pfad.split('/')));
  const relativ = (p) => path.relative(ablageort, p).split(path.sep).join('/');
  const ohneText = ({ text, finger, tf, ...a }) => a;
  /* Leere Ordner verschwinden, der oberste bleibt */
  const leereWeg = (o, oben) => { o = path.resolve(o); while (o !== oben && o.startsWith(oben + path.sep)) { try { const N = fs.readdirSync(o); if (N.length && N.every(n => /^(desktop\.ini|kundendaten\.txt)$/i.test(n))) { try { fs.chmodSync(o, 0o777); } catch { /* egal */ } for (const n of N) fs.unlinkSync(path.join(o, n)); } fs.rmdirSync(o); } catch { return; } o = path.dirname(o); } };

  /* inhalt: fertiges PDF. herkunft: Fingerabdrücke dessen, woraus es entstand, damit nichts doppelt abgelegt wird */
  const felder = (e, text) => { /* Private Rechnungen gehören nicht in die Buchhaltung */ if (e.quellen && BELEG.has(e.art)) { const g = betraege(text); if (g.brutto != null) e.quellen.betrag = g.geprueft ? 'gerechnet' : 'gelesen'; } const beleg = BELEG.has(e.art) && !e.vonMir && (e.welt === 'Geschäftlich' || !(v.leute.firma || []).length); return { quellen: e.quellen || {}, vermutet: e.vermutet || null, unter: e.unter || null, vonMir: !!e.vonMir, welt: e.welt, person: e.person, gemein: !!e.gemein, absender: e.absender, art: e.art, datum: e.datum, nummern: e.nummern, steuerjahr: e.steuerjahr, betreff: e.betreff, bereich: e.bereich, lage: e.lage || null, objekt: e.objekt || null, objektK: e.objektK || null, fremderName: !!e.fremderName, abschluss: !!e.abschluss, fach: e.fach || null, eigenheim: e.eigenheim || null, betrieb: e.betrieb || null, dienst: e.dienst || null, fachFest: e.fachFest || null, wohnungK: e.wohnungK || null, vorgang: e.vorgang || null, fristen: e.fristen || [], besitz: e.besitz || null, doppelt: !!e.doppelt, bereichFest: !!e.bereichFest, platz: e.platz || null, themaFest: e.themaFest || null, thema: e.thema || null, meinung: e.meinung || null, zweifel: e.zweifel, beleg, betrag: beleg ? betraege(text) : null, regeln: REGELN }; };
  /* Welche Häuser sind bekannt, und welche Anschriften sind die eigenen? */
  const merkObjekt = (e) => { if (!e.objektK) return; v.objekte = v.objekte || {}; if ((v.kunden || {})[e.objektK]) return; const da = v.objekte[e.objektK] && ORD.nurStrasse(v.objekte[e.objektK]); if (!da || e.objekt.length > da.length) v.objekte[e.objektK] = e.objekt; };
  const eigeneAdressen = () => { const N = [...personen(ichNamen(v.ich)), ...personen(ichNamen(v.leute.gemeinsam))].flatMap(p => p.split(' ')); return [...v.ich, ...(v.leute.firma || []), ...(v.anschriften || [])].flatMap(x => OBJ.adressen(x, N)).map(a => a.k); };
  const firmaSuchen = () => { if ((v.leute.firma || []).length || v.leute.gefragt) return; const nn = [...new Set(personen(ichNamen(v.ich)).map(p => p.split(' ').pop()))]; if (!nn.length) return; const f = OBJ.firmaFinden(v.akten.map(a => a.text), nn); if (f.length) v.leute = { ...v.leute, firma: f, gefunden: true }; };
  /* Internetadresse → Absender, nur wenn sie eindeutig ist */
  let netz = {}; const DOM = /(?:www\.|@|https?:\/\/)([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})/gi, domLernen = (L) => { const Z = {}; for (const [text, e] of L) { if (!e.absender || !e.quellen || e.quellen.absender === 'ki' || e.bereich === 'Objekte' || e.vonMir) continue; for (const d of new Set([...String(text).slice(0, 6000).matchAll(DOM)].map(m => m[1].toLowerCase().replace(/^www\./, '')))) { if (FREI.test(d) || (v.leute.firma || []).some(f => glatt(f).split(' ').filter(w => w.length > 5).every(w => d.includes(w)))) continue; const z = Z[d] = Z[d] || {}, da = Object.keys(z).find(n => glatt(n).slice(0, 14) === glatt(e.absender).slice(0, 14)); if (da) { z[da]++; if (e.absender.length > da.length && e.absender.length < 80) { z[e.absender] = z[da]; delete z[da]; } } else z[e.absender] = 1; } } netz = { ...(v.kundenNetz || {}) }; for (const [d, z] of Object.entries(Z)) { const S = Object.entries(z).sort((a, b) => b[1] - a[1]), n = S.reduce((s, x) => s + x[1], 0); if (S[0][1] >= 2 && S[0][1] / n > .6) netz[d] = S[0][0]; } };
  /* Die Kunden aus Kontor: welches Haus gehört zu wem? Danach richten sich Schreibweise und Abgleich der Verträge. */
  function kundenEinlesen(j) {
    if (!j || !Array.isArray(j.kunden)) throw new Error('Das ist keine Kundenliste aus Kontor.'); const K = {}, O = {}, zu = (text, k, betreut) => { for (const a0 of OBJ.adressen(text)) { const kurz = ORD.nurStrasse(a0.name), a = kurz === a0.name ? a0 : { ...a0, name: kurz, k: OBJ.schluessel(kurz, a0.k.split('#')[1]) }; const da = K[a.k], haus = a.name + ' ' + a.nr; if (!da) K[a.k] = { haus, betreut: !!betreut, ...(k ? { kunde: String(k.name || '').slice(0, 120), kdnr: String(k.kdnr || ''), verwaltung: String(k.verwaltung || '').slice(0, 120), adresse: (k.adresse || []).map(String).slice(0, 6) } : {}) }; else { if (betreut) da.betreut = true; if (k && !da.kunde) Object.assign(da, { kunde: String(k.name || ''), kdnr: String(k.kdnr || ''), verwaltung: String(k.verwaltung || ''), adresse: (k.adresse || []).map(String).slice(0, 6) }); if (a.nr.length > da.haus.split(' ').pop().length) da.haus = haus; } } };
    for (const o of j.rechnungsobjekte || []) zu(String(o), null, true); for (const k of j.kunden) { for (const o of k.objekte || []) zu(String(typeof o === 'string' ? o : (o && (o.name || o.objekt)) || ''), k, true); zu(String(k.name || '').replace(/^WEG\s+/i, ''), k, false); }
    v.kunden = K; v.kundenNetz = Object.fromEntries(Object.entries(j.verwaltungen || {}).filter(([d, n]) => typeof n === 'string' && n && !FREI.test(d)).map(([d, n]) => [d.toLowerCase(), n.slice(0, 80)])); v.objekte = { ...(v.objekte || {}) }; for (const [k, x] of Object.entries(K)) v.objekte[k] = x.haus; v.kundenStand = j.erstellt || new Date().toISOString(); speichern(); return Object.keys(K).length;
  }
  /* Haus für Haus: Gibt es einen Vertrag? */
  function abgleich() {
    const M = new Map(), nimm = (k, h) => { if (!M.has(k)) M.set(k, { k, haus: h, vertraege: 0, winterdienst: 0, schluessel: 0, uebergaben: 0, angebote: 0, betreut: false }); return M.get(k); }; for (const [k, x] of Object.entries(v.kunden || {})) if (x.betreut) Object.assign(nimm(k, x.haus), { betreut: true, kunde: x.kunde || null, kdnr: x.kdnr || null, verwaltung: x.verwaltung || null });
    for (const a of v.akten) { if (a.bereich !== 'Objekte' || !a.objekt) continue; const x = nimm(a.objektK || glatt(a.objekt), a.objekt); if (a.dienst === 'Winterdienst') x.winterdienst++; else if (a.dienst === 'Schlüsselprotokolle') x.schluessel++; else if (a.dienst === 'Wohnungsübergaben') x.uebergaben++; else if (a.art === 'Vertrag') x.vertraege++; else if (a.art === 'Angebot') x.angebote++; const kd = (v.kunden || {})[a.objektK]; if (kd && !x.kunde) Object.assign(x, { kunde: kd.kunde || null, kdnr: kd.kdnr || null, verwaltung: kd.verwaltung || null }); }
    return { stand: v.kundenStand || null, haeuser: [...M.values()].sort((a, b) => a.haus.localeCompare(b.haus, 'de')) };
  }
  /* Neben den Verträgen eines Hauses liegt ein kleines Blatt mit den Kundendaten */
  const BLATT = 'Kundendaten.txt', kundenblaetter = () => { for (const a of v.akten) { const k = a.bereich === 'Objekte' && a.objektK && !a.zweifel.length && (v.kunden || {})[a.objektK]; if (!k || !k.kunde) continue; const o = path.dirname(ort(a)); if (path.basename(path.dirname(o)) !== 'Verträge' || !o.startsWith(ablageort)) continue; const p = path.join(o, BLATT), t = '\ufeff' + ['Kundendaten aus Kontor', '', 'Haus: ' + k.haus, 'Kunde: ' + k.kunde, 'Kundennummer: ' + (k.kdnr || 'keine'), ...(k.verwaltung ? ['Verwaltung: ' + k.verwaltung] : []), ...(k.adresse && k.adresse.length ? ['Anschrift: ' + k.adresse.join(', ')] : []), '', 'Dieses Blatt schreibt Papierkontor selbst.'].join('\r\n'); try { if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== t) fs.writeFileSync(p, t); } catch { /* nur eine Beigabe */ } } };
  const wahl = () => ({ aemter: v.aemter || [], ordnerRegeln: v.ordnerRegeln || {}, wohnungen: v.wohnungen || {}, kunden: v.kunden || {}, gemietet: (v.gemietet || []).flatMap(x => OBJ.adressen(x)).map(a => a.k), auch: v.auch || {}, domaenen: netz, eigeneAdressen: eigeneAdressen(), objekte: v.objekte || {}, kontakte: v.kontakte, ich: ichNamen(v.ich), firma: ichNamen(v.leute.firma), weitere: ichNamen(v.leute.weitere), gemeinsam: ichNamen(v.leute.gemeinsam) });
  const mitEndung = (n, e) => (e && /^\.[a-z]{3,4}$/.test(e) ? n.replace(/\.pdf$/, e) : n);
  /* Gleicher Text, andere Datei: vielleicht doppelt. Entscheiden soll das ein Mensch, denn die eine Fassung kann unterschrieben sein. */
  const textkern = (t) => glatt(t).replace(/[^\p{L}\d]+/gu, ' ').trim(), textfinger = (t) => { const k = textkern(t); return k.length > 120 ? 't:' + sha(Buffer.from(k)) : null; };
  const menge = (t) => new Set(textkern(t).split(' ').filter(w => w.length > 3 || /\d/.test(w))), anteil = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, a.size + b.size - n); }, ziffern = (m) => new Set([...m].filter(w => /\d/.test(w)));
  function zwilling(e, text, tf, scan) {
    if (!tf) return null; const g = v.akten.find(a => a.tf === tf); if (g) return g; if (!scan || !e.datum) return null; let m = null;
    return v.akten.find(a => { if (a.datum !== e.datum || a.absender !== e.absender || !a.text) return false; m = m || menge(text); const o = menge(a.text); return anteil(m, o) > .85 && anteil(ziffern(m), ziffern(o)) > .85; }) || null;
  }
  const geloescht = (finger) => (v.ignoriert || []).some(f => finger.includes(f));
  /* vorgabe: der Plan des Professors. Was er beim Lesen festgelegt hat, gilt beim Ablegen genauso. */
  const VORGABE = ['welt', 'person', 'gemein', 'absender', 'art', 'datum', 'steuerjahr', 'betreff', 'bereich', 'unter', 'lage', 'objekt', 'objektK', 'fremderName', 'abschluss', 'fach', 'eigenheim', 'betrieb', 'dienst', 'nummern', 'quellen', 'vermutet', 'fachFest', 'wohnungK', 'vorgang', 'fristen', 'besitz', 'platz', 'themaFest', 'thema', 'meinung'];
  /* Seite zwei eines Briefes hat keinen Briefkopf, aber dieselbe Vorgangsnummer. Dann gehört sie zu dem, was schon da ist. */
  function vomVorgang(e, id) { if (!e.vorgang || !(e.absender === 'Unbekannt' || e.zweifel.some(z => /Absender nicht|Kein Datum|Privat oder|Für wen/.test(z)))) return; const a = v.akten.find(x => x.id !== id && x.absender !== 'Unbekannt' && x.vorgang === e.vorgang && !x.zweifel.length && x.absender); if (!a) return; for (const k of ['absender', 'welt', 'person', 'bereich', 'objekt', 'objektK', 'wohnungK', 'fachFest', 'dienst']) e[k] = a[k] ?? null; if (!e.datum) e.datum = a.datum; e.abschluss = false; e.quellen = { ...e.quellen, absender: 'vorgang' }; e.zweifel = e.zweifel.filter(z => !/Absender nicht|Kein Datum|Privat oder|Für wen|Steuerjahr/.test(z)); e.platz = a.ordner ? e.platz : a.platz; }
  const hausKlar = (e) => e.bereich === 'Objekte' && !!(e.fachFest || (e.dienst && (v.kunden || {})[e.objektK]));
  /* Kommen Regeln und Sprachmodell nicht weiter, hilft der Vergleich: Wo liegen die Blätter, die diesem ähnlich sind? */
  const G = gedaechtnis(), ungeklaert = (e) => e.zweifel.some(z => !/^(Vielleicht doppelt|Schlecht lesbar)$/.test(z));
  function ausErfahrung(e, text, id = null) {
    if (!ungeklaert(e)) return; G.bauen(v.akten); const x = G.aehnlich(text, { ohne: id }); if (!x) return; const a = x.akte, haus = a.bereich === 'Objekte' && !(e.bereich === 'Objekte' && e.objektK), fremd = a.welt === 'Privat' && a.person && a.person !== 'Familie' && !glatt(text).includes(glatt(a.person).split(' ')[0]);
    if (!x.sicher || haus || fremd || (e.meinung && e.meinung.ziel && e.meinung.ziel.split('/')[0] !== a.pfad.split('/')[0])) { if (!e.meinung) e.meinung = { ziel: haus ? null : a.pfad.split('/').slice(0, -1).join('/'), wie: a.id }; return; }
    for (const k of ['welt', 'person', 'bereich', 'wohnungK', 'dienst', 'fachFest', 'themaFest', 'abschluss', 'fach']) e[k] = a[k] ?? null; if (a.abschluss && !e.steuerjahr) { if (!e.datum) { e.abschluss = false; return; } e.steuerjahr = e.datum.slice(0, 4); }
    const beleg = ['Rechnung', 'Quittung', 'Mahnung'].includes(e.art) && e.welt === 'Geschäftlich'; e.bereichFest = true; e.zweifel = e.zweifel.filter(z => !(beleg ? /Absender nicht|Privat oder|Für wen/ : /Absender nicht|Privat oder|Für wen|Steuerjahr|Kein Datum/).test(z)); if (!e.absender) e.absender = 'Unbekannt'; e.quellen = { ...e.quellen, platz: 'aehnlich' }; delete e.meinung; e.platz = ORD.platz(e, text, wahl());
  }
  function bestimme({ text, tf, modell, sicher, quelle, vonOrdner, vorgabe, endung }) {
    const e = erkennen(text, { ...wahl(), modell, altname: path.parse(quelle).name, vonOrdner: vonOrdner || '', endung: endung || path.extname(quelle) }); if (vorgabe) { for (const k of VORGABE) if (vorgabe[k] !== undefined) e[k] = vorgabe[k]; if (vorgabe.ordner) e.ordner = neueWelt(vorgabe.ordner); e.zweifel = (vorgabe.zweifel || []).filter(z => !/^(Schlecht lesbar|Vielleicht doppelt)$/.test(z)); }
    if (!vorgabe) { vomVorgang(e, null); ausErfahrung(e, text); } if (sicher !== null && sicher < 40 && !hausKlar(e)) e.zweifel.push('Schlecht lesbar'); const zw = zwilling(e, text, tf, sicher !== null); if (zw) e.doppelt = true; if (vonOrdner) Object.assign(e, { vonOrdner }); if (vonOrdner || e.objekt) e.altname = path.parse(quelle).name; return { e, zw };
  }
  /* Nur ansehen: Wo käme das hin? Es wird nichts geschrieben. */
  function vorschau({ inhalt, text, modell = null, sicher = null, quelle = '', endung = null, vonOrdner = null }) { const { e } = bestimme({ text, tf: textfinger(text), modell, sicher, quelle, vonOrdner, endung }), z = ablage(e); return { ziel: z.ordner, name: mitEndung(z.name, endung), felder: { ...Object.fromEntries(VORGABE.map(k => [k, e[k] ?? null])), zweifel: e.zweifel } }; }
  function ablegen({ inhalt, text, herkunft = [], quelle = '', modell = null, sicher = null, seiten = 1, woher = null, lauf = null, endung = null, vonOrdner = null, vorgabe = null }) {
    const finger = [...new Set([sha(inhalt), ...herkunft])], schon = v.akten.find(a => a.finger.some(f => finger.includes(f)));
    if (schon) return { doppelt: true, akte: ohneText(schon) };
    const tf = textfinger(text); if (geloescht([...finger, tf])) return { ignoriert: true, akte: { id: null, absender: null, zweifel: [], art: 'Gelöscht' } };
    const { e, zw } = bestimme({ text, tf, modell, sicher, quelle, vonOrdner, vorgabe, endung }), z = ablage(e), ziel = drin(freierName(path.join(ablageort, ...z.ordner), mitEndung(z.name, endung))); fs.renameSync(sicherSchreiben(ziel, inhalt), ziel);
    const a = { id: crypto.randomUUID(), pfad: relativ(ziel), finger, quelle, seiten, bytes: inhalt.length, am: new Date().toISOString(), ...felder(e, text), ...(e.ordner ? { ordner: e.ordner } : {}), ...(tf ? { tf } : {}), ...(zw ? { zwilling: zw.id } : {}), modell, sicher, ...(woher ? { woher } : {}), ...(lauf ? { lauf } : {}), ...(vonOrdner ? { vonOrdner } : {}), ...(vonOrdner || e.objekt ? { altname: path.parse(quelle).name } : {}), ...(endung ? { endung } : {}), text: String(text).slice(0, 400000) };
    merkObjekt(e); besitzMerken(a); v.akten.push(a); try { anhaengen(a); } catch (x) { v.akten.pop(); fs.unlinkSync(ziel); throw x; } wohnungenNachziehen();
    return { doppelt: false, akte: ohneText(a) };
  }

  const alt0 = (a) => a.altname || path.parse(a.quelle || '').name, les = (a) => erkennen(a.text, { ...wahl(), modell: a.modell || null, altname: alt0(a), vonOrdner: a.vonOrdner || '', endung: a.endung || '' });
  function einer(a) {
    const alt = ort(a); if (!fs.existsSync(alt)) return 0; const e = les(a); vomVorgang(e, a.id); ausErfahrung(e, a.text, a.id); if (a.sicher != null && a.sicher < 40 && !hausKlar(e)) e.zweifel.push('Schlecht lesbar'); if (a.zwilling && v.akten.some(x => x.id === a.zwilling)) e.doppelt = true; Object.assign(e, { vonOrdner: a.vonOrdner, altname: a.vonOrdner || e.objekt ? alt0(a) : a.altname, ordner: a.ordner });
      if (e.ordner) e.ordner = a.ordner = neueWelt(e.ordner); /* Mappen, die nur die eigene Wohnung oder die WEG meinen, gehen in der neuen Ordnung auf */ const vorher = { ...a }; if (a.ordner && /\/Vorgänge\//.test(a.ordner) && (e.abschluss || e.eigenheim)) { delete a.ordner; delete e.ordner; }
      const z = ablage(e), soll = path.join(ablageort, ...z.ordner, mitEndung(z.name, a.endung)); let neu = alt;
      try { if (path.resolve(soll) !== path.resolve(alt)) { neu = drin(freierName(path.dirname(soll), path.basename(soll))); umzugNotiz(a, relativ(neu)); schieben(alt, neu); } Object.assign(a, felder(e, a.text), { pfad: relativ(neu) }); besitzMerken(a); } catch (x) { if (neu !== alt && fs.existsSync(neu) && !fs.existsSync(alt)) schieben(neu, alt); Object.assign(a, vorher); throw x; }
      leereWeg(path.dirname(alt), ablageort);
    return 1;
  }
  /* Die Regeln sind besser geworden: Was niemand von Hand geändert hat, wird neu erkannt und zieht um */
  function neuErkennen(alle = false) {
    if (v.akten.some(a => !a.geaendert && (alle || (a.regeln || 0) < REGELN))) { firmaSuchen(); const L = v.akten.map(a => { const e = les(a); merkObjekt(e); return [a.text, e]; }); domLernen(L); }
    let n = 0; for (const a of v.akten) if (!a.geaendert && (alle || (a.regeln || 0) < REGELN)) n += einer(a);
    let mit = 0; /* Von Hand Geändertes bleibt, wie es ist, zieht aber mit in die neuen Ordner */
    for (const a of v.akten) if (a.geaendert && (a.regeln || 0) < REGELN) { a.vorgang = a.vorgang || ORD.vorgangVon(a.text); a.bereichFest = true; if (a.ordner) a.ordner = neueWelt(a.ordner); umziehenNach(a, ORD.platz(a, a.text, wahl())); a.regeln = REGELN; mit++; }
    if (n || mit) { speichern(); if (fs.existsSync(umzugDatei)) fs.unlinkSync(umzugDatei); } wohnungenNachziehen(); kundenblaetter(); vorbereiten(); return n;
  }

  /* Familie, eigene Wohnungen und ihre Hausverwaltungen. Was von Hand geändert wurde, bleibt. */
  function familieEinlesen(j) {
    if (!j || j.format !== 'papierkontor-familie') throw new Error('Das ist keine Familienliste.'); const zu = (k, L) => { const da = v.leute[k] || []; v.leute = { ...v.leute, [k]: [...new Set([...da, ...(L || []).map(String)])] }; };
    zu('gemeinsam', j.gemeinsam); if ((j.firma || []).length) { firmaSuchen(); zu('firma', j.firma); } v.anschriften = [...new Set([...(v.anschriften || []), ...(j.anschriften || [])])]; zu('weitere', j.weitere); v.auch = { ...(v.auch || {}), ...(j.auch || {}) }; v.gemietet = [...new Set([...(v.gemietet || []), ...(j.gemietet || [])])]; v.vorbereitet = (j.vorbereiten || []).map(String).slice(0, 40); for (const w of j.wohnungen || []) wohnungSetzen(w, 'angabe'); if (Array.isArray(j.merksaetze)) v.merksaetze = [...new Set([...(v.merksaetze || []), ...j.merksaetze.map(x => String(x).trim().slice(0, 220))])].slice(0, 40); if (Array.isArray(j.aemter)) v.aemter = j.aemter.filter(a => a && a.name).slice(0, 40).map(a => ({ name: String(a.name).slice(0, 60), woran: (a.woran || []).map(String).slice(0, 12) })); v.familieStand = j.erstellt || new Date().toISOString(); speichern(); return Object.keys(v.wohnungen || {}).length;
  }
  function wohnungSetzen(w, quelle = 'mensch') {
    const name = String(w.name || '').trim().slice(0, 70); if (!name) throw new Error('Bitte die Wohnung benennen, zum Beispiel mit Straße und Hausnummer.'); v.wohnungen = v.wohnungen || {}; const adr = OBJ.adressen(name + (w.anschrift ? '\n' + w.anschrift : ''))[0], einheit = String(w.einheit || '').trim().slice(0, 10) || null, id = w.id && v.wohnungen[w.id] ? w.id : (adr ? adr.k : glatt(name)) + (einheit ? '@' + einheit : ''), alt = v.wohnungen[id]; if (quelle === 'angabe' && ((alt && alt.vonHand) || (v.wohnungenWeg || []).includes(id))) return id;
    const wer = Array.isArray(w.eigentuemer) ? w.eigentuemer.map(x => String(x).trim()).filter(Boolean) : null, neu = alt || {}; const besser = wer && wer.length && ORD.RANG[quelle] >= (ORD.RANG[neu.woher] ?? -1);
    v.wohnungen[id] = { ...neu, id, name, k: adr ? adr.k : null, einheit, nutzung: ['selbst', 'vermietet', 'ferien'].includes(w.nutzung) ? w.nutzung : neu.nutzung || 'selbst', bei: w.bei ? String(w.bei).slice(0, 60) : neu.bei || null, land: w.land === 'ES' ? 'ES' : neu.land || 'DE', woran: Array.isArray(w.woran) ? w.woran.map(String).slice(0, 8) : neu.woran || [], stellen: Array.isArray(w.stellen) ? w.stellen.filter(x => x && x.name).slice(0, 30).map(x => ({ name: String(x.name).slice(0, 60), art: x.art ? String(x.art).slice(0, 40) : null, woran: (x.woran || []).map(String).slice(0, 10) })) : neu.stellen || [], verwaltung: w.verwaltung && w.verwaltung.name ? { name: String(w.verwaltung.name).slice(0, 60), woran: (w.verwaltung.woran || []).map(String).slice(0, 8) } : w.verwaltung === null ? null : neu.verwaltung || null, eigentuemer: besser ? wer : quelle === 'mensch' && wer && !wer.length ? null : neu.eigentuemer || null, woher: besser ? quelle : quelle === 'mensch' && wer && !wer.length ? null : neu.woher || null, ...(quelle === 'mensch' ? { vonHand: true } : {}) }; return id;
  }
  /* Grundbuch und Kaufvertrag sagen, wem die Wohnung gehört. Das Grundbuch schlägt den Kaufvertrag, und der Mensch schlägt beide. */
  const besitzMerken = (a) => { const w = a.wohnungK && (v.wohnungen || {})[a.wohnungK]; if (!w || !a.besitz || (!w.einheit && Object.values(v.wohnungen).some(x => x !== w && x.k && x.k === w.k))) return false; /* Das Haus im Ganzen gehört nicht dem, der eine Wohnung darin kauft */ if ((ORD.RANG[a.besitz.quelle] ?? 0) < (ORD.RANG[w.woher] ?? -1)) return false; if (w.woher === a.besitz.quelle && (w.besitzDatum || '') > (a.datum || '')) return false; const vorher = JSON.stringify(w.eigentuemer); w.eigentuemer = a.besitz.wer; w.woher = a.besitz.quelle; w.besitzDatum = a.datum; if (vorher !== JSON.stringify(w.eigentuemer)) { umbenennen = true; return true; } return false; }; let umbenennen = false;
  /* Ändert sich der Eigentümer, heißt der Ordner anders: alles in dieser Wohnung zieht mit um */
  function wohnungenNachziehen() { if (!umbenennen) return 0; umbenennen = false; let n = 0; for (const a of v.akten) { if (!a.wohnungK || a.zweifel.length || a.ordner) continue; const p = ORD.platz({ ...a }, a.text, wahl()); if (JSON.stringify(p) !== JSON.stringify(a.platz)) { umziehenNach(a, p); n++; } } if (n) { speichern(); if (fs.existsSync(umzugDatei)) fs.unlinkSync(umzugDatei); } return n; }
  const neueWelt = (o) => o.replace(/^Privat\//, ORD.HAUPT.privat + '/').replace(/^Geschäftlich\//, ORD.HAUPT.firma + '/');
  function umziehenNach(a, p) { const alt = ort(a), vor = a.platz; a.platz = p; const z = ablage({ ...a }), soll = path.join(ablageort, ...z.ordner, path.basename(alt)); if (!fs.existsSync(alt) || path.resolve(soll) === path.resolve(alt)) return; try { const neu = drin(freierName(path.dirname(soll), path.basename(soll))); umzugNotiz(a, relativ(neu)); schieben(alt, neu); a.pfad = relativ(neu); leereWeg(path.dirname(alt), ablageort); } catch (e) { a.platz = vor; throw e; } }
  /* Für Menschen und Wohnungen, deren Papiere noch kommen, stehen die Ordner schon bereit */
  const bereit = () => [...(v.vorbereitet || []).map(x => x.split('/').filter(Boolean)), ...Object.values(v.wohnungen || {}).filter(w => !w.bei).map(w => [ORD.HAUPT.wohnung, ORD.wohnungName(w), 'Hausverwaltung' + (w.verwaltung ? ' ' + ORD.sauber(w.verwaltung.name, 45) : '')])];
  function vorbereiten() { for (const T of bereit()) try { fs.mkdirSync(drin(path.join(ablageort, ...T.map(x => ORD.sauber(x, 90)))), { recursive: true }); } catch { /* nur vorbereitet */ } }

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
    if (!name) throw new Error('Bitte den Absender eintragen.'); const ohneDatum = ['Objekte', 'Eigene Schreiben'].includes(w.bereich ?? a.bereich) && !datum; if (!ohneDatum && !/^\d{4}-\d\d-\d\d$/.test(datum || '')) throw new Error('Bitte das Datum des Briefes eintragen.');
    const davor = { absender: a.absender, datum: a.datum, art: a.art, z: a.zweifel.length }, welt = w.welt === undefined ? a.welt : w.welt; if (!welt && (v.leute.firma || []).length) throw new Error('Bitte wählen: privat oder geschäftlich.');
    const gelernt = !gleich(name, a.absender) || a.zweifel.length ? lernen(a, name) : false;
    Object.assign(a, { absender: name, datum: datum || null, art: w.art || a.art, zweifel: [], geaendert: new Date().toISOString() });
    { const Q = a.quellen = a.quellen || {}; for (const [k, neu, alt] of [['absender', name, davor.absender], ['datum', datum, davor.datum], ['art', w.art, davor.art]]) if (neu && neu !== alt) Q[k] = 'mensch'; if (w.vertrag !== undefined && String(w.vertrag).trim() !== (a.nummern.vertrag || '')) Q.vertrag = 'mensch'; if (w.brutto !== undefined) Q.betrag = Q.betrag === 'gerechnet' ? Q.betrag : 'mensch'; a.vermutet = null; a.meinung = null; a.bestaetigt = new Date().toISOString(); G.vergessen(); if ((w.welt !== undefined && w.welt !== a.welt) || (w.bereich !== undefined && (w.bereich || null) !== a.bereich) || (w.wohnungK !== undefined && (w.wohnungK || null) !== a.wohnungK)) a.themaFest = null; }
    { const x = JSON.parse(vorher).akten.find(x => x.id === id); if (a.ordner && ((w.welt || x.welt) !== x.welt || (w.bereich && w.bereich !== x.bereich))) delete a.ordner; } a.welt = welt || 'Privat'; if (w.person !== undefined) a.person = String(w.person).trim().slice(0, 60) || null; if (a.welt === 'Geschäftlich') a.person = null; if (w.welt) { const k = v.kontakte.find(x => gleich(x.name, name)); if (k) k.welt = w.welt; }
    if (w.steuerjahr !== undefined) a.steuerjahr = /^\d{4}$/.test(w.steuerjahr) ? w.steuerjahr : null;
    if (w.betreff !== undefined) a.betreff = String(w.betreff).trim().slice(0, 60) || null;
    if (w.vertrag !== undefined) { const x = String(w.vertrag).trim(); if (x) a.nummern.vertrag = x; else delete a.nummern.vertrag; }
    if (w.beleg !== undefined) a.beleg = !!w.beleg; if (a.beleg && !a.betrag) a.betrag = betraege(a.text);
    if (w.brutto !== undefined) { const t = String(w.brutto).trim(); if (!t) a.betrag = null; else { const n = Number(t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); if (!Number.isFinite(n)) { v = JSON.parse(vorher); throw new Error('Der Betrag ist keine Zahl.'); } if (!a.betrag || a.betrag.brutto !== n) a.betrag = { brutto: n, netto: null, steuer: null, satz: null, geprueft: false, vonHand: true }; } }
    if (w.bereich !== undefined) a.bereich = w.bereich || null; else if (w.art && w.art !== JSON.parse(vorher).akten.find(x => x.id === id).art) a.bereich = null; { const x = einordnen(a, a.text, wahl()); if (!a.bereich) a.bereich = x.bereich; a.unter = x.bereich === a.bereich ? x.unter || null : null; } if (a.bereich === 'Steuererklärung') { const z = [...personen(ichNamen(v.ich)), ...personen(ichNamen(v.leute.gemeinsam)), 'Familie']; a.gemein = !a.person || z.some(x => gleich(x, a.person)); } if (w.objekt !== undefined) { const o = String(w.objekt).trim().slice(0, 60); if (o !== (a.objekt || '')) { a.objekt = o || null; const x = OBJ.adressen(o)[0]; a.objektK = x ? x.k : null; if (o && !w.bereich) a.bereich = 'Objekte'; } } if (a.bereich === 'Objekte') a.altname = a.altname || path.parse(a.quelle || '').name; if (w.lage !== undefined) a.lage = String(w.lage).trim().slice(0, 60) || null;
    { const x = JSON.parse(vorher).akten.find(x => x.id === id), neu = a.bereich !== x.bereich || a.welt !== x.welt; if (['Jahresabschluss', 'Steuererklärung'].includes(a.bereich)) { if (!a.steuerjahr) { v = JSON.parse(vorher); throw new Error('Bitte das Steuerjahr eintragen.'); } if (neu || !a.fach) a.fach = a.art === 'Bescheid' ? 'Bescheide' : [].concat(a.unter || [])[0] || (a.bereich === 'Jahresabschluss' && a.welt === 'Geschäftlich' ? 'Abschluss' : 'Unterlagen'); a.abschluss = true; } else if (neu) a.abschluss = false; }
    { const x = JSON.parse(vorher).akten.find(x => x.id === id); if (w.wohnungK !== undefined) { a.wohnungK = w.wohnungK && (v.wohnungen || {})[w.wohnungK] ? w.wohnungK : null; if (a.wohnungK) { a.welt = 'Privat'; if (!x.wohnungK) a.abschluss = false; } } if (a.welt === 'Geschäftlich') a.wohnungK = null; if (w.bereich && w.bereich !== x.bereich) a.bereichFest = true; else if (w.bereich === '') delete a.bereichFest; if (a.bereich !== 'Objekte') a.fachFest = null; if (a.objekt && a.objektK) { const h = ORD.hausKanon(a.objekt, a.objektK, v.kunden || {}); if ((v.kunden || {})[a.objektK]) a.objekt = h.name; }
      if (w.archiv !== undefined) a.archiv = w.archiv === null ? undefined : !!w.archiv; if (w.erledigt !== undefined) a.fristen = (a.fristen || []).map(f => ({ ...f, erledigt: w.erledigt.includes(f.bis) })); a.regeln = REGELN; a.platz = ORD.platz(a, a.text, wahl()); }
    const z = ablage({ ...a, zweifel: [] }), soll = path.join(ablageort, ...z.ordner, mitEndung(z.name, a.endung)); let neu = alt;
    try { if (path.resolve(soll) !== path.resolve(alt)) { neu = drin(freierName(path.dirname(soll), path.basename(soll))); schieben(alt, neu); a.pfad = relativ(neu); } speichern(); }
    catch (e) { if (neu !== alt && fs.existsSync(neu) && !fs.existsSync(alt)) schieben(neu, alt); v = JSON.parse(vorher); throw e; }
    leereWeg(path.dirname(alt), ablageort); const nochEinmal = gelerntVon(a, JSON.parse(vorher).akten.find(x => x.id === id).pfad); return { akte: ohneText(a), gelernt, nochEinmal };
  }

  /* ---- Das Lernheft: Jede Berichtigung wird zum Vorbild für die nächsten Papiere ---- */
  const kurzWas = (a) => [a.absender && a.absender !== 'Unbekannt' ? 'von ' + a.absender : '', a.art, a.betreff || (a.modell && a.modell.v === 2 && a.modell.titel) || ''].filter(Boolean).join(', ').slice(0, 140);
  function gelerntVon(a, vorPfad) {
    const th = VS.themaAus(a.pfad); if (!th) return 0; const vor = VS.themaAus(vorPfad), L = v.korrekturen = (v.korrekturen || []).filter(k => k.id !== a.id); L.push({ id: a.id, am: new Date().toISOString(), was: kurzWas(a), thema: th, falsch: vor && vor !== th ? vor : null }); if (L.length > 300) L.splice(0, L.length - 300);
    /* Was dem berichtigten Blatt ähnelt und noch unklar ist, liest das Sprachmodell mit dem neuen Vorbild noch einmal */
    G.bauen(v.akten); let n = 0; for (const x of G.vorbilder(a.text, v.akten.filter(x => !x.geaendert && !x.doppelt && x.zweifel.length), { ohne: a.id, ab: .22, max: 40 })) { delete x.a.nachgelesen; if (x.a.modell && x.a.modell.v === 2) x.a.modell = null; n++; } speichern(); return n;
  }
  function vorbilder(text) { const K = new Map((v.korrekturen || []).map(k => [k.id, k])); if (!K.size) return []; G.bauen(v.akten); return G.vorbilder(text, v.akten.filter(a => K.has(a.id))).map(({ a }) => { const k = K.get(a.id); return { was: k.was, thema: k.thema, falsch: k.falsch }; }); }
  const lernheft = (neu) => { if (Array.isArray(neu)) { v.merksaetze = [...new Set(neu.map(x => String(x).replace(/\s+/g, ' ').trim().slice(0, 220)).filter(x => x.length > 3))].slice(0, 40); speichern(); } return { merksaetze: v.merksaetze || [], anzahl: (v.korrekturen || []).length, korrekturen: (v.korrekturen || []).slice(-12).reverse() }; };
  const wissen = () => { const w = wahl(); return { firma: w.firma, ich: w.ich, familie: [...w.gemeinsam, ...w.weitere], haeuser: Object.values(v.kunden || {}).filter(k => k.betreut).map(k => k.haus), wohnungen: Object.values(v.wohnungen || {}).map(x => x.name + (x.einheit ? ', Wohnung ' + x.einheit : '') + (x.bei ? ` (gehört ${x.bei}, zählt als Privat bei diesem Menschen)` : '')), merksaetze: v.merksaetze || [] }; };

  /* ---- Nachlesen: Das Sprachmodell liest noch einmal, was unklar oder nur grob einsortiert ist ---- */
  const GROB = /\/(Schreiben|Sonstige Unterlagen|Ohne Haus|Handwerker und Rechnungen|Einkauf und Reisen)\/[^/]*$/;
  const nachlesbar = (wo = null) => v.akten.filter(a => !a.geaendert && !a.doppelt && !(a.modell && a.modell.v === 2 && a.modell.p === VS.AUFTRAG) && !(a.nachgelesen && a.auftrag === VS.AUFTRAG) && (wo ? a.pfad.startsWith(wo) : true) && (a.zweifel.length || GROB.test('/' + a.pfad) || (a.wohnungK && ((v.wohnungen || {})[a.wohnungK] || {}).land === 'ES'))).sort((x, y) => (y.zweifel.length > 0) - (x.zweifel.length > 0)).map(a => a.id);
  function nachgelesen(id, { modell = null, text = null, sicher = null } = {}) {
    const a = finde(id); if (a.geaendert) return { bewegt: false, klar: !a.zweifel.length }; const vor = a.pfad, unklar = a.zweifel.length > 0; if (text) { a.text = String(text).slice(0, 400000); if (sicher !== null) a.sicher = sicher; const tf = textfinger(a.text); if (tf) a.tf = tf; } if (modell) a.modell = modell; a.nachgelesen = new Date().toISOString(); a.auftrag = VS.AUFTRAG; a.stand = new Date().toISOString(); einer(a); merkObjekt(a); anhaengen(a); if (fs.existsSync(umzugDatei)) fs.unlinkSync(umzugDatei); wohnungenNachziehen(); return { bewegt: a.pfad !== vor, klar: unklar && !a.zweifel.length, akte: ohneText(a) };
  }
  const nochmalLesen = (wo) => { let n = 0; for (const a of v.akten) if (!a.geaendert && !a.doppelt && a.zweifel.length && a.pfad.startsWith(wo)) { delete a.nachgelesen; if (a.modell && a.modell.v === 2) a.modell = null; n++; } return n; };
  const deutsch = (id, t) => { const a = finde(id); if (t) { a.deutsch = String(t).slice(0, 60000); a.stand = new Date().toISOString(); anhaengen(a); } return a.deutsch || null; };
  /* „Stimmt, dorthin“: Der Vorschlag wird zur Entscheidung des Menschen */
  function meinungNehmen(id) {
    const a = finde(id), m = a.meinung; if (!m || !m.ziel) throw new Error('Dazu gibt es keinen Vorschlag.'); const alt = ort(a); if (!fs.existsSync(alt)) throw new Error('Die Datei wurde außerhalb von Papierkontor verschoben: ' + a.pfad); const wie = m.wie && v.akten.find(x => x.id === m.wie);
    const T = m.ziel.split('/'); if (wie) for (const k of ['welt', 'person', 'bereich', 'wohnungK', 'dienst', 'fachFest', 'themaFest', 'abschluss', 'fach', 'objekt', 'objektK']) a[k] = wie[k] ?? null; else { a.welt = /^[12] /.test(T[0]) || T[2] === 'Geschäftlich' ? 'Geschäftlich' : 'Privat'; a.person = /^5 /.test(T[0]) ? T[1] : null; a.themaFest = m.thema; a.wohnungK = /^4 /.test(T[0]) ? (Object.values(v.wohnungen || {}).find(w => ORD.wohnungName(w) === T[1]) || {}).id || null : null; a.abschluss = false; }
    if (!a.absender) a.absender = 'Unbekannt'; Object.assign(a, { zweifel: [], meinung: null, vermutet: null, bereichFest: true, geaendert: new Date().toISOString(), bestaetigt: new Date().toISOString(), regeln: REGELN, quellen: { ...a.quellen, platz: 'mensch' } }); if (!wie) a.ordner = m.ziel; G.vergessen(); umziehenNach(a, T); speichern(); if (fs.existsSync(umzugDatei)) fs.unlinkSync(umzugDatei); gelerntVon(a, null); return ohneText(a);
  }

  /* Einmal geklärt, hilft es allen: Was unklar ist, wird mit dem Gelernten noch einmal gelesen */
  function nochmal() { const vor = v.akten.filter(a => a.zweifel.length).length; for (const a of v.akten) if (a.zweifel.length && !a.geaendert) a.regeln = 0; neuErkennen(); return vor - v.akten.filter(a => a.zweifel.length).length; }
  /* „Alles aus diesem alten Ordner gehört dorthin“: gilt für das Unklare jetzt und für alles, was später noch kommt */
  function wieDieses(id) { const a = finde(id); if (!a.vonOrdner || a.zweifel.length) return 0; v.ordnerRegeln = { ...(v.ordnerRegeln || {}), [a.vonOrdner]: { welt: a.welt, person: a.person || null, bereich: a.bereich || null, objekt: a.objekt || null, objektK: a.objektK || null, wohnungK: a.wohnungK || null, dienst: a.dienst || null, fachFest: a.fachFest || (a.bereich === 'Objekte' && a.platz ? a.platz[1] : null) } }; speichern(); return nochmal(); }
  const geschwister = (id) => { const a = finde(id); return a.vonOrdner ? v.akten.filter(x => x.id !== id && x.vonOrdner === a.vonOrdner && x.zweifel.length).length : 0; };

  /* Zurücknehmen: aus Ablage und Verzeichnis heraus, das PDF bleibt unter „.papierkontor/zurueckgenommen“ liegen */
  /* Löschen heißt: in den Papierkorb. Und dieselbe Datei wird künftig übergangen, egal woher sie kommt. */
  function loeschen(ids) {
    const L = ids.map(finde), weg = []; v.papierkorb = v.papierkorb || []; v.ignoriert = v.ignoriert || [];
    for (const a of L) { const p = ort(a); let ziel = null; if (fs.existsSync(p)) { ziel = freierName(path.join(innen, 'papierkorb'), path.basename(p)); schieben(p, ziel); leereWeg(path.dirname(p), ablageort); } weg.push(a.id); v.papierkorb.push({ am: new Date().toISOString(), datei: ziel && path.basename(ziel), akte: a }); v.ignoriert.push(...a.finger, ...(a.tf ? [a.tf] : [])); }
    v.weg = [...(v.weg || []).slice(-500), ...weg]; const S = new Set(weg); v.akten = v.akten.filter(a => !S.has(a.id)); speichern(); return weg.length;
  }
  function zurueckholen(ids) {
    let n = 0; for (const id of ids) { const i = (v.papierkorb || []).findIndex(x => x.akte.id === id); if (i < 0) continue; const x = v.papierkorb[i], q = x.datei && path.join(innen, 'papierkorb', x.datei); if (!q || !fs.existsSync(q)) throw new Error('Diese Datei liegt nicht mehr im Papierkorb.');
      const soll = drin(path.join(ablageort, ...x.akte.pfad.split('/'))), z = freierName(path.dirname(soll), path.basename(soll)); schieben(q, z); x.akte.pfad = relativ(z); v.papierkorb.splice(i, 1); const F = new Set([...x.akte.finger, x.akte.tf]); v.ignoriert = v.ignoriert.filter(f => !F.has(f)); v.weg = (v.weg || []).filter(w => w !== id); v.akten.push(x.akte); n++; } speichern(); return n;
  }
  function papierkorbLeeren() { const n = (v.papierkorb || []).length; v.papierkorb = []; speichern(); fs.rmSync(path.join(innen, 'papierkorb'), { recursive: true, force: true }); return n; }
  function zuruecknehmen(id) {
    const a = finde(id), p = ort(a), ziel = freierName(path.join(innen, 'zurueckgenommen'), path.basename(p)); schieben(p, ziel);
    v.weg = [...(v.weg || []).slice(-500), a.id]; v.akten = v.akten.filter(x => x !== a); try { speichern(); } catch (e) { schieben(ziel, p); v.akten.push(a); throw e; }
    leereWeg(path.dirname(p), ablageort); return ziel;
  }

  /* Einen ganzen Durchgang zurücknehmen. Kopien verschwinden nur, wenn das Original noch da und unverändert ist, und nichts, was jemand von Hand bearbeitet hat. */
  function laufZurueck(lauf) {
    let n = 0, blieb = 0; const raus = new Set(); for (const a of v.akten) { if (!lauf || a.lauf !== lauf) continue; let gleichDa = false; try { gleichDa = a.finger.includes(sha(fs.readFileSync(a.woher))); } catch { /* Original weg */ } if (!gleichDa || a.geaendert) { blieb++; continue; } raus.add(a); }
    const alt = v.akten; v.akten = v.akten.filter(a => !raus.has(a)); try { speichern(); } catch (e) { v.akten = alt; throw e; } for (const a of raus) { const p = ort(a); try { fs.rmSync(p, { force: true }); leereWeg(path.dirname(p), ablageort); n++; } catch { blieb++; } } return { n, blieb };
  }
  function eingangErledigt(p) { const z = freierName(path.join(erledigt, new Date().toISOString().slice(0, 10)), path.basename(p)); schieben(p, z); leereWeg(path.dirname(p), eingang); return z; }
  function gehtNicht(p) { const z = freierName(nichtgeht, path.basename(p)); schieben(p, z); leereWeg(path.dirname(p), eingang); return z; }
  function altesWeg(tage = 30, jetzt = Date.now()) { for (const n of fs.readdirSync(erledigt)) if (/^\d{4}-\d\d-\d\d$/.test(n) && jetzt - Date.parse(n) > tage * 864e5) fs.rmSync(path.join(erledigt, n), { recursive: true, force: true }); }
  function wartend() {
    const r = []; (function g(o, tiefe) { if (tiefe > 8) return; for (const e of fs.readdirSync(o, { withFileTypes: true })) { const p = path.join(o, e.name); if (e.name.startsWith('.') || p === nichtgeht) continue; if (e.isDirectory()) g(p, tiefe + 1); else if (e.isFile() && DATEIEN.test(e.name)) r.push(p); } })(eingang, 0); return r.sort();
  }

  const HEU = new WeakMap(), heu = (a) => { const k = a.pfad + a.art + a.betreff + JSON.stringify(a.nummern) + !!a.deutsch + !!a.nachgelesen; let h = HEU.get(a); if (!h || h.k !== k) HEU.set(a, h = { k, t: heuNeu(a) }); return h.t; };
  const heuNeu = (a) => glatt([a.absender, a.art, a.datum, a.datum && a.datum.split('-').reverse().join('.'), a.betreff, a.modell && a.modell.v === 2 ? [a.modell.kurz, a.modell.titel, ...(a.modell.schlagworte || [])].join(' ') : '', a.deutsch || '', Object.values(a.nummern).join(' '), a.pfad, a.text].join(' '));
  function suchen(q = '', { klaeren = false, monat = null, max = 300 } = {}) {
    const w = glatt(q).split(' ').filter(Boolean); let L = v.akten;
    if (klaeren) L = L.filter(a => a.zweifel.length); if (monat) L = L.filter(a => a.beleg && !a.doppelt && !a.zweifel.length && String(a.datum).startsWith(monat));
    if (w.length) L = L.filter(a => { const h = heu(a); return w.every(x => h.includes(x)); });
    return [...L].sort((a, b) => (monat ? String(a.datum).localeCompare(b.datum) : b.am.localeCompare(a.am))).slice(0, max).map(ohneText);
  }
  function monate() {
    const m = {}; for (const a of v.akten) { if (!a.beleg || a.zweifel.length || a.doppelt || !a.datum) continue; const k = a.datum.slice(0, 7), x = m[k] = m[k] || { monat: k, anzahl: 0, brutto: 0, ohne: 0 }; x.anzahl++; if (a.betrag && a.betrag.brutto != null) x.brutto = Math.round((x.brutto + a.betrag.brutto) * 100) / 100; else x.ohne++; }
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

  domLernen(v.akten.map(a => [a.text, a])); if (offen) try { speichern(); } catch { /* beim nächsten Mal */ }
  altesWeg();
  return {
    innen,
    kundenEinlesen, familieEinlesen, familieStand: () => v.familieStand || null, aemterDa: () => Array.isArray(v.aemter), wohnungen: () => Object.values(v.wohnungen || {}).map(w => ({ ...w, ordner: ORD.wohnungName(w), anzahl: v.akten.filter(a => a.wohnungK === w.id).length })), wohnungSetzen: (w) => { const vor = JSON.stringify(v.wohnungen || {}); wohnungSetzen(w, 'mensch'); if (vor !== JSON.stringify(v.wohnungen)) { umbenennen = true; speichern(); wohnungenNachziehen(); vorbereiten(); } }, wohnungWeg: (id) => { if (v.akten.some(a => a.wohnungK === id)) throw new Error('In dieser Wohnung liegen noch Papiere.'); const w = (v.wohnungen || {})[id]; if (!w) return; const o = path.join(ablageort, ORD.HAUPT.wohnung, ORD.wohnungName(w)); delete v.wohnungen[id]; v.wohnungenWeg = [...(v.wohnungenWeg || []), id]; speichern(); try { for (const n of fs.readdirSync(o)) leereWeg(path.join(o, n), ablageort); } catch { /* war leer */ } }, abgleich, kundenStand: () => v.kundenStand || null, kundenblaetter, vorschau, alle: () => v.akten, wurzel, eingang, ablageort, ablegen, aendern, zuruecknehmen, eingangErledigt, gehtNicht, altesWeg, wartend, suchen, monate, monatspaket, sha,
    pfad: (id) => ort(finde(id)), akte: (id, ganz) => (ganz ? finde(id) : ohneText(finde(id))), wahl, vorbilder, lernheft, wissen, hausAus: (name, ordner) => { const K = v.kunden || {}, o = OBJ.objektVon('', { altname: path.parse(String(name)).name.replace(/_/g, ' '), vonOrdner: ordner || '', bekannt: Object.fromEntries(Object.entries(K).map(([k, x]) => [k, x.haus])), kurznamen: true }), h = o && !OBJ.istEigen(o.k, eigeneAdressen()) && ORD.hausKanon(o.name, o.k, K, true); return h && K[h.k] ? h.name : null; }, nachlesbar, nachgelesen, nochmalLesen, deutsch, meinungNehmen, neuErkennen, nochmal, wieDieses, geschwister, zwillingWeg: (id) => { const a = finde(id); delete a.zwilling; a.doppelt = false; umziehenNach(a, a.platz); speichern(); }, doppelte: () => v.akten.filter(a => a.doppelt).map(a => ({ ...ohneText(a), gleich: (v.akten.find(x => x.id === a.zwilling) || {}).pfad || null })), laufZurueck, loeschen, zurueckholen, papierkorbLeeren, papierkorb: () => (v.papierkorb || []).slice(-300).reverse().map(x => ({ am: x.am, ...ohneText(x.akte) })), idsIn: (wo) => { const w = String(wo).split('/').filter(Boolean).join('/'); if (!w) throw new Error('Bitte einen Ordner wählen.'); return v.akten.filter(a => a.pfad.startsWith(w + '/')).map(a => a.id); },
    geloescht: (b) => geloescht([sha(b)]), kennt: (b) => { const f = sha(b), a = v.akten.find(x => x.finger.includes(f)); return a ? ohneText(a) : null; },
    absender: () => [...new Set([...v.kontakte.map(k => k.name), ...v.akten.map(a => a.absender)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de')),
    ich: (l) => { if (l) { v.ich = l.map(s => String(s).trim()).filter(s => s.length > 2).slice(0, 20); speichern(); } return v.ich; },
    leute: (l) => { if (l) { v.leute.gefragt = true; for (const k of ['firma', 'weitere', 'gemeinsam']) if (Array.isArray(l[k])) v.leute[k] = l[k].map(x => String(x).trim()).filter(x => x.length > 2).slice(0, 40); speichern(); } return { firma: v.leute.firma || [], weitere: v.leute.weitere || [], gemeinsam: v.leute.gemeinsam || [], gefunden: !!v.leute.gefunden && !v.leute.gefragt }; },
    personen: () => [...new Set([...personen(ichNamen(v.ich)), ...personen(ichNamen(v.leute.gemeinsam)), ...personen(ichNamen(v.leute.weitere)), ...v.akten.map(a => a.person)].filter(Boolean))],
    /* Was liegt in diesem Ordner? Unterordner mit Anzahl, danach die Schriftstücke */
    /* Fristen, die noch laufen oder gerade erst vorbei sind */
    fristen: (heute = new Date().toISOString().slice(0, 10)) => { const ab = ORD.tagPlus(heute, -14), L = [], eigene = (a) => a.vonMir || /\/Einnahmen\//.test(a.pfad) || (a.betrieb && String(a.absender || '').toLowerCase().startsWith(a.betrieb.toLowerCase())); /* Eigene Rechnungen muss der Kunde zahlen, nicht wir. Bezahlte und archivierte Sachen haben keine Frist mehr. */ for (const a of v.akten) if (!eigene(a) && !a.doppelt && !(a.datum && a.datum < ORD.tagPlus(heute, -400))) for (const f of a.fristen || []) if (!f.erledigt && f.bis >= ab) L.push({ id: a.id, absender: a.absender, art: a.art, betreff: a.betreff, bis: f.bis, was: f.was, gerechnet: f.art === 'berechnet', tage: Math.round((Date.parse(f.bis) - Date.parse(heute)) / 864e5) }); return L.sort((a, b) => a.bis.localeCompare(b.bis)).slice(0, 40); },
    fristErledigt: (id, bis) => { const a = finde(id); a.fristen = (a.fristen || []).map(f => (f.bis === bis ? { ...f, erledigt: true } : f)); speichern(); },
    archivSetzen: (id, an) => { finde(id).archiv = !!an; speichern(); },
    /* Alles zum selben Vorgang, der neueste Brief zuerst */
    vorgang: (id) => { const a = finde(id); if (!a.vorgang) return []; return v.akten.filter(x => x.vorgang === a.vorgang && x.id !== id).sort((x, y) => String(y.datum).localeCompare(String(x.datum))).slice(0, 50).map(ohneText); },
    marken: (id) => ORD.schlagworte(finde(id), wahl()),
    mitMarke: (m) => v.akten.filter(a => ORD.schlagworte(a, wahl()).includes(m)).sort((x, y) => String(y.datum).localeCompare(String(x.datum))).slice(0, 500).map(ohneText),
    markenListe: () => { const M = new Map(), w = wahl(); for (const a of v.akten) for (const x of ORD.schlagworte(a, w)) if (!/^Vorgang /.test(x)) M.set(x, (M.get(x) || 0) + 1); return [...M].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([name, anzahl]) => ({ name, anzahl })); },
    blick: (wo = '') => { const w = String(wo).split('/').filter(Boolean), pre = w.length ? w.join('/') + '/' : '', o = new Map(), L = []; for (const a of v.akten) { if (!a.pfad.startsWith(pre)) continue; const r = a.pfad.slice(pre.length).split('/'); if (r.length === 1) L.push(ohneText(a)); else { const x = o.get(r[0]) || { name: r[0], anzahl: 0, mensch: a.person === r[0] && w.length === 1 }; x.anzahl++; o.set(r[0], x); } } for (const T of bereit()) { const t = T.map(x => ORD.sauber(x, 90)); if (t.length > w.length && w.every((x, i) => x === t[i]) && !o.has(t[w.length])) o.set(t[w.length], { name: t[w.length], anzahl: 0, mensch: w.length === 1 && w[0] === ORD.HAUPT.privat && t[1] !== 'Familie' }); } const heute = new Date().toISOString().slice(0, 10), gek = new Map(); for (const a of v.akten) if (a.art === 'Kündigung' && a.objektK && a.datum && a.datum > (gek.get(a.objektK) || '')) gek.set(a.objektK, a.datum); for (const x of o.values()) Object.assign(x, ordnerart([...w, x.name])); for (const a of L) a.alt = ORD.archiviert(a, heute, gek); return { wo: w, ordner: [...o.values()].sort((a, b) => (/\d{4}$/.test(a.name) && /\d{4}$/.test(b.name) ? b.name.localeCompare(a.name, 'de') : a.name.localeCompare(b.name, 'de'))), akten: L.sort((a, b) => String(b.datum).localeCompare(String(a.datum))).slice(0, 500) }; },
    zahlen: () => ({ gesamt: v.akten.length, klaeren: v.akten.filter(a => a.zweifel.length).length, doppelt: v.akten.filter(a => a.doppelt).length })
  };
}
/* Das ganze Archiv an einen anderen Ort bringen: kopieren, jede Datei vergleichen, und erst dann den alten Ordner leeren */
function umziehen(von, nach) {
  von = path.resolve(von); nach = path.resolve(nach); if (nach === von || nach.startsWith(von + path.sep) || von.startsWith(nach + path.sep)) throw new Error('Der neue Ordner darf nicht im alten liegen.');
  if (fs.existsSync(nach) && fs.readdirSync(nach).length) throw new Error('Der neue Ordner ist nicht leer: ' + nach);
  const L = []; (function g(o) { for (const e of fs.readdirSync(o, { withFileTypes: true })) { const p = path.join(o, e.name); if (e.isDirectory()) g(p); else if (e.isFile()) L.push(path.relative(von, p)); } })(von);
  for (const r of L) { const b = fs.readFileSync(path.join(von, r)); const z = path.join(nach, r); fs.renameSync(sicherSchreiben(z, b), z); }
  for (const r of L) if (sha(fs.readFileSync(path.join(von, r))) !== sha(fs.readFileSync(path.join(nach, r)))) throw new Error('Beim Umzug stimmt eine Datei nicht überein: ' + r); archiv(nach);
  /* Geschmückte Ordner sind unter Windows als schreibgeschützt markiert und ließen sich sonst nicht entfernen */
  (function frei(o) { try { fs.chmodSync(o, 0o777); for (const e of fs.readdirSync(o, { withFileTypes: true })) if (e.isDirectory()) frei(path.join(o, e.name)); } catch { /* egal */ } })(von);
  let rest = false; try { fs.rmSync(von, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { rest = true; } return { ordner: nach, dateien: L.length, rest: rest || fs.existsSync(von) };
}
/* Liegt der Ordner in einer Cloud? Dann verlassen die Papiere den Rechner. */
function wolke(p, env = process.env) { const n = path.resolve(p); for (const k of ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) if (env[k] && (n + path.sep).toLowerCase().startsWith(path.resolve(env[k]).toLowerCase() + path.sep)) return 'OneDrive'; const m = /(onedrive|dropbox|google ?drive|icloud ?drive|mobile documents|cloudstorage|nextcloud)/i.exec(n); return m ? ({ onedrive: 'OneDrive', dropbox: 'Dropbox', nextcloud: 'Nextcloud', 'mobile documents': 'iCloud', 'icloud drive': 'iCloud', iclouddrive: 'iCloud' }[m[1].toLowerCase()] || (/google/i.test(m[1]) ? 'Google Drive' : 'einer Cloud')) : null; }
module.exports = { archiv, sha, umziehen, wolke };
