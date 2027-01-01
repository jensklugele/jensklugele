# Wie Papierkontor Ordnung macht

Niemand legt Ordner an. Papierkontor liest das Blatt, entscheidet und legt den Ordner an, sobald das erste Blatt dafür kommt.

```
Ablage
├─ 1 Firma
│  ├─ Hausservice (heißt wie der Betrieb)
│  │  ├─ Gewerbe, Mitarbeiter, Verträge, Büro
│  │  └─ Objekte / je Haus / Verträge, Schlüsselprotokolle, Schäden …
│  ├─ Rechnungen / Ausgang und Eingang / Jahr / Monat
│  └─ Bank, Fahrzeuge, Versicherungen, Steuerberater und Finanzamt
├─ 2 Jahresabschluss / je Jahr
├─ 3 Privat
│  ├─ Familie / je Mensch / Gesundheit, Zeugnisse und Arbeit …
│  ├─ Immobilien / je Wohnung
│  └─ Bank und Kredite, Versicherungen, Rente, Ämter und Steuern, Fahrzeuge / je Mensch
├─ 4 Bilder / Privat, Hausmeister, Noch offen
└─ 5 Zu klären
```

Der Plan steht in `src/sortieren/baum.js`. Selbst angelegte Ordner bleiben, wie sie sind.

Eine Kündigung ist kein Vertrag, eine Rechnung ist eine Rechnung, und jedes Amt hat seinen eigenen Ordner. Welche Wörter wohin führen, steht in `src/sortieren/themen.js` und `src/sortieren/ordnung.js`.

## Rechner aufräumen

Papierkontor geht selbst durch die angekreuzten Laufwerke und Ordner. Es sucht PDF, Word-, Excel- und LibreOffice-Dateien, Bilder mit eindeutigem Namen (Scan, Beleg, Rechnung …) und auf Wunsch Fotos. Programme, Windows-Ordner, Sicherungen und Softwareprojekte lässt es liegen.

- **Originale werden nur gelesen.** Einsortiert werden Kopien. Ein ganzer Durchgang lässt sich mit einem Klick zurücknehmen, dabei verschwindet eine Kopie nur, wenn das Original noch unverändert da ist.
- **Beim Durchsuchen des ganzen Rechners** kommt nur mit, was eindeutig an euch gerichtet oder von euch ist. Der Rest steht mit Grund in einer Liste und lässt sich einzeln dazunehmen.
- **Bei selbst gewählten Ordnern** kommt alles mit. Was unklar ist, bleibt unter dem alten Ordnernamen zusammen.
- **Dubletten:** Dieselbe Datei wird nur einmal abgelegt. Gleicher Text in einer anderen Datei wird nur gemeldet, denn eine der beiden kann unterschrieben sein.
- **Gelöschtes** liegt im Papierkorb und wird übergangen, wenn es noch einmal auftaucht.

## Die Fragen, in dieser Reihenfolge

1. **Von wem?** Gelernter Absender, Notar bei Urkunden, sonst die Firma oder Behörde im Kopf, sonst die kleine Zeile über dem Anschriftenfeld. Buchstabensalat von Flecken und Stempeln ist kein Name.
2. **Für wen?** Das Anschriftenfeld zählt zuerst, danach „Patient“, „Versicherte“ und ähnliche Angaben. Wer den eigenen Nachnamen trägt, bekommt von selbst einen Ordner. Ein verlesener Buchstabe im Nachnamen ist erlaubt. Eine Firma mit demselben Namen ist kein Mensch.
3. **Privat oder geschäftlich?** Steuerart vor Firmenname, Firmenname vor Anschrift. Umsatz- und Gewerbesteuer und Jahresabschluss sind geschäftlich, Einkommensteuer, Krankenkasse und Arzt privat. Steht der Firmensitz im Anschriftenfeld, ist es geschäftlich, außer der Brief geht an jemand anderen aus der Familie. Belege ohne Empfänger, etwa Kassenbons, gelten als geschäftlich, wenn eine Firma eingetragen ist.
4. **Worum geht es?** Danach richtet sich der Unterordner.
5. **Welches Jahr?** Steuerunterlagen nach Steuerjahr, nicht nach Briefdatum. Steht keines da, wird gefragt.

Reicht das Lesbare nicht, geht das Blatt nach „Zu klären“. Geraten wird nicht. Private Rechnungen landen nicht im Monatspaket für die Buchhaltung.

## Wie Mistral gefragt wird

Mistral läuft über Ollama nur auf dem eigenen Rechner. Gefragt wird in zwei kurzen Schritten, weil kleine Modelle einen langen Auftrag schlecht behalten.

1. **Lesen.** Worum geht es, wer schreibt, was für ein Blatt ist es, zu welchem Bereich gehört es?
2. **Wählen.** Nur noch Themen aus diesem Bereich. Dazu muss Mistral die Stelle abschreiben, die es beweist. Steht sie nicht im Text, zählt die Antwort nur als Vorschlag.

Passt der Bereich nicht, darf es einmal aus allen Themen wählen. Was von Hand berichtigt wurde, bekommt es als Vorbild mit. Eigene Regeln, einen Satz je Zeile, stehen in den Einstellungen im Lernheft. Der ganze Auftrag steht in `src/sortieren/verstehen.js`.

## Abstimmung und Urteil

In der Nachtschicht lesen bis zu drei Modelle dieselben Blätter: Mistral, Qwen und Granite. Jede Antwort wird getrennt gemerkt.

1. **Einig oder Mehrheit.** Sagen mindestens zwei dasselbe, wird es ein Vorschlag, wenn mindestens einer die Stelle im Text zeigen kann.
2. **Einer allein.** Sein Vorschlag zählt nur, wenn er sich sicher ist, die Stelle im Text zeigt und keine feste Regel dagegensteht.
3. **Jeder etwas anderes.** Richterin Gemma liest das Blatt selbst und wählt unter den vorgeschlagenen Themen. Gegen eine feste Regel kommt auch sie nicht an.
4. **Der Mensch.** Umgeräumt wird erst nach „So machen“. „So lassen“ gilt für immer.

Was ein Mensch bestätigt oder geändert hat, wird nicht mehr zur Abstimmung gestellt. Die Regeln dazu stehen in `src/sortieren/demokratie.js` und `src/main/nachtschicht.js`.
