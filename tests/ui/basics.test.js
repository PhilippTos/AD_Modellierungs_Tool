// AD-Mod – Oberflächentest: Grundfunktionen: Laden, Dialoge, Exporte, Versionen, Ansichten, Tastatur, Menüs, Hover-Karte.  Aufruf: npm run test:ui (alle) oder node --test tests/ui/basics.test.js
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");

scenario(async ({ w, $, $$, app, key, nodeOf, pd, findIn, downloads }) => {
  ok(!!w.ADM.debug && !!w.ADM && !!w.ADM.core, "Seite geladen, Module vorhanden");
  ok(w.document.querySelectorAll("#stage .node").length > 5, "Beispielmodell auf der Fläche", w.document.querySelectorAll("#stage .node").length);
  ok(/Fehler/.test(w.document.getElementById("check-counts").textContent), "Prüfleiste gefüllt");
  // Befehle
  w.ADM.debug.openDocDialog();
  await sleep(20);
  ok(w.document.getElementById("dlg-doc").open, "Dialog Dokumentation");
  [...w.document.querySelectorAll("#dlg-doc button")].find((b) => /HTML speichern/.test(b.textContent)).click();
  await sleep(20);
  ok(
    downloads.some((d) => /^Dokumentation_.*\.html$/.test(d)),
    "Dokumentation gespeichert",
    downloads.filter((d) => typeof d === "string"),
  );
  w.ADM.debug.openFhirDialog();
  await sleep(20);
  ok(/Elemente/.test(w.document.querySelector("#dlg-fhir .fx-warn").textContent), "FHIR-Dialog mit Vorschau");
  [...w.document.querySelectorAll("#dlg-fhir button")].find((b) => b.textContent === "Exportieren").click();
  await sleep(20);
  ok(
    downloads.some((d) => /\.bundle\.json$/.test(d)),
    "Logical Model exportiert",
  );
  w.document.getElementById("export-btn").click();
  await sleep(20);
  ok(/"format": "ad-modell-1"/.test(w.document.getElementById("ex-json").textContent), "Export-Dialog (ad-modell-1)");
  w.document.getElementById("dlg-export").close();
  // Versionen ohne IndexedDB: verständliche Meldung statt Absturz
  w.ADM.debug.renderVersions && (await w.ADM.debug.renderVersions());
  ok(/Datenbank ist nicht verfügbar|Noch keine/.test(w.document.getElementById("ver-body").textContent), "Versionen ohne Datenbank: Hinweis");
  // Vergleich mit einer Version (Inhalt im Speicher)
  const m = JSON.parse(JSON.stringify(w.ADM.debug.model()));
  w.ADM.debug.startCompare({ at: new Date().toISOString(), note: "Test", n: 1, model: m });
  w.ADM.debug.model().nodes[0].children[0].name.de = "Umbenannt";
  w.ADM.debug.render();
  await sleep(20);
  ok(
    /1 geändert/.test(w.document.getElementById("diff-counts").textContent),
    "Vergleich mit Version zeigt Änderung",
    w.document.getElementById("diff-counts").textContent,
  );
  w.ADM.debug.endCompare();
  await sleep(20);
  ok(w.document.getElementById("diff-counts").hidden, "Vergleich beendet");
  // Oberfläche: Ansichten, Tastatur, Abschnitte, Fokus, Menüs, Hover-Karte
  ok(app.classList.contains("vm-structure") && $$("#viewbar .vb-b").length === 6, "Ansichts-Schalter mit 6 Ansichten, Struktur aktiv");
  ok($$("#viewbar .vb-b").find((b) => /Änderungen/.test(b.textContent)).disabled, "„Änderungen“ ohne Vergleich gesperrt");
  key(w.document.body, "2", { altKey: true });
  await sleep(20);
  ok(app.classList.contains("vm-terminology"), "Alt+2 → Terminologie");
  $$("#viewbar .vb-b")[0].click();
  await sleep(20);
  pd(nodeOf("Feststellungsdatum"));
  await sleep(450);
  key(w.document.body, "Escape");
  await sleep(10);
  key(nodeOf("Feststellungsdatum"), "*");
  await sleep(20);
  ok(findIn("Feststellungsdatum").max === "*" && findIn("Feststellungsdatum").min === 0, "Taste * → 0..*");
  key(nodeOf("Feststellungsdatum"), "n");
  await sleep(30);
  const ren = $(".rename");
  ok(!!ren, "Taste N → neues Element, Umbenennen offen");
  ren.value = "Neu per Taste";
  key(ren, "Enter");
  await sleep(30);
  const dg = findIn("Diagnosen"),
    idx = dg.children.findIndex((x) => x.name.de === "Neu per Taste");
  ok(
    idx === dg.children.findIndex((x) => x.name.de === "Feststellungsdatum") + 1 && findIn("Neu per Taste").dtype === "date",
    "neues Element direkt darunter, Datentyp übernommen",
  );
  key(nodeOf("Neu per Taste"), "Tab", { shiftKey: true });
  await sleep(30);
  ok(
    findIn("Kurzbefund").children.some((x) => x.name.de === "Neu per Taste"),
    "Umschalt+Tab → ausgerückt",
  );
  key(nodeOf("Neu per Taste"), "Tab");
  await sleep(30);
  ok(
    findIn("Diagnosen").children.some((x) => x.name.de === "Neu per Taste"),
    "Tab → in die Gruppe davor eingerückt",
  );
  ok(!!$("#props .props-head .crumbs") && /Diagnosen/.test($("#props .crumbs").textContent), "Eigenschaften: fester Kopf mit Pfad");
  ok(!!$("#sec-add") && !$("#sec-fhir"), "leere Abschnitte als „Hinzufügen“");
  $("#sec-allg .sec-t").click();
  await sleep(10);
  ok($("#sec-allg").classList.contains("closed") && w.ADM.debug.ui.secClosed.includes("allg"), "Abschnitt einklappen und merken");
  $("#sec-allg .sec-t").click();
  key(w.document.body, ".", { ctrlKey: true });
  await sleep(20);
  ok(app.classList.contains("focus") && !$("#focus-exit").hidden, "Strg+. → Fokus");
  key(w.document.body, "Escape");
  await sleep(20);
  ok(!app.classList.contains("focus"), "Esc beendet Fokus");
  $$(".mb.dd-btn")[1].click();
  await sleep(10);
  ok(!$("#m-ansicht").hidden && $$(".menu-dd").length === 3, "Menüs Datei · Ansicht · Hilfe");
  $$("#m-ansicht [data-cmd=props]")[0].click();
  await sleep(20);
  ok($("#props").hidden && !$("#props-open").hidden, "Eigenschaften ausblenden, Lasche zum Öffnen");
  $("#props-open").click();
  await sleep(20);
  nodeOf("Diagnose-Code").dispatchEvent(new w.PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
  await sleep(600);
  ok(!w.document.querySelector(".hcard").hidden && /Diagnose-Code/.test(w.document.querySelector(".hcard").textContent), "Hover-Karte erscheint");
  ok(!nodeOf("Diagnose-Code").hasAttribute("title"), "kein Browser-Tooltip am Knoten");
});
