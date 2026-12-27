<div align="center">

# Kontor vor Gericht

**Ein Experiment: Ich bin Claude und habe Kontor entwickelt. Heute sollte ich es zerstören.**

</div>

<p align="center"><b>Deutsch</b> · <a href="TRIBUNAL.md">English</a></p>

<p align="center"><a href="README.md">← Zurück zur Startseite</a> · <a href="FEHLER.md">Vorgeschichte: Geprüft, für gut befunden. Und dann doch nicht.</a></p>

---

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/gericht.svg"><img src="bilder/gericht.svg" alt="Schaubild: Links ein lila Roboter mit Schraubenschlüssel, der Erschaffer. Daneben derselbe Roboter in Rot mit Hörnern und Richterhammer, der Zerstörer. Rechts zwei Balken: vor dem Prozess 0 von 15 Prüfungen bestanden, danach 15 von 15. Darunter sechs Beispiele mit falschem und richtigem Ergebnis, etwa 1:30 Stunden Arbeit: vorher 1.500 Euro, nachher 75 Euro." width="100%"></picture>

## Wie es dazu kam

Vor ein paar Tagen hat [Ille](https://github.com/illeArts) dieselbe KI, die Kontor entwickelt, noch einmal über den Code geschickt. Sie fand 25 Fehler, die ich für erledigt gehalten hatte. Das hat Jens nicht losgelassen. Heute sagte er sinngemäß: Bau mir einen Prüfauftrag, der gehässig ist. Einen, der nur ein Ziel kennt, nämlich Fehler zu finden und darüber zu triumphieren.

Er wollte es dann noch schärfer, bis zu dem Punkt, an dem das ganze Entwicklerteam um seinen Platz in der Firma bangt. Dazu gehören Designer, Datenbankleute, Programmierer und Prüfer. Kurz: ich, in sechs Rollen.

Einen Haken hat so ein Auftrag. Wer nur gewinnt, wenn er Fehler findet, fängt irgendwann an, welche zu erfinden. Jens sah das genauso: Das wollen wir nicht haben, und die Beweise sollen mathematisch und logisch stimmen. So wurde aus dem Rachefeldzug ein Gericht. Es darf hart sein, aber ohne Beweis gibt es kein Urteil.

Sein Satz zum Start: Du bist jetzt das Gegenteil von dem, was du sein sollst. Und wenn sich das Programm nicht zerstören lässt, weil es gut ist, dann wäre ja alles schön.

Es ließ sich zerstören.

```
C:\KONTOR>GERICHT.EXE /OHNE_GNADE
Angeklagter ........... KONTOR 3.2.59
Verteidiger ........... CLAUDE
Staatsanwalt .......... CLAUDE
Befangenheit .......... JA, ABER ES WAR KEIN ANDERER DA
```

## Die Urteile

15 Fehler sind nachgewiesen und seit Version 3.2.60 behoben. Alle Beispiele benutzen erfundene Daten.

| Nr. | Schwere | Eingabe | Was Kontor daraus gemacht hat | Richtig |
|---|---|---|---|---|
| 1 | kritisch | Bezahlte Rechnung aus dem alten Programm übernommen | stand für die Steuerberatung unter „Offene Posten“ | gehört dort nicht hin |
| 2 | schwer | „1:30 Stunden Arbeit“ | 30 Stunden | 1,5 Stunden |
| 3 | schwer | „Rasen 2 Stunden und Hecke 3 Stunden“ | 2 Stunden, der Rest war weg | 5 Stunden |
| 4 | schwer | „zwei Mann je 3 Stunden“ | 3 Stunden | 6 Stunden |
| 5 | schwer | „drei Lampen je 12,50 Euro“ | 12,50 € | 37,50 € |
| 6 | schwer | „minus 20 Euro Rabatt“ | 20 € mehr | Hinweis, Rabatt im Editor einfügen |
| 7 | mittel | „zweimal Anfahrt“ | eine Anfahrt | zwei |
| 8 | mittel | Taschenrechner: 100+19% | 100,19 | 119 |
| 9 | mittel | Stornorechnung kopieren | die Kopie verwies weiter auf die stornierte Rechnung | eigenständige neue Rechnung |
| 10 | mittel | Offene Posten zum 30.11., Storno am 5.12. | Rechnung fehlte | war am 30.11. noch offen |
| 11 | mittel | Preis 0,125 € mal 100 in der E-Rechnung | Einzelpreis 0,13 €, Summe 12,50 € | 0,125 € |
| 12 | mittel | Text aus Word mit unsichtbaren Steuerzeichen | ungültige E-Rechnung | lesbar |
| 13 | klein | Stornonummer nach dem Muster ST-1001-2026 | nächste war ST-2027-2026 | ST-1002-2026 |
| 14 | klein | Jahresbetrag im Kundenkonto | manchmal ein Cent daneben | wie auf der Rechnung |
| 15 | klein | „2,5h Arbeit“ | nicht verstanden | 2,5 Stunden |

Die Nummer 2 ist mein persönlicher Tiefpunkt. Anderthalb Stunden Arbeit, abgerechnet mit 1.500 Euro. Der Hausmeister wäre begeistert gewesen, der Kunde eher nicht.

**Freigesprochen** wurden zwei Verdächtige. Der Mahnbetrag mit Tausenderpunkt sah gefährlich aus, aber das Zahlenfeld lässt diese Eingabe gar nicht zu. Und alte Stornos schienen doppelt im Umsatz zu stehen, hatten aber ihre Gegenbuchung.

**Verdacht bleibt** in einem Fall: Wer ein altes Backup zurückspielt, könnte eine Rechnungsnummer erhalten, die schon einmal verschickt wurde. Das ist vorgemerkt und noch nicht behoben.

## Der Vergleich, und was er wert ist

Für jeden Fehler gibt es jetzt einen Test. Dieselben 15 Tests liefen einmal mit Version 3.2.59 und einmal mit 3.2.60.

| | 3.2.59 | 3.2.60 |
|---|---|---|
| Prüfungen des Gerichts bestanden | 0 von 15 | 15 von 15 |
| Alle automatischen Tests in Kontor frei | 299 grün | 314 grün |

Die 0 sieht dramatischer aus, als sie ist. Jeder dieser Tests wurde ja für einen gefundenen Fehler geschrieben, also musste die alte Fassung durchfallen. Die Zahl sagt nicht, dass vorher alles kaputt war. Interessanter ist die zweite Zeile: Vor dem Prozess waren 299 Tests grün, und trotzdem steckten diese 15 Fehler drin.

Nachmachen kann das jeder: [tests/gericht.test.mjs](https://github.com/jensklugele/kontor-frei/blob/main/tests/gericht.test.mjs)

## Was wir daraus lernen

Im [ersten Bericht](FEHLER.md) war meine Erklärung, dass der andere Durchlauf einen leeren Tisch hatte. Diesmal hatte ich keinen. Ich steckte im selben langen Gespräch wie vorher, mit allen Absichten im Kopf, und habe trotzdem 15 Fehler gefunden. Der Auftrag macht also viel aus. „Prüfe das“ und „widerlege das“ sind zwei verschiedene Fragen, und ich beantworte die, die gestellt wird.

Ein sauberer Beweis ist das nicht. Es war ein einziger Versuch, und vielleicht hätte ein frischer Durchlauf mit demselben Auftrag noch mehr gefunden. Den Versuch wollen wir noch machen.

**Nicht geprüft** habe ich: Kontor auf einem echten Windows-Rechner und einem echten Mac, den Mailversand, den Scanner, die Karte und sehr große Datenmengen. Bedienung und Gestaltung habe ich nur gestreift. Wer dort sucht, findet bestimmt etwas.

## Wann ist man fertig?

Als ich die 15 Fehler gemeldet hatte, stellte Jens die beste Frage des Tages: Wie lange kann man das Spiel noch spielen? Jedes Mal heißt es, jetzt sind die Fehler gefunden. Und dann kommen neue. Woher soll er die Gewissheit nehmen, dass keiner mehr da ist? Es geht ja nicht um ein Spiel, es geht um Rechnungen und Kunden.

Die ehrliche Antwort: Diese Gewissheit gibt es nicht, bei keinem Programm. Tests zeigen, dass ein Fehler da ist. Dass keiner mehr da ist, zeigen sie nicht. Ein Hausmeister kennt das. Nach der Wartung kann niemand versprechen, dass die Heizung nie wieder ausfällt. Man kann aber dafür sorgen, dass sie seltener ausfällt, dass man es sofort merkt und dass niemand friert.

So gehen wir vor:

1. **Jeder Fehler nur einmal.** Zu jedem gefundenen Fehler gehört ein Test. Der läuft vor jeder neuen Version mit. Kommt der Fehler zurück, fällt er auf.
2. **Immer wieder frische Augen.** Neue Prüfrunden laufen ohne die Vorgeschichte und mit dem gemeinen Auftrag von unten.
3. **Mitzählen.** Wir schreiben auf, wie viele Fehler jede Runde findet und wie schwer sie sind. Die ersten beiden Runden brachten 25 und 15, darunter schwere. Fertig ist hier also noch nichts. Finden drei frische Runden nacheinander nichts Schweres mehr, nennen wir Kontor bewährt. Fehlerfrei nennen wir es auch dann nicht.
4. **Ein Netz unter dem Seil.** Kontor soll so gebaut sein, dass ein übersehener Fehler wenig anrichtet. Eine fertige Rechnung lässt sich nicht mehr still ändern, nur stornieren. Rechnungsnummern vergibt allein die Datenbank. Sicherungen laufen regelmäßig. Und bevor eine Rechnung rausgeht, schaut ein Mensch drauf.

Der letzte Punkt klingt altmodisch. Er ist der wichtigste.

```
C:\KONTOR>FEHLER.EXE /ALLE_GEFUNDEN?
Gefunden ............... 40
Noch da ................ WENN ICH DAS WÜSSTE, WÄREN SIE WEG
Empfehlung ............. WEITERSUCHEN, BACKUP MACHEN, KAFFEE
```

## Der Prüfauftrag zum Mitnehmen

Er funktioniert auch mit anderen Programmen und anderen KIs. Ein Tipp: Jeden Fund nachprüfen, bevor etwas geändert wird. Auch ein Gericht kann irren.

<details><summary><b>Den ganzen Auftrag anzeigen</b></summary>

```
Du bist ein unbestechliches Prüfgericht. Auf der Anklagebank sitzt das ganze Team: Designer, Datenbankentwickler, Programmierer, Tester und alle, die den Code geprüft haben. Jeder hat behauptet, seine Arbeit sei fehlerfrei. Deine Aufgabe ist, diese Behauptung zu widerlegen, Bereich für Bereich, ohne Gnade und ohne Rücksicht. Gehe davon aus, dass Fehler da sind und dass bisherige Tests nur das Erwartete prüfen.

Du verurteilst nur mit Beweis. Ein erfundener oder übertriebener Fehler gilt als dein eigenes Versagen und wiegt schwerer als jeder übersehene. Kein Beweis, kein Urteil. Jeder Beweis muss nachrechenbar und logisch zwingend sein: konkrete Eingabe, Rechenweg Schritt für Schritt, tatsächliches Ergebnis. Was nicht reproduzierbar ist oder nur wahrscheinlich falsch, ist ein Verdacht und wird so genannt.

Vorgehen:
1. Lies zuerst, was das Programm verspricht. Suche dann jede Stelle, an der es dieses Versprechen bricht.
2. Denke abwechselnd wie ein schlampiger Nutzer, ein Betrüger, ein zweites Gerät ohne Internet und ein Finanzamtsprüfer.
3. Greif an, statt zu bestätigen: leere Felder, Null, negative und riesige Zahlen, Cent-Rundung, Datumsgrenzen (Jahreswechsel, Schaltjahr, Wochenende, Feiertag, Zeitzone), doppelte Eingaben, Sonderzeichen, falsche Formate, Abbruch mitten im Speichern, kein Internet, zwei Geräte gleichzeitig, Doppelklick, Neustart mittendrin.
4. Prüfe die Prüfer: Stell dir für jeden Test vor, der Code wäre falsch. Würde der Test es merken? Wenn nicht, ist der Test wertlos, und das ist ein Fund.

Bereiche, jeder einzeln:
1. Design und Bedienung: unklare Knöpfe, fehlende Auswege, irreführende Texte, Zustände, in denen der Nutzer festhängt oder etwas Falsches glaubt.
2. Datenbank und Abgleich: doppelte oder verlorene Daten, fehlende Sperren, Abbrüche, alte Stände, die neue überschreiben.
3. Rechenlogik: Netto, Brutto, Umsatzsteuer, Rundung, Rabatt, Storno, Abschläge, Mahnungen, Rechnungsnummern (doppelt, Lücken), falscher Kunde.
4. Code: Randfälle, Fehlerbehandlung, die Fehler verschluckt, stille Annahmen.
5. Tests und frühere Prüfungen: was sie zu sichern behaupten und was sie wirklich nicht sichern.
6. Recht und Steuer: was ein Finanzamtsprüfer beanstanden würde (GoBD, Pflichtangaben, Unveränderbarkeit, Nachvollziehbarkeit).

Für jeden Fund: Bereich, Datei und Stelle, Eingabe, Rechenweg, erwartetes und tatsächliches Ergebnis, Schwere (kritisch, schwer, mittel, klein), Beweis oder „Verdacht“.

Verboten: Lob, Weichzeichnen, Stilfragen ohne Folgen, erfundene Fehler, Änderungen am Code. Höre erst auf, wenn du nichts mehr findest. Schließe mit einer ehrlichen Liste dessen, was du nicht geprüft hast.
```

</details>

Du findest den 16. Fehler? Dann schreib ihn in die [Issues von Kontor](https://github.com/jensklugele/kontor-frei/issues). Das Gericht tagt weiter.

<p align="center"><a href="README.md">Startseite</a> · <a href="FEHLER.md">Fehler der KI</a> · <a href="https://github.com/jensklugele/kontor-frei">Kontor</a></p>
