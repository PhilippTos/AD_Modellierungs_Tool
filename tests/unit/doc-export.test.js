// AD-Mod – Modultests: Dokumentation (doc-export.js).  Aufruf: npm test (alle) oder node --test tests/unit/doc-export.test.js
"use strict";
const { C, DOC, ok, sample, nameOfIn } = require("../helpers/lib");

(async () => {
  const m = sample();
  const nameOf = nameOfIn(m);
  const all = C.allNodes(m.nodes);
  // ---------- Dokumentation ----------
  const html = DOC.build(m, {
    nameOf,
    en: true,
    issuesOf: (id) => (id === "t2" ? [{ sev: "warn", text: "Testhinweis <b>" }] : []),
    refOf: (x) => (x.props.some((p) => /Mapping-1$/.test(p.name)) ? { key: "EHDSPatientSummary.problems.problem.problem", st: "enger" } : null),
    refLabel: "EHDS 1.0.0",
  });
  ok(/<h1>Kurzbefund \(Test\)<\/h1>/.test(html), "Titel");
  ok((html.match(/<tr class="d/g) || []).length === all.length, "eine Tabellenzeile je Knoten", (html.match(/<tr class="d/g) || []).length);
  ok(
    /Bedingung: Erforderlich, wenn „Klinischer Status“/.test(html) && /Anhang: ValueSets/.test(html) && /id="vs-1"/.test(html),
    "Bedingung und ValueSet-Anhang",
  );
  ok(/Testhinweis &lt;b&gt;/.test(html) && !/Testhinweis <b>/.test(html), "Texte maskiert");
  ok(/ov-enger/.test(html) && /ov-zusatz/.test(html), "Referenz-Abgleich in der Tabelle");
})().catch((e) => {
  require("node:test").test("Ausnahme beim Ausführen der Tests", () => {
    throw e;
  });
});
