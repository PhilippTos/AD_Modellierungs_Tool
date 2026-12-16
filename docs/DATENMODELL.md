# Datenmodell

Wie AD-Mod ein Modell im Speicher und in Dateien darstellt (Datenmodell 2, Format `ad-mod-model-2`, ab 0.15). **Verbindlicher Vertrag ist das JSON Schema [`schema/ad-mod-model-2.schema.json`](schema/ad-mod-model-2.schema.json)**; die Tests prüfen gespeicherte Dateien dagegen. TypeScript-Beschreibung derselben Strukturen: [`types/adm.d.ts`](../types/adm.d.ts).

Die Austauschformate mit dem Import-Werkzeug (`ad-mod-1` mit `quelle`, `ad-modell-1/-2`) sind davon getrennt und bleiben bewusst stabil: [AUSTAUSCHFORMAT.md](AUSTAUSCHFORMAT.md).

## Modelldatei (`.admod.json`)

```json
{
  "format": "ad-mod-model-2",
  "tool": { "name": "AD-Mod", "version": "0.18.0" },
  "savedAt": "2026-12-15T10:00:00.000Z",
  "model": { "format": "ad-mod-model-2", "name": { "de": "…", "en": "…" }, "status": "draft", "target": { "project": "", "dataset": "" }, "nodes": [] },
  "basis": null
}
```

| Feld    | Inhalt                                                                                                                                                   |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `model` | das Modell: Name (zweisprachig), Status, Ziel in ART-DECOR® (`target.project` = Projektpräfix, `target.dataset` = Datensatz) und die Einträge (`nodes`)  |
| `basis` | Ausgangsstand aus ART-DECOR® (Grundlage der Änderungsansicht) – `{ quelle, geladenAm, nodes }` wie vom Import-Werkzeug geliefert, oder `null` ohne Bezug |
| `tool`  | erzeugendes Werkzeug und Version                                                                                                                         |

## Einträge (`nodes`)

Ein Eintrag ist eine **Gruppe** (`type: "group"`, hat `children`) oder ein **Element** (`type: "item"`, hat einen Datentyp). Alle Felder sind immer vorhanden; „keine Angabe“ ist `null` bzw. eine leere Liste.

| Feld          | Typ                                                      | Bedeutung                                                                                                                                 |
| ------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `id`          | Text                                                     | interne ID (eindeutig im Modell; nicht die ART-DECOR®-ID)                                                                                 |
| `type`        | `"group"` \| `"item"`                                    | Gruppe oder Element                                                                                                                       |
| `name`        | `{ de, en }`                                             | Name; die Kardinalität steht nicht im Namen (sie wird beim Export angehängt)                                                              |
| `desc`        | `{ de, en }`                                             | Beschreibung als Klartext                                                                                                                 |
| `min`, `max`  | Zahl \| `"*"` \| `null`                                  | Kardinalität; `null` = unbekannt (stand in ART-DECOR® nicht im Namen)                                                                     |
| `conf`        | `R` `M` `C` `O` `NP`                                     | Konformanz                                                                                                                                |
| `status`      | `draft` `new` `pending` `final` `deprecated`             | Status wie in ART-DECOR®                                                                                                                  |
| `dtype`       | Text \| `null`                                           | Datentyp (nur Elemente), z. B. `string`, `date`, `code`, `quantity`                                                                       |
| `vs`          | ValueSet \| `null`                                       | ValueSet: im Modell angelegt (`mode: "new"`, Konzepte und ganze Codesysteme) oder Verweis (`mode: "ref"`)                                 |
| `fixed`       | `{ code, system, display, value }` \| `null`             | fester Wert – kodiert oder als `value`                                                                                                    |
| `ta`          | Liste `{ code, system, display }`                        | Terminologie-Assoziationen                                                                                                                |
| `fhir`        | Text \| `null`                                           | FHIR-Mapping (Export als Eigenschaft `FHIR-Mapping-1`)                                                                                    |
| `props`       | Liste `{ name, value }`                                  | weitere Eigenschaften (u. a. Zuordnungen zum Referenzmodell)                                                                              |
| `condition`   | Bedingung \| `null`                                      | wirksam bei Konformanz C, siehe unten                                                                                                     |
| `obl`         | `{ prod, disp, proc, src }` \| `null`                    | Obligation: befüllen, anzeigen, verarbeiten (`SHALL` `SHOULD` `MAY` oder leer); `src` bestimmt den Eigenschaftsnamen `<src>-Obligation-1` |
| `cs`          | Liste von OIDs \| `null`                                 | vorgesehene Codesysteme                                                                                                                   |
| `constraints` | Wertangaben \| `null`                                    | siehe unten                                                                                                                               |
| `provenance`  | Herkunft \| `null`                                       | siehe unten; wird nicht nach ART-DECOR® exportiert                                                                                        |
| `ad`          | `{ id, effectiveDate, lastModifiedDate, statusCode, … }` | Bezug zum Konzept in ART-DECOR® (nur bei geladenen Einträgen), inkl. `conceptList` mit den echten IDs                                     |
| `choice`      | boolesch                                                 | Auswahlgruppe (nur Gruppen)                                                                                                               |
| `slicing`     | `{ discriminator, path, rules }` \| `null`               | Slice-Gruppe (nur Gruppen, ab 0.19), siehe unten; schließt `choice` aus                                                                   |
| `slice`       | `{ name, value }` \| `null`                              | Angaben als Slice, wenn die Elterngruppe eine Slice-Gruppe ist                                                                            |
| `children`    | Liste von Einträgen                                      | Unterelemente (nur Gruppen)                                                                                                               |

