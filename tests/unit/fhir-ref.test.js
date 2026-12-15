// AD-Mod – Modultests: Referenzmodelle aus FHIR-Paketen (fhir-ref.js).  Aufruf: npm test (alle) oder node --test tests/unit/fhir-ref.test.js
"use strict";
const { C, R, X, ok, sample, nameOfIn } = require("../helpers/lib");

(async () => {
  const m = sample();
  const nameOf = nameOfIn(m);
  const all = C.allNodes(m.nodes);
  // ---------- Referenzmodell aus Paket ----------
  const files = [{ name: "sd.json", text: async () => JSON.stringify(X.build(m, { nameOf }).bundle) }];
  const pk = await R.readFiles(files);
  ok(Object.keys(pk.models).length === 1 && pk.models[pk.rootUrl].elements.length === all.length + 1, "Bundle als Referenz gelesen");

  // ---------- Referenzpaket: Obligations, Herkunft, Kopfdaten ----------
  const U = "http://example.org/fhir/SD/";
  const el2 = (p, extra) =>
    Object.assign({ id: p, path: p, min: 0, max: "1", short: p.split(".").pop(), definition: "Def " + p, base: { path: p } }, extra || {});
  const oblExt = (code, actor) => ({
    url: "http://hl7.org/fhir/StructureDefinition/obligation",
    extension: [
      { url: "code", valueCode: code },
      { url: "actor", valueCanonical: "https://example.org/actor-" + actor },
    ],
  });
  const testDoc = {
    resourceType: "StructureDefinition",
    url: U + "TestDoc",
    name: "TestDoc",
    kind: "logical",
    derivation: "specialization",
    snapshot: {
      element: [
        el2("TestDoc"),
        el2("TestDoc.header", { min: 1, type: [{ code: "Base" }], base: { path: "TestDataSet.header" } }),
        el2("TestDoc.header.author", { type: [{ code: "string" }], base: { path: "TestDataSet.header.author" } }),
        el2("TestDoc.problem", {
          min: 1,
          type: [{ code: "CodeableConcept" }],
          binding: { strength: "preferred", description: "SNOMED CT, ICD-10" },
          requirements: "ISO IPS",
          comment: "Kommentar zum Problem",
        }),
        el2("TestDoc.period", { type: [{ code: "Period" }] }),
        el2("TestDoc.status", { type: [{ code: "code" }], binding: { strength: "preferred", description: "HL7 Condition Clinical Status Codes" } }),
      ],
    },
  };
  const prof = (name, els) => ({
    resourceType: "StructureDefinition",
    url: U + name,
    name,
    kind: "logical",
    derivation: "constraint",
    baseDefinition: U + "TestDoc",
    snapshot: { element: els },
  });
  const pkgJ = {
    name: "test.pkg",
    version: "0.1.0",
    fhirVersions: ["5.0.0"],
    date: "20260101120000",
    license: "CC0-1.0",
    dependencies: { "hl7.terminology.r5": "7.1.0" },
  };
  const refR = R.collect(
    [
      testDoc,
      prof("TestDocObligations", [
        el2("TestDoc.problem", {
          extension: [oblExt("SHALL:able-to-populate", "producer"), oblExt("SHALL:display", "consumer"), oblExt("SHOULD:process", "consumer")],
        }),
        el2("TestDoc.status:slice", { extension: [oblExt("SHOULD:able-to-populate", "producer")] }),
      ]),
      prof("TestDocLaboratoryObligations", [el2("TestDoc.problem", { extension: [oblExt("SHOULD:able-to-populate", "producer")] })]),
      { resourceType: "ActorDefinition", url: "https://example.org/actor-producer", title: "Producer", type: "system" },
    ],
    pkgJ,
  );
  const tm = refR.models[U + "TestDoc"];
  ok(
    Object.keys(refR.models).length === 1 && JSON.stringify(Object.keys(tm.obl).sort()) === '["","Laboratory"]',
    "Profile aufgelöst, Obligations je Kontext beim Basismodell",
    Object.keys(refR.models),
  );
  ok(
    JSON.stringify(R.obligationFor(tm, "TestDoc.problem", "")) === '{"prod":"SHALL","disp":"SHALL","proc":"SHOULD"}' &&
      R.obligationFor(tm, "TestDoc.problem", "Laboratory").prod === "SHOULD" &&
      R.obligationFor(tm, "TestDoc.status", "Laboratory").prod === "SHOULD",
    "Obligation im Kontext, Rückfall auf allgemein, Slices zugeordnet",
  );
  const tp = tm.elements.find((e) => e.p === "TestDoc.problem"),
    th = tm.elements.find((e) => e.p === "TestDoc.header");
  ok(tp.r === "ISO IPS" && tp.c === "Kommentar zum Problem" && th.ib === "TestDataSet" && !tp.ib, "Herkunft, Kommentar und geerbte Kopfdaten");
  ok(
    refR.meta.date === "2026-01-01" &&
      refR.meta.license === "CC0-1.0" &&
      refR.meta.actors[0].title === "Producer" &&
      refR.meta.profiles === 2 &&
      refR.meta.deps[0] === "hl7.terminology.r5#7.1.0",
    "Paketangaben",
    refR.meta,
  );
  ok(R.contextOf("EHDSLaboratoryReport") === "Laboratory" && R.contextOf("EHDSPatientSummary") === "", "Kontext aus der Wurzel");

  // ---------- package.tgz (ustar, gzip) ----------
  // kleines Paket im Speicher: package/package.json und eine StructureDefinition, ein Dateiname über 100 Zeichen (Erweiterung „L“)
  const tarEntry = (name, text) => {
    const data = Buffer.from(text, "utf8"),
      blocks = [];
    const header = (nm, size, type) => {
      const h = Buffer.alloc(512);
      h.write(nm.slice(0, 100), 0);
      h.write("0000644\0", 100);
      h.write("0000000\0", 108);
      h.write("0000000\0", 116);
      h.write(size.toString(8).padStart(11, "0") + "\0", 124);
      h.write("00000000000\0", 136);
      h.write(type, 156);
      h.write("ustar\0", 257);
      h.write("00", 263);
      h.write("        ", 148);
      let sum = 0;
      for (const b of h) sum += b;
      h.write(sum.toString(8).padStart(6, "0") + "\0 ", 148);
      return h;
    };
    const pad = (b) => Buffer.concat([b, Buffer.alloc((512 - (b.length % 512)) % 512)]);
    if (name.length > 100) {
      const ln = Buffer.from(name + "\0", "utf8");
      blocks.push(header("././@LongLink", ln.length, "L"), pad(ln));
    }
    blocks.push(header(name, data.length, "0"), pad(data));
    return Buffer.concat(blocks);
  };
  const longName = "package/" + "x".repeat(110) + "/StructureDefinition-TestDoc.json";
  const tar = Buffer.concat([
    tarEntry("package/package.json", JSON.stringify(pkgJ)),
    tarEntry(longName, JSON.stringify(testDoc)),
    tarEntry("package/other/validation-summary.json", "{ kein gültiges Paketteil }"),
    Buffer.alloc(1024),
  ]);
  const tgz = new Blob([require("zlib").gzipSync(tar)]);
  const entries = await R.readTgz(tgz);
  ok(
    Object.keys(entries).includes(longName) && Object.keys(entries).includes("package/package.json"),
    "package.tgz gelesen, lange Dateinamen aufgelöst",
    Object.keys(entries),
  );
  const fromTgz = await R.readFiles([Object.assign(tgz, { name: "package.tgz" })]);
  ok(fromTgz.models[U + "TestDoc"] && fromTgz.version === "0.1.0" && fromTgz.label === "test-pkg", "Paket aus package.tgz: Modelle und Paketangaben", {
    v: fromTgz.version,
    l: fromTgz.label,
  });
  await R.readFiles([{ name: "leer.json", text: async () => "{}" }]).then(
    () => ok(false, "Datei ohne logisches Modell wird abgewiesen"),
    (e) => ok(/keine logischen Modelle/.test(e.message), "Datei ohne logisches Modell wird abgewiesen", e.message),
  );
})().catch((e) => {
  require("node:test").test("Ausnahme beim Ausführen der Tests", () => {
    throw e;
  });
});

