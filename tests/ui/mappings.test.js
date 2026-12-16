// AD-Mod – Oberflächentest: Mappings zu anderen Systemen (xBDT) mit Katalog – anlegen, Vorschläge, Prüfung, Abdeckung, Export.
// Aufruf: npm run test:ui (alle) oder node --test tests/ui/mappings.test.js
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");
const FIX = require("../helpers/catalog-fixture");

scenario(async ({ w, $, $$, findIn }) => {
  const app = w.ADM.app,
    C = w.ADM.core;
  const select = async (n) => {
    app.state.sel = n.id;
    app.state.pop = null;
    w.ADM.debug.render();
    await sleep(20);
  };
  ok(!!$$(".tool.term").find((b) => /xBDT/.test(b.textContent)), "Leiste: Mapping „xBDT“ unter „Mappings“");
  ok(!!$(".mi[data-cmd=catalog-load]") && !!app.commandById("map-coverage"), "Befehle: Mapping-Katalog laden, Mapping-Abdeckung");

  // ohne Katalog: Mapping anlegen, Formatprüfung
  const n = findIn("Geburtsdatum");
  await app.addTerm("map", n.id);
  await sleep(20);
  ok(
    C.mapGet(n, "xBDT") === "" && !!$("[data-k='map-xBDT']") && /Kein xBDT-Katalog geladen/.test($("#sec-map").textContent),
    "Mapping angelegt; Hinweis auf fehlenden Katalog",
  );
  const inp = $("[data-k='map-xBDT']");
  inp.value = "12";
  inp.dispatchEvent(new w.Event("input"));
  await sleep(20);
  ok(
    app.mappingIssues(n).some((i) => /Feldkennung erwartet/.test(i.text)),
    "ohne Katalog: Format der Feldkennung geprüft",
  );

  // Katalog laden
  ok((await app.loadCatalog(JSON.parse(JSON.stringify(FIX)), { quiet: true })) === true && app.catalogOf("xBDT").entries.length === 5, "Katalog geladen");
  C.mapSet(n, "xBDT", "");
  await select(n);
  const sug = $$("#sec-map .map-sug button").map((b) => b.textContent);
  ok(sug[0] === "1003 · Geburtsdatum (d, 8)", "Vorschläge aus dem Namen", sug);
  ok(!!$("#dl-map-xBDT") && $$("#dl-map-xBDT option").length === 5, "Auswahlliste mit den Feldkennungen des Katalogs");
  $$("#sec-map .map-sug button")[0].click();
  await sleep(20);
  ok(C.mapGet(n, "xBDT") === "1003", "Vorschlag übernommen");
  ok(
    /1003 · Geburtsdatum/.test($("#sec-map .map-info").textContent) && /Satzarten: 9001 M · 9002 K/.test($("#sec-map .map-info").textContent),
    "Angaben zur Feldkennung (Satzarten, Muss/Kann)",
  );
  ok(!app.mappingIssues(n).length, "Datum ↔ Datum: keine Hinweise");

  // unbekannte Kennung, Prüfleiste
  const v = findIn("Vorname");
  C.mapSet(v, "xBDT", "9999");
  w.ADM.debug.ui.checksOpen = true;
  w.ADM.debug.render();
  await sleep(20);
  ok(/Mapping: xBDT 9999: nicht im Katalog/.test($("#check-list").textContent), "Prüfleiste meldet unbekannte Feldkennung");

  // Abdeckung (Vorname wieder ohne Mapping – dafür muss ein Vorschlag erscheinen)
  C.mapSet(v, "xBDT", null);
  app.openCoverage("xBDT");
  await sleep(20);
  const d = $("#dlg-coverage");
  ok(d.open && /1 von \d+ Elementen haben ein xBDT-Mapping/.test(d.textContent), "Mapping-Abdeckung zeigt den Anteil", d.querySelector("p").textContent);
  ok(
    $$("#dlg-coverage .cov-sug").some((s) => s.textContent === "Vorschlag: 1002 · Vorname (a, ≤40)"),
    "Vorschläge in der Abdeckung",
  );
  d.close();

  // Export für ART-DECOR®
  const flat = [];
  const walk = (l) =>
    l.forEach((x) => {
      flat.push(x);
      walk(x.children || []);
    });
  walk(w.ADM.debug.exportData().nodes);
  ok(
    flat.some((x) => (x.properties || []).some((p) => p.name === "xBDT-Mapping-1" && p.value === "1003")),
    "Export für ART-DECOR®: Eigenschaft xBDT-Mapping-1",
  );
  ok(!$$("#sec-more .proprow input").some((i) => i.value === "xBDT-Mapping-1"), "Mapping erscheint nicht doppelt unter „Weitere Eigenschaften“");
});
