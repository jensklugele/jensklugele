<div align="center">

<img src="build/icon.png" width="120" alt="Zeichen von Papierkontor: Ein Blatt zerfällt an einer Lichtkante in Lichtpunkte">

# Papierkontor

**Papier rein, Ordnung raus.**

Stapel in den Scanner, ein Knopf, fertig. Den Rest macht das Programm, auf dem eigenen Rechner.<br><sub>Fassung 0.8.0 · frisch von der Werkbank · Open Source (Apache-2.0) · für Mac und Windows</sub>

</div>

<p align="center"><b>Deutsch</b> · <a href="README.en.md">English</a></p>

<p align="center"><a href="https://github.com/jensklugele/jensklugele">Startseite</a> · <a href="https://github.com/jensklugele/kontor-frei">Kontor</a> · <a href="https://github.com/jensklugele/postkontor">Postkontor</a> · <b>Papierkontor</b> · <a href="https://github.com/jensklugele/uebergabe-app">Übergabekontor</a></p>

---

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="../bilder/papierkontor-start-de.jpg"><img src="../bilder/papierkontor-film-de.webp" alt="Rundgang durch Papierkontor: Ein Klick auf Scannen, Blätter zerfallen in Lichtpunkte und landen in Ordnern, danach die Liste der abgelegten Briefe, der gewachsene Ordnerbaum mit Geschäftlich und Privat, die Belege nach Monat und die Suche" width="100%"></picture></p>
<p align="center"><sub>Ein Rundgang in knapp vierzig Sekunden (<a href="../bilder/papierkontor-film-de.mp4">als Video in voller Schärfe</a>). Alle Briefe und Namen sind erfunden, einsortiert hat sie die echte Erkennung. Das Scannen ist für den Film nachgestellt und verkürzt, der Ordnerbaum ist für den Film gezeichnet. Der Film zeigt noch die Fassung 0.2.1.</sub></p>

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
├─ 1 Firma
│  ├─ Hausservice / Objekte / Lindenstraße 5 / Verträge
│  ├─ Rechnungen / Eingang / 2026 / 03 März
│  └─ Bank, Fahrzeuge, Versicherungen, Steuerberater und Finanzamt
├─ 2 Jahresabschluss / 2025
├─ 3 Privat
│  ├─ Familie / Lena Muster / Gesundheit
│  ├─ Immobilien / Rosenweg 5
│  └─ Rente / Lena Muster
├─ 4 Bilder / Privat, Hausmeister
└─ 5 Zu klären
```

**Es gibt zu, wenn es etwas nicht weiß.** Unsichere Blätter landen unter „Zu klären“, mit dem Grund daneben. Einmal den Absender eintragen, dann kennt ihn das Programm.

**Es sammelt die Belege.** Rechnungen und Quittungen stehen nach Monat zusammen, mit Lieferant, Datum und Betrag, dazu eine Liste für die Buchhaltung. Private Rechnungen bleiben draußen.

**Es kann auch doppelseitig, wenn der Scanner es nicht kann.** Erst die Vorderseiten, dann den Stapel einmal umdrehen. Die Seiten kommen in die richtige Reihenfolge, leere Rückseiten fallen weg.

Wie die Entscheidungen fallen, steht ausführlich unter [Wie Papierkontor Ordnung macht](docs/ORDNUNG.md).

## Neu in 0.8: Vier Köpfe, eine Ablage

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="../bilder/papierkontor-demokratie-de.jpg"><img src="../bilder/papierkontor-demokratie-de.webp" alt="Film: Das Papiermonster frisst einen Stapel, feste Regeln lesen den Brief, drei KIs stimmen ab, Richterin Gemma entscheidet den Streit, ein Mensch sagt Ja, dann wachsen die Ordner und die Suche findet das Blatt" width="100%"></picture></p>
<p align="center"><sub>Gut eine Minute, die zeigt, wie Ordnung entsteht (<a href="../bilder/papierkontor-demokratie-de.mp4">als Video in voller Schärfe</a>). Der Film ist gezeichnet, Briefe und Namen sind erfunden, die Stimmen sind ein Beispiel. Echt sind die Zahlen am Schluss.</sub></p>

### Eine kleine Geschichte vom Papier

Am Anfang war der Keller. Darin standen Ordner, und in den Ordnern stand, was man sofort findet, solange man es nicht braucht.

In Fassung 0.2 kam der erste Stapel dran. Der erste Ordner hieß „EEE . Se“. Das war keine Firma, das war ein Fleck. In 0.3 wurde die Festplatte aufgeräumt, in 0.6 zog das Papiermonster ein, und weil es nicht gern allein ist, brachte es den Professor mit.

Dann wurde es in der Werkstatt laut. Monsieur Mistral war sich sicher. Meister Qwen war sich auch sicher, nur anders. Sheriff Granite schob den Hut zurück und sagte etwas Drittes. Da haben wir ein Gericht gebaut. Seitdem gibt es Richterin Gemma, und im Papierkontor herrscht Demokratie.

Jeder hat inzwischen sein eigenes Haus am unteren Bildschirmrand. Wer arbeitet, kommt aus der Tür und hüpft. Das Papier kommt nicht mehr heraus. Es wurde gefressen, und so soll es bleiben.

```text
C:\>ABSTIMMUNG.EXE
 MISTRAL : Rente
 QWEN    : Bank
 GRANITE : Steuer

 RUHE IM SAAL!
 Das Gericht zieht sich zur Beratung zurück _
