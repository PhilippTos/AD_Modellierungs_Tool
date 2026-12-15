// AD-Mod – Modultests: Datenmodell 2 (Umwandlung von Format 1, Wertangaben, Exporte der Wertangaben).
// Aufruf: npm test (alle) oder node --test tests/unit/model-v2.test.js
"use strict";
const { C, S, X, XD, DOC, ok, sample, nameOfIn, wellFormed } = require("../helpers/lib");

// ---------- Umwandlung Format 1 → 2 ----------
const v1 = {
  format: "ad-mod-1",
  werkzeug: { name: "AD-Mod", version: "0.13.1" },
  model: {
    format: "ad-mod-1",
    name: { de: "Alt", en: "" },
    ziel: { projekt: "demo-", datensatz: "Testdatensatz" },
    nodes: [
      {
        id: "n1",
        type: "group",
        name: { de: "Wurzel" },
        open: true,
        children: [
          { id: "n2", type: "item", name: { de: "Status" }, dtype: "code" },
          {
            id: "n3",
            type: "item",
            name: { de: "Datum" },
            dtype: "date",
            conf: "C",
            cond: {
              rules: [
                { ref: "n2", op: "wert", wert: "active", dann: "M" },
                { ref: "n2", op: "fehlt", wert: "", dann: "NP" },
              ],
              sonst: "O",
              text: "",
            },
            herkunft: {
              art: "baustein",
              quelle: "Zeitraum",
              schluessel: "",
              am: "2026-12-01T10:00:00Z",
              abdruck: '{"card":"0..1","dtype":"date"}',
              tabdruck: '{"name":"Datum"}',
              kids: 0,
            },
          },
          { id: "n4", type: "group", name: { de: "Zu" }, open: false, children: [] },
        ],
      },
    ],
  },
  basis: null,
};
const m2 = S.modelFile(v1);
const [root] = m2.model.nodes,
  datum = root.children[1];
ok(m2.ok && m2.model.format === "ad-mod-model-2" && m2.migratedFrom === "ad-mod-1", "Format 1 wird zu Format 2", {
  format: m2.model.format,
  from: m2.migratedFrom,
});
ok(m2.model.target.project === "demo-" && m2.model.target.dataset === "Testdatensatz" && !("ziel" in m2.model), "ziel → target");
ok(
  datum.condition &&
    datum.condition.rules[0].op === "equals" &&
    datum.condition.rules[0].value === "active" &&
    datum.condition.rules[0].then === "M" &&
    datum.condition.rules[1].op === "absent" &&
    datum.condition.otherwise === "O" &&
    !("cond" in datum),
  "cond → condition (Operatoren present/absent/equals)",
  datum.condition,
);
ok(
  datum.provenance.kind === "block" &&
    datum.provenance.source === "Zeitraum" &&
    datum.provenance.snapshot.card === "0..1" &&
    datum.provenance.textSnapshot.name === "Datum" &&
    !("herkunft" in datum),
  "herkunft → provenance mit echten Objekten statt JSON-Text",
  datum.provenance,
);
ok(m2.openIds.join() === "n1" && !("open" in root), "aufgeklappte Gruppen wandern in openIds (Oberflächenzustand)", m2.openIds);
ok(m2.tool && m2.tool.version === "0.13.1", "Werkzeug-Angabe aus Format 1 (werkzeug) gelesen");
const again = S.modelFile({ format: "ad-mod-model-2", model: m2.model });
ok(
  again.ok && JSON.stringify(again.model) === JSON.stringify(m2.model) && again.migratedFrom === null && again.nFix === 0,
  "Format 2 bleibt beim erneuten Lesen unverändert",
);
ok(/neueren AD-Mod-Version/.test((S.modelFile({ model: { format: "ad-mod-model-3", nodes: [] } }).errors[0] || {}).text), "Format 3 → „neuere Version“");
ok(S.kind({ format: "ad-mod-blocks-1", blocks: [] }) === "bausteine" && S.kind({ bausteine: [] }) === "bausteine", "Bausteindateien alt und neu erkannt");
const oldProv = S.nodeList([{ type: "item", name: { de: "x" }, herkunft: { art: "eu", quelle: "EHDS", abdruck: "kaputt" } }]);
ok(
  oldProv.ok && oldProv.nodes[0].provenance === null && oldProv.fixes.some((f) => /Abdruck/.test(f.text)),
  "unlesbarer Abdruck: Herkunft verworfen, mit Hinweis",
);

// ---------- Wertangaben: Schema ----------
const ck = S.nodeList([
  {
    type: "item",
    name: { de: "Gewicht" },
    dtype: "quantity",
    constraints: {
      ranges: [
        { unit: "kg", min: "0", max: "500,5", fractionDigits: 1 },
        { unit: "g", min: 0, max: -2, fractionDigits: -1 },
      ],
      timePrecision: "XYZ",
      minLength: "a",
    },
  },
]);
const kc = ck.nodes[0].constraints;
ok(
  kc.ranges[0].min === 0 && kc.ranges[0].max === 500.5 && kc.ranges[1].fractionDigits === null && kc.timePrecision === "" && kc.minLength === null,
  "Wertangaben: Zahlen als Text übernommen, Ungültiges verworfen",
  kc,
);
ok(ck.fixes.some((f) => /Zeitgenauigkeit/.test(f.text)) && ck.fixes.some((f) => /Nachkommastellen/.test(f.text)), "Wertangaben: Bereinigungen werden gemeldet");

