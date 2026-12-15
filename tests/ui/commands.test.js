// AD-Mod – Oberflächentest: eine Befehlsliste für Menü, Befehlspalette und Tastenhilfe.
// Aufruf: npm run test:ui (alle) oder node --test tests/ui/commands.test.js
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");

scenario(async ({ w, $, $$, key }) => {
  const app = w.ADM.app;
  const items = $$(".mi[data-cmd]");
  ok(items.length >= 30 && items.every((b) => app.commandById(b.dataset.cmd)), "jeder Menüpunkt gehört zu einem Befehl der Liste", items.length);
  ok(!$$(".mi[data-act]").length, "keine Menüpunkte mehr mit eigener Aktion");
  const ids = app.COMMANDS.map((c) => c.id);
  ok(new Set(ids).size === ids.length, "Befehls-IDs eindeutig");
  const undoItem = $(".mi[data-cmd=undo]") || null;
  const focusItem = $(".mi[data-cmd=focus]");
  ok(
    focusItem.querySelector(".mi-l").textContent === app.commandLabel(app.commandById("focus"), "menu") &&
      focusItem.querySelector(".kbd").textContent === "Strg+.",
    "Menütext und Tastenkürzel kommen aus der Liste",
    { undoItem: !!undoItem },
  );
  ok(/\d+\.\d+\.\d+/.test($(".mi[data-cmd=about] #app-ver").textContent), "„Über AD-Mod“ zeigt weiter die Version");

  // Häkchen folgen dem Zustand
  ok($(".mi[data-cmd=vm-structure] .ck").textContent === "●" && $(".mi[data-cmd=vm-terminology] .ck").textContent === "", "Ansicht: Punkt bei der aktiven");
  $(".mi[data-cmd=vm-terminology]").click();
  await sleep(20);
  ok(
    w.ADM.debug.ui.viewMode === "terminology" && $(".mi[data-cmd=vm-terminology] .ck").textContent === "●",
    "Menüpunkt führt den Befehl aus, Punkt wandert mit",
  );
  app.runCommand("vm-structure");
  await sleep(10);
  const pOn = w.ADM.debug.ui.propsOpen;
  app.runCommand("props");
  await sleep(10);
  ok(w.ADM.debug.ui.propsOpen === !pOn && $(".mi[data-cmd=props] .ck").textContent === (pOn ? "" : "✓"), "Umschalter: Häkchen aktualisiert");
  app.runCommand("props");
  await sleep(10);

  // nicht verfügbare Befehle
  ok(app.runCommand("end-compare") === false && $(".mi[data-cmd=end-compare]") === null, "nicht verfügbarer Befehl wird nicht ausgeführt");

  // Befehlspalette zeigt dieselben Bezeichnungen
  app.openCmd();
  await sleep(10);
  const inp = $(".cmdk-in");
  inp.value = "Fokus";
  inp.dispatchEvent(new w.Event("input"));
  await sleep(10);
  const labels = $$(".cmdk-item .cmdk-l").map((x) => x.textContent);
  ok(labels.includes("Nur Fläche (Fokus)"), "Befehlspalette: gleicher Text wie im Menü", labels);
  inp.value = "Ansicht: Herkunft";
  inp.dispatchEvent(new w.Event("input"));
  await sleep(10);
  ok(
    $$(".cmdk-item kbd").some((k) => k.textContent === "Alt+6"),
    "Befehlspalette: Tastenkürzel aus der Liste",
  );
  key(inp, "Escape");
  await sleep(10);

  // Tastenhilfe: Abschnitt „Befehle“ aus der Liste
  const rows = $$("#keys-cmds tr").map((r) => r.firstChild.textContent);
  const withKbd = app.COMMANDS.filter((c) => c.kbd).map((c) => c.kbd);
  ok(
    rows.length === withKbd.length && withKbd.every((k) => rows.includes(k)) && rows.includes("Alt+6"),
    "Tastenhilfe listet alle Tastenkürzel der Befehle",
    rows,
  );
});
