// AD-Mod – erfundener Mapping-Katalog für Tests (Format ad-mod-catalog-1). Bewusst keine Inhalte aus echten Spezifikationen.
"use strict";
module.exports = {
  format: "ad-mod-catalog-1",
  system: "xBDT",
  propertyPrefix: "xBDT",
  version: "9.9-test",
  source: { title: "Testkatalog", publisher: "AD-Mod-Tests" },
  entries: [
    {
      code: "1001",
      display: "Familienname",
      type: "a",
      length: "≤40",
      uses: [{ satzart: "9001 Testsatz", satzartCodes: ["9001"], occurrence: "1", obligation: "M" }],
    },
    {
      code: "1002",
      display: "Vorname",
      type: "a",
      length: "≤40",
      uses: [{ satzart: "9001 Testsatz", satzartCodes: ["9001"], occurrence: "1", obligation: "K" }],
    },
    {
      code: "1003",
      display: "Geburtsdatum",
      type: "d",
      length: "8",
      uses: [
        { satzart: "9001 Testsatz", satzartCodes: ["9001"], occurrence: "1", obligation: "M" },
        { satzart: "9002 Termin", satzartCodes: ["9002"], occurrence: "n", obligation: "K", name: "Datum" },
      ],
    },
    { code: "2001", display: "Körpergewicht", alternativeNames: ["Gewicht"], type: "f", length: "var", uses: [] },
    { code: "2002", display: "Anzahl der Kinder", type: "n", length: "2", uses: [] },
    { code: "1001", display: "doppelt", type: "a" },
    { display: "ohne Code" },
  ],
};
