// AD-Mod – Modultests: Slicing (Slice-Gruppe und Slices) – Hilfen, Eigenschaften für ART-DECOR®, Prüfung, Schema, Exporte.
// Aufruf: npm test (alle) oder node --test tests/unit/slicing.test.js
"use strict";
const { C, S, X, XD, DOC, ok, nameOfIn, wellFormed } = require("../helpers/lib");

const item = (id, de, extra) =>
  Object.assign(
    {
      id,
      type: "item",
      name: { de, en: "" },
      desc: { de: de + ".", en: "" },
      min: 0,
      max: 1,
      conf: "O",
      status: "draft",
      dtype: "identifier",
      vs: null,
      fixed: null,
      ta: [],
      fhir: null,
      props: [],
      condition: null,
      obl: null,
      cs: null,
      constraints: null,
      provenance: null,
      slice: null,
    },
    extra || {},
  );
const group = (id, de, children, extra) =>
  Object.assign(item(id, de), { type: "group", dtype: undefined, max: "*", children, choice: false, slicing: null }, extra || {});

// ---------- Hilfen ----------
ok(
  C.sliceNameFrom("Versichertennummer") === "versichertennummer" && C.sliceNameFrom("Lebenslange Arztnummer (LANR)") === "lebenslangeArztnummerLANR",
  "Slice-Name aus dem Namen vorgeschlagen",
  C.sliceNameFrom("Lebenslange Arztnummer (LANR)"),
);
ok(C.sliceNameFrom("Größe ä") === "groesseAe", "Umlaute im Vorschlag umschrieben", C.sliceNameFrom("Größe ä"));
const sl = { discriminator: "value", path: "system", rules: "open" };
ok(C.slicingText(sl) === "value: system · offen", "Kurztext des Slicings", C.slicingText(sl));

// ---------- Eigenschaften für ART-DECOR® (Hin- und Rückweg) ----------
const pg = C.slicingProp({ slicing: sl });
ok(pg.name === "FHIR-Slicing-1" && pg.value === "discriminator: value system; rules: open", "Slicing als Eigenschaft", pg);
ok(JSON.stringify(C.slicingFromProp(pg)) === JSON.stringify(sl), "Slicing aus der Eigenschaft zurückgelesen");
const ps = C.sliceProp({ slice: { name: "kvnr", value: "http://fhir.de/sid/gkv/kvid-10" } });
ok(ps.name === "FHIR-Slice-1" && ps.value === "kvnr = http://fhir.de/sid/gkv/kvid-10", "Slice als Eigenschaft", ps);
ok(
  JSON.stringify(C.sliceFromProp(ps)) === JSON.stringify({ name: "kvnr", value: "http://fhir.de/sid/gkv/kvid-10" }),
  "Slice aus der Eigenschaft zurückgelesen",
);
ok(C.slicingFromProp({ name: "FHIR-Slicing-1", value: "discriminator: kaputt; rules: xyz" }).discriminator === "value", "unbekannter Diskriminator → value");
ok(
  C.DERIVED_PROP_RE.test("FHIR-Slicing-1") &&
    C.DERIVED_PROP_RE.test("FHIR-Slice-1") &&
    C.DERIVED_PROP_RE.test("EHDS-Obligation-1") &&
    !C.DERIVED_PROP_RE.test("FHIR-Mapping-1"),
  "erzeugte Eigenschaften erkannt (Obligation, Slicing), FHIR-Mapping nicht",
);

// ---------- Prüfung ----------
const g = group("g1", "Identifikator", [
  item("s1", "Versichertennummer", { slice: { name: "kvnr", value: "http://fhir.de/sid/gkv/kvid-10" } }),
  item("s2", "Krankenhausnummer", { slice: { name: "kvnr", value: "" } }),
  item("s3", "Sonstige", { slice: { name: "nicht gültig!", value: "x" } }),
  item("s4", "Ohne Namen"),
]);
g.slicing = { discriminator: "value", path: "", rules: "open" };
const iss = C.slicingIssues(g).map((i) => i.id + ":" + i.sev + ":" + i.text);
ok(
  iss.some((t) => /^g1:warn:.*Pfad fehlt/.test(t)),
  "Prüfung: Diskriminator-Pfad fehlt",
  iss,
);
ok(
  iss.some((t) => /^s2:err:.*doppelt/.test(t)) && iss.some((t) => /^s2:warn:.*Unterscheidungswert fehlt/.test(t)),
  "Prüfung: doppelter Slice-Name, fehlender Wert",
  iss,
);
ok(
  iss.some((t) => /^s3:err:.*nur Buchstaben/.test(t)) && iss.some((t) => /^s4:warn:Slice-Name fehlt/.test(t)),
  "Prüfung: ungültiger und fehlender Slice-Name",
  iss,
);
g.max = 1;
ok(
  C.slicingIssues(g).some((i) => /wiederholbar/.test(i.text)),
  "Prüfung: zerlegtes Element nicht wiederholbar",
);
g.max = "*";

