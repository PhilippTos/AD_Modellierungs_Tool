# AD-Mod

**Modellierungshilfe für ART-DECOR®-Datensätze** – Datensätze per Drag & Drop aufbauen, prüfen und als Datei für den Import nach ART-DECOR® exportieren; dazu Dokumentation, FHIR Logical Model und ART-DECOR®-XML.

AD-Mod läuft vollständig im Browser, ohne Installation und ohne Server. Gespeichert wird im eigenen Browser und in Dateien, die man selbst speichert; die Anwendung sendet keine Daten. Den Import nach ART-DECOR® übernimmt ein getrenntes Import-Werkzeug.

**Ausprobieren:** https://philipptos.github.io/AD_Modellierungs_Tool/

## Öffnen

- **Am einfachsten:** unter _Releases_ die Datei `AD-Mod-<Version>.zip` herunterladen, entpacken, **„AD-Mod starten.cmd“** doppelklicken – AD-Mod öffnet sich als eigenes Fenster (Edge im App-Modus). „Desktop-Verknuepfung anlegen.cmd“ legt zusätzlich ein Symbol auf den Desktop.
- **Nur eine Datei:** `AD-Mod.html` aus dem Release lässt sich auch einzeln weitergeben (Teams, Netzlaufwerk) und per Doppelklick öffnen. Eine neue Version einfach darüberkopieren – gespeicherte Modelle bleiben im Browser erhalten.
- **Aus dem Quelltext:** Repository als ZIP herunterladen (_Code › Download ZIP_), entpacken, `app/index.html` in Edge oder Chrome öffnen.
- Das Beispielmodell ist frei erfunden; die Codes stammen aus öffentlichen Codesystemen (HL7, LOINC, SNOMED CT).

## Was man ausprobieren kann

