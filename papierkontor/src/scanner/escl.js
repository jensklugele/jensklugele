'use strict';
/* Papierkontor – Scanner ohne Herstellersoftware.
   Netzwerkscanner mit „AirScan/Mopria“ sprechen eSCL: ein paar Webadressen und XML. Damit scannt Papierkontor direkt,
   egal was die Brother-Oberfläche gerade möchte. Angesprochen werden nur Geräte im eigenen Netz. */
const http = require('node:http'), https = require('node:https');

const NS = 'xmlns:scan="http://schemas.hp.com/imaging/escl/2011/05/03" xmlns:pwg="http://www.pwg.org/schemas/2010/12/sm"';
const wert = (x, n) => (new RegExp(`<(?:\\w+:)?${n}>([^<]*)</`).exec(x) || [])[1] ?? null;
const teil = (x, n) => (new RegExp(`<(?:\\w+:)?${n}>([\\s\\S]*?)</(?:\\w+:)?${n}>`).exec(x) || [])[1] || '';
const alle = (x, n) => [...x.matchAll(new RegExp(`<(?:\\w+:)?${n}>([^<]*)</`, 'g'))].map(m => m[1]);

/* Nur das eigene Netz, damit niemand Papierkontor auf fremde Server lenkt */
function eigenesNetz(host) {
  const h = String(host || '').toLowerCase();
  if (h === 'localhost' || /^[a-z0-9-]+(\.local\.?|\.fritz\.box)$/.test(h)) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h); if (!m || m.slice(1).some(n => Number(n) > 255)) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254);
}

function anfrage(basis, pfad, { art = 'GET', daten = null, frist = 20000, grenze = 200 * 1024 * 1024 } = {}) {
  const u = new URL(pfad, basis); if (!eigenesNetz(u.hostname)) return Promise.reject(new Error('Der Scanner muss im eigenen Netz stehen.'));
  return new Promise((ja, nein) => {
    const r = (u.protocol === 'https:' ? https : http).request(u, { method: art, rejectUnauthorized: false /* Drucker haben nur ein selbst gemachtes Zertifikat */, headers: daten ? { 'content-type': 'text/xml', 'content-length': Buffer.byteLength(daten) } : {} }, (a) => {
      const s = []; let n = 0;
      a.on('data', d => { n += d.length; if (n > grenze) { a.destroy(new Error('Der Scan ist zu groß.')); return; } s.push(d); });
      a.on('end', () => ja({ code: a.statusCode, kopf: a.headers, inhalt: Buffer.concat(s) })); a.on('error', nein);
    });
    r.setTimeout(frist, () => r.destroy(Object.assign(new Error('Der Scanner antwortet nicht.'), { code: 'ZEIT' }))); r.on('error', nein); r.end(daten || undefined);
  });
}
const klartext = (e) => (/ECONNREFUSED|EHOSTUNREACH|ENOTFOUND|ENETUNREACH|ETIMEDOUT|ZEIT/.test(String(e.code)) ? new Error('Der Scanner ist nicht zu erreichen. Ist er eingeschaltet und im selben WLAN?') : e);

function faehigkeitenLesen(x) {
  const e = teil(x, 'AdfSimplexInputCaps'), d = teil(x, 'AdfDuplexInputCaps'), p = teil(x, 'PlatenInputCaps');
  const art = (c) => c && { breite: Number(wert(c, 'MaxWidth')), hoehe: Number(wert(c, 'MaxHeight')), dpi: [...new Set(alle(c, 'XResolution').map(Number))].sort((a, b) => a - b), farben: alle(c, 'ColorMode'), formate: [...new Set(alle(c, 'DocumentFormatExt'))] };
  return { name: wert(x, 'MakeAndModel') || 'Scanner', version: wert(x, 'Version') || '2.0', glas: art(p) || null, einzug: art(e) || null, beidseitig: !!d, blatt: Number(wert(x, 'FeederCapacity')) || null, leereWeg: wert(x, 'BlankPageDetectionAndRemoval') === 'true' };
}
function auftrag(f, { quelle, dpi = 300, farbe = true, leereWeg = false } = {}) {
  const q = quelle === 'glas' ? f.glas : f.einzug; if (!q) throw new Error(quelle === 'glas' ? 'Dieser Scanner hat kein Vorlagenglas.' : 'Dieser Scanner hat keinen Einzug.');
  const stufe = q.dpi.includes(dpi) ? dpi : [...q.dpi].reverse().find(x => x <= dpi) || q.dpi[0];
  /* Maße in 1/300 Zoll; A4 ist 2480 × 3508 */
  const b = Math.min(2480, q.breite), h = Math.min(3508, q.hoehe);
  return `<?xml version="1.0" encoding="UTF-8"?><scan:ScanSettings ${NS}><pwg:Version>${f.version}</pwg:Version><scan:Intent>Document</scan:Intent>` +
    `<pwg:ScanRegions><pwg:ScanRegion><pwg:ContentRegionUnits>escl:ThreeHundredthsOfInches</pwg:ContentRegionUnits><pwg:XOffset>0</pwg:XOffset><pwg:YOffset>0</pwg:YOffset><pwg:Width>${b}</pwg:Width><pwg:Height>${h}</pwg:Height></pwg:ScanRegion></pwg:ScanRegions>` +
    `<pwg:InputSource>${quelle === 'glas' ? 'Platen' : 'Feeder'}</pwg:InputSource><scan:ColorMode>${farbe ? 'RGB24' : 'Grayscale8'}</scan:ColorMode>` +
    `<scan:XResolution>${stufe}</scan:XResolution><scan:YResolution>${stufe}</scan:YResolution><pwg:DocumentFormat>image/jpeg</pwg:DocumentFormat><scan:DocumentFormatExt>image/jpeg</scan:DocumentFormatExt>` +
    (quelle !== 'glas' && f.beidseitig ? '<scan:Duplex>true</scan:Duplex>' : quelle !== 'glas' ? '<scan:Duplex>false</scan:Duplex>' : '') +
    (leereWeg && f.leereWeg ? '<scan:BlankPageDetectionAndRemoval>true</scan:BlankPageDetectionAndRemoval>' : '') + '</scan:ScanSettings>';
}

