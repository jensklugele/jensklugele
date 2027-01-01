'use strict';
/* Papierkontor – was ist neu im Download-Ordner? Nur Papiere, nur seit dem Einschalten, nur die oberste Ebene. */
const fs = require('node:fs'), path = require('node:path');
const NICHTFUERUNS = /Nicht an euch gerichtet|Anleitung oder Buch|Kein Text|Sehr viele Seiten|Kein PDF/;
function neueDownloads(ordner, seit) { let E; try { E = fs.readdirSync(ordner, { withFileTypes: true }); } catch { return []; } const L = []; for (const e of E) { if (!e.isFile() || e.name.startsWith('.') || e.name.startsWith('~$') || !/\.(pdf|docx|xlsx|odt|ods)$/i.test(e.name)) continue; const p = path.join(ordner, e.name); try { const s = fs.statSync(p); /* Das Änderungsdatum kann alt sein, wenn der Server es mitschickt. Es zählt, wann die Datei hier ankam. */ if (s.size && s.size < 80 * 1024 * 1024 && Math.max(s.birthtimeMs || 0, s.ctimeMs, s.mtimeMs) >= seit) L.push({ p, s: s.size, m: Math.round(s.mtimeMs) }); } catch { /* gerade weg */ } } return L.sort((a, b) => a.p.localeCompare(b.p)); }
module.exports = { neueDownloads, NICHTFUERUNS };