- **Bausteinleiste:** Gruppe und Element auf die Fläche ziehen – auf eine Gruppe: hinein, auf ein Element: davor/danach.
- **Element anklicken:** Schnellmenü mit Datentyp, Kardinalität, Terminologie und FHIR.
- **Wertangaben** je Datentyp (Eigenschaften rechts): Länge, Zeitgenauigkeit, Wertebereiche mit Einheit, Vorgabewert – nach den Regeln der [FHIR-Datentypen](https://build.fhir.org/datatypes.html) geprüft; die Datentyp-Auswahl ist wie in FHIR gruppiert.
- **Vorgaben:** _Obligation_ (wer muss befüllen, anzeigen, verarbeiten – wie in den EU-Modellen; Export als Eigenschaft `…-Obligation-1`) und _Codesysteme_ (vorgesehene Codesysteme aus einer Tabelle mit OIDs; daraus ein ValueSet anlegen) als eigene Satelliten.
- **ValueSet, Fester Wert, Assoziation, FHIR-Mapping** auf ein Element ziehen; ein Klick auf den lila ValueSet-Punkt öffnet den ValueSet-Editor (Konzepte, Ad-hoc-Codes, Ausnahmen, Liste einfügen, ganze Codesysteme, Verweis). Codesysteme: SNOMED CT und LOINC aus der Liste, sonst OID oder URL von Hand.
- **Bausteine ▾:** allgemeine Bausteine zum Ziehen oder Anklicken – Codierung (Code + Bezeichnung), Diagnose-Codierung und Klinisch relevanter Zeitraum nach MIO-Muster, Menge mit Einheit, Messwert, Dosierung, Körperstelle, Person, Organisation, Kontaktdaten, Identifikator u. a.
- **Eigene Bausteine:** Element oder Gruppe anklicken › **★ Als Baustein speichern**; über _Eigene exportieren / Importieren_ mit Kollegen austauschen.
- **Auswahl** (Raute): Gruppe, aus der eine oder mehrere Optionen gewählt werden – in ART-DECOR® „…-Auswahl“.
- **Mappings zu anderen Systemen** (xBDT): Feldkennung(en) je Element, mit geladenem Katalog Vorschläge aus dem Namen, Angaben zur Kennung (Typ, Länge, Satzarten) und Prüfung; Übersicht „Mapping-Abdeckung“. Export als Eigenschaft `xBDT-Mapping-1`. Kataloge sind nicht Teil des Repos (Urheberrecht); `tools/freigeben.py` legt lokale Kataloge aus `_lokal/kataloge` im Ordner `Kataloge` auf dem Laufwerk ab.
- **Slices**: wiederholbares Element (z. B. Identifikator) in benannte Teile zerlegen – Diskriminator, Regel und je Slice Name und Unterscheidungswert; im FHIR Logical Model als Slicing, in ART-DECOR® als Eigenschaften `FHIR-Slicing-1` / `FHIR-Slice-1`.
- **Bedingung** bei Konformanz C: Regeln „wenn … dann …, sonst …“; der Satz wird an die Beschreibung angehängt.
- **Mehrfachauswahl** (Strg/Umschalt + Klick), gemeinsam ändern, **Strg+C/X/V** – auch zwischen Modellen; eingerückter Text wird zur Struktur. **Strg+K** öffnet die Befehlspalette.
- **Aus ART-DECOR® laden:** Datei des Import-Werkzeugs laden (Menü › _Datensatz aus ART-DECOR® laden_); unten unter **Änderungen** steht, was neu, geändert, verschoben oder entfernt ist. Format: [docs/AUSTAUSCHFORMAT.md](docs/AUSTAUSCHFORMAT.md), Beispiel: [docs/beispiel_import_export.json](docs/beispiel_import_export.json).
- **Referenzmodell** (◎ Referenz): offizielles Logical Model als FHIR-Paket laden, z. B. das [EU-Modell der Patient Summary](https://www.xt-ehr.eu/fhir/models/1.0.0/en/downloads.html) (`package.tgz`). Bestandteile per Ziehen oder ＋ nach Vorlage übernehmen, eigene Elemente zuordnen (↦); ein Farbstrich am Namen zeigt deckungsgleich · enger · weiter · ungenau · zusätzlich. EU-Bindungen (Stärke, empfohlene Codesysteme) werden beim Übernehmen zum ValueSet und beim Abgleich geprüft; Obligations der EU erscheinen als „S“/„s“ und werden beim Übernehmen zur Obligation (SHALL → Konformanz R); Herkunft, Kommentare, geerbte Kopfdaten und Paketangaben werden angezeigt. Gespeichert wird die Zuordnung wie bei anderen Mappings als Eigenschaften `EHDS-1.0.0-Mapping-1`, `…-Mapping-Overlap-1`, `…-Mapping-Kommentar-1`.
- **Versionen und Sicherungen** (Menü): Versionen mit vollständigem Inhalt speichern, mit dem aktuellen Stand **vergleichen** (Änderungen werden markiert) oder **wiederherstellen**; automatische Sicherungen alle 10 Minuten und vor jedem Ersetzen des Modells. Abgelegt in der Browser-Datenbank (IndexedDB).
- **Dokumentation erzeugen:** lesbare Übersicht mit Kardinalität, Beschreibung, Bedingungen, Terminologie, FHIR- und Referenz-Zuordnung – als HTML-Datei oder über „Drucken“ als PDF.
- **Als ART-DECOR®-XML exportieren:** Datensatz und Terminologie im DECOR-Aufbau (Ausschnitt mit `datasets` und `terminology`) zum Einfügen in ein bestehendes Projekt – für den Import (neue Elemente mit Basis-OID oder Platzhaltern `TEMP.…`) oder zur Ansicht mit Kommentaren.
- **Als FHIR Logical Model exportieren:** StructureDefinition (R4 oder R5), auf Wunsch als Bundle mit den neu angelegten ValueSets; Auswahl und Bedingungen als Constraints, Mappings als `mapping`.
- **Ansichten** oben auf der Fläche (Alt+1…6): Struktur · Terminologie · Prüfung · Änderungen · Referenz-Abgleich · Herkunft – jede zeigt nur ihre Markierungen.
- **Herkunft:** gefüllt = 1:1 aus einer Quelle übernommen (EU-Referenzmodell, ART-DECOR®-Datensatz, geerbt, Baustein), nur Rand mit ✎ = verändert, neutral = eigen; Zähler zum Filtern, je Feld „auf Quelle zurücksetzen“.
- **Tastatur:** am Element `1` `?` `*` `+` setzt die Kardinalität, `N`/`G` legt darunter an, `Tab`/`Umschalt+Tab` rückt ein/aus; `Strg+.` nur Fläche (Fokus).
- **Hover-Karte:** beim Überfahren alle Angaben eines Elements auf einen Blick.
- **Formen und Farben** statt Text auf der Fläche – Erklärung über **?** unten rechts.
- **Seitenleiste links** (Liste, Referenz) – ein Klick in der Liste schwenkt die Fläche zum Element; Spaltenbreiten lassen sich ziehen, die Eigenschaften einklappen.
- **Oben rechts:** Einklappen (Übersicht mit offener oberster Ebene, nächster Klick alles zu; Umschalt+Klick alles auf) und Hell/Dunkel umschalten.
- **Mausrad** zoomt zur Mausposition, Fläche ziehen verschiebt, Doppelklick benennt um, Strg+Z macht rückgängig.
- **Export** erzeugt die Datei, die ein Import-Werkzeug später nach ART-DECOR® übernimmt. Fehler sperren den Export, Warnungen brauchen eine Bestätigung; Kardinalitäten im Namen lassen sich mit einem Klick entfernen.
- **Robust:** Dateien werden vor dem Laden vollständig geprüft (Fundstelle bei Fehlern, Liste der Bereinigungen); ein Darstellungsfehler nimmt die letzte Änderung zurück; ein zweiter Tab öffnet nur zur Ansicht; der Speicherstatus oben zeigt, wo wirklich gespeichert wurde.
- **Version** unter _Hilfe › Über AD-Mod_, Änderungen in [CHANGELOG.md](CHANGELOG.md).

## Feedback

Am liebsten als **Issue** in diesem Repository (ein Thema je Issue, gern mit Screenshot). Hilfreiche Fragen:

1. Findest du dich ohne Erklärung zurecht? Wo bist du hängen geblieben?
2. Sind Formen, Füllungen und Punkte verständlich – oder fehlt dir Text auf der Fläche?
3. Fehlt etwas, das du in ART-DECOR® beim Modellieren regelmäßig brauchst?
4. Ist der ValueSet-Editor vollständig genug für eure Fälle?

## Verteilpaket bauen

```
python tools/build.py
```

erzeugt in `dist/` (nicht eingecheckt): `AD-Mod.html` (alles in einer Datei), den Ordner `AD-Mod-<Version>/` mit Startdatei, Desktop-Verknüpfung und `LIESMICH.txt`, dieselben Dateien als `AD-Mod-<Version>.zip` und `RELEASE_NOTES_<Version>.md` (Abschnitt aus dem CHANGELOG). Die ZIP-Datei wird als Release auf GitHub hochgeladen (Tag `v<Version>`). `npm run test:dist` prüft die Einzeldatei.

## Freigabe auf einem gemeinsamen Laufwerk

```
python tools/freigeben.py            # Version aus app/lib/schema.js
python tools/freigeben.py --probe    # nur prüfen
```

Legt die Version unter festem Namen (`AD-Mod.html`, Startdateien, `LIESMICH.txt`, `Änderungen.md`, `VERSION.txt`) in den Zielordner, frühere Versionen als ZIP unter `Archiv\`. Gebaut und getestet wird aus dem Git-Tag `v<Version>` (muss auf origin liegen), nicht aus dem Arbeitsstand; eine ältere oder schon freigegebene Version wird abgelehnt (`--erneut` erlaubt dieselbe noch einmal). Dateien werden unter Zwischennamen geschrieben, per Prüfsumme kontrolliert und dann ersetzt; `Freigaben.log` hält jede Freigabe fest. Zielordner und Pfad zu jsdom stehen nur lokal in `_lokal/freigabe.json`:

```json
{ "ziel": "X:\\Pfad\\zum\\Ordner", "jsdom": "C:/…/node_modules/jsdom" }
```

Ablauf einer neuen Version: Version in `app/lib/schema.js` und `CHANGELOG.md` → Tests → Commit, Tag `v<Version>`, Push → `python tools/build.py` und Release mit der ZIP → `python tools/freigeben.py`.

## Entwicklung

Die Anwendung selbst braucht keinen Build (klassische Skripte, läuft per Doppelklick). Die Werkzeuge für Prüfung und Tests kommen über npm:

```
npm install            # einmalig: ESLint, Prettier, TypeScript (nur Typprüfung), jsdom, c8 – feste Versionen
npm run check          # alles: Lint, Typprüfung, Formatierung, Modul- und Oberflächentests
npm test               # Modultests (tests/unit, node --test)
npm run test:ui        # Oberflächentests mit jsdom (tests/ui)
npm run test:dist      # Oberflächentests gegen die gebaute Einzeldatei dist/AD-Mod.html
npm run coverage       # Testabdeckung der Module in app/lib
npm run lint           # ESLint
npm run typecheck      # tsc --checkJs: JSDoc-Typen, Datenmodell in types/adm.d.ts
npm run format         # Prettier
```

- **Tests:** je Modul eine Datei in `tests/unit`, je Ablauf eine Datei in `tests/ui` (jede öffnet die Anwendung frisch); gemeinsame Hilfen in `tests/helpers`.
- **Code-Stil:** Prettier (`.prettierrc.json`), ESLint (`eslint.config.js`), Zeilenenden LF (`.gitattributes`).
- **Aufbau des Codes:** [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md) – Module, Ladereihenfolge, Zustand, Befehle, Datenfluss, Tests.
- **Datenmodell:** [docs/DATENMODELL.md](docs/DATENMODELL.md); verbindlicher Vertrag der Modelldatei in `docs/schema/ad-mod-model-2.schema.json` (JSON Schema). Austausch mit dem Import-Werkzeug: [docs/AUSTAUSCHFORMAT.md](docs/AUSTAUSCHFORMAT.md).
- **Module der Oberfläche:** klassische Skripte in fester Reihenfolge (`index.html`); jedes hängt seine Funktionen an `ADM.app` und übernimmt die früherer Module per Destrukturierung, spätere ruft es als `app.<name>()` auf; veränderlicher gemeinsamer Zustand liegt in `ADM.app.state`. Für Tests und Fehlersuche: `ADM.debug`.
- **Typen:** `types/adm.d.ts` beschreibt das gemeinsame Objekt `window.ADM` und das Datenmodell; `tsc --checkJs` prüft `app/lib` und `app/ui`.
- **Gestaltung und Begriffe:** `docs/GLOSSAR.md` – verbindliche Begriffe, Schreibweisen, fünf Knopfarten, Symbole, Dialoge; Farben, Schrift und Radien nur über die Tokens in `app/style.css` (Kontrast geprüft in `tests/unit/contrast.test.js`).
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) führt bei jedem Push alle Prüfungen aus.

## Aufbau

| Teil                        | Zweck                                                                                                                                                                             |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`                      | `index.html`, `style.css` – JavaScript ohne Build, läuft auch per Doppelklick                                                                                                     |
| `app/ui/`                   | Oberfläche in 25 Modulen (Grundlagen, Bedienelemente, Modell, Zustand, Fläche, Eigenschaften, Dateien, Menü, Exporte …); gemeinsames Objekt `ADM.app`, Zustand in `ADM.app.state` |
| `app/lib/`                  | Logik ohne Oberfläche: Kern, Schema-Prüfung, Änderungen, Text-Import, Referenzmodelle, FHIR- und DECOR-Export, Dokumentation, Ablage                                              |
| `docs/`                     | Architektur, Datenmodell, Austauschformat, Glossar, JSON Schema                                                                                                                   |
| `tests/`                    | `unit/` Modultests, `ui/` Oberflächentests, `helpers/` gemeinsame Hilfen                                                                                                          |
| `tools/`                    | `build.py` (Verteilpaket), `freigeben.py` (Freigabe auf einem Laufwerk), `icon.py` (Programmsymbol), `verteilung/` (Startdatei, Desktop-Verknüpfung, LIESMICH für das Paket)      |
| `server/` _(geplant)_       | lokaler Python-Server (nur Standardbibliothek) mit Modellablage und Versionen                                                                                                     |
| Import-Werkzeug _(geplant)_ | Import der Exportdatei, Vorschau, gedrosseltes und protokolliertes Schreiben nach ART-DECOR® – zuerst nur in ein Übungsprojekt                                                    |

## Lizenz

© 2026 PhilippTos. Alle Rechte vorbehalten – siehe [LICENSE](LICENSE). Der Quelltext ist zur Ansicht veröffentlicht; Nutzung, Vervielfältigung und Weitergabe nur mit Erlaubnis.

ART-DECOR®, HL7®, FHIR®, SNOMED CT® und LOINC® sind Marken ihrer jeweiligen Inhaber; AD-Mod steht in keiner Verbindung zu ihnen.