function scanner(adresse) {
  const basis = /^https?:\/\//.test(adresse) ? adresse : 'http://' + adresse; let f = null;
  const faehigkeiten = async () => { try { const a = await anfrage(basis, '/eSCL/ScannerCapabilities'); if (a.code !== 200) throw new Error('Dieses Gerät spricht kein eSCL.'); return (f = faehigkeitenLesen(a.inhalt.toString())); } catch (e) { throw klartext(e); } };
  const stand = async () => { try { const x = (await anfrage(basis, '/eSCL/ScannerStatus')).inhalt.toString(); return { bereit: wert(x, 'State') === 'Idle', zustand: wert(x, 'State'), papier: /Loaded/.test(wert(x, 'AdfState') || ''), stau: /Jam|Mispick|HatchOpen/.test(wert(x, 'AdfState') || '') }; } catch (e) { throw klartext(e); } };
  /* Liegt Papier im Einzug, wird der Stapel genommen, sonst das Glas. seite(bild, nr) kommt nach jeder Seite. */
  async function scannen({ quelle = null, seite = () => {}, abbruch = null, ...wahl } = {}) {
    f = f || await faehigkeiten(); const s = await stand();
    if (s.stau) throw new Error('Im Einzug klemmt Papier oder die Klappe ist offen.');
    if (!s.bereit) throw new Error('Der Scanner ist gerade beschäftigt.');
    const q = quelle || (s.papier && f.einzug ? 'einzug' : 'glas'); if (q === 'einzug' && !s.papier) throw new Error('Im Einzug liegt kein Papier.');
    let a; try { a = await anfrage(basis, '/eSCL/ScanJobs', { art: 'POST', daten: auftrag(f, { ...wahl, quelle: q }) }); } catch (e) { throw klartext(e); }
    if (a.code !== 201 || !a.kopf.location) throw new Error(`Der Scanner hat den Auftrag abgelehnt (${a.code}).`);
    /* Manche Geräte nennen hier einen Namen, den der PC nicht kennt: nur den Pfad übernehmen */
    const ort = new URL(a.kopf.location, basis).pathname.replace(/\/$/, ''), bilder = [];
    const weg = () => anfrage(basis, ort, { art: 'DELETE', frist: 5000 }).catch(() => {});
    try {
      for (let warten = 0; ;) {
        if (abbruch && abbruch.aborted) throw new Error('Scannen abgebrochen.');
        const b = await anfrage(basis, ort + '/NextDocument', { frist: 90000 });
        if (b.code === 200 && b.inhalt.length) { warten = 0; bilder.push(b.inhalt); await seite(b.inhalt, bilder.length); if (q === 'glas') break; continue; }
        if (b.code === 503 && ++warten < 60) { await new Promise(r => setTimeout(r, 1000)); continue; }
        if (b.code === 404 || b.code === 410) break;      // keine weitere Seite
        throw new Error(`Der Scanner hat nach Seite ${bilder.length} abgebrochen (${b.code}).`);
      }
    } catch (e) { await weg(); throw Object.assign(klartext(e), { bilder }); }      // schon gelesene Seiten gehen nie verloren
    await weg(); if (!bilder.length) throw new Error('Es kam keine Seite an.');
    return { quelle: q, bilder, beidseitig: q === 'einzug' && f.beidseitig };
  }
  return { faehigkeiten, stand, scannen };
}

/* Kann der Einzug nur eine Seite: erst alle Vorderseiten, dann den Stapel umgedreht noch einmal.
   Der zweite Durchgang kommt rückwärts an. Fehlt eine Seite, wird nichts geraten, sonst stünden Rückseiten beim falschen Blatt. */
function verschraenken(vorn, hinten) {
  if (vorn.length !== hinten.length) throw new Error(`Vorn sind es ${vorn.length} Seiten, hinten ${hinten.length}. Da sind Blätter zusammen eingezogen worden. Bitte den Stapel noch einmal einlegen.`);
  return vorn.flatMap((v, i) => [v, hinten[hinten.length - 1 - i]]);
}
module.exports = { scanner, faehigkeitenLesen, auftrag, verschraenken, eigenesNetz };
