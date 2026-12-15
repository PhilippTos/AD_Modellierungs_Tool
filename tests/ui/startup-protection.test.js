// AD-Mod – Oberflächentest: Startschutz – gespeicherter Stand unlesbar → Beispiel anzeigen, nichts überschreiben, Auswege anbieten.
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");

const BROKEN = JSON.stringify({ model: { nodes: [{ type: "group", name: { de: "Mein Modell" }, children: [null] }] }, savedAt: 5 });

scenario(
  async ({ w }) => {
    const rec = [...w.document.querySelectorAll("dialog.ask-dlg")].find((d) => d.open);
    ok(
      rec && /nicht lesbar/.test(rec.textContent) && /Eintrag 1/.test(rec.textContent) && /Rohdaten/.test(rec.textContent),
      "Startschutz: Meldung mit Fundstelle und Auswegen",
      rec && rec.textContent.slice(0, 160),
    );
    ok(w.ADM.debug.blocked && /pausiert/.test(w.document.getElementById("saved").textContent), "Speichern pausiert");
    w.ADM.debug.persist();
    await sleep(20);
    ok(w.localStorage.getItem("ad-mod-entwurf-3") === BROKEN, "unlesbarer Stand wird nicht überschrieben");
  },
  { storage: { "ad-mod-entwurf-3": BROKEN }, wait: 250 },
);