// ---------- Wertangaben: Kern ----------
const mk = (dtype, constraints, fixed) => ({ type: "item", dtype, constraints, fixed: fixed || null, name: { de: "x" } });
const lim = (o) => Object.assign({ minLength: null, maxLength: null, timePrecision: "", ranges: [], defaultValue: "" }, o);
ok(C.constraintsEmpty(null) && C.constraintsEmpty(lim({})) && !C.constraintsEmpty(lim({ maxLength: 5 })), "leere Wertangaben erkannt");
ok(
  C.constraintText(lim({ minLength: 1, maxLength: 45 })) === "Länge 1–45" &&
    C.constraintText(lim({ timePrecision: "YMD!" })) === "Genauigkeit Tag (genau)" &&
    C.constraintText(lim({ ranges: [{ unit: "kg", min: 0, max: 500, fractionDigits: 1 }], defaultValue: "70" })) === "0–500 kg 1 Nachkommastellen · Vorgabe 70",
  "Kurztext der Wertangaben",
  C.constraintText(lim({ ranges: [{ unit: "kg", min: 0, max: 500, fractionDigits: 1 }], defaultValue: "70" })),
);
const iss = (n) => C.constraintIssues(n).map((i) => i.sev + ":" + i.text);
ok(iss(mk("string", lim({ minLength: 10, maxLength: 5 })))[0] === "err:Mindestlänge 10 größer als Höchstlänge 5", "Mindestlänge > Höchstlänge → Fehler");
ok(
  iss(mk("count", lim({ ranges: [{ unit: "", min: 9, max: 1, fractionDigits: null }] })))[0] === "err:Minimum 9 größer als Maximum 1",
  "Minimum > Maximum → Fehler",
);
ok(/Zeitgenauigkeit passt nicht/.test(iss(mk("string", lim({ timePrecision: "Y" })))[0]), "Angabe passt nicht zum Datentyp → Warnung");
ok(
  iss(
    mk("quantity", lim({ ranges: [{ unit: "kg", min: 0, max: 10, fractionDigits: null }], defaultValue: "20" }), {
      value: "5",
      code: "",
      system: "",
      display: "",
    }),
  ).join() === "warn:Vorgabewert 20 liegt außerhalb des Wertebereichs",
  "Vorgabewert außerhalb des Bereichs → Warnung (fester Wert 5 passt)",
);

// ---------- Wertangaben in den Exporten ----------
const ms = sample(),
  bem = C.allNodes(ms.nodes).find((x) => x.name.de === "Bemerkung"),
  dat = C.allNodes(ms.nodes).find((x) => x.name.de === "Feststellungsdatum");
bem.dtype = "string";
bem.constraints = lim({ minLength: 1, maxLength: 40, defaultValue: "keine" });
dat.constraints = lim({ timePrecision: "YMD" });
const gew = {
  id: "w1",
  type: "item",
  name: { de: "Gewicht", en: "" },
  desc: { de: "", en: "" },
  min: 0,
  max: 1,
  conf: "O",
  status: "draft",
  dtype: "quantity",
  vs: null,
  fixed: null,
  ta: [],
  fhir: null,
  props: [],
  condition: null,
  obl: null,
  cs: null,
  provenance: null,
  constraints: lim({
    ranges: [
      { unit: "kg", min: 0, max: 500, fractionDigits: 1 },
      { unit: "g", min: 0, max: 500000, fractionDigits: 0 },
    ],
  }),
};
ms.nodes[0].children.push(gew);
const px = XD.build(ms, { zweck: "import", nameOf: nameOfIn(ms) }).xml;
ok(wellFormed(px) === "", "ART-DECOR®-XML mit Wertangaben wohlgeformt", wellFormed(px));
ok(/<valueDomain type="string">\s*<property default="keine" minLength="1" maxLength="40"\/>/.test(px), "Länge und Vorgabewert als property");
ok(/<valueDomain type="date">\s*<property timeStampPrecision="YMD"\/>/.test(px), "Zeitgenauigkeit als timeStampPrecision");
ok(
  /<valueDomain type="quantity">\s*<property minInclude="0" maxInclude="500" fractionDigits="1" unit="kg"\/>\s*<property minInclude="0" maxInclude="500000" fractionDigits="0" unit="g"\/>/.test(
    px,
  ),
  "je Einheit eine property (wie in ART-DECOR®)",
);
const fx = X.build(ms, { nameOf: nameOfIn(ms) }).sd.snapshot.element;
const fb = fx.find((e) => /\.bemerkung$/.test(e.path));
ok(fb && fb.maxLength === 40, "FHIR Logical Model: maxLength", fb && fb.maxLength);
const doc = DOC.build(ms, { nameOf: nameOfIn(ms) });
ok(/Wertangaben<\/b>: Länge 1–40 · Vorgabe keine/.test(doc), "Dokumentation nennt die Wertangaben");