```

### Wer entscheidet was?

| Wer | Was er tut | Was er nicht darf |
| --- | --- | --- |
| **Die festen Regeln** | Lesen zuerst: von wem, für wen, wann, worum geht es. Was eindeutig ist, bekommt sofort seinen Platz. | Raten. Unklares geht nach „Zu klären“. |
| **Monsieur Mistral, Meister Qwen, Sheriff Granite** | Gehen nachts die Ablage durch. Jeder liest für sich und hat eine Stimme. Sagen zwei dasselbe, wird daraus ein Vorschlag. | Etwas umräumen. |
| **Richterin Gemma** | Wird gerufen, wenn jeder etwas anderes sagt. Sie liest das Blatt selbst und wählt unter den vorgeschlagenen Plätzen. | Eine vierte Meinung erfinden. |
| **Der Mensch** | Sieht morgens die Vorschläge und sagt „So machen“ oder „So lassen“. | Nichts. Er hat das letzte Wort. |

Ist nur eine KI anderer Meinung, reicht das nicht. Dann muss sie sich sicher sein und die Stelle im Brief zeigen. Gegen eine feste Regel braucht es mindestens zwei. Und was ein Mensch einmal entschieden hat, rührt keiner mehr an.

Alle vier laufen auf dem eigenen Rechner. Kein Papier geht dafür ins Internet.

### Wie daraus Ordnung wird

Es gibt jetzt einen festen Plan mit fünf Bereichen, und ein Ordner entsteht erst, wenn das erste Blatt dafür da ist. Gleiches liegt immer am gleichen Platz. Eine Rente liegt bei den Renten, darunter steht der Name.

Wer etwas sucht, fragt „Wo finde ich“, zum Beispiel Zeugnisse oder die Rente von Lena. Dazu gibt es ein Inhaltsverzeichnis von A bis Z. Was Wort für Wort doppelt ist, zeigt eine eigene Seite. Und wer ganz neu sortieren will, setzt alles auf Null. Das geht nur mit der PIN vom Tresor, und kein Papier geht dabei verloren.

### Was hat es bisher gebracht?

Ein Programm verbraucht Strom und Rechenzeit. Lohnt sich das? Ein Zeitkonto läuft still mit. Hier der erste Zwischenstand von meinem eigenen Rechner, nach drei Tagen, mit 1.975 Papieren und 7.663 Seiten:

| | Von Hand (geschätzt) | Maschine |
| --- | --- | --- |
| **Zeit** | 99 Stunden | 16 Stunden (gemessen, mit allen Wiederholungen) |
| **Energie** | rund 10 Kilowattstunden | rund 2,9 Kilowattstunden (geschätzt) |
| **Kosten** | rund 3.160 Euro Arbeitszeit | rund 1,10 Euro Strom |

99 Stunden sind gut zwölf Arbeitstage. So viel Zeit hätte ich mit Blättern verbracht, oder ehrlicher: Ich hätte es nie gemacht, und das Papier stünde noch da. Der Maschine ist es egal, ob es Nacht ist. Sie arbeitet, während ich schlafe.

Mein Gedanke dazu: Arbeitskraft ist Zeit mal Energie, beim Menschen wie beim Chip. Der Chip nimmt mir nicht die Arbeit weg, er tauscht Strom gegen Stunden. Ob daraus wirklich Freizeit wird, entscheidet aber nicht der Chip. Wer die Stunden gleich wieder mit Arbeit füllt, hat nur schneller gearbeitet.

**So ist gerechnet:** von Hand 3 Minuten je Papier und 32 Euro je Stunde, für den Körper ein Faustwert von 100 Watt. Der Rechner zählt mit 150 Watt beim Lesen und 300 Watt, wenn eine KI arbeitet, dazu 37 Cent je Kilowattstunde. Gemessen ist nur die Maschinenzeit, der Rest sind Annahmen. **Nicht mitgerechnet** sind mein Nachsehen und Berichtigen, die Entwicklung und der Rechner selbst. Wie viel freie Zeit am Ende übrig bleibt, weiß ich deshalb noch nicht genau. Selbst wenn die Hälfte fürs Nachsehen draufgeht, wären es rund 49 Stunden.

## Seit 0.6: Zwei, die sich kümmern

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="../bilder/papierkontor-professor-de.jpg"><img src="../bilder/papierkontor-professor-de.webp" alt="Professor Wirrwarr, ein grüner Wuschel mit Monokel und roter Fliege, schlägt ein Buch mit der Aufschrift Große Ordnung auf und liest Zeile für Zeile" width="100%"></picture></p>

Bisher hatte das Programm einen Knopf. Jetzt hat es Personal.

**Das Papiermonster** wohnt auf der Startseite und frisst Ordner. Einfach hineinziehen, auch zehn auf einmal. Beim Arbeiten setzt es die Brille auf und liest in seinem Buch, darüber läuft ein Balken mit Anzahl und Restzeit. So sieht man auf einen Blick, ob sich etwas tut. Bekommt es länger nichts, wird es sauer.

<p align="center"><img src="../bilder/papierkontor-launen-de.jpg" alt="Drei Launen des lila Papiermonsters: hungrig mit roten Augen, lesend mit Brille und Buch, satt mit breitem Lachen" width="100%"></p>

**Professor Wirrwarr** ist für die schweren Fälle da. Ordner heißen bei mir gern „Neu“ oder „Wichtig 2“, und drin liegt etwas ganz anderes. Darum liest er erst alles, fasst nichts an und legt einen Plan vor. Wer einverstanden ist, übergibt den Plan dem Monster.

```text
C:\PAPIER> WECKE PROFESSOR
 Professor Wirrwarr ........ wach
 Monokel ................... geputzt
 Ordner „Wichtig 2“ ........ 41 Blatt, davon wichtig: 2

