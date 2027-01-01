'use strict';
/* Demokratie: Jeder Leser hat eine Stimme. Sagen zwei dasselbe, gilt das. Sagt jeder etwas anderes, entscheidet die Richterin. */
function lage(stimmen) {
  const S = stimmen.filter(s => s && s.thema), Z = new Map(); for (const s of S) Z.set(s.thema, (Z.get(s.thema) || 0) + 1); const [oben] = [...Z.entries()].sort((a, b) => b[1] - a[1]); if (!oben) return { art: 'keiner', thema: null, n: 0, von: 0, zurWahl: [] };
  const zurWahl = [...Z.keys()]; if (S.length === 1) return { art: 'einer', thema: oben[0], n: 1, von: 1, zurWahl }; if (oben[1] < 2) return { art: 'streit', thema: null, n: 1, von: S.length, zurWahl }; return { art: oben[1] === S.length ? 'einig' : 'mehrheit', thema: oben[0], n: oben[1], von: S.length, zurWahl };
}
module.exports = { lage };
