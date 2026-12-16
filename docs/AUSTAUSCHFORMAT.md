# Austauschformat AD-Mod ⇄ ART-DECOR®

AD-Mod spricht nicht selbst mit ART-DECOR®. Ein Import-Werkzeug (Browser-Erweiterung) liest und schreibt; beide tauschen **JSON-Dateien** aus:

| Richtung            | Datei                               | `format`                         |
| ------------------- | ----------------------------------- | -------------------------------- |
| ART-DECOR® → AD-Mod | Datensatz zum Bearbeiten            | `ad-mod-1` **mit** Feld `quelle` |
| AD-Mod → ART-DECOR® | neu entworfenes Modell              | `ad-modell-1`                    |
| AD-Mod → ART-DECOR® | Änderungen zu einem geladenen Stand | `ad-modell-2`                    |

Ein frei erfundenes Beispiel für die erste Richtung liegt in [`beispiel_import_export.json`](beispiel_import_export.json).

---

## 1. ART-DECOR® → AD-Mod (`ad-mod-1` mit `quelle`)

```json
{
  "format": "ad-mod-1",
  "quelle": {
    "werkzeug": "Import-Werkzeug 1.0",
    "server": "https://…",
    "projekt": "demo-",
    "datensatz": { "id": "2.999.1.1.1", "effectiveDate": "2026-01-15T00:00:00", "name": "…" },
    "geladenAm": "2026-12-11T15:00:00",
    "umfang": "struktur+terminologie",
    "hinweise": []
  },
  "name": { "de": "…", "en": "" },
  "ziel": { "projekt": "demo-", "datensatz": "…" },
  "nodes": [/* Knoten, siehe unten */]
}
```

- `umfang`: `struktur` (nur Baum) oder `struktur+terminologie` (zusätzlich Datentyp, ValueSet-Bezug, Assoziationen, Eigenschaften).
- `hinweise`: Texte, die AD-Mod nicht auswerten muss (z. B. „Terminologie nicht geladen“).

### Knoten

| Feld                          | Inhalt                                                                                                                                                                                    | Herkunft in ART-DECOR®                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `type`                        | `group` oder `item`                                                                                                                                                                       | `type` des Konzepts                                                           |
| `ad`                          | `{ id, effectiveDate, lastModifiedDate, statusCode }` – Pflicht; dazu optional `conceptList` (siehe unten) sowie `inherit`, `contains`, `iddisplay`, die unverändert durchgereicht werden | Konzept                                                                       |
| `name`                        | `{ de, en }` **ohne** Kardinalität                                                                                                                                                        | `name` (de-DE, en-US); `[min..max]` am Ende abgeschnitten                     |
| `min`, `max`                  | Zahl bzw. `"*"`; **`null`**, wenn keine Kardinalität im Namen stand                                                                                                                       | aus dem Namen                                                                 |
| `desc`                        | `{ de, en }` als **Klartext**, Absätze durch Leerzeile getrennt                                                                                                                           | `desc` (HTML → Text)                                                          |
| `status`                      | `draft`, `new`, `pending`, `final`, `deprecated`                                                                                                                                          | `statusCode` – Konzepte mit `cancelled`/`rejected` werden **nicht** übergeben |
| `dtype`                       | Datentyp, z. B. `code`, `string`, `date` (nur `item`)                                                                                                                                     | `valueDomain[0].type`                                                         |
| `vs`                          | `{ mode: "ref", ref: "<ValueSet-OID>", displayName: { de }, strength }` (nur `item`)                                                                                                      | ValueSet-Bezug des Konzepts                                                   |
| `fixed`                       | `{ code, system, display, value }` (optional)                                                                                                                                             | fester Wert, falls vorhanden                                                  |
| `ta`                          | `[{ code, system, display }]` – `system` als OID oder URL                                                                                                                                 | Terminologie-Assoziationen des Konzepts selbst                                |
| `fhir`                        | Wert der Eigenschaft `FHIR-Mapping-1`                                                                                                                                                     | `property`                                                                    |
| `obl` _(optional, ab 0.13.0)_ | `{ prod, disp, proc, src }` mit `SHALL`/`SHOULD`/`MAY` – alternativ genügt die Eigenschaft `<src>-Obligation-1` in `props`, AD-Mod erkennt sie                                            | `property`                                                                    |
| `props`                       | übrige Eigenschaften `[{ name, value }]`                                                                                                                                                  | `property`                                                                    |
| `children`                    | Unterknoten (nur `group`)                                                                                                                                                                 | Hierarchie                                                                    |

