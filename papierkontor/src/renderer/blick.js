/* Was ist auf dem Foto? Ein kleines Bildmodell sieht es sich an, nur auf diesem Rechner. Es erkennt Dinge und Orte, keine einzelnen Menschen.
   Läuft in einem eigenen Arbeiter, damit das Fenster nicht stockt. Heraus kommt eine Zahlenreihe, die Einordnung macht src/main/fotos.js. */
import * as ort from 'papier://app/ort/ort.wasm.min.mjs';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = 'papier://app/ort/'; let S = null;
const sitzung = () => S || (S = ort.InferenceSession.create('papier://app/modelle/bildblick.onnx', { executionProviders: ['wasm'] }).catch(e => { S = null; throw e; }));
async function flach(b, w, h) { const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, w, h); return { c, g }; }
onmessage = async ({ data: { id, bytes, sehen, max, dreh } }) => {
  try {
    const b = await createImageBitmap(new Blob([bytes])), aus = { breit: b.width, hoch: b.height };
    if (sehen) { let q = b; const m = Math.max(b.width, b.height); if (m > 900) { const f = 672 / m, k = await flach(b, Math.max(1, Math.round(b.width * f)), Math.max(1, Math.round(b.height * f))); q = k.c; }
      const { g } = await flach(q, 224, 224), p = g.getImageData(0, 0, 224, 224).data, d = new Float32Array(3 * 50176); let hell = 0; for (let i = 0; i < 50176; i++) if (Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) > 185) hell++; aus.hell = hell / 50176; for (let i = 0; i < 50176; i++) for (let c = 0; c < 3; c++) d[c * 50176 + i] = p[i * 4 + c] / 127.5 - 1;
      const s = await sitzung(), r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', d, [1, 3, 224, 224]) }), v = (r.pooler_output || r[s.outputNames[s.outputNames.length - 1]]).data, n = Math.hypot(...v); aus.reihe = Array.from(v, x => x / n); }
    /* Riesige Fotos werden zum Lesen verkleinert, sonst sucht die Texterkennung minutenlang nach Buchstaben */
    if (max && Math.max(b.width, b.height) > max) { const f = max / Math.max(b.width, b.height), k = await flach(b, Math.round(b.width * f), Math.round(b.height * f)); aus.klein = new Uint8Array(await (await k.c.convertToBlob({ type: 'image/jpeg', quality: .88 })).arrayBuffer()); }
    /* Quer eingescannte Blätter aufrichten */
    if (dreh === 90 || dreh === 270) { const f = Math.min(1, 3600 / Math.max(b.width, b.height)), w = Math.round(b.width * f), h = Math.round(b.height * f), c = new OffscreenCanvas(h, w), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (dreh === 90) { g.translate(h, 0); g.rotate(Math.PI / 2); } else { g.translate(0, w); g.rotate(-Math.PI / 2); } g.drawImage(b, 0, 0, w, h); aus.klein = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: .9 })).arrayBuffer()); aus.mass = f; }
    b.close(); postMessage({ id, ...aus });
  } catch (e) { postMessage({ id, fehler: String(e && e.message || e) }); }
};
