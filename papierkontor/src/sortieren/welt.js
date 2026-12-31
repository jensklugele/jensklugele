'use strict';
/* Papierkontor – für wen ist das Blatt, und gehört es ins Geschäft oder nach Hause?
   Niemand muss eine Familienliste pflegen: Der Nachname kommt aus „Das bist du“. Wer ihn trägt und im Anschriftenfeld steht, bekommt seinen Ordner. */
const { thema: themaVon, versicherungsart } = require('./themen');
const norm = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/ß/g, 'ss').replace(/stra(ss|b|8)e\b/g, 'str').replace(/[^\p{L}\d]+/gu, ' ').trim();
/* Verlesene Buchstaben: höchstens einer darf anders sein, und nur bei längeren Namen */
function nah(a, b, ab = 6) {
  a = norm(a); b = norm(b); if (a === b) return true; if (Math.min(a.length, b.length) < ab || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return Math.max(a.length, b.length) - i - j <= 1;
}
const NAME = /^[A-ZÄÖÜ][\p{L}-]+(?:\s+[A-ZÄÖÜ][\p{L}-]+){1,2}$/u, FIRMENWORT = /service|gmbh|\b(ag|kg|ohg|ug|e\.\s?k|e\.\s?v|co)\b|firma|bau\b|betrieb|praxis|verwaltung|handel|markt|laden|shop|tankstelle|werkstatt|autohaus|bäckerei|fleischerei|gasthaus|gaststätte|restaurant|hotel|apotheke|kanzlei|gärtnerei|stiftung|verein|bank|versicherung|technik|reinigung|straße|str\./i;
const personen = (L) => (L || []).map(x => String(x).trim()).filter(x => NAME.test(x) && !FIRMENWORT.test(x));
const nachname = (p) => p.split(/\s+/).pop(), vorname = (p) => p.split(/\s+/)[0];
const KEINVORNAME = /^(herrn?|frau|familie|fam|eheleute|und|an|firma|fa|inh|inhaber|inhaberin|dr|prof|versicherte|versicherter|versicherten|versicherungsnehmer|versicherungsnehmerin|patient|patientin|patienten|mitglied|kunde|kundin|name|empfänger|kontoinhaber|kontoinhaberin|geschäftsführer|geehrte|geehrter|lieber|liebe|hallo|sohn|tochter|kind|der|die|von|für|hausmeister|hausmeisterservice|service|gebäudeservice|auszubildende|auszubildender|mieter|eigentümer|halter)$/i;

/* → { wer: ['Vorname Nachname', …], block: Zeilennummer des Anschriftenfelds oder -1 } */
function empfaenger(text, { ich = [], weitere = [] } = {}) {
  const bekannt = [...new Set([...personen(ich), ...personen(weitere)])], stamm = [...new Set(personen(ich).map(nachname))], seite = String(text || '').split('\f')[0], Z = seite.split('\n').map(z => z.trim()).filter(Boolean).slice(0, 70); if (!bekannt.length) return { wer: [], block: -1 };
  const inZeile = (z) => {
    const r = [], zu = (v, n) => { if (!v || v.length < 3 || FIRMENWORT.test(v) || KEINVORNAME.test(v) || !/^[A-ZÄÖÜ][a-zäöüß-]+$/.test(v)) return; const k = bekannt.find(p => nah(nachname(p), n) && nah(vorname(p), v, 4)); if (!k && FIRMENWORT.test(z)) return; const p = k || v + ' ' + n; if (!r.includes(p)) r.push(p); };
    const W = z.replace(/[^\p{L}\s,&-]/gu, ' ').replace(/,/g, ' , ').replace(/&/g, ' und ').split(/\s+/).filter(Boolean);
    W.forEach((w, i) => {
      const n = [...stamm, ...bekannt.map(nachname)].find(s => nah(s, w)); if (!n) return; const fremd = !stamm.some(s => nah(s, n));
      let v = i - 1; const L = []; while (v >= 0 && L.length < 4 && /^[A-ZÄÖÜ][a-zäöüß-]+$|^und$/.test(W[v]) && !(KEINVORNAME.test(W[v]) && !/^und$/i.test(W[v]))) L.unshift(W[v--]);
      if (W[i + 1] === ',' && W[i + 2]) L.push(W[i + 2]);
      const u = L.lastIndexOf('und'); if (u > 0 && !fremd) { zu(L[u - 1], n); zu(L[u + 1], n); return; } const F = L.filter(x => x !== 'und'); if (!F.length) return;
      if (fremd) { const k = bekannt.find(p => nah(nachname(p), n) && F.some(f => nah(vorname(p), f, 4))); if (k && !r.includes(k)) r.push(k); } else { const k = bekannt.find(p => nah(nachname(p), n) && F.some(f => nah(vorname(p), f, 4))); zu(k ? vorname(k) : F[0], n); }
    }); return r;
  };
  /* Das Anschriftenfeld: Name ohne Ziffern, in den vier Zeilen danach Postleitzahl und Ort. Die kleine Absenderzeile darüber hat beides in einer Zeile und zählt nicht. */
  const plz = (z) => /\b\d{5}\s+[A-ZÄÖÜ]/.test(z), felder = [];
  Z.slice(0, 32).forEach((z, i) => { if (plz(z)) return; const wer = inZeile(z); if (!wer.length) return; const j = Z.slice(i + 1, i + 5).findIndex(plz); if (j < 0) return; felder.push({ i, wer, bis: i + 1 + j, punkte: (/^(herrn?|frau|familie|eheleute|an)\b/i.test(z) || /^(herrn?|frau|familie|eheleute|an|herrn? und frau)\b/i.test(Z[i - 1] || '') ? 5 : 0) + i / 100 }); });
  if (felder.length) { const b = felder.sort((x, y) => y.punkte - x.punkte)[0], alle = [...b.wer]; for (const f of felder) if (f !== b && Math.abs(f.i - b.i) <= 2 && f.bis === b.bis) for (const w of f.wer) if (!alle.includes(w)) alle.push(w); return { wer: alle, block: b.i, feld: Z.slice(Math.max(0, b.i - 2), b.bis + 1).join('\n') }; }
  /* Kein Anschriftenfeld: „Patient:“, „Versicherte:“, „Frau Muster“ */
  for (const z of Z) if (/\b(patient(in)?|versicherte[rn]?|versicherungsnehmer(in)?|mitglied|name|für|herrn?|frau|kontoinhaber(in)?|halter(in)?)\b/i.test(z)) { const wer = inZeile(z); if (wer.length) return { wer, block: -1 }; }
  const alle = new Map(); for (const z of Z) for (const w of inZeile(z)) if (bekannt.includes(w)) alle.set(w, (alle.get(w) || 0) + 1); const b = [...alle].sort((x, y) => y[1] - x[1])[0]; return { wer: b ? [b[0]] : [], block: -1 };
}

/* Habe ich das selbst geschrieben? Dann steht meine Firma oben, und im Anschriftenfeld steht jemand anderes. */
function vonMir(text, { ich = [], firma = [], weitere = [] } = {}) {
  const namen = firma.filter(x => !/\d/.test(x) && !x.includes('.') && norm(x).length > 3), seiten = firma.filter(x => /^[\w-]+(\.[\w-]+)+$/.test(x)); if (!namen.length && !seiten.length) return null;
  const s = String(text || '').split('\f')[0], Z = s.split('\n').map(z => z.trim()).filter(Boolean), meins = (z) => { const n = ' ' + norm(z) + ' '; return namen.some(f => n.includes(' ' + norm(f) + ' ')) || personen(ich).some(p => n.includes(' ' + norm(p) + ' ')) || [...new Set(personen(ich).map(nachname))].some(x => AUTOFIRMA(x).test(z)); }, plz = (z) => /^(D-)?\d{5}\s+[A-ZÄÖÜ]/.test(z);
  if (!(Z.slice(0, 5).some(meins) || seiten.some(d => s.toLowerCase().includes(d.toLowerCase())))) return null;
  const felder = []; Z.slice(0, 40).forEach((z, i) => { if (plz(z)) felder.push(Z.slice(Math.max(0, i - 4), i)); }); if (!felder.length || felder.some(f => f.some(z => meins(z) && !/\b\d{5}\b/.test(z)))) return null;
  if (empfaenger(s, { ich, weitere }).block >= 0) return null; const an = felder[0].filter(z => !/\b\d{5}\b/.test(z) && !meins(z)); return { name: namen[0] || personen(ich)[0] || seiten[0], an: an.length > 1 ? an.slice(-Math.min(an.length, 3))[0].slice(0, 50) : null };
}
const KASSE = /\b(aok|barmer|dak|ikk|kkh|hek|hkk|\w*bkk|knappschaft|techniker krankenkasse|krankenkasse|krankenversicherung|pflegekasse)\b/i, MEDIZIN = /\b(patient(in|en)?|arztbrief|befund(bericht)?|heil- und kostenplan|medikationsplan|arbeitsunfähigkeit\w*|krankenhaus|klinikum|klinik|zahnarzt\w*|zahnärzt\w*|facharzt\w*|hausarzt\w*|gemeinschaftspraxis|physiotherapie|radiologie|apotheke)\b/i;
const VERSICHERUNG = /versicherung|\b(allianz|huk|ergo|axa|devk|signal iduna|gothaer|generali|debeka|provinzial|r\+v|cosmos)\b/i, KFZ = /\b(kfz-?\s?(steuer|versicherung|haftpflicht|brief|schein)\w*|kraftfahrzeug\w*|hauptuntersuchung|zulassungsbescheinigung|zulassungsstelle|fahrzeugschein|kaskoversicherung|amtl(iches|\.)? kennzeichen)\b/i;
const KAMMER = /handwerkskammer|industrie- und handelskammer|\bihk\b|\bhwk\b|berufsgenossenschaft|\bbg bau\b|\bbgw\b/i, RENTE = /rentenversicherung|\brentenbescheid|renteninformation|altersvorsorge/i, LOHN = /\b(lohn|gehalts|entgelt|verdienst)-?(abrechnung|nachweis|bescheinigung)\w*|\blohnsteuerbescheinigung|arbeitsvertrag|beitragsnachweis|krankmeldung|lohnjournal/i;
const ABSCHLUSS = /\b(jahresabschluss|einnahmen-?\s?überschuss-?\s?rechnung|einnahmenüberschussrechnung|gewinn- und verlustrechnung|gewinnermittlung|betriebswirtschaftliche auswertung|summen- und saldenliste|bilanz zum|anlagenverzeichnis)\b/i;
const STEUER_G = /\b(umsatzsteuer(bescheid|erklärung|jahreserklärung|-?voranmeldung|sonderprüfung|vorauszahlung\w*)|umsatzsteuer für|bescheid[^\n]{0,30}umsatzsteuer|gewerbesteuer\w*|lohnsteuer-?anmeldung|betriebsprüfung|außenprüfung|freistellungsbescheinigung)/i;
const STEUER_P = /\b(einkommensteuer\w*|steuererklärung|solidaritätszuschlag und kirchensteuer|anlage (kap|v|n|s|g|kind|vorsorgeaufwand)\b|lohnsteuerbescheinigung|(jahres)?steuerbescheinigung|zuwendungsbestätigung|spendenbescheinigung|rentenbezugsmitteilung|bescheinigung (für|zur vorlage beim) (das )?finanzamt|beitragsbescheinigung|haushaltsnahe\w* (dienst|handwerk)\w*)/i;
/* Steuer ist nicht gleich Steuer. Diese hier haben mit der Steuererklärung nichts zu tun und bekommen eigene Ordner. */
const STEUERN = [['Kfz-Steuer', /\b(kraftfahrzeugsteuer|kfz-?\s?steuer)/i], ['Grunderwerbsteuer', /\bgrunderwerbs?steuer/i], ['Grundsteuer', /\bgrundsteuer|grundsteuerwert|grundsteuermess|einheitswertbescheid/i], ['Erbschaft- und Schenkungsteuer', /\b(erbschafts?|schenkungs?)-?(steuer|\s?und\s)/i], ['Hundesteuer', /\bhundesteuer/i], ['Zweitwohnungsteuer', /\bzweitwohnungs?steuer/i]];
const BETRIEBSSTEUERN = [['Umsatzsteuer', /umsatzsteuer/i], ['Gewerbesteuer', /gewerbesteuer/i], ['Lohnsteuer', /lohnsteuer/i], ['Einkommensteuer', /einkommensteuer/i], ['Freistellung', /freistellungsbescheinigung/i], ['Prüfung', /betriebsprüfung|außenprüfung/i]];
const erste = (L, s) => L.map(([n, re]) => [n, (re.exec(s) || { index: -1 }).index]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1])[0]?.[0] || null;
/* Unterlagen für die Einkommensteuer nach dem, was man in der Erklärung sucht */
const unterlage = (s) => (/kapitalertrags?steuer|steuerbescheinigung|anlage kap\b|erträgnisaufstellung|freistellungsauftrag|dividende/i.test(s.replace(/lohnsteuerbescheinigung/gi, '')) ? 'Kapitalerträge' : /lohnsteuerbescheinigung|anlage n\b/i.test(s) ? 'Lohn' : /zuwendungsbestätigung|spende/i.test(s) ? 'Spenden' : /rentenbezug|leistungsmitteilung/i.test(s) ? 'Rente' : /beitragsbescheinigung|vorsorgeaufwand/i.test(s) ? 'Versicherungsbeiträge' : /handwerker|haushaltsnah/i.test(s) ? 'Haushalt und Handwerker' : /anlage v\b|vermietung/i.test(s) ? 'Vermietung' : null);
const bankteil = (e, s) => (e.art === 'Kontoauszug' || /kontoauszug|rechnungsabschluss/i.test(s) ? 'Kontoauszüge' : /darlehen|kredit(?!karte)|finanzierung|tilgung/i.test(s) ? 'Kredite' : /depot|wertpapier|fonds|dividende|ertragsgutschrift/i.test(s) ? 'Depot und Wertpapiere' : /kreditkarte|girocard|kartenabrechnung/i.test(s) ? 'Karten' : /bauspar/i.test(s) ? 'Bausparen' : 'Schreiben');
const BANK = /sparkasse|\bbank\b|\w+bank\b|\bbank\s|\b(ing|dkb|n26|comdirect|consorsbank|trade republic|scalable|lbs|bausparkasse|bbbank)\b/i;
/* Was das Blatt für die Steuer ist, steht im Kopf. Die erste Nennung gewinnt, hinten im Bescheid kommt alles Mögliche vor. */
function steuerart(text, amt) { const s = String(text || '').split('\f')[0].slice(0, 2500), a = ABSCHLUSS.exec(s), g = STEUER_G.exec(s) || (amt && /\b(umsatz|gewerbe)steuer\w*/i.exec(s)), p = STEUER_P.exec(s); const L = [a && ['abschluss', a], g && ['geschäft', g], p && ['privat', p]].filter(Boolean).sort((x, y) => x[1].index - y[1].index)[0]; return L ? { art: L[0], wort: L[1][0].replace(/\s+/g, ' ').trim() } : null; }
function steuerjahr(text) {
  const t = String(text || '').split('\f').slice(0, 2).join('\n'), j = '((?:19|20)\\d\\d)';
  for (const re of [`(?:steuerjahr|veranlagungszeitraum|kalenderjahr|geschäftsjahr|wirtschaftsjahr|beitragsjahr|veranlagungsjahr)\\s*:?\\s*${j}\\b`, `(?:\\w*bescheid|\\w*bestätigung|nachweis|steuer\\w*|erklärung|bescheinigung|abschluss|rechnung|bilanz|auswertung)\\b[^\\n\\d]{0,60}?(?:für|zum)\\s+(?:das\\s+jahr\\s+)?(?:(?:den\\s+)?31\\.\\s?(?:12\\.|dezember)\\s?)?${j}\\b`, `(?:einkommen|umsatz|gewerbe|kirchen|lohn)\\w*steuer\\w*[^\\n\\d]{0,40}?${j}\\b`, `\\bfür\\s+${j}\\s+über\\b`, `01\\.\\s?01\\.\\s?(?:20\\d\\d)?\\s*(?:bis|-|–)\\s*31\\.\\s?12\\.\\s?${j}\\b`]) { const m = new RegExp(re, 'i').exec(t); if (m) return m[1]; } return null;
}
const BEREICHE = { Geschäftlich: ['Objekte', 'Rechnungen', 'Ausgangsrechnungen', 'Eigene Schreiben', 'Finanzamt', 'Steuern', 'Jahresabschluss', 'Personal', 'Versicherungen', 'Kfz', 'Kammer und Berufsgenossenschaft', 'Mitgliedschaften und Abos', 'Telefon und Internet', 'Energie und Wasser', 'Wohnung und Haus', 'Reisen', 'Ausbildung und Zeugnisse', 'Geräte und Garantien', 'Ausland', 'Bank', 'Verträge', 'Behörden', 'Abrechnungen', 'Grundbuch und Notar', 'Briefe'], Privat: ['Jahresabschluss', 'Steuererklärung', 'Steuern', 'Mitgliedschaften und Abos', 'Telefon und Internet', 'Energie und Wasser', 'Wohnung und Haus', 'Reisen', 'Ausbildung und Zeugnisse', 'Geräte und Garantien', 'Ausland', 'Einkauf', 'Erbe und Überschreibung', 'Persönliche Urkunden', 'Haustier', 'Krankenkasse', 'Medizin', 'Versicherungen', 'Kfz', 'Rente', 'Arbeit', 'Bank', 'Rechnungen', 'Verträge', 'Behörden', 'Abrechnungen', 'Grundbuch und Notar', 'Briefe'] };
const AUTOFIRMA = (s) => new RegExp(`(?:hausmeister\\w*|\\w+service|\\w+betrieb|firma|inh\\.?|inhaber(?:in)?)[\\s:-]+(?:[A-ZÄÖÜ][\\p{L}-]+\\s+)?${s}(?![\\p{L}])`, 'iu');