**Werteliste `ad.conceptList`** (ab AD-Mod 0.11.0, optional – nur bei Elementen, deren erstes `valueDomain` eine Werteliste hat)

```json
"conceptList": {
  "id": "<valueDomain/conceptList/@id>",
  "ref": null,
  "concepts": [ { "id": "<conceptList/concept/@id>", "name": "männlich", "codes": [ { "code": "male", "codeSystem": "…", "displayName": "Male" } ] } ]
}
```

| Feld       | Inhalt                                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `id`       | ID der Werteliste aus ART-DECOR®; `null`, wenn die Werteliste per `ref` auf eine andere verweist                               |
| `ref`      | `conceptList/@ref`, sonst `null`                                                                                               |
| `concepts` | Konzepte der Werteliste in Reihenfolge mit `id`, deutschem `name` und ihren Code-Assoziationen `codes`; ohne Terminologie `[]` |

Die IDs folgen keinem festen Muster (`<Konzept-ID>.0`, `.n` oder `.<Zeitstempel>.0`) und werden deshalb nie geraten. Bei mehreren Wertelisten wird nur die erste übergeben (Hinweis in `quelle.hinweise`). AD-Mod bearbeitet die Werteliste nicht, schreibt sie aber im ART-DECOR®-XML unverändert zurück; ein fester Wert verwendet das vorhandene Konzept mit demselben Code.

**Konventionen, die AD-Mod beim Laden auswertet**

- **Auswahl:** Gruppen, deren Name auf „Auswahl“ endet (z. B. „Code-Auswahl“), werden zu Auswahlgruppen. Ihre Kardinalität gibt an, wie viele Optionen gewählt werden.
- **Bedingung:** Ein letzter Absatz der deutschen Beschreibung, der mit `Bedingung:` beginnt, wird als Bedingung übernommen; die Konformanz wird dann „bedingt (C)“.
- **Konformanz:** steht in Datensätzen nicht – AD-Mod setzt R (Minimum ≥ 1) bzw. O.

---

## 2. AD-Mod → ART-DECOR® (`ad-modell-1` / `ad-modell-2`)

Beide Varianten haben denselben Aufbau. `ad-modell-1` entsteht für neu entworfene Modelle (ohne `quelle`, alle Knoten `neu`) und bleibt für ältere Import-Werkzeuge lesbar, die zusätzliche Felder ignorieren. `ad-modell-2` entsteht nur, wenn ein Datensatz aus ART-DECOR® geladen wurde, und enthält die Änderungsangaben gegenüber diesem Stand.

```json
{
  "format": "ad-modell-2",
  "werkzeug": { "name": "AD-Mod", "version": "0.9.0" },
  "erstellt": "…",
  "modell": { "de": "…", "en": "" },
  "ziel": { "projekt": "…", "datensatz": "…" },
  "quelle": {/* unverändert aus der geladenen Datei, sonst null */},
  "basisGeladenAm": "…",
  "zusammenfassung": { "neu": 1, "geaendert": 2, "verschoben": 1, "entfernt": 1 },
  "entfernt": [{ "ad": { "id": "…", "…": "…" }, "name": "…", "unterelemente": 0, "ziel": "cancelled" }],
  "pruefung": { "fehler": 0, "warnungen": 2, "warnungenBestaetigt": true },
  "nodes": [/* Knoten, siehe unten */]
}
```

- **`werkzeug`** (ab AD-Mod 0.9.0): Name und Version des erzeugenden Werkzeugs – für Rückfragen und spätere Formatänderungen. Fehlt bei älteren Dateien.
- **`pruefung`** (ab 0.9.0): Ergebnis der Prüfung beim Export. Dateien mit Fehlern erzeugt AD-Mod nicht; Warnungen (und das Löschen von mehr als 20 % der Elemente) müssen ausdrücklich bestätigt werden. Ein Import-Werkzeug kann bei `warnungenBestaetigt` einen Hinweis zeigen.
- Vor `ad-modell-2` prüft AD-Mod außerdem, ob Modell und Ausgangsstand zusammenpassen: mindestens ein gemeinsamer ART-DECOR®-Bezug, keine doppelten Bezüge.

