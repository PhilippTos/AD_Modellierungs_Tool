# Architektur

AD-Mod ist eine Browser-Anwendung **ohne Build und ohne Server**: klassische Skripte, die auch per Doppelklick über `file://` laufen (ES-Module sind dort gesperrt). Für die Verteilung fasst `tools/build.py` alles zu einer HTML-Datei zusammen; die Quelle bleibt unverändert lauffähig.

## Überblick

```
app/index.html ── lädt in fester Reihenfolge ──▶ app/lib/*.js   Logik ohne DOM      → window.ADM.<modul>
                                               └▶ app/ui/*.js    Oberfläche          → window.ADM.app (+ ADM.app.state)
app/style.css   Gestaltung über Tokens (Farben je Modus, Skalen für Schrift, Radien, Ebenen)
```

- **`app/lib/`** – reine Logik ohne Zugriff auf das DOM, einzeln testbar (Node, `tests/unit`). Jedes Modul hängt sich an `window.ADM` (`ADM.core`, `ADM.schema`, …).
- **`app/ui/`** – die Oberfläche, aufgeteilt nach Bereichen. Alle Module teilen das Objekt `ADM.app`.
- **Datenformate** – Datenmodell: [DATENMODELL.md](DATENMODELL.md); Austausch mit dem Import-Werkzeug: [AUSTAUSCHFORMAT.md](AUSTAUSCHFORMAT.md); Begriffe und Gestaltung: [GLOSSAR.md](GLOSSAR.md).

## Logik (`app/lib`)

| Modul             | Aufgabe                                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| `core.js`         | fachliche Listen (Datentypen, Konformanz, Codesysteme …), Kardinalität, Bedingungssätze, Wertangaben, Obligation |
| `schema.js`       | Dateien und gespeicherte Stände prüfen, bereinigen und ins Datenmodell 2 umwandeln; `VERSION`                    |
| `diff.js`         | Änderungen zwischen zwei Ständen (neu, geändert, verschoben, entfernt)                                           |
| `outline.js`      | eingerückten Text (z. B. aus Word) in Einträge umwandeln                                                         |
| `fhir-ref.js`     | Referenzmodelle aus FHIR-Paketen (`package.tgz`) lesen                                                           |
| `fhir-export.js`  | FHIR Logical Model (StructureDefinition R4/R5) erzeugen                                                          |
| `doc-export.js`   | Dokumentation als HTML-Seite                                                                                     |
| `decor-export.js` | Ausschnitt einer ART-DECOR®-Projektdatei (DECOR-XML)                                                             |
| `store.js`        | Ablage in IndexedDB (aktueller Stand, Versionen, Sicherungen)                                                    |
| `catalog.js`      | Mapping-Kataloge anderer Systeme (z. B. xBDT): prüfen, suchen, Vorschläge, Mappings prüfen                       |

## Oberfläche (`app/ui`)

Die Module laden in dieser Reihenfolge (siehe `app/index.html`):

| #   | Modul                | Bereich                                                                                       |
| --- | -------------------- | --------------------------------------------------------------------------------------------- |
| 1   | `base.js`            | DOM-Hilfen (`$`, `$$`, `el`), Formen, SVG-Symbole (`icon`)                                    |
| 2   | `widgets.js`         | Meldungen (`toast`), Rückfragen (`ask`, `choose`), Formularfelder, `iconButton`, `openDialog` |
| 3   | `model.js`           | Einträge normalisieren und anlegen, Beispielmodell                                            |
| 4   | `block-library.js`   | allgemeine Bausteine                                                                          |
| 5   | `state.js`           | Oberflächenzustand, Speichern, Rückgängig, Schutz der Darstellung                             |
| 6   | `changes.js`         | Änderungen gegenüber ART-DECOR®, Herkunft                                                     |
| 7   | `view.js`            | Prüfregeln, Ansichten, `render`                                                               |
| 8   | `canvas.js`          | Fläche (Baum, Zoom, nur sichtbare Einträge im DOM), Schnellmenü                               |
| 9   | `editing.js`         | Bearbeiten, Kopieren, Einfügen                                                                |
| 10  | `valueset-editor.js` | ValueSet-Editor                                                                               |
| 11  | `block-bar.js`       | Ziehen und Ablegen, Bausteinleiste, eigene Bausteine                                          |
| 12  | `reference.js`       | Referenzmodell laden, übernehmen, abgleichen                                                  |
| 12a | `mappings.js`        | Mappings zu anderen Systemen: Kataloge, Prüfung, Mapping-Abdeckung                            |
| 13  | `list.js`            | Liste links, Seitenleisten                                                                    |
| 14  | `keyboard.js`        | Tastaturbedienung der Fläche                                                                  |
| 15  | `properties.js`      | Eigenschaften des ausgewählten Eintrags                                                       |
| 16  | `checks-panel.js`    | Prüfleiste und Änderungsliste                                                                 |
| 17  | `files.js`           | Export für ART-DECOR®, Speichern, Laden                                                       |
| 18  | `menu.js`            | Menüleiste, Versionen und Sicherungen                                                         |
| 19  | `exports.js`         | Dialoge für Dokumentation, FHIR, DECOR-XML; globale Tastenkürzel                              |
| 20  | `command-palette.js` | Befehlspalette (Strg+K)                                                                       |
| 21  | `help.js`            | Willkommensdialog, Über AD-Mod                                                                |
| 22  | `commands.js`        | **Befehlsliste** für Menü, Befehlspalette und Tastenhilfe                                     |
| 23  | `hover-card.js`      | Hover-Karte                                                                                   |
| 24  | `tabs.js`            | mehrere Tabs: nur einer bearbeitet                                                            |
| 25  | `main.js`            | Startzustand, `ADM.debug`, Start                                                              |

