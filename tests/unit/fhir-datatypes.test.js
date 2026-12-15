// AD-Mod – Modultests: Wertangaben nach den FHIR-Datentypen (build.fhir.org/datatypes.html).
// Aufruf: npm test (alle) oder node --test tests/unit/fhir-datatypes.test.js
"use strict";
const { C, ok } = require("../helpers/lib");

const lim = (o) => Object.assign({ minLength: null, maxLength: null, timePrecision: "", ranges: [], defaultValue: "" }, o);
const mk = (dtype, constraints, fixed) => ({
  type: "item",
  dtype,
  constraints: constraints || null,
  fixed: fixed ? { code: "", system: "", display: "", value: fixed } : null,
  name: { de: "x" },
});
const iss = (n) => C.constraintIssues(n).map((i) => i.text);

// Einteilung
const all = C.DT_GROUPS.flatMap(([, k]) => k);
ok(all.length === Object.keys(C.DT).length && Object.keys(C.DT).every((k) => all.includes(k)), "jeder Datentyp gehört genau einer FHIR-Gruppe an", all);
ok(
  C.DT_GROUPS[0][1].includes("date") &&
    C.DT_GROUPS[0][1].includes("boolean") &&
    C.DT_GROUPS[1][1].includes("quantity") &&
    C.DT_GROUPS[1][1].includes("identifier"),
  "einfache (primitive) und allgemeine (general-purpose) Datentypen wie in FHIR",
);
ok(C.DT_FHIR.datetime === "dateTime" && C.DT_FHIR.currency === "Money" && C.DT_FHIR.count === "integer (Count)", "FHIR-Typ je Datentyp");

// Zeitgenauigkeit
ok(
  C.precisionsOf("date").join() === "Y,YM,YMD" && C.precisionsOf("datetime").join() === "Y,YM,YMD,YMDHMS",
  "date ohne Uhrzeit, dateTime mit Uhrzeit nur auf die Sekunde",
);
ok(/gibt es bei FHIR date nicht/.test(iss(mk("date", lim({ timePrecision: "YMDHM" })))[0] || ""), "date mit Minute → Hinweis");
ok(/gibt es bei FHIR dateTime nicht/.test(iss(mk("datetime", lim({ timePrecision: "YMDHM!" })))[0] || ""), "dateTime mit Minute → Hinweis");
ok(!iss(mk("datetime", lim({ timePrecision: "YMDHMS" }))).length, "dateTime auf die Sekunde: kein Hinweis");

// Länge, Anzahl, Dezimalzahl, Dauer, Währung
ok(
  iss(mk("string", lim({ maxLength: 2000000 }))).some((t) => /Grenze von FHIR string/.test(t)),
  "Höchstlänge über 1 048 576 → Hinweis",
);
const cnt = iss(mk("count", lim({ ranges: [{ unit: "", min: -1, max: 2.5, fractionDigits: null }] })));
ok(cnt.some((t) => /nicht negativ/.test(t)) && cnt.some((t) => /nur ganze Zahlen/.test(t)), "Anzahl: negativ und nicht ganzzahlig → Hinweise", cnt);
ok(
  iss(mk("decimal", lim({ ranges: [{ unit: "", min: 0, max: 1, fractionDigits: 18 }] }))).some((t) => /höchstens 17/.test(t)),
  "decimal: mehr als 17 Nachkommastellen → Hinweis",
);
ok(
  iss(mk("duration", lim({ ranges: [{ unit: "Tage", min: 0, max: 3, fractionDigits: null }] }))).some((t) => /keine UCUM-Zeiteinheit/.test(t)),
  "Dauer: „Tage“ → UCUM-Zeiteinheit erwartet",
);
ok(!iss(mk("duration", lim({ ranges: [{ unit: "d", min: 0, max: 3, fractionDigits: null }] }))).length, "Dauer in „d“: kein Hinweis");
ok(
  iss(mk("currency", lim({ ranges: [{ unit: "Euro", min: 0, max: 9, fractionDigits: 2 }] }))).some((t) => /ISO 4217/.test(t)),
  "Währung „Euro“ → ISO-4217-Code erwartet",
);
ok(!iss(mk("currency", lim({ ranges: [{ unit: "EUR", min: 0, max: 9, fractionDigits: 2 }] }))).length, "Währung EUR: kein Hinweis");

// fester Wert und Vorgabewert nach FHIR-Mustern (auch ohne weitere Wertangaben)
ok(/kein FHIR date/.test(iss(mk("date", null, "15.12.2026"))[0] || ""), "fester Wert „15.12.2026“ ist kein FHIR date");
ok(!iss(mk("date", null, "2026-12")).length, "fester Wert „2026-12“ (Monat) ist ein FHIR date");
ok(/kein FHIR dateTime/.test(iss(mk("datetime", null, "2026-12-15T10:30"))[0] || ""), "dateTime ohne Sekunden und Zeitzone → Hinweis");
ok(
  !iss(mk("datetime", null, "2026-12-15T10:30:00+01:00")).length && !iss(mk("datetime", null, "2026-12-15")).length,
  "dateTime mit Zeitzone bzw. nur Datum: gültig",
);
ok(/nur true oder false/.test(iss(mk("boolean", lim({ defaultValue: "ja" })))[0] || ""), "Boolean-Vorgabewert „ja“ → Hinweis");
ok(/ganze Zahl ≥ 0/.test(iss(mk("count", null, "-3"))[0] || ""), "Anzahl-Festwert −3 → Hinweis");
