// AD-Mod – Modultests: FHIR Logical Model (fhir-export.js).  Aufruf: npm test (alle) oder node --test tests/unit/fhir-export.test.js
"use strict";
const { C, R, X, ok, sample, nameOfIn } = require("../helpers/lib");

(async () => {
  const m = sample();
  const nameOf = nameOfIn(m);
  const all = C.allNodes(m.nodes);
  // ---------- FHIR Logical Model ----------
  for (const fv of ["4.0.1", "5.0.0"]) {
    const out = X.build(m, { fhirVersion: fv, baseUrl: "http://example.org/fhir/", nameOf });
    const sd = out.sd,
      els = sd.snapshot.element,
      paths = els.map((e) => e.path);
    ok(sd.kind === "logical" && sd.fhirVersion === fv && sd.url === "http://example.org/fhir/StructureDefinition/" + sd.name, `${fv}: Kopfdaten`, {
      kind: sd.kind,
      url: sd.url,
    });
    ok(els.length === all.length + 1, `${fv}: ein Element je Knoten (+ Wurzel)`, els.length);
    ok(
      new Set(paths).size === paths.length && paths.every((p) => p === sd.name || paths.includes(p.slice(0, p.lastIndexOf(".")))),
      `${fv}: Pfade eindeutig, Elternteil vorhanden`,
    );
    ok(
      paths.every((p) => p.split(".").every((s) => /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(s))),
      `${fv}: gültige Elementnamen`,
    );
    const grp = els.find((e) => e.short === "Diagnosen");
    ok(
      grp.type[0].code === (fv === "5.0.0" ? "Base" : "BackboneElement") && grp.max === "*",
      `${fv}: Gruppe als ${fv === "5.0.0" ? "Base" : "BackboneElement"}`,
    );
    const dc = els.find((e) => e.short === "Diagnose-Code");
    ok(
      dc.type[0].code === "CodeableConcept" && dc.binding.strength === "required" && /\/ValueSet\/Diagnosen$/.test(dc.binding.valueSet),
      `${fv}: Kode mit Bindung an neues ValueSet`,
      dc.binding,
    );
    ok(
      dc.mapping.some((x) => x.identity === "fhir" && x.map === "Condition.code") &&
        dc.mapping.some((x) => x.identity === "ehds-1-0-0" && /Overlap: enger/.test(x.comment)),
      `${fv}: Mappings FHIR und EHDS`,
    );
    ok(/Arbeitspaket: AP 1/.test(dc.comment), `${fv}: weitere Eigenschaften im Kommentar`);
    const vs = out.valueSets.find((v) => /Diagnosen$/.test(v.url));
    ok(
      vs &&
        vs.compose.include.some((i) => i.system === "http://loinc.org" && !i.concept) &&
        vs.compose.include.some((i) => i.system === "http://snomed.info/sct" && i.concept[0].code === "123"),
      `${fv}: ValueSet mit ganzem Codesystem und Konzepten`,
    );
    const kat = els.find((e) => e.short === "Kategorie");
    ok(kat.patternCodeableConcept && kat.patternCodeableConcept.coding[0].code === "problem-list-item", `${fv}: fester Wert als pattern`);
    const ausw = els.find((e) => e.short === "Code-Auswahl");
    ok(ausw.constraint && /count\(\) >= 1 and .*count\(\) <= 1/.test(ausw.constraint[0].expression), `${fv}: Auswahl als Constraint`, ausw.constraint);
    const fd = els.find((e) => e.short === "Feststellungsdatum");
    ok(fd.condition && fd.constraint.some((c) => c.key === fd.condition[0] && /Klinischer Status/.test(c.human)), `${fd ? fv : ""}: Bedingung als Constraint`);
    ok(els.find((e) => e.short === "Diagnosen").code[0].code === "11450-4", `${fv}: Assoziation als code`);
    ok(
      out.warnings.some((w) => /Kardinalität unbekannt/.test(w)),
      `${fv}: Warnung bei unbekannter Kardinalität`,
    );
    ok(out.bundle.entry.length === 1 + out.valueSets.length, `${fv}: Bundle mit ValueSets`);
    // Rundweg: als Referenzmodell wieder einlesen
    const red = R.reduceSD(sd);
    ok(
      red.elements.length === els.length && red.elements.find((e) => e.s === "Diagnose-Code").b.st === "required",
      `${fv}: als Referenzmodell lesbar (Rundweg)`,
    );
  }
  ok(
    X.elementName("Straße & Hausnummer [0..1]") === "strasseHausnummer" && X.elementName("123 Test") === "e123Test",
    "Elementnamen aus deutschen Bezeichnungen",
  );
})().catch((e) => {
  require("node:test").test("Ausnahme beim Ausführen der Tests", () => {
    throw e;
  });
});
