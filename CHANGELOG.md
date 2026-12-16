# Änderungen

Versionsnummern nach [SemVer](https://semver.org/lang/de/): bis 1.0 ist AD-Mod ein Entwurf; Formatänderungen werden hier und in [docs/AUSTAUSCHFORMAT.md](docs/AUSTAUSCHFORMAT.md) vermerkt. Die Version steht unter _Hilfe › Über AD-Mod_ und im Feld `werkzeug` jeder gespeicherten und exportierten Datei.

## 0.22.0 – 2026-12-16

**Mappings zu anderen Systemen – xBDT**

- Neue Angabe **Mapping (xBDT)** neben ValueSet, FHIR & Co.: in der Leiste (Gruppe „Mappings“), im Schnellmenü, als Punkt auf der Fläche und in der Hover-Karte; in den Eigenschaften Feldkennung(en) und Kommentar.
- **Mapping-Katalog laden** (Datei-Menü, Format `ad-mod-catalog-1`): Auswahlliste der Feldkennungen, **Vorschläge aus dem Namen** des Elements (auch über Synonyme wie Nachname → Name und Bezeichnungen einzelner Satzarten), Angaben zur Kennung (Typ, Länge, Satzarten mit Muss/Kann).
- **Prüfung:** unbekannte Feldkennung, Datentyp passt nicht (z. B. Datum ↔ Text), Höchstlänge über der Grenze des Katalogs; ohne Katalog Format der Feldkennung.
- **Mapping-Abdeckung** (Prüfung-Menü): Anteil der Elemente mit xBDT-Mapping, Liste der fehlenden mit Vorschlag.
- Export als Eigenschaften `xBDT-Mapping-1` / `xBDT-Mapping-Kommentar-1` – in ART-DECOR®, im Export für ART-DECOR®, in der Dokumentation und im FHIR Logical Model (`mapping`); keine Änderung an Datenmodell und Austauschformaten.
- Kataloge sind nicht Teil des Repos (Urheberrecht der Herausgeber); die Freigabe legt lokal erzeugte Kataloge im Ordner `Kataloge` auf dem Laufwerk ab.
- Tests: 271 Modul-, 186 Oberflächenprüfungen (neu: Kataloge, Mappings).

## 0.20.0 – 2026-12-15

**Wertangaben nach den FHIR-Datentypen** ([build.fhir.org/datatypes.html](https://build.fhir.org/datatypes.html))

- Datentyp-Auswahl gruppiert wie in FHIR: einfache (primitive) und allgemeine (general-purpose) Datentypen, je mit dem FHIR-Typ (z. B. „Quantität – FHIR Quantity“); in den Wertangaben ein Hinweis zu den Regeln des Typs.
- Zeitgenauigkeit je Typ: Datum (FHIR date) nur Jahr, Monat, Tag; Datum/Zeit (dateTime) Jahr, Monat, Tag oder Sekunde – Minute gibt es in FHIR nicht. Frühere Angaben bleiben sichtbar und werden als Hinweis gemeldet.
- Prüfleiste nach FHIR: Zeichenkette höchstens 1 048 576 Zeichen, Anzahl ganzzahlig und ≥ 0, Dezimalzahl höchstens 17 Nachkommastellen, Dauer in UCUM-Zeiteinheiten (Auswahl s, min, h, d, wk, mo, a), Währung als ISO-4217-Code (Spalte „Währung“); fester Wert und Vorgabewert nach den FHIR-Mustern für date, dateTime, boolean, Anzahl und Dezimalzahl.
- Fester Wert und Vorgabewert bei Datum/Zeit als Textfeld mit Beispiel (die Datumsauswahl des Browsers liefert keine Zeitzone).

**Slices:** neues Symbol – Kreis mit herausgezogenem Tortenstück.

- Tests: 248 Modul-, 170 Oberflächenprüfungen (neu: FHIR-Datentypen).

## 0.19.0 – 2026-12-15

**Slices für die Umsetzung in FHIR**

- Neuer Baustein **Slices** neben „Auswahl“: eine Slice-Gruppe zerlegt ein wiederholbares Element (z. B. Identifikator) in benannte Slices. An der Gruppe Diskriminator (Art und Pfad, z. B. „Wert · system“) und Regel (offen/geschlossen), je Slice Slice-Name (mit Vorschlag aus dem Namen) und Unterscheidungswert.
- Art einer Gruppe (Gruppe · Auswahl · Slices) im Schnellmenü und in den Eigenschaften umschaltbar; Prüfleiste meldet fehlenden Pfad, doppelte oder ungültige Slice-Namen und fehlende Unterscheidungswerte.
- FHIR Logical Model: `slicing` am Element, Slices mit `sliceName` und eigener ID, Unterscheidungswert als `fixed…`/`pattern…`; ART-DECOR®-XML und Export für ART-DECOR®: Eigenschaften `FHIR-Slicing-1` / `FHIR-Slice-1`, die beim Laden wieder zu Slicing-Angaben werden. Auch in Dokumentation, Hover-Karte und Herkunft.
- Datenmodell 2 abwärtskompatibel erweitert (`slicing`, `slice`; JSON-Schema und Typen).
- Referenzmodelle: Die EU-Modelle verwenden Slicing nur als Typ-Slicing auf Auswahlelementen (`value[x]:valueQuantity` …), um je Datentyp eigene Obligations zu vergeben. Diese Obligations gelten jetzt für die passende Option der Auswahl (z. B. `observationDate[x]` – Zeitraum: befüllen SHOULD statt SHALL); bisher bekam jede Option die des ganzen Elements. Bereits geladene Referenzmodelle einmal neu laden.

**Aufgeräumte Eigenschaften**

- Zweisprachige Felder (Name des Modells, Name, Beschreibung) mit Umschalter **DE | EN** statt zwei Feldern: gezeigt wird Deutsch, sonst die Sprache mit Inhalt; ein Punkt zeigt, dass die andere Sprache Inhalt hat.
- Beschreibung als großes Feld, das mit dem Text mitwächst.
- Tests: 227 Modul-, 167 Oberflächenprüfungen (neu: Slicing, Sprachumschalter).

## 0.18.0 – 2026-12-15

**Vom Entwurf zum Produkt**

- **Willkommensdialog** beim ersten Start: drei Schritte (aufbauen, prüfen, exportieren) und der Hinweis, dass die Daten im Browser bleiben; über _Hilfe › Willkommen und erste Schritte_ jederzeit erreichbar. Er ersetzt die frühere Hinweisleiste auf der Fläche. Wer schon einen gespeicherten Stand hat, sieht ihn nicht ungefragt.
- **Über AD-Mod** mit Version und Formaten, Lizenz, Datenschutz und Markenhinweisen.
- **Lizenz:** © 2026 PhilippTos, alle Rechte vorbehalten (`LICENSE`).
- Keine „Entwurf“-Bezeichnungen mehr (Fenstertitel, Menü, Rückfragen); der Status „Entwurf“ (draft) aus ART-DECOR® bleibt.
- Ordner `entwurf/` heißt jetzt `app/` (Startlink unverändert).
- Entwicklerdoku: `docs/ARCHITEKTUR.md` (Module, Ladereihenfolge, Zustand, Befehle, Ablauf einer Änderung, Tests), `docs/DATENMODELL.md` (alle Felder, Ablage im Browser, Umwandlung älterer Stände); README überarbeitet.
- Tests: 205 Modul-, 147 Oberflächenprüfungen (neu: Willkommen und Über AD-Mod).

**Einheitliche Oberfläche**

- **Eine Befehlsliste** (`app/ui/commands.js`) für Menü, Befehlspalette und Tastenhilfe: gleiche Bezeichnungen, Tastenkürzel und Häkchen überall; die Tastenhilfe listet alle Kürzel automatisch (vorher fehlte z. B. Alt+6).
- **Dialoge** einheitlich: Schließen-Knopf im Kopf, Fokus auf dem ersten Bedienelement, danach zurück zum Auslöser; Kopf und Knöpfe bleiben beim Scrollen stehen.
- **Fünf Knopfarten** (Standard, Hauptaktion, gefährlich, nur Symbol, Textlink) statt vieler Einzelformen; **SVG-Symbole** statt Unicode-Zeichen, Symbolknöpfe mit Beschriftung für Screenreader.
- **Design-Tokens:** Farben, Schriftgrößen (6 statt 13), Eckenradien (6 statt 17), Ebenen und Übergänge zentral in `style.css`; feste Farben entfernt, damit der Dunkelmodus überall greift.
- **Kontrast** nach WCAG 2.1 geprüft (Text 4,5:1, Bedienelemente 3:1, hell und dunkel): gedämpfter Text, Hauptknöpfe und Kennzeichen besser lesbar.
- **Glossar** (`docs/GLOSSAR.md`) mit verbindlichen Begriffen; Oberflächentexte angeglichen (z. B. „Eintrag“ statt „Knoten“/„Objekt“, „einklappen“ statt „zuklappen“).
- Typprüfung auch für die Oberfläche (`app/ui`).
- Tests: 205 Modul-, 133 Oberflächenprüfungen (neu: Befehlsliste, Kontrast).

**Aufgeräumter Code der Oberfläche** (keine Änderung an der Bedienung)

- `app.js` (8 300 Zeilen) in Module unter `app/ui/` zerlegt (heute 25) – je Bereich eine Datei (Grundlagen, Bedienelemente, Modell, Zustand, Fläche, Bearbeiten, ValueSet-Editor, Referenzmodell, Eigenschaften, Dateien, Menü, Exporte, Befehlspalette …). Werkzeuggestützt mit Scope-Analyse, damit kein Verweis verloren geht.
- Gemeinsames Objekt `ADM.app`, veränderlicher Zustand zentral in `ADM.app.state`; Startablauf gebündelt in `main.js`. Zugang für Tests und Fehlersuche heißt jetzt `ADM.debug` (statt `window.ENTWURF`).
- Englische Bezeichner im Code: Funktionen und Variablen (z. B. `provenanceOf`, `baseline`), Ansichten (`structure`, `terminology`, `checks`, `changes`, `reference`, `provenance`), Herkunftsarten und CSS-Klassen (`prov-*`), Oberflächeneinstellungen (`viewMode`, `listWidth`, `propsWidth` …), Ergebnisse des Vergleichs (`added`, `changed`, `moved`, `removed`).
- Gespeicherte Oberflächeneinstellungen älterer Versionen werden beim Laden umgewandelt. Die Austauschformate mit dem Import-Werkzeug bleiben unverändert (deutsche Schlüssel).
- Tests: 151 Modul-, 120 Oberflächenprüfungen (neu: Umwandlung der Oberflächeneinstellungen).

## 0.15.0 – 2026-12-15

**Datenmodell 2 und Wertangaben**

- Neues Modellformat `ad-mod-model-2` mit verbindlichem JSON-Schema (`docs/schema/ad-mod-model-2.schema.json`): einheitliche englische Schlüssel (`condition`, `provenance`, `target`), Herkunft als echtes Objekt statt JSON-Text, aufgeklappte Gruppen im Oberflächenzustand statt im Modell, eindeutige Formatnamen (`ad-mod-blocks-1`, `ad-mod-clipboard-1`), Speicherschlüssel ohne „entwurf“.
- Ältere Stände werden beim Laden automatisch umgewandelt: Dateien, Browser-Speicher, Versionen, Sicherungen, eigene Bausteine, Zwischenablage. Die Austauschformate mit dem Import-Werkzeug bleiben unverändert.
- **Wertangaben je Datentyp** (Abschnitt „Wertangaben“ in den Eigenschaften): Länge bei Text, Zeitgenauigkeit bei Datum, Wertebereiche mit Einheit und Nachkommastellen bei Zahlen, Vorgabewert – wie `valueDomain/property` in ART-DECOR®; fester Wert und Vorgabewert mit Eingabefeld passend zum Datentyp (Datumsauswahl, Zahl, Ja/Nein).
- Wertangaben in Prüfleiste (Widersprüche, unpassender Datentyp, Werte außerhalb des Bereichs), Hover-Karte, Herkunft, Dokumentation, ART-DECOR®-XML (je Einheit eine `property`), JSON-Export (`valueDomain.properties`) und FHIR Logical Model (`maxLength`, `minValue`/`maxValue`).
- Tests: Umwandlung, Wertangaben, Prüfung gespeicherter Dateien gegen das JSON-Schema (Ajv); 151 Modul-, 119 Oberflächenprüfungen.

**Grundlage für 1.0: Werkzeuge und Tests** (keine Änderung an der Bedienung)

- Entwicklungswerkzeuge über npm mit festen Versionen: ESLint, Prettier, TypeScript (nur Typprüfung, `tsc --checkJs`), jsdom, c8; `npm run check` prüft alles.
- Einheitlicher Code-Stil (Prettier) und Zeilenenden LF (`.gitattributes`); ESLint-Befunde behoben (u. a. überholte Variable `storeOk`).
- Typprüfung der Module in `entwurf/lib` mit JSDoc; Datenmodell und gemeinsames Objekt `window.ADM` in `types/adm.d.ts` beschrieben.
- Tests nach Bereichen aufgeteilt und auf den Node-Testrunner umgestellt: `tests/unit` (je Modul, 127 Prüfungen), `tests/ui` (je Ablauf, 103 Prüfungen); neu: Lesen von `package.tgz`. Testabdeckung der Module: 97 % der Anweisungen.
- GitHub Actions: Lint, Typprüfung, Formatierung, alle Tests und die gebaute Einzeldatei bei jedem Push.
- `tools/freigeben.py` erkennt das neue Testlayout (ältere Tags weiterhin mit den früheren Tests).

## 0.13.1 – 2026-12-15

- Menüleiste oben: Knopf **Hell/Dunkel** (Mond/Sonne, gemerkt) und Knopf **Einklappen** – erst Übersicht mit offener oberster Ebene, nächster Klick alles zu, danach wieder Übersicht; Umschalt+Klick klappt alles auf. Die Fläche springt dabei an den Anfang.

## 0.13.0 – 2026-12-15

**Vorgaben: Obligation und Codesysteme als Satelliten**

- Neue Kategorie „Vorgaben“ in der Bausteinleiste: **Obligation** (Erzeuger muss/soll befüllen, Empfänger anzeigen/verarbeiten) und **Codesysteme** (vorgesehene Codesysteme eines Kode-Elements) – als farbige Satelliten an den Elementen, sichtbar in den Ansichten Terminologie und Referenz-Abgleich.
- Obligation wird als Eigenschaft `<Quelle>-Obligation-1` (z. B. `EHDS-1.0.0-Obligation-1 = befüllen: SHALL; anzeigen: SHOULD`) nach ART-DECOR® exportiert (JSON, XML, Dokumentation) und beim Laden wieder erkannt.
- Codesysteme: Auswahl aus einer Tabelle mit OID/URL und Herkunftsangabe (u. a. ICD-10 mit Hinweis auf ICD-10-GM, ATC, EDQM, Orphanet, ISO 3166, ICD-O-3, NPU, DICOM, BCP 47, HL7-Codesysteme); daraus ein ValueSet anlegen oder das vorhandene ergänzen; Abgleich mit dem ValueSet in der Prüfleiste.

**Ansicht „Herkunft“ (Alt+6)**

- Zeigt, welche Elemente 1:1 aus einer Quelle stammen: **gefüllt** = fachlich unverändert übernommen, **nur Rand mit ✎** = aus der Quelle, aber verändert, **neutral** = eigenes Element; Kürzel am Element (EU Referenzmodell · AD ART-DECOR®-Datensatz · ↧ geerbt aus anderem Projekt · B Baustein), damit es nicht nur an der Farbe hängt.
- Verglichen werden die fachlichen Felder (Kardinalität, Konformanz, Datentyp, Auswahl, ValueSet, fester Wert, Assoziationen, FHIR-Mapping, Obligation, Codesysteme); Namen, Beschreibungen und Status gelten als „Text angepasst“ und lassen die Füllung stehen.
- Gruppen mit verändertem, neuem oder fehlendem Unterelement behalten die Füllung und bekommen einen Punkt „Inhalt verändert“.
- Zähler je Quelle und Zustand in der Ansichtsleiste (anklicken hebt nur diese Gruppe hervor); Hover-Karte mit „alt → neu“; Abschnitt „Herkunft“ in den Eigenschaften mit „auf Quelle zurücksetzen“ je Feld.
- Gemerkt wird die Herkunft beim Übernehmen aus dem Referenzmodell und beim Einfügen von Bausteinen; ART-DECOR® und Vererbung werden aus dem geladenen Ausgangsstand berechnet. Die Herkunft wird mit dem Modell gespeichert, aber nicht nach ART-DECOR® exportiert.

**Referenzmodelle (z. B. EU-Modelle) vollständiger**

- Obligations der EU (Obligations-Profile, je Kontext wie allgemein bzw. Labor) werden gelesen: Kennzeichen „S“/„s“ im Referenzbaum, Anzeige in Hover-Karte und Eigenschaften, beim Übernehmen als Obligation mit Konformanz R (SHALL); Prüfhinweis, wenn das eigene Element schwächer ist.
- Bindungstexte: über 30 Codesysteme erkannt statt bisher drei; Zusätze wie „for units“ bleiben als Hinweis erhalten.
- Datentypen: Period und Range werden beim Übernehmen zu Gruppen (Beginn/Ende bzw. untere/obere Grenze), Narrative zu Text, Reference/Resource mit Hinweis.
- Herkunft (`requirements`) und Kommentare werden angezeigt; die Herkunft wird beim Übernehmen optional als Eigenschaft `<Kürzel>-<Version>-Quelle-1` gespeichert.
- Geerbte Kopfdaten (z. B. `header`, `presentedForm`) als einklappbarer Block „Kopfdaten“; Paketangaben (Stand, Lizenz, Akteure, Abhängigkeiten) unter „Referenz“.
- Gespeicherte Referenzen: Paket einmal neu laden, damit Obligations, Herkunft und Kopfdaten erscheinen.

**Sonstiges**

- Textdateien im Verteilpaket und `VERSION.txt` mit BOM (Umlaute auch in älteren Programmen richtig).
- Schmale Fenster: Satelliten-Bausteine nur als Symbol, die Leiste bleibt einzeilig.

## 0.12.0 – 2026-12-15

**Verteilung über ein gemeinsames Laufwerk, Programmsymbol**

- `tools/freigeben.py`: Freigabe auf einem gemeinsamen Laufwerk unter festem Namen – gebaut und getestet aus dem Git-Tag, nie zurück, Kopieren mit Zwischenname und Prüfsumme, Archiv früherer Versionen, `VERSION.txt` und `Freigaben.log`.
- LIESMICH: Hinweis zum Start vom gemeinsamen Laufwerk.
- Programmsymbol (`tools/icon.py`): `AD-Mod.ico` für die Desktop-Verknüpfung, dasselbe Motiv als Fenster- und Tab-Symbol (auch im Edge-App-Modus).

## 0.11.0 – 2026-12-14

**Echte Wertelisten-IDs aus ART-DECOR®**

- Austauschformat: neues optionales Feld `ad.conceptList` (`id`, `ref`, `concepts` mit `id`, `name`, `codes`) in Dateien des Import-Werkzeugs; `inherit`, `contains` und `iddisplay` werden jetzt ebenfalls übernommen.
- ART-DECOR®-XML: geladene Wertelisten mit ihren echten IDs, Konzepten und Codes unverändert zurückgeschrieben, Verweise als `<conceptList ref="…"/>`, feste Werte auf dem vorhandenen Konzept; der Hinweis „ID der Werteliste nicht bekannt“ erscheint nur noch bei älteren Dateien.

**Einfacher öffnen und weitergeben**

- Verteilpaket (`python tools/build.py`): `AD-Mod.html` als Einzeldatei mit allen Skripten, dazu „AD-Mod starten.cmd“ (eigenes Edge-Fenster im App-Modus, sonst Standardbrowser), „Desktop-Verknuepfung anlegen.cmd“ und `LIESMICH.txt` – als ZIP für GitHub-Releases.

## 0.10.0 – 2026-12-14

**Export als ART-DECOR®-XML** (_Datei › Als ART-DECOR®-XML exportieren …_)

- Ausschnitt einer DECOR-Projektdatei mit `<datasets>` (Datensatz mit allen Konzepten) und `<terminology>` (Terminologie-Assoziationen, neu angelegte ValueSets) zum Einfügen in ein bestehendes Projekt.
- Zweck wählbar: _für ART-DECOR® (Import)_ – mit Qualitätsschranke wie beim JSON-Export – oder _zur Ansicht/Prüfung_ mit Kommentaren zu Kardinalität, Konformanz und Prüfhinweisen.
- IDs: geladene Elemente behalten ihre ART-DECOR®-ID; neue bekommen `<Basis-OID>.2.n` (Konzepte), `.11.n` (ValueSets), `.1.n` (Datensatz) – ohne Basis-OID Platzhalter `TEMP.…`.
- Kardinalität, Auswahl und Bedingung nach den bisherigen Konventionen (Name bzw. Beschreibung); eine Transaktion mit echten Angaben folgt später.
- Aufbau mit 70 Projektdateien aus ART-DECOR® abgeglichen: `desc` immer vorhanden, ganze Codesysteme als `completeCodeSystem`, neue ValueSets statisch gebunden, Code-Assoziationen mit `equivalence`.

## 0.9.0 – 2026-12-14

**Robuste Eingaben**

- Jede Datei (Modell, Datensatz aus ART-DECOR®, Bausteine, Zwischenablage, Versionen) wird vollständig geprüft, _bevor_ etwas ersetzt wird: nicht lesbare Dateien werden mit Fundstelle abgewiesen, bereinigbare Auffälligkeiten (Zahl statt Text, Kardinalität „eins“, leere Listeneinträge, doppelte IDs) vor dem Laden aufgelistet.
- Export- und Bausteindateien werden erkannt, wenn sie versehentlich als Modell geladen werden; Dateien aus einer neueren Version werden mit verständlicher Meldung abgewiesen.
- Schutz der Darstellung: Tritt beim Anzeigen ein Fehler auf, wird die letzte Änderung zurückgenommen, statt einen fehlerhaften Stand zu speichern.
- Startschutz: Ist der gespeicherte Stand nicht lesbar, wird nichts überschrieben; angeboten werden Rohdaten-Sicherung, automatische Sicherungen oder ein Neubeginn.

**Sicherer Stand**

- Rückgängig/Wiederholen umfasst jetzt auch den ART-DECOR®-Ausgangsstand (z. B. nach „Version wiederherstellen“ oder „Datensatz laden“).
- Plausibilitätsprüfung vor dem Export als Änderungen: kein gemeinsames Element mit dem Ausgangsstand oder doppelte ART-DECOR®-Bezüge sperren den Export; mehr als 20 % gelöschte Elemente müssen ausdrücklich bestätigt werden.
- Mehrere Tabs: ein zweiter Tab öffnet nur zur Ansicht (folgt den Änderungen, Bearbeitung übernehmbar); speichert ein anderer Tab unerwartet, hört dieser auf zu speichern statt zu überschreiben.
- Ehrlicher Speicherstatus: zeigt an, ob im Schnellspeicher, in der Datenbank oder gar nicht gespeichert wurde.

**Qualitätsschranke und Versionierung**

- Export-Schranke: Fehler sperren den Export (Fundstellen anklickbar), Warnungen brauchen eine Bestätigung; Ein-Klick-Korrektur „Kardinalität aus den Namen entfernen“.
- Werkzeug-Version (`werkzeug`) und Prüfergebnis (`pruefung`) in Exportdateien; Werkzeug-Version auch in Modell- und Bausteindateien.
- Eigene Rückfragen statt Browser-Dialogen: nennen die Folgen und ob Rückgängig möglich ist.

## 0.8.0

Übersichtlichere Oberfläche: Ansichten (Struktur, Terminologie, Prüfung, Änderungen, Referenz-Abgleich), Menüs Datei/Ansicht/Hilfe, ziehbare Spalten, Fokus-Modus, Tastatur-Modellierung, Hover-Karte.

## 0.7.0

Versionen mit vollständigem Inhalt und Vergleich, automatische Sicherungen (IndexedDB), Dokumentation (HTML/PDF), Export als FHIR Logical Model, Logik in Modulen mit Tests.

## 0.6.0

Referenzmodell (FHIR-Paket, z. B. EU-Patient-Summary) als Vorlage und farbiger Abgleich; EU-Bindungen als ValueSets.

## 0.5.0

Laden aus ART-DECOR® über ein Import-Werkzeug, Änderungsansicht, Auswahlgruppen, Bedingungen, Mehrfachauswahl, Kopieren/Einfügen, Befehlspalette.

## 0.4.0

Neutrales Beispielmodell; Vorbereitung für die Veröffentlichung.

## 0.3.0

Bausteinbibliothek, eigene Bausteine, Codesystem-Auswahl im ValueSet-Editor.

## 0.2.0

Klickbarer Entwurf der Modellierungsfläche.
