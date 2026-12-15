// AD-Mod – Modultests: Schema-Prüfung und Plausibilität (schema.js).  Aufruf: npm test (alle) oder node --test tests/unit/schema.test.js
"use strict";
const { ADM, C, S, ok, sample, clone } = require("../helpers/lib");

(async () => {
  // ---------- Schema-Prüfung (fehlerhafte Dateien) ----------
  const mf = (mm) => S.modelFile({ model: mm });
  const r1 = mf({ nodes: [{ type: "item", name: { de: 5 }, min: 0, max: 1 }] });
  ok(r1.ok && r1.model.nodes[0].name.de === "5" && r1.nFix === 1, "Name als Zahl → Text, mit Hinweis", r1.fixes);
  const r2 = mf({ nodes: [{ type: "group", name: { de: "G" }, children: "x" }] });
  ok(
    !r2.ok && /Unterelemente: Text statt Liste/.test(r2.errors[0].text) && /„G“/.test(r2.errors[0].where),
    "Unterelemente kein Array → Fehler mit Fundstelle",
    r2.errors,
  );
  const r3 = mf({ nodes: [{ type: "group", name: { de: "Wurzel" }, children: [{ type: "item", name: { de: "A" } }, null] }] });
  ok(!r3.ok && r3.errors[0].where === "Wurzel › Eintrag 2" && /leer \(null\)/.test(r3.errors[0].text), "Knoten null → Fehler mit Pfad", r3.errors);
  const r4 = mf({ nodes: [{ type: "item", name: { de: "A" }, min: "eins", max: "viele", dtype: "code" }] });
  ok(
    r4.ok && r4.model.nodes[0].min === null && r4.model.nodes[0].max === null && r4.nFix === 2,
    "Kardinalität „eins“/„viele“ → unbekannt (nicht als Text exportiert)",
    r4.model && r4.model.nodes[0],
  );
  const r4b = mf({ nodes: [{ type: "item", name: { de: "A" }, min: "1", max: "n" }] });
  ok(r4b.ok && r4b.model.nodes[0].min === 1 && r4b.model.nodes[0].max === "*", "Kardinalität „1“/„n“ → 1..*");
  const r5 = mf({ nodes: [{ type: "item", name: { de: "A" }, props: [null, { name: 3, value: "x" }, "y"], ta: [null], vs: "kaputt", cond: 7 }] });
  ok(
    r5.ok &&
      r5.model.nodes[0].props.length === 1 &&
      r5.model.nodes[0].props[0].name === "3" &&
      !r5.model.nodes[0].ta.length &&
      r5.model.nodes[0].vs === null &&
      r5.model.nodes[0].condition === null,
    "Eigenschaften/Assoziationen/ValueSet/Bedingung bereinigt",
    r5.model && r5.model.nodes[0],
  );
  const r6 = mf({
    nodes: [
      { id: "n1", type: "item", name: { de: "A" } },
      { id: "n1", type: "item", name: { de: "B" } },
    ],
  });
  ok(
    r6.ok && r6.model.nodes[0].id === "n1" && r6.model.nodes[1].id === undefined && /doppelt/.test(r6.fixes[0].text),
    "doppelte ID wird neu vergeben",
    r6.fixes,
  );
  ok(
    !S.modelFile({ format: "ad-modell-1", nodes: [] }).ok && /Exportdatei/.test(S.modelFile({ format: "ad-modell-1", nodes: [] }).errors[0].text),
    "Exportdatei wird als solche erkannt",
  );
  ok(/neueren AD-Mod-Version/.test((S.modelFile({ model: { format: "ad-mod-2", nodes: [] } }).errors[0] || {}).text), "neueres Format → verständlicher Fehler");
  ok(!S.modelFile({ hallo: 1 }).ok && !S.modelFile(null).ok && !S.modelFile([1]).ok, "keine Modelldatei → Fehler");
  ok(
    S.kind({ quelle: {}, nodes: [] }) === "artdecor" && S.kind({ model: { nodes: [] } }) === "modell" && S.kind({ bausteine: [] }) === "bausteine",
    "Dateiart erkannt",
  );
  const adf = S.artDecorFile({
    quelle: { projekt: "demo-" },
    name: { de: "DS" },
    nodes: [{ type: "group", name: { de: "G" }, ad: { id: "1.2.3" }, children: [{ type: "item", name: { de: "X" }, ad: { id: 4 } }] }],
  });
  ok(
    adf.ok && adf.model.nodes[0].ad.id === "1.2.3" && !adf.model.nodes[0].children[0].ad && adf.quelle.projekt === "demo-",
    "Datei des Import-Werkzeugs: ungültiger ART-DECOR®-Bezug verworfen",
  );
  const deep = { type: "group", name: { de: "x" }, children: [] };
  let cur2 = deep;
  for (let i = 0; i < 45; i++) {
    const c = { type: "group", name: { de: "x" + i }, children: [] };
    cur2.children.push(c);
    cur2 = c;
  }
  ok(!mf({ nodes: [deep] }).ok, "zu tiefe Verschachtelung → Fehler");
  ok(mf(sample()).ok && mf(sample()).nFix === 0, "gültiges Modell ohne Auffälligkeiten", mf(sample()).fixes);
  const bm = S.modelFile({ model: sample(), basis: { quelle: {}, geladenAm: "2026-01-01", nodes: "x" } });
  ok(!bm.ok && /Ausgangsstand/.test(bm.errors.map((e) => e.where).join()), "unlesbarer Ausgangsstand → Fehler");
  ok(S.nodeList([{ name: "Text statt Objekt", type: "item" }]).ok && !S.nodeList([42]).ok && !S.nodeList("x").ok, "Zwischenablage/Bausteine geprüft");

  // ---------- Plausibilität vor dem Export ----------
  const withAd = (nodes) => {
    let k = 0;
    C.allNodes(nodes).forEach((x) => {
      x.ad = { id: "2.99." + ++k };
    });
    return nodes;
  };
  const bn = withAd(clone(sample().nodes)),
    cn = clone(bn);
  ok(!S.exportPlausibility(bn, cn, 0).errors.length && !S.exportPlausibility(bn, cn, 0).warnings.length, "gleicher Stand: keine Einwände");
  const other = withAd(clone(sample().nodes));
  C.allNodes(other).forEach((x) => {
    x.ad.id = "9." + x.ad.id;
  });
  ok(/kein einziges gemeinsames/.test(S.exportPlausibility(bn, other, C.allNodes(bn).length).errors.join()), "fremder Ausgangsstand → Fehler");
  const dupl = clone(bn);
  dupl[0].children.push(clone(dupl[0].children[0]));
  ok(/mehrfach/.test(S.exportPlausibility(bn, dupl, 0).errors.join()), "doppelte ART-DECOR®-ID → Fehler");
  const many = clone(bn);
  many[0].children = many[0].children.slice(1);
  const pl = S.exportPlausibility(bn, many, C.allNodes(bn).length - C.allNodes(many).length);
  ok(pl.removedShare > 0.2 && /cancelled/.test(pl.warnings.join()), "viele Löschungen → Warnung mit Anteil", pl.warnings);
  ok(
    S.stripCardFromName("Diagnose [1..1]") === "Diagnose" && S.stripCardFromName("A [0..*] B") === "A B" && S.CARD_IN_NAME.test("X [0..n]"),
    "Kardinalität aus dem Namen entfernen",
  );
  ok(/^\d+\.\d+\.\d+$/.test(ADM.VERSION), "Werkzeug-Version gesetzt");
})().catch((e) => {
  require("node:test").test("Ausnahme beim Ausführen der Tests", () => {
    throw e;
  });
});
