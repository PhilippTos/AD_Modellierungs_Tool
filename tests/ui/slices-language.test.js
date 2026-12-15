// AD-Mod – Oberflächentest: Slice-Gruppe in den Eigenschaften, Export der Slicing-Angaben, Sprachumschalter DE | EN.
// Aufruf: npm run test:ui (alle) oder node --test tests/ui/slices-language.test.js
"use strict";
const { scenario, ok, sleep } = require("../helpers/ui");

scenario(async ({ w, $, $$, findIn }) => {
  const st = w.ADM.app.state;
  const select = async (n) => {
    st.sel = n.id;
    st.pop = null;
    w.ADM.debug.render();
    await sleep(20);
  };
  const setVal = async (k, v, ev) => {
    const i = $(`[data-k='${k}']`);
    i.value = v;
    i.dispatchEvent(new w.Event(ev || "input"));
    await sleep(20);
  };

  // ---------- Slice-Gruppe ----------
  const g = findIn("Angaben zur Person");
  await select(g);
  ok(!!$("[data-k='gtype'] option[value='slices']"), "Art der Gruppe bietet „Slices“");
  await setVal("gtype", "slices", "change");
  ok(
    g.slicing && g.slicing.discriminator === "value" && g.slicing.path === "system" && g.max === "*",
    "Gruppe wird Slice-Gruppe (Vorgaben, wiederholbar)",
    g.slicing,
  );
  ok(
    g.children.every((c) => c.slice && c.slice.name),
    "Slices erhalten Namensvorschläge",
    g.children.map((c) => c.slice && c.slice.name),
  );
  ok(!!$("[data-k='slc-disc']") && !!$("[data-k='slc-path']") && !!$("[data-k='slc-rules']"), "Eigenschaften zeigen Diskriminator, Pfad und Regel");
  await setVal("slc-rules", "closed", "change");
  ok(g.slicing.rules === "closed", "Regel geändert");
  ok($("#stage .node .shape.slc") !== null, "Fläche zeigt das Slices-Symbol");

  const v = findIn("Vorname");
  await select(v);
  ok($("[data-k='slc-name']").value === v.slice.name && !!$("[data-k='slc-value']"), "Slice: Name und Unterscheidungswert in den Eigenschaften");
  await setVal("slc-value", "http://example.org/sid/vorname");
  ok(v.slice.value === "http://example.org/sid/vorname", "Unterscheidungswert gesetzt");
  w.ADM.debug.ui.checksOpen = true;
  w.ADM.debug.render();
  await sleep(20);
  ok(/Slice: Unterscheidungswert fehlt/.test($("#check-list").textContent), "Prüfleiste meldet Slices ohne Unterscheidungswert");

  // ---------- Export und Rückweg ----------
  const flat = [];
  const walk = (l) =>
    l.forEach((x) => {
      flat.push(x);
      walk(x.children || []);
    });
  walk(w.ADM.debug.exportData().nodes);
  const eg = flat.find((x) => (x.properties || []).some((p) => p.name === "FHIR-Slicing-1"));
  const ev = flat.find((x) => (x.properties || []).some((p) => p.name === "FHIR-Slice-1" && /vorname = http/.test(p.value)));
  ok(
    !!eg && /rules: closed/.test(eg.properties.find((p) => p.name === "FHIR-Slicing-1").value) && !!ev,
    "Export für ART-DECOR®: Slicing und Slice als Eigenschaften",
  );
  const back = w.ADM.app.normalize({ type: "group", name: { de: "X" }, props: eg.properties.map((p) => ({ name: p.name, value: p.value })), children: [] });
  ok(
    back.slicing && back.slicing.rules === "closed" && !back.props.some((p) => p.name === "FHIR-Slicing-1"),
    "beim Laden werden die Eigenschaften wieder zu Slicing-Angaben",
  );

  await select(g);
  await setVal("gtype", "group", "change");
  ok(!g.slicing && !$("[data-k='slc-disc']"), "zurück zur normalen Gruppe");

  // ---------- Sprachumschalter ----------
  const n = findIn("Nachname");
  n.name.en = "Last name";
  n.desc.en = "English only description";
  n.desc.de = "";
  await select(n);
  ok(!!$("[data-k='name-de']") && !$("[data-k='name-en']"), "Name: Deutsch als Vorgabe, nur ein Eingabefeld");
  ok($("[data-k='name-lang-en']").classList.contains("has"), "Punkt am Umschalter: Englisch hat Inhalt");
  ok(!!$("[data-k='desc-en']") && $("[data-k='desc-en']").value === "English only description", "Beschreibung: ohne deutschen Text wird Englisch gezeigt");
  ok($("[data-k='desc-en']").classList.contains("desc-area"), "Beschreibung als großes, mitwachsendes Feld");
  $("[data-k='name-lang-en']").click();
  await sleep(40);
  ok(
    $("[data-k='name-en']") && $("[data-k='name-en']").value === "Last name" && $("[data-k='name-lang-en']").getAttribute("aria-pressed") === "true",
    "Umschalten auf Englisch",
  );
  await setVal("name-en", "Surname");
  ok(n.name.en === "Surname" && n.name.de === "Nachname", "Eingabe ändert nur die gewählte Sprache");
  await select(findIn("Vorname"));
  await select(n);
  ok(!!$("[data-k='name-en']"), "Wahl der Sprache bleibt je Feld erhalten");

  // ---------- Wertangaben nach FHIR-Datentyp ----------
  const groups = $$("[data-k='dtype'] optgroup").map((g) => g.label);
  ok(groups.length === 3 && /primitive/.test(groups[0]) && /general-purpose/.test(groups[1]), "Datentyp-Auswahl nach FHIR gruppiert", groups);
  ok(/FHIR string/.test($("[data-k='dtype'] option[value='string']").textContent), "Datentyp nennt den FHIR-Typ");
  const d = findIn("Geburtsdatum");
  await select(d);
  const precs = $$("[data-k='c-time'] option")
    .map((o) => o.value)
    .filter(Boolean);
  ok(precs.join() === "Y,YM,YMD" && /FHIR date/.test($("#sec-werte .c-fhir").textContent), "Datum: nur Jahr, Monat, Tag; Hinweis zum FHIR-Typ", precs);
});