// ---------- Schema ----------
const sch = S.nodeList([
  {
    type: "group",
    name: { de: "Id" },
    choice: true,
    slicing: { discriminator: "foo", path: " system ", rules: "bar" },
    children: [{ type: "item", name: { de: "A" }, slice: { name: " a ", value: 3 } }],
  },
]);
const sg = sch.nodes[0];
ok(
  sch.ok && sg.slicing.discriminator === "value" && sg.slicing.path === "system" && sg.slicing.rules === "open" && sg.choice === false,
  "Schema: Slicing bereinigt, Auswahl schließt Slicing aus",
  sg.slicing,
);
ok(
  sg.children[0].slice.name === "a" && sg.children[0].slice.value === "3" && sch.fixes.some((f) => /Slicing-Diskriminator/.test(f.text)),
  "Schema: Slice bereinigt, Bereinigung gemeldet",
);

// ---------- Exporte ----------
const model = {
  format: "ad-mod-model-2",
  name: { de: "Test", en: "" },
  status: "draft",
  target: { project: "", dataset: "" },
  nodes: [
    group("r", "Patient", [
      group(
        "g",
        "Identifikator",
        [
          item("a", "Versichertennummer", { slice: { name: "kvnr", value: "http://fhir.de/sid/gkv/kvid-10" } }),
          item("b", "Krankenhausnummer", { slice: { name: "khnr", value: "urn:oid:1.2.3" } }),
        ],
        { slicing: { discriminator: "value", path: "system", rules: "open" } },
      ),
    ]),
  ],
};
const els = X.build(model, { nameOf: nameOfIn(model) }).sd.snapshot.element;
const gs = els.find((e) => e.slicing);
ok(
  gs && gs.slicing.discriminator[0].type === "value" && gs.slicing.discriminator[0].path === "system" && gs.slicing.rules === "open",
  "FHIR: slicing am zerlegten Element",
  gs && gs.slicing,
);
const kv = els.find((e) => e.sliceName === "kvnr");
ok(kv && kv.id === gs.id + ":kvnr" && kv.path === gs.path, "FHIR: Slice mit sliceName, eigener ID und gleichem Pfad", kv && { id: kv.id, path: kv.path });
const kvs = els.find((e) => e.id === gs.id + ":kvnr.system");
ok(
  kvs && kvs.fixedUri === "http://fhir.de/sid/gkv/kvid-10" && kvs.path === gs.path + ".system" && kvs.min === 1,
  "FHIR: Unterscheidungswert als fixedUri am Diskriminator-Pfad",
  kvs,
);
const pm = JSON.parse(JSON.stringify(model));
pm.nodes[0].children[0].slicing.discriminator = "pattern";
const pels = X.build(pm, { nameOf: nameOfIn(pm) }).sd.snapshot.element;
ok(
  pels.some((e) => e.patternUri === "http://fhir.de/sid/gkv/kvid-10"),
  "FHIR: Diskriminator „pattern“ → patternUri",
);
const xml = XD.build(model, { zweck: "import", nameOf: nameOfIn(model) }).xml;
ok(wellFormed(xml) === "", "DECOR-XML wohlgeformt", wellFormed(xml));
ok(
  /<property name="FHIR-Slicing-1">discriminator: value system; rules: open<\/property>/.test(xml) &&
    /<property name="FHIR-Slice-1">kvnr = http:\/\/fhir.de\/sid\/gkv\/kvid-10<\/property>/.test(xml),
  "DECOR-XML: Slicing und Slice als Eigenschaften",
);
const doc = DOC.build(model, { nameOf: nameOfIn(model) });
ok(/Slices<div class="pr">value: system · offen/.test(doc) && /Slice kvnr = http/.test(doc), "Dokumentation nennt Slicing und Slices");
