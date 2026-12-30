'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const ruf = ['start', 'ordner', 'umziehen', 'zahlen', 'suchen', 'eine', 'absender', 'ich', 'leute', 'personen', 'aendern', 'zurueck', 'zeigen', 'auf', 'eingangAuf', 'ablageAuf', 'dateien', 'monate', 'paket', 'scanFinden', 'scanWahl', 'scanStand', 'scannen', 'scanFertig', 'scanAbbruch', 'scanVerwerfen', 'farbe'];
const hoer = new Set(['stand', 'fehler', 'neu', 'scan', 'suche', 'raster']);
contextBridge.exposeInMainWorld('papier', {
  ...Object.fromEntries(ruf.map(n => [n, (...a) => ipcRenderer.invoke(n, ...a)])),
  hinein: (dateien) => ipcRenderer.invoke('hinein', [...dateien].map(f => webUtils.getPathForFile(f)).filter(Boolean)),
  bei: (k, f) => { if (hoer.has(k)) ipcRenderer.on(k, (_e, d) => f(d)); }, rasterFertig: (d) => ipcRenderer.send('rasterFertig', d)
});
