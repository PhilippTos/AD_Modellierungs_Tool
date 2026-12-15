// AD-Mod – Oberflächentest: Robustheit: fehlerhafte Dateien, Darstellungsschutz, Rückgängig mit Ausgangsstand, Export-Schranke, Nur-Ansicht.  Aufruf: npm run test:ui (alle) oder node --test tests/ui/robustness.test.js
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");

scenario(async ({ w, $, $$, app, key, nodeOf, pd, findIn, downloads }) => {
  // Robustheit: fehlerhafte Dateien, Schutz der Darstellung, Rückgängig mit Ausgangsstand, Export-Schranke, eigene Rückfragen
  const askDlg = () => $$("dialog.ask-dlg").find((d) => d.open);
  const answer = async (label) => {
    const d = askDlg();
    const b = d && [...d.querySelectorAll("button")].find((x) => x.textContent === label);
    if (b) b.click();
    await sleep(30);
    return !!b;
  };
  const loadFile = async (name, obj) => {
    const inp = $("#load-file");
    Object.defineProperty(inp, "files", { configurable: true, value: [{ name, text: async () => (typeof obj === "string" ? obj : JSON.stringify(obj)) }] });
    inp.dispatchEvent(new w.Event("change"));
    await sleep(60);
  };
  const before = JSON.stringify(w.ADM.debug.model());
  await loadFile("kaputt.admod.json", { model: { nodes: [{ type: "group", name: { de: "G" }, children: "x" }] } });
  ok(
    askDlg() && /nicht geladen/.test(askDlg().textContent) && /„G“/.test(askDlg().textContent) && JSON.stringify(w.ADM.debug.model()) === before,
    "fehlerhafte Datei: Meldung mit Fundstelle, Modell unverändert",
  );
  await answer("OK");
  await loadFile("kein-json.json", "{ nodes: [");
  ok(askDlg() && /kein gültiges JSON/.test(askDlg().textContent) && JSON.stringify(w.ADM.debug.model()) === before, "kein JSON: Meldung, Modell unverändert");
  await answer("OK");
  await loadFile("export.json", { format: "ad-modell-1", nodes: [] });
  ok(askDlg() && /Exportdatei/.test(askDlg().textContent), "Exportdatei statt Modelldatei erkannt");
  await answer("OK");
  await loadFile("zahl.admod.json", {
    model: {
      name: { de: "Zahlen" },
      nodes: [
        {
          type: "group",
          name: { de: "Wurzel" },
          min: 1,
          max: 1,
          children: [{ type: "item", name: { de: 5 }, min: "eins", max: 1, dtype: "string", props: [null] }],
        },
      ],
    },
  });
  ok(
    askDlg() && /3 Auffälligkeit/.test(askDlg().textContent),
    "bereinigbare Datei: Auffälligkeiten vor dem Laden",
    askDlg() && askDlg().textContent.slice(0, 200),
  );
  await answer("Bereinigt laden");
  const z = w.ADM.debug.model().nodes[0].children[0];
  ok(
    w.ADM.debug.model().name.de === "Zahlen" && z.name.de === "5" && z.min === null && z.props.length === 0,
    "bereinigt geladen (Name als Text, Kardinalität unbekannt)",
  );
  w.document.getElementById("export-btn").click();
  await sleep(20);
  ok(!/"min": "eins"/.test($("#ex-json").textContent), "Export ohne Text-Kardinalität");
  $("#dlg-export").close();
  // Schutz der Darstellung: fehlerhafter Stand nach einer Änderung → letzte Änderung zurück, nichts gespeichert
  key(w.document.body, "Escape");
  w.ADM.debug.model().nodes[0].children.push({ id: "kaputt1", type: "item", name: { de: {} }, desc: { de: "", en: "" }, min: 0, max: 1, props: [], ta: [] });
  w.ADM.debug.render();
  await sleep(20);
  ok(
    askDlg() && /zurückgenommen/.test(askDlg().textContent) && w.ADM.core.allNodes(w.ADM.debug.model().nodes).every((x) => typeof x.name.de === "string"),
    "Darstellungsfehler: Stand zurückgenommen, Hinweis",
  );
  await answer("OK");
  // Datensatz aus ART-DECOR®, dann Version ohne Ausgangsstand wiederherstellen, dann Rückgängig → Ausgangsstand wieder da
  const adFile = {
    format: "ad-mod-1",
    quelle: { projekt: "demo-", geladenAm: "2026-01-01T10:00:00Z" },
    name: { de: "Datensatz" },
    nodes: [
      {
        type: "group",
        name: { de: "Wurzel" },
        desc: { de: "Wurzel." },
        min: 1,
        max: 1,
        ad: { id: "2.999.1" },
        children: [
          {
            type: "item",
            name: { de: "Alpha" },
            desc: { de: "A." },
            min: 0,
            max: 1,
            dtype: "string",
            ad: { id: "2.999.2" },
            props: [{ name: "EHDS-1.0.0-Obligation-1", value: "befüllen: SHALL; anzeigen: SHOULD" }],
          },
          { type: "item", name: { de: "Beta" }, desc: { de: "B." }, min: 0, max: 1, dtype: "string", ad: { id: "2.999.3" } },
          {
            type: "item",
            name: { de: "Gamma" },
            desc: { de: "G." },
            min: 0,
            max: 1,
            dtype: "code",
            vs: { mode: "ref", ref: "2.999.11.1", strength: "required" },
            ad: { id: "2.999.4", conceptList: { id: "2.999.4.7", concepts: [] } },
          },
        ],
      },
    ],
  };
  await loadFile("datensatz.json", adFile);
  await answer("Laden");
  ok(w.ADM.debug.baseline && w.ADM.debug.model().name.de === "Datensatz", "Datensatz aus ART-DECOR® geladen (mit Ausgangsstand)");
  const alpha = w.ADM.core.allNodes(w.ADM.debug.model().nodes).find((x) => x.name.de === "Alpha");
  const betaN = w.ADM.core.allNodes(w.ADM.debug.model().nodes).find((x) => x.name.de === "Beta");
  ok(w.ADM.debug.provenanceOf(alpha.id).kind === "artdecor" && w.ADM.debug.provenanceOf(alpha.id).status === "same", "ART-DECOR®-Datensatz als Quelle (1:1)");
  betaN.max = "*";
  w.ADM.debug.render();
  await sleep(10);
  ok(
    w.ADM.debug.provenanceOf(betaN.id).status === "changed" && w.ADM.debug.provenanceOf(betaN.id).fields.join() === "card",
    "Änderung gegenüber ART-DECOR® erkannt",
  );
  betaN.max = 1;
  w.ADM.debug.render();
  ok(
    alpha.obl &&
      alpha.obl.prod === "SHALL" &&
      alpha.obl.disp === "SHOULD" &&
      alpha.obl.src === "EHDS-1.0.0" &&
      !alpha.props.length &&
      !w.ADM.debug.computeDiffCount,
    "Obligation-Eigenschaft aus ART-DECOR® wird zur Obligation (Rückweg)",
  );
  const xmlAd = w.ADM.decorExport.build(w.ADM.debug.model(), { zweck: "import" });
  ok(
    /<conceptList id="2\.999\.4\.7"\/>/.test(xmlAd.xml) && /conceptId="2\.999\.4\.7" valueSet="2\.999\.11\.1"/.test(xmlAd.xml) && !xmlAd.counts.unknownLists,
    "Werteliste aus der Datei des Import-Werkzeugs landet im ART-DECOR®-XML",
  );
  const restoreP = w.ADM.debug.restoreVersion({
    at: new Date().toISOString(),
    note: "ohne Basis",
    n: 1,
    model: { format: "ad-mod-1", name: { de: "Alt" }, nodes: [{ type: "item", name: { de: "X" }, dtype: "string", min: 0, max: 1 }] },
    basis: null,
  });
  await sleep(20);
  await answer("Wiederherstellen");
  await restoreP;
  ok(w.ADM.debug.model().name.de === "Alt" && !w.ADM.debug.baseline, "Version ohne Ausgangsstand wiederhergestellt");
  w.ADM.debug.undo();
  await sleep(20);
  ok(
    w.ADM.debug.model().name.de === "Datensatz" && w.ADM.debug.baseline && w.ADM.debug.baseline.nodes.length === 1,
    "Rückgängig bringt Modell UND Ausgangsstand zurück",
  );
  w.ADM.debug.redo();
  await sleep(10);
  w.ADM.debug.undo();
  await sleep(10);
  ok(w.ADM.debug.baseline && w.ADM.debug.model().name.de === "Datensatz", "Wiederholen/Rückgängig bleiben konsistent");
  // Export-Schranke
  const root = w.ADM.debug.model().nodes[0];
  root.children[0].name.de = "Alpha [0..1]";
  w.ADM.debug.render();
  w.document.getElementById("export-btn").click();
  await sleep(20);
  const fixBtn = $$("#ex-gate button").find((b) => /Kardinalität aus den Namen/.test(b.textContent));
  ok(!!fixBtn && $("#ex-save").disabled, "Kardinalität im Namen: Warnung sperrt bis zur Bestätigung, Ein-Klick-Korrektur angeboten");
  fixBtn.click();
  await sleep(20);
  ok(
    w.ADM.debug.model().nodes[0].children[0].name.de === "Alpha" && !$$("#ex-gate button").some((b) => /Kardinalität aus den Namen/.test(b.textContent)),
    "Ein-Klick-Korrektur entfernt die Kardinalität",
  );
  ok(
    !$("#ex-save").disabled && /"werkzeug"/.test($("#ex-json").textContent) && /"format": "ad-modell-2"/.test($("#ex-json").textContent),
    "ohne Einwände exportierbar, Datei mit Werkzeug-Version (ad-modell-2)",
  );
  $("#dlg-export").close();
  w.ADM.debug.model().nodes[0].children[1].name.de = "";
  w.ADM.debug.render();
  w.document.getElementById("export-btn").click();
  await sleep(20);
  ok($("#ex-save").disabled && /gesperrt/.test($("#ex-save").textContent) && /Name fehlt/.test($("#ex-gate").textContent), "Fehler sperren den Export");
  $("#ex-save").click();
  await sleep(10);
  ok(!downloads.some((d) => /^modell_/.test(d)), "gesperrter Export erzeugt keine Datei");
  $("#dlg-export").close();
  w.ADM.debug.model().nodes[0].children = [];
  w.ADM.debug.model().nodes[0].children.push({
    id: "nb",
    type: "item",
    name: { de: "Neu" },
    desc: { de: "N." },
    min: 0,
    max: 1,
    dtype: "string",
    conf: "O",
    status: "draft",
    props: [],
    ta: [],
    vs: null,
    fixed: null,
    fhir: null,
    cond: null,
  });
  w.ADM.debug.render();
  w.document.getElementById("export-btn").click();
  await sleep(20);
  ok(/auf „cancelled“/.test($("#ex-gate").textContent) && $("#ex-save").disabled, "viele Löschungen: ausdrückliche Bestätigung nötig");
  const rmBox = $$("#ex-gate .opt input").pop();
  rmBox.checked = true;
  rmBox.dispatchEvent(new w.Event("change"));
  await sleep(10);
  const wBox = $$("#ex-gate .opt input").find((c) => !c.checked);
  if (wBox) {
    wBox.checked = true;
    wBox.dispatchEvent(new w.Event("change"));
    await sleep(10);
  }
  ok(!$("#ex-save").disabled, "nach Bestätigung exportierbar");
  $("#ex-save").click();
  await sleep(10);
  ok(
    downloads.some((d) => /^modell_/.test(d)),
    "Exportdatei gespeichert",
  );
  // Speicherstatus ohne Browser-Datenbank (jsdom): ehrlich anzeigen
  w.ADM.debug.persist();
  await sleep(50);
  ok(/ohne Datenbank/.test($("#saved").textContent), "Speicherstatus: ohne Datenbank angezeigt", $("#saved").textContent);
  // Eigene Rückfragen: Element mit Unterelementen löschen → eigener Dialog, Abbrechen ändert nichts
  w.ADM.debug.undo();
  await sleep(20);
  const grp = nodeOf("Wurzel");
  pd(grp);
  await sleep(450);
  key(w.document.body, "Escape");
  await sleep(10);
  key(grp, "Delete");
  await sleep(30);
  ok(
    askDlg() && /Unterelement/.test(askDlg().textContent) && /Strg\+Z/.test(askDlg().textContent),
    "Löschen fragt im eigenen Dialog (mit Hinweis auf Rückgängig)",
  );
  await answer("Abbrechen");
  ok(!!w.ADM.core.allNodes(w.ADM.debug.model().nodes).find((x) => x.name.de === "Wurzel"), "Abbrechen löscht nichts");
  // Nur-Ansicht (zweiter Tab)
  w.ADM.debug.enterReadOnly("other");
  await sleep(20);
  const cntBefore = w.ADM.core.allNodes(w.ADM.debug.model().nodes).length;
  key(nodeOf("Wurzel"), "n");
  await sleep(20);
  ok(
    !!$(".ro-bar") && /nur Ansicht/.test($("#saved").textContent) && w.ADM.core.allNodes(w.ADM.debug.model().nodes).length === cntBefore && $("#props").inert,
    "zweiter Tab: nur Ansicht, Änderungen gesperrt",
  );
});
