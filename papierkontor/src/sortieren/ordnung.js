'use strict';
const { istVorgang } = require('./sauber');
/* Papierkontor – die Ordnung. Sechs Hauptordner, höchstens vier Ordner tief, danach kommt das Papier.
   erkennen.js liest, wer, was und wann. Hier wird entschieden, worum es geht: Ein Kaufvertrag für ein Auto liegt beim Auto, einer für eine Wohnung bei der Wohnung. */
const OBJ = require('./objekte'), AN = require('./anbieter');
const HAUPT = { arbeit: '1 ', firma: '2 Firma', jahr: '3 Jahresabschluss', wohnung: '4 Eigene Wohnungen', privat: '5 Privat', klaeren: '6 Zu klären', bilder: '7 Bilder' };
/* Welt, Ordner, woran erkannt, Wort im Dateinamen, wie lange aufheben. Die erste Regel, die passt, gewinnt. */
const REGELN = [
  ["f","Fahrzeuge","^(?=[^]*(kaufvertrag|versicherung|gutachten|bußgeld|schaden))(?=[^]*(pkw|kfz|kraftfahrzeug|fahrzeug|fahrgestell|transporter|motorrad|wohnwagen|kennzeichen))","Fahrzeug","6 Jahre nach Abgabe"],
  ["f","Geräte und Werkstatt","kaufvertrag","Kaufvertrag","solange das Gerät da ist, mindestens 8 Jahre"],
  ["p","Auto","^(?=[^]*(kaufvertrag|versicherung|gutachten|schaden))(?=[^]*(pkw|kfz|kraftfahrzeug|fahrzeug|fahrgestell|transporter|motorrad|wohnwagen))","Auto","solange du das Auto hast, plus 3 Jahre"],
  ["p","Gesundheit","pflegegrad|pflegekasse|medizinischer dienst","Pflege","dauerhaft"],
  ["p","Kaufverträge und Garantien","^(?=[^]*kaufvertrag)(?![^]*(hund|katze|pferd|grundstück|notar))","Kaufvertrag","bis Ende der Garantie, mindestens 2 Jahre"],
  ["p","Haustiere","tierarzt|\\bhund\\b|\\bkatze\\b|hundesteuer","Haustier","3 Jahre"],
  ["p","Wohnen","nebenkostenabrechnung|betriebskosten|bk-abrechnung|nettokaltmiet|mieterhöhung|mietvertrag|mietverhältnis|vermieter|stromvertrag","Wohnen","3 Jahre nach Auszug"],
  ["p","Ämter","familienkasse|kindergeld|elterngeld|jobcenter|bürgeramt|bafög","Amt","bis 4 Jahre nach Ende der Leistung"],
  ["h","Schlüsselprotokolle","schlüssel[- ]?(protokoll|übergabe|quittung|rückgabe|liste)|empfang von .*schlüssel","Schlüssel","bis 3 Jahre nach Ende der Betreuung"],
  ["h","Wohnungsübergaben","(wohnungs|zimmer|laden)?übergabe-?\\s?protokoll|abnahme-?\\s?protokoll|wohnungsabnahme|wohnungsübergabe","Übergabe","bis 3 Jahre nach Ende der Betreuung"],
  ["h","Protokolle","zustell(ungs)?-?\\s?protokoll|(begehungs|besichtigungs|ortstermin)\\p{L}*-?\\s?protokoll|protokoll über","Protokoll","bis 3 Jahre nach Ende der Betreuung, Zustellnachweise bis der Fall erledigt ist"],
  ["h","Winterdienst","winterdienst|streuplan|räum- und streu","Winterdienst","Vertrag 6 Jahre; Nachweise 6 Jahre, bei Unfall bis alles erledigt ist"],
  ["h","Zähler","zählerstand|ablesung|zählerwechsel|zählerfoto|wärmemengenzähler","Zähler","6 Jahre"],
  ["h","Schäden","wasserschaden|schimmel|einbruch|sturmschaden|schadensmeldung|trocknung|havarie|mängelanzeige|mängelliste|gutachten","Schaden","bis 3 Jahre nach Abschluss des Falls"],
  ["h","Technik","prüfbericht|wartungsprotokoll|aufzug|rauchmelder|feuerlöscher|heizungsanlage|bedienungsanleitung","Prüfbericht","bis zur nächsten Prüfung, besser 6 Jahre"],
  ["h","Angebote","angebot|kostenvoranschlag","Angebot","6 Jahre"],
  ["h","Verträge","hausmeistervertrag|vertrag|nachtrag|leistungsverzeichnis|preisanpassung|kündigung|verwalterwechsel|vollmacht","Vertrag","6 Jahre nach Vertragsende"],
  ["h","Aufträge","auftrag|arbeitsnachweis|stundenzettel|reinigungsplan|kontrollgang|gartenpflege|sperrmüll|kaputt|holen|reparieren|erledigen","Auftrag","6 Jahre"],
  ["h","Schreiben","aushang|hausordnung|beschwerde|betreff|sehr geehrte|hallo","Schreiben","6 Jahre"],
  ["w","Kauf und Grundbuch","kaufvertrag|grundbuch|notar|teilungserklärung|escritura|nota simple","Kaufvertrag","dauerhaft"],
  ["w","Mieter","kündigung[^\\n]{0,20}wohnung|kündige ich|mietvertrag|kaution|mieterhöhung|mietrückstand|untermiet|übergabe","Mietvertrag","3 Jahre nach Auszug und Abrechnung"],
  ["w","Strom, Wasser und Zähler","zählerstand|stromvertrag|stromliefer|contrato de (luz|agua|suministro)|wasservertrag|gasvertrag","Zähler","3 Jahre nach Vertragsende"],
  ["w","Versicherung","versicherung|seguro|póliza","Versicherung","3 Jahre nach Vertragsende"],
  ["w","Handwerker und Umbau","angebot|kostenvoranschlag|garantie|bauplan|umbau","Angebot","solange dir die Wohnung gehört"],
  ["w","Hausgeld und Versammlung","eigentümerversammlung|wirtschaftsplan|protokoll|rücklage|comunidad|acta|hausverwaltung","Versammlung","Beschlüsse dauerhaft, Rest 10 Jahre"],
  ["f","Personal","arbeitsvertrag|arbeitsverhältnis|arbeitsunfähigkeit|krankmeldung|urlaubsantrag|abmahnung|unterweisung|arbeitszeit|sozialversicherungsausweis","Personal","3 Jahre nach Austritt; Arbeitszeitlisten mindestens 2 Jahre"],
  ["f","Fahrzeuge","leasing|fahrzeugschein|zulassungsbescheinigung|hauptuntersuchung|fahrtenbuch|kennzeichen","Fahrzeug","6 Jahre nach Abgabe; Fahrtenbuch 10"],
  ["f","Geräte und Werkstatt","bedienungsanleitung|garantie|gerätepass","Anleitung","solange das Gerät da ist"],
  ["f","Versicherungen","betriebshaftpflicht|versicherungsschein|police","Versicherung","6 Jahre nach Vertragsende"],
  ["f","Bank und Kredite","darlehen|kreditvertrag|bürgschaft","Kredit","8 Jahre nach letzter Rate"],
  ["f","Ämter und Kammern","gewerbeanmeldung|handwerkskammer|ihk|berufsgenossenschaft|gewerbeamt|freistellungsbescheinigung","Amt","6 Jahre; Gewerbeanmeldung dauerhaft"],
  ["f","Werbung","flyer|visitenkarte|anzeige|webseite","Werbung","solange in Gebrauch"],
  ["f","Andere Verträge","vertrag|lizenz|kündigung","Vertrag","6 Jahre nach Vertragsende"],
  ["p","Vorsorge und Erbe","testament|patientenverfügung|vorsorgevollmacht|bestattung|erbschein","Vorsorge","dauerhaft"],
  ["p","Ausweise und Urkunden","reisepass|personalausweis|geburtsurkunde|heiratsurkunde|führerschein","Urkunde","dauerhaft"],
  ["p","Schule und Arbeit","zeugnis|ausbildungsvertrag|arbeitsvertrag|\\p{L}*schule|gehaltsabrechnung|klassenlehrer|klassenfahrt|schüler|gymnasium|lehrvertrag|lehrling|facharbeiter|gesellenbrief|praktikum|studium|entschuldigung|sportbefreiung|elternabend|elternbrief|abschlussfeier|kindergarten|kindertagesstätte|lebenslauf|bewerbung","Arbeit","Zeugnisse dauerhaft, Gehalt bis zur Rente"],
  ["p","Auto","zulassungsbescheinigung|hauptuntersuchung|bußgeld|kfz|werkstattbericht","Auto","solange du das Auto hast, plus 3 Jahre"],
  ["p","Rente","renteninformation|rentenbescheid|versicherungsverlauf","Rente","dauerhaft"],
  ["p","Gesundheit","krankenkasse|befund|arztbrief|rezept|impf|pflegegrad|reha|krankenhaus|klinikum|entlassungsbericht","Gesundheit","Befunde dauerhaft, Rest 3 Jahre"],
  ["p","Bank","kontoauszug|depot|sparbuch|darlehen","Bank","3 Jahre; Kauf von Wertpapieren bis zum Verkauf"],
  ["p","Versicherungen","versicherungsschein|haftpflicht|hausrat|lebensversicherung|rechtsschutz|unfallversicherung","Versicherung","3 Jahre nach Vertragsende"],
  ["p","Vereine und Verträge","mitglied|verein|sportclub|fitness|handyvertrag|mobilfunk|internetvertrag|rundfunkbeitrag|abo","Vertrag","3 Jahre nach Vertragsende"],
  ["p","Reisen","buchungsbestätigung|flugticket|hotel|reiseunterlagen","Reise","bis nach der Reise, für die Steuer 2 Jahre"],
  ["p","Einkauf und Reisen","kassenbon|(?<!ab)rechnung|garantie|bestellung","Einkauf","2 Jahre Gewährleistung, sonst bis Garantieende"],
  ["p","Erinnerungen","glückwunsch|liebe grüße|postkarte|urkunde|foto","Erinnerung","so lange du magst"]
].map(([w, o, m, wort, frist]) => ({ w, o, re: new RegExp(m, 'iu'), wort, frist }));
const sauber = (s, n = 60) => String(s || '').normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').replace(/^[.\s-]+|[.\s-]+$/g, '').slice(0, n).replace(/[.\s-]+$/, '') || 'Unbenannt';
/* Betreff zuerst, dann die ersten Zeilen, dann das erste Blatt */
const betreffVon = (t) => { const s = String(t || '').split('\f')[0].slice(0, 4000), m = /^[ \t]*(?:betreff|betr\.|betrifft|asunto)\s*:?[ \t]*(\S.{2,160})$/im.exec(s); return m ? m[1].trim() : null; };
const kopfVon = (t) => String(t || '').split('\f')[0].split('\n').map(z => z.trim()).filter(z => z && z.length < 90).slice(0, 14).join('\n');
function regelFuer(welt, text, altname = '') { const alt = String(altname || '').replace(/_/g, ' '), S = [betreffVon(text), kopfVon(text) + '\n' + alt, String(text || '').split('\f')[0].slice(0, 2500)]; for (const s of S) if (s) for (const r of REGELN) if (r.w === welt && r.re.test(s.toLowerCase())) return r; return null; }

