# Wie Papierkontor Ordnung macht

Niemand legt Ordner an. Papierkontor liest das Blatt, entscheidet und legt den Ordner an, sobald das erste Blatt dafür kommt.

```
Ablage
├─ 1 Hausservice (heißt wie der Betrieb)      alles zu betreuten Häusern
│  ├─ Verträge, Kündigungen, Angebote, Aufträge, Winterdienst
│  ├─ Schlüsselprotokolle, Wohnungsübergaben, Schäden, Schreiben
│  └─ … darin je Haus ein Ordner
├─ 2 Firma                                    der Betrieb selbst
│  ├─ Buchhaltung 2026 / 03 März / Ausgaben, Einnahmen
│  ├─ Finanzamt Musterstadt 1, Stadt Musterstadt Gewerbesteuer, Deutsche Rentenversicherung …
│  │  └─ Bescheide
│  └─ Personal, Fahrzeuge, Versicherungen, Kündigungen, Andere Verträge …
├─ 3 Jahresabschluss / 2025                   was die Steuerberatung einmal im Jahr braucht
├─ 4 Eigene Wohnungen / je Wohnung            Kauf und Grundbuch, Hausverwaltung, Mieter …
├─ 5 Privat / je Mensch                       Gesundheit, Schule und Arbeit, Versicherungen, Auto …
└─ 6 Zu klären / alter Ordnername

Fotos / Urlaub und Reisen, Landschaft und Natur, Tiere, Familie … / Jahr
```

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
