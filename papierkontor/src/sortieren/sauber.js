'use strict';
/* Papierkontor – Namen und Nummern putzen. Aus einem Scan kommt „A] Stadt- und Kreissparkasse Leipzig“ oder „Fensterbank wurde nicht gereinigt.“.
   Das eine ist ein Name mit Schmutz davor, das andere gar keiner. */
const glatt = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\d]+/gu, ' ').trim();
const RECHT = /^(.*?(?<![\p{L}])(?:e?GbR|GmbH\s*(?:&|\+|und)\s*Co\.?\s*(?:KG|OHG)(?:aA)?|gGmbH|GmbH|mbH|Aktiengesellschaft|AG|KG|OHG|UG(?:\s*\(haftungsbeschränkt\))?|eG|SE|e\.\s?V\.|e\.\s?K\.|S\.\s?L\.\s?U?\.?|S\.\s?A\.\s?U?\.?|SAU|SLU|SL))(?![\p{L}])/u;
const ALLGEMEIN = /^(hausverwaltung|verwaltung|vermieter|mieter|eigent[üu]mer|kreditinstitut|bank|finanzamt|gemeinde|kunde|krankenkasse|krankenkasse bzw kostenträger|pc|mm|notar|notar mit dem amtssitz|notar zur person bekannt|im auftrag der hausverwaltung|absender|firma|unternehmen)$/;
const LEER = /^(pc|mm|kreditinstitut|bank|absender|firma|name|notar mit dem amtssitz|notar zur person bekannt|im auftrag der hausverwaltung|krankenkasse bzw kostenträger|bank account|druckansicht|unternehmen)$/;
/* Behörden und Kassen erkennt man am ganzen Namen, egal was davor und dahinter steht */
const AMT = /(?<!\p{L})(Stadt- und Kreissparkasse \p{Lu}\p{Ll}+|(?:Stadtkasse|Stadtverwaltung|Landratsamt|Amtsgericht|Handwerkskammer|Stadtwerke|Stadt) \p{Lu}\p{Ll}{3,}|Finanzamt \p{Lu}\p{Ll}{3,}(?: I{1,3}(?!\p{L})| \d(?!\d))?|AOK PLUS|Sparkasse \p{Lu}\p{Ll}{3,})(?!\p{L})/u;
const LADEN = /(?<![\p{L}\d])(PENNY|REWE|LIDL|ALDI(?: Nord| Süd)?|KAUFLAND|EDEKA|HORNBACH|BAUHAUS|TOOM|ROSSMANN|ARAL|SHELL|ESSO|IKEA)(?![\p{L}\d])/u;
const SATZ = /(?<!\p{L})(wurden?|wird|werden|möchtest|statt|ohne|dass|bitte|haben|können|müssen|insgesamt|abzüglich|möchten|finden|beträgt|nicht)(?!\p{L})/iu;
const VORN = /^(?:von:|bank:|absender|bearbeiter\/in|kreditinstitut|im auftrag(?: der| des)?|name|inhaber|hersteller|eigent[üu]mer[/!]?|re|firma|und firma|vs(?= inhaber)|druckansicht|ruckansicht)\s*[:!/]?\s+(?=\p{Lu})/iu;
/* „SE“ und „AG“ liest die Texterkennung gern aus Flecken. Davor muss ein richtiger, kurzer Name stehen. */
function rechtlich(n) { const m = RECHT.exec(n); if (!m) return null; const T = m[1].split(' ').slice(0, -1), echt = T.filter(w => /\p{L}{4,}/u.test(w) && /[aeiouyäöü]/i.test(w)); if (/(?:SE|AG|KG|SL|eG)$/.test(m[1]) && !/GmbH|mbH|Co/.test(m[1]) && (T.length > 6 || !echt.some(w => /\p{Ll}{2}/u.test(w) || w.length > 4) || T.filter(w => w.replace(/[^\p{L}\d]/gu, '').length <= 2).length > T.length * .3)) return null; if (/^(laut|alle systeme|adresse der)/i.test(m[1]) || (!echt.length && !/^[A-ZÄÖÜ&+. -]{2,12}\s/.test(m[1]))) return null; return m; }
/* bekannt: Namen, die sicher stimmen. Kommt einer davon im Gelesenen vor, ist er gemeint. Ergebnis null heißt: Das ist kein Name. */
function name(roh, { bekannt = [] } = {}) {
  let n = String(roh || '').replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim(); if (!n) return null; if (/^herrn?\s|^frau\s|^familie\s/i.test(n) && /^herrn\s/i.test(n)) return null;
  const we = /^WEG\s+(\p{L}[\p{L}. -]*?\s?\d+(?:\s?[a-z](?!\p{L}))?(?:\s?[/–-]\s?\d+[a-z]?)?)/u.exec(n); if (we) return 'WEG ' + we[1];
  const g = ' ' + glatt(n) + ' ', k = bekannt.filter(b => { const x = glatt(b); return x.length > 5 && !ALLGEMEIN.test(x) && g.includes(' ' + x + ' '); }).sort((a, b) => b.length - a.length)[0]; if (k) return k;
  if (/https?:|www\.|auf diesem pc|\bisin\b|^gesamt\b|^versicherungsnummer|^kiefernweg.*:/i.test(n)) return null;
  const ld = LADEN.exec(n); if (ld && ld[1].length < n.length && !RECHT.test(n.replace(/GMBH/g, ''))) return ld[1];
  const am = !SATZ.test(n) && !/^2\. /.test(n) && AMT.exec(n); if (am && am[0].length < n.length) return am[1].replace(/^Stadt- und Kreissparkasse /, 'Sparkasse ');
  n = n.replace(/<[^>]*>?/g, ' ').replace(/[|=»«{}\\*^~_[\]]+/g, ' ').replace(/\s+/g, ' ').trim(); for (let i = 0; i < 3; i++) n = n.replace(VORN, '');
  const r = rechtlich(n); if (r) { n = r[1]; } else { n = n.replace(/\s+(?:RE\s+)?\d{5}(?:\s.*)?$/, '').replace(/\s+\p{L}[\p{L}.-]*(?:str\.?|straße|weg|platz|allee)\s*\d.*$/iu, '').replace(/\s+den \d.*$/, ''); }
  /* Schmutz davor: einzelne Buchstaben und Zahlen, hinter denen erst der Name beginnt */
  const W = n.split(' '); while (W.length > 1 && /^[^\p{L}]*\p{L}{0,2}[^\p{L}]*$/u.test(W[0]) && !/^(?:[&+]|\p{Lu}\.|Dr\.?|St\.?|ST\.|B|MM|FA|SH|TM|O2|PD|VW|AS|CG|BI|EM|K\+S|MK)$/u.test(W[0]) && /^\p{Lu}[\p{L}-]{2,}/u.test(W[1]) && !/^&$/.test(W[1])) W.shift(); n = W.join(' ').replace(/^[^\p{L}\d]+|[\s,;:–-]+$/gu, '').trim();
  const T = n.split(' ').filter(Boolean), echt = T.filter(w => /\p{L}{3,}/u.test(w) && /[aeiouyäöü]/i.test(w)); const recht = !!rechtlich(n);
  if (n.length < 2 || LEER.test(glatt(n))) return null; if (/^O2$/.test(n)) return n; if (!recht && (SATZ.test(n) || /^\p{Ll}+\p{Ll}\s/u.test(n) && !/^(?:von|vom|de|toom|e-|comdirect|smart)/i.test(n))) return null;
  if (!recht && T.length >= 4 && T.filter(w => w.replace(/[^\p{L}\d]/gu, '').length <= 2).length / T.length > .45) return null; if (!recht && !echt.length && !/^[A-ZÄÖÜ&+\d-]{2,8}$/.test(n)) return null;
  n = n.replace(/^Stadt- und Kreissparkasse (?=\p{Lu})/u, 'Sparkasse '); if (n.replace(/[^\d]/g, '').length > n.length * .35 && !recht) return null; return n.slice(0, 80);
}
/* Eine Vorgangsnummer ist weder Postleitzahl noch Telefon noch Steuernummer. Sonst gehörten plötzlich alle Briefe zusammen. */
const istVorgang = (x) => { const s = String(x || '').trim(), z = s.replace(/\D/g, ''); return z.length >= 5 && !/^\d{5}\s+\p{L}{3,}/u.test(s) && !/^(?:\+49|0049|0)[1-9][\d\s/()-]{7,14}$/.test(s) && !/^\d{2,3}\s?\/\s?\d{3}\s?\/\s?\d{5}$/.test(s) && !/^0\d{5}$/.test(s); };
/* Nummern, die keine sind: „Vertrag 4“, „Winterdienst Saison 20“, eine Postleitzahl als Aktenzeichen */
function nummern(N) { const r = {}; for (const [k, w] of Object.entries(N || {})) { const s = String(w || '').trim(), z = s.replace(/\D/g, '').length, worte = (s.match(/\p{L}{4,}/gu) || []).length; if (!s) continue; if (k === 'vertrag' && (z < 4 || worte > 1)) continue; if (k === 'kunde' && (!z || worte > 0)) continue; if (k === 'akte' && (z < 3 || /^\d{5}$/.test(s) || /^0\d{5}$/.test(s))) continue; r[k] = w; } return r; }
module.exports = { name, istVorgang, nummern };
