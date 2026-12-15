// AD-Mod – Oberflächentest: Schnellknöpfe oben: Hell/Dunkel, Einklappen.  Aufruf: npm run test:ui (alle) oder node --test tests/ui/header-buttons.test.js
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");

scenario(async ({ w, $, $$, app, key, nodeOf, pd, findIn, downloads }) => {
  // Schnellknöpfe oben: Hell/Dunkel, alle einklappen
  const openBefore = new Map(
      w.ADM.core
        .allNodes(w.ADM.debug.model().nodes)
        .filter((x) => x.type === "group")
        .map((x) => [x.id, w.ADM.debug.isOpen(x.id)]),
    ),
    viewBefore = [w.ADM.debug.ui.zoom, w.ADM.debug.ui.panX, w.ADM.debug.ui.panY];
  const th0 = w.document.documentElement.dataset.theme;
  $("#theme-btn").click();
  await sleep(10);
  ok(
    w.document.documentElement.dataset.theme !== th0 &&
      w.ADM.debug.ui.theme === w.document.documentElement.dataset.theme &&
      $("#theme-btn").getAttribute("aria-pressed") === String(w.document.documentElement.dataset.theme === "dark") &&
      !!$("#theme-btn svg"),
    "Knopf Hell/Dunkel schaltet um (Symbol wechselt)",
  );
  $("#theme-btn").click();
  await sleep(10);
  ok(w.document.documentElement.dataset.theme === th0, "zweiter Klick: zurück");
  $("#collapse-btn").click();
  await sleep(20);
  const grps = () => w.ADM.core.allNodes(w.ADM.debug.model().nodes).filter((x) => x.type === "group"),
    tops = new Set(w.ADM.debug.model().nodes);
  ok(
    grps().every((x) => (tops.has(x) ? w.ADM.debug.isOpen(x.id) : !w.ADM.debug.isOpen(x.id))) && w.ADM.debug.ui.panY === 70,
    "Knopf „einklappen“: Übersicht, oberste Ebene bleibt offen, Fläche oben",
    {
      offen: grps()
        .filter((x) => w.ADM.debug.isOpen(x.id))
        .map((x) => x.name.de),
      oben: [...tops].map((x) => x.name.de + ":" + x.type),
      panY: w.ADM.debug.ui.panY,
    },
  );
  $("#collapse-btn").click();
  await sleep(20);
  ok(
    grps().every((x) => !w.ADM.debug.isOpen(x.id)),
    "zweiter Klick: auch die oberste Ebene eingeklappt",
  );
  w.ADM.debug.ui.zoom = 0.3;
  $("#collapse-btn").click();
  await sleep(20);
  ok(
    grps().every((x) => (tops.has(x) ? w.ADM.debug.isOpen(x.id) : !w.ADM.debug.isOpen(x.id))) && w.ADM.debug.ui.zoom === 1,
    "dritter Klick: wieder Übersicht, Ansicht zurückgesetzt",
  );
  $("#collapse-btn").dispatchEvent(new w.MouseEvent("click", { bubbles: true, shiftKey: true }));
  await sleep(20);
  ok(
    w.ADM.core
      .allNodes(w.ADM.debug.model().nodes)
      .filter((x) => x.type === "group")
      .every((x) => w.ADM.debug.isOpen(x.id)),
    "Umschalt+Klick: alle aufklappen",
  );
  w.ADM.core.allNodes(w.ADM.debug.model().nodes).forEach((x) => {
    if (openBefore.has(x.id)) w.ADM.debug.setOpen(x.id, openBefore.get(x.id));
  });
  [w.ADM.debug.ui.zoom, w.ADM.debug.ui.panX, w.ADM.debug.ui.panY] = viewBefore;
  w.ADM.debug.render();
  await sleep(20);
});
