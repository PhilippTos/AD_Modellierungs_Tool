/* AD-Mod – Kern: fachliche Listen und reine Hilfsfunktionen (ohne DOM).
   Klassisches Skript (läuft auch per Doppelklick ohne Server); in Node über tests/run.js geladen. */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));

  // ---------- Fachliche Listen (wie ART-DECOR®) ----------
  const DT = {
    code: "Kode",
    text: "Text",
    string: "Zeichenkette",
    date: "Datum",
    datetime: "Datum/Zeit",
    quantity: "Quantität",
    boolean: "Boolean",
    identifier: "Identifikator",
    count: "Anzahl",
    decimal: "Dezimalzahl",
    ordinal: "Ordinal",
    duration: "Dauer",
    ratio: "Verhältnis",
    currency: "Währung",
    blob: "Binärdaten",
    complex: "Komplex",
  };
  const QUICK_DT = ["code", "text", "string", "date", "datetime", "quantity", "boolean", "identifier", "count"];
  const CODED = new Set(["code", "ordinal"]);
  const CONF = { R: "erforderlich (R)", M: "Pflicht (M)", C: "bedingt (C)", O: "optional (O)", NP: "nicht erlaubt (NP)" };
  const STATUS = { draft: "Entwurf", new: "neu", pending: "in Prüfung", final: "final", deprecated: "veraltet" };
  const STRENGTH = {
    required: "verbindlich (required)",
    extensible: "erweiterbar (extensible)",
    preferred: "empfohlen (preferred)",
    example: "Beispiel (example)",
  };

  // ---------- Codesysteme: gespeichert als OID oder canonical URL ----------
  const AD_HOC = "ad-hoc",
    NF_OID = "2.16.840.1.113883.5.1008";
  const SCT = "2.16.840.1.113883.6.96",
    LNC = "2.16.840.1.113883.6.1",
    UCUM = "2.16.840.1.113883.6.8";
  const CS_QUICK = [
    { oid: SCT, name: "SNOMED CT" },
    { oid: LNC, name: "LOINC" },
  ];
  const CS_NAME = {
    [SCT]: "SNOMED CT",
    [LNC]: "LOINC",
    [UCUM]: "UCUM",
    [NF_OID]: "HL7 NullFlavor",
    [AD_HOC]: "Ad-hoc (projekteigen)",
    "http://terminology.hl7.org/CodeSystem/condition-clinical": "HL7 condition-clinical",
    "http://terminology.hl7.org/CodeSystem/condition-category": "HL7 condition-category",
    "http://hl7.org/fhir/administrative-gender": "HL7 administrative-gender",
  };
  // frühere Entwürfe speicherten Namen – beim Laden in OID/URL umwandeln
  const LEGACY_CS = {
    "SNOMED CT": SCT,
    LOINC: LNC,
    UCUM: UCUM,
    "HL7 NullFlavor": NF_OID,
    "Ad-hoc (projekteigenes Codesystem)": AD_HOC,
    "HL7 condition-clinical": "http://terminology.hl7.org/CodeSystem/condition-clinical",
    "HL7 condition-category": "http://terminology.hl7.org/CodeSystem/condition-category",
    "HL7 administrative-gender": "http://hl7.org/fhir/administrative-gender",
  };
  /** Codesystem-Angabe vereinheitlichen (frühere Namen → OID/URL). @param {string | null | undefined} x @returns {string} */
  const csMigrate = (x) => {
    const t = (x || "").trim();
    return LEGACY_CS[t] || t;
  };
  /** Anzeigename eines Codesystems (OID/URL, sonst die Angabe selbst). @param {string} x @returns {string} */
  const csName = (x) => CS_NAME[x] || x;
  /** gültige OID, URL oder Ad-hoc-Codesystem? @param {string} x @returns {boolean} */
  const csValid = (x) => x === AD_HOC || /^[0-2](\.(0|[1-9]\d*))+$/.test(x) || /^https?:\/\/\S+$/.test(x);
  // FHIR-Systemkennung für ein Codesystem (bekannte OIDs → kanonische URL, sonst urn:oid:)
  const FHIR_SYS = {
    [SCT]: "http://snomed.info/sct",
    [LNC]: "http://loinc.org",
    [UCUM]: "http://unitsofmeasure.org",
    [NF_OID]: "http://terminology.hl7.org/CodeSystem/v3-NullFlavor",
  };
  /** FHIR-Systemkennung (bekannte OIDs → kanonische URL, sonst urn:oid:). @param {string} x @returns {string} */
  const csUri = (x) => FHIR_SYS[x] || (/^[0-2](\.\d+)+$/.test(x || "") ? "urn:oid:" + x : x || "");

  const NULLFLAVOR = {
    NI: "keine Information",
    UNK: "unbekannt",
    ASKU: "gefragt, aber unbekannt",
    NASK: "nicht gefragt",
    OTH: "sonstige",
    NA: "nicht zutreffend",
    MSK: "maskiert",
  };
  const VS_TYPES = { L: "Konzept", A: "abstrakt (nicht wählbar)", D: "veraltet", E: "Ausnahme (nullFlavor)" };
  const PROP_NAMES = ["Arbeitspaket", "KVDT-Mapping-1", "KVDT-Feldbezeichnung-1", "Hinweis"];
  const CARD_PRESETS = [
    [0, 1],
    [1, 1],
    [0, "*"],
    [1, "*"],
  ];

  // ---------- Knoten ----------
  /** alle Knoten eines Baums in Dokumentreihenfolge. @param {AdmNode[]} list @param {AdmNode[]} [out] @returns {AdmNode[]} */
  function allNodes(list, out = []) {
    for (const n of list) {
      out.push(n);
      if (n.children) allNodes(n.children, out);
    }
    return out;
  }
  /** Kardinalität als Text „min..max“ (unbekannt = „?“). @param {Pick<AdmNode, "min" | "max">} n @returns {string} */
  const card = (n) => `${n.min == null ? "?" : n.min}..${n.max == null ? "?" : n.max}`;
  /** @param {Pick<AdmNode, "min" | "max">} n @returns {boolean} */
  const cardKnown = (n) => n.min != null && n.max != null;
  /** Name mit angehängter Kardinalität, wie er in ART-DECOR® steht. @param {AdmNode} n @param {"de" | "en"} l @returns {string} */
  const fullName = (n, l) => (n.name[l] || "").trim() + (cardKnown(n) ? ` [${card(n)}]` : "");
  // Bedingung als einheitlicher Satz – wird an die Beschreibung angehängt (ART-DECOR® kennt Bedingungen nur in Transaktionen)
  const THEN_TEXT = { R: "erforderlich", M: "verpflichtend", NP: "nicht erlaubt", O: "optional" };
  /** Bedingung als einheitlicher Satz. @param {AdmNode} n @param {((id: string) => string | null) | null} [nameOf] @returns {string} */
  function condSentence(n, nameOf) {
    const c = n.condition;
    if (!c) return "";
    const parts = c.rules
      .filter((r) => r.ref)
      .map((r) => {
        const nmx = nameOf ? nameOf(r.ref) : null,
          x = nmx != null ? `„${nmx || "(ohne Namen)"}“` : "„(gelöschtes Element)“";
        const clause = r.op === "absent" ? `${x} nicht angegeben ist` : r.op === "equals" ? `${x} den Wert „${r.value || "…"}“ hat` : `${x} angegeben ist`;
        return `${THEN_TEXT[r.then]}, wenn ${clause}`;
      });
    let t = parts.join("; ");
    if (parts.length) t += `; sonst ${THEN_TEXT[c.otherwise]}.`;
    if (t) t = t.charAt(0).toUpperCase() + t.slice(1);
    const extra = (c.text || "").trim();
    return t || extra ? "Bedingung: " + [t, extra].filter(Boolean).join(" ") : "";
  }
  /** Beschreibung samt Bedingungssatz (nur deutsch). @param {AdmNode} n @param {"de" | "en"} l @param {((id: string) => string | null) | null} [nameOf] @returns {string} */
  const composedDesc = (n, l, nameOf) => {
    const b = (n.desc[l] || "").trim(),
      c = l === "de" && n.conf === "C" ? condSentence(n, nameOf) : "";
    return c ? (b ? b + "\n\n" : "") + c : b;
  };
  const vsTechName = (v) =>
    v.name ||
    (v.displayName.de || "")
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/Ä/g, "Ae")
      .replace(/Ö/g, "Oe")
      .replace(/Ü/g, "Ue")
      .replace(/ß/g, "ss")
      .replace(/[^A-Za-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  const escHtml = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // ---------- Codesysteme nach Namen (z. B. aus Bindungstexten der EU-Modelle: „SNOMED CT, ICD-10“) ----------
  // q = Quelle der OID: R = im öffentlichen OID-Repository bestätigt, E = so in eHDSI/MyHealth@EU verwendet, H = kanonische URL der HL7-Terminologie
  const HL7T = "http://terminology.hl7.org/CodeSystem/",
    HL7F = "http://hl7.org/fhir/";
  const CS_TABLE = [
    { re: /^SNOMED/i, id: SCT, name: "SNOMED CT", q: "R" },
    { re: /^LOINC/i, id: LNC, name: "LOINC", q: "R" },
    { re: /^UCUM/i, id: UCUM, name: "UCUM", q: "R" },
    { re: /^ICD-?O(-?3)?\b/i, id: "2.16.840.1.113883.6.43.1", name: "ICD-O-3", q: "R" },
    {
      re: /^ICD-?10/i,
      id: "2.16.840.1.113883.6.3",
      name: "ICD-10 (WHO)",
      q: "R",
      note: "in Deutschland ICD-10-GM – versionsabhängige OID (1.2.276.0.76.5.…) im ValueSet ergänzen",
    },
    { re: /^ATC/i, id: "2.16.840.1.113883.6.73", name: "ATC (WHO)", q: "R", note: "in Deutschland ggf. ATC-DE (BfArM)" },
    { re: /^EDQM/i, id: "0.4.0.127.0.16.1.1.2.1", name: "EDQM Standard Terms", q: "E" },
    { re: /^Orpha/i, id: "1.3.6.1.4.1.12559.11.10.1.3.1.44.5", name: "Orphanet (ORPHAcode)", q: "E" },
    { re: /^ISO 3166/i, id: "1.0.3166.1.2.2", name: "ISO 3166-1 alpha-2", q: "R" },
    { re: /^NPU/i, id: "1.2.208.176.2.1", name: "NPU", q: "R", note: "OID-Repository nennt die dänische Fassung – vor Verwendung prüfen" },
    { re: /^dicom|^DCM/i, id: "1.2.840.10008.2.16.4", name: "DICOM (DCM)", q: "R" },
    { re: /^BCP[ -]?47/i, id: "urn:ietf:bcp:47", name: "BCP 47 (Sprachen)", q: "H" },
    { re: /^BCP[ -]?13/i, id: "urn:ietf:bcp:13", name: "BCP 13 (MIME-Typen)", q: "H" },
    { re: /Data absent reason/i, id: HL7T + "data-absent-reason", name: "HL7 Data Absent Reason", q: "H" },
    { re: /ObservationInterpretation/i, id: HL7T + "v3-ObservationInterpretation", name: "HL7 ObservationInterpretation", q: "H" },
    { re: /Reference Range Meaning/i, id: HL7T + "referencerange-meaning", name: "HL7 Reference Range Meaning", q: "H" },
    { re: /v3-Race/i, id: HL7T + "v3-Race", name: "HL7 v3 Race", q: "H" },
    { re: /ProbabilityDistributionType/i, id: HL7T + "v3-ProbabilityDistributionType", name: "HL7 ProbabilityDistributionType", q: "H" },
    { re: /sex-parameter-for-clinical-use/i, id: HL7F + "sex-parameter-for-clinical-use", name: "HL7 Sex Parameter for Clinical Use", q: "H" },
    { re: /Observation status/i, id: HL7F + "observation-status", name: "HL7 Observation Status", q: "H" },
    { re: /AddressUse/i, id: HL7F + "address-use", name: "HL7 AddressUse", q: "H" },
    { re: /AddressType/i, id: HL7F + "address-type", name: "HL7 AddressType", q: "H" },
    { re: /Flag-status/i, id: HL7F + "flag-status", name: "HL7 Flag Status", q: "H" },
    { re: /Flag-priority/i, id: HL7T + "flag-priority-code", name: "HL7 Flag Priority", q: "H" },
    { re: /allergy intolerance (clinical )?status/i, id: HL7T + "allergyintolerance-clinical", name: "HL7 AllergyIntolerance Clinical Status", q: "H" },
    { re: /allergy intolerance verification/i, id: HL7T + "allergyintolerance-verification", name: "HL7 AllergyIntolerance Verification", q: "H" },
    { re: /allergy intolerance criticality/i, id: HL7F + "allergy-intolerance-criticality", name: "HL7 AllergyIntolerance Criticality", q: "H" },
    { re: /reaction event severity/i, id: HL7F + "reaction-event-severity", name: "HL7 Reaction Event Severity", q: "H" },
    { re: /Request status/i, id: HL7F + "request-status", name: "HL7 Request Status", q: "H" },
    { re: /Condition Clinical Status/i, id: HL7T + "condition-clinical", name: "HL7 Condition Clinical Status", q: "H" },
    { re: /Condition\/Diagnosis Severity/i, id: SCT, name: "SNOMED CT", q: "R", note: "HL7-ValueSet condition-severity – Codes aus SNOMED CT" },
  ];
  CS_TABLE.forEach((x) => {
    if (!CS_NAME[x.id]) CS_NAME[x.id] = x.name;
  });
  const CS_Q = { R: "im OID-Repository bestätigt", E: "OID wie in eHDSI (MyHealth@EU)", H: "kanonische URL (HL7/IETF)" };
  // Text → erkannte Codesysteme (ohne Doppelte) und Rest; Zusätze wie „for units“ bleiben als Hinweis erhalten
  /** @param {string} desc @returns {{ hits: { id: string, name: string, q: string, note: string, extra: string[] }[], rest: string[] }} */
  function csFromText(desc) {
    const hits = [],
      rest = [];
    String(desc || "")
      .split(/[,;]/)
      .map((x) => x.trim().replace(/\.$/, ""))
      .filter(Boolean)
      .forEach((part) => {
        const t = part.replace(/^(e\.g\.|z\. ?B\.)\s*/i, "").replace(/^hl7:\s*/i, "HL7 ");
        const x = CS_TABLE.find((c) => c.re.test(t) || c.re.test(t.replace(/^HL7\s+/i, "")));
        if (!x) {
          rest.push(part);
          return;
        }
        // Zusatz nur aus Klammern bzw. „for …“/„if …“ (z. B. „UCUM for units“), bei DICOM die CID
        const cid = /cid-?(\d+)(?:-(.+))?/i.exec(t),
          par = /\(([^)]+)\)?\s*$/.exec(t),
          qual = /\b(?:for|if|bei|für)\b.+$/i.exec(t);
        const extra = (cid ? `CID ${cid[1]}${cid[2] ? " " + cid[2] : ""}` : par ? par[1] : qual ? qual[0] : "").trim();
        const h = hits.find((y) => y.id === x.id);
        if (h) {
          if (extra && !h.extra.includes(extra)) h.extra.push(extra);
        } else hits.push({ id: x.id, name: x.name, q: x.q, note: x.note || "", extra: extra ? [extra] : [] });
      });
    return { hits, rest };
  }

  // ---------- Obligations (Verbindlichkeit wie in den EU-Modellen): Erzeuger befüllen, Empfänger anzeigen/verarbeiten ----------
  const OBL_LEVEL = { SHALL: "muss", SHOULD: "soll", MAY: "kann" };
  const OBL_RANK = { "": 0, MAY: 1, SHOULD: 2, SHALL: 3 };
  const OBL_ACTS = [
    ["prod", "befüllen"],
    ["disp", "anzeigen"],
    ["proc", "verarbeiten"],
  ];
  /** @param {AdmObligation | null | undefined} o @returns {boolean} */
  const oblEmpty = (o) => !o || OBL_ACTS.every(([k]) => !o[k]);
  // Kurztext „Erzeuger muss befüllen · Empfänger muss anzeigen, soll verarbeiten“
  /** @param {AdmObligation | null | undefined} o @returns {string} */
  function oblText(o) {
    if (oblEmpty(o)) return "";
    const a = o.prod ? [`Erzeuger ${OBL_LEVEL[o.prod]} befüllen`] : [];
    const e = [o.disp && `${OBL_LEVEL[o.disp]} anzeigen`, o.proc && `${OBL_LEVEL[o.proc]} verarbeiten`].filter(Boolean);
    if (e.length) a.push("Empfänger " + e.join(", "));
    return a.join(" · ");
  }
  // als Eigenschaft für ART-DECOR®: Name „<Quelle>-Obligation-1“ (bzw. „Obligation-1“), Wert maschinenlesbar „befüllen: SHALL; anzeigen: SHOULD“
  const oblPropName = (o) => (o && o.src ? o.src + "-" : "") + "Obligation-1";
  /** @param {Pick<AdmNode, "obl">} n @returns {{ name: string, value: string } | null} */
  function oblProp(n) {
    const o = n.obl;
    if (oblEmpty(o)) return null;
    return {
      name: oblPropName(o),
      value: OBL_ACTS.filter(([k]) => o[k])
        .map(([k, l]) => `${l}: ${o[k]}`)
        .join("; "),
    };
  }
  const OBL_PROP_RE = /^(?:(.+)-)?Obligation-1$/;
  /** @param {{ name: string, value: string }} p @returns {AdmObligation | null} */
  function oblFromProp(p) {
    const m = OBL_PROP_RE.exec(p.name || "");
    if (!m) return null;
    /** @type {AdmObligation} */
    const o = { prod: "", disp: "", proc: "", src: m[1] || "" };
    OBL_ACTS.forEach(([k, l]) => {
      const x = new RegExp(l + "\\s*:\\s*(SHALL|SHOULD|MAY)", "i").exec(p.value || "");
      if (x) o[k] = /** @type {AdmObligationLevel} */ (x[1].toUpperCase());
    });
    return oblEmpty(o) ? null : o;
  }

  // ---------- Mappings zu anderen Systemen (z. B. xBDT): als Eigenschaft „<Kürzel>-Mapping-1“ (wie die EHDS-Mappings) ----------
  const MAP_SYSTEMS = { xBDT: { label: "xBDT", code: "Feldkennung", codeRe: /^\d{4}$/, example: "3101" } };
  const mapPropName = (sys) => sys + "-Mapping-1",
    mapCommentName = (sys) => sys + "-Mapping-Kommentar-1";
  /** Wert des Mappings („3101, 3102“), "" = angelegt, aber leer; null = kein Mapping */
  function mapGet(n, sys) {
    const p = (n.props || []).find((x) => x.name === mapPropName(sys));
    return p ? String(p.value || "") : null;
  }
  /** Mapping setzen (null entfernt Mapping und Kommentar) */
  function mapSet(n, sys, value, comment) {
    const keep = (n.props || []).filter((x) => x.name !== mapPropName(sys) && (value !== null || x.name !== mapCommentName(sys)));
    if (value !== null) {
      const i = (n.props || []).findIndex((x) => x.name === mapPropName(sys));
      const p = { name: mapPropName(sys), value: String(value) };
      if (i >= 0 && i <= keep.length) keep.splice(i, 0, p);
      else keep.push(p);
      if (comment !== undefined) {
        const j = keep.findIndex((x) => x.name === mapCommentName(sys));
        if (j >= 0) keep.splice(j, 1);
        if (comment) keep.push({ name: mapCommentName(sys), value: comment });
      }
    }
    n.props = keep;
  }
  const mapComment = (n, sys) => ((n.props || []).find((x) => x.name === mapCommentName(sys)) || {}).value || "";
  /** Mappings eines Eintrags zu den bekannten Systemen: [{ sys, value, comment }] */
  const mappingsOf = (n) =>
    Object.keys(MAP_SYSTEMS)
      .map((sys) => ({ sys, value: mapGet(n, sys), comment: mapComment(n, sys) }))
      .filter((m) => m.value !== null);
  const isMapProp = (name) => Object.keys(MAP_SYSTEMS).some((s) => name === mapPropName(s) || name === mapCommentName(s));

  // ---------- Slicing (FHIR): eine Slice-Gruppe zerlegt ein wiederholbares Element in benannte Slices ----------
  // Gruppe: slicing { discriminator, path, rules }; jedes Unterelement: slice { name, value } (Unterscheidungswert am Diskriminator-Pfad)
  const SLICE_DISCRIMINATORS = {
    value: "Wert (value)",
    pattern: "Muster (pattern)",
    type: "Typ (type)",
    profile: "Profil (profile)",
    exists: "vorhanden (exists)",
  };
  const SLICE_RULES = { open: "offen – weitere Einträge erlaubt", closed: "geschlossen – nur die Slices", openAtEnd: "offen am Ende" };
  const SLICE_RULE_SHORT = { open: "offen", closed: "geschlossen", openAtEnd: "offen am Ende" };
  /** Slice-Name nach FHIR (sliceName): Buchstaben, Ziffern, Bindestrich, Unterstrich */
  const SLICE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9\-_]*$/;
  /** Vorschlag für einen Slice-Namen aus dem Namen des Eintrags (z. B. „Versichertennummer“ → „versichertennummer“) */
  function sliceNameFrom(name) {
    const t = translit(String(name || ""))
      .replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ""))
      .replace(/^[^A-Za-z0-9]+/, "");
    return t ? t.charAt(0).toLowerCase() + t.slice(1) : "";
  }
  function translit(t) {
    return t.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ß/g, "ss");
  }
  /** @param {AdmSlicing | null} s */
  function slicingText(s) {
    if (!s) return "";
    return `${s.discriminator}${s.path ? ": " + s.path : ""} · ${SLICE_RULE_SHORT[s.rules] || s.rules}`;
  }
  // als Eigenschaften für ART-DECOR® (Datensätze kennen kein Slicing): maschinenlesbar, wird beim Laden wieder zur Angabe
  const SLICING_PROP = "FHIR-Slicing-1",
    SLICE_PROP = "FHIR-Slice-1";
  /** @param {{ slicing?: AdmSlicing | null }} n */
  function slicingProp(n) {
    const s = n.slicing;
    return s ? { name: SLICING_PROP, value: `discriminator: ${s.discriminator}${s.path ? " " + s.path : ""}; rules: ${s.rules}` } : null;
  }
  /** @param {{ slice?: AdmSlice | null }} n */
  function sliceProp(n) {
    const s = n.slice;
    if (!s || !(s.name || s.value)) return null;
    return { name: SLICE_PROP, value: s.name + (s.value ? " = " + s.value : "") };
  }
  /** @returns {AdmSlicing | null} */
  function slicingFromProp(p) {
    if (!p || p.name !== SLICING_PROP) return null;
    const d = /discriminator:\s*(\w+)(?:\s+([^;]+))?/i.exec(p.value || ""),
      r = /rules:\s*(\w+)/i.exec(p.value || "");
    const disc = d && SLICE_DISCRIMINATORS[d[1]] ? d[1] : "value";
    return { discriminator: /** @type {any} */ (disc), path: d && d[2] ? d[2].trim() : "", rules: /** @type {any} */ (r && SLICE_RULES[r[1]] ? r[1] : "open") };
  }
  /** @returns {AdmSlice | null} */
  function sliceFromProp(p) {
    if (!p || p.name !== SLICE_PROP) return null;
    const v = String(p.value || ""),
      i = v.indexOf("=");
    return i < 0 ? { name: v.trim(), value: "" } : { name: v.slice(0, i).trim(), value: v.slice(i + 1).trim() };
  }
  /** Eigenschaften, die AD-Mod aus eigenen Angaben erzeugt (Obligation, Slicing) – beim Laden werden sie wieder zu Angaben */
  const DERIVED_PROP_RE = /^(?:(?:.+-)?Obligation-1|FHIR-Slicing-1|FHIR-Slice-1)$/;
  /** @returns {{ name: string, value: string }[]} */
  function derivedProps(n) {
    return [oblProp(n), slicingProp(n), sliceProp(n)].filter(Boolean);
  }
  /**
   * Prüfung einer Slice-Gruppe und ihrer Slices.
   * @returns {{ id: string, sev: "err" | "warn", text: string }[]}
   */
  function slicingIssues(g) {
    /** @type {{ id: string, sev: "err" | "warn", text: string }[]} */
    const out = [];
    if (!g.slicing) return out;
    if (g.slicing.discriminator !== "type" && g.slicing.discriminator !== "profile" && !g.slicing.path)
      out.push({ id: g.id, sev: "warn", text: "Slices: Diskriminator-Pfad fehlt (z. B. „system“)" });
    if (g.max !== "*" && !(+g.max > 1)) out.push({ id: g.id, sev: "warn", text: "Slices: das zerlegte Element sollte wiederholbar sein (Kardinalität ..*)" });
    if (!g.children.length) out.push({ id: g.id, sev: "warn", text: "Slices: noch keine Slices angelegt" });
    const seen = new Map();
    for (const c of g.children) {
      const nm = c.slice && c.slice.name;
      if (!nm) out.push({ id: c.id, sev: "warn", text: "Slice-Name fehlt" });
      else if (!SLICE_NAME_RE.test(nm)) out.push({ id: c.id, sev: "err", text: `Slice-Name „${nm}“: nur Buchstaben, Ziffern, - und _` });
      else if (seen.has(nm)) out.push({ id: c.id, sev: "err", text: `Slice-Name „${nm}“ doppelt` });
      if (nm) seen.set(nm, true);
      if ((g.slicing.discriminator === "value" || g.slicing.discriminator === "pattern") && !(c.slice && c.slice.value))
        out.push({ id: c.id, sev: "warn", text: "Slice: Unterscheidungswert fehlt" });
    }
    return out;
  }

  // ---------- Wertangaben je Datentyp (wie valueDomain/property in ART-DECOR®) ----------
  // welche Angaben ein Datentyp kennt: Länge (Text), Zeitgenauigkeit (Datum), Wertebereiche mit Einheit/Nachkommastellen (Zahlen)
  const CONSTRAINT_KINDS = {
    string: ["length"],
    text: ["length"],
    identifier: ["length"],
    date: ["time"],
    datetime: ["time"],
    count: ["range"],
    decimal: ["range", "digits"],
    quantity: ["range", "digits", "unit"],
    duration: ["range", "digits", "unit"],
    currency: ["range", "digits", "unit"],
  };
  const TIME_PRECISION = { Y: "Jahr", YM: "Monat", YMD: "Tag", YMDHM: "Minute", YMDHMS: "Sekunde" };
  // ---------- Datentypen nach FHIR (build.fhir.org/datatypes.html): FHIR-Typ, Gruppe und Regeln für die Wertangaben ----------
  const DT_FHIR = {
    boolean: "boolean",
    string: "string",
    text: "string",
    count: "integer (Count)",
    decimal: "decimal",
    date: "date",
    datetime: "dateTime",
    code: "CodeableConcept",
    ordinal: "CodeableConcept",
    identifier: "Identifier",
    quantity: "Quantity",
    duration: "Duration",
    currency: "Money",
    ratio: "Ratio",
    blob: "Attachment",
    complex: "BackboneElement",
  };
  /** Gruppen der Datentyp-Auswahl wie in FHIR: einfache (primitive) und allgemeine (general-purpose) Datentypen */
  const DT_GROUPS = [
    ["Einfache Datentypen (FHIR primitive types)", ["boolean", "string", "text", "count", "decimal", "date", "datetime"]],
    ["Allgemeine Datentypen (FHIR general-purpose)", ["code", "ordinal", "identifier", "quantity", "duration", "currency", "ratio", "blob"]],
    ["Sonstige", ["complex"]],
  ];
  /** UCUM-Zeiteinheiten für FHIR Duration */
  const UCUM_TIME = ["ms", "s", "min", "h", "d", "wk", "mo", "a"];
  /**
   * Regeln je Datentyp nach FHIR: erlaubte Zeitgenauigkeiten (date: ohne Uhrzeit; dateTime: Uhrzeit nur mit Sekunden),
   * Höchstlänge von string (1 048 576 Zeichen), Count ganzzahlig und ≥ 0, decimal höchstens 17 Nachkommastellen,
   * Duration in UCUM-Zeiteinheiten, Money mit ISO-4217-Währung.
   */
  const DT_RULES = {
    string: { maxLength: 1048576, hint: "Zeichenkette (FHIR string, höchstens 1 048 576 Zeichen)" },
    text: { maxLength: 1048576, hint: "Text (FHIR string bzw. markdown, höchstens 1 048 576 Zeichen)" },
    identifier: { hint: "Identifikator (FHIR Identifier) – die Länge gilt für den Wert (Identifier.value)" },
    date: { precisions: ["Y", "YM", "YMD"], hint: "Datum (FHIR date): Jahr, Monat oder Tag – ohne Uhrzeit und ohne Zeitzone" },
    datetime: { precisions: ["Y", "YM", "YMD", "YMDHMS"], hint: "Datum/Zeit (FHIR dateTime): mit Uhrzeit immer auf die Sekunde und mit Zeitzone" },
    count: { integer: true, min: 0, max: 2147483647, hint: "Anzahl (FHIR Count bzw. integer): ganze Zahl ≥ 0, ohne Einheit" },
    decimal: { maxDigits: 17, hint: "Dezimalzahl (FHIR decimal): höchstens 17 Nachkommastellen" },
    quantity: { maxDigits: 17, unitHint: "UCUM, z. B. kg", hint: "Quantität (FHIR Quantity): Wert mit Einheit, Einheiten nach UCUM" },
    duration: { maxDigits: 17, units: UCUM_TIME, unitHint: "z. B. min", hint: "Dauer (FHIR Duration): UCUM-Zeiteinheit – " + UCUM_TIME.join(", ") },
    currency: {
      maxDigits: 17,
      unitLabel: "Währung",
      unitRe: /^[A-Z]{3}$/,
      unitHint: "z. B. EUR",
      hint: "Währung (FHIR Money): Betrag mit Währung nach ISO 4217",
    },
    boolean: { values: ["true", "false"], hint: "Boolean (FHIR boolean): true oder false" },
  };
  /** erlaubte Zeitgenauigkeiten eines Datentyps */
  const precisionsOf = (dtype) => (DT_RULES[dtype] && DT_RULES[dtype].precisions) || Object.keys(TIME_PRECISION);
  // Werte nach den FHIR-Mustern (informativ in der Spezifikation; hier für Hinweise zu festem Wert und Vorgabewert)
  const FHIR_DATE_RE = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;
  const FHIR_DATETIME_RE =
    /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01])(T([01]\d|2[0-3]):[0-5]\d:([0-5]\d|60)(\.\d{1,9})?(Z|[+-]((0\d|1[0-3]):[0-5]\d|14:00)))?)?)?$/;
  /** keine Angabe gesetzt? @param {AdmConstraints | null | undefined} c @returns {boolean} */
  const constraintsEmpty = (c) => !c || (c.minLength == null && c.maxLength == null && !c.timePrecision && !c.ranges.length && !c.defaultValue);
  /** Kurztext „Länge 1–45 · Genauigkeit Tag“ für Hover-Karte und Dokumentation. @param {AdmConstraints | null | undefined} c @returns {string} */
  function constraintText(c) {
    if (constraintsEmpty(c)) return "";
    const out = [];
    if (c.minLength != null || c.maxLength != null) out.push(`Länge ${c.minLength != null ? c.minLength : "0"}–${c.maxLength != null ? c.maxLength : "…"}`);
    if (c.timePrecision) {
      const exact = c.timePrecision.endsWith("!"),
        p = c.timePrecision.replace("!", "");
      out.push(`Genauigkeit ${TIME_PRECISION[p] || p}${exact ? " (genau)" : ""}`);
    }
    c.ranges.forEach((r) => {
      const b = r.min != null || r.max != null ? `${r.min != null ? r.min : "…"}–${r.max != null ? r.max : "…"}` : "";
      out.push([b, r.unit, r.fractionDigits != null ? `${r.fractionDigits} Nachkommastellen` : ""].filter(Boolean).join(" "));
    });
    if (c.defaultValue) out.push(`Vorgabe ${c.defaultValue}`);
    return out.filter(Boolean).join(" · ");
  }
  /** Widersprüche in den Wertangaben (für die Prüfleiste). @param {AdmNode} n @returns {{ sev: "err" | "warn", text: string }[]} */
  function constraintIssues(n) {
    const c = n.constraints;
    /** @type {{ sev: "err" | "warn", text: string }[]} */
    const out = [];
    if (constraintsEmpty(c)) return valueIssues(n);
    const kinds = CONSTRAINT_KINDS[n.dtype] || [];
    if (c.minLength != null && c.maxLength != null && c.minLength > c.maxLength)
      out.push({ sev: "err", text: `Mindestlänge ${c.minLength} größer als Höchstlänge ${c.maxLength}` });
    c.ranges.forEach((r, i) => {
      const w = c.ranges.length > 1 ? ` (Bereich ${i + 1}${r.unit ? " " + r.unit : ""})` : "";
      if (r.min != null && r.max != null && r.min > r.max) out.push({ sev: "err", text: `Minimum ${r.min} größer als Maximum ${r.max}${w}` });
    });
    if ((c.minLength != null || c.maxLength != null) && !kinds.includes("length"))
      out.push({ sev: "warn", text: `Länge passt nicht zum Datentyp „${DT[n.dtype] || "–"}“` });
    if (c.timePrecision && !kinds.includes("time")) out.push({ sev: "warn", text: `Zeitgenauigkeit passt nicht zum Datentyp „${DT[n.dtype] || "–"}“` });
    if (c.ranges.length && !kinds.includes("range")) out.push({ sev: "warn", text: `Wertebereich passt nicht zum Datentyp „${DT[n.dtype] || "–"}“` });
    // Regeln der FHIR-Datentypen
    const ru = DT_RULES[n.dtype] || {};
    const pz = c.timePrecision.replace("!", "");
    if (pz && kinds.includes("time") && !precisionsOf(n.dtype).includes(pz))
      out.push({
        sev: "warn",
        text: `Zeitgenauigkeit „${TIME_PRECISION[pz] || pz}“ gibt es bei FHIR ${DT_FHIR[n.dtype]} nicht – möglich: ${precisionsOf(n.dtype)
          .map((x) => TIME_PRECISION[x])
          .join(", ")}`,
      });
    if (ru.maxLength && c.maxLength != null && c.maxLength > ru.maxLength)
      out.push({ sev: "warn", text: `Höchstlänge über der Grenze von FHIR string (${ru.maxLength} Zeichen)` });
    c.ranges.forEach((r, i) => {
      const w = c.ranges.length > 1 ? ` (Bereich ${i + 1})` : "";
      if (ru.integer && [r.min, r.max].some((x) => x != null && !Number.isInteger(x)))
        out.push({ sev: "warn", text: `Anzahl: nur ganze Zahlen als Grenzen${w}` });
      if (ru.min != null && r.min != null && r.min < ru.min) out.push({ sev: "warn", text: `Anzahl (FHIR Count) ist nicht negativ – Minimum ${r.min}${w}` });
      if (ru.max != null && r.max != null && r.max > ru.max) out.push({ sev: "warn", text: `Maximum ${r.max} über der Grenze von FHIR integer${w}` });
      if (ru.maxDigits != null && r.fractionDigits != null && r.fractionDigits > ru.maxDigits)
        out.push({ sev: "warn", text: `FHIR decimal erlaubt höchstens ${ru.maxDigits} Nachkommastellen${w}` });
      if (ru.units && r.unit && !ru.units.includes(r.unit))
        out.push({ sev: "warn", text: `Einheit „${r.unit}“ ist keine UCUM-Zeiteinheit (${ru.units.join(", ")})${w}` });
      if (ru.unitRe && r.unit && !ru.unitRe.test(r.unit)) out.push({ sev: "warn", text: `Währung „${r.unit}“: Code nach ISO 4217 erwartet (z. B. EUR)${w}` });
    });
    // fester Wert bzw. Vorgabewert innerhalb der Angaben?
    const fits = (v, label) => {
      if (!v) return;
      if (kinds.includes("length") && ((c.minLength != null && v.length < c.minLength) || (c.maxLength != null && v.length > c.maxLength)))
        out.push({ sev: "warn", text: `${label} „${v}“ verletzt die Länge` });
      if (kinds.includes("range") && c.ranges.length) {
        const x = Number(String(v).replace(",", "."));
        if (Number.isFinite(x) && !c.ranges.some((r) => (r.min == null || x >= r.min) && (r.max == null || x <= r.max)))
          out.push({ sev: "warn", text: `${label} ${v} liegt außerhalb des Wertebereichs` });
      }
    };
    fits(c.defaultValue, "Vorgabewert");
    if (n.fixed && !CODED.has(n.dtype)) fits(n.fixed.value, "Fester Wert");
    return out.concat(valueIssues(n));
  }
  /** fester Wert und Vorgabewert passend zum FHIR-Datentyp? (auch ohne weitere Wertangaben) */
  function valueIssues(n) {
    /** @type {{ sev: "err" | "warn", text: string }[]} */
    const out = [];
    const chk = (v, label) => {
      if (!v) return;
      if (n.dtype === "date" && !FHIR_DATE_RE.test(v)) out.push({ sev: "warn", text: `${label} „${v}“ ist kein FHIR date (JJJJ, JJJJ-MM oder JJJJ-MM-TT)` });
      if (n.dtype === "datetime" && !FHIR_DATETIME_RE.test(v))
        out.push({ sev: "warn", text: `${label} „${v}“ ist kein FHIR dateTime (Uhrzeit mit Sekunden und Zeitzone, z. B. 2026-12-15T10:30:00+01:00)` });
      if (n.dtype === "boolean" && !["true", "false"].includes(v)) out.push({ sev: "warn", text: `${label} „${v}“: nur true oder false` });
      if (n.dtype === "count" && !/^(0|[1-9]\d*)$/.test(v)) out.push({ sev: "warn", text: `${label} „${v}“: Anzahl ist eine ganze Zahl ≥ 0` });
      if (n.dtype === "decimal" && !/^-?(0|[1-9]\d{0,17})([.,]\d{1,17})?$/.test(v)) out.push({ sev: "warn", text: `${label} „${v}“ ist keine Dezimalzahl` });
    };
    if (n.constraints) chk(n.constraints.defaultValue, "Vorgabewert");
    if (n.fixed && !CODED.has(n.dtype)) chk(n.fixed.value, "Fester Wert");
    return out;
  }

  ADM.core = {
    CONSTRAINT_KINDS,
    TIME_PRECISION,
    DT_FHIR,
    DT_GROUPS,
    DT_RULES,
    UCUM_TIME,
    precisionsOf,
    valueIssues,
    constraintsEmpty,
    constraintText,
    constraintIssues,
    DT,
    QUICK_DT,
    CODED,
    CONF,
    STATUS,
    STRENGTH,
    AD_HOC,
    NF_OID,
    SCT,
    LNC,
    UCUM,
    CS_QUICK,
    CS_NAME,
    LEGACY_CS,
    csMigrate,
    csName,
    csValid,
    csUri,
    CS_TABLE,
    CS_Q,
    csFromText,
    OBL_LEVEL,
    OBL_RANK,
    OBL_ACTS,
    oblEmpty,
    oblText,
    oblProp,
    oblPropName,
    oblFromProp,
    OBL_PROP_RE,
    MAP_SYSTEMS,
    mapPropName,
    mapCommentName,
    mapGet,
    mapSet,
    mapComment,
    mappingsOf,
    isMapProp,
    SLICE_DISCRIMINATORS,
    SLICE_RULES,
    SLICE_RULE_SHORT,
    SLICE_NAME_RE,
    sliceNameFrom,
    slicingText,
    slicingProp,
    sliceProp,
    slicingFromProp,
    sliceFromProp,
    DERIVED_PROP_RE,
    derivedProps,
    slicingIssues,
    NULLFLAVOR,
    VS_TYPES,
    PROP_NAMES,
    CARD_PRESETS,
    allNodes,
    card,
    cardKnown,
    fullName,
    DANN: THEN_TEXT,
    condSentence,
    composedDesc,
    vsTechName,
    escHtml,
  };
})(typeof window !== "undefined" ? window : globalThis);
