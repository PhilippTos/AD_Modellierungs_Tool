// AD-Mod – Oberflächentest: Export als ART-DECOR®-XML.  Aufruf: npm run test:ui (alle) oder node --test tests/ui/decor-xml.test.js
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");

scenario(async ({ w, $, $$, app, key, nodeOf, pd, findIn, downloads }) => {
  // ART-DECOR®-XML: Dialog, Schranke bei Warnungen, Datei mit XML-Parser prüfen
  w.ADM.debug.openDecorDialog();
  await sleep(20);
  const dd = $("#dlg-decor"),
    exB = [...dd.querySelectorAll("button")].find((b) => b.textContent === "Exportieren");
  ok(dd.open && /Konzepte/.test(dd.querySelector(".fx-warn").textContent) && /Platzhalter/.test(dd.textContent), "Dialog mit Vorschau und Platzhalter-Hinweis");
  const hasWarn = w.document.querySelector("#check-counts") && /[1-9]\d* Warnung/.test($("#check-counts").textContent);
  if (hasWarn) {
    ok(exB.disabled, "Import: Warnungen der Prüfleiste müssen bestätigt werden");
    const cb = dd.querySelector(".gate.warn input");
    cb.checked = true;
    cb.dispatchEvent(new w.Event("change"));
    await sleep(10);
  }
  ok(!exB.disabled, "nach Bestätigung exportierbar");
  const nBlobs = downloads.length;
  exB.click();
  await sleep(30);
  const xmlBlob = downloads.slice(nBlobs).find((x) => x instanceof w.Blob);
  const blobText = (bl) =>
    new Promise((res) => {
      const fr = new w.FileReader();
      fr.onload = () => res(fr.result);
      fr.readAsText(bl);
    });
  ok(downloads.some((d2) => /^DECOR_.*\.xml$/.test(d2)) && !!xmlBlob, "XML-Datei gespeichert");
  const doc = new w.DOMParser().parseFromString(await blobText(xmlBlob), "application/xml");
  ok(!doc.getElementsByTagName("parsererror").length && doc.documentElement.nodeName === "decor", "XML-Parser: wohlgeformt, Wurzel <decor>");
  ok(
    doc.querySelectorAll("dataset > concept").length === w.ADM.debug.model().nodes.length &&
      doc.querySelectorAll("dataset concept[statusCode]").length === w.ADM.core.allNodes(w.ADM.debug.model().nodes).length,
    "ein concept je Knoten, Baum wie im Modell",
  );
  ok(
    doc.querySelectorAll("terminology > valueSet").length > 0 && doc.querySelectorAll("terminology > terminologyAssociation[valueSet]").length > 0,
    "ValueSets und Bindungen in terminology",
  );
});
