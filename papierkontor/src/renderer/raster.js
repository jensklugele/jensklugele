/* PDFs ohne Text Seite für Seite in Bilder umwandeln, damit sie gelesen werden können. Das PDF selbst bleibt unverändert. */
let pdfjs = null;
export async function rastern(bytes, hoechstens = 100, seite = () => {}) {
  if (!pdfjs) { pdfjs = await import('papier://app/pdfjs/legacy/build/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = 'papier://app/pdfjs/legacy/build/pdf.worker.min.mjs'; }
  const a = pdfjs.getDocument({ data: new Uint8Array(bytes), wasmUrl: 'papier://app/pdfjs/wasm/', standardFontDataUrl: 'papier://app/pdfjs/standard_fonts/', cMapUrl: 'papier://app/pdfjs/cmaps/', cMapPacked: true, isEvalSupported: false });
  try { const d = await a.promise, r = []; for (let i = 1; i <= Math.min(d.numPages, hoechstens); i++) { const s = await d.getPage(i), v = s.getViewport({ scale: 1 }), f = Math.min(300 / 72, 4200 / Math.max(v.width, v.height)), n = s.getViewport({ scale: f }), c = document.createElement('canvas'); c.width = Math.ceil(n.width); c.height = Math.ceil(n.height); await s.render({ canvas: c, viewport: n, background: '#fff' }).promise; const b = await new Promise(x => c.toBlob(x, 'image/jpeg', .85)); r.push(new Uint8Array(await b.arrayBuffer())); c.width = 0; s.cleanup(); seite(i); } return r; } finally { await a.destroy(); }
}
