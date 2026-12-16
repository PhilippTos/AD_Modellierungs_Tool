# Glossar und Schreibweisen

Verbindliche Begriffe für die Oberfläche, die Hilfe und die Dokumentation von AD-Mod. Neue Texte verwenden diese Begriffe; Abweichungen werden angeglichen.

## Begriffe

| Begriff                                  | Bedeutung                                                                                                                                                                 | Nicht verwenden                    |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Modell**                               | Der Arbeitsstand in AD-Mod: Name, Ziel und alle Einträge. Wird als Modelldatei (`.admod.json`) gespeichert.                                                               | Entwurf (für das Modell)           |
| **Datensatz**                            | Der Datensatz (dataset) in ART-DECOR®, aus dem geladen bzw. in den importiert wird.                                                                                       | Dataset                            |
| **Eintrag**                              | Oberbegriff für Gruppe und Element.                                                                                                                                       | Knoten, Objekt (in der Oberfläche) |
| **Gruppe**                               | Eintrag mit Unterelementen (concept type „group“).                                                                                                                        | Ordner                             |
| **Auswahlgruppe**                        | Gruppe, von deren Unterelementen genau eines vorkommt.                                                                                                                    | Choice                             |
| **Slice-Gruppe**                         | Gruppe für ein wiederholbares Element, das in benannte Teile (**Slices**) zerlegt wird – wie Slicing in FHIR; Unterscheidung über einen **Diskriminator** (Art und Pfad). | Slicing-Gruppe                     |
| **Element**                              | Eintrag mit Datentyp (concept type „item“).                                                                                                                               | Feld, Attribut                     |
| **Unterelemente**                        | Alle Einträge unterhalb einer Gruppe.                                                                                                                                     | Kinder                             |
| **Kardinalität**                         | Mindest- und Höchstanzahl, z. B. `0..1`, `1..*`.                                                                                                                          | Multiplizität                      |
| **Konformanz**                           | R (erforderlich), M (verpflichtend), C (bedingt), O (optional), NP (nicht erlaubt).                                                                                       |                                    |
| **Bedingung**                            | Regeln für Konformanz C („erforderlich, wenn …“).                                                                                                                         |                                    |
| **Datentyp**                             | Typ eines Elements (Zeichenkette, Datum, Code, Menge …).                                                                                                                  | Typ (allein)                       |
| **Wertangaben**                          | Angaben zum Wert je Datentyp: Länge, Zeitgenauigkeit, Wertebereich mit Einheit, Vorgabewert (in ART-DECOR®: `valueDomain/property`).                                      | Constraints                        |
| **ValueSet** (VS)                        | Liste erlaubter Codes für ein kodiertes Element – im Modell angelegt oder als Verweis.                                                                                    | Werteliste, Wertemenge             |
| **fester Wert** (FV)                     | Ein vorgegebener Wert (kodiert oder als Text/Zahl).                                                                                                                       | Festwert                           |
| **Terminologie-Assoziation** (TA)        | Zuordnung eines Codes zum Eintrag selbst (Bedeutung des Eintrags).                                                                                                        | Assoziation (allein)               |
| **Mapping** (xBDT …)                     | Zuordnung eines Eintrags zu einem anderen System, z. B. einer xBDT-Feldkennung; Export als Eigenschaft `<Kürzel>-Mapping-1`.                                              |                                    |
| **Mapping-Katalog**                      | Liste der Codes eines Zielsystems (z. B. xBDT-Feldkennungen) für Vorschläge und Prüfung; wird geladen, nicht mitgeliefert.                                                |                                    |
| **FHIR-Mapping** (FHIR)                  | Pfad im FHIR-Profil, exportiert als Eigenschaft `FHIR-Mapping-1`.                                                                                                         |                                    |
| **Vorgaben**                             | Obligation (befüllen, anzeigen, verarbeiten) und vorgesehene Codesysteme.                                                                                                 |                                    |
| **Baustein**                             | Wiederverwendbare Gruppe oder Element aus der Bausteinleiste (allgemein oder eigen).                                                                                      | Vorlage (für Bausteine)            |
| **Referenzmodell**                       | Fremdes Modell (z. B. EU Logical Model aus einem FHIR-Paket), das als Vorlage und zum Abgleich dient.                                                                     | EU-Modell                          |
| **Referenz-Abgleich**                    | Ansicht, die das Modell gegen das Referenzmodell zeigt.                                                                                                                   |                                    |
| **Herkunft**                             | Woher ein Eintrag stammt: Referenzmodell, ART-DECOR®-Datensatz, geerbt, Baustein oder eigen; „1:1“ = fachlich unverändert übernommen.                                     |                                    |
| **Prüfung**                              | Prüfregeln über das ganze Modell; Ergebnisse in der **Prüfleiste** als **Fehler**, **Warnung** oder **Hinweis**.                                                          | Validierung                        |
| **Änderungen**                           | Unterschiede zum geladenen ART-DECOR®-Stand oder zu einer Version: neu, geändert, verschoben, entfernt.                                                                   | Diff                               |
| **Version**                              | Vom Nutzer gespeicherter Stand mit Inhalt.                                                                                                                                | Snapshot                           |
| **Sicherung**                            | Automatisch gespeicherter Stand (z. B. vor dem Laden).                                                                                                                    | Backup                             |
| **Export für ART-DECOR®**                | Exportdatei (`ad-modell-1/-2`) für den Import über das Import-Werkzeug.                                                                                                   | Übergabedatei                      |
| **Import-Werkzeug**                      | Getrenntes Werkzeug, das die Exportdatei nach ART-DECOR® schreibt.                                                                                                        |                                    |
| **Fläche**, **Liste**, **Eigenschaften** | Die drei Bereiche: Baum auf der Fläche, Liste links, Eigenschaften rechts.                                                                                                | Canvas, Panel                      |
| **Schnellmenü**                          | Kleines Menü am Eintrag auf der Fläche (Datentyp, Kardinalität, Terminologie).                                                                                            | Popup                              |
| **Befehlspalette**                       | Suche nach Befehlen, Bausteinen und Einträgen (Strg+K).                                                                                                                   |                                    |

