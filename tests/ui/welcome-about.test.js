// AD-Mod – Oberflächentest: Willkommensdialog beim ersten Start, „Über AD-Mod“ mit Lizenz und Datenschutz.
// Aufruf: npm run test:ui (alle) oder node --test tests/ui/welcome-about.test.js
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");

// neuer Nutzer: Willkommensdialog erscheint
scenario(
  async ({ w, $ }) => {
    const d = $("#dlg-welcome");
    ok(d.open && w.document.activeElement === $("#welcome-go"), "erster Start: Willkommensdialog offen, Fokus auf „Mit dem Beispiel starten“");
    ok(!/Entwurf/.test(w.document.title) && !$("#note"), "kein „Entwurf“ im Titel, keine alte Hinweisleiste");
    $("#welcome-go").click();
    await sleep(10);
    ok(!d.open && w.localStorage.getItem("ad-mod-welcome-seen") === "1", "geschlossen und gemerkt");
    w.ADM.app.runCommand("welcome");
    await sleep(10);
    ok(d.open, "über Hilfe wieder aufrufbar");
    $("#welcome-empty").click();
    await sleep(30);
    ok(!d.open && w.ADM.debug.model().nodes.length === 0, "„Leer beginnen“: leeres Modell ohne Rückfrage");
    w.ADM.debug.undo();
    await sleep(20);
    ok(w.ADM.debug.model().nodes.length > 0, "rückgängig möglich");

    // Über AD-Mod
    w.ADM.app.runCommand("about");
    await sleep(10);
    const a = $("#dlg-about");
    ok(a.open && $("#about-ver").textContent === w.ADM.VERSION, "Über AD-Mod zeigt die Version");
    ok(/Alle Rechte vorbehalten/.test(a.textContent) && /PhilippTos/.test(a.textContent), "Lizenzhinweis");
    ok(/keine Verbindung zu einem Server/.test(a.textContent) && /GitHub Pages/.test(a.textContent), "Datenschutzhinweis");
    ok(!!a.querySelector(".dlg-x"), "einheitlicher Schließen-Knopf");
    $("#about-close").click();
    await sleep(10);
    ok(!a.open, "geschlossen");
  },
  { welcome: true },
);

// Nutzung vor 0.18 (gespeicherter Stand vorhanden): kein ungefragter Dialog
scenario(
  async ({ w, $ }) => {
    ok(!$("#dlg-welcome").open && w.localStorage.getItem("ad-mod-welcome-seen") === "1", "bestehender Stand: kein Willkommensdialog, als gesehen gemerkt");
  },
  {
    welcome: true,
    storage: {
      "ad-mod-state": JSON.stringify({
        savedAt: 1,
        ui: {},
        model: { format: "ad-mod-model-2", name: { de: "Bestand", en: "" }, status: "draft", target: { project: "", dataset: "" }, nodes: [] },
      }),
    },
    wait: 250,
  },
);
