// AD-Mod – Modultests: ART-DECOR®-XML (decor-export.js).  Aufruf: npm test (alle) oder node --test tests/unit/decor-export.test.js
"use strict";
const { ADM, C, S, DOC, ok, sample, nameOfIn, wellFormed } = require("../helpers/lib");

(async () => {
  // ---------- ART-DECOR®-XML ----------
  const XD = ADM.decorExport;
  const mx = sample(),
    all2 = C.allNodes(mx.nodes);
  const outI = XD.build(mx, { zweck: "import", nameOf: nameOfIn(mx), now: "2026-12-14T10:11:12.345Z" });
  ok(wellFormed(outI.xml) === "", "wohlgeformt", wellFormed(outI.xml));
  ok(
    /^<\?xml version="1\.0" encoding="UTF-8"\?>/.test(outI.xml) &&
      /<decor>\s*<datasets>\s*<dataset /.test(outI.xml) &&
      /<terminology>/.test(outI.xml) &&
      !/<project/.test(outI.xml),
    "Ausschnitt mit datasets und terminology (ohne project)",
  );
  ok(
    (outI.xml.match(/<concept id="TEMP\.2\.\d+"/g) || []).length === all2.length &&
      /<dataset id="TEMP\.1\.1" effectiveDate="2026-12-14T00:00:00"/.test(outI.xml),
    "neue Elemente mit Platzhaltern TEMP.<Typ>.<n>",
  );
  ok(outI.counts.placeholders > 0 && /Platzhalter-ID/.test(outI.warnings[0]), "Import: Hinweis auf Platzhalter", outI.warnings);
  ok(
    /<name language="de-DE">Diagnose-Code \[1\.\.1\]<\/name>/.test(outI.xml) && /<name language="de-DE">Bemerkung<\/name>/.test(outI.xml),
    "Kardinalität im Namen (ohne, wenn unbekannt)",
  );
  ok(/<name language="en-US">Short report<\/name>/.test(outI.xml), "englischer Name des Datensatzes");
  ok(
    /<desc language="de-DE">Bedingung: Erforderlich, wenn „Klinischer Status“ angegeben ist; sonst optional\.<\/desc>/.test(outI.xml),
    "Bedingung als Satz in der Beschreibung",
  );
  ok(
    /<property name="FHIR-Mapping-1">Condition\.code<\/property>\s*<property name="EHDS-1\.0\.0-Mapping-1">/.test(outI.xml),
    "Eigenschaften, FHIR-Mapping zuerst",
  );
  const codeId = /<concept id="(TEMP\.2\.\d+)"[^>]*type="item">\s*<name language="de-DE">Diagnose-Code/.exec(outI.xml)[1];
  ok(
    new RegExp(`<valueDomain type="code">\\s*<conceptList id="${codeId.replace(/\./g, "\\.")}\\.0"/>`).test(outI.xml),
    "kodiertes Element: valueDomain mit conceptList",
  );
  ok(
    new RegExp(
      `<terminologyAssociation conceptId="${codeId.replace(/\./g, "\\.")}\\.0" valueSet="TEMP\\.11\\.1" flexibility="2026-12-14T00:00:00" strength="required"`,
    ).test(outI.xml),
    "ValueSet-Bindung an die conceptList mit Stärke, neues ValueSet statisch (flexibility = Datum)",
  );
  ok(
    /<valueSet id="TEMP\.11\.1" name="Diagnosen" displayName="Diagnosen"[^>]*>\s*<completeCodeSystem codeSystem="2\.16\.840\.1\.113883\.6\.1" codeSystemName="LOINC" flexibility="dynamic"\/>\s*<conceptList>\s*<concept code="123" codeSystem="2\.16\.840\.1\.113883\.6\.96" codeSystemName="SNOMED CT" displayName="Beispiel" level="0" type="L"\/>\s*<exception code="UNK"/.test(
      outI.xml,
    ),
    "ValueSet: ganzes Codesystem als completeCodeSystem vor der conceptList, Konzept und exception",
  );
  ok(
    /displayName="Problem list" effectiveDate="2026-12-14T00:00:00" equivalence="equivalent"\/>/.test(outI.xml) &&
      /displayName="Problem List Item" effectiveDate="[^"]+" equivalence="equivalent"/.test(outI.xml),
    "Code-Assoziationen mit equivalence",
  );
  ok(
    /<name language="de-DE">Bemerkung<\/name>\s*<desc language="de-DE"\/>/.test(outI.xml) &&
      /<name language="en-US">Short report<\/name>\s*<desc language="de-DE"\/>/.test(outI.xml),
    "desc immer vorhanden (leer, wenn ohne Beschreibung)",
  );
  ok(
    /valueSet="http:\/\/hl7\.org\/fhir\/ValueSet\/condition-clinical" flexibility="dynamic" strength="preferred"/.test(outI.xml) &&
      outI.warnings.some((w) => /URL statt OID/.test(w)),
    "ValueSet-Verweis mit Hinweis bei URL",
  );
  ok(
    /<conceptList id="TEMP\.2\.\d+\.0">\s*<concept id="TEMP\.2\.\d+\.1">\s*<name language="de-DE">Problem List Item<\/name>/.test(outI.xml) &&
      /code="problem-list-item" codeSystem="http:\/\/terminology\.hl7\.org\/CodeSystem\/condition-category"/.test(outI.xml),
    "fester kodierter Wert als einziges Konzept mit Assoziation",
  );
  ok(
    /conceptId="TEMP\.2\.\d+" code="11450-4" codeSystem="2\.16\.840\.1\.113883\.6\.1" codeSystemName="LOINC" displayName="Problem list"/.test(outI.xml),
    "Terminologie-Assoziation am Konzept",
  );
  ok(!/<!-- Kardinalität/.test(outI.xml), "Import ohne Ansichts-Kommentare");
  // geladene Elemente behalten ihre ID; Basis-OID zählt weiter
  const ml = sample();
  C.allNodes(ml.nodes).forEach((x, i) => {
    if (i < 3) x.ad = { id: "1.2.3.2." + (40 + i), effectiveDate: "2025-01-01T00:00:00", lastModifiedDate: "2025-02-01T00:00:00" };
  });
  const outB = XD.build(ml, {
    zweck: "import",
    baseOid: "1.2.3",
    nameOf: nameOfIn(ml),
    quelle: { datensatz: { id: "1.2.3.1.7", effectiveDate: "2025-01-01T00:00:00" } },
    changed: (n) => n.ad && n.ad.id === "1.2.3.2.41",
    now: "2026-12-14T10:11:12Z",
  });
  ok(wellFormed(outB.xml) === "" && /<dataset id="1\.2\.3\.1\.7" effectiveDate="2025-01-01T00:00:00"/.test(outB.xml), "Datensatz-ID aus der Quelle");
  ok(
    /<concept id="1\.2\.3\.2\.40" effectiveDate="2025-01-01T00:00:00" statusCode="draft" type="group" lastModifiedDate="2025-02-01T00:00:00">/.test(outB.xml) &&
      /<concept id="1\.2\.3\.2\.41"[^>]*lastModifiedDate="2026-12-14T10:11:12"/.test(outB.xml),
    "geladene Konzepte: ID behalten, geänderte mit neuem lastModifiedDate",
  );
  ok(
    /<concept id="1\.2\.3\.2\.43"/.test(outB.xml) && !/TEMP/.test(outB.xml) && /<valueSet id="1\.2\.3\.11\.1"/.test(outB.xml) && outB.counts.placeholders === 0,
    "neue IDs aus der Basis-OID, nach der höchsten vergebenen Nummer",
  );
  ok(
    XD.build(ml, { baseOid: "abc" }).warnings.some((w) => /keine gültige OID/.test(w)),
    "ungültige Basis-OID → Hinweis, Platzhalter",
  );
  // Ansicht: Kommentare; Texte maskiert
  const mv = sample();
  C.allNodes(mv.nodes)[1].name.de = 'A & B <x> "y" -- z';
  const outV = XD.build(mv, { zweck: "ansicht", nameOf: nameOfIn(mv), issuesOf: (id) => (id === "t3" ? [{ sev: "warn", text: "Test--Hinweis" }] : []) });
  ok(wellFormed(outV.xml) === "", "Ansicht wohlgeformt (auch mit Sonderzeichen)", wellFormed(outV.xml));
  ok(
    /A &amp; B &lt;x&gt; &quot;y&quot; -- z/.test(outV.xml) &&
      /<!-- Kardinalität 0\.\.\* · Konformanz O · neu -->/.test(outV.xml) &&
      /<!-- Warnung: Test–Hinweis -->/.test(outV.xml),
    "Ansicht: Kommentare mit Kardinalität und Prüfhinweisen, Texte maskiert",
  );
  const outNoEn = XD.build(sample(), { en: false });
  ok(!/en-US/.test(outNoEn.xml), "ohne Englisch: nur de-DE");

  // ---------- Werteliste aus ART-DECOR® (ad.conceptList) ----------
  const clFile = {
    quelle: { projekt: "demo-" },
    name: { de: "DS" },
    nodes: [
      {
        type: "group",
        name: { de: "G" },
        ad: { id: "2.999.2.1" },
        children: [
          {
            type: "item",
            name: { de: "Geschlecht" },
            dtype: "code",
            ad: {
              id: "2.999.2.5",
              inherit: { ref: "2.999.9.2.1" },
              conceptList: {
                id: "2.999.2.5.3",
                concepts: [
                  { id: "2.999.2.5.1", name: "männlich", codes: [{ code: "male", codeSystem: "2.16.840.1.113883.4.642.4.2", displayName: "Male" }] },
                  { id: "2.999.2.5.2", name: "weiblich", codes: [{ code: "female", codeSystem: "2.16.840.1.113883.4.642.4.2", displayName: "Female" }] },
                  { name: "ohne ID" },
                  null,
                ],
              },
            },
          },
          {
            type: "item",
            name: { de: "Art" },
            dtype: "code",
            fixed: { code: "x1", system: "2.999.5.1", display: "Art 1" },
            ad: {
              id: "2.999.2.6",
              conceptList: {
                id: "2.999.2.6.20210127120117.0",
                concepts: [{ id: "2.999.2.6.4", name: "Art 1", codes: [{ code: "x1", codeSystem: "2.999.5.1" }] }],
              },
            },
          },
          { type: "item", name: { de: "Verweis" }, dtype: "code", ad: { id: "2.999.2.7", conceptList: { ref: "2.999.2.5.3" } } },
          { type: "item", name: { de: "Kaputt" }, dtype: "code", ad: { id: "2.999.2.8", conceptList: "x" } },
        ],
      },
    ],
  };
  const rcl = S.artDecorFile(clFile),
    kids = rcl.model.nodes[0].children;
  ok(
    rcl.ok &&
      kids[0].ad.conceptList.id === "2.999.2.5.3" &&
      kids[0].ad.conceptList.concepts.length === 2 &&
      kids[0].ad.conceptList.concepts[0].codes[0].displayName === "Male" &&
      kids[0].ad.inherit.ref === "2.999.9.2.1",
    "Schema: Werteliste und inherit übernommen, Konzepte ohne ID verworfen",
    kids[0].ad,
  );
  ok(
    kids[2].ad.conceptList.id === null &&
      kids[2].ad.conceptList.ref === "2.999.2.5.3" &&
      !kids[3].ad.conceptList &&
      rcl.fixes.some((f) => /conceptList/.test(f.text)),
    "Schema: Verweis (ref) behalten, unlesbare Werteliste verworfen mit Hinweis",
  );
  const outCl = XD.build(rcl.model, { zweck: "import", now: "2026-12-14T10:00:00Z" });
  ok(wellFormed(outCl.xml) === "", "wohlgeformt mit geladenen Wertelisten", wellFormed(outCl.xml));
  ok(
    /<conceptList id="2\.999\.2\.5\.3">\s*<concept id="2\.999\.2\.5\.1">\s*<name language="de-DE">männlich<\/name>\s*<\/concept>\s*<concept id="2\.999\.2\.5\.2">/.test(
      outCl.xml,
    ),
    "geladene Werteliste mit echten IDs unverändert zurückgeschrieben",
  );
  ok(
    /conceptId="2\.999\.2\.5\.1" code="male" codeSystem="2\.16\.840\.1\.113883\.4\.642\.4\.2" displayName="Male"/.test(outCl.xml),
    "Codes der Werteliste als Assoziationen (mit Anzeigename)",
  );
  ok(
    /<conceptList id="2\.999\.2\.6\.20210127120117\.0">\s*<concept id="2\.999\.2\.6\.4">/.test(outCl.xml) &&
      /conceptId="2\.999\.2\.6\.4" code="x1"/.test(outCl.xml),
    "fester Wert verwendet das vorhandene Konzept der Werteliste",
  );
  ok(/<conceptList ref="2\.999\.2\.5\.3"\/>/.test(outCl.xml), "Werteliste per Verweis (ref)");
  ok(
    outCl.counts.unknownLists === 1 && /1 geladene kodierte/.test(outCl.warnings.join()),
    "Hinweis nur für das Element ohne bekannte Werteliste",
    outCl.warnings,
  );
  ok(!/2\.999\.2\.5\.0|2\.999\.2\.6\.0"/.test(outCl.xml), "keine geratenen IDs bei bekannter Werteliste");

  // ---------- Exporte mit Obligation und Codesystemen ----------
  const mo = sample();
  const dc = C.allNodes(mo.nodes).find((x) => x.name.de === "Diagnose-Code");
  dc.obl = { prod: "SHALL", disp: "", proc: "SHOULD", src: "EHDS-1.0.0" };
  dc.cs = [C.SCT, "2.16.840.1.113883.6.3"];
  const xo = XD.build(mo, { zweck: "import", nameOf: nameOfIn(mo) });
  ok(
    wellFormed(xo.xml) === "" && /<property name="EHDS-1\.0\.0-Obligation-1">befüllen: SHALL; verarbeiten: SHOULD<\/property>/.test(xo.xml),
    "ART-DECOR®-XML: Obligation als Eigenschaft",
  );
  const ho = DOC.build(mo, { nameOf: nameOfIn(mo) });
  ok(
    /Obligation<\/b>: Erzeuger muss befüllen · Empfänger soll verarbeiten \(EHDS-1\.0\.0\)/.test(ho) && /Codesysteme<\/b>: SNOMED CT, ICD-10 \(WHO\)/.test(ho),
    "Dokumentation: Obligation und Codesysteme",
  );
})().catch((e) => {
  require("node:test").test("Ausnahme beim Ausführen der Tests", () => {
    throw e;
  });
});