// Typ-Slices einer Auswahl (EU-Obligation-Profile): eigene Obligation je Datentyp, Element behält die stärkste
{
  const ob = (code, actor) => ({
    url: "http://hl7.org/fhir/StructureDefinition/obligation",
    extension: [
      { url: "code", valueCode: code },
      { url: "actor", valueCanonical: "http://example.org/ActorDefinition/" + actor },
    ],
  });
  const sd = {
    snapshot: {
      element: [
        { id: "M.date[x]", path: "M.date[x]", extension: [ob("SHALL:able-to-populate", "actor-producer")] },
        { id: "M.date[x]:dateDateTime", path: "M.date[x]", extension: [ob("SHALL:able-to-populate", "actor-producer")] },
        { id: "M.date[x]:datePeriod", path: "M.date[x]", extension: [ob("SHOULD:able-to-populate", "actor-producer"), ob("SHALL:display", "actor-consumer")] },
      ],
    },
  };
  const o = R.obligationsOf(sd);
  ok(
    o["M.date[x]"].prod === "SHALL" &&
      o["M.date[x]:datePeriod"].prod === "SHOULD" &&
      o["M.date[x]:datePeriod"].disp === "SHALL" &&
      o["M.date[x]:dateDateTime"].prod === "SHALL",
    "Typ-Slices: eigene Obligation je Datentyp, Element mit der stärksten",
    o,
  );
}
