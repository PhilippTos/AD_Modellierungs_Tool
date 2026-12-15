// AD-Mod – Modultests: Kern: Hilfen, Codesysteme, Obligations.  Aufruf: npm test (alle) oder node --test tests/unit/core.test.js
"use strict";
const { C, S, ok, sample, nameOfIn } = require("../helpers/lib");

(async () => {
  // ---------- Kern ----------
  const m = sample();
  const nameOf = nameOfIn(m);
  const all = C.allNodes(m.nodes);
  const byName = (nm) => all.find((x) => x.name.de === nm);
  ok(C.fullName(byName("Diagnose-Code"), "de") === "Diagnose-Code [1..1]", "Name mit Kardinalität");
  ok(C.fullName(byName("Bemerkung"), "de") === "Bemerkung" && C.card(byName("Bemerkung")) === "?..?", "unbekannte Kardinalität ohne Anhang");
  ok(
    C.condSentence(byName("Feststellungsdatum"), nameOf) === "Bedingung: Erforderlich, wenn „Klinischer Status“ angegeben ist; sonst optional.",
    "Bedingungssatz",
    C.condSentence(byName("Feststellungsdatum"), nameOf),
  );
  ok(C.composedDesc(byName("Feststellungsdatum"), "de", nameOf).startsWith("Bedingung:"), "Bedingung in der Beschreibung");
  ok(C.csValid(C.SCT) && C.csValid("http://x.org/cs") && !C.csValid("SNOMED") && C.csValid(C.AD_HOC), "Codesystem-Prüfung");
  ok(C.csMigrate("LOINC") === C.LNC && C.csUri(C.SCT) === "http://snomed.info/sct" && C.csUri("1.2.3") === "urn:oid:1.2.3", "Codesystem-Umwandlung");
  ok(C.escHtml('<a href="x">&</a>') === "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;", "HTML-Escape");

  // ---------- Codesysteme aus Bindungstexten ----------
  const cst = C.csFromText("LOINC, SNOMED CT for coded results, dicom-cid-33-Modality, EMA SPOR SMS; ICD-10, Orphacode if rare disease is diagnosed");
  ok(
    cst.hits.map((h) => h.name).join() === "LOINC,SNOMED CT,DICOM (DCM),ICD-10 (WHO),Orphanet (ORPHAcode)" && cst.rest.join() === "EMA SPOR SMS",
    "Codesysteme erkannt, Unbekanntes bleibt offen",
    cst,
  );
  ok(
    cst.hits[1].extra[0] === "for coded results" && cst.hits[2].extra[0] === "CID 33 Modality" && /ICD-10-GM/.test(cst.hits[3].note),
    "Zusätze und Hinweise (z. B. ICD-10-GM)",
  );
  ok(
    C.csFromText("HL7 Data absent reason, hl7:Flag-status, BCP 47")
      .hits.map((h) => h.id)
      .join() === "http://terminology.hl7.org/CodeSystem/data-absent-reason,http://hl7.org/fhir/flag-status,urn:ietf:bcp:47",
    "HL7- und IETF-Codesysteme als kanonische URL",
  );
  ok(
    C.CS_TABLE.every((c) => C.csValid(c.id) || /^urn:ietf:bcp:/.test(c.id)) && C.csName("2.16.840.1.113883.6.73") === "ATC (WHO)",
    "Tabelle: gültige OIDs/URLs, Namen bekannt",
  );

  // ---------- Obligations ----------
  const ob = { prod: "SHALL", disp: "SHOULD", proc: "", src: "EHDS-1.0.0" };
  ok(C.oblText(ob) === "Erzeuger muss befüllen · Empfänger soll anzeigen", "Kurztext", C.oblText(ob));
  const op = C.oblProp({ obl: ob });
  ok(
    op.name === "EHDS-1.0.0-Obligation-1" && op.value === "befüllen: SHALL; anzeigen: SHOULD" && JSON.stringify(C.oblFromProp(op)) === JSON.stringify(ob),
    "als Eigenschaft und zurück",
    op,
  );
  ok(
    C.oblProp({ obl: { prod: "", disp: "", proc: "", src: "" } }) === null && C.oblFromProp({ name: "Arbeitspaket", value: "x" }) === null,
    "leere Obligation wird nicht exportiert",
  );
  const so = S.modelFile({
    model: {
      nodes: [
        { type: "item", name: { de: "A" }, dtype: "code", obl: { prod: "shall", disp: "SOLL" }, cs: ["2.16.840.1.113883.6.96", 5] },
        { type: "item", name: { de: "B" } },
      ],
    },
  });
  ok(
    so.ok &&
      so.model.nodes[0].obl.prod === "SHALL" &&
      so.model.nodes[0].obl.disp === "" &&
      so.model.nodes[0].cs.length === 2 &&
      so.model.nodes[1].cs === null &&
      so.fixes.some((f) => /SOLL/.test(f.text)),
    "Schema: Obligation und Codesysteme geprüft",
    so.model && so.model.nodes,
  );

  const sh = S.modelFile({
    model: {
      nodes: [
        { type: "item", name: { de: "A" }, herkunft: { art: "eu", quelle: "EHDS-1.0.0", abdruck: '{"card":"0..1"}', kids: "x" } },
        { type: "item", name: { de: "B" }, herkunft: 7 },
      ],
    },
  });
  ok(
    sh.ok &&
      sh.model.nodes[0].provenance.kind === "reference" &&
      sh.model.nodes[0].provenance.snapshot.card === "0..1" &&
      sh.model.nodes[0].provenance.childCount === 0 &&
      !sh.model.nodes[1].provenance &&
      sh.fixes.some((f) => /Herkunft/.test(f.text)),
    "Schema: Herkunft geprüft",
  );
})().catch((e) => {
  require("node:test").test("Ausnahme beim Ausführen der Tests", () => {
    throw e;
  });
});