C:\PAPIER> _
```

**Mistral liest in zwei Schritten.** Auf meinem Rechner läuft ein kleines Sprachmodell mit. Ein langer Auftrag überfordert es, den Anfang hat es am Ende vergessen. Darum liest es jetzt erst nur, worum es geht. Danach wählt es aus einer kurzen Liste und muss die Stelle im Brief zeigen, die es beweist. Findet das Programm diese Stelle nicht im Text, bleibt es bei einem Vorschlag.

**Es lernt dazu.** Jede Berichtigung wird zum Vorbild für ähnliche Papiere. Dazu gibt es ein Lernheft in den Einstellungen. Da schreibt man Sätze hinein, wie man sie einem neuen Mitarbeiter sagen würde.

**Die Ablage ist neu geordnet.** Eine Kündigung ist kein Vertrag, eine Rechnung ist eine Rechnung, und jedes Amt bekommt seinen eigenen Ordner. Fotos sortieren sich nach Themen wie Urlaub, Landschaft oder Tiere. Post aus Spanien wird auf Wunsch ins Deutsche übersetzt, ebenfalls auf dem eigenen Rechner.

<p align="center"><img src="../bilder/papierkontor-ablage.jpg" alt="Die Ablage in Papierkontor mit fünf farbigen Ordnern: Hausservice, Firma, Eigene Wohnungen, Privat und Zu klären" width="100%"></p>
<p align="center"><sub>Die Ablage in Fassung 0.6 mit erfundenen Papieren. Seit 0.8 sind die Bereiche neu geordnet.</sub></p>

**Und nach Feierabend?** Rührt sich länger nichts, klettern die beiden als Bildschirmschoner heraus und treiben Unfug. Eine Bewegung mit der Maus, und alle tun so, als wäre nichts gewesen.

<p align="center"><img src="../bilder/papierkontor-feierabend.jpg" alt="Vier Szenen aus dem Bildschirmschoner: Tauziehen mit einem Papierstreifen, Papier spucken gegen Feuer, Professor in einen Ordner verzaubern, Wasser gegen Feuer" width="100%"></p>

## Seit 0.3: Es räumt den ganzen Rechner auf

Nach dem Keller kam die Festplatte dran, und da sah es nicht besser aus. Rechnungen im Download-Ordner, Mietverträge in drei Ordnern mit fast gleichem Namen, ein Darlehen neben den Urlaubsbildern. Alles anklicken? Dann hätte ich auch gleich weiter blättern können.

Jetzt geht Papierkontor selbst los. Es durchsucht die Laufwerke, findet PDF, Word- und Excel-Dateien, erkennt sie und legt Kopien in eine neue, ordentliche Struktur. Programme, Windows und Sicherungen lässt es in Ruhe. Fotos sortiert es auf Wunsch gleich mit.

```text
D:\> DIR /WO_IST_BLOSS
 Wohnung        <DIR>
 Wohnung neu    <DIR>
 Wohnung neu 2  <DIR>
 Neuer Ordner   <DIR>   leer, wie immer

