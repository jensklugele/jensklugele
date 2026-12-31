'use strict';
/* Papierkontor – das Gedächtnis. Ein neues Blatt wird mit allem verglichen, was schon sicher einsortiert ist. Seltene gemeinsame Wörter zählen viel, Allerweltswörter fast nichts.
   Erst wenn mehrere ähnliche Blätter am selben Platz liegen, sagt es etwas. */
const WORT = /[\p{L}]{4,}/gu, worte = (t) => new Set(String(t || '').toLowerCase().normalize('NFC').slice(0, 5000).match(WORT) || []);
const ziel = (a) => { const p = a.pfad.split('/').slice(0, -1); if (/^1 /.test(p[0])) return p.slice(0, 2).join('/'); if (/^Buchhaltung \d/.test(p[1] || '')) return p[0] + '/Buchhaltung/' + p[3]; if (/^3 /.test(p[0])) return p[0] + '/' + p.slice(2).join('/'); return p.slice(0, 4).join('/').replace(/ \d{4}$/, ''); };
function gedaechtnis() {
  let G = [], df = new Map(), wo = new Map(), stand = -1;
  function bauen(akten) {
    const L = akten.filter(a => a.text && !a.zweifel.length && !a.doppelt && (a.bestaetigt || !(a.quellen && ['ki', 'aehnlich'].includes(a.quellen.platz)))); if (stand >= 0 && Math.abs(L.length - stand) < 25) return; stand = L.length;
    G = L.map(a => ({ a, z: ziel(a), t: worte(a.text), g: a.bestaetigt ? 1.5 : 1 })).filter(x => x.t.size > 15); df = new Map(); for (const g of G) for (const w of g.t) df.set(w, (df.get(w) || 0) + 1);
    wo = new Map(); for (const g of G) { let n = 0; for (const w of g.t) { const i = schwer(w); if (!i) continue; n += i * i; if (!wo.has(w)) wo.set(w, []); wo.get(w).push(g); } g.n = Math.sqrt(n) || 1; g.t = null; }
  }
  const schwer = (w) => { const d = df.get(w) || 0; if (d < 2) return 0; const i = Math.log(G.length / (d + 1)); return i > .7 ? i : 0; };
  function aehnlich(text, { ohne = null } = {}) {
    const t = worte(text); if (t.size <= 15 || G.length < 20) return null; const P = new Map(); let n = 0; for (const w of t) { const i = schwer(w); if (!i) continue; n += i * i; for (const g of wo.get(w)) P.set(g, (P.get(g) || 0) + i * i); } n = Math.sqrt(n) || 1;
    const S = [...P].filter(([g]) => g.a.id !== ohne).map(([g, s]) => [s / (n * g.n), g]).sort((a, b) => b[0] - a[0]).slice(0, 7); if (S.length < 3) return null; const Z = {}; let sum = 0; for (const [c, g] of S) { Z[g.z] = (Z[g.z] || 0) + c * g.g; sum += c * g.g; } const [z, s] = Object.entries(Z).sort((a, b) => b[1] - a[1])[0], erster = S.find(([, g]) => g.z === z);
    return { ziel: z, akte: erster[1].a, naehe: erster[0], einig: s / sum, sicher: erster[0] > .5 && s / sum > .75 && S.filter(([, g]) => g.z === z).length >= 2 };
  }
  /* Die ähnlichsten Blätter, die ein Mensch selbst einsortiert hat */
  function vorbilder(text, akten, { ohne = null, ab = .12, max = 3 } = {}) {
    const t = worte(text); if (t.size < 5) return []; return akten.map(a => { const o = worte(a.text); let n = 0, g = 0; for (const w of t) { const i = schwer(w) || (G.length < 20 ? 1 : 0); g += i; if (o.has(w)) n += i; } return [g ? n / g : 0, a]; }).filter(([n, a]) => n > ab && a.id !== ohne).sort((x, y) => y[0] - x[0]).slice(0, max).map(([n, a]) => ({ n, a }));
  }
  return { vorbilder, bauen, aehnlich, vergessen: () => { stand = -1; } };
}
module.exports = { gedaechtnis };
