/* AD-Mod – Bausteinbibliothek
   Allgemeine Bausteine zum Einfügen. */
(function (app) {
  "use strict";
  const { SCT, LNC, UCUM } = ADM.core;
  const { G, I } = app;

  // ---------- Bibliothek allgemeiner Bausteine (Kopie wird eingefügt; jede Einfügung bekommt neue IDs) ----------
  const vsC = (name, system, pairs, strength) => ({
    displayName: { de: name },
    strength: strength || "required",
    concepts: pairs.map(([code, display]) => ({ code, display, system })),
  });
  const vsInc = (name, oid, strength) => ({ displayName: { de: name }, strength: strength || "required", includes: [oid] });
  const d = (de) => ({ de });
  // kleine Teilbausteine, die in mehreren Vorlagen vorkommen
  const quantity = (name, min, max) =>
    G(name, min, max, [I("Wert", "decimal", 1, 1), I("Einheit", "code", 1, 1, { vs: vsInc("UCUM-Einheiten", UCUM), desc: d("Einheit nach UCUM.") })], {
      desc: d("Zahlenwert mit Einheit."),
      fhir: "Quantity",
    });
  const ident = (name, min, max) =>
    G(
      name,
      min,
      max,
      [I("System", "string", 1, 1, { desc: d("Namensraum der Kennung (OID oder URL), z. B. für IK-Nummer oder LANR.") }), I("Wert", "identifier", 1, 1)],
      { desc: d("Kennung mit Namensraum."), fhir: "Identifier" },
    );
  const address = () =>
    G(
      "Adresse",
      0,
      "*",
      [
        I("Straße", "string", 0, 1),
        I("Hausnummer", "string", 0, 1),
        I("Adresszusatz", "string", 0, 1),
        I("Postleitzahl", "string", 0, 1),
        I("Ort", "string", 0, 1),
        I("Land", "code", 0, 1),
      ],
      { desc: d("Postanschrift."), fhir: "Address" },
    );
  const contact = () =>
    G(
      "Kontaktdaten",
      0,
      "*",
      [
        I("Art", "code", 1, 1, {
          vs: vsC("Art der Kontaktangabe", "http://hl7.org/fhir/contact-point-system", [
            ["phone", "Telefon"],
            ["fax", "Fax"],
            ["email", "E-Mail"],
            ["pager", "Pager"],
            ["url", "Webadresse"],
            ["sms", "SMS"],
            ["other", "sonstige"],
          ]),
        }),
        I("Wert", "string", 1, 1, { desc: d("Telefonnummer, E-Mail-Adresse …") }),
        I("Verwendung", "code", 0, 1, {
          vs: vsC("Verwendung der Kontaktangabe", "http://hl7.org/fhir/contact-point-use", [
            ["home", "privat"],
            ["work", "dienstlich"],
            ["temp", "vorübergehend"],
            ["old", "veraltet"],
            ["mobile", "mobil"],
          ]),
        }),
      ],
      { desc: d("Telefon, E-Mail und andere Kontaktwege."), fhir: "ContactPoint" },
    );
  const period = (name) =>
    G(name, 0, 1, [I("Beginn", "datetime", 0, 1), I("Ende", "datetime", 0, 1)], { desc: d("Zeitraum mit Beginn und Ende."), fhir: "Period" });
  const timeSelect = (name) =>
    G(
      name,
      0,
      1,
      [
        I("Datum/Zeit", "datetime", 0, 1),
        period("Zeitspanne"),
        quantity("Alter", 0, 1),
        G("Altersspanne", 0, 1, [quantity("von", 0, 1), quantity("bis", 0, 1)], { desc: d("Altersbereich."), fhir: "Range" }),
        I("Lebensphase", "code", 0, 1, { desc: d("z. B. Kindheit, Jugend – ValueSet festlegen.") }),
        I("Freitext", "string", 0, 1),
      ],
      { choice: true, desc: d("Auswahl: genau eine der Angaben.") },
    );
  const LIB_RAW = [
    {
      cat: "Codierung",
      name: "Codierung (Code + Bezeichnung)",
      desc: "FHIR CodeableConcept: Codes aus einem oder mehreren Codesystemen und/oder Klartext",
      make: () =>
        G(
          "Codierung",
          1,
          1,
          [
            I("Code", "code", 0, "*", { vs: { displayName: d("Codes"), strength: "extensible" }, desc: d("Codes festlegen (ValueSet).") }),
            I("Bezeichnung", "string", 0, 1, { desc: d("Klartext, wenn kein passender Code vorhanden ist.") }),
          ],
          { open: true, desc: d("Code und/oder Bezeichnung."), fhir: "CodeableConcept" },
        ),
    },
    {
      cat: "Codierung",
      name: "Diagnose-Codierung (MIO-Muster)",
      desc: "Code-Auswahl ICD-10-GM, Alpha-ID, SNOMED CT, Orphanet oder anderes Codesystem, dazu Bezeichnung",
      make: () =>
        G(
          "Codierung Code/Bezeichnung",
          1,
          1,
          [
            G(
              "Code-Auswahl",
              0,
              1,
              [
                I("ICD-10-GM-Code", "code", 0, 1, { desc: d("OID der gültigen ICD-10-GM-Version im ValueSet ergänzen.") }),
                I("ALPHA-ID-Code", "code", 0, 1, { desc: d("OID der gültigen Alpha-ID-Version im ValueSet ergänzen.") }),
                I("SNOMED CT-Code", "code", 0, 1, { vs: vsInc("SNOMED CT", SCT) }),
                I("ORPHANET-Code", "code", 0, 1, { desc: d("OID von Orphanet im ValueSet ergänzen.") }),
                I("Code aus einem anderen Codesystem", "code", 0, 1),
              ],
              { open: true, choice: true, desc: d("Codierungen derselben Diagnose in verschiedenen Codesystemen.") },
            ),
            I("Bezeichnung", "string", 0, 1, { desc: d("Diagnose im Klartext.") }),
          ],
          { open: true, desc: d("Diagnose als Code und/oder Klartext.") },
        ),
    },
    {
      cat: "Codierung",
      name: "Status (klinisch + Verifikation)",
      desc: "Klinischer Status und Verifikationsstatus mit den HL7-Codes",
      make: () =>
        G(
          "Status",
          0,
          1,
          [
            I("Klinischer Status", "code", 0, 1, {
              vs: vsC("Klinischer Status", "http://terminology.hl7.org/CodeSystem/condition-clinical", [
                ["active", "aktiv"],
                ["recurrence", "Wiederauftreten"],
                ["relapse", "Rückfall"],
                ["inactive", "inaktiv"],
                ["remission", "Remission"],
                ["resolved", "abgeklungen"],
              ]),
            }),
            I("Verifikationsstatus", "code", 0, 1, {
              vs: vsC("Verifikationsstatus", "http://terminology.hl7.org/CodeSystem/condition-ver-status", [
                ["unconfirmed", "unbestätigt"],
                ["provisional", "vorläufig"],
                ["differential", "Differentialdiagnose"],
                ["confirmed", "bestätigt"],
                ["refuted", "widerlegt"],
                ["entered-in-error", "irrtümlich erfasst"],
              ]),
            }),
          ],
          { open: true, desc: d("Klinischer Status und Sicherheit der Angabe.") },
        ),
    },
    { cat: "Zeit", name: "Zeitraum (Beginn/Ende)", desc: "FHIR Period", make: () => Object.assign(period("Zeitraum"), { open: true }) },
    {
      cat: "Zeit",
      name: "Klinisch relevanter Zeitraum (MIO-Muster)",
      desc: "von/bis jeweils als Datum/Zeit, Zeitspanne, Alter, Altersspanne, Lebensphase oder Freitext",
      make: () =>
        G("Klinisch relevanter Zeitraum", 0, 1, [Object.assign(timeSelect("von"), { open: true }), timeSelect("bis")], {
          open: true,
          desc: d("Wann war der Sachverhalt klinisch relevant?"),
        }),
    },
    {
      cat: "Zeit",
      name: "Zeitpunkt oder Zeitraum (Auswahl)",
      desc: "Datum/Zeit, Zeitspanne, Alter … – genau eine Angabe",
      make: () => Object.assign(timeSelect("Zeitangabe-Auswahl"), { open: true }),
    },
    {
      cat: "Messwerte",
      name: "Menge mit Einheit",
      desc: "Zahlenwert mit UCUM-Einheit (FHIR Quantity)",
      make: () => Object.assign(quantity("Menge", 0, 1), { open: true }),
    },
    {
      cat: "Messwerte",
      name: "Referenzbereich",
      desc: "untere und obere Grenze mit Einheit",
      make: () =>
        G("Referenzbereich", 0, "*", [quantity("Untere Grenze", 0, 1), quantity("Obere Grenze", 0, 1), I("Bezeichnung", "string", 0, 1)], {
          open: true,
          desc: d("Normal- oder Zielbereich."),
          fhir: "Range",
        }),
    },
    {
      cat: "Messwerte",
      name: "Messwert / Beobachtung",
      desc: "Art (LOINC), Ergebnis, Zeitpunkt, Interpretation, Referenzbereich",
      make: () =>
        G(
          "Messwert",
          0,
          "*",
          [
            I("Art der Messung", "code", 1, 1, { vs: vsInc("LOINC", LNC) }),
            quantity("Ergebnis", 1, 1),
            I("Zeitpunkt", "datetime", 0, 1),
            I("Interpretation", "code", 0, 1, {
              vs: vsC(
                "Interpretation",
                "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation",
                [
                  ["N", "normal"],
                  ["H", "hoch"],
                  ["L", "niedrig"],
                  ["A", "auffällig"],
                ],
                "extensible",
              ),
            }),
            G("Referenzbereich", 0, "*", [quantity("Untere Grenze", 0, 1), quantity("Obere Grenze", 0, 1)], { fhir: "Range" }),
          ],
          { open: true, desc: d("Gemessener oder beobachteter Wert."), fhir: "Observation" },
        ),
    },
    {
      cat: "Klinisch",
      name: "Dosierung",
      desc: "Freitext, Dosis mit Einheit, Zeitschema, Behandlungszeitraum, Applikationsweg, Bedarf (FHIR Dosage)",
      make: () =>
        G(
          "Dosierung",
          0,
          "*",
          [
            I("Freitext", "string", 0, 1, { desc: d("Dosierung im Klartext, z. B. 1-0-1.") }),
            quantity("Dosis", 0, 1),
            G(
              "Zeitschema",
              0,
              1,
              [
                I("Häufigkeit", "count", 0, 1, { desc: d("Anzahl der Gaben je Zeiteinheit.") }),
                I("Zeiteinheit", "code", 0, 1, {
                  vs: vsC("Zeiteinheit", UCUM, [
                    ["min", "Minute"],
                    ["h", "Stunde"],
                    ["d", "Tag"],
                    ["wk", "Woche"],
                    ["mo", "Monat"],
                    ["a", "Jahr"],
                  ]),
                }),
                I("Tageszeit", "code", 0, "*", {
                  vs: vsC("Tageszeit", "http://hl7.org/fhir/event-timing", [
                    ["MORN", "morgens"],
                    ["NOON", "mittags"],
                    ["EVE", "abends"],
                    ["NIGHT", "nachts"],
                  ]),
                }),
              ],
              { open: true, desc: d("Wie oft und wann die Gabe erfolgt."), fhir: "Timing" },
            ),
            period("Behandlungszeitraum"),
            I("Applikationsweg", "code", 0, 1, { desc: d("z. B. oral, intravenös – ValueSet festlegen (z. B. EDQM Standard Terms).") }),
            I("Bei Bedarf", "boolean", 0, 1, { desc: d("Nur bei Bedarf anzuwenden.") }),
          ],
          { open: true, desc: d("Angaben zur Einnahme bzw. Anwendung."), fhir: "Dosage" },
        ),
    },
    {
      cat: "Klinisch",
      name: "Körperstelle mit Seitenlokalisation",
      desc: "Körperstelle (SNOMED CT), Seite links/rechts/beidseits, Freitext",
      make: () =>
        G(
          "Körperstelle",
          0,
          "*",
          [
            I("Körperstelle", "code", 1, 1, { vs: vsInc("SNOMED CT", SCT), desc: d("Anatomische Lokalisation (SNOMED CT, Körperstrukturen).") }),
            I("Seitenlokalisation", "code", 0, 1, {
              vs: vsC("Seitenlokalisation", SCT, [
                ["7771000", "links"],
                ["24028007", "rechts"],
                ["51440002", "beidseits"],
              ]),
            }),
            I("Freitext", "string", 0, 1, { desc: d("Genauere Beschreibung der Lokalisation.") }),
          ],
          { open: true, desc: d("Wo am Körper?"), fhir: "bodySite" },
        ),
    },
    {
      cat: "Personen & Organisationen",
      name: "Person (Name, Geburtsdatum, Geschlecht)",
      desc: "Vorname, Nachname, Geburtsdatum, Geschlecht",
      make: () =>
        G(
          "Person",
          1,
          1,
          [
            I("Vorname", "string", 1, "*"),
            I("Nachname", "string", 1, 1),
            I("Geburtsdatum", "date", 1, 1),
            I("Geschlecht", "code", 0, 1, {
              vs: vsC("Geschlecht", "http://hl7.org/fhir/administrative-gender", [
                ["male", "männlich"],
                ["female", "weiblich"],
                ["other", "divers"],
                ["unknown", "unbekannt"],
              ]),
            }),
          ],
          { open: true },
        ),
    },
    { cat: "Personen & Organisationen", name: "Adresse", desc: "Postanschrift", make: () => Object.assign(address(), { open: true }) },
    {
      cat: "Personen & Organisationen",
      name: "Kontaktdaten",
      desc: "Telefon, E-Mail … (FHIR ContactPoint)",
      make: () => Object.assign(contact(), { open: true }),
    },
    {
      cat: "Personen & Organisationen",
      name: "Identifikator (System + Wert)",
      desc: "z. B. IK-Nummer, LANR, BSNR (FHIR Identifier)",
      make: () => Object.assign(ident("Identifikator", 0, "*"), { open: true }),
    },
    {
      cat: "Personen & Organisationen",
      name: "Organisation / Einrichtung",
      desc: "Name, Identifikator, Adresse, Kontaktdaten",
      make: () =>
        G("Organisation", 0, 1, [I("Name", "string", 1, 1), ident("Identifikator", 0, "*"), address(), contact()], {
          open: true,
          desc: d("Einrichtung, Praxis, Krankenhaus …"),
          fhir: "Organization",
        }),
    },
    {
      cat: "Personen & Organisationen",
      name: "Behandelnde Person",
      desc: "Name, Fachrichtung, Identifikator, Kontaktdaten",
      make: () =>
        G(
          "Behandelnde Person",
          0,
          "*",
          [
            I("Name", "string", 1, 1),
            I("Fachrichtung", "code", 0, "*", { desc: d("ValueSet der Fachrichtungen festlegen.") }),
            ident("Identifikator", 0, "*"),
            contact(),
          ],
          { open: true, desc: d("Ärztin/Arzt oder andere Gesundheitsfachperson."), fhir: "Practitioner" },
        ),
    },
    {
      cat: "Personen & Organisationen",
      name: "Versicherung",
      desc: "Versichertennummer, Kostenträger, Versichertenart",
      make: () =>
        G(
          "Versicherungsverhältnis",
          1,
          1,
          [I("Versichertennummer", "identifier", 1, 1), I("Kostenträger", "string", 1, 1), I("Versichertenart", "code", 0, 1)],
          { open: true },
        ),
    },
    {
      cat: "Sonstiges",
      name: "Anmerkung (Text, Autor, Zeitpunkt)",
      desc: "FHIR Annotation",
      make: () =>
        G("Anmerkung", 0, "*", [I("Text", "text", 1, 1), I("Autor", "string", 0, 1), I("Zeitpunkt", "datetime", 0, 1)], {
          open: true,
          desc: d("Ergänzender Freitext."),
          fhir: "Annotation",
        }),
    },
    {
      cat: "Sonstiges",
      name: "Anhang (Dokument, Bild)",
      desc: "Titel, Inhalt, Dateiformat, Erstellungsdatum (FHIR Attachment)",
      make: () =>
        G(
          "Anhang",
          0,
          "*",
          [I("Titel", "string", 0, 1), I("Inhalt", "blob", 1, 1), I("Dateiformat (MIME-Typ)", "code", 0, 1), I("Erstellt am", "datetime", 0, 1)],
          { open: true, desc: d("Datei als Anhang."), fhir: "Attachment" },
        ),
    },
    { cat: "Sonstiges", name: "Kommentar (einfach)", desc: "einzelnes Freitextfeld", make: () => I("Kommentar", "string", 0, 1) },
  ];
  // jede Einfügung eines Bausteins merkt sich ihre Herkunft (Ansicht „Herkunft“)
  const LIB = LIB_RAW.map((x) => Object.assign({}, x, { make: () => app.stampTree(x.make(), "block", x.name) }));

  Object.assign(app, { vsC, vsInc, LIB });
})(ADM.app);