D:\> PAPIERKONTOR /AUFRAEUMEN
 Originale ........ bleiben, wo sie sind
 Kopien ........... einsortiert
 Gefällt nicht? ... ein Klick, alles zurück
```

**Anschauen, dann entscheiden.** Die Originale werden nur gelesen. Passt das Ergebnis nicht, nimmt ein Knopf den ganzen Durchgang wieder zurück.

**Ganze Ordner auf einmal.** Wer will, wählt gleich mehrere Ordner aus oder zieht sie ins Fenster. Papierkontor arbeitet einen nach dem anderen ab, auch nebenher.

**Schubladen fürs ganze Leben.** Kfz-Steuer ist nicht Grundsteuer, ein Kredit kein Kontoauszug. Dazu kommen Versicherungen nach Sorte, Stadtkasse und Justizkasse, Mitgliedschaften, Einkäufe, Reisen, Erbschaften und sogar die Post aus Spanien. Jede Schublade hat ihr eigenes Zeichen.

**Löschen heißt weg.** Was im Papierkorb landet, wird übergangen, wenn es noch einmal auftaucht. Dubletten werden erkannt und gemeldet.

<p align="center"><img src="../bilder/papierkontor-ordner.png" alt="Lila Ordner mit eigenen Zeichen: Aktentasche für Geschäftlich, Haus für Privat, Schild für Versicherungen, Auto für Kfz, Stethoskop für Medizin, Sonne über dem Meer für Spanien und viele mehr" width="100%"></p>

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
4. **Nachfragen.** Ist etwas unklar, darf Mistral mitraten, ein Sprachmodell, das ebenfalls nur auf dem eigenen Rechner läuft. Seit 0.8 stimmen auf Wunsch auch Qwen und Granite mit ab. Wer es nicht installiert hat, bekommt ein paar Blätter mehr unter „Zu klären“.
5. **Merken.** Wird ein Absender einmal berichtigt, erkennt Papierkontor ihn beim nächsten Brief wieder. Auch ähnliche Papiere richten sich danach. Gelernt wird aus den Berichtigungen, die neuronalen Netze selbst bleiben, wie sie sind.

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

Das ist eine frühe Fassung. Inzwischen hat sie bei mir knapp 2.000 eigene Papiere sortiert. Dabei lag zuerst vieles falsch, und ich habe es ihr einzeln unter die Nase gehalten. Ein erster kleiner Vergleich mit sechs Blättern zeigt, warum wir abstimmen lassen: Mistral lag viermal von sechs richtig, Qwen und IBM je zweimal von fünf. Bei IBM haben wir danach einen Fehler behoben. Sechs Blätter sind allerdings viel zu wenig für ein Urteil. Richterin Gemma hat an echten Papieren noch gar nicht gearbeitet. Das Durchsuchen des ganzen Rechners ist bisher nur an erfundenen Ordnern geprüft. Scannen und Ablegen klappen an unserem Brother im Betrieb. Ausgerechnet der erste Stapel bekam den Ordnernamen „EEE . Se“, weil das Programm Flecken für eine Firma hielt. Das ist behoben, aber der nächste Fleck kommt bestimmt.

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

Wer Fotos nach Themen sortieren lassen will, holt einmal das Bildmodell dazu (rund 95 MB): `node tools/modell-holen.cjs`. Für die vier KIs braucht es [Ollama](https://ollama.com) auf demselben Rechner. Jede lässt sich einzeln dazunehmen oder weglassen. Beides ist freiwillig.

## Dank

Vorbild ist [Paperless-ngx](https://github.com/paperless-ngx/paperless-ngx). Papierkontor übernimmt die Idee, keinen Code. Den Text erkennt [Tesseract](https://github.com/naptha/tesseract.js), mit PDFs arbeiten [pdf.js](https://github.com/mozilla/pdf.js) und [pdf-lib](https://github.com/Hopding/pdf-lib), das Fenster kommt von [Electron](https://www.electronjs.org). Das Bildmodell heißt SigLIP. Lizenzen stehen in [FREMDES.md](docs/FREMDES.md).

Entwickelt mit Claude von Anthropic. Lizenz: [Apache-2.0](LICENSE).
