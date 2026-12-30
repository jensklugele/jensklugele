<div align="center">

<img src="build/icon.png" width="120" alt="Zeichen von Papierkontor: Ein Blatt zerfällt an einer Lichtkante in Lichtpunkte">

# Papierkontor

**Papier rein, Ordnung raus.**

Stapel in den Scanner, ein Knopf, fertig. Den Rest macht das Programm, auf dem eigenen Rechner.<br><sub>Fassung 0.2.1 · frisch von der Werkbank · Open Source (Apache-2.0) · für Mac und Windows</sub>

</div>

<p align="center"><b>Deutsch</b> · <a href="README.en.md">English</a></p>

<p align="center"><a href="https://github.com/jensklugele/jensklugele">Startseite</a> · <a href="https://github.com/jensklugele/kontor-frei">Kontor</a> · <a href="https://github.com/jensklugele/postkontor">Postkontor</a> · <b>Papierkontor</b> · <a href="https://github.com/jensklugele/uebergabe-app">Übergabekontor</a></p>

---

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="../bilder/papierkontor-start-de.jpg"><img src="../bilder/papierkontor-film-de.webp" alt="Rundgang durch Papierkontor: Ein Klick auf Scannen, Blätter zerfallen in Lichtpunkte und landen in Ordnern, danach die Liste der abgelegten Briefe, der gewachsene Ordnerbaum mit Geschäftlich und Privat, die Belege nach Monat und die Suche" width="100%"></picture></p>
<p align="center"><sub>Ein Rundgang in knapp vierzig Sekunden (<a href="../bilder/papierkontor-film-de.mp4">als Video in voller Schärfe</a>). Alle Briefe und Namen sind erfunden, einsortiert hat sie die echte Erkennung. Das Scannen ist für den Film nachgestellt und verkürzt, der Ordnerbaum ist für den Film gezeichnet.</sub></p>

## Worum es geht

Ich bin Hausmeister in Leipzig, und bei mir stehen Ordner. Viele Ordner. Krankenkasse, Finanzamt, Versicherungen, Rechnungen, dazu die Post der ganzen Familie. Wer etwas sucht, blättert.

Mein Ziel war, dass das Papier verschwindet und ich trotzdem alles finde. Und zwar ohne vorher am Rechner Ordner anzulegen, denn dann hätte ich ja nur die Arbeit getauscht. Die Maschine soll lesen, was auf dem Blatt steht, und selbst wissen, wo es hingehört.

Ich bin dabei nicht der Programmierer, sondern die Kreativabteilung. Ich erkläre im Gespräch, was ich brauche, und Claude von Anthropic schreibt den Code.

```text
C:\PAPIER> DIR
 Volume in Laufwerk C heisst CHAOS

STAPEL   KG    viel
ORDNER   <DIR> voll

C:\PAPIER> SORTIERE *.*
       70 Blatt gelesen
        0 Ordner von Hand angelegt

C:\PAPIER> _
```

## Was es im Alltag macht

**Es findet den Scanner selbst.** Papierkontor sucht im eigenen WLAN und spricht direkt mit dem Gerät. Die Software vom Hersteller braucht es dafür nicht. Der Scanner muss den Standard eSCL können, den viele Netzwerkgeräte unter dem Namen AirScan oder AirPrint mitbringen.

**Es liest wie ein Mensch.** Oben steht, von wem der Brief kommt, darunter, an wen er geht, dazu Datum und Betreff. Daraus wird ein ordentlicher Dateiname, und das PDF lässt sich danach durchsuchen.

**Es legt die Ordner selbst an.** Zuerst kommt die Frage: privat oder geschäftlich? Danach, für wen das Blatt ist. Wer in der Familie Post bekommt, erhält seinen Ordner, sobald der erste Brief da ist.

```text
Ablage
├─ Geschäftlich
│  ├─ Rechnungen / Lieferant / Jahr
│  ├─ Finanzamt / Steuerjahr 2025
│  └─ Jahresabschluss / Jahresabschluss 2025
├─ Privat
│  ├─ Steuererklärung / Steuererklärung 2025
│  ├─ Grundbuch und Notar / Seedorf
│  ├─ Lena Muster / Krankenkasse
│  └─ Max Muster / Kfz
└─ Zu klären
```

**Es gibt zu, wenn es etwas nicht weiß.** Unsichere Blätter landen unter „Zu klären“, mit dem Grund daneben. Einmal den Absender eintragen, dann kennt ihn das Programm.

**Es sammelt die Belege.** Rechnungen und Quittungen stehen nach Monat zusammen, mit Lieferant, Datum und Betrag, dazu eine Liste für die Buchhaltung. Private Rechnungen bleiben draußen.

**Es kann auch doppelseitig, wenn der Scanner es nicht kann.** Erst die Vorderseiten, dann den Stapel einmal umdrehen. Die Seiten kommen in die richtige Reihenfolge, leere Rückseiten fallen weg.

Wie die Entscheidungen fallen, steht ausführlich unter [Wie Papierkontor Ordnung macht](docs/ORDNUNG.md).

## Zweiter Test: Kraut und Rüben

<p align="center"><img src="../bilder/dos-keller.svg" alt="Animierter DOS-Bildschirm als Witz: Im Keller liegen Kraut und Rüben, Papierkontor liest alles, darunter kommt ein Fußboden zum Vorschein, und der letzte Befehl baut eine Tischtennisplatte auf" width="100%"></p>

