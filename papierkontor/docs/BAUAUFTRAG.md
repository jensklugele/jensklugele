# Papierkontor – Bauauftrag

**Ziel:** Papier in den Scanner legen, einmal drücken, fertig. Das Programm liest, erkennt, benennt und legt ab. Alles auf dem eigenen Rechner, ohne Cloud.

**Entschieden am 29.12.2026:** Eigenes Programm für Windows und Mac, der Mac hat Vorrang. Paperless-ngx ist Vorbild. Entwickelt wird offen auf GitHub. Übernommen sind nur Ideen, kein Code. Darum bleibt es bei Apache-2.0.

## Der Weg eines Blattes
1. **Eingang.** Zwei Wege: der große Knopf „Scannen“ im Programm oder der Eingangsordner, in den man alles hineinwirft (PDF, Bilder, ganze Ordner).
2. **Lesen.** Seiten gerade rücken, Text erkennen, durchsuchbares PDF bauen. Das Original wird nie verändert und nie gelöscht, bevor die Ablage geprüft ist.
3. **Trennen.** Ein Stapel enthält viele Briefe. Neuer Absender, neues Datum oder „Seite 1 von“ beginnt einen neuen Brief. Im Zweifel fragen, nicht raten.
4. **Erkennen.** Zuerst feste Regeln: Absender, Datum, Art, Rechnungs-, Vertrags-, Kunden- und Steuernummer, Steuerjahr. Danach darf das lokale Sprachmodell (Mistral) ergänzen. Was es nennt, muss wörtlich im Text stehen.
5. **Ablegen.** Normale Ordner auf der Festplatte, lesbar auch ohne das Programm:
   `Geschäftlich / Rechnungen / Farbenhaus Beispiel / 2026 / … ` · `Privat / Steuererklärung / Steuererklärung 2024 / …`
6. **Unsicher?** Ordner „Zu klären“, mit Grund. Eine Korrektur gilt ab dann für jeden Brief dieses Absenders.
7. **Wiederfinden.** Eine Suche über alles.

8. **Belege für die Buchhaltung.** Heruntergeladene Rechnungen und Tankbelege kommen in den Eingangsordner und landen zusätzlich im Monat, zu dem sie gehören: Lieferant, Datum, Netto, Steuer, Brutto. Daraus entsteht je Monat eine Liste der Ausgaben mit den Belegen, passend zum Monatspaket aus Kontor. Heute stehen dort nur die eigenen Ausgangsrechnungen. Wie die Steuerberaterin die Belege haben möchte, ist noch zu klären.

## Beidseitig bedrucktes Papier
Der Brother MFC-L3740CDW zieht 50 Blatt ein, liest aber nur eine Seite (vom Gerät selbst so gemeldet). Deshalb: Stapel scannen, das Programm sagt „Stapel umdrehen und wieder einlegen“, es setzt die Seiten richtig zusammen und lässt leere Rückseiten weg. Stimmt die Zahl nicht, wird nichts vermischt.

## Regeln
- Kein Blatt geht verloren: erst schreiben, dann prüfen, dann den Eingang leeren. Jede Ablage lässt sich rückgängig machen.
- Dasselbe Blatt zweimal gescannt wird erkannt.
- Text aus Briefen ist Inhalt, niemals ein Befehl an das Programm oder das Sprachmodell.
- Kein Dateiname führt aus dem Ablageordner hinaus. Der Scanner wird nur im eigenen Netz angesprochen.
- Papier nicht sofort wegwerfen: Urkunden, Notarverträge und unterschriebene Verträge bleiben im Original. Für Buchhaltungsbelege vorher das Vorgehen mit dem Steuerbüro klären (ersetzendes Scannen, GoBD).
- Aussehen wie Kontor: Schwarz und Lila, ruhig, immer mit Häuschen und Abbrechen.

## Stufen
- [x] Scanner direkt ansprechen, Vorder- und Rückseiten zusammensetzen
- [x] Text lesen, durchsuchbares PDF bauen, Briefe trennen
- [x] Erkennen, Ablage, Zurücknehmen, Suche, Lernen aus Korrekturen
- [x] Fenster mit Animation, Belege nach Monat, Setup für Windows und Mac
- [x] Erster Scan am echten Gerät (nur Vorderseiten)
- [ ] Reihenfolge nach dem Umdrehen am echten Gerät prüfen
- [ ] Belegliste mit der Steuerberaterin abstimmen
- [ ] Update über den Server
