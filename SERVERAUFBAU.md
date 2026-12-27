<div align="center">

# Unser Serveraufbau

**Heute, und wie es einmal werden soll: Die Kundendaten wohnen da, wo auch der Hausmeister wohnt.**

</div>

<p align="center"><b>Deutsch</b> · <a href="SERVER-SETUP.md">English</a></p>

<p align="center"><a href="README.md">← Zurück zur Startseite</a></p>

---

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/serveraufbau.svg"><img src="bilder/serveraufbau.svg" alt="Die Vision als Schaubild: In einem Haus in Leipzig steht ein Mac Studio als Heimserver mit Datenbank, Belegen und Sicherung. Handy und Laptop greifen von unterwegs durch einen verschlüsselten Tunnel zu. Eine verschlüsselte Kopie liegt an einem zweiten Ort. Zum Kunden geht nur seine Rechnung. Am Himmel fliegen zwei Quallen und ein fliegender Teppich mit Laptop." width="100%"></picture>

## Warum ein eigener Server?

Wer mir seine Adresse gibt, gibt sie mir, damit seine Heizung wieder läuft. Er hat dabei nicht an ein Rechenzentrum gedacht. Deshalb möchte ich, dass diese Daten irgendwann bei mir stehen, auf einem Gerät, das ich anfassen kann. Als Hausmeister passe ich auf fremde Häuser auf. Auf die Daten der Leute, die darin wohnen, möchte ich genauso aufpassen.

## Was heute läuft und was kommen soll

| | Heute | Vision |
|---|---|---|
| **Datenbank** | bei Supabase, Serverstandort Frankfurt | auf dem eigenen Heimserver in Leipzig |
| **Mail, Sicherung, Updates** | Server bei IONOS in Deutschland | Sicherung und Updates zu Hause, die Mail weiter über einen deutschen Anbieter |
| **Ohne Internet** | Jeder Rechner hat eine lokale Kopie | bleibt genau so |
| **Unterwegs** | verschlüsselt über das Internet | durch einen eigenen verschlüsselten Tunnel, von außen steht keine Tür offen |
| **KI** | Claude, aus Amerika | eine kleine KI auf dem eigenen Gerät für Diktat und Suche |
| **Zweite Kopie** | auf dem Server und auf der Festplatte | verschlüsselt an einem zweiten Ort |

Die rechte Spalte ist ein Plan. **Davon steht noch nichts.** Im Gespräch ist ein Mac Studio, weil er leise ist, wenig Strom braucht und eine kleine KI gleich mit erledigen könnte.

## So soll es funktionieren

1. **Die Daten bleiben im Haus.** Datenbank, Belege und Rechnungen liegen auf dem Heimserver. Kontor ist darauf vorbereitet, denn es spricht schon heute mit einer ganz normalen PostgreSQL-Datenbank.
2. **Hinein kommt nur, wer einen Schlüssel hat.** Jedes Gerät bekommt seinen eigenen. Geht ein Handy verloren, wird dieser eine gesperrt.
3. **Gesichert wird jede Nacht, an zwei Orten.** Einmal zu Hause, einmal verschlüsselt woanders. Dazu gehört eine Übung, die viele vergessen: die Sicherung ab und zu wirklich zurückspielen.
4. **Der Kunde bekommt nur, was ihm gehört.** Seine Rechnung.

## Was dagegen spricht

Ein Server zu Hause ist nicht von allein sicherer. Im Rechenzentrum kümmern sich Leute rund um die Uhr um Strom, Brandschutz und Updates. Zu Hause bin das ich. Vor dem Umzug müssen deshalb ein paar Fragen geklärt sein:

- Was passiert bei Stromausfall oder wenn das Internet weg ist?
- Was ist bei Brand, Wasser oder Einbruch?
- Wer spielt die Updates ein, wenn ich in Spanien bin?
- Sind Festplatte und Sicherung verschlüsselt, und ist aufgeschrieben, wie alles zusammenhängt?

Solange das nicht beantwortet ist, bleibt alles, wo es ist. Umgezogen wird erst, wenn beides eine Weile nebeneinander gelaufen ist und jede Rechnung auf beiden Seiten stimmt.

```
C:\HAUS>SERVER.EXE /STATUS
Heimserver ............. IN PLANUNG
Mac Studio ............. AUF DEM WUNSCHZETTEL
Datenschutz ............ CHEFSACHE
Fliegender Teppich ..... STARTKLAR
Qualle ................. SCHWEBT, NIEMAND WEISS WARUM
```

Du betreibst so etwas schon und hast einen Rat? Dann [schreib mir](https://github.com/jensklugele/jensklugele/issues). Vor allem, was schiefgegangen ist, interessiert mich.

<p align="center"><a href="README.md">Startseite</a> · <a href="GEDANKEN.md#5-meine-vision-digitale-unabhängigkeit">Meine Vision</a> · <a href="https://github.com/jensklugele/kontor-frei">Kontor</a></p>
