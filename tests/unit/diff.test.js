// AD-Mod – Modultests: Änderungen (diff.js).  Aufruf: npm test (alle) oder node --test tests/unit/diff.test.js
"use strict";
const { C, D, ok, node, sample, clone, nameOfIn } = require("../helpers/lib");

(async () => {
  const m = sample();
  const nameOf = nameOfIn(m);
  // ---------- Änderungen ----------
  const base = clone(m.nodes),
    cur = clone(m.nodes);
  const sig = (x) => ({ name: x.name.de, card: C.card(x), dtype: x.dtype || "", desc: C.composedDesc(x, "de", nameOf) });
  const key = (x) => x.id;
  ok(D.compute(base, cur, { key, sig }).counts.geaendert === 0 && D.compute(base, cur, { key, sig }).res.size === 0, "keine Änderungen bei gleichem Stand");
  const dg = C.allNodes(cur).find((x) => x.name.de === "Diagnosen");
  dg.children[0].name.de = "Diagnose-Code neu"; // umbenannt
  dg.children.push(dg.children.splice(1, 1)[0]); // Klinischer Status ans Ende
  dg.children.splice(
    dg.children.findIndex((x) => x.name.de === "Kategorie"),
    1,
  ); // gelöscht
  dg.children.push(node("item", "Neu", 0, 1, { dtype: "string" })); // neu
  const r = D.compute(base, cur, { key, sig });
  ok(r.counts.geaendert === 1 && r.counts.neu === 1 && r.counts.entfernt === 1, "geändert/neu/entfernt gezählt", r.counts);
  ok(r.counts.verschoben === 1, "nur das bewegte Element gilt als verschoben (nicht die Nachbarn)", r.counts);
  ok(r.entfernt[0].node.name.de === "Kategorie" && r.entfernt[0].parentKey === dg.id, "entferntes Element mit Elternteil");
})().catch((e) => {
  require("node:test").test("Ausnahme beim Ausführen der Tests", () => {
    throw e;
  });
});
