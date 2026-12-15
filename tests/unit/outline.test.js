// AD-Mod – Modultests: Text als Struktur (outline.js).  Aufruf: npm test (alle) oder node --test tests/unit/outline.test.js
"use strict";
const { O, ok } = require("../helpers/lib");

(async () => {
  // ---------- Text als Struktur ----------
  const tree = O.parse("Impfung [0..*]\n\tImpfstoff (Kode)\n\tDatum [1..1] (Datum)\n\tPerson\n\t\tName\n\t\tLANR (Identifikator)");
  ok(tree.length === 1 && tree[0].type === "group" && tree[0].max === "*", "Wurzel als Gruppe 0..*", tree[0]);
  ok(tree[0].children.map((c) => c.name.de).join() === "Impfstoff,Datum,Person", "Kinder in Reihenfolge");
  ok(
    tree[0].children[1].dtype === "date" && tree[0].children[1].min === 1 && tree[0].children[2].children[1].dtype === "identifier",
    "Datentyp und Kardinalität aus dem Text",
  );
})().catch((e) => {
  require("node:test").test("Ausnahme beim Ausführen der Tests", () => {
    throw e;
  });
});
