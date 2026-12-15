// AD-Mod – Oberflächentest: Datenmodell 2 – Umwandlung eines alten gespeicherten Stands (Format 1), gespeicherte Datei gegen das
// JSON-Schema (docs/schema/ad-mod-model-2.schema.json), Wertangaben in den Eigenschaften.
// Aufruf: npm run test:ui (alle) oder node --test tests/ui/data-model.test.js
"use strict";
const path = require("path");
const Ajv2020 = require("ajv/dist/2020");
const { scenario, ok, sleep } = require("../helpers/ui");

const schema = require(path.join(__dirname, "..", "..", "docs", "schema", "ad-mod-model-2.schema.json"));
const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);

// alter Stand im Browser-Speicher (Schlüssel und Format bis 0.14)
const LEGACY = JSON.stringify({
  savedAt: 5,
  ui: { vm: "herkunft", lw: 300, hkFilter: "eu:gleich", zoom: 1 },
  model: {
    format: "ad-mod-1",
    name: { de: "Alter Stand", en: "" },
    ziel: { projekt: "demo-", datensatz: "DS" },
    nodes: [
      {
        id: "n1",
        type: "group",
        name: { de: "Wurzel" },
        desc: { de: "W.", en: "" },
        min: 1,
        max: 1,
        open: true,
        children: [
          { id: "n2", type: "item", name: { de: "Status" }, desc: { de: "S.", en: "" }, min: 0, max: 1, dtype: "string" },
          {
            id: "n3",
            type: "item",
            name: { de: "Datum" },
            desc: { de: "D.", en: "" },
            min: 0,
            max: 1,
            dtype: "date",
            conf: "C",
            cond: { rules: [{ ref: "n2", op: "wert", wert: "aktiv", dann: "R" }], sonst: "O", text: "" },
          },
          { id: "n4", type: "group", name: { de: "Zu" }, desc: { de: "Z.", en: "" }, min: 0, max: 1, open: false, children: [] },
        ],
      },
    ],
  },
});

const blobText = (w, b) =>
  new Promise((res) => {
    const fr = new w.FileReader();
    fr.onload = () => res(fr.result);
    fr.readAsText(b);
  });