### Bedingung (`condition`)

```json
{ "rules": [{ "ref": "n12", "op": "equals", "value": "aktiv", "then": "R" }], "otherwise": "O", "text": "" }
```

`op`: `present` (angegeben), `absent` (nicht angegeben), `equals` (hat den Wert `value`); `then`: `R` `M` `NP`; `otherwise`: `O` oder `NP`. `ref` ist die interne ID des Bezugselements. Der Satz „Erforderlich, wenn …“ wird beim Export an die Beschreibung angehängt.

### Wertangaben (`constraints`)

```json
{ "minLength": 1, "maxLength": 45, "timePrecision": "YMD", "ranges": [{ "unit": "kg", "min": 0, "max": 500, "fractionDigits": 1 }], "defaultValue": "" }
```

Entspricht `valueDomain/property` in ART-DECOR®: je Eintrag in `ranges` eine `property` (Einheit, `minInclude`, `maxInclude`, `fractionDigits`); `timePrecision` ist `Y` … `YMDHMS`, optional mit `!` (genau). Welche Angaben zu welchem Datentyp passen, steht in `CONSTRAINT_KINDS`, die Regeln nach den [FHIR-Datentypen](https://build.fhir.org/datatypes.html) in `DT_RULES` (`app/lib/core.js`): Datum (FHIR `date`) nur Jahr, Monat oder Tag; Datum/Zeit (`dateTime`) mit Uhrzeit nur auf die Sekunde und mit Zeitzone; Zeichenkette höchstens 1 048 576 Zeichen; Anzahl (`Count`) ganzzahlig und ≥ 0; Dezimalzahl höchstens 17 Nachkommastellen; Dauer in UCUM-Zeiteinheiten; Währung (`Money`) mit ISO-4217-Code. Die Prüfung meldet Widersprüche und Abweichungen als Hinweis – ältere Angaben bleiben erhalten.

### Slices (`slicing`, `slice`)

Eine **Slice-Gruppe** steht für ein wiederholbares Element (z. B. einen Identifikator), das in benannte Teile zerlegt wird – wie Slicing in FHIR. Jedes Unterelement ist ein **Slice**.

```json
{
  "type": "group",
  "name": { "de": "Identifikator" },
  "max": "*",
  "slicing": { "discriminator": "value", "path": "system", "rules": "open" },
  "children": [{ "type": "item", "name": { "de": "Versichertennummer" }, "slice": { "name": "kvnr", "value": "http://fhir.de/sid/gkv/kvid-10" } }]
}
```

`discriminator`: `value`, `pattern`, `type`, `profile`, `exists`; `path`: Pfad des Diskriminators (z. B. `system`); `rules`: `open`, `closed`, `openAtEnd`. `slice.name` ist der `sliceName` (Buchstaben, Ziffern, `-`, `_`), `slice.value` der Unterscheidungswert am Diskriminator-Pfad. FHIR Logical Model: `slicing` am Element, Slices mit `sliceName` und eigener ID (`…identifier:kvnr`), der Unterscheidungswert als `fixed…`/`pattern…` am Diskriminator-Pfad. ART-DECOR® kennt in Datensätzen kein Slicing; dort stehen die Angaben als Eigenschaften `FHIR-Slicing-1` und `FHIR-Slice-1` und werden beim Laden wieder zu Slicing-Angaben.

### Herkunft (`provenance`)

```json
{ "kind": "reference", "source": "EHDS 1.0.0", "key": "…", "at": "2026-12-15T10:00:00Z", "snapshot": { … }, "textSnapshot": { … }, "childCount": 3 }
```

`kind`: `reference` (aus einem Referenzmodell übernommen) oder `block` (als Baustein eingefügt). `snapshot`/`textSnapshot` halten die fachlichen bzw. Text-Felder beim Übernehmen fest; daraus zeigt die Ansicht „Herkunft“, ob ein Eintrag 1:1 übernommen oder verändert ist. Einträge aus einem geladenen ART-DECOR®-Datensatz brauchen keine `provenance` – sie werden mit `basis` verglichen.

## Mappings zu anderen Systemen

Mappings z. B. zu xBDT stehen wie die Zuordnungen zu Referenzmodellen in `props`: `xBDT-Mapping-1` (eine oder mehrere Feldkennungen, mit Komma getrennt) und optional `xBDT-Mapping-Kommentar-1`. Das Datenmodell braucht dafür kein eigenes Feld; Hilfen in `app/lib/core.js` (`mapGet`, `mapSet`, `mappingsOf`, `MAP_SYSTEMS`).

### Mapping-Kataloge (`ad-mod-catalog-1`)

Für Vorschläge und Prüfung lädt AD-Mod einen Katalog des Zielsystems (_Datei › Mapping-Katalog laden_); er liegt in der Browser-Datenbank (`kv` → `catalogs`). Kataloge stammen meist aus urheberrechtlich geschützten Beschreibungen und gehören deshalb nicht ins Repo.

```json
{
  "format": "ad-mod-catalog-1",
  "system": "xBDT",
  "propertyPrefix": "xBDT",
  "version": "2.9-25/03",
  "source": { "title": "…", "edition": "…", "publisher": "…", "copyright": "…", "sha256": "…" },
  "entries": [
    {
      "code": "6200",
      "display": "Diagnosendatum",
      "alternativeNames": ["Datum"],
      "type": "d",
      "typeText": "Datum",
      "length": "8",
      "uses": [
        {
          "satzart": "0085 / „term“ Terminkalender",
          "satzartCodes": ["0085"],
          "occurrence": "n",
          "obligation": "M",
          "name": "Datum",
          "type": "d",
          "length": "8"
        }
      ]
    }
  ]
}
```

`propertyPrefix` bestimmt den Eigenschaftsnamen (`<propertyPrefix>-Mapping-1`); ein Katalog mit neuem Kürzel macht das System als Mapping-Ziel verfügbar. `uses` beschreibt die Verwendung je Satzart (bzw. Kontext) – Bezeichnung, Typ und Länge können dort abweichen. Prüfung und Vorschläge: `app/lib/catalog.js`.

## Oberflächenzustand (nicht Teil des Modells)

Ansicht, Zoom, Spaltenbreiten, offene Abschnitte und **aufgeklappte Gruppen** (`openGroups`) gehören zum Oberflächenzustand (`ADM.app.state` bzw. `ui` in `app/ui/state.js`) und werden getrennt vom Modell gespeichert. Schlüssel: `viewMode`, `listWidth`, `propsWidth`, `provFilter` usw. Ältere Schlüssel (bis 0.15: `vm`, `lw`, `pw` …) werden beim Laden umgewandelt.

## Ablage im Browser

| Ort                | Schlüssel bzw. Speicher | Inhalt                                                                       |
| ------------------ | ----------------------- | ---------------------------------------------------------------------------- |
| localStorage       | `ad-mod-state`          | aktueller Stand (Modell und Oberflächenzustand) – schneller Zwischenspeicher |
|                    | `ad-mod-basis`          | Ausgangsstand aus ART-DECOR®                                                 |
|                    | `ad-mod-owner`          | welcher Tab bearbeiten darf                                                  |
|                    | `ad-mod-blocks`         | eigene Bausteine                                                             |
|                    | `ad-mod-ref`            | Referenzmodell (wird in die Datenbank verschoben)                            |
|                    | `ad-mod-welcome-seen`   | Willkommensdialog gesehen                                                    |
| IndexedDB `ad-mod` | `kv`                    | aktueller Stand, Referenzmodell, Mapping-Kataloge                            |
|                    | `versions`              | gespeicherte Versionen mit Inhalt                                            |
|                    | `backups`               | automatische Sicherungen                                                     |

Frühere Schlüssel (bis 0.14: `ad-mod-entwurf-3` usw.) werden einmalig übernommen (`LEGACY_KEYS` in `app/ui/state.js`).

## Weitere Formate

| Format               | Verwendung                                                |
| -------------------- | --------------------------------------------------------- |
| `ad-mod-blocks-1`    | Datei mit eigenen Bausteinen (`{ format, tool, blocks }`) |
| `ad-mod-clipboard-1` | Zwischenablage zwischen Modellen (Strg+C / Strg+V)        |

## Laden und Umwandeln

Jede Datei und jeder gespeicherte Stand läuft vor der Übernahme durch `ADM.schema` (`app/lib/schema.js`):

- **nicht lesbar** (kein JSON, `nodes` keine Liste, Eintrag kein Objekt, zu tief verschachtelt, neueres Format wie `ad-mod-model-3`) ⇒ nichts wird geladen, Meldung mit Fundstelle;
- **bereinigbar** (Zahl statt Text, leere Einträge in Listen, doppelte IDs …) ⇒ die Bereinigungen werden vor dem Laden aufgelistet und erst nach Bestätigung übernommen;
- **älteres Format** (`ad-mod-1`, bis 0.14) ⇒ wird umgewandelt: `cond` → `condition` (Operatoren `da`/`fehlt`/`wert` → `present`/`absent`/`equals`), `herkunft` (Abdruck als JSON-Text) → `provenance`, `ziel` → `target`, `werkzeug`/`gespeichert` → `tool`/`savedAt`, `open` → Oberflächenzustand; ebenso Bausteindateien (`ad-mod-bausteine-1`) und Zwischenablage (`ad-mod-clip-1`);
- eine Exportdatei (`ad-modell-*`) oder Bausteindatei wird als solche erkannt und abgewiesen.
