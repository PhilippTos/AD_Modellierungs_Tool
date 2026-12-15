// AD-Mod – Oberflächentest: Vorgaben (Obligation, Codesysteme), Referenzpaket und Ansicht „Herkunft“.  Aufruf: npm run test:ui (alle) oder node --test tests/ui/reference-provenance.test.js
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");

scenario(async ({ w, $, $$, app, key, nodeOf, pd, findIn, downloads }) => {
  // Vorgaben: Obligation und Codesysteme als Satelliten; Referenzpaket mit Obligations, Kopfdaten, Herkunft
  const toolBtn = (label) => $$("#tools .tool").find((b) => b.textContent.trim() === label);
  ok(
    !!toolBtn("Obligation") && !!toolBtn("Codesysteme") && /Vorgaben/.test($("#tools").textContent),
    "Bausteinleiste: Kategorie „Vorgaben“ mit Obligation und Codesysteme",
  );
  const dcode = findIn("Diagnose-Code");
  pd(nodeOf("Diagnose-Code"));
  await sleep(450);
  key(w.document.body, "Escape");
  await sleep(10);
  toolBtn("Obligation").click();
  await sleep(30);
  ok(!!dcode.obl && !!$("#sec-obl") && nodeOf("Diagnose-Code").querySelector(".tdot.obl"), "Obligation angehängt: Satellit und Abschnitt „Vorgaben“");
  const prodSel = $("#sec-obl select[data-k='obl-prod']");
  prodSel.value = "SHALL";
  prodSel.dispatchEvent(new w.Event("change"));
  await sleep(20);
  ok(
    findIn("Diagnose-Code").obl.prod === "SHALL" && /Obligation-1 = befüllen: SHALL/.test($("#sec-obl").textContent),
    "Obligation festlegen, Vorschau der Eigenschaft",
  );
  toolBtn("Codesysteme").click();
  await sleep(30);
  ok(Array.isArray(findIn("Diagnose-Code").cs) && !!$("#sec-cs") && nodeOf("Diagnose-Code").querySelector(".tdot.cs"), "Codesysteme angehängt");
  const csSel = $("#sec-cs select");
  csSel.value = "2.16.840.1.113883.6.3";
  csSel.dispatchEvent(new w.Event("change"));
  await sleep(20);
  ok(
    findIn("Diagnose-Code").cs.includes("2.16.840.1.113883.6.3") && /ICD-10-GM/.test($("#sec-cs").textContent),
    "Codesystem aus der Tabelle gewählt, Hinweis ICD-10-GM",
  );
  const ergBtn = $$("#sec-cs button").find((b) => /Im ValueSet ergänzen/.test(b.textContent));
  ok(!!ergBtn, "Abgleich mit dem ValueSet: fehlendes Codesystem ergänzbar");
  ergBtn.click();
  await sleep(20);
  ok(findIn("Diagnose-Code").vs.includes.includes("2.16.840.1.113883.6.3"), "Codesystem ins ValueSet übernommen");
  const exN = w.ADM.core.allNodes(w.ENTWURF.exportData().nodes).find((x) => x.nameOhneKardinalitaet.de === "Diagnose-Code");
  ok(
    exN.properties.some((p) => p.name === "Obligation-1" && p.value === "befüllen: SHALL") &&
      exN.codesysteme.some((c) => c.codeSystem === "2.16.840.1.113883.6.3" && /ICD-10/.test(c.codeSystemName)),
    "JSON-Export: Obligation als Eigenschaft, Codesysteme als Angabe",
    exN.properties,
  );
  // Referenzpaket (frei erfunden)
  const U2 = "http://example.org/fhir/SD/",
    e2 = (p, x) => Object.assign({ id: p, path: p, min: 0, max: "1", short: p.split(".").pop(), definition: "Def " + p, base: { path: p } }, x || {});
  const oe = (code, actor) => ({
    url: "http://hl7.org/fhir/StructureDefinition/obligation",
    extension: [
      { url: "code", valueCode: code },
      { url: "actor", valueCanonical: "https://example.org/actor-" + actor },
    ],
  });
  const sdDoc = {
    resourceType: "StructureDefinition",
    url: U2 + "TestDoc",
    name: "TestDoc",
    kind: "logical",
    derivation: "specialization",
    snapshot: {
      element: [
        e2("TestDoc"),
        e2("TestDoc.header", { min: 1, type: [{ code: "Base" }], base: { path: "TestDataSet.header" } }),
        e2("TestDoc.header.author", { type: [{ code: "string" }], base: { path: "TestDataSet.header.author" } }),
        e2("TestDoc.problem", {
          min: 0,
          type: [{ code: "CodeableConcept" }],
          binding: { strength: "preferred", description: "SNOMED CT, ICD-10" },
          requirements: "ISO IPS",
        }),
        e2("TestDoc.period", { type: [{ code: "Period" }] }),
      ],
    },
  };
  const sdObl = {
    resourceType: "StructureDefinition",
    url: U2 + "TestDocObligations",
    name: "TestDocObligations",
    kind: "logical",
    derivation: "constraint",
    baseDefinition: U2 + "TestDoc",
    snapshot: { element: [e2("TestDoc.problem", { extension: [oe("SHALL:able-to-populate", "producer"), oe("SHALL:display", "consumer")] })] },
  };
  const fk = (name, j) => ({ name, text: async () => JSON.stringify(j) });
  await w.ENTWURF_REF.loadRefFiles([
    fk("package.json", { name: "test.pkg", version: "0.1.0", fhirVersions: ["5.0.0"], date: "20260101120000", license: "CC0-1.0" }),
    fk("doc.json", sdDoc),
    fk("obl.json", sdObl),
  ]);
  await sleep(30);
  ok(
    !!$(".ref-row.virt") && /Kopfdaten/.test($(".ref-row.virt").textContent) && !$(".ref-row[data-key='TestDoc.header']"),
    "Referenzbaum: geerbte Kopfdaten zusammengefasst (zugeklappt)",
  );
  ok(
    !!$(".ref-row[data-key='TestDoc.problem'] .tdot.obl.mini.lv-SHALL") && !!$(".ref-row[data-key='TestDoc.problem'] .tdot.cs.mini"),
    "Referenzbaum: Obligation- und Codesystem-Satellit",
  );
  ok(/CC0-1\.0/.test($(".ref-meta-box").textContent) && /1 Profile/.test($(".ref-meta-box").textContent), "Paketangaben unter „Referenz“");
  ok(!!w.ENTWURF_REF.refByKey("TestDoc.header.author"), "Schlüssel unter den Kopfdaten weiter auflösbar");
  const before2 = w.ADM.core.allNodes(w.ENTWURF.model().nodes).length;
  w.ENTWURF_REF.adoptRef(w.ENTWURF_REF.refByKey("TestDoc.problem"), 0);
  await sleep(30);
  const adopted = findIn("Problem");
  ok(
    adopted &&
      adopted.obl.prod === "SHALL" &&
      adopted.obl.src === "test-pkg-0.1.0" &&
      adopted.conf === "R" &&
      adopted.cs.join() === [w.ADM.core.SCT, "2.16.840.1.113883.6.3"].join() &&
      adopted.props.some((p) => p.name === "test-pkg-0.1.0-Quelle-1" && p.value === "ISO IPS"),
    "Übernehmen: Obligation → Konformanz R, Codesysteme, Herkunft",
    adopted && { obl: adopted.obl, conf: adopted.conf, cs: adopted.cs, props: adopted.props },
  );
  w.ENTWURF_REF.adoptRef(w.ENTWURF_REF.refByKey("TestDoc.period"), 0);
  await sleep(30);
  const per = findIn("Period");
  ok(
    per && per.type === "group" && per.children.map((x) => x.name.de).join() === "Beginn,Ende" && per.fhir === "Period",
    "Period wird zur Gruppe Beginn/Ende",
    per && per.type,
  );
  ok(w.ADM.core.allNodes(w.ENTWURF.model().nodes).length === before2 + 4, "zwei Vorlagen übernommen (mit Unterelementen)");
  // Herkunft: gefüllt = 1:1, Rand = verändert, neutral = eigen
  const hkOfName = (nm2) => w.ENTWURF.hkOf(findIn(nm2).id);
  ok(
    hkOfName("Problem").art === "eu" &&
      hkOfName("Problem").status === "gleich" &&
      hkOfName("Dosierung").art === "baustein" &&
      hkOfName("Dosierung").status === "gleich" &&
      !hkOfName("Arzneimittel"),
    "Herkunft gemerkt: Referenzmodell, Baustein; eigenes Element ohne Herkunft",
  );
  w.ENTWURF.setOpen(findIn("Medikation").id, true);
  w.ENTWURF.setOpen(findIn("Dosierung").id, true);
  w.ENTWURF.render();
  await sleep(20);
  key(w.document.body, "6", { altKey: true });
  await sleep(30);
  ok(
    app.classList.contains("vm-herkunft") && $$("#viewbar .hk-chip").length >= 3,
    "Alt+6 → Ansicht „Herkunft“ mit Zählern",
    $$("#viewbar .hk-chip").map((c) => c.textContent),
  );
  const dosN = () => nodeOf("Dosierung");
  ok(
    dosN().classList.contains("hk-baustein") && dosN().classList.contains("hk-gleich") && /^B/.test(dosN().querySelector(".hkb").textContent),
    "Baustein 1:1: gefüllt mit Kürzel B",
  );
  const dos = findIn("Dosierung");
  dos.min = 1;
  w.ENTWURF.render();
  await sleep(20);
  ok(
    dosN().classList.contains("hk-veraendert") && /✎/.test(dosN().querySelector(".hkb").textContent) && hkOfName("Dosierung").felder.join() === "card",
    "Kardinalität geändert → verändert (Rand, ✎)",
  );
  dos.name.de = "Dosierung (angepasst)";
  w.ENTWURF.render();
  await sleep(20);
  dos.min = 0;
  w.ENTWURF.render();
  await sleep(20);
  ok(
    hkOfName("Dosierung (angepasst)").status === "gleich" &&
      hkOfName("Dosierung (angepasst)").tf.join() === "name" &&
      nodeOf("Dosierung (angepasst)").classList.contains("hk-txt"),
    "nur Text angepasst → bleibt 1:1 (mit Hinweis)",
  );
  const fz = findIn("Dosierung (angepasst)").children.find((x) => x.name.de === "Freitext");
  fz.dtype = "text";
  w.ENTWURF.render();
  await sleep(20);
  ok(
    nodeOf("Dosierung (angepasst)").classList.contains("hk-inh") && nodeOf("Dosierung (angepasst)").classList.contains("hk-gleich"),
    "Unterelement verändert → Gruppe bleibt gefüllt, Punkt „Inhalt verändert“",
  );
  // Eigenschaften: zurücksetzen
  pd(nodeOf("Freitext"));
  await sleep(450);
  key(w.document.body, "Escape");
  await sleep(10);
  ok(!!$("#sec-herk") && /verändert/.test($("#sec-herk").textContent), "Eigenschaften: Abschnitt „Herkunft“");
  [...$$("#sec-herk button")].find((b) => /zurücksetzen/.test(b.textContent)).click();
  await sleep(20);
  ok(
    findIn("Freitext").dtype === "string" && w.ENTWURF.hkOf(fz.id).status === "gleich" && !nodeOf("Dosierung (angepasst)").classList.contains("hk-inh"),
    "auf Quelle zurücksetzen → wieder 1:1",
  );
  // Hover-Karte
  findIn("Problem").conf = "M";
  findIn("Problem").min = 1;
  w.ENTWURF.render();
  await sleep(20);
  nodeOf("Problem").dispatchEvent(new w.PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
  await sleep(600);
  ok(
    /aus Referenzmodell test-pkg-0\.1\.0 – verändert: Kardinalität 0\.\.1 → 1\.\.1, Konformanz R → M/.test(w.document.querySelector(".hcard").textContent),
    "Hover-Karte nennt Quelle und Änderungen alt → neu",
    w.document.querySelector(".hcard").textContent,
  );
  // Filter über die Zähler
  const chipEu = $$("#viewbar .hk-chip").find((c) => /EU verändert/.test(c.textContent));
  chipEu.click();
  await sleep(20);
  ok(!nodeOf("Problem").classList.contains("hk-dim") && nodeOf("Arzneimittel").classList.contains("hk-dim"), "Zähler anklicken hebt nur diese Gruppe hervor");
  $$("#viewbar .hk-chip")
    .find((c) => c.getAttribute("aria-pressed") === "true")
    .click();
  await sleep(10);
  key(w.document.body, "1", { altKey: true });
  await sleep(20);
  ok(!nodeOf("Problem").classList.contains("hk") && !nodeOf("Problem").querySelector(".hkb"), "außerhalb der Ansicht „Herkunft“ keine Färbung");
});