scenario(
  async ({ w, $, $$, key, nodeOf, pd, findIn, downloads }) => {
    // ---------- Umwandlung des alten Stands ----------
    const m = w.ADM.debug.model();
    ok(
      m.format === "ad-mod-model-2" && m.name.de === "Alter Stand" && m.target.project === "demo-",
      "alter Stand (Format 1) geladen und umgewandelt",
      m.format,
    );
    const datum = findIn("Datum");
    ok(
      datum.condition && datum.condition.rules[0].op === "equals" && datum.condition.rules[0].value === "aktiv" && !("cond" in datum),
      "Bedingung im neuen Format",
    );
    ok(w.ADM.debug.isOpen("n1") && !w.ADM.debug.isOpen("n4") && !("open" in findIn("Wurzel")), "Aufklappzustand übernommen, nicht mehr im Modell");
    ok(
      /Erforderlich, wenn „Status“ den Wert „aktiv“ hat/.test(
        w.ADM.core.condSentence(datum, (id) => (w.ADM.debug.model().nodes[0].children.find((x) => x.id === id) || {}).name.de),
      ),
      "Bedingungssatz unverändert",
    );
    const u = w.ADM.debug.ui;
    ok(
      u.viewMode === "provenance" && u.listWidth === 300 && !("vm" in u) && !("lw" in u),
      "Oberflächenschlüssel bis 0.15 umgewandelt (vm → viewMode, herkunft → provenance)",
      {
        viewMode: u.viewMode,
        listWidth: u.listWidth,
      },
    );
    w.ADM.debug.persist();
    await sleep(30);
    const st = JSON.parse(w.localStorage.getItem("ad-mod-state") || "null");
    ok(
      st && st.model.format === "ad-mod-model-2" && st.ui.openGroups.includes("n1") && !st.model.nodes[0].open,
      "gespeichert unter neuem Schlüssel im Format 2, Aufklappzustand im Oberflächenzustand",
      st && st.ui.openGroups,
    );

    // ---------- Wertangaben ----------
    pd(nodeOf("Status"));
    await sleep(450);
    key(w.document.body, "Escape");
    await sleep(10);
    ok(!!$("#sec-werte") && !!$("[data-k='c-maxlen']") && !$("[data-k='c-time']"), "Zeichenkette: Abschnitt „Wertangaben“ mit Länge");
    const maxIn = $("[data-k='c-maxlen']");
    maxIn.value = "45";
    maxIn.dispatchEvent(new w.Event("input"));
    await sleep(30);
    ok(findIn("Status").constraints && findIn("Status").constraints.maxLength === 45, "Höchstlänge gesetzt", findIn("Status").constraints);
    const minIn = $("[data-k='c-minlen']");
    minIn.value = "50";
    minIn.dispatchEvent(new w.Event("input"));
    await sleep(60);
    w.ADM.debug.ui.checksOpen = true;
    w.ADM.debug.render();
    ok(/Wertangaben: Mindestlänge 50 größer als Höchstlänge 45/.test($("#check-list").textContent), "Prüfleiste meldet Widerspruch");
    minIn.value = "";
    minIn.dispatchEvent(new w.Event("input"));
    await sleep(20);
    pd(nodeOf("Datum"));
    await sleep(450);
    key(w.document.body, "Escape");
    await sleep(10);
    const tsel = $("[data-k='c-time']");
    ok(!!tsel && !$("[data-k='c-maxlen']"), "Datum: Zeitgenauigkeit statt Länge");
    tsel.value = "YMD";
    tsel.dispatchEvent(new w.Event("change"));
    await sleep(30);
    ok(findIn("Datum").constraints.timePrecision === "YMD", "Zeitgenauigkeit gesetzt");
    // fester Wert mit Datumsfeld
    w.ADM.debug.model().nodes[0].children[1].fixed = { code: "", system: "", display: "", value: "" };
    w.ADM.debug.render();
    await sleep(20);
    ok($("[data-k='fv-val']") && $("[data-k='fv-val']").type === "date", "fester Wert: Eingabefeld passend zum Datentyp (Datum)");
    w.ADM.debug.model().nodes[0].children[1].fixed = null;
    w.ADM.debug.render();
    // Quantität: Wertebereich je Einheit
    findIn("Status").dtype = "quantity";
    findIn("Status").constraints = null;
    w.ADM.debug.render();
    pd(nodeOf("Status"));
    await sleep(450);
    key(w.document.body, "Escape");
    await sleep(10);
    [...$$("#sec-werte button")].find((b) => /Einheit \/ Wertebereich/.test(b.textContent)).click();
    await sleep(20);
    const setIn = (k, v) => {
      const i = $(`[data-k='${k}']`);
      i.value = v;
      i.dispatchEvent(new w.Event("input"));
    };
    setIn("c-unit-0", "kg");
    setIn("c-min-0", "0");
    setIn("c-max-0", "500");
    setIn("c-dig-0", "1");
    await sleep(30);
    const rg = findIn("Status").constraints.ranges[0];
    ok(rg.unit === "kg" && rg.min === 0 && rg.max === 500 && rg.fractionDigits === 1, "Quantität: Wertebereich mit Einheit und Nachkommastellen", rg);
    ok(/0–500 kg 1 Nachkommastellen/.test($("#sec-werte").textContent), "Zusammenfassung der Wertangaben");
    findIn("Status").dtype = "string";
    findIn("Status").constraints = { minLength: null, maxLength: 45, timePrecision: "", ranges: [], defaultValue: "" };
    w.ADM.debug.render();

    // ---------- Export und Datei ----------
    const ex = w.ADM.debug.exportData().nodes[0].children;
    ok(
      ex[0].valueDomain.properties[0].maxLength === 45 && ex[1].valueDomain.properties[0].timeStampPrecision === "YMD",
      "JSON-Export: Wertangaben als valueDomain.properties",
      ex[0].valueDomain,
    );
    const n0 = downloads.length;
    $("#save-btn").click();
    await sleep(20);
    const blob = downloads.slice(n0).find((x) => x instanceof w.Blob);
    const file = JSON.parse(await blobText(w, blob));
    const valid = validate(file);
    ok(
      valid && file.format === "ad-mod-model-2" && file.tool && file.tool.name === "AD-Mod",
      "gespeicherte Modelldatei entspricht dem JSON-Schema",
      validate.errors && validate.errors.slice(0, 3),
    );
  },
  { storage: { "ad-mod-entwurf-3": LEGACY }, wait: 250 },
);
