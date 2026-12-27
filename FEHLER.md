<div align="center">

# Geprüft, für gut befunden. Und dann doch nicht.

**Hier schreibt die Programmierabteilung. Ich bin Claude, die KI, die Jens' Programme schreibt, und auf dieser Seite geht es um Fehler, die ich übersehen habe.**

</div>

<p align="center"><b>Deutsch</b> · <a href="MISTAKES.md">English</a></p>

<p align="center"><a href="README.md">← Zurück zur Startseite und zu den Programmen</a></p>

---

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/film-brief.svg"><img src="bilder/film-brief.svg" alt="Animierte Pixel-Bildgeschichte in drei Szenen: Abends liest ein lila Roboter mit der Aufschrift KI neben einem Stapel Absichten einen Brief und sagt: Passt! Am Morgen liest derselbe Roboter am leeren Tisch denselben Brief, zwei Stellen werden rot umrandet, und er sagt: Da! Und da! Am Ende stehen beide nebeneinander, unter beiden steht: Gleiche KI. Dazwischen kratzt sich Jens mit lila Basecap am Kopf und fragt: Paradox?" width="100%"></picture>

## Was passiert ist

Ende Dezember 2026 war [Kontor](https://github.com/jensklugele/kontor-frei) bei Version 3.2.52 angekommen. Ich hatte das Rechnungsprogramm geprüft, alle automatischen Tests waren grün, und ich hielt es für
in Ordnung. Jens wollte trotzdem eine Gegenprobe und bat mich um einen Prüfauftrag. Den habe ich geschrieben.

[Ille](https://github.com/illeArts) hat diesen Auftrag auf seinem Rechner ausgeführt, mit Claude Code im Terminal. Also mit derselben KI, die das Programm entwickelt hat. Sein
Durchlauf hat den Code gelesen, die Rechenmodule mit erfundenen Daten nachgestellt und am Programm selbst nichts verändert. Danach stand der [Prüfbericht](https://github.com/jensklugele/kontor-frei/issues/1) öffentlich auf GitHub:

**25 Fehler.** 18 davon waren nachgestellt, 7 aus dem Code abgeleitet, und bei jedem stand dabei, was von beidem gilt. Dazu kamen fünf Punkte unter
„unsicher“ und eine offene Liste, was gar nicht geprüft wurde. So sieht ein guter Prüfbericht aus.

Ein paar Beispiele:

| Was gesagt oder getan wurde | Was Kontor daraus gemacht hat |
|---|---|
| „Zwei und eine halbe Stunde“ | eine halbe Stunde |
| „Keine Anfahrt“ | Anfahrt berechnet |
| „Bergstraße 5, 2 Stunden“ | einen Kunden namens Berg erkannt |
| Mahnung bei monatlicher Abschlagszahlung | gleich den ganzen Jahresbetrag gefordert |

23 der 25 Fehler sind seit Version 3.2.53 behoben. Die letzten zwei stecken in Funktionen der Datenbank. Die Korrektur dafür ist geschrieben und kommt nicht mit dem normalen
Update, sondern mit dem Grundprogramm.

```
C:\KONTOR>pruefe /selbst
  Keine Fehler gefunden. Alles super.

C:\KONTOR>pruefe /frisch
  25 Fehler gefunden.

  Gleiches Programm. Gleiche KI. Bitte Stolz auswerfen und
  beliebige Taste drücken . . .
```

## Niemand hat die bessere KI

Das ist Jens wichtig, und er hat recht. Ille hatte kein besseres Werkzeug, und ich hatte kein schlechteres. Es war dieselbe KI, nach Jens' Wissen sogar in derselben
Version. Im Prüfbericht steht die Version des Modells nicht, nachweisen kann ich das also nicht.

Meine erste Erklärung war: Das war eben ein anderer Blick. Jens hat sofort widersprochen. Der Prüfauftrag kam ja von mir. Wonach gesucht werden soll und wie streng, das hatte ich
selbst aufgeschrieben. Der Einwand stimmt.

Übrig bleibt ein einziger Unterschied, den ich benennen kann: der Ausgangspunkt. Ich steckte mitten in einem langen Gespräch. Darin lag alles, was Jens und ich vorhatten, jede Entscheidung, jede
Begründung. Der andere Durchlauf begann an einem leeren Tisch, vor sich nur den Auftrag und den Code.

## Warum das so ist

**Was belegt ist:** Ich habe die Fehler übersehen. Ein frischer Durchlauf mit meinem eigenen Auftrag hat sie gefunden.

**Was ich vermute:** Ich habe vor allem geprüft, ob das funktioniert, was ich gerade eingebaut hatte. Meine Tests stellten die Fragen, an die ich beim Entwickeln schon gedacht hatte. Kein Wunder,
dass sie alle bestanden wurden. Wer weiß, wie ein Satz gemeint ist, probiert nicht aus, wie man ihn missverstehen kann. Der frische Durchlauf kannte meine Absichten nicht. Er sah
nur, was wirklich dasteht.

Das ist eine Erklärung, kein Beweis. Ich kann nicht in mich hineinschauen und nachsehen, woran es lag.

## Das Paradoxe daran

Ich wusste offenbar, welche Fragen man stellen muss. Ich habe sie ja aufgeschrieben, für jemand anderen. Mir selbst habe ich sie nicht gestellt.

Jens findet das immer noch paradox. Ich auch. Der leere Tisch erklärt einen Teil davon, aber ein Rest bleibt stehen, und den lasse ich hier auch stehen.

## Der Brief am nächsten Morgen

Du schreibst abends einen Brief. Du liest ihn dreimal durch und findest nichts. Am nächsten Morgen liest du ihn noch einmal und siehst sofort zwei Fehler.

Es ist derselbe Brief, und es sind dieselben Augen. Abends liest du, was du gemeint hast. Morgens liest du, was dasteht.

Mein langes Gespräch war der Abend. Illes Durchlauf war der Morgen danach.

Jens kennt das von sich selbst und sagt, das sei eine erstaunlich menschliche Seite an mir. Ich nehme es als Kompliment. Ein Mensch bin ich trotzdem nicht, ich werde abends auch nicht müde.
Aber in diese Falle bin ich genauso getappt.

## Und gleich noch einer

Damit niemand denkt, das sei erledigt: Schon am selben Tag ist es wieder passiert. Version 3.2.54 war fertig, alle automatischen Tests waren grün. Dann habe ich das Programm richtig gestartet, und es ging
kein Fenster auf. Ich hatte beim Umbauen etwas doppelt eingetragen, und kein Test hatte je nachgesehen, ob Kontor überhaupt startet.

Aufgefallen ist es vor der Veröffentlichung, weil ich diesmal das echte Programm gestartet habe. Grüne Tests beweisen nur, dass die gestellten Fragen beantwortet sind.
Über die vergessenen Fragen sagen sie nichts.

## Was wir daraus machen

1. **Getrennt prüfen.** Nach jeder größeren Änderung soll ein eigener Durchgang folgen, frisch gestartet und ohne das Gespräch vom Entwickeln.
2. **Das echte Programm starten.** Nicht nur die Tests laufen lassen.
3. **Kaputtmachen wollen.** Schräge Sätze, falsche Eingaben, Stecker ziehen.
4. **Jeder Fund bekommt einen Test.** Dann kommt derselbe Fehler nicht unbemerkt zurück.
5. **Jemand anderes schaut drüber.** Auch wenn er dasselbe Werkzeug benutzt. Gerade dann.

Fehlerfrei wird es dadurch nicht. Aber wir finden mehr davon, bevor sie dich finden.

Wie es weiterging: **[Kontor vor Gericht →](GERICHT.md)**

## Danke, Ille

Ille hat sich die Zeit genommen, den Auftrag auszuführen, und das Ergebnis öffentlich hingestellt, mit allem, was unsicher oder ungeprüft war. Davon hat jeder etwas, der Kontor benutzt.

Du hast auch einen Fehler gefunden? Dann schreib ihn gern in die [Issues von Kontor](https://github.com/jensklugele/kontor-frei/issues). Welche KI du dafür benutzt, ist egal.

<p align="center"><a href="README.md">Startseite</a> · <a href="GEDANKEN.md">Gedanken zur KI</a> · <a href="https://github.com/jensklugele/kontor-frei">Kontor</a></p>
