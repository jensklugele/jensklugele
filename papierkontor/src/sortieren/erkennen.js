'use strict';
/* Papierkontor – aus gelesenem Text wird ein Platz im Ordner.
   Feste Regeln lesen, was schwarz auf weiß dasteht. Das Sprachmodell darf nur ergänzen, und jede Nummer und jedes Datum
   von ihm muss wörtlich im Text stehen. Reicht es nicht, geht das Blatt nach „Zu klären“, statt irgendwo zu verschwinden. */
const { einordnen, personen, BEREICHE } = require('./welt');
const MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const iso = (j, m, t) => { const d = new Date(Date.UTC(j, m - 1, t)); return d.getUTCFullYear() === j && d.getUTCMonth() === m - 1 && d.getUTCDate() === t ? d.toISOString().slice(0, 10) : null; };
function daten(text) {
  const r = [];
  for (const m of text.matchAll(/(?<![\d.])(\d{1,2})\.\s?(\d{1,2})\.\s?(20\d\d|19\d\d|\d\d)(?!\d)/g)) { const j = Number(m[3]); const d = iso(j < 100 ? 2000 + j : j, Number(m[2]), Number(m[1])); if (d) r.push({ d, i: m.index }); }
  for (const m of text.matchAll(new RegExp(`(\\d{1,2})\\.\\s*(${MONATE.join('|')})\\s+((?:19|20)\\d\\d)`, 'gi'))) { const d = iso(Number(m[3]), MONATE.indexOf(m[2].toLowerCase()) + 1, Number(m[1])); if (d) r.push({ d, i: m.index }); }
  return r.sort((a, b) => a.i - b.i);
}
/* Briefdatum: ein ausdrücklich genanntes zuerst, sonst das erste, das keine Frist, kein Zeitraum und kein Geburtstag ist */
function briefdatum(text, heute) {
  /* Bei langen Schriftstücken steht das Datum vorn. Hinten stehen nur noch Daten, von denen die Rede ist. */
  for (const seite of text.split('\f').slice(0, 3)) { const d = datumDerSeite(seite, heute); if (d) return d; } return null;
}
function datumDerSeite(text, heute) {
  const alle = daten(text).filter(x => x.d <= heute), vor = (x, n = 40) => text.slice(Math.max(0, x.i - n), x.i).split('\n').pop();
  const klar = alle.find(x => /(rechnungsdatum|ausstellungsdatum|datum|, den|,)\s*:?\s*$/i.test(vor(x)) && !/geburts|fällig|leistungs/i.test(vor(x)));
  return (klar || alle.find(x => !/geb|fällig|zahlbar|\bbis\b|\bvom\b|\bab\b|seit|zeitraum|leistung/i.test(vor(x))) || {}).d || null;
}
const ARTEN = [['Urkunde', /\b(urkunden-?\s?roll\w*|urk\.?-?\s?rolle|urnr|uvz-?nr|notarielle urkunde|teilungserkl[äa]rung|grundbuchauszug|grundbuch\s+von\s|grundbuchamt|amtsgericht[^]{0,160}?\bgrundbuch)/i], ['Mahnung', /\b(mahnung|zahlungserinnerung|letzte mahnung)\b/i], ['Bescheid', /(?<!\p{L})\p{L}*bescheid(?!\p{L})/iu], ['Abrechnung', /\b(betriebskosten|nebenkosten|heizkosten|hausgeld|jahres|gehalts|lohn|verdienst)-?\w*abrechnung\b/i], ['Rechnung', /\b(?!\w*(?:ab|be|an|um|hoch|zu|auf)rechnung)(\w*rechnung|rechnungs-?(nr|nummer))\b/i], ['Versicherungsschein', /\b(versicherungsschein|nachtrag zum versicherungs)/i], ['Kündigung', /\bkündigung(sbestätigung)?\b/i], ['Vertrag', /\b\w*vertrag\b/i], ['Kontoauszug', /\bkontoauszug\b/i], ['Angebot', /\b(angebot|kostenvoranschlag)\b/i], ['Quittung', /\b(quittung|kassenbon|kassenbeleg|tankquittung|zapfs(ä|ae)ule)\b/i], ['Lieferschein', /\blieferschein\b/i], ['Bescheinigung', /\b\w*(bescheinigung|zuwendungsbestätigung)\b/i]];
/* Die Überschrift zählt mehr als ein Wort irgendwo im Brief */
const artVon = (t) => { const kopf = t.split('\n').filter(z => z.trim()).slice(0, 25).filter(z => z.trim().length < 70 && !/kündigungsfrist/i.test(z)).join('\n'); for (const s of [kopf, t.split('\f').slice(0, 2).join('\n')]) for (const [n, re] of ARTEN) if (re.test(s)) return n; return 'Schreiben'; };
const NUMMERN = { rechnung: /rechnungs?-?\s?(?:nr\.?|nummer)\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/.]{2,24})/i, vertrag: /(?:vertrags|versicherungs(?:schein)?|policen?)-?\s?(?:nr\.?|nummer)\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/. ]{3,24})/i, kunde: /kunden-?\s?(?:nr\.?|nummer)\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/]{2,24})/i, steuer: /steuer-?\s?(?:nr\.?|nummer)\s*[:.]?\s*(\d{2,3}\s?\/\s?\d{3,4}\s?\/\s?\d{4,5})/i };
const nummern = (t) => Object.fromEntries(Object.entries(NUMMERN).map(([k, re]) => [k, ((re.exec(t) || [])[1] || '').trim().replace(/[.\s]+$/, '') || null]).filter(([, v]) => v && /\d/.test(v)));
const FIRMA = /(?<![\p{L}])(gmbh|ohg|e\.\s?v\.?|e\.\s?k\.?|versicherung\p{L}*|finanzamt|stadtwerke|sparkasse|krankenkasse|hausverwaltung\p{L}*|\p{L}*bank|landratsamt|\p{L}*amt|\p{L}*gericht|stadt leipzig|stadt \p{L}{4,}|handwerkskammer|industrie- und handelskammer|berufsgenossenschaft|deutsche rentenversicherung\p{L}*|agentur für arbeit|jobcenter|aok|barmer|dak|ikk|kkh|\p{L}*bkk|klinikum|krankenhaus|\p{L}*apotheke|\p{L}*praxis|steuerberat\p{L}*|\p{L}*kanzlei|rechtsanw\p{L}*|notariat|universität\p{L}*)(?![\p{L}])/iu, FORM = /\s(AG|SE|KG|UG|KGaA|eG)\b/;
/* Flecken und Stempel lesen sich wie „EEE . Se“. Ein Name hat mindestens ein richtiges Wort: vier Buchstaben, Selbstlaut, nicht dreimal dasselbe Zeichen */
const wortecht = (w) => w.length >= 4 && /[aeiouyäöü]/i.test(w) && !/(.)\1\1/i.test(w) && /[bcdfghjklmnpqrstvwxzß]/i.test(w);
const namenhaft = (z) => { const w = z.match(/\p{L}+/gu) || [], z0 = z.replace(/\s/g, ''); return (w.some(x => wortecht(x) && !/^(gmbh)$/i.test(x)) || /^([A-ZÄÖÜ]{3,4}|[A-Z]\.[A-Z]{2,})\s+(GmbH|AG|SE|KG|Bank)\b/.test(z)) && !/^(.)\1\1/.test(z) && z0.replace(/[^\p{L}\d]/gu, '').length / z0.length > .75; };
const NOTAR = /\bnotar(?:s|in)?\s+((?:(?:prof|dr)\.\s*)*[A-ZÄÖÜ][\p{L}-]+(?:\s+[A-ZÄÖÜ][\p{L}-]+){0,2}?)(?=\s+(?:in|mit|vom|zu|URN|UVZ)\b|\s*[,\n(])/iu;
const glatt = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

const THEMEN = [['Teilungserklärung', /teilungserkl[äa]rung/i], ['Kaufvertrag', /kaufvertrag/i], ['Grundschuld', /grundschuld/i], ['Erbvertrag', /erbvertrag/i], ['Testament', /testament/i], ['Schenkung', /schenkung/i], ['Vollmacht', /vollmacht/i], ['Grundbuchauszug', /grundbuch/i]];
function absenderVon(text, { kontakte = [], ich = [] } = {}) {
  const t = glatt(text);
  /* Wen man schon einmal zugeordnet hat, kennt das Programm. Der längste Treffer gilt. */
  const k = kontakte.flatMap(c => [c.name, ...(c.auch || [])].filter(Boolean).map(w => ({ n: c.name, w: glatt(w) }))).filter(x => x.w.length > 2 && new RegExp(`(?<![\\p{L}\\d])${x.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'u').test(t)).sort((a, b) => b.w.length - a.w.length)[0];
  if (k) return { name: k.n, sicher: true };
  const n = /urk/i.test(text.slice(0, 1500)) && NOTAR.exec(text.slice(0, 6000)); if (n) return { name: 'Notar ' + n[1].replace(/\s+/g, ' ').trim(), sicher: false };
  const z = text.split('\n').map(x => x.trim().replace(/^[^\p{L}\d]+/u, '')).filter(Boolean).slice(0, 18).find(x => x.length < 70 && (FIRMA.test(x) || FORM.test(x)) && namenhaft(x) && !ich.some(i => glatt(x).includes(glatt(i))));
  /* Die kleine Zeile über dem Anschriftenfeld: „Paul Beispiel, Weg 3, 04109 Leipzig“ */
  const p = !z && text.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 8).map(x => /^([A-ZÄÖÜ][\p{L}.-]+(?:\s+[A-ZÄÖÜ][\p{L}.-]+){1,3})\s*[,;·•|*-]\s*.*\b\d{5}\s+[A-ZÄÖÜ]/u.exec(x)).find(m => m && !/^(herr|frau|familie)/i.test(m[1]) && !ich.some(i => glatt(i) === glatt(m[1]))); if (p) return { name: p[1], sicher: false };
  return z ? { name: z.split(/\s*[·•|,;]\s*|\s+-\s+/)[0].trim(), sicher: false } : null;
}

function erkennen(text, { kontakte = [], ich = [], firma = [], weitere = [], gemeinsam = [], heute = new Date().toISOString().slice(0, 10), modell = null } = {}) {
  const t = String(text || ''), nr = nummern(t), a = absenderVon(t, { kontakte, ich }), zweifel = [];
  const e = { art: artVon(t), absender: a && a.name, bekannt: !!(a && a.sicher), datum: briefdatum(t, heute), nummern: nr, steuerjahr: null, betreff: null };
  if (e.art === 'Urkunde') { e.lage = grundstueck(t); const th = THEMEN.find(([, re]) => re.test(t)); if (th) e.betreff = th[0]; }
  if (modell) {
    const steht = (w) => w && glatt(t).includes(glatt(w));
    if (!e.absender && steht(modell.absender) && !ich.some(i => glatt(modell.absender).includes(glatt(i)))) e.absender = String(modell.absender);
    if (!e.datum && modell.datum && daten(t).some(x => x.d === modell.datum && x.d <= heute)) e.datum = modell.datum;
    if (e.art === 'Schreiben' && ARTEN.some(([n]) => n === modell.art)) e.art = modell.art;
    for (const k of Object.keys(NUMMERN)) if (!nr[k] && steht(modell[k])) nr[k] = String(modell[k]);
    if (modell.betreff && !e.betreff) e.betreff = String(modell.betreff).slice(0, 60);
  }
  const w = einordnen(e, t, { ich, firma, weitere, gemeinsam, modell, kontakt: kontakte.find(k => k.name === e.absender) });
  Object.assign(e, { welt: w.welt, person: w.person, bereich: w.bereich, gemein: w.gemein, steuerjahr: w.jahr }); if (w.thema && !e.betreff && !new RegExp('^' + e.art, 'i').test(w.thema)) e.betreff = w.thema[0].toUpperCase() + w.thema.slice(1, 50);
  if (!e.person && e.welt === 'Privat' && !['Krankenkasse', 'Medizin'].includes(e.bereich)) e.person = personen(ich)[0] || null;
  if (glatt(t).replace(/[^\p{L}]/gu, '').length < 40) zweifel.push('Kaum Text lesbar'); if (!e.absender) zweifel.push('Absender nicht erkannt'); if (!e.datum) zweifel.push('Kein Datum gefunden');
  if (!e.welt) zweifel.push('Privat oder geschäftlich?'); if (e.welt === 'Privat' && !e.person && personen(ich).length) zweifel.push('Für wen ist das?'); if (['Steuererklärung', 'Jahresabschluss'].includes(e.bereich) && !e.steuerjahr) zweifel.push('Welches Steuerjahr?');
  return { ...e, zweifel };
}

/* Namen, die Windows und Mac beide vertragen; nichts kann aus dem Ablageordner hinausführen */
function sauber(s, n = 60) { let x = String(s || '').normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').replace(/^[.\s-]+|[.\s-]+$/g, '').slice(0, n).replace(/[.\s-]+$/, ''); if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(x)) x = '_' + x; return x || 'Unbenannt'; }
const ordnerTeile = (o) => String(o).split(/[\\/]+/).map(x => x.trim()).filter(x => x && !/^\.+$/.test(x)).slice(0, 6).map(x => sauber(x));
/* Was jemand unter „Das bist du“ einträgt, sind oft ganze Anschriften. Daraus wird der Name davor zusätzlich gemerkt. */
const ichNamen = (L) => [...new Set((L || []).flatMap(x => String(x).split(/[,;/\n]+/)).map(x => x.trim()).filter(x => x.length > 2).flatMap(x => { const m = /^([A-ZÄÖÜ][\p{L}-]+\s+[A-ZÄÖÜ][\p{L}-]+)\s.*\d/u.exec(x); return m ? [m[1], x] : [x]; }))];
/* Wo liegt das Grundstück? „Grundbuch … für Seedorf Blatt 12“ oder „Gemarkung Seedorf“. Die häufigste Nennung gewinnt. */
function grundstueck(t) {
  const n = {}, zu = (o, w) => { if (o.length > 3 && !/^(Blatt|Band|Flur|Leipziger?|Nummer)$/.test(o) || w > 2) n[o] = (n[o] || 0) + w; };
  for (const m of t.matchAll(/grundbuch\w*[^]{0,90}?(?:für|von)\s+([A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)?)[\s,]+(?:Band|Blatt)\b/g)) zu(m[1], 5); for (const m of t.matchAll(/Grundbuch\w*[^]{0,90}?(?:für|von)\s+([A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)?)[\s,]+(?:Band|Blatt)\b/g)) zu(m[1], 5);
  for (const m of t.matchAll(/Gemarkun\w*\s+([A-ZÄÖÜ][a-zäöüß]+)(?!-)/g)) zu(m[1], 1);
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}
/* Ganz oben: Geschäftlich oder Privat. Privat kommt danach die Person, außer bei dem, was allen gehört: Grundbuch und gemeinsame Steuererklärung. */
function ablage(e) {
  const name = [e.datum || 'ohne Datum', e.absender, e.art === 'Urkunde' && e.betreff ? e.betreff : e.art, e.nummern.rechnung || (e.art === 'Urkunde' ? null : e.betreff)].filter(Boolean).map(x => sauber(x, 50)).join(' ') + '.pdf';
  if (e.zweifel.length) return { ordner: ['Zu klären'], name };
  /* Hat der Mensch einen Ordner genannt, gilt der */
  if (e.ordner) return { ordner: ordnerTeile(e.ordner), name };
  const jahr = e.datum.slice(0, 4), sj = e.steuerjahr || jahr, wer = sauber(e.absender), welt = BEREICHE[e.welt] ? e.welt : 'Privat', b = BEREICHE[welt].includes(e.bereich) ? e.bereich : 'Briefe', v = e.nummern.vertrag ? ['Vertrag ' + sauber(e.nummern.vertrag, 40)] : [];
  const unter = { 'Grundbuch und Notar': [e.lage ? sauber(e.lage) : wer], Finanzamt: ['Steuerjahr ' + sj], Jahresabschluss: ['Jahresabschluss ' + sj], Steuererklärung: ['Steuererklärung ' + sj, e.art === 'Bescheid' ? 'Bescheide' : 'Unterlagen'], Verträge: [wer, ...v], Versicherungen: [wer, ...v, jahr], Kfz: [wer, jahr] }[b] || [wer, jahr];
  const fuer = welt === 'Privat' && e.person && b !== 'Grundbuch und Notar' && !(b === 'Steuererklärung' && e.gemein) ? [sauber(e.person)] : [];
  return { ordner: [welt, ...fuer, b, ...unter], name: b === 'Steuererklärung' && e.gemein && e.person && e.person !== 'Familie' ? name.replace(/\.pdf$/, ` (${sauber(e.person, 40)}).pdf`) : name };
}
module.exports = { ordnerTeile, ichNamen, REGELN: 4, BEREICHE, erkennen, ablage, briefdatum, sauber, daten };