/* → { welt: 'Privat' | 'Geschäftlich' | null, person, bereich, thema } */
function einordnen(e, text, { ich = [], firma = [], weitere = [], gemeinsam = [], kontakt = null, modell = null } = {}) {
  if (e.vonMir) return { welt: 'Geschäftlich', person: null, bereich: ['Rechnung', 'Mahnung'].includes(e.art) ? 'Ausgangsrechnungen' : 'Eigene Schreiben', gemein: false, thema: null, jahr: null, eigen: true };
  const s = String(text || '').split('\f')[0], n = ' ' + norm(s) + ' ', a = e.absender || '', kopf = s.split('\n').filter(z => z.trim()).slice(0, 30).join('\n'), emp = empfaenger(s, { ich, weitere }), ichN = personen(ich), st = steuerart(s, /finanzamt/i.test(a));
  const nichtIch = emp.wer.length > 0 && !emp.wer.some(w => ichN.includes(w)), drin = (x) => n.includes(' ' + norm(x) + ' '), anschrift = (x) => /\d/.test(x);
  /* Die Firma zählt im Anschriftenfeld und im Text. Eine bloße Anschrift zählt nur, wenn der Brief an mich selbst geht: Im selben Haus wohnt auch die Familie. */
  const firmenname = firma.filter(x => !anschrift(x) && norm(x).length > 3).some(drin) || [...new Set(ichN.map(nachname))].some(x => AUTOFIRMA(x.replace(/[^\p{L}-]/gu, '')).test(s)), feld = ' ' + norm(emp.feld || '') + ' ', firmensitz = !nichtIch && emp.block >= 0 && firma.filter(anschrift).some(x => feld.includes(' ' + norm(x) + ' '));
  const belegart = ['Rechnung', 'Quittung', 'Mahnung', 'Lieferschein', 'Angebot'].includes(e.art), kasse = KASSE.test(a) || KASSE.test(kopf.slice(0, 400)), medizin = MEDIZIN.test(a) || MEDIZIN.test(kopf), lohn = LOHN.test(kopf);
  const extra = !belegart || e.art === 'Mahnung' ? (e.art === 'Bescheid' || /amt\b|zoll|stadt|gemeinde|finanz|landkreis/i.test(a) ? erste(STEUERN, s.slice(0, 2500)) : null) : null, steuerwort = extra && !(st && st.wort && s.search(STEUER_P) >= 0 && s.search(STEUER_P) < s.search(STEUERN.find(x => x[0] === extra)[1])) ? extra : null;
  const th = themaVon(a, kopf); let w = null;
  if (steuerwort) w = firmenname || firmensitz ? 'Geschäftlich' : nichtIch || emp.block >= 0 || !firma.length ? 'Privat' : null; else if (st && st.art !== 'privat') w = 'Geschäftlich'; else if (st && !(firmenname && lohn && !emp.wer.length)) w = 'Privat'; else if (firmenname || KAMMER.test(a)) w = 'Geschäftlich'; else if (nichtIch) w = 'Privat'; else if (kasse || medizin || RENTE.test(a) || (th && th.privat)) w = 'Privat'; else if (firmensitz) w = 'Geschäftlich';
  else if (kontakt && kontakt.welt) w = kontakt.welt; else if (emp.wer.length && emp.block >= 0) w = 'Privat'; else if (e.art === 'Urkunde' || !firma.length) w = 'Privat'; else if (belegart) w = 'Geschäftlich'; else if (modell && BEREICHE[modell.welt]) w = modell.welt;
  let person = w === 'Privat' ? (emp.wer.length > 1 ? 'Familie' : emp.wer[0] || null) : null;
  if (w === 'Privat' && !person && modell && modell.person) { const p = [...ichN, ...personen(weitere)].find(x => nah(x, modell.person) && drin(x)); if (p) person = p; }
  let b;
  const passt = th && BEREICHE[w || 'Privat'].includes(th.bereich) && !(w === 'Geschäftlich' && belegart) && !(th.bereich === 'Einkauf' && !belegart && !/amazon|otto|zalando|ebay|ikea|markt|versand/i.test(a));
  if (th && th.bereich === 'Erbe und Überschreibung' && w !== 'Geschäftlich') b = th.bereich; else if (e.art === 'Urkunde') b = th && th.bereich === 'Ausland' ? 'Ausland' : 'Grundbuch und Notar'; else if (steuerwort) b = 'Steuern';
  else if (th && th.bereich === 'Ausland' && !(w === 'Geschäftlich' && belegart)) b = 'Ausland'; else if (w === 'Geschäftlich') b = st && st.art === 'abschluss' ? 'Jahresabschluss' : (st && st.art === 'geschäft') || /finanzamt|bundeszentralamt für steuern/i.test(a) ? 'Finanzamt' : KAMMER.test(a) ? 'Kammer und Berufsgenossenschaft' : lohn || kasse ? 'Personal' : belegart ? 'Rechnungen' : null;
  else b = st && st.art === 'privat' || /finanzamt/i.test(a) && !KFZ.test(kopf) ? 'Steuererklärung' : kasse ? 'Krankenkasse' : medizin ? 'Medizin' : RENTE.test(a) ? 'Rente' : lohn ? 'Arbeit' : null;
  const versichert = e.art === 'Versicherungsschein' || VERSICHERUNG.test(a); if (!b && passt && !versichert && !BANK.test(a)) b = th.bereich;
  if (!b) b = belegart && !VERSICHERUNG.test(a) ? 'Rechnungen' : KFZ.test(kopf) ? 'Kfz' : e.art === 'Versicherungsschein' || VERSICHERUNG.test(a) || /versicherungs(schein|nummer|nr)/i.test(s) ? 'Versicherungen' : e.art === 'Kontoauszug' || BANK.test(a) ? 'Bank' : e.art === 'Abrechnung' ? 'Abrechnungen' : ['Vertrag', 'Kündigung'].includes(e.art) ? 'Verträge' : e.art === 'Bescheid' || /(^|\s)(\S*amt|\S*gericht|stadt|gemeinde|landkreis|behörde|jobcenter|agentur für arbeit)(\s|$)/i.test(a) ? 'Behörden' : 'Briefe';
  if (b === 'Briefe' && modell && w && BEREICHE[w].includes(modell.bereich)) b = modell.bereich;
  /* Gemeinsam veranlagt: ich und wer dazugehört, ein Ordner für beide */
  const zusammen = [...ichN, ...personen(gemeinsam)], gemein = b === 'Steuererklärung' && emp.wer.every(x => zusammen.some(z => nah(z, x)));
  const unter = th && b === th.bereich && th.unter ? th.unter : b === 'Versicherungen' ? versicherungsart(kopf) : b === 'Steuern' ? steuerwort : b === 'Bank' ? bankteil(e, kopf) : b === 'Steuererklärung' && e.art !== 'Bescheid' ? unterlage(s.slice(0, 2500)) : b === 'Finanzamt' ? erste(BETRIEBSSTEUERN, s.slice(0, 2500)) : null;
  return { unter, welt: w, person, bereich: b, gemein, thema: st && ['Steuererklärung', 'Finanzamt', 'Jahresabschluss'].includes(b) ? st.wort : null, jahr: ['Steuererklärung', 'Finanzamt', 'Jahresabschluss', 'Steuern'].includes(b) ? steuerjahr(s) : null, eigen: emp.wer.length > 0 || firmenname };
}
module.exports = { vonMir, einordnen, empfaenger, personen, BEREICHE, nah };
