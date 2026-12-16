// AD-Mod – gemeinsame Hilfen der Modultests (tests/unit): Module aus app/lib laden, Beispielmodell, Prüfhilfe.
"use strict";
const fs = require("fs"),
  path = require("path"),
  vm = require("vm");
const LIB = path.join(__dirname, "..", "..", "app", "lib");
const ctx = vm.createContext({ console, Response, Blob, TextDecoder, DecompressionStream, structuredClone });
ctx.globalThis = ctx;
for (const f of ["core.js", "schema.js", "diff.js", "outline.js", "fhir-ref.js", "fhir-export.js", "doc-export.js", "decor-export.js", "catalog.js"])
  vm.runInContext(fs.readFileSync(path.join(LIB, f), "utf8"), ctx, { filename: path.join(LIB, f) });
const { core: C, schema: S, diff: D, outline: O, fhirRef: R, fhirExport: X, docExport: DOC } = ctx.ADM;

const { test } = require("node:test");
const assert = require("node:assert/strict");
// jede Prüfung wird ein eigener Test; die Bedingung wird sofort ausgewertet (die Abschnitte bauen aufeinander auf)
const ok = (cond, name, info) => test(name, () => assert.ok(cond, info !== undefined ? "→ " + JSON.stringify(info) : name));

// kleines Modell wie im Tool (bereits normalisiert)
let idc = 0;
const node = (type, de, min, max, extra) =>
  Object.assign(
    {
      id: "t" + ++idc,
      type,
      name: { de, en: "" },
      desc: { de: "", en: "" },
      min,
      max,
      conf: min > 0 ? "R" : "O",
      status: "draft",
      props: [],
      ta: [],
      vs: null,
      fixed: null,
      fhir: null,
      condition: null,
      obl: null,
      cs: null,
      constraints: null,
      provenance: null,
    },
    type === "group" ? { children: [], open: true, choice: false } : { dtype: null },
    extra || {},
  );
function sample() {
  idc = 0;
  const code = node("item", "Diagnose-Code", 1, 1, {
    dtype: "code",
    fhir: "Condition.code",
    vs: {
      mode: "new",
      name: "",
      displayName: { de: "Diagnosen", en: "" },
      desc: "",
      status: "draft",
      version: "",
      strength: "required",
      ref: "",
      concepts: [
        { code: "123", system: C.SCT, display: "Beispiel", type: "L" },
        { code: "UNK", system: C.NF_OID, display: "unbekannt", type: "E" },
      ],
      includes: [C.LNC],
      note: "",
    },
    props: [
      { name: "EHDS-1.0.0-Mapping-1", value: "EHDSPatientSummary.problems.problem.problem" },
      { name: "EHDS-1.0.0-Mapping-Overlap-1", value: "enger" },
      { name: "Arbeitspaket", value: "AP 1" },
    ],
  });
  const status = node("item", "Klinischer Status", 0, 1, {
    dtype: "code",
    vs: {
      mode: "ref",
      ref: "http://hl7.org/fhir/ValueSet/condition-clinical",
      displayName: { de: "Status", en: "" },
      strength: "preferred",
      concepts: [],
      includes: [],
    },
  });
  const datum = node("item", "Feststellungsdatum", 0, 1, {
    dtype: "date",
    conf: "C",
    condition: { rules: [{ ref: "t2", op: "present", value: "", then: "R" }], otherwise: "O", text: "" },
  });
  const kat = node("item", "Kategorie", 1, 1, {
    dtype: "code",
    fixed: { code: "problem-list-item", system: "http://terminology.hl7.org/CodeSystem/condition-category", display: "Problem List Item", value: "" },
  });
  const auswahl = node("group", "Code-Auswahl", 1, 1, {
    choice: true,
    children: [node("item", "ICD-10-GM", 0, 1, { dtype: "code" }), node("item", "Freitext", 0, 1, { dtype: "string" })],
  });
  const diag = node("group", "Diagnosen", 0, "*", {
    children: [code, status, datum, kat, auswahl],
    ta: [{ code: "11450-4", system: C.LNC, display: "Problem list" }],
  });
  const top = node("group", "Kurzbefund", 1, 1, { children: [diag, node("item", "Bemerkung", null, null, { dtype: "text" })] });
  return { format: "ad-mod-1", name: { de: "Kurzbefund (Test)", en: "Short report" }, ziel: { projekt: "demo-", datensatz: "Test" }, nodes: [top] };
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const nameOfIn = (m) => (id) => {
  const f = C.allNodes(m.nodes).find((x) => x.id === id);
  return f ? f.name.de : null;
};

// einfache Wohlgeformtheitsprüfung: Tags paarweise, Attribute in Anführungszeichen, keine rohen & oder < im Text
const wellFormed = (xml) => {
  const body = xml.replace(/<\?[\s\S]*?\?>/g, "").replace(/<!--[\s\S]*?-->/g, "");
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/.test(body)) return "rohes &";
  const st = [];
  let m;
  const re = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|</g;
  while ((m = re.exec(body))) {
    if (!m[2]) return "unvollständiges Tag";
    if (m[1]) {
      if (st.pop() !== m[2]) return "Tag " + m[2] + " falsch geschlossen";
    } else if (!m[4]) st.push(m[2]);
  }
  return st.length ? "offen: " + st.join(",") : "";
};

module.exports = { ADM: ctx.ADM, C, S, D, O, R, X, DOC, XD: ctx.ADM.decorExport, K: ctx.ADM.catalog, ok, node, sample, clone, nameOfIn, wellFormed };