/* ---- Vorgangsnummern: Post zum selben Vorgang gehört zusammen ---- */
const NR = /(?:aktenzeichen|geschäftszeichen|vorgangs-?\s?(?:nummer|nr\.?)|kassenzeichen|schaden-?\s?(?:nummer|nr\.?)|mein zeichen|unser zeichen|(?<!\p{L})az\.?)\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/. ]{2,26}[A-Z0-9])/iu;
const vorgangVon = (t) => { const sn = schadenVon(t); if (sn) return sn; const m = NR.exec(String(t || '').slice(0, 5000)); if (!m) return null; const x = m[1].split(/\s{2,}|\n|,/)[0].replace(/\s+(vom|bitte|datum|tel|ihr|seite)\b.*$/i, '').trim().toUpperCase(); return (x.match(/\d/g) || []).length >= 3 && x.length <= 26 && istVorgang(x) ? x : null; };

/* ---- Versicherungen: je Gesellschaft ein Ordner, darin je Schadenfall einer ---- */
const GESELLSCHAFT = /(?<!\p{L})(allianz|huk[- ]?coburg|ergo|axa|r\s?\+\s?v|generali|gothaer|signal iduna|debeka|devk|lvm|provinzial|zurich|württembergische|barmenia|vhv|hdi|nürnberger|continentale|concordia|helvetia|cosmos(?:direkt)?|roland|arag|advocard|mapfre)(?!\p{L})/iu;
const gesellschaft = (name) => { const s = String(name || ''), m = GESELLSCHAFT.exec(s); if (m) { const x = m[1].replace(/\s+/g, ' '); return x.length <= 4 ? x.toUpperCase().replace(/^ERGO$/, 'ERGO') : x.toLowerCase().replace(/(^|[ -])\p{L}/gu, c => c.toUpperCase()); } const g = /^([\p{L}&.+ -]{3,40}?)\s*-?\s*versicherung/iu.exec(s); return g && !/kranken|renten|sozial|pflege|unfall|arbeitslosen/i.test(s) ? sauber(g[1], 40) : null; };
const SCHADEN = /(?:schaden|leistungs|vorgangs)-?\s?(?:nr\.?|nummer)\s*[:.]?\s*([A-Z]{0,3}\s?\d[\d\-/. ]{5,20}\d)/i, SCHADEN2 = /(?<![A-Z\d])([A-Z]{2}\s?20\d\d-\d{6,10})(?!\d)/;
const schadenVon = (t) => { const s = String(t || '').slice(0, 6000), m = SCHADEN.exec(s) || (/schaden/i.test(s) ? SCHADEN2.exec(s) : null); return m ? m[1].split(/\s{2,}|\n/)[0].replace(/\s/g, '').replace(/[-/.]+$/, '').replace(/-V\d+$/i, '').toUpperCase() : null; };

/* ---- Fristen ---- */
const tagPlus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
/* Ein Monat ab Briefdatum. Der Brief kam später an, die echte Frist endet also nicht früher. */
const monatPlus = (d, n = 1) => { const [j, m, t] = d.split('-').map(Number), e = new Date(Date.UTC(j, m - 1 + n + 1, 0)).getUTCDate(); return new Date(Date.UTC(j, m - 1 + n, Math.min(t, e))).toISOString().slice(0, 10); };
function fristenVon(t, datum, daten) {
  const s = String(t || '').split('\f').slice(0, 3).join('\n').slice(0, 9000)/* „51. Januar“ gibt es nicht, da hat der Scanner eine 3 verlesen */.replace(/(?<!\d)5(?=[01]\.\s*(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember))/gi, '3'), F = [], zu = (bis, was, art) => { if (bis && (!datum || bis >= datum) && !F.some(x => x.bis === bis)) F.push({ bis, was, art }); };
  if (datum) { const m = /(widerspruch|einspruch|klage)[^]{0,120}?(?:innerhalb|binnen)\s+(?:von\s+)?(eines monats|einem monat|zwei wochen|14 tagen|zwei monaten)/i.exec(s) || /(?:innerhalb|binnen)\s+(?:von\s+)?(eines monats|einem monat|zwei wochen|14 tagen|zwei monaten)[^]{0,160}?(widerspruch|einspruch|klage)/i.exec(s); if (m) { const w = /spruch|klage/i.test(m[1]) ? m[1] : m[2], z = /spruch|klage/i.test(m[1]) ? m[2] : m[1]; zu(/woche|14/i.test(z) ? tagPlus(datum, 14) : monatPlus(datum, /zwei mon/i.test(z) ? 2 : 1), w[0].toUpperCase() + w.slice(1).toLowerCase() + ' möglich', 'berechnet'); } }
  for (const x of daten(s)) { const vor = s.slice(Math.max(0, x.i - 90), x.i).replace(/\s+/g, ' '); if (!/\b(bis|spätestens|zum|fällig(?:keit)?(?: am)?)\W*(?:zum|am|den)?\W*$/i.test(vor)) continue; const m = /(zahl|überweis|begleich|fällig)/i.test(vor) || /(betrag|€)/i.test(vor) && /\bzu (be)?zahlen(?!\p{L})|zu überweisen(?!\p{L})/iu.test(s.slice(x.i, x.i + 170)) ? 'Zahlen' : /(einreich|vorleg|zusend|übersend|nachreich|rückmeld|antwort|mitteil|äußer|stellung)/i.test(vor + s.slice(x.i, x.i + 70)) ? 'Antworten' : /(kündig)/i.test(vor) ? 'Kündigen' : null; if (m) zu(x.d, m, 'gelesen'); }
  return F.sort((a, b) => a.bis.localeCompare(b.bis)).slice(0, 3);
}

