// AD-Mod – Modultests: Mapping-Kataloge (catalog.js) und Mappings zu anderen Systemen (core.js).
// Aufruf: npm test (alle) oder node --test tests/unit/catalog.test.js
"use strict";
const { C, K, X, DOC, ok, sample, nameOfIn } = require("../helpers/lib");
const FIX = require("../helpers/catalog-fixture");

// ---------- Katalog lesen ----------
const r = K.parse(FIX);
ok(r.ok && r.catalog.prefix === "xBDT" && r.catalog.entries.length === 5 && r.dropped === 2, "Katalog gelesen, doppelte und leere Einträge übersprungen", {
  n: r.catalog && r.catalog.entries.length,
  dropped: r.dropped,
});
ok(!K.parse({ format: "anders", entries: [] }).ok && /unbekanntes Format/.test(K.parse({ format: "x" }).errors[0]), "falsches Format abgewiesen");
ok(!K.parse({ format: "ad-mod-catalog-1", propertyPrefix: "x y", entries: [{ code: "1" }] }).ok, "ungeeignetes Kürzel abgewiesen");
const cat = r.catalog;

// ---------- Suche und Vorschläge ----------
ok(K.search(cat, "100")[0].code === "1001" && K.search(cat, "1003")[0].code === "1003", "Suche nach Code (Anfang, genau)");
ok(
  K.search(cat, "geburt")[0].code === "1003" && K.search(cat, "gewicht").some((e) => e.code === "2001"),
  "Suche nach Wörtern im Namen (auch abweichende Namen)",
);
ok(K.entryText(K.index(cat).get("1001")) === "1001 · Familienname (a, ≤40)", "Kurztext eines Eintrags");
const item = (de, dtype, extra) => Object.assign({ type: "item", name: { de, en: "" }, dtype, constraints: null }, extra || {});
const sg = K.suggest(cat, item("Geburtsdatum des Patienten", "date"), 3);
ok(
  sg[0] && sg[0].e.code === "1003",
  "Vorschlag aus dem Namen („Geburtsdatum des Patienten“ → 1003)",
  sg.map((x) => x.e.code),
);
ok(K.suggest(cat, item("Gewicht", "decimal"), 3)[0].e.code === "2001", "Vorschlag über abweichenden Namen („Gewicht“ → 2001)");
ok(!K.suggest(cat, item("Blutdruck", "quantity"), 3).length, "kein Vorschlag ohne passende Wörter");

// ---------- Prüfung ----------
const iss = (n, v) => K.check(cat, n, v).map((i) => i.sev + ":" + i.text);
ok(iss(item("Name", "string"), "9999")[0] === "warn:xBDT 9999: nicht im Katalog xBDT 9.9-test", "unbekannte Feldkennung → Warnung");
ok(/Datentyp im Modell passt nicht/.test(iss(item("Geburtsdatum", "string"), "1003").join()), "Typ passt nicht (Datum ↔ Zeichenkette) → Hinweis");
ok(!iss(item("Geburtsdatum", "date"), "1003").length, "Datum ↔ d passt");
ok(
  /höchstens 40 Zeichen – Höchstlänge im Modell nicht gesetzt/.test(iss(item("Name", "string"), "1001").join()),
  "Länge aus dem Katalog: Höchstlänge fehlt → Hinweis",
);
ok(!iss(item("Name", "string", { constraints: { maxLength: 40 } }), "1001").length, "Höchstlänge passend: kein Hinweis");
ok(K.codesOf(" 1001, 1002;1003 ").join() === "1001,1002,1003", "mehrere Codes im Mapping");

// ---------- Mappings am Eintrag ----------
const n = { props: [{ name: "Andere-1", value: "x" }] };
C.mapSet(n, "xBDT", "1001", "aus Testsatz");
ok(C.mapGet(n, "xBDT") === "1001" && C.mapComment(n, "xBDT") === "aus Testsatz" && n.props.length === 3, "Mapping und Kommentar als Eigenschaften", n.props);
C.mapSet(n, "xBDT", "1002");
ok(C.mapGet(n, "xBDT") === "1002" && C.mapComment(n, "xBDT") === "aus Testsatz", "Code ändern lässt den Kommentar stehen");
ok(
  C.mappingsOf(n).length === 1 && C.isMapProp("xBDT-Mapping-1") && C.isMapProp("xBDT-Mapping-Kommentar-1") && !C.isMapProp("FHIR-Mapping-1"),
  "Mappings erkannt",
);
C.mapSet(n, "xBDT", null);
ok(C.mapGet(n, "xBDT") === null && n.props.length === 1, "Mapping entfernen löscht auch den Kommentar");

// ---------- Exporte ----------
const m = sample();
const nn = C.allNodes(m.nodes).find((x) => x.name.de === "Feststellungsdatum");
C.mapSet(nn, "xBDT", "1003", "Testkommentar");
const els = X.build(m, { nameOf: nameOfIn(m) }).sd.snapshot.element;
const fe = els.find((e) => e.mapping && e.mapping.some((x) => x.identity === "xbdt"));
ok(
  fe && fe.mapping.find((x) => x.identity === "xbdt").map === "1003" && /Testkommentar/.test(fe.mapping.find((x) => x.identity === "xbdt").comment || ""),
  "FHIR Logical Model: xBDT als mapping mit Kommentar",
);
ok(/<b>xBDT<\/b>: 1003 – Testkommentar/.test(DOC.build(m, { nameOf: nameOfIn(m) })), "Dokumentation nennt das xBDT-Mapping");

// Treffer über die Bezeichnung in einer Satzart und über Synonyme
const sd = K.suggest(cat, item("Datum", "date"), 3)[0];
ok(
  sd && sd.e.code === "1003" && K.entryText(sd.e, sd.via) === "1003 · Datum (d, 8) – in 9002",
  "Treffer über die Bezeichnung in einer Satzart wird so angezeigt",
  sd && K.entryText(sd.e, sd.via),
);
ok(K.suggest(cat, item("Körpergewicht", "decimal"), 3)[0].e.code === "2001", "Synonym: Körpergewicht → Gewicht");