### Knoten

| Feld                        | Inhalt                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                      | `group` / `item`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ad`                        | Bezug wie geladen, bei neuen Knoten `null`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `aenderung`                 | `{ art, felder, verschoben }` – `art`: `neu`, `geaendert`, `verschoben`, `unveraendert`; `felder`: geänderte Feldschlüssel (siehe unten); `verschoben`: zusätzlich Position/Elternteil geändert                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `name`                      | `{ de, en }` **mit** angehängter Kardinalität `[min..max]` (ohne, wenn unbekannt)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `nameOhneKardinalitaet`     | `{ de, en }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `desc`                      | `{ de, en }` Klartext; bei Konformanz C ist der Bedingungssatz als letzter Absatz angehängt (`Bedingung: …`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `min`, `max`, `conformance` | Kardinalität und Konformanz (die Konformanz wird in Datensätzen nicht geschrieben)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `status`                    | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `auswahl`                   | `true` bei Auswahlgruppen (in ART-DECOR® über den Namen „…-Auswahl“ abgebildet)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `bedingung`                 | `{ satz, sonst, text, regeln: [{ bezug, bezugAd, op, wert, dann }] }` – nur zur Information; geschrieben wird der Satz in `desc`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `properties`                | `[{ name, value }]`, `FHIR-Mapping-1` zuerst; eine Obligation als `<Quelle>-Obligation-1` mit Wert `befüllen: SHALL; anzeigen: SHOULD; verarbeiten: MAY` (nur die gesetzten Teile); ab 0.19 an einer Slice-Gruppe `FHIR-Slicing-1` mit Wert `discriminator: value system; rules: open` und an jedem Slice `FHIR-Slice-1` mit Wert `<sliceName> = <Unterscheidungswert>`. AD-Mod liest beide beim Laden wieder als Slicing-Angaben; ab 0.22 Mappings zu anderen Systemen als `<Kürzel>-Mapping-1` (z. B. `xBDT-Mapping-1` mit Wert `3101` oder `3101, 3102`) und optional `<Kürzel>-Mapping-Kommentar-1` – dasselbe Muster wie die Mappings zu Referenzmodellen |
| `codesysteme`               | _(optional, nur zur Information)_ vorgesehene Codesysteme `[{ codeSystem, codeSystemName }]` – geschrieben werden sie über das ValueSet                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `valueDomain`               | `{ type, valueSet?, fixedValue?, properties? }` (nur `item`); `properties` ab 0.15: Wertangaben mit den Attributnamen von `valueDomain/property` in ART-DECOR® (`minInclude`, `maxInclude`, `fractionDigits`, `unit`, `default`, `minLength`, `maxLength`, `timeStampPrecision`), je Einheit ein Eintrag                                                                                                                                                                                                                                                                                                                                                       |
| `terminologyAssociations`   | `[{ code, codeSystem, codeSystemName, displayName }]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `children`                  | Unterknoten                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

**Feldschlüssel in `aenderung.felder`:** `name`, `nameEn`, `card` (Kardinalität → Name), `conf` (Konformanz – nicht im Datensatz, ggf. in einer Transaktion), `desc` (inkl. Bedingung), `descEn`, `status`, `dtype`, `vs`, `fixed`, `ta`, `fhir`, `props`.

### Regeln für das Zurückschreiben

1. Nur Knoten mit `art` ≠ `unveraendert` und nur die in `felder` genannten Felder schreiben.
2. Vor jedem Schreiben `lastModifiedDate` am Server mit `ad.lastModifiedDate` vergleichen – abweichend ⇒ **Konflikt**, Knoten überspringen und melden.
3. `entfernt` ⇒ Status **`cancelled`** setzen, nicht löschen.
4. Neue Knoten in Reihenfolge Elternteil vor Kind anlegen; die Reihenfolge der Geschwister aus `nodes` übernehmen.
5. Beschreibung nur bei Feld `desc` schreiben – sonst bleibt die ursprüngliche (HTML-)Beschreibung unangetastet.

---

## 3. Modelldatei (`ad-mod-model-2`, Endung `.admod.json`)

Der gespeicherte Arbeitsstand ist kein Austauschformat; er ist in [DATENMODELL.md](DATENMODELL.md) beschrieben (Vertrag: [`schema/ad-mod-model-2.schema.json`](schema/ad-mod-model-2.schema.json)).

---

## 4. ART-DECOR®-XML (DECOR-Ausschnitt, ab 0.10.0)

Ausschnitt einer DECOR-Projektdatei zum Einfügen in ein bestehendes Projekt – `project`, `ids` usw. stammen aus dem Zielprojekt.

```xml
<decor>
  <datasets>
    <dataset id="…1.n" effectiveDate="…" statusCode="draft">
      <name language="de-DE">…</name>
      <concept id="…2.n" effectiveDate="…" statusCode="draft" type="group|item" [lastModifiedDate="…"]>
        <name language="de-DE">Name [min..max]</name>
        <desc language="de-DE">… (Bedingung als letzter Absatz)</desc>
        <property name="FHIR-Mapping-1">…</property>
        <valueDomain type="code"><conceptList id="<Konzept-ID>.0"/></valueDomain>
        <concept …/>
      </concept>
    </dataset>
  </datasets>
  <terminology>
    <terminologyAssociation conceptId="<Konzept-ID>.0" valueSet="…11.n" flexibility="<effectiveDate des ValueSets>" strength="required" effectiveDate="…"/>
    <terminologyAssociation conceptId="<Konzept-ID>" code="…" codeSystem="…" displayName="…" effectiveDate="…" equivalence="equivalent"/>
    <valueSet id="…11.n" name="…" displayName="…" effectiveDate="…" statusCode="draft">
      <desc language="de-DE">…</desc>
      <completeCodeSystem codeSystem="…" codeSystemName="…" flexibility="dynamic"/>
      <conceptList><concept … level="0" type="L"/><exception …/></conceptList>
    </valueSet>
  </terminology>
</decor>
```

- **IDs:** geladene Konzepte behalten `ad.id`, `effectiveDate` und – wenn unverändert – `lastModifiedDate`; geänderte bekommen den Exportzeitpunkt als `lastModifiedDate`. Neue: `<Basis-OID>.<Typ>.<n>` (Typ 1 Datensatz, 2 Konzept, 11 ValueSet; gezählt ab der höchsten schon vergebenen Nummer), ohne Basis-OID `TEMP.<Typ>.<n>`.
- **Datentypen** wie in ART-DECOR® (`code`, `string`, `datetime` …); ValueSet-Bindungen hängen an der Werteliste (`conceptList`), Codes am Konzept. Fester kodierter Wert: Werteliste mit einem Konzept plus Assoziation; fester Wert sonst: `valueDomain/property/@fixed`.
- **Kardinalität, Auswahl, Bedingung:** nach den Konventionen im Namen bzw. in der Beschreibung (eine Transaktion folgt später); in der Ansichtsfassung zusätzlich als XML-Kommentar.
- **Beschreibung:** `desc` steht wie in ART-DECOR® bei jedem Konzept und beim Datensatz (deutsch notfalls leer); Absätze als `<p>`, Zeilenumbrüche als `<br/>`.
- **Bindungen:** neu angelegte ValueSets statisch (`flexibility` = `effectiveDate` des ValueSets), Verweise auf vorhandene ValueSets `dynamic`; ganze Codesysteme als `completeCodeSystem` (vor der `conceptList`). Code-Assoziationen mit `equivalence="equivalent"`.
- **FHIR-Mapping** wird als Eigenschaft `FHIR-Mapping-1` geschrieben (wie im JSON-Export); ältere Projekte verwenden teils `FHIR-Mapping` ohne Nummer.
- **Werteliste geladener Konzepte:** aus `ad.conceptList` (echte IDs, vorhandene Konzepte und deren Codes werden unverändert zurückgeschrieben, `ref` als `<conceptList ref="…"/>`). Fehlt `ad.conceptList` (ältere Dateien des Import-Werkzeugs), wird `<Konzept-ID>.0` angenommen – in ART-DECOR®-Projekten nur bei etwa der Hälfte der Wertelisten zutreffend; der Export weist darauf hin.
- **Abgleich:** Aufbau, Attribute und Reihenfolge der Elemente wurden mit 70 Projektdateien aus ART-DECOR® abgeglichen.