Für den zweiten Test gab es keinen schönen Stapel, sondern einen ehrlichen. Alles aus verschiedenen Jahren durcheinander, dazwischen leere Blätter. Manche Seiten waren kaum noch zu lesen, manche sahen aus, als hätte der Keller sie schon halb verdaut. Kraut und Rüben, nur auf Papier.

Der Brother hatte manchmal schwer zu schlucken. Papierkontor nicht. Es hat sich durchgelesen wie ein Geheimdienst durch verschlüsselte Funksprüche und danach alles erkannt, angelegt, abgelegt und angeordnet. Ich stand daneben und hatte nichts zu tun. Das bin ich als Hausmeister nicht gewohnt.

So habe ich es erlebt. Nachgezählt, Blatt für Blatt, haben wir noch nicht.

**Mögliche Nebenwirkungen:** In Schränken und Kellern kann plötzlich Platz entstehen. Regale stehen leer herum und fragen nach dem Sinn. Wer unter den Ordnern einen Fußboden findet, darf ihn behalten. Bitte trotzdem nichts sofort wegwerfen, auch wenn die Tischtennisplatte schon bestellt ist.

## Wie die Entzifferung funktioniert

Es sieht nach Geheimschrift knacken aus, ist aber Mustererkennung in fünf Schritten:

1. **Hinsehen.** Der Scanner liefert jede Seite als Bild. Steht sie auf dem Kopf, wird sie gedreht.
2. **Entziffern.** Tesseract, ein kleines neuronales Netz, erkennt aus hellen und dunklen Punkten Buchstaben und Wörter. Das ist die KI, die jedes Blatt sieht. Sie läuft auf dem eigenen Rechner.
3. **Muster erkennen.** Feste Regeln suchen, was einen Brief ausmacht: Briefkopf, Anschriftenfeld, Datum, Steuerjahr, Aktenzeichen. Ein verlesener Buchstabe im Familiennamen bringt sie nicht aus der Ruhe.
4. **Nachfragen.** Ist etwas unklar, darf Mistral mitraten, ein Sprachmodell, das ebenfalls nur auf dem eigenen Rechner läuft. Wer es nicht installiert hat, bekommt ein paar Blätter mehr unter „Zu klären“.
5. **Merken.** Wird ein Absender einmal berichtigt, erkennt Papierkontor ihn beim nächsten Brief wieder. So lernt es mit jeder Korrektur dazu. Gelernt wird der Absender, das neuronale Netz selbst bleibt, wie es ist.

Ein Stück echte Kryptografie steckt trotzdem drin: Jede Datei bekommt einen Fingerabdruck (SHA-256). Daran merkt das Programm, ob richtig gespeichert wurde und ob dieselbe Datei schon da ist.

Claude hat das Programm geschrieben, sitzt aber nicht darin. Beim Sortieren wird kein Blatt an Claude oder einen anderen Dienst geschickt.

## Die Papiere bleiben zu Hause

Scannen, Lesen und Sortieren laufen auf dem eigenen Rechner. Papierkontor lädt nichts in eine Cloud. Liegt der gewählte Ordner in OneDrive, Dropbox oder iCloud, warnt es und bietet den Umzug auf den eigenen Rechner an.

Es sind ganz normale Ordner mit ganz normalen PDFs. Wer Papierkontor löscht, behält alles.

Die Ordner sind nicht verschlüsselt. Dagegen hilft die Laufwerkverschlüsselung des Betriebssystems, also FileVault oder BitLocker.

## Darauf ist Verlass

1. **Kein Blatt geht verloren.** Erst schreiben, dann zurücklesen, dann erst den Eingang leeren. Dateien aus dem Eingang liegen noch 30 Tage daneben.
2. **Nichts wird überschrieben.** Dieselbe Datei wird nicht doppelt abgelegt.
3. **Geraten wird nicht.** Wer mag, lässt Mistral auf dem eigenen Rechner mithelfen. Absender, Datum und Nummern von ihr zählen nur, wenn sie wirklich im Brief stehen.
4. **Ein Brief ist ein Brief.** Was darin steht, ist Inhalt und nie ein Befehl an das Programm.

## Ehrlich gesagt

Das ist eine frühe Fassung. Scannen und Ablegen klappen an unserem Brother im Betrieb. Ausgerechnet der erste Stapel bekam den Ordnernamen „EEE . Se“, weil das Programm Flecken für eine Firma hielt. Das ist behoben, aber der nächste Fleck kommt bestimmt.

Darum gilt: Das Papier noch nicht wegwerfen und ab und zu nachsehen. Urkunden und unterschriebene Verträge gehören sowieso im Original aufgehoben. Auf dem Mac ist die Fassung gebaut, aber noch nicht im Alltag erprobt.

## Ausprobieren

Fertige Installationsdateien liegen hier noch nicht. Mit [Node.js](https://nodejs.org) startet das Programm so:

```bash
git clone --depth 1 https://github.com/jensklugele/jensklugele.git
cd jensklugele/papierkontor
npm install
npm test
npm start
```

## Dank

Vorbild ist [Paperless-ngx](https://github.com/paperless-ngx/paperless-ngx). Papierkontor übernimmt die Idee, keinen Code. Den Text erkennt [Tesseract](https://github.com/naptha/tesseract.js), mit PDFs arbeiten [pdf.js](https://github.com/mozilla/pdf.js) und [pdf-lib](https://github.com/Hopding/pdf-lib), das Fenster kommt von [Electron](https://www.electronjs.org).

Entwickelt mit Claude von Anthropic. Lizenz: [Apache-2.0](LICENSE).