### Zusammenspiel der Module

Jedes Modul ist eine Funktion, die `ADM.app` erhält:

```js
(function (app) {
  "use strict";
  const state = app.state;                         // gemeinsamer, veränderlicher Zustand
  const { $, el, render, find } = app;              // Funktionen früherer Module
  Object.assign(app, { meineFunktion });            // eigene Funktionen für andere Module
  function meineFunktion() { … app.spaeteresModul(); … }   // spätere Module erst zur Laufzeit
})(ADM.app);
```

- **Funktionen früherer Module** werden am Anfang per Destrukturierung übernommen; **spätere** ruft ein Modul zur Laufzeit als `app.<name>()` auf (z. B. ruft `state.js` nach einer Änderung `app.render()`). So ist an jeder Stelle sichtbar, in welche Richtung eine Abhängigkeit geht.
- **Funktionsdeklarationen** werden am Modulanfang exportiert (sie sind gehoben), **Konstanten** am Modulende.
- **Gemeinsamer Zustand** liegt nur in `ADM.app.state`: das Modell (`model`), Auswahl (`sel`, `multi`), Rückgängig-Stapel (`hist`, `fut`), Ausgangsstand (`baseline`), Änderungen (`DIFF`), Referenzmodell (`REF`) usw. Die Oberflächeneinstellungen stehen im Objekt `ui` (`state.js`).
- **Beim Laden** legt ein Modul nur Funktionen, Konstanten und Ereignis-Handler an; der eigentliche Start (gespeicherten Stand laden, erstes `render`) geschieht in `main.js`, wenn alle Module geladen sind.

### Ablauf einer Änderung

1. Ein Bedienelement ruft eine Funktion, die das Modell über `change(() => …)` (`state.js`) ändert.
2. `change` legt den alten Stand auf den Rückgängig-Stapel, führt die Änderung aus und ruft `render()`.
3. `render` (`view.js`) berechnet Prüfung, Änderungen und Herkunft und zeichnet Fläche, Liste, Eigenschaften und Prüfleiste neu – die Fläche nur für sichtbare und veränderte Einträge.
4. Scheitert die Darstellung, nimmt `guard` die letzte Änderung zurück, statt die Anwendung lahmzulegen.
5. `save()` speichert verzögert in localStorage und IndexedDB; ein zweiter Tab erkennt das und zeigt nur an.

### Befehle

Alle Befehle stehen einmal in `commands.js` (`COMMANDS`): ID, Bezeichnung, Gruppe, Tastenkürzel, Suchwörter, Verfügbarkeit (`when`), Häkchen (`checked`) und Aktion (`run`). Das Menü im HTML gibt nur Reihenfolge und Gruppierung vor (`<button class="mi" data-cmd="…">`); Text, Kürzel und Häkchen werden daraus gefüllt. Befehlspalette und Tastenhilfe lesen dieselbe Liste. Ausgeführt wird über `app.runCommand(id)`.

### Dialoge, Knöpfe, Symbole

Dialoge öffnen immer über `openDialog` (`widgets.js`): einheitlicher Kopf mit Schließen-Knopf, Fokus, Rückkehr zum Auslöser. Knöpfe in fünf Arten, Symbole aus `icon(name)` – Einzelheiten in [GLOSSAR.md](GLOSSAR.md).

## Prüfung und Werkzeuge

| Befehl              | Was geprüft wird                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run lint`      | ESLint                                                                                         |
| `npm run typecheck` | `tsc --checkJs` über `app/lib` und `app/ui` mit den Typen aus `types/adm.d.ts`                 |
| `npm test`          | Modultests `tests/unit` (Logik, Schema, Exporte, Kontrast der Farb-Tokens)                     |
| `npm run test:ui`   | Oberflächentests `tests/ui` mit jsdom – je Ablauf eine Datei, jede öffnet die Anwendung frisch |
| `npm run test:dist` | dieselben Oberflächentests gegen die gebaute Einzeldatei                                       |
| `npm run check`     | alles zusammen (läuft auch in GitHub Actions)                                                  |

Tests greifen über `ADM.debug` (Modell, Zustand, Rückgängig, Dialoge) und `ADM.app` zu.

## Verteilung

- `tools/build.py` bettet Stylesheet, Skripte und Symbol in `dist/AD-Mod.html` ein und erzeugt das Paket `AD-Mod-<Version>.zip` mit Startdatei und Desktop-Verknüpfung (`tools/verteilung/`).
- `tools/freigeben.py` baut und testet aus dem Git-Tag und legt die Version auf einem gemeinsamen Laufwerk ab.
- GitHub Pages zeigt den Stand von `main` (`index.html` leitet nach `app/`).