In der technischen Dokumentation (`docs/AUSTAUSCHFORMAT.md`, Schema) heißen die Einträge in `nodes` „Knoten“.

## Schreibweisen

- **löschen** – ein Eintrag oder Baustein verschwindet ganz. **entfernen** – eine Angabe, Zeile oder Zuordnung wird herausgenommen.
- **aufklappen / einklappen** (Gruppen, Abschnitte); **einblenden / ausblenden** (Bereiche wie Liste, Eigenschaften).
- **auswählen** (nicht „markieren“); die Auswahl kann mehrere Einträge umfassen.
- Befehle, die vor der Ausführung Eingaben in einem Dialog verlangen, enden mit „ …“ (z. B. „Version speichern …“). Reine Rückfragen zählen nicht dazu.
- Anführungszeichen „so“; Bereiche mit Halbgeviertstrich (0–500); Tastenkürzel als „Strg+K“, „Alt+1“.
- Knopftexte als Verb oder kurzes Ziel („Exportieren“, „Neu beginnen“), Bestätigungen nennen die Folge („Zurücksetzen“, nicht „OK“).
- Rückfragen nennen, ob Rückgängig möglich ist („Rückgängig mit Strg+Z ist möglich.“ bzw. „Das lässt sich nicht rückgängig machen.“).
- „ART-DECOR®“ mit ®; „FHIR“, „SNOMED CT“, „LOINC“, „UCUM“ in der üblichen Schreibung.

## Bedienelemente

- **Knöpfe** (fünf Arten): Standard (`.btn`), Hauptaktion (`.btn.primary`, je Dialog höchstens eine), gefährlich (`.btn.danger`), nur Symbol (`.btn-icon`, immer mit Beschriftung für Tooltip und Screenreader), Textlink (`.btn-link`); kleinere Größe mit `.sm`.
- **Symbole**: SVG-Symbolsatz in `app/ui/base.js` (`icon(name)`, im HTML `data-icon`). Zeichen wie ✎ ✓ ● ↕ bleiben nur als Kennzeichen im Text.
- **Dialoge**: Aufbau Kopf (Titel, Schließen) – Inhalt – Fuß (Knöpfe, Hauptaktion rechts); geöffnet immer über `openDialog`.
- **Befehle**: eine Liste in `app/ui/commands.js` für Menü, Befehlspalette und Tastenhilfe.
- **Farben, Schrift, Radien, Ebenen**: nur über die Tokens in `app/style.css`; Kontraste prüft `tests/unit/contrast.test.js` (Text mindestens 4,5:1, Bedienelemente 3:1, hell und dunkel).
