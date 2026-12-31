'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const ruf = ['start', 'ordner', 'umziehen', 'loeschen', 'loeschenOrdner', 'papierkorb', 'zurueckholen', 'papierkorbLeeren', 'blick', 'wieDieses', 'doppelte', 'zwillingWeg', 'fristen', 'fristErledigt', 'archivSetzen', 'vorgang', 'marken', 'mitMarke', 'markenListe', 'wohnungen', 'wohnungSetzen', 'wohnungWeg', 'ordnerAuf', 'aufOrte', 'aufOrdner', 'aufSuche', 'aufLos', 'aufHalt', 'aufVerwerfen', 'fotosAuf', 'markenWeg', 'markeZeigen', 'thema', 'profLos', 'nachlesen', 'nachlesenOffen', 'meinungNehmen', 'aufDeutsch', 'lernheft', 'fotoThemen', 'profStand', 'profHalt', 'profWeg', 'profZeigen', 'profGeben', 'zeitkonto', 'kundenWahl', 'abgleich', 'annahmen', 'bildSpeichern', 'schoner', 'eingangSchreibtisch', 'aufAuto', 'aufDazu', 'aufZeigen', 'zahlen', 'suchen', 'eine', 'absender', 'ich', 'leute', 'personen', 'aendern', 'zurueck', 'zeigen', 'auf', 'eingangAuf', 'ablageAuf', 'dateien', 'monate', 'paket', 'scanFinden', 'scanWahl', 'scanStand', 'scannen', 'scanFertig', 'scanAbbruch', 'scanVerwerfen', 'farbe'];
const hoer = new Set(['stand', 'fehler', 'neu', 'scan', 'suche', 'raster', 'blick', 'hinweis', 'auf', 'fehlerText', 'prof']);
contextBridge.exposeInMainWorld('papier', {
  ...Object.fromEntries(ruf.map(n => [n, (...a) => ipcRenderer.invoke(n, ...a)])),
  hinein: (dateien) => ipcRenderer.invoke('hinein', Array.from(dateien || []).map(f => webUtils.getPathForFile(f)).filter(Boolean)),
  nurOrdner: (dateien) => ipcRenderer.invoke('nurOrdner', Array.from(dateien || []).map(f => webUtils.getPathForFile(f)).filter(Boolean)),
  bei: (k, f) => { if (hoer.has(k)) ipcRenderer.on(k, (_e, d) => f(d)); }, rasterFertig: (d) => ipcRenderer.send('rasterFertig', d)
});