/* ---- Eigene Wohnungen: Wem gehören sie? Es gilt, was im Grundbuch steht ---- */
const vor = (p) => String(p).split(/\s+/)[0];
const besitzer = (L) => (L && L.length ? L.map(vor).join(' und ') : null);
/* Welche eigene Wohnung ist gemeint? Anschrift und Wohnungsnummer, sonst die Hausverwaltung, sonst das Land. */
const EINHEIT = /(?<!\p{L})(?:wohnung|wohneinheit|whg\.?|we|einheit|sondereigentum|vivienda|apartamento)\s*(?:nr\.?|nummer|no\.?)?\s*[:.]?\s*0*(\d{1,3}|[A-Z]-?\d{1,3})(?![\d.,])/giu;
const SPANIEN = /\b(torrevieja|alicante|orihuela|comunidad de propietarios|comunidad|iberdrola|agamed|hidraqua|asesor[ií]a|gestor[ií]a|suma gesti[oó]n|ayuntamiento|agencia tributaria|modelo 210|escritura|factura|recibo|administraci[oó]n de fincas)\b/i;
const verwaltetVon = (w, t, absender) => { const V = w.verwaltung; if (!V) return false; const s = (String(absender || '') + '\n' + String(t || '').slice(0, 5000)).toLowerCase(); return [V.name, ...(V.woran || [])].filter(x => x && x.length > 3).some(x => s.includes(x.toLowerCase())); };
const BELEGT = /wohnungseigent|eigentümergemeinschaft|eigentümerversammlung|(?<!\p{L})weg(?!\p{L})|hausgeld|sondereigentum|grundbuch|kaufvertrag|teilungserkl|grundsteuer|mietvertrag|kaltmiete|miteigentum/iu;
function wohnungFinden(e, t, wohnungen = {}, eigen = []) {
  const W = Object.entries(wohnungen); if (!W.length) return null; const s = String(t || '').split('\f').slice(0, 3).join('\n').slice(0, 9000), A = new Set(OBJ.adressen(s + '\n' + (e.altname || '') + '\n' + String(e.vonOrdner || '').replace(/\//g, '\n')).map(a => a.k)), nr = new Set([...s.matchAll(EINHEIT), ...s.matchAll(/nummer\s*:?\s*0*(\d{1,3})\.\d\d(?!\d)/giu)].map(m => m[1].toUpperCase().replace(/\s/g, '')));
  /* Die eigene Postanschrift steht auf jedem Brief. Um die Wohnung selbst geht es erst, wenn der Brief davon redet oder von der Hausverwaltung kommt. */
  const hier = W.filter(([, w]) => w.k && [...A].some(k => OBJ.istEigen(k, [w.k])) && ((!w.bei && !OBJ.istEigen(w.k, eigen)) || BELEGT.test(s) || (w.bei && (e.person === w.bei || String(t).includes(w.bei)) && /eigenbedarf|mietkaution|mieter|betriebskosten|bk-abrechnung|eigentümerin/i.test(s)) || verwaltetVon(w, '', e.absender)));
  /* Erst die Wohnungsnummer, dann ein eigenes Kennwort wie der Name des Verkäufers, dann das Haus im Ganzen */
  const g = hier.filter(([, w]) => w.einheit && nr.has(String(w.einheit).toUpperCase())); if (g.length === 1 || (g.length > 1 && g.every(([, w]) => w.name === g[0][1].name && !/hausgeld|versammlung/i.test(s)))) return g[0][0];
  /* Ort ohne „Straße“ im Namen: Dann trennt die Wohnungsnummer auf der Abrechnung */
  { const wo0 = (s + ' ' + (e.altname || '')).toLowerCase(), O = W.filter(([, w]) => !w.k && w.land !== 'ES' && w.einheit && nr.has(String(w.einheit)) && (w.woran || []).some(x => x.length > 5 && wo0.includes(x.toLowerCase().replace(/ \d+$/, '')))); if (O.length === 1 && BELEGT.test(s + ' weg ')) return O[0][0]; }
  const wo = (s + '\n' + (e.altname || '') + '\n' + (e.vonOrdner || '')).replace(/_/g, ' ').toLowerCase(), wort = W.filter(([, w]) => (w.woran || []).some(x => x.length > 5 && wo.includes(x.toLowerCase()))), genau = wort.filter(([, w]) => w.woran.some(x => /\d$/.test(x) && wo.includes(x.toLowerCase()))), w1 = genau.length === 1 ? genau : wort.length > 1 ? wort.filter(([, w]) => w.einheit) : wort; if (w1.length === 1 && (!w1[0][1].bei || String(t).includes(w1[0][1].bei.split(' ')[0])) && (w1[0][1].bei || w1[0][1].land === 'ES' || BELEGT.test(s) || /abfall|gebührenbescheid|grundsteuer|mieter/i.test(s))) return w1[0][0];
  if (hier.length) return (hier.find(([, w]) => !w.einheit) || (hier.length === 1 ? hier[0] : null) || [null])[0];
  const es = W.filter(([, w]) => w.land === 'ES'), sp = (s.match(new RegExp(SPANIEN.source, 'gi')) || []).length; if (es.length && (sp >= 2 || /spanien|alicante|costa blanca|torrevieja|málaga|mallorca/i.test((e.vonOrdner || '') + ' ' + (e.altname || '')) || es.some(([, w]) => verwaltetVon(w, t, e.absender)))) return es[0][0];
  const vw = W.filter(([, w]) => !w.einheit && verwaltetVon(w, '', e.absender)); return vw.length === 1 && !vw[0][1].bei && e.welt === 'Privat' ? vw[0][0] : null;
}
/* „Eigentumswohnungen/01_Lindenstraße_5“: Der Ordner selbst nennt die Wohnung */
function wohnungAusOrdner(vonOrdner, wohnungen) {
  const T = String(vonOrdner).replace(/_/g, ' ').split('/').map(x => x.toLowerCase()); if (!T.some(x => /wohnung|immobilie/.test(x))) return null; const W = Object.entries(wohnungen); for (const x of [...T].reverse()) { const A = OBJ.adressen(x.replace(/(^|\s)\p{Ll}/gu, c => c.toUpperCase())).map(a => a.k), L = W.filter(([, w]) => (w.woran || []).some(y => y.length > 5 && x.includes(y.toLowerCase())) || (w.land === 'ES' && /spanien|alicante|costa blanca|torrevieja|málaga|mallorca/.test(x)) || (w.k && A.some(k => OBJ.istEigen(k, [w.k]) || OBJ.kernEnde(k, w.k)))); if (L.length) return (L.length === 1 ? L[0] : L.find(([, w]) => !w.einheit) || [null])[0]; } return null;
}
const wohnungName = (w) => sauber(w.name + (w.einheit && w.land !== 'ES' ? ', Wohnung ' + w.einheit : '') + (besitzer(w.eigentuemer) ? ` (${besitzer(w.eigentuemer)})` : ''), 90);
function eigentuemerVon(t, leute) {
  const s = String(t || ''), hat = (x) => leute.filter(p => new RegExp(`(?<![\\p{L}])${vor(p)}(?![\\p{L}])[^\\n]{0,40}${p.split(/\s+/).pop()}|${p.split(/\s+/).pop()}\\s*,\\s*${vor(p)}(?![\\p{L}])`, 'iu').test(x));
  /* Grundbuch, Erste Abteilung: Da steht, wem es gehört. Der letzte Eintrag gilt. */
  if (/grundbuch(auszug|blatt)?/i.test(s.slice(0, 4000)) && !/kaufvertrag/i.test(s.slice(0, 2500))) { const m = [...s.matchAll(/(?:erste\s+abteilung|abteilung\s+(?:i|1)\b)([^]{0,2500}?)(?=zweite\s+abteilung|abteilung\s+(?:ii|2)\b|$)/gi)], L = m.length ? hat(m.map(x => x[1]).join('\n')) : []; if (L.length) return { wer: L, quelle: 'grundbuch' }; }
  if (/kaufvertrag|auflassung|übertragungsvertrag/i.test(s.slice(0, 4000)) && /notar|urk/i.test(s.slice(0, 6000))) { const i = s.search(/(?:käufer|erwerber)(?:in)?\b/i), L = i < 0 ? [] : hat(s.slice(Math.max(0, i - 700), i + 500)); if (L.length) return { wer: L, quelle: 'kaufvertrag' }; }
  return null;
}
const RANG = { mensch: 3, grundbuch: 2, kaufvertrag: 1, angabe: 0 };

/* ---- Häuser sauber benennen ---- */
/* „Objektanschrift Ahornweg 12“, „JE Lindenstraße 5“ und „Linden 5“ meinen das Haus, das in den Kundendaten steht */
/* „ABC Ahornstraße 5“ → „Ahornstraße 5“ */
const nurStrasse = (name) => { const W = String(name || '').split(' '), i = W.findIndex(w => /\p{L}{3,}-?(straße|strasse|str\.?|allee|platz|weg|gasse|ring|markt|ufer|damm|steig|hof)$/iu.test(w)); return i > 0 ? W.slice(i).join(' ') : name; };
function hausKanon(name, k, kunden = {}, streng = false) {
  if (!name) return null; if (kunden[k]) return { name: kunden[k].haus, k }; const [s0, nr] = String(k || '').split('#'), zahl = (n) => parseInt(n, 10) || 0; if (!s0) return { name, k };
  const um = (x) => x.replace(/ue/g, 'ü').replace(/oe/g, 'ö').replace(/ae/g, 'ä').replace(/str(a(ss?)?)?$/, '').replace(/ss$/, ''), s = um(s0), drin = (n, haus) => { if (n === nr || n.replace(/[a-z]$/, '') === nr.replace(/[a-z]$/, '')) return true; const b = /(\d+)\s*-\s*(\d+)/.exec(haus); return !!b && zahl(nr) >= +b[1] && zahl(nr) <= +b[2]; };
  const T = Object.entries(kunden).filter(([q, x]) => { const [a0, n] = q.split('#'), a = um(a0); if (!drin(n, x.haus)) return false; return s === a || (a.length >= 5 && s.endsWith(a)) || (s.length >= 5 && (a.startsWith(s) || a.endsWith(s))) || (Math.min(a.length, s.length) >= 6 && OBJ.abstand(a, s) <= (Math.min(a.length, s.length) >= 9 ? 2 : 1)); }).sort((x, y) => (y[0].split('#')[1] === nr) - (x[0].split('#')[1] === nr) || !!y[1].betreut - !!x[1].betreut || y[0].length - x[0].length)[0];
  if (T) return { name: T[1].haus, k: T[0] };
  /* Unbekanntes Haus: Wörter vor dem Straßennamen gehören nicht dazu. Ohne Straßennamen ist es keins. */
  const W = name.split(' '), i = W.findIndex(w => /\p{L}{3,}-?(straße|strasse|str\.?|allee|platz|weg|gasse|ring|markt|ufer|damm|steig|hof)$/iu.test(w)); if (i >= 0) { const n = W.slice(i).join(' ').replace(/^Suedstr/, 'Südstr'), a = OBJ.adressen(n)[0]; return { name: n, k: a ? a.k : k }; } return streng || !/(straße|str\.?|allee|platz|weg|ring)(\s|$)/i.test(name) ? null : { name, k };
}

/* Was der alte Ordner und der Dateiname über unlesbare Fotos und Scans sagen */
const FACHWORT = [[/schl[üu]ssel/i, 'Schlüsselprotokolle'], [/abnahme|übergabe|uebergabe/i, 'Wohnungsübergaben'], [/z[äa]hler|ablesung/i, 'Zähler'], [/winterdienst|streu/i, 'Winterdienst'], [/schaden|schimmel|havarie|wasser(?!z)/i, 'Schäden'], [/rauchmelder|heizung|aufzug|pr[üu]fbericht|wartung|therme/i, 'Technik'], [/aushang|aushänge|anschreiben/i, 'Schreiben'], [/angebot/i, 'Angebote'], [/vertr[aä]g/i, 'Verträge']];
const fachAus = (...L) => { for (const s of L) for (const [re, f] of FACHWORT) if (s && re.test(s)) return f; return null; };

const PRIVAT = { Krankenkasse: ['Gesundheit', 'Krankenkasse'], Medizin: ['Gesundheit'], Versicherungen: ['Versicherungen'], Rente: ['Rente'], Bank: ['Bank'], Kfz: ['Auto'], Haustier: ['Haustiere'], 'Erbe und Überschreibung': ['Vorsorge und Erbe'], 'Persönliche Urkunden': ['Ausweise und Urkunden'], 'Ausbildung und Zeugnisse': ['Schule und Arbeit'], 'Mitgliedschaften und Abos': ['Vereine und Verträge'], 'Telefon und Internet': ['Vereine und Verträge'], Einkauf: ['Einkauf und Reisen'], Reisen: ['Einkauf und Reisen'], 'Geräte und Garantien': ['Einkauf und Reisen'], 'Energie und Wasser': ['Wohnen'], 'Wohnung und Haus': ['Wohnen'], Abrechnungen: ['Wohnen'], Behörden: ['Ämter'], Rechnungen: ['Einkauf und Reisen'], Verträge: ['Vereine und Verträge'] };
const FIRMA = { Personal: ['Personal'], Versicherungen: ['Versicherungen'], Kfz: ['Fahrzeuge'], 'Kammer und Berufsgenossenschaft': ['Ämter und Kammern'], Behörden: ['Ämter und Kammern'], Finanzamt: ['Ämter und Kammern'], Steuern: ['Ämter und Kammern'], Bank: ['Bank und Kredite'], Verträge: ['Andere Verträge'], 'Telefon und Internet': ['Andere Verträge'], 'Mitgliedschaften und Abos': ['Andere Verträge'], 'Energie und Wasser': ['Andere Verträge'], 'Geräte und Garantien': ['Geräte und Werkstatt'], 'Ausbildung und Zeugnisse': ['Personal'] };
const FACHJAHR = { 'Betriebskosten und Hausgeld': 'Haushalt und Handwerker', Unterlagen: 'Sonstige Unterlagen', Bescheide: 'Finanzamt', Spenden: 'Versicherungen und Spenden', Versicherungsbeiträge: 'Versicherungen und Spenden', Krankenkasse: 'Versicherungen und Spenden', Medizin: 'Krankheitskosten', Rechnungen: 'Haushalt und Handwerker', 'Wohnung und Haus': 'Haushalt und Handwerker', Bank: 'Kapitalerträge', Personal: 'Löhne', Jahresabschluss: 'Abschluss' };
const MONAT = ['01 Januar', '02 Februar', '03 März', '04 April', '05 Mai', '06 Juni', '07 Juli', '08 August', '09 September', '10 Oktober', '11 November', '12 Dezember'];
const JG = ['Einnahmen', 'Ausgaben', 'Kontoauszüge', 'Löhne', 'Finanzamt', 'Abschluss'], JP = ['Lohn', 'Vermietung', 'Haushalt und Handwerker', 'Kapitalerträge', 'Krankheitskosten', 'Versicherungen und Spenden', 'Finanzamt', 'Rente'];

const AMT = /(?<!\p{L})(stadt(?!-)|landkreis|landratsamt|\p{L}*amt|\p{L}*gericht|justizkasse|polizei\p{L}*|gemeinde|jobcenter)(?!\p{L})/iu;
/* Spanien: Jede Stelle bekommt ihren Ordner. Bekannte Stellen mit Namen stehen bei der Wohnung in der eigenen Liste, alles andere sagt der Text. */
const SPANISCH = [
  ['Wasser', /agamed|hidraqua|veolia|aqualia/i], ['Strom', /iberdrola|endesa|naturgy|curenergia/i], ['Telefon und Internet', /movistar|vodafone/i], ['Versicherung', /mapfre/i],
  ['Rathaus', /ayuntamiento|concejal[ií]a|padr[oó]n municipal|recogida de basuras|tasa de basura/i], ['Steuern und Ämter', /\bsuma\b|suma gesti|impuesto|\bibi\b|modelo\s?\d{3}|agencia tributaria|catastro|multa|tr[aá]fico|diputaci[oó]n|seguridad social|extranjer|\bn\.?i\.?e\.?\b/i],
  ['Steuerberater', /asesor[ií]a|gestor[ií]a|asesor(es)? fiscal|honorarios|minuta|steuerberat|rechtsanw|abogad/i], ['Wasser', /\baguas?\b|agamed|hidraqua|veolia|aqualia|saneamiento/i], ['Strom', /iberdrola|electricidad|endesa|naturgy|repsol|\bluz\b|energ[ií]a|curenergia/i],
  ['Telefon und Internet', /movistar|vodafone|orange|m[oó]vil|fibra|internet|telef[oó]nica/i], ['Versicherung', /seguros?\b|p[oó]liza|mapfre|siniestro/i], ['Kauf und Grundbuch', /escritura|nota simple|registro de la propiedad|compraventa|notar[ií]a|kaufvertrag|\bnotar/i],
  ['Hausverwaltung', /comunidad|\bjunta\b|\bacta\b|derrama|administrador|eigentümerversammlung/i], ['Bank', /\bbanco\b|caixa|sabadell|santander|bbva|transferencia|extracto/i], ['Handwerker und Rechnungen', /factura|recibo|presupuesto|rechnung|angebot|quittung/i]];
function spanien(w, e, t, s) {
  if (/^[^]{0,160}(«|\b)\s*escritura de\s/i.test(String(t).trim()) || /^[^]{0,160}nota simple informativa/i.test(String(t).trim())) { const x = (w.stellen || []).find(y => y.art === 'Kauf und Grundbuch'); return x ? sauber(x.ordner || x.name, 60) : 'Kauf und Grundbuch'; }
  /* Die Erklärung selbst gehört zu den Steuern, auch wenn die Kanzlei sie eingereicht hat. Nur ihre Rechnung gehört zur Kanzlei. */
  if (/modelo\s*(210|600|650|651)|impuesto sobre (la renta de no|sucesiones|transmisiones)/i.test(String(t).slice(0, 2500)) && !/factura|honorarios|minuta/i.test(String(t).slice(0, 1500))) { const x = (w.stellen || []).find(y => y.art === 'Steuern und Ämter'); return x ? sauber(x.ordner || x.name, 60) : 'Steuern und Ämter'; }
  const hv = 'Hausverwaltung' + (w.verwaltung ? ' ' + sauber(w.verwaltung.name, 45) : ''), hat = (L, x) => L.some(y => y && y.length > 3 && x.includes(y.toLowerCase())), oben = s.toLowerCase(), st = (w.stellen || []).find(x => hat([x.name, ...(x.woran || [])], oben)) || (w.stellen || []).find(x => hat(x.woran || [], String(t).slice(0, 2500).toLowerCase()));
  if (st) return sauber(st.ordner || st.name, 60); const nenn = (o) => { if (o === 'Hausverwaltung') return hv; const x = (w.stellen || []).find(y => y.art === o); return x ? sauber(x.ordner || x.name, 60) : o; };
  const r = SPANISCH.find(([o, re]) => o !== 'Handwerker und Rechnungen' && o !== 'Bank' && re.test(s)); if (r && !(r[0] !== 'Hausverwaltung' && verwaltetVon(w, '', e.absender))) return nenn(r[0]); if (verwaltetVon(w, t, e.absender)) return hv; const q = SPANISCH.find(([, re]) => re.test(s)); return q ? nenn(q[0]) : e.thema && /^Spanien: /.test(e.thema) ? nenn(e.thema.slice(9)) : 'Schreiben';
}
/* Jedes Amt hat seinen eigenen Ordner, die Bescheide darin noch einmal für sich. Bekannte Ämter mit Telefon oder Steuernummer stehen in der eigenen Liste. */
const AEMTER = [
  [/gewerbesteuer/i, (t) => { const m = /(?<!\p{L})([Ss]tadt|[Gg]emeinde)\s+([A-ZÄÖÜ]\p{L}+)/u.exec(t); return m ? `Stadt ${m[2]} Gewerbesteuer` : 'Gewerbesteuer'; }],
  [/finanzamt|fin\.?-?amt/i, (t) => { const m = /finanzamt[ \t]+([A-ZÄÖÜ]\p{L}{2,})(?:\s+(IV|III|II|I|[1-4l|])(?![\p{L}\d]))?/iu.exec(t), z = { I: '1', II: '2', III: '3', IV: '4', l: '1', '|': '1' }; return m && !/^(leipziger|zur|und|mitteilung|herr|frau|bei|die|der|das|für|vor)$/i.test(m[1]) ? `Finanzamt ${m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()}${m[2] ? ' ' + (z[m[2]] || m[2]) : ''}` : 'Finanzamt'; }],
  [/rentenversicherung|betriebsprüfung nach § ?28p/i, () => 'Deutsche Rentenversicherung'], [/berufsgenossenschaft|\bbg bau\b|verwaltungs-bg/i, () => 'Berufsgenossenschaft'], [/handwerkskammer/i, () => 'Handwerkskammer'], [/industrie- und handelskammer|\bihk\b/i, () => 'IHK'],
  [/agentur für arbeit|jobcenter/i, () => 'Agentur für Arbeit'], [/minijob-?zentrale|knappschaft/i, () => 'Minijob-Zentrale'], [/ordnungsamt|bußgeld|ordnungswidrigkeit|verwarnungsgeld/i, () => 'Ordnungsamt und Bußgeld'], [/gewerbe-?\s?(an|um|ab)meldung|gewerbeamt/i, () => 'Gewerbeamt'], [/zollamt|hauptzollamt/i, () => 'Zoll']];
function amtOrdner(e, t, aemter = []) {
  const kopf = [betreffVon(t), kopfVon(t), String(t).slice(0, 700), e.betreff, e.absender].join('\n'), klein = String(t).slice(0, 4000).toLowerCase().replace(/[\s\/-]+/g, ' '), art = e.art === 'Bescheid' ? ['Bescheide'] : [];
  if (/sparkasse|\bbank\b|volksbank|leasing|tilgungsplan/i.test((e.absender || '') + ' ' + (e.betreff || ''))) return null; const f = AEMTER.find(([re]) => re.test(kopf)), roh = f ? f[1](kopf) : null; for (const a of aemter) if (a.name && (roh ? roh.split(' ')[0] === a.name.split(' ')[0] && !/Gewerbesteuer/.test(roh) : AMT.test(e.absender || '')) && (a.woran || []).some(w => (roh || /\d{3}/.test(w)) && klein.includes(String(w).toLowerCase().replace(/[\s\/-]+/g, ' ')))) return [sauber(a.name, 60), ...art];
  /* Nur „Finanzamt“ ohne Ort: Kennt die eigene Liste genau eins, ist es das */
  if (roh === 'Finanzamt') { const F = aemter.filter(a => /^finanzamt/i.test(a.name || '')); if (F.length === 1) return [sauber(F[0].name, 60), ...art]; }
  return roh ? [sauber(roh, 60), ...art] : null;
}
/* Hat das Sprachmodell oder ein Mensch das Thema bestimmt, steht der Ordner damit fest */
function festerPlatz(e, { wohnungen = {}, aemter = [], text = '' } = {}) {
  const i = e.themaFest.indexOf(': '), w = e.themaFest.slice(0, i), o = e.themaFest.slice(i + 2), W = e.wohnungK && wohnungen[e.wohnungK], jahr = e.datum && e.datum.slice(0, 4);
  if (o === 'Garagen') return [...(w === 'Firma' ? [HAUPT.firma] : [HAUPT.privat, sauber(e.person || 'Familie')]), o, ...(e.lage ? [sauber(e.lage, 70)] : [])];
  if (w === 'Betrieb') return [HAUPT.arbeit + sauber(e.betrieb || 'Aufträge'), o, e.objekt ? sauber(e.objekt) : 'Ohne Haus']; if (w === 'Firma' && o === 'Kontoauszüge') return e.datum ? [HAUPT.firma, 'Buchhaltung ' + jahr, MONAT[Number(e.datum.slice(5, 7)) - 1], 'Kontoauszüge'] : [HAUPT.firma, 'Kontoauszüge']; if (w === 'Firma') return o === 'Rechnung oder Beleg' ? null : [HAUPT.firma, ...(['Finanzamt', 'Gewerbesteuer', 'Rentenversicherung', 'Ämter und Kammern'].includes(o) ? amtOrdner(e, text, aemter) || [o === 'Rentenversicherung' ? 'Deutsche Rentenversicherung' : o] : [o])];
  if (w === 'Eigene Wohnung' && W) return [HAUPT.wohnung, wohnungName(W), o === 'Hausverwaltung' && W.verwaltung ? 'Hausverwaltung ' + sauber(W.verwaltung.name, 45) : o];
  if (w === 'Spanien' && W) { const st = (W.stellen || []).find(x => x.art === o); return [HAUPT.wohnung, wohnungName(W), st ? sauber(st.ordner || st.name, 60) : o === 'Hausverwaltung' && W.verwaltung ? 'Hausverwaltung ' + sauber(W.verwaltung.name, 45) : o]; }
  if (w === 'Privat') { if (o === 'Einkauf und Reisen') return null; const p = [HAUPT.privat, sauber(e.person || 'Familie')]; if (o === 'Kontoauszüge' || (o === 'Bank' && jahr && e.art === 'Kontoauszug')) return [...p, 'Bank', jahr ? 'Kontoauszüge ' + jahr : 'Kontoauszüge']; if (o === 'Steuern' && e.steuerjahr) return [HAUPT.jahr, String(e.steuerjahr), 'Privat', 'Finanzamt']; return [...p, o]; } return null;
}
/* → { ordner: [...], wort } ; ctx: { wohnungen: {k: {...}}, kunden } */
/* Ein Anbieter, ein Ordner, darin die Jahre. Was in die Steuererklärung gehört, bleibt beim Steuerjahr. */
function anbieterPlatz(e, t, anbieter) {
  const a = !(e.welt === 'Privat' && e.abschluss && e.steuerjahr) && e.welt && AN.anbieterVon(e, t, anbieter); if (!a) return null; const j = e.datum ? [e.datum.slice(0, 4)] : [], o = String(a.ordner || a.name).split('/').map(x => sauber(x, 60)).filter(Boolean);
  return e.welt === 'Privat' ? [HAUPT.privat, sauber(a.person || e.person || 'Familie'), ...o, ...j] : [HAUPT.firma, ...o, ...j];
}
function platz(e, t, { wohnungen = {}, kunden = {}, aemter = [], anbieter = [] } = {}) {
  const alt = e.altname || '', privat = e.welt !== 'Geschäftlich', wer = sauber(e.person || 'Familie'), jahr = e.datum ? e.datum.slice(0, 4) : null, auto = /\b(pkw|kfz|kraftfahrzeug|fahrzeug|fahrgestell\w*|transporter|motorrad|hauptuntersuchung|fahrzeugschein|zulassungsbescheinigung)/i.test([betreffVon(t), kopfVon(t), alt].join('\n')) || /\b(dacia|caddy|mercedes|volkswagen|vw|opel|ford|renault|skoda|audi|bmw|toyota)\b/i.test(alt + ' ' + String(e.vonOrdner || '').split('/').pop());
  /* Spanien hat seinen eigenen Bereich: Hausverwaltung, Strom, Steuern und Rechnungen liegen dort zusammen */
  const mein = privat && e.wohnungK && wohnungen[e.wohnungK];
  /* Die Wohnung eines erwachsenen Kindes liegt beim Kind und nicht bei den eigenen */
  if (mein && mein.bei) { const r = regelFuer('w', t, alt); return [HAUPT.privat, sauber(mein.bei), 'Eigentumswohnung ' + sauber(mein.name.split(',')[0], 40), verwaltetVon(mein, t, e.absender) || (r && r.o === 'Hausgeld und Versammlung') ? 'Hausverwaltung' : r ? r.o : 'Schreiben']; }
  if (e.themaFest) return festerPlatz(e, { wohnungen, aemter, text: t }) || [HAUPT.klaeren];
  { const p = anbieterPlatz(e, t, anbieter); if (p) return p; }
  if (mein && mein.land === 'ES') return [HAUPT.wohnung, wohnungName(mein), spanien(mein, e, t, [betreffVon(t), kopfVon(t), alt, e.absender].join('\n'))];
  /* Abmahnung und Kündigung sind kein Vertrag, auch wenn der Ordner vorher so hieß */
  if (e.bereich === 'Objekte' && !e.bereichFest && e.art !== 'Vertrag' && !/aushang/i.test(alt + t.slice(0, 200)) && /(^|\n)\s*(betreff|betrifft|betr\.?)?\s*:?\s*[^\n]{0,30}(abmahnung|kündigung)/i.test(t.slice(0, 900)) && /sehr geehrte|hiermit|hallo/i.test(t.slice(0, 2500)) && !['Rechnung', 'Quittung'].includes(e.art)) { e.fachFest = 'Kündigungen'; e.dienst = null; }
  if (e.bereich === 'Objekte' && !e.bereichFest && e.dienst === 'Verträge' && e.art === 'Schreiben' && /sehr geehrte/i.test(t.slice(0, 1500)) && !/vertrag|vollmacht|nachtrag/i.test(betreffVon(t) || '')) e.dienst = null;
  if (e.bereich === 'Objekte' && !(['Rechnung', 'Quittung'].includes(e.art) && !e.dienst && !e.fachFest && e.datum)) { const r = e.dienst ? null : regelFuer('h', t, alt), nur = { Vertrag: 'Verträge', Kündigung: 'Kündigungen', Leistungsverzeichnis: 'Verträge', Angebot: 'Angebote' }[e.art], f = e.fachFest || e.dienst || nur || (r && !['Verträge', 'Angebote'].includes(r.o) ? r.o : 'Schreiben'); return [HAUPT.arbeit + sauber(e.betrieb || 'Aufträge'), f, e.objekt ? sauber(e.objekt) : 'Ohne Haus']; }
  /* Post von und an Versicherungen: Allianz, darin der Schadenfall. Die Beitragsrechnung der Firma geht trotzdem in den Monat. */
  const vers = ['Kfz', 'Versicherungen', 'Eigene Schreiben', null, undefined, 'Verträge', 'Briefe'].includes(e.bereich) && !e.abschluss && !(!privat && ['Rechnung', 'Quittung', 'Mahnung'].includes(e.art)) ? gesellschaft(e.absender) || (e.vonMir || /^eigenes/i.test(e.absender || '') ? gesellschaft((GESELLSCHAFT.exec(String(t).slice(0, 500)) || [])[0]) : null) || (e.bereich === 'Versicherungen' || schadenVon(t) ? gesellschaft((GESELLSCHAFT.exec(String(t).slice(0, 6000)) || [])[0]) : null) : null;
  if (vers) { const n = schadenVon(t), wo = privat ? [HAUPT.privat, wer, 'Versicherungen', vers] : [HAUPT.firma, 'Versicherungen', vers]; return n ? [...wo, 'Schaden ' + sauber(n, 40)] : wo; }
  /* Privat: was die Steuerberatung einmal im Jahr braucht. Geschäftlich: was sie jeden Monat bekommt. Beides getrennt. */
  if (privat && e.abschluss && e.steuerjahr) { let f = FACHJAHR[e.fach] || e.fach; if (e.wohnungK && wohnungen[e.wohnungK] && wohnungen[e.wohnungK].nutzung === 'vermietet' && !['Finanzamt', 'Lohn', 'Kapitalerträge'].includes(f)) f = 'Vermietung'; if (!JP.includes(f)) f = 'Sonstige Unterlagen'; return [HAUPT.jahr, String(e.steuerjahr), 'Privat', f]; }
  /* Post vom Amt an die Firma: ein Ordner je Amt. In den Jahresabschluss gehört nur der Abschluss selbst. */
  const oben = /^[^]{0,60}(rentenversicherung|berufsgenossenschaft|handwerkskammer)/i.test(t.trim()); if (!privat && (!e.vonMir || oben) && !['Rechnung', 'Quittung', 'Kontoauszug', 'Lieferschein'].includes(e.art) && e.fach !== 'Abschluss' && e.bereich !== 'Objekte' && (oben || AMT.test(e.absender || '') || /rentenversicherung|genossenschaft|kammer|\bihk\b|agentur für arbeit|minijob/i.test(e.absender || '') || ['Finanzamt', 'Kammer und Berufsgenossenschaft'].includes(e.bereich) && ['Bescheid', 'Bescheinigung', 'Schreiben', 'Mahnung', 'Abrechnung'].includes(e.art) && AMT.test(kopfVon(t)) || (e.art === 'Bescheid' && AMT.test(kopfVon(t))))) { const a = amtOrdner(e, t, aemter); if (a) return [HAUPT.firma, ...a]; }
  if (!privat && (e.abschluss || ['Rechnung', 'Quittung', 'Mahnung', 'Kontoauszug', 'Lieferschein'].includes(e.art)) && (e.steuerjahr || e.datum)) {
    const eigene = e.vonMir || (e.betrieb && String(e.absender || '').toLowerCase().startsWith(e.betrieb.toLowerCase())), alle = { Bescheide: 'Finanzamt', 'Haushalt und Handwerker': 'Ausgaben', Kapitalerträge: 'Kontoauszüge' }, roh = e.art === 'Kontoauszug' ? 'Kontoauszüge' : ['Rechnung', 'Mahnung'].includes(e.art) && eigene ? 'Einnahmen' : ['Rechnung', 'Quittung', 'Mahnung', 'Lieferschein'].includes(e.art) ? 'Ausgaben' : FACHJAHR[e.fach] || e.fach, f = JG.includes(alle[roh] || roh) ? alle[roh] || roh : ['Rechnung', 'Quittung', 'Mahnung', 'Lieferschein'].includes(e.art) ? 'Ausgaben' : 'Sonstige Unterlagen';
    if (e.datum && !['Finanzamt', 'Abschluss'].includes(f)) return [HAUPT.firma, 'Buchhaltung ' + e.datum.slice(0, 4), MONAT[Number(e.datum.slice(5, 7)) - 1], f];
    /* Zum Jahr selbst gehören nur der Abschluss und die Bescheide, nicht jede Rechnung */
    return ['Finanzamt', 'Abschluss'].includes(f) && e.steuerjahr ? [HAUPT.jahr, String(e.steuerjahr), 'Geschäftlich', f] : [HAUPT.firma, 'Buchhaltung ' + (e.steuerjahr || e.datum.slice(0, 4)), 'Ohne Monat', f];
  }
  if (privat && e.wohnungK && wohnungen[e.wohnungK]) { const w = wohnungen[e.wohnungK], r = AMT.test(e.absender || '') && /bescheid|steuer|abgabe|gebühr/i.test(t.slice(0, 3000)) ? { o: 'Ämter und Abgaben' } : regelFuer('w', t, alt), hv = w.verwaltung ? 'Hausverwaltung ' + sauber(w.verwaltung.name, 45) : 'Hausverwaltung'; return [HAUPT.wohnung, wohnungName(w), r && r.o !== 'Hausgeld und Versammlung' ? r.o : e.art === 'Urkunde' ? 'Kauf und Grundbuch' : r || verwaltetVon(w, t, e.absender) || /hausgeld|eigentümerversammlung|wirtschaftsplan|hausverwaltung|wohnungseigent/i.test(t.slice(0, 5000)) ? hv : /sparkasse|\bbank\b|kreditbank|darlehen|kontoauszug/i.test([e.absender, kopfVon(t)].join(' ')) ? 'Bank und Darlehen' : 'Schreiben']; }
  if (privat && (e.art === 'Urkunde' || e.bereich === 'Grundbuch und Notar') && !/vollmacht|testament|erbvertrag|schenkung/i.test(e.betreff || '') && /grundbuch|kaufvertrag|teilungserkl|auflassung|wohnungseigent|grundschuld/i.test(t.slice(0, 12000)) && !/wohnungsgeber/i.test(t.slice(0, 1500))) return [HAUPT.wohnung, e.lage ? sauber(e.lage) : 'Noch ohne Wohnung', 'Kauf und Grundbuch'];
  if (privat) {
    const beruf = /ausbildungsvertrag|arbeitsvertrag|berufsausbildung/i.test(kopfVon(t) + '\n' + alt), amt = AMT.test(e.absender || ''), fest = /ordnungswidrigkeit|verwarnung|bußgeld/i.test(kopfVon(t) + (betreffVon(t) || '')) || /verwarnungsgeld/i.test(t.slice(0, 1500)) ? ['Ämter'] : /glückwünsche|diamantene|geburtstag|(?<!\p{L})hochzeit/iu.test(kopfVon(t).slice(0, 600) + '\n' + alt) && !/versicher|\bamt\b/i.test(e.absender || '') ? ['Erinnerungen'] : /darlehensantrag|kreditantrag/i.test(t.slice(0, 1500)) ? ['Bank'] : /verpflegungsmehraufwand|arbeitgeberbestätigung/i.test(t.slice(0, 1500)) ? ['Schule und Arbeit'] : beruf ? ['Schule und Arbeit'] : /wohnungsgeber|meldebescheinigung/i.test(t.slice(0, 1500)) ? ['Ausweise und Urkunden'] : auto && ['Vertrag', 'Versicherungsschein', 'Bescheid', 'Schreiben', 'Kündigung'].includes(e.art) || /Kfz-Steuer/.test([].concat(e.unter || []).join()) ? ['Auto'] : /Hundesteuer/.test([].concat(e.unter || []).join()) ? ['Haustiere'] : null, gewiss = ['Krankenkasse', 'Medizin', 'Rente', 'Bank', 'Haustier', 'Versicherungen', 'Persönliche Urkunden', 'Kfz', 'Mitgliedschaften und Abos', 'Telefon und Internet'].includes(e.bereich), r = fest || gewiss || e.bereichFest ? null : regelFuer('p', t, alt);
    let o = fest || ([].concat(e.unter || [])[0] === 'Spanien' ? ['Spanien'] : ['Steuererklärung', 'Steuern'].includes(e.bereich) && /einkommensteuer|steuererklärung|lohnsteuer/i.test(kopfVon(t)) ? ['Steuern'] : null) || (e.bereich === 'Arbeit' ? ['Schule und Arbeit'] : null) || (r ? [r.o] : null) || PRIVAT[e.bereich] || ['Schreiben']; if (!fest && ((e.bereich === 'Grundbuch und Notar' && /notar|testament|erbvertrag|vollmacht|schenkung/i.test(t.slice(0, 6000))) || /^Notar/.test(e.absender || ''))) o = ['Vorsorge und Erbe']; else if (!fest && e.art === 'Urkunde') o = ['Ausweise und Urkunden']; else if (amt && ['Einkauf und Reisen', 'Erinnerungen', 'Vereine und Verträge', 'Schreiben'].includes(o[0])) o = ['Ämter'];
    /* Eine Rechnung ist eine Rechnung und eine Kündigung eine Kündigung. Reisen stehen für sich. */
    if (o[0] === 'Einkauf und Reisen') o = /hotel|flug(ticket|hafen|nummer|gesellschaft)?\b|buchungsbestätigung|reiseunterlagen|reiseveranstalter|mietwagen|kreuzfahrt|bordkarte|fähre/i.test(kopfVon(t) + '\n' + (betreffVon(t) || '') + '\n' + alt) ? ['Reisen'] : ['Rechnung', 'Quittung', 'Mahnung', 'Lieferschein'].includes(e.art) ? ['Rechnungen', ...(jahr ? [jahr] : [])] : e.art === 'Abrechnung' ? ['Wohnen'] : ['Kaufverträge und Garantien'];
    if (e.art === 'Kündigung' && ['Vereine und Verträge', 'Schreiben', 'Kaufverträge und Garantien'].includes(o[0])) o = ['Kündigungen'];
    if (o[0] === 'Schule und Arbeit' && (/zeugnis|facharbeiterbrief|gesellenbrief|abschlusszeugnis/i.test(kopfVon(t) + '\n' + alt))) return [HAUPT.privat, wer, 'Schule und Arbeit', 'Zeugnisse'];
    /* Lohnzettel und Kontoauszüge kommen jeden Monat: ein Ordner je Jahr */
    if ((o[0] === 'Schule und Arbeit' && /lohn|gehalt|entgelt|verdienst/i.test(kopfVon(t) + alt)) && jahr) o = ['Schule und Arbeit', 'Lohn ' + jahr]; else if (o[0] === 'Bank' && jahr && e.art === 'Kontoauszug') o = ['Bank', 'Kontoauszüge ' + jahr];
    return [HAUPT.privat, wer, ...o];
  }
  const r = e.bereichFest ? null : /leistungsverzeichnis|hausdienstleistung|hausmeister(dienst|vertrag)/i.test(t) && ['Vertrag', 'Leistungsverzeichnis'].includes(e.art) ? { o: 'Andere Verträge' } : auto ? { o: 'Fahrzeuge' } : /mitarbeitergespräch|gespraechsprotokoll|gesprächsprotokoll|urlaubsplan|stundenzettel/i.test(kopfVon(t) + ' ' + alt) ? { o: 'Personal' } : e.art === 'Angebot' ? { o: 'Angebote von Firmen' } : ['Rechnung', 'Quittung'].includes(e.art) && !e.datum ? { o: 'Buchhaltung ohne Datum' } : FIRMA[e.bereich] ? null : regelFuer('f', t, alt), o = r ? [r.o] : FIRMA[e.bereich] || ['Schreiben']; if (e.art === 'Kündigung' && !['Personal'].includes(o[0])) return [HAUPT.firma, 'Kündigungen']; if (o[0] === 'Ämter und Kammern' && !AMT.test([e.absender, kopfVon(t)].join('\n')) && !/kammer|ihk|genossenschaft|gewerbe/i.test(kopfVon(t)) && !e.bereichFest) return [HAUPT.firma, 'Schreiben']; if (o[0] === 'Andere Verträge' && !['Vertrag', 'Leistungsverzeichnis'].includes(e.art) && !['Telefon und Internet', 'Energie und Wasser', 'Mitgliedschaften und Abos'].includes(e.bereich)) return [HAUPT.firma, 'Schreiben']; return [HAUPT.firma, ...o];
}

/* ---- Schlagworte: ein Papier liegt an einem Platz und ist trotzdem von mehreren Seiten zu finden ---- */
function schlagworte(a, { wohnungen = {}, kunden = {} } = {}) {
  const S = new Set(), z = (x) => x && S.add(String(x)); if (a.objekt) z(a.objekt); const w = a.wohnungK && wohnungen[a.wohnungK]; if (w) { z(w.name + (w.einheit && w.land !== 'ES' ? ', Wohnung ' + w.einheit : '')); if (w.verwaltung) z(w.verwaltung.name); if (w.land === 'ES') z('Spanien'); for (const p of w.eigentuemer || []) z(p); } if (a.objektK && kunden[a.objektK] && kunden[a.objektK].verwaltung) z(kunden[a.objektK].verwaltung);
  if (a.welt === 'Privat' && a.person) z(a.person); if (a.welt === 'Privat' && a.abschluss && a.steuerjahr) z('Steuer ' + a.steuerjahr); const bm = /Buchhaltung (\d{4})\/(\d\d) (\S+?)\//.exec(a.pfad || ''); if (bm) z(`Buchhaltung ${bm[3]} ${bm[1]}`); if (a.art && a.art !== 'Schreiben') z(a.art); if (a.vorgang) z('Vorgang ' + a.vorgang); if ((a.fristen || []).length) z('Frist'); if (a.unterschrieben) z('Unterschrieben'); for (const x of (a.modell && a.modell.v === 2 && a.modell.schlagworte) || []) if (x.length < 25) z(x[0].toUpperCase() + x.slice(1)); return [...S];
}
/* ---- Laufend oder Archiv? Verschoben wird nichts, nur vorn steht das Aktuelle ---- */
function archiviert(a, heute, gekuendigt) {
  const j = Number(heute.slice(0, 4)); if (a.archiv === true || a.archiv === false) return a.archiv; if (a.zweifel && a.zweifel.length) return false; if (a.abschluss && a.steuerjahr) return Number(a.steuerjahr) < j - 2; const p = a.pfad || '';
  if (/\/(Verträge|Andere Verträge|Kauf und Grundbuch|Mieter|Versicherungen|Versicherung|Ausweise und Urkunden|Vorsorge und Erbe|Rente|Fahrzeuge|Auto|Personal|Bank und Kredite|Schlüsselprotokolle|Schule und Arbeit|Erinnerungen|Geräte und Werkstatt)(\/|$)/.test(p) && !/\/Lohn \d{4}/.test(p)) return !!(a.objektK && gekuendigt && gekuendigt.get(a.objektK) > (a.datum || ''));
  if (/Kontoauszüge (\d{4})|\/Lohn (\d{4})/.test(p)) return Number((/(?:Kontoauszüge|Lohn) (\d{4})/.exec(p) || [])[1]) < j - 1; return !!a.datum && Number(a.datum.slice(0, 4)) < j - 2;
}
module.exports = { anbieterPlatz, amtOrdner, festerPlatz, gesellschaft, schadenVon, wohnungAusOrdner, SPANIEN, nurStrasse, MONAT, wohnungFinden, verwaltetVon, HAUPT, REGELN, platz, regelFuer, betreffVon, vorgangVon, fristenVon, monatPlus, tagPlus, wohnungName, besitzer, eigentuemerVon, RANG, hausKanon, fachAus, schlagworte, archiviert, sauber };
