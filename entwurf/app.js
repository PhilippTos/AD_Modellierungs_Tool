/* AD-Mod – klickbarer Entwurf 3:
   Baum auf der Fläche wächst wie die Liste nach unten (Kinder eingerückt unter dem Elternobjekt),
   reduzierte Fläche: Form, Füllung, Stapel und farbige Punkte statt Text; Texte im Schnellmenü und rechts.
   Liste optional links; ein Klick dort schwenkt die Fläche zum Element. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- Fachliche Listen und reine Hilfen: lib/core.js (Logik ohne DOM, getestet mit tests/run.js) ----------
  const ADM = window.ADM,
    C = ADM.core;
  const {
    DT,
    QUICK_DT,
    CODED,
    CONF,
    STATUS,
    STRENGTH,
    AD_HOC,
    NF_OID,
    CS_QUICK,
    csMigrate,
    csName,
    csValid,
    NULLFLAVOR,
    VS_TYPES,
    PROP_NAMES,
    CARD_PRESETS,
    allNodes,
    card,
    cardKnown,
    fullName,
    vsTechName,
    SCT,
    LNC,
    UCUM,
  } = C;

  // ---------- Bildsprache ----------
  const svg = (body, fill) =>
    `<svg viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const ICON = {
    group: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
    code: svg('<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15"/>'),
    text: svg('<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>'),
    date: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    datetime: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    quantity: svg('<path d="M4 17 17 4l3 3L7 20z"/><path d="M8 13l2 2M11 10l2 2M14 7l2 2"/>'),
    boolean: svg('<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle cx="16.5" cy="12" r="2.6" fill="currentColor"/>'),
    identifier: svg(
      '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6 16c1-1.6 5-1.6 6 0M14.5 10h3.5M14.5 13.5h2.5"/>',
    ),
  };
  ICON.choice = svg(
    '<path d="M12 20v-6M12 14 6 6M12 14l6-8"/><circle cx="6" cy="5" r="1.6" fill="currentColor"/><circle cx="18" cy="5" r="1.6" fill="currentColor"/>',
  );
  const GLYPH = { string: "Aa", count: "123", decimal: "1,5", ordinal: "1.2", duration: "Du", ratio: "a:b", currency: "€", blob: "01", complex: "{ }" };
  const TERM = {
    vs: {
      label: "ValueSet",
      icon: svg(
        '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.4" fill="currentColor"/><circle cx="4.5" cy="12" r="1.4" fill="currentColor"/><circle cx="4.5" cy="18" r="1.4" fill="currentColor"/>',
      ),
    },
    fv: { label: "Fester Wert", icon: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>') },
    ta: {
      label: "Terminologie-Assoziation",
      icon: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    },
    obl: { label: "Obligation", icon: svg('<path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>') },
    cs: { label: "Codesysteme", icon: svg('<path d="M5 4h4v16H5zM10 4h4v16h-4z"/><path d="m15.5 4.6 3.6-.9 3 15.6-3.6.8z"/>') },
    fhir: {
      label: "FHIR-Mapping",
      icon: svg('<path d="M12 2.5c.8 3.6 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4 1.8-6.4 1.6 1 2.6 2.6 2.7 4.4 1-1.8 1.4-5.3 1-9z"/>', true),
    },
  };
  const isMulti = (n) => n.max === "*" || +n.max > 1;
  function makeShape(o) {
    const s = el(
      "span",
      "shape " +
        (o.group ? "grp" : o.dtype ? "itm" : "unt") +
        (o.group && o.choice ? " chc" : "") +
        " cf-" +
        (o.conf || "R") +
        (o.multi ? " multi" : "") +
        (o.small ? " sm" : ""),
    );
    const ic = o.group ? (o.choice ? ICON.choice : ICON.group) : o.dtype ? ICON[o.dtype] : null;
    if (ic) s.innerHTML = ic;
    else s.append(el("span", "gl", o.dtype ? GLYPH[o.dtype] || "?" : "?"));
    return s;
  }
  const shapeOf = (n, small) => makeShape({ group: n.type === "group", choice: !!n.choice, dtype: n.dtype, conf: n.conf, multi: isMulti(n), small });
  function tdot(k, big, tag) {
    const s = el(tag || "span", "tdot " + k + (big ? " big" : ""));
    s.innerHTML = TERM[k].icon;
    return s;
  }

  // ---------- Modell (Datenmodell 2, Vertrag: docs/schema/ad-mod-model-2.schema.json) ----------
  let seq = 1;
  const nid = () => "n" + seq++;
  // aufgeklappte Gruppen: Oberflächenzustand, nicht Teil des Modells (gespeichert in ui.openGroups)
  const openSet = new Set();
  const isOpen = (n) => openSet.has(n.id);
  function setOpen(n, v) {
    if (v) openSet.add(n.id);
    else openSet.delete(n.id);
  }
  const CONDITION_OPS = ["present", "absent", "equals"];
  /** Knoten auf das Datenmodell bringen (Vorgaben ergänzen, Ungültiges verwerfen); Eingabe ist bereits schemageprüft oder selbst erzeugt. */
  function normalize(n) {
    n.type = n.type === "group" ? "group" : "item";
    if (!n.id) n.id = nid();
    n.name = Object.assign({ de: "", en: "" }, n.name);
    n.desc = Object.assign({ de: "", en: "" }, n.desc);
    // null = Kardinalität unbekannt (stand in ART-DECOR® nicht im Namen)
    if (n.min === undefined) n.min = 0;
    if (n.max === undefined) n.max = 1;
    // Bezug zum Konzept in ART-DECOR® (nur bei geladenen Elementen)
    if (n.ad && typeof n.ad === "object" && typeof n.ad.id === "string") n.ad = Object.assign({}, n.ad);
    else delete n.ad;
    // Bedingung (nur wirksam bei Konformanz C)
    const c = n.condition;
    n.condition =
      c && typeof c === "object"
        ? {
            rules: (Array.isArray(c.rules) ? c.rules : []).map((r) => ({
              ref: r.ref || "",
              op: CONDITION_OPS.includes(r.op) ? r.op : "present",
              value: r.value || "",
              then: ["R", "M", "NP"].includes(r.then) ? r.then : "R",
            })),
            otherwise: ["O", "NP"].includes(c.otherwise) ? c.otherwise : "O",
            text: c.text || "",
          }
        : null;
    n.conf = CONF[n.conf] ? n.conf : "O";
    n.status = STATUS[n.status] ? n.status : "draft";
    n.props = Array.isArray(n.props) ? n.props : [];
    n.ta = Array.isArray(n.ta) ? n.ta : [];
    n.vs = n.vs ? normVs(n.vs) : null;
    if (n.fixed) n.fixed.system = csMigrate(n.fixed.system);
    n.ta.forEach((t) => {
      t.system = csMigrate(t.system);
    });
    if (n.fixed === undefined) n.fixed = null;
    if (n.fhir === undefined) n.fhir = null;
    // Obligation (Verbindlichkeit) und vorgesehene Codesysteme – vorhanden = Satellit sichtbar (auch noch ohne Angabe);
    // eine Obligation-Eigenschaft (z. B. aus ART-DECOR® zurückgeladen) wird zur Angabe
    const oprop = n.props.find((p) => C.OBL_PROP_RE.test(p.name || ""));
    if (oprop && !n.obl) n.obl = C.oblFromProp(oprop);
    n.props = n.props.filter((p) => !C.OBL_PROP_RE.test(p.name || ""));
    n.obl = n.obl && typeof n.obl === "object" ? { prod: n.obl.prod || "", disp: n.obl.disp || "", proc: n.obl.proc || "", src: n.obl.src || "" } : null;
    n.cs = Array.isArray(n.cs) ? [...new Set(n.cs.map(csMigrate).filter(Boolean))] : null;
    // Wertangaben je Datentyp; leer = null
    const k = n.constraints;
    n.constraints =
      k && typeof k === "object"
        ? {
            minLength: k.minLength != null ? k.minLength : null,
            maxLength: k.maxLength != null ? k.maxLength : null,
            timePrecision: k.timePrecision || "",
            ranges: (Array.isArray(k.ranges) ? k.ranges : []).map((r) => ({
              unit: r.unit || "",
              min: r.min != null ? r.min : null,
              max: r.max != null ? r.max : null,
              fractionDigits: r.fractionDigits != null ? r.fractionDigits : null,
            })),
            defaultValue: k.defaultValue || "",
          }
        : null;
    if (C.constraintsEmpty(n.constraints)) n.constraints = null;
    if (n.type === "group") {
      n.children = (Array.isArray(n.children) ? n.children : []).map(normalize);
      if (n.open) openSet.add(n.id); // von Bausteinen/Vorlagen vorgeschlagen
      n.choice = !!n.choice;
      delete n.dtype;
      n.vs = null;
      n.fixed = null;
      n.cs = null;
      n.constraints = null;
    } else {
      n.dtype = DT[n.dtype] ? n.dtype : null;
      delete n.children;
      delete n.choice;
    }
    delete n.open;
    // Herkunft (Referenzmodell oder Baustein) mit Abdruck der fachlichen Felder beim Übernehmen
    const p = n.provenance;
    n.provenance =
      p && typeof p === "object" && (p.kind === "reference" || p.kind === "block") && p.snapshot && typeof p.snapshot === "object"
        ? {
            kind: p.kind,
            source: String(p.source || ""),
            key: String(p.key || ""),
            at: String(p.at || ""),
            snapshot: p.snapshot,
            textSnapshot: p.textSnapshot && typeof p.textSnapshot === "object" ? p.textSnapshot : {},
            childCount: +p.childCount || 0,
          }
        : null;
    return n;
  }
  function base(type, de, min, max, extra) {
    const n = Object.assign({ type, name: { de, en: "" }, min, max, conf: min > 0 ? "R" : "O", status: "draft" }, extra || {});
    n.id = nid();
    return normalize(n);
  }
  const G = (de, min, max, children, extra) => base("group", de, min, max, Object.assign({ children: children || [] }, extra));
  const I = (de, dt, min, max, extra) => base("item", de, min, max, Object.assign({ dtype: dt }, extra));
  const newFixed = () => ({ code: "", system: "", display: "", value: "" });
  function normVs(v) {
    const dn = Object.assign({ de: "", en: "" }, v.displayName);
    if (!dn.de && v.name && !v.displayName) dn.de = v.name;
    const concepts = (v.concepts || []).map((c) => ({
      code: c.code || "",
      system: csMigrate(c.system),
      display: c.display || "",
      type: VS_TYPES[c.type] ? c.type : "L",
    }));
    return {
      mode: v.mode === "ref" || (!v.mode && v.ref && !concepts.length) ? "ref" : "new",
      name: v.displayName ? v.name || "" : "",
      displayName: dn,
      desc: v.desc || "",
      status: STATUS[v.status] ? v.status : "draft",
      version: v.version || "",
      strength: STRENGTH[v.strength] ? v.strength : "required",
      ref: v.ref || "",
      concepts,
      includes: (v.includes || []).map(csMigrate).filter(Boolean),
      note: v.note || "",
    };
  }
  const newVs = (n) => normVs({ displayName: { de: n.name.de || "" }, strength: "required" });
  function vsText(v) {
    if (v.mode === "ref") return "Verweis: " + (v.ref || "(fehlt)") + " · " + STRENGTH[v.strength].split(" ")[0];
    return (
      `${v.displayName.de || "(ohne Namen)"} · ${v.concepts.length} Konzept(e)` +
      (v.includes.length ? " + " + v.includes.map(csName).join(", ") : "") +
      " · " +
      STRENGTH[v.strength].split(" ")[0]
    );
  }

  // Frei erfundenes Beispielmodell zum Ausprobieren – kein reales Modell; Codes aus öffentlichen Codesystemen (HL7, LOINC, SNOMED CT)
  function seed() {
    const libMake = (name) => LIB.find((x) => x.name === name).make();
    return {
      format: ADM.schema.MODEL_FORMAT,
      name: { de: "Beispielmodell Kurzbefund (fiktiv)", en: "Example short report (fictitious)" },
      status: "draft",
      target: { project: "", dataset: "" },
      nodes: [
        G(
          "Kurzbefund",
          1,
          1,
          [
            G(
              "Angaben zur Person",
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
              { desc: { de: "Zu wem gehört der Befund?" } },
            ),
            G(
              "Diagnosen",
              0,
              "*",
              [
                I("Diagnose-Code", "code", 1, 1, {
                  desc: { de: "Kodierte Diagnose." },
                  vs: {
                    displayName: { de: "Diagnosen (SNOMED CT)" },
                    desc: "Beispiel für ein ganzes Codesystem: alle Codes aus SNOMED CT.",
                    includes: [SCT],
                    strength: "required",
                  },
                  fhir: "Condition.code",
                  props: [{ name: "Arbeitspaket", value: "AP 1" }],
                }),
                I("Klinischer Status", "code", 0, 1, {
                  desc: { de: "Aktiv, abgeklungen, …" },
                  vs: vsC("Klinischer Status", "http://terminology.hl7.org/CodeSystem/condition-clinical", [
                    ["active", "aktiv"],
                    ["recurrence", "Wiederauftreten"],
                    ["relapse", "Rückfall"],
                    ["inactive", "inaktiv"],
                    ["remission", "Remission"],
                    ["resolved", "abgeklungen"],
                  ]),
                  fhir: "Condition.clinicalStatus",
                }),
                I("Kategorie", "code", 1, 1, {
                  conf: "M",
                  status: "final",
                  desc: { de: "Immer „Problemliste“ – deshalb ein fester Wert." },
                  fixed: {
                    code: "problem-list-item",
                    system: "http://terminology.hl7.org/CodeSystem/condition-category",
                    display: "Problem List Item",
                    value: "",
                  },
                  fhir: "Condition.category",
                }),
                I("Feststellungsdatum", "date", 0, 1, {
                  conf: "C",
                  fhir: "Condition.onset[x]",
                  desc: { de: "Wann wurde die Diagnose gestellt?" },
                  condition: { rules: [], otherwise: "O", text: "Erforderlich, wenn der klinische Status „aktiv“ ist." },
                }),
                I("Anmerkung", "string", 0, "*", { desc: { de: "Ergänzende Angaben zur Diagnose." }, fhir: "Condition.note.text" }),
              ],
              {
                open: true,
                desc: { de: "Aktuelle und relevante frühere Diagnosen." },
                ta: [{ code: "11450-4", system: LNC, display: "Problem list - Reported" }],
              },
            ),
            G(
              "Allergien/Unverträglichkeiten",
              0,
              "*",
              [
                I("Auslöser", "code", 1, 1, { vs: vsInc("SNOMED CT", SCT), desc: { de: "Substanz oder Produkt, das die Reaktion auslöst." } }),
                I("Reaktion", "string", 0, "*", { desc: { de: "Beobachtete Reaktion im Klartext." } }),
              ],
              {
                desc: { de: "Bekannte Allergien und Unverträglichkeiten." },
                ta: [{ code: "48765-2", system: LNC, display: "Allergies and adverse reactions Document" }],
              },
            ),
            G("Medikation", 0, "*", [I("Arzneimittel", "string", 1, 1, { desc: { de: "Name des Arzneimittels." } }), libMake("Dosierung")], {
              desc: { de: "Aktuell eingenommene Arzneimittel." },
              ta: [{ code: "10160-0", system: LNC, display: "History of Medication use Narrative" }],
            }),
            G("Messwerte", 0, "*", [libMake("Messwert / Beobachtung")], { desc: { de: "Relevante Mess- und Laborwerte." } }),
          ],
          {
            open: true,
            desc: { de: "Frei erfundenes Beispiel zum Ausprobieren – kein reales Modell.", en: "Fictitious example for trying out – not a real model." },
          },
        ),
      ],
    };
  }
  function loadModel(m) {
    if (!m || !Array.isArray(m.nodes)) throw new Error("keine AD-Mod-Modelldatei (Feld „nodes“ fehlt)");
    let mx = 0;
    const walk = (l) =>
      l.forEach((n) => {
        const k = /^n(\d+)$/.exec((n && n.id) || "");
        if (k) mx = Math.max(mx, +k[1]);
        if (n && Array.isArray(n.children)) walk(n.children);
      });
    walk(m.nodes);
    seq = Math.max(seq, mx + 1);
    return {
      format: ADM.schema.MODEL_FORMAT,
      name: Object.assign({ de: "", en: "" }, m.name),
      status: m.status || "draft",
      target: Object.assign({ project: "", dataset: "" }, m.target),
      nodes: m.nodes.map(normalize),
    };
  }
  // ---------- Bibliothek allgemeiner Bausteine (Kopie wird eingefügt; jede Einfügung bekommt neue IDs) ----------
  const vsC = (name, system, pairs, strength) => ({
    displayName: { de: name },
    strength: strength || "required",
    concepts: pairs.map(([code, display]) => ({ code, display, system })),
  });
  const vsInc = (name, oid, strength) => ({ displayName: { de: name }, strength: strength || "required", includes: [oid] });
  const d = (de) => ({ de });
  // kleine Teilbausteine, die in mehreren Vorlagen vorkommen
  const menge = (name, min, max) =>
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
  const adresse = () =>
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
  const kontakt = () =>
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
  const zeitspanne = (name) =>
    G(name, 0, 1, [I("Beginn", "datetime", 0, 1), I("Ende", "datetime", 0, 1)], { desc: d("Zeitraum mit Beginn und Ende."), fhir: "Period" });
  const zeitAuswahl = (name) =>
    G(
      name,
      0,
      1,
      [
        I("Datum/Zeit", "datetime", 0, 1),
        zeitspanne("Zeitspanne"),
        menge("Alter", 0, 1),
        G("Altersspanne", 0, 1, [menge("von", 0, 1), menge("bis", 0, 1)], { desc: d("Altersbereich."), fhir: "Range" }),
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
    { cat: "Zeit", name: "Zeitraum (Beginn/Ende)", desc: "FHIR Period", make: () => Object.assign(zeitspanne("Zeitraum"), { open: true }) },
    {
      cat: "Zeit",
      name: "Klinisch relevanter Zeitraum (MIO-Muster)",
      desc: "von/bis jeweils als Datum/Zeit, Zeitspanne, Alter, Altersspanne, Lebensphase oder Freitext",
      make: () =>
        G("Klinisch relevanter Zeitraum", 0, 1, [Object.assign(zeitAuswahl("von"), { open: true }), zeitAuswahl("bis")], {
          open: true,
          desc: d("Wann war der Sachverhalt klinisch relevant?"),
        }),
    },
    {
      cat: "Zeit",
      name: "Zeitpunkt oder Zeitraum (Auswahl)",
      desc: "Datum/Zeit, Zeitspanne, Alter … – genau eine Angabe",
      make: () => Object.assign(zeitAuswahl("Zeitangabe-Auswahl"), { open: true }),
    },
    {
      cat: "Messwerte",
      name: "Menge mit Einheit",
      desc: "Zahlenwert mit UCUM-Einheit (FHIR Quantity)",
      make: () => Object.assign(menge("Menge", 0, 1), { open: true }),
    },
    {
      cat: "Messwerte",
      name: "Referenzbereich",
      desc: "untere und obere Grenze mit Einheit",
      make: () =>
        G("Referenzbereich", 0, "*", [menge("Untere Grenze", 0, 1), menge("Obere Grenze", 0, 1), I("Bezeichnung", "string", 0, 1)], {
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
            menge("Ergebnis", 1, 1),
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
            G("Referenzbereich", 0, "*", [menge("Untere Grenze", 0, 1), menge("Obere Grenze", 0, 1)], { fhir: "Range" }),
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
            menge("Dosis", 0, 1),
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
            zeitspanne("Behandlungszeitraum"),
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
    { cat: "Personen & Organisationen", name: "Adresse", desc: "Postanschrift", make: () => Object.assign(adresse(), { open: true }) },
    {
      cat: "Personen & Organisationen",
      name: "Kontaktdaten",
      desc: "Telefon, E-Mail … (FHIR ContactPoint)",
      make: () => Object.assign(kontakt(), { open: true }),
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
        G("Organisation", 0, 1, [I("Name", "string", 1, 1), ident("Identifikator", 0, "*"), adresse(), kontakt()], {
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
            kontakt(),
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
  const LIB = LIB_RAW.map((x) => Object.assign({}, x, { make: () => stampTree(x.make(), "block", x.name) }));

  // ---------- Zustand ----------
  // Speicherschlüssel im Browser (localStorage); die früheren (bis 0.14) werden einmalig übernommen
  const LS = "ad-mod-state";
  const LEGACY_KEYS = {
    state: ["ad-mod-entwurf-3", "ad-mod-entwurf-2"],
    basis: ["ad-mod-basis-3"],
    owner: ["ad-mod-owner-3"],
    ref: ["ad-mod-ref-3"],
    blocks: ["ad-mod-bausteine"],
  };
  const lsGet = (key, legacy) => {
    const v = localStorage.getItem(key);
    if (v != null) return v;
    for (const k of legacy || []) {
      const x = localStorage.getItem(k);
      if (x != null) return x;
    }
    return null;
  };
  const ui = {
    vm: "struktur",
    propsOpen: true,
    focus: false,
    lw: 290,
    pw: 340,
    secClosed: [],
    refMarks: true,
    leftTab: "list",
    refOpen: [],
    diff: true,
    footTab: "checks",
    list: false,
    lang: "de",
    quick: true,
    zoom: 1,
    panX: 56,
    panY: 70,
    theme: null,
    checksOpen: false,
    note: true,
    legend: false,
    refQuelle: true,
    hkFilter: "",
    openGroups: [],
  };
  let model = null,
    sel = null,
    pop = null,
    renaming = null,
    filter = "",
    focusSection = null,
    lastClick = {};
  // Mehrfachauswahl: multi enthält alle gewählten IDs (ab 2), sel ist das zuletzt angeklickte; anchor für Umschalt-Bereiche
  let multi = new Set(),
    anchor = null,
    lastMods = {};
  let L = { info: new Map(), order: [], rows: 0 },
    lastBounds = { w: 0, h: 0 };
  let hist = [],
    fut = [];
  // Ausgangsstand aus ART-DECOR® (über das Import-Werkzeug geladen) – Grundlage der Änderungsansicht; Teil von Rückgängig (zusammen mit dem Modell)
  const LSB = "ad-mod-basis",
    LSO = "ad-mod-owner";
  let basis = null,
    DIFF = null;
  // blocked: der gespeicherte Stand war nicht lesbar – bis zur Entscheidung wird nichts überschrieben
  let blocked = null,
    readOnly = false;
  const TAB = Math.random().toString(36).slice(2, 10),
    TAB_AT = Date.now();
  let knownAt = 0; // Zeitpunkt des Stands, auf dem dieser Tab arbeitet (Schutz vor Überschreiben aus einem zweiten Tab)
  // Oberflächen-Einstellungen nur mit passendem Typ übernehmen (eine kaputte Einstellung darf die Darstellung nicht verhindern)
  function mergeUi(src) {
    if (!src || typeof src !== "object") return;
    for (const k of Object.keys(src)) {
      const v = src[k],
        d = ui[k];
      if (k in ui && d !== null && d !== undefined) {
        if (typeof v === typeof d && (!Array.isArray(d) || Array.isArray(v))) ui[k] = v;
      } else if (v === null || ["string", "number", "boolean"].includes(typeof v)) ui[k] = v;
    }
  }
  // aufgeklappte Gruppen aus einem geladenen Stand übernehmen: Format 1 (open im Knoten) bzw. Oberflächenzustand
  function adoptOpen(r, uiSrc) {
    (r.openIds || []).forEach((id) => openSet.add(id));
    if (uiSrc && Array.isArray(uiSrc.openGroups)) uiSrc.openGroups.forEach((id) => openSet.add(id));
  }
  // ohne gespeicherten Zustand: Übersicht mit offener oberster Ebene
  const openTopLevel = (m) => m.nodes.forEach((n) => n.type === "group" && setOpen(n, true));
  const basisFrom = (b) => (b ? { quelle: b.quelle || null, geladenAm: b.geladenAm || null, nodes: b.nodes.map(normalize) } : null);
  (function startState() {
    let raw, rawB;
    try {
      raw = lsGet(LS, LEGACY_KEYS.state);
      rawB = lsGet(LSB, LEGACY_KEYS.basis);
    } catch (e) {
      raw = null;
    }
    try {
      knownAt = +(JSON.parse(lsGet(LSO, LEGACY_KEYS.owner) || "null") || {}).savedAt || 0;
    } catch (e) {
      knownAt = 0;
    }
    if (!raw) return;
    try {
      const s = JSON.parse(raw),
        b = rawB ? JSON.parse(rawB) : null;
      const r = ADM.schema.modelFile({ model: s && s.model, basis: b });
      if (!r.ok) {
        blocked = { where: "Browser-Speicher", errors: r.errors, raw };
        return;
      }
      model = loadModel(r.model);
      basis = basisFrom(r.basis);
      mergeUi(s.ui);
      adoptOpen(r, ui);
      knownAt = Math.max(knownAt, +s.savedAt || 0);
    } catch (e) {
      blocked = { where: "Browser-Speicher", errors: [{ where: "Datei", text: e.message }], raw };
      model = null;
      basis = null;
    }
  })();
  if (!model) model = seed();
  ui.zoom = clamp(+ui.zoom || 1, 0.3, 2);

  function find(id, list = model.nodes, parent = null) {
    for (const n of list) {
      if (n.id === id) return { node: n, parent, list };
      if (n.children) {
        const r = find(id, n.children, n);
        if (r) return r;
      }
    }
    return null;
  }
  function contains(a, b) {
    return !!a.children && a.children.some((c) => c.id === b.id || contains(c, b));
  }
  function pathIds(id) {
    const s = new Set();
    let x = id && find(id);
    while (x) {
      s.add(x.node.id);
      x = x.parent ? find(x.parent.id) : null;
    }
    return s;
  }
  // Bedingungssatz und Beschreibung (Kern in lib/core.js; Namen der Bezugselemente aus dem aktuellen Modell)
  const nameOfId = (id) => {
    const f = find(id);
    return f ? f.node.name.de : null;
  };
  const condSentence = (n) => C.condSentence(n, nameOfId);
  const composedDesc = (n, l) => C.composedDesc(n, l, nameOfId);
  function nm(n) {
    const v = (n.name[ui.lang] || "").trim();
    if (v) return v;
    if (ui.lang === "en" && n.name.de) return `(${n.name.de})`;
    return "(ohne Namen)";
  }
  const typeText = (n) => (n.type === "group" ? (n.choice ? "Auswahl" : "Gruppe") : n.dtype ? DT[n.dtype] : "Datentyp noch nicht gewählt");
  const summary = (n) => `${typeText(n)} · ${card(n)} · ${CONF[n.conf]} · ${STATUS[n.status]}`;
  function fixedText(n) {
    const f = n.fixed;
    if (!f) return "";
    return CODED.has(n.dtype) ? `${f.code || "?"} | ${f.display || "–"} (${f.system ? csName(f.system) : "?"})` : f.value || "(leer)";
  }
  function termList(n) {
    const a = [];
    if (n.vs) a.push({ k: "vs", text: vsText(n.vs) });
    if (n.fixed) a.push({ k: "fv", text: fixedText(n) });
    n.ta.forEach((t) => a.push({ k: "ta", text: `${t.code || "?"} ${t.display || ""} (${t.system ? csName(t.system) : "?"})` }));
    if (n.fhir != null) a.push({ k: "fhir", text: n.fhir || "(noch leer)" });
    if (n.obl) a.push({ k: "obl", text: (C.oblText(n.obl) || "(noch ohne Angabe)") + (n.obl.src ? ` · ${n.obl.src}` : "") });
    if (n.cs) a.push({ k: "cs", text: n.cs.length ? n.cs.map(csName).join(", ") : "(noch ohne Angabe)" });
    return a;
  }
  const termKinds = (n) => [...new Set(termList(n).map((t) => t.k))];
  const isHit = (n) => {
    const q = filter.trim().toLowerCase();
    return !!q && (n.name.de + " " + n.name.en).toLowerCase().includes(q);
  };

  let saveT = null;
  function save() {
    if (readOnly || blocked) return;
    const sv = $("#saved");
    if (sv.textContent !== "speichert …") {
      sv.textContent = "speichert …";
      sv.className = "saved";
    }
    clearTimeout(saveT);
    saveT = setTimeout(persist, 300);
  }
  // Speicherstatus ehrlich anzeigen: wo der Stand tatsächlich liegt – oder dass er nirgends liegt
  let saveStat = { ls: true, db: null };
  function showSaved() {
    const sv = $("#saved"),
      t = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }),
      { ls, db } = saveStat;
    if (readOnly) {
      sv.textContent = "nur Ansicht";
      sv.className = "saved warn";
      sv.title = "Dieser Tab speichert nicht – siehe Hinweis oben";
      return;
    }
    if (blocked) {
      sv.textContent = "Speichern pausiert";
      sv.className = "saved bad";
      sv.title = "Der gespeicherte Stand war nicht lesbar – anklicken für die Möglichkeiten";
      return;
    }
    if (ls && db !== false) {
      sv.textContent = "gespeichert " + t;
      sv.className = "saved";
      sv.title = db ? "im Browser gespeichert (localStorage und Datenbank)" : "im Browser gespeichert";
    } else if (db) {
      sv.textContent = `gespeichert ${t} (Datenbank)`;
      sv.className = "saved";
      sv.title = "Schnellspeicher (localStorage) ist voll – der Stand liegt in der Browser-Datenbank (IndexedDB)";
    } else if (ls) {
      sv.textContent = `gespeichert ${t} (ohne Datenbank)`;
      sv.className = "saved warn";
      sv.title =
        "Die Browser-Datenbank ist nicht verfügbar (z. B. privates Fenster) – Versionen und Sicherungen gehen nicht; Stände bitte zusätzlich als Datei speichern";
    } else {
      sv.textContent = "nicht gespeichert!";
      sv.className = "saved bad";
      sv.title = "Weder Schnellspeicher noch Datenbank konnten speichern – anklicken";
    }
  }
  // Speichern: Browser-Datenbank (IndexedDB, viel Platz) und – solange es passt – zusätzlich localStorage für den schnellen Start
  let lastBackupAt = Date.now(),
    lastBackupSig = "";
  function persist() {
    if (readOnly || blocked) return showSaved();
    const ids = new Set(allNodes(model.nodes).map((n) => n.id));
    ui.openGroups = [...openSet].filter((id) => ids.has(id));
    // hat ein anderer Tab inzwischen gespeichert? Dann nicht überschreiben
    try {
      const o = JSON.parse(localStorage.getItem(LSO) || "null");
      if (o && o.tab !== TAB && (+o.savedAt || 0) > knownAt) return enterReadOnly("conflict");
    } catch (e) {
      /* ohne Schnellspeicher keine Prüfung */
    }
    const savedAt = Date.now();
    let ls = true;
    try {
      localStorage.setItem(LS, JSON.stringify({ model, ui, savedAt, tab: TAB }));
    } catch (e) {
      ls = false;
    }
    try {
      if (basis) localStorage.setItem(LSB, JSON.stringify(basis));
      else localStorage.removeItem(LSB);
    } catch (e) {
      ls = false;
    }
    try {
      localStorage.setItem(LSO, JSON.stringify({ tab: TAB, savedAt }));
    } catch (e) {
      /* klein – gelingt fast immer */
    }
    knownAt = savedAt;
    saveStat = { ls, db: saveStat.db };
    showSaved();
    ADM.store.put("kv", { model, ui, basis, savedAt }, "state").then(
      () => {
        saveStat.db = true;
        showSaved();
      },
      () => {
        saveStat.db = false;
        showSaved();
      },
    );
    if (Date.now() - lastBackupAt > 10 * 60e3) backupNow("automatisch");
  }
  // Sicherung des aktuellen Stands (automatisch alle 10 Minuten bei Änderungen und vor jedem Ersetzen des Modells); die neuesten 20 bleiben
  function backupNow(reason) {
    const js = JSON.stringify(model);
    if (reason === "automatisch" && js === lastBackupSig) {
      lastBackupAt = Date.now();
      return Promise.resolve();
    }
    const rec = {
      at: new Date().toISOString(),
      reason,
      name: model.name.de,
      n: allNodes(model.nodes).length,
      model: JSON.parse(js),
      basis: basis ? JSON.parse(JSON.stringify(basis)) : null,
    };
    lastBackupSig = js;
    lastBackupAt = Date.now();
    return ADM.store
      .put("backups", rec)
      .then(() => ADM.store.trim("backups", 20))
      .catch(() => {
        saveStat.db = false;
      });
  }
  async function loadFromStore() {
    let st = null;
    try {
      st = await ADM.store.get("kv", "state");
      saveStat.db = true;
    } catch (e) {
      saveStat.db = false;
    }
    try {
      let lsAt = 0;
      try {
        lsAt = (JSON.parse(lsGet(LS, LEGACY_KEYS.state) || "null") || {}).savedAt || 0;
      } catch (e) {
        lsAt = 0;
      }
      // neuer als der Schnellspeicher – oder der Schnellspeicher war unlesbar: Stand aus der Datenbank, aber nur nach Prüfung
      if (st && st.model && ((st.savedAt || 0) > lsAt || blocked)) {
        const r = ADM.schema.modelFile({ model: st.model, basis: st.basis || null });
        if (r.ok) {
          model = loadModel(r.model);
          basis = basisFrom(r.basis);
          mergeUi(st.ui);
          adoptOpen(r, st.ui);
          knownAt = Math.max(knownAt, +st.savedAt || 0);
          blocked = null;
          render();
        } else if (!blocked) blocked = { where: "Browser-Datenbank", errors: r.errors, raw: JSON.stringify({ model: st.model, basis: st.basis || null }) };
      }
      if (REF) {
        await ADM.store.put("kv", REF, "ref");
        try {
          localStorage.removeItem(LSR);
        } catch (e) {
          /* egal */
        }
      } // Referenz aus localStorage umziehen
      else {
        const r = await ADM.store.get("kv", "ref");
        if (r && r.models && r.rootUrl) {
          REF = r;
          refRoots = [];
          refIdx.clear();
          render();
        }
      }
      lastBackupSig = JSON.stringify(model);
    } catch (e) {
      saveStat.db = false;
    }
    showSaved();
  }
  // Rückgängig hält Modell und ART-DECOR®-Ausgangsstand zusammen (der Ausgangsstand wird nie verändert, nur ersetzt – daher genügt der Verweis)
  function snapshot() {
    hist.push({ m: JSON.stringify(model), b: basis });
    if (hist.length > 80) hist.shift();
    fut = [];
  }
  function change(fn) {
    if (readOnly) return roToast();
    snapshot();
    fn();
    save();
    render();
  }
  function restore(from, to) {
    if (readOnly) return roToast();
    if (!from.length) return toast(from === hist ? "Nichts rückgängig zu machen" : "Nichts zu wiederholen");
    to.push({ m: JSON.stringify(model), b: basis });
    const s = from.pop();
    model = JSON.parse(s.m);
    basis = s.b;
    if (sel && !find(sel)) sel = null;
    multi.clear();
    pop = null;
    renaming = null;
    save();
    render();
  }
  // Modell (und Ausgangsstand) als Ganzes ersetzen – scheitert die Darstellung, nimmt der Schutz in render() alles zurück
  function replaceAll(m, b, after) {
    compare = null;
    change(() => {
      model = m;
      basis = b;
      sel = null;
      pop = null;
      renaming = null;
      multi.clear();
      if (after) after();
    });
    if (model !== m) return false;
    if (blocked) {
      blocked = null;
      save();
    }
    return true;
  }

  // ---------- Schutz der Darstellung: ein Fehler beim Anzeigen nimmt die letzte Änderung zurück, statt das Werkzeug lahmzulegen ----------
  let recovering = false;
  function guard(fn) {
    try {
      fn();
      return;
    } catch (e) {
      if (recovering) throw e;
      console.error("AD-Mod: Darstellungsfehler", e);
      clearTimeout(saveT); // den fehlerhaften Stand nicht speichern
      if (!hist.length) return fatal(e);
      recovering = true;
      try {
        const s = hist.pop();
        fut = [];
        model = JSON.parse(s.m);
        basis = s.b;
        sel = null;
        pop = null;
        renaming = null;
        multi.clear();
        compare = null;
        renderNow();
        if (!blocked && !readOnly) persist();
      } catch (e2) {
        recovering = false;
        return fatal(e2);
      }
      recovering = false;
      notice({
        title: "Änderung zurückgenommen",
        text: `Beim Anzeigen ist ein Fehler aufgetreten („${e.message}“). Der Stand vor der letzten Änderung ist wiederhergestellt; der fehlerhafte Stand wurde nicht gespeichert.`,
      });
    }
  }
  // nicht behebbar (z. B. schon der gespeicherte Stand): Speichern anhalten und Auswege anbieten
  function fatal(e) {
    console.error("AD-Mod: Stand nicht darstellbar", e);
    if (!blocked)
      blocked = {
        where: "aktueller Stand",
        errors: [{ where: "Darstellung", text: e.message }],
        raw: (() => {
          try {
            return JSON.stringify({ model, basis });
          } catch (x) {
            return "";
          }
        })(),
      };
    model = seed();
    basis = null;
    compare = null;
    sel = null;
    pop = null;
    multi.clear();
    hist = [];
    fut = [];
    try {
      renderNow();
    } catch (e2) {
      console.error(e2);
    }
    showRecovery();
  }
  async function showRecovery() {
    if (!blocked) return;
    showSaved();
    const v = await choose({
      title: "Gespeicherter Stand nicht lesbar",
      text: `Der zuletzt gespeicherte Stand (${blocked.where}) lässt sich nicht laden. Damit nichts verloren geht, speichert das Werkzeug vorerst nicht – angezeigt wird das Beispielmodell.`,
      list: blocked.errors.map((x) => `${x.where}: ${x.text}`),
      note: "Empfehlung: erst die Rohdaten als Datei sichern, dann eine automatische Sicherung wiederherstellen.",
      buttons: [
        { label: "Später entscheiden", value: null },
        { label: "Rohdaten als Datei sichern", value: "raw" },
        { label: "Sicherungen anzeigen …", value: "backups" },
        { label: "Mit dem Beispiel weiterarbeiten", value: "seed", cls: "danger" },
      ],
    });
    if (v === "raw") {
      downloadText(`ad-mod-rohdaten_${new Date().toISOString().slice(0, 10)}.json`, blocked.raw || "", "application/json");
      toast("Rohdaten gespeichert");
      showRecovery();
    } else if (v === "backups") {
      vTab = "backups";
      dV.showModal();
      renderVersions();
    } else if (
      v === "seed" &&
      (await ask({
        title: "Mit dem Beispiel weiterarbeiten?",
        text: "Der nicht lesbare Stand wird dann beim nächsten Speichern überschrieben.",
        note: "Versionen und automatische Sicherungen bleiben erhalten.",
        ok: "Weiterarbeiten",
        danger: true,
      }))
    ) {
      blocked = null;
      hist = [];
      fut = [];
      save();
      render();
    }
  }
  const undo = () => restore(hist, fut);
  const redo = () => restore(fut, hist);

  // ---------- Änderungen gegenüber dem ART-DECOR®-Stand ----------
  const FIELD_LABEL = {
    name: "Name",
    nameEn: "Name (EN)",
    card: "Kardinalität",
    conf: "Konformanz",
    desc: "Beschreibung/Bedingung",
    descEn: "Beschreibung (EN)",
    status: "Status",
    dtype: "Datentyp",
    vs: "ValueSet",
    fixed: "Fester Wert",
    ta: "Assoziationen",
    fhir: "FHIR-Mapping",
    props: "Eigenschaften",
  };
  const DIFF_ART = { neu: "Neu", geaendert: "Geändert", verschoben: "Verschoben", entfernt: "Entfernt" };
  function contentSig(n) {
    return {
      name: (n.name.de || "").trim(),
      nameEn: (n.name.en || "").trim(),
      card: card(n),
      conf: n.conf,
      desc: composedDesc(n, "de"),
      descEn: composedDesc(n, "en"),
      status: n.status,
      dtype: n.dtype || "",
      vs: JSON.stringify(n.vs || null),
      fixed: JSON.stringify(n.fixed || null),
      ta: JSON.stringify(n.ta || []),
      fhir: n.fhir || "",
      props: JSON.stringify((n.props || []).concat(C.oblProp(n) || [])),
    };
  }
  // Anzeige: Vergleich mit einer Version (über Tool-IDs) oder mit dem ART-DECOR®-Stand (über ART-DECOR®-IDs); Export immer gegen ART-DECOR®
  let compare = null;
  function computeAdDiff() {
    return basis ? ADM.diff.compute(basis.nodes, model.nodes, { key: (n) => (n.ad ? n.ad.id : null), sig: contentSig, cacheBase: true }) : null;
  }
  function computeDiff() {
    return compare ? ADM.diff.compute(compare.nodes, model.nodes, { key: (n) => n.id, sig: contentSig }) : computeAdDiff();
  }
  function findByAd(adId, list = model.nodes) {
    for (const n of list) {
      if (n.ad && n.ad.id === adId) return n;
      if (n.children) {
        const r = findByAd(adId, n.children);
        if (r) return r;
      }
    }
    return null;
  }
  function restoreRemoved(key) {
    const e = DIFF && DIFF.entfernt.find((x) => x.key === key);
    if (!e) return;
    const keyOf = compare ? (n) => n.id : (n) => (n.ad ? n.ad.id : null);
    const byKey = compare
      ? (k) => {
          const f = find(k);
          return f ? f.node : null;
        }
      : (k) => findByAd(k);
    const present = new Set(allNodes(model.nodes).map(keyOf).filter(Boolean));
    const prune = (n) => {
      const c = Object.assign({}, n);
      if (!compare) delete c.id;
      if (c.children) c.children = c.children.filter((x) => !present.has(keyOf(x))).map(prune);
      return c;
    };
    const node = normalize(JSON.parse(JSON.stringify(prune(e.node))));
    change(() => {
      const parent = e.parentKey ? byKey(e.parentKey) : null,
        list = parent ? parent.children : model.nodes;
      list.splice(Math.min(e.index, list.length), 0, node);
      if (parent) setOpen(parent, true);
      sel = node.id;
      multi.clear();
      pop = null;
    });
    ensureVisible(sel);
    toast(`„${e.node.name.de}“ wiederhergestellt`);
  }
  // Datei des Import-Werkzeugs: Auswahl und Bedingung aus den ART-DECOR®-Konventionen erkennen
  function fromArtDecor(nodes) {
    const walk = (list, dep = 0) =>
      list.forEach((n) => {
        if (n.type === "group" && dep < 2) setOpen(n, true);
        if (n.type === "group" && /Auswahl$/i.test((n.name.de || "").trim())) n.choice = true;
        const m = /(?:^|\n)\s*Bedingung:\s*([\s\S]+)$/.exec(n.desc.de || "");
        if (m) {
          n.condition = { rules: [], otherwise: "O", text: m[1].trim() };
          n.desc.de = (n.desc.de || "").slice(0, m.index).trim();
          n.conf = "C";
        } else if (n.min != null) n.conf = +n.min > 0 ? "R" : "O";
        walk(n.children || [], dep + 1);
      });
    walk(nodes);
    return nodes;
  }

  // ---------- Herkunft: 1:1 aus einer Quelle übernommen, verändert oder eigen ----------
  // Verglichen werden nur fachliche Felder; Text (Namen, Beschreibungen, Status) gilt als „Text angepasst“ und lässt die Füllung stehen
  const HK = {
    eu: { label: "Referenzmodell", k: "EU" },
    ad: { label: "ART-DECOR®-Datensatz", k: "AD" },
    erbe: { label: "geerbt aus anderem Projekt", k: "↧" },
    baustein: { label: "Baustein", k: "B" },
  };
  const FACH_LABEL = {
    card: "Kardinalität",
    conf: "Konformanz",
    dtype: "Datentyp",
    choice: "Art (Gruppe/Auswahl)",
    vs: "ValueSet",
    fixed: "Fester Wert",
    ta: "Assoziationen",
    fhir: "FHIR-Mapping",
    obl: "Obligation",
    cs: "Codesysteme",
    constraints: "Wertangaben",
  };
  const TEXT_LABEL = { name: "Name", nameEn: "Name (EN)", desc: "Beschreibung", descEn: "Beschreibung (EN)", status: "Status" };
  function fachSig(n) {
    const o = C.oblEmpty(n.obl) ? null : [n.obl.prod, n.obl.disp, n.obl.proc];
    return {
      card: card(n),
      conf: n.conf,
      dtype: n.dtype || "",
      choice: !!n.choice,
      vs: JSON.stringify(n.vs || null),
      fixed: JSON.stringify(n.fixed || null),
      ta: JSON.stringify(n.ta || []),
      fhir: n.fhir || "",
      obl: JSON.stringify(o),
      cs: JSON.stringify(n.cs || null),
      constraints: JSON.stringify(n.constraints || null),
    };
  }
  function textSig(n) {
    return {
      name: (n.name.de || "").trim(),
      nameEn: (n.name.en || "").trim(),
      desc: (n.desc.de || "").trim(),
      descEn: (n.desc.en || "").trim(),
      status: n.status,
    };
  }
  /** Herkunft merken: kind „reference“ (Referenzmodell) oder „block“ (Baustein), mit Abdruck der fachlichen und Text-Felder. */
  function stampOne(n, kind, source, key) {
    n.provenance = {
      kind,
      source: source || "",
      key: key || "",
      at: new Date().toISOString(),
      snapshot: fachSig(n),
      textSnapshot: textSig(n),
      childCount: n.children ? n.children.length : 0,
    };
    return n;
  }
  function stampTree(n, kind, source, key) {
    allNodes([n]).forEach((x) => stampOne(x, kind, source, x === n ? key : ""));
    return n;
  }
  const PROVENANCE_VIEW = { reference: "eu", block: "baustein" }; // gespeicherte Art → Anzeige-Art
  let baseIdx = null,
    baseIdxFor = null,
    hkCache = new Map();
  function baseNode(adId) {
    if (!basis) return null;
    if (baseIdxFor !== basis) {
      baseIdx = new Map(
        allNodes(basis.nodes)
          .filter((x) => x.ad)
          .map((x) => [x.ad.id, x]),
      );
      baseIdxFor = basis;
    }
    return baseIdx.get(adId) || null;
  }
  function hkOwn(n) {
    let art = null,
      quelle = "",
      old = null,
      oldT = null,
      base = null,
      am = "",
      schluessel = "";
    if (n.provenance) {
      const p = n.provenance;
      art = PROVENANCE_VIEW[p.kind];
      quelle = p.source;
      am = p.at;
      schluessel = p.key;
      old = p.snapshot;
      oldT = p.textSnapshot;
    } else if (n.ad && (base = baseNode(n.ad.id))) {
      art = n.ad.inherit ? "erbe" : "ad";
      old = fachSig(base);
      oldT = textSig(base);
      am = basis.geladenAm || "";
      quelle = art === "erbe" ? n.ad.inherit.prefix || n.ad.inherit.ref || "anderes Projekt" : basis.quelle && basis.quelle.projekt ? basis.quelle.projekt : "";
    }
    if (!art || !old) return null;
    const cur = fachSig(n),
      curT = textSig(n);
    const felder = Object.keys(FACH_LABEL).filter((k) => old[k] !== undefined && String(old[k]) !== String(cur[k]));
    const tf = oldT ? Object.keys(TEXT_LABEL).filter((k) => oldT[k] !== undefined && oldT[k] !== curT[k]) : [];
    return { art, quelle, am, schluessel, old, oldT, base, cur, curT, felder, tf, status: felder.length ? "veraendert" : "gleich" };
  }
  // mit „Inhalt verändert“: ein Unterelement ist verändert, eigen oder fehlt gegenüber der Quelle
  function hkOf(n) {
    if (hkCache.has(n.id)) return hkCache.get(n.id);
    const h = hkOwn(n);
    if (h && n.type === "group") {
      const kids = n.children.map((c) => hkOf(c));
      let removed = false;
      if (h.base) {
        const have = new Set(n.children.filter((c) => c.ad).map((c) => c.ad.id));
        removed = (h.base.children || []).some((c) => c.ad && !have.has(c.ad.id));
      } else if (n.provenance) removed = n.children.filter((c) => c.provenance).length < n.provenance.childCount;
      h.inhalt = removed || kids.some((k) => !k || k.status === "veraendert" || k.inhalt);
    }
    hkCache.set(n.id, h);
    return h;
  }
  const hkKey = (n) => {
    if (vmode() !== "herkunft") return "";
    const h = hkOf(n);
    return h ? `${h.art}-${h.status}-${h.inhalt ? 1 : 0}-${h.tf.length}-${ui.hkFilter || ""}` : "eigen-" + (ui.hkFilter || "");
  };
  const hkGroup = (h) => (h ? h.art + ":" + h.status : "eigen");
  function hkCls(n) {
    if (vmode() !== "herkunft") return "";
    const h = hkOf(n),
      f = ui.hkFilter,
      dim = f && hkGroup(h) !== f ? " hk-dim" : "";
    return (h ? ` hk hk-${h.art} hk-${h.status}` + (h.inhalt ? " hk-inh" : "") + (h.tf.length ? " hk-txt" : "") : " hk-eigen") + dim;
  }
  function hkBadge(n) {
    const h = vmode() === "herkunft" ? hkOf(n) : null;
    if (!h) return null;
    const b = el("span", "hkb hk-" + h.art, HK[h.art].k + (h.status === "veraendert" ? " ✎" : ""));
    if (h.inhalt) b.append(el("span", "hki"));
    return b;
  }
  const hkShow = (k, v) =>
    k === "card" || k === "conf" || k === "dtype" || k === "fhir"
      ? k === "dtype"
        ? DT[v] || "–"
        : v || "–"
      : k === "choice"
        ? v
          ? "Auswahl"
          : "Gruppe"
        : null;
  function hkText(h) {
    const src = `${HK[h.art].label}${h.quelle ? " " + h.quelle : ""}`;
    if (h.status === "gleich")
      return `aus ${src} – fachlich unverändert` + (h.tf.length ? ` (Text angepasst: ${h.tf.map((k) => TEXT_LABEL[k]).join(", ")})` : "");
    return (
      `aus ${src} – verändert: ` +
      h.felder
        .map((k) => {
          const a = hkShow(k, h.old[k]),
            b2 = hkShow(k, h.cur[k]);
          return FACH_LABEL[k] + (a != null ? ` ${a} → ${b2}` : "");
        })
        .join(", ")
    );
  }
  // ein Feld auf den Stand der Quelle zurücksetzen
  function hkRestore(n, k, text) {
    const h = hkOwn(n);
    if (!h) return;
    change(() => {
      if (text) {
        const v = h.oldT[k];
        if (k === "name") n.name.de = v;
        else if (k === "nameEn") n.name.en = v;
        else if (k === "desc") n.desc.de = v;
        else if (k === "descEn") n.desc.en = v;
        else if (k === "status") n.status = v;
        return;
      }
      const v = h.old[k];
      if (k === "card") {
        const [a, b2] = String(v).split("..");
        n.min = a === "?" ? null : +a;
        n.max = b2 === "?" ? null : b2 === "*" ? "*" : +b2;
      } else if (k === "conf") n.conf = v;
      else if (k === "dtype") n.dtype = v || null;
      else if (k === "choice") n.choice = !!v;
      else if (k === "fhir") n.fhir = v || null;
      else if (k === "vs") {
        const x = JSON.parse(v);
        n.vs = x ? normVs(x) : null;
      } else if (k === "fixed") n.fixed = JSON.parse(v);
      else if (k === "ta") n.ta = JSON.parse(v);
      else if (k === "cs") n.cs = JSON.parse(v);
      else if (k === "constraints") n.constraints = JSON.parse(v);
      else if (k === "obl") {
        const x = JSON.parse(v);
        n.obl = x ? { prod: x[0], disp: x[1], proc: x[2], src: (n.obl && n.obl.src) || (h.art === "eu" ? h.quelle : "") } : null;
      }
    });
  }
  function herkunftSection(n) {
    const h = hkOwn(n);
    if (!h) return null;
    const hf = hkOf(n),
      sec = section("herk", "Herkunft"),
      box = el("div", "tbox hkbox hk-" + h.art + " hk-" + h.status);
    const hd = el("div", "tbox-h");
    hd.append(el("span", "hkb hk-" + h.art, HK[h.art].k), el("span", null, `${HK[h.art].label}${h.quelle ? " · " + h.quelle : ""}`));
    if (n.provenance) {
      const x = el("button", "x", "✕");
      x.title = "Herkunft lösen – gilt dann als eigenes Element";
      x.addEventListener("click", () =>
        change(() => {
          n.provenance = null;
        }),
      );
      hd.append(x);
    }
    box.append(hd);
    const when = h.am ? new Date(h.am).toLocaleDateString("de-DE") : "";
    box.append(
      el(
        "div",
        "note",
        (h.art === "ad" || h.art === "erbe" ? "Stand des geladenen Datensatzes" : "übernommen") +
          (when ? " am " + when : "") +
          (h.schluessel ? ` · ${h.schluessel}` : ""),
      ),
    );
    box.append(el("div", "hk-st", h.status === "gleich" ? "✓ fachlich unverändert" : "✎ verändert"));
    const row = (label, old, fn) => {
      const r = el("div", "hk-row");
      r.append(el("span", null, label));
      if (old != null) r.append(el("code", null, String(old)));
      const b = el("button", "btn sm", "auf Quelle zurücksetzen");
      b.addEventListener("click", fn);
      r.append(b);
      box.append(r);
    };
    h.felder.forEach((k) => row(FACH_LABEL[k], hkShow(k, h.old[k]), () => hkRestore(n, k)));
    if (h.tf.length) {
      box.append(el("div", "note", "Text angepasst (zählt nicht als Veränderung):"));
      h.tf.forEach((k) => row(TEXT_LABEL[k], (h.oldT[k] || "–").slice(0, 60), () => hkRestore(n, k, true)));
    }
    if (hf && hf.inhalt) box.append(el("div", "note", "● Inhalt verändert: ein Unterelement ist verändert, neu oder fehlt."));
    sec.append(box);
    return sec;
  }

  // ---------- Prüfregeln ----------
  function checks() {
    const out = [];
    const walk = (list, path) => {
      const seen = new Map();
      for (const n of list) {
        const p = path.concat(n.name.de || "(ohne Namen)");
        const add = (sev, text) => out.push({ sev, text, id: n.id, where: p.join(" › ") });
        const name = (n.name.de || "").trim();
        if (!name) add("err", "Name fehlt");
        if (/\[\s*\d+\s*\.\.\s*[\d*n]+\s*\]/.test(name)) add("warn", "Kardinalität im Namen – wird automatisch angehängt, bitte aus dem Namen entfernen");
        if (/\s{2,}|^\s|\s$/.test(n.name.de || "")) add("warn", "Leerzeichen am Anfang/Ende oder doppelt");
        if (!(n.desc.de || "").trim()) add("info", "Beschreibung fehlt (MCG: jede Gruppe und jedes Element beschreiben)");
        if (!cardKnown(n)) add("warn", "Kardinalität unbekannt – stand in ART-DECOR® nicht im Namen");
        else if (n.max !== "*" && +n.max < +n.min) add("err", `Kardinalität ${card(n)}: Maximum kleiner als Minimum`);
        if (REF) {
          const rs = refState(n);
          if (rs && rs.st === "fehlerhaft") add("warn", `${refP()}-Zuordnung „${rs.key}“ nicht im geladenen Referenzmodell`);
          else if (rs && rs.r && OVERLAP[rs.stored] && rs.stored !== rs.sug) add("info", `Overlap „${rs.stored}“ – nach Struktur ergibt sich „${rs.sug}“`);
          if (rs && rs.r && (n.name.de || "").trim() && n.name.de === n.name.en) add("info", "Name noch englisch (aus der Vorlage) – deutschen Namen ergänzen");
          if (rs && rs.r) bindingIssues(n, rs.r).forEach((t) => add("info", t));
          if (rs && rs.r && rs.r.obl && rs.r.obl.prod === "SHALL") {
            if (!n.obl || C.OBL_RANK[n.obl.prod] < 3)
              add("info", `EU: Erzeuger muss befüllen (SHALL) – eigene Obligation ${n.obl && n.obl.prod ? "schwächer (" + n.obl.prod + ")" : "fehlt"}`);
            if (n.conf === "O") add("info", "EU verlangt Befüllbarkeit (SHALL) – eigenes Element optional (O)");
          }
        }
        if (n.conf === "C" && !condSentence(n)) add("warn", "Bedingt (C) ohne Bedingung – rechts unter „Bedingung“ festlegen");
        if (n.obl && C.oblEmpty(n.obl)) add("info", "Obligation ohne Angabe – rechts unter „Vorgaben“ festlegen");
        if (n.cs) {
          if (!n.cs.length) add("info", "Codesysteme ohne Angabe – rechts unter „Vorgaben“ festlegen");
          n.cs.forEach((x) => {
            if (!csValid(x)) add("warn", `Codesystem „${x}“ ist keine gültige OID oder URL`);
          });
          if (n.vs && n.vs.mode === "new") {
            const own = new Set(n.vs.includes.concat(n.vs.concepts.map((c) => c.system)));
            const miss = n.cs.filter((x) => !own.has(x));
            if (miss.length) add("info", `Vorgesehene(s) Codesystem(e) ${miss.map(csName).join(", ")} nicht im ValueSet`);
          }
        }
        if (n.conf === "C" && n.condition && n.condition.rules.some((r) => r.ref && !find(r.ref))) add("warn", "Bedingung verweist auf ein gelöschtes Element");
        if (n.type === "group" && n.choice) {
          const k = n.children.length;
          if (k < 2) add("warn", "Auswahl mit weniger als zwei Optionen");
          if (n.min != null && +n.min > k) add("err", `Auswahl verlangt mindestens ${n.min} Option(en), enthält aber nur ${k}`);
          n.children.filter((c) => +c.min > 0).forEach((c) => add("warn", `Option „${c.name.de}“: in einer Auswahl sollte das Minimum 0 sein`));
          if (!/Auswahl$/i.test(name)) add("info", "Auswahlgruppen heißen in ART-DECOR® „…-Auswahl“ – nur so wird die Auswahl beim Laden wieder erkannt");
        }
        if (n.conf === "M" && +n.min < 1) add("err", "Pflicht (M) verlangt Minimum ≥ 1");
        if (n.conf === "NP" && (+n.min > 0 || n.max === "*" || +n.max > 0)) add("err", "nicht erlaubt (NP) verlangt Kardinalität 0..0");
        if (n.type === "group" && !n.children.length) add("info", "Gruppe ohne Inhalt");
        if (n.type === "item") {
          if (!n.dtype) add("err", "Datentyp fehlt – Element anklicken und Typ wählen");
          if (n.vs && !CODED.has(n.dtype)) add("err", "ValueSet nur bei kodierten Elementen (Kode, Ordinal)");
          if (n.vs && n.vs.mode === "ref" && !n.vs.ref.trim()) add("warn", "ValueSet-Verweis fehlt (OID oder URL)");
          if (n.vs && n.vs.mode === "new") {
            const v = n.vs,
              seenC = new Set();
            if (!v.displayName.de.trim()) add("warn", "ValueSet ohne Namen");
            if (!v.concepts.length && !v.includes.length) add("warn", "ValueSet ohne Konzepte");
            if (v.note) add("info", "ValueSet: " + v.note);
            v.includes.forEach((x) => {
              if (!csValid(x)) add("warn", `ValueSet: eingeschlossenes Codesystem „${x}“ ist keine gültige OID oder URL`);
            });
            v.concepts.forEach((c, i) => {
              if (!c.code || !c.system) add("warn", `ValueSet-Konzept ${i + 1}: Code und Codesystem angeben`);
              else if (!csValid(c.system)) add("warn", `ValueSet-Konzept ${i + 1}: Codesystem ist keine gültige OID oder URL`);
              const k = c.system + "|" + c.code;
              if (c.code && seenC.has(k)) add("warn", `ValueSet: Code „${c.code}“ doppelt`);
              seenC.add(k);
              if (c.code && !c.display) add("info", `ValueSet: Anzeigename für „${c.code}“ fehlt`);
            });
          }
          if (CODED.has(n.dtype) && !n.vs && !n.fixed) add("warn", "Kodiertes Element ohne ValueSet oder festen Wert");
          if (n.fixed && CODED.has(n.dtype) && (!n.fixed.code || !n.fixed.system)) add("err", "Fester Wert: Code und Codesystem angeben");
          else if (n.fixed && CODED.has(n.dtype) && !csValid(n.fixed.system)) add("warn", "Fester Wert: Codesystem ist keine gültige OID oder URL");
          if (n.fixed && n.dtype && !CODED.has(n.dtype) && !n.fixed.value) add("err", "Fester Wert ist leer");
          C.constraintIssues(n).forEach((x) => add(x.sev, "Wertangaben: " + x.text));
        }
        n.ta.forEach((t, i) => {
          if (!t.code || !t.system) add("warn", `Terminologie-Assoziation ${i + 1}: Code und Codesystem angeben`);
          else if (!csValid(t.system)) add("warn", `Terminologie-Assoziation ${i + 1}: Codesystem ist keine gültige OID oder URL`);
        });
        if (n.fhir === "") add("info", "FHIR-Mapping noch leer");
        if (ui.lang === "en" && !(n.name.en || "").trim()) add("info", "englischer Name fehlt");
        const key = name.toLowerCase();
        if (key && seen.has(key)) add("warn", `Name doppelt auf dieser Ebene („${name}“)`);
        seen.set(key, true);
        if (n.children) walk(n.children, p);
      }
    };
    walk(model.nodes, []);
    return out;
  }
  function issueMap(cs) {
    const m = new Map();
    for (const c of cs)
      if (c.sev !== "info") {
        if (!m.has(c.id)) m.set(c.id, []);
        m.get(c.id).push(c);
      }
    return m;
  }

  // ---------- Darstellung ----------
  const main = $("#main"),
    canvas = $("#canvas"),
    pan = $("#pan"),
    stage = $("#stage"),
    popEl = $("#pop"),
    listpane = $("#listpane"),
    treeEl = $("#tree"),
    props = $("#props");
  function render() {
    guard(renderNow);
  }
  function renderNow() {
    DIFF = computeDiff();
    buildRefMap();
    hkCache = new Map();
    for (const id of [...multi]) if (!find(id)) multi.delete(id);
    if (multi.size < 2) multi.clear();
    const cs = checks();
    renderChrome();
    renderCanvas(cs);
    renderList(cs);
    renderRef();
    renderProps();
    renderChecks(cs);
    renderPop();
  }
  // beim Tippen in den Eigenschaften: alles außer den Eingabefeldern aktualisieren – höchstens einmal je Bildschirmbild
  let lightPending = false;
  function renderLight() {
    if (lightPending) return;
    lightPending = true;
    requestAnimationFrame(() => {
      lightPending = false;
      renderLightNow();
    });
  }
  function renderLightNow() {
    guard(renderLightRaw);
  }
  function renderLightRaw() {
    DIFF = computeDiff();
    buildRefMap();
    hkCache = new Map();
    const cs = checks();
    renderChrome();
    renderCanvas(cs);
    renderList(cs);
    renderRef();
    renderChecks(cs);
    renderPop();
    const s = sel && find(sel);
    const t = $("#props-title");
    if (t) t.textContent = s ? s.node.name.de || "(ohne Namen)" : "Modell";
    const pv = $("#props-preview b");
    if (pv && s) pv.textContent = fullName(s.node, "de");
    const cpv = $("#c-preview");
    if (cpv && s) cpv.textContent = constraintPreview(s.node);
    const cp = $("#cond-preview");
    if (cp && s) cp.textContent = condSentence(s.node) || "(noch keine Bedingung)";
    const ps = $("#props-shape");
    if (ps && s) {
      const ns = shapeOf(s.node);
      ns.id = "props-shape";
      ps.replaceWith(ns);
    }
  }
  function renderChrome() {
    $("#model-name").textContent = model.name[ui.lang] || model.name.de || "Neues Modell";
    $("#lang-de").setAttribute("aria-pressed", ui.lang === "de");
    $("#lang-en").setAttribute("aria-pressed", ui.lang === "en");
    $("#list-btn").setAttribute("aria-pressed", ui.list && ui.leftTab === "list");
    $("#ref-btn").setAttribute("aria-pressed", ui.list && ui.leftTab === "ref");
    $("#lp-list").setAttribute("aria-pressed", ui.leftTab === "list");
    $("#lp-ref").setAttribute("aria-pressed", ui.leftTab === "ref");
    treeEl.hidden = ui.leftTab !== "list";
    $("#refpane").hidden = ui.leftTab !== "ref";
    $("#ck-list").textContent = ui.list && ui.leftTab === "list" ? "✓" : "";
    $("#ck-refpane").textContent = ui.list && ui.leftTab === "ref" ? "✓" : "";
    $("#ck-props").textContent = ui.propsOpen ? "✓" : "";
    $("#ck-focus").textContent = ui.focus ? "✓" : "";
    for (const k of VMODES) {
      $("#ck-vm-" + k[0]).textContent = vmode() === k[0] ? "●" : "";
    }
    $("#ck-quick").textContent = ui.quick ? "✓" : "";
    const sc = $("#src-chip");
    sc.hidden = !basis && !compare;
    if (compare) {
      const k = DIFF ? DIFF.counts : { neu: 0, geaendert: 0, verschoben: 0, entfernt: 0 },
        n = k.neu + k.geaendert + k.verschoben + k.entfernt;
      sc.textContent = `Vergleich: ${compare.label} · ${n} Änderung${n === 1 ? "" : "en"}`;
      sc.title = "Anklicken: Änderungen anzeigen – unten „Vergleich beenden“";
    } else if (basis) {
      const k = DIFF ? DIFF.counts : { neu: 0, geaendert: 0, verschoben: 0, entfernt: 0 },
        n = k.neu + k.geaendert + k.verschoben + k.entfernt;
      sc.textContent = `ART-DECOR®-Stand · ${n} Änderung${n === 1 ? "" : "en"}`;
      sc.title =
        `Geladen am ${new Date(basis.geladenAm).toLocaleString("de-DE")}` +
        (basis.quelle && basis.quelle.projekt ? ` aus Projekt ${basis.quelle.projekt}` : "") +
        " – anklicken: Änderungen anzeigen";
    }
    $("#undo").disabled = !hist.length;
    $("#redo").disabled = !fut.length;
    $("#note").hidden = !ui.note;
    $("#legend").hidden = !ui.legend;
    $("#z-leg").setAttribute("aria-pressed", ui.legend);
    listpane.hidden = !ui.list;
    $("#split-l").hidden = !ui.list;
    props.hidden = !ui.propsOpen;
    $("#split-r").hidden = !ui.propsOpen;
    $("#props-open").hidden = ui.propsOpen || ui.focus;
    main.style.setProperty("--lw", ui.lw + "px");
    main.style.setProperty("--pw", ui.pw + "px");
    const app = $("#app");
    app.classList.toggle("focus", !!ui.focus);
    $("#focus-exit").hidden = !ui.focus;
    VMODES.forEach(([k]) => app.classList.toggle("vm-" + k, vmode() === k));
    $$(".legend [data-vm]").forEach((g) => {
      g.hidden = !g.dataset.vm.split(" ").includes(vmode());
    });
    $("#app").classList.toggle("checks-open", !!ui.checksOpen);
  }

  // ---------- Ansichten: welche Markierungen die Fläche zeigt ----------
  const VMODES = [
    ["struktur", "Struktur"],
    ["terminologie", "Terminologie"],
    ["pruefung", "Prüfung"],
    ["aenderungen", "Änderungen"],
    ["eu", "Referenz-Abgleich"],
    ["herkunft", "Herkunft"],
  ];
  const vmode = () => ((ui.vm === "aenderungen" && !DIFF) || (ui.vm === "eu" && !REF) ? "struktur" : ui.vm);
  function setVm(k) {
    if (k === "aenderungen" && !DIFF)
      return toast("Keine Änderungen zum Anzeigen – erst einen Datensatz aus ART-DECOR® laden oder mit einer Version vergleichen.");
    if (k === "eu" && !REF) return toast("Erst ein Referenzmodell laden (Datei › Referenzmodell laden).");
    ui.vm = k;
    save();
    render();
  }
  function renderViewbar(cs) {
    const vb = $("#viewbar");
    vb.replaceChildren();
    const nIss = cs.filter((c) => c.sev !== "info").length,
      nDf = DIFF ? DIFF.res.size + DIFF.entfernt.length : 0;
    VMODES.forEach(([k, l], i) => {
      const b = el("button", "vb-b", l);
      b.setAttribute("aria-pressed", vmode() === k);
      b.title = `${l} (Alt+${i + 1})`;
      if ((k === "aenderungen" && !DIFF) || (k === "eu" && !REF)) b.disabled = true;
      const badge = k === "pruefung" ? nIss : k === "aenderungen" ? nDf : 0;
      if (badge) b.append(el("span", "vb-n" + (k === "pruefung" ? " warn" : ""), String(badge)));
      b.addEventListener("click", () => setVm(k));
      vb.append(b);
    });
    // Herkunft: Zähler je Quelle und Zustand – anklicken hebt nur diese Gruppe hervor
    if (vmode() === "herkunft") {
      const cnt = new Map();
      allNodes(model.nodes).forEach((n) => {
        const g = hkGroup(hkOf(n));
        cnt.set(g, (cnt.get(g) || 0) + 1);
      });
      const order = ["eu", "ad", "erbe", "baustein"].flatMap((a) => [a + ":gleich", a + ":veraendert"]).concat("eigen");
      if (ui.hkFilter && !cnt.has(ui.hkFilter)) ui.hkFilter = "";
      const box = el("div", "vb-hk");
      order
        .filter((g) => cnt.has(g))
        .forEach((g) => {
          const [a, st] = g.split(":"),
            c = el("button", "hk-chip " + (a === "eigen" ? "hk-eigen" : `hk-${a} hk-${st}`));
          c.append(
            el("span", "hk-sw"),
            el("span", null, a === "eigen" ? "eigen" : `${HK[a].k} ${st === "gleich" ? "1:1" : "verändert"}`),
            el("b", null, String(cnt.get(g))),
          );
          c.title =
            a === "eigen"
              ? "eigene Elemente (ohne Quelle)"
              : `${HK[a].label}: ${st === "gleich" ? "fachlich unverändert übernommen" : "aus der Quelle, aber verändert"}`;
          c.setAttribute("aria-pressed", ui.hkFilter === g);
          c.addEventListener("click", () => {
            ui.hkFilter = ui.hkFilter === g ? "" : g;
            save();
            render();
          });
          box.append(c);
        });
      vb.append(box);
    }
  }

  // ---------- Fläche: Baum nach unten, Kinder eingerückt (wie die Liste) ----------
  const SH = 32,
    IND = 44,
    ROW = 50,
    LABEL_MAX = 296;
  const meas = document.createElement("canvas").getContext("2d"),
    twCache = new Map();
  function textW(s, f) {
    const k = f + "|" + s;
    let w = twCache.get(k);
    if (w == null) {
      meas.font = f;
      w = meas.measureText(s).width;
      if (twCache.size > 5000) twCache.clear();
      twCache.set(k, w);
    }
    return w;
  }
  const matchFn = () => {
    const q = filter.trim().toLowerCase();
    const m = (n) => !q || (n.name.de + " " + n.name.en).toLowerCase().includes(q) || (n.children || []).some(m);
    return m;
  };
  function layout() {
    const matches = matchFn(),
      q = filter.trim(),
      info = new Map(),
      order = [];
    let row = 0;
    const visit = (n, d, parent) => {
      const i = { n, d, row: row++, parent };
      info.set(n.id, i);
      order.push(n.id);
      if (n.type === "group" && (isOpen(n) || q)) for (const k of n.children) if (matches(k)) visit(k, d + 1, n.id);
    };
    model.nodes.filter(matches).forEach((n) => visit(n, 0, null));
    return { info, order, rows: row };
  }
  const posOf = (inf) => ({ x: inf.d * IND, y: inf.row * ROW });
  const nodeW = (n) =>
    40 +
    Math.min(LABEL_MAX, textW(nm(n), (n.type === "group" ? "700" : "500") + " 13.5px system-ui, 'Segoe UI', sans-serif") + 16) +
    (termKinds(n).length ? 6 + termKinds(n).length * 18 : 0) +
    4;
  // Leistung: nur Knoten im sichtbaren Ausschnitt (plus Rand) liegen im DOM; unveränderte Knoten werden nicht neu aufgebaut
  const nodeEls = new Map();
  let layoutIds = new Set(),
    lastIss = new Map(),
    lastPath = new Set(),
    lastRange = "";
  const view = { w: 0, h: 0, left: 0, top: 0 };
  function rowRange() {
    const m = 14;
    return { r0: Math.floor(-ui.panY / ui.zoom / ROW) - m, r1: Math.ceil((view.h - ui.panY) / ui.zoom / ROW) + m };
  }
  function renderCanvas(cs) {
    const prevIds = layoutIds;
    L = layout();
    layoutIds = new Set(L.order);
    lastIss = issueMap(cs);
    lastPath = pathIds(sel);
    let maxX = 0;
    for (const id of L.order) {
      const inf = L.info.get(id);
      maxX = Math.max(maxX, posOf(inf).x + nodeW(inf.n));
    }
    lastBounds = { w: maxX, h: Math.max(0, L.rows - 1) * ROW + SH };
    syncNodes(prevIds);
    $("#empty").hidden = L.order.length > 0;
    applyView();
  }
  function syncNodes(prevIds) {
    const { r0, r1 } = rowRange(),
      shown = new Set();
    lastRange = r0 + ":" + r1;
    for (const id of L.order) {
      const inf = L.info.get(id),
        p = inf.parent && L.info.get(inf.parent);
      if (inf.row < r0 || (p ? p.row : inf.row) > r1) continue; // weder Knoten noch Verbindungslinie im Ausschnitt
      shown.add(id);
      let d = nodeEls.get(id);
      const fresh = !d;
      if (fresh) {
        d = createNodeEl(id);
        nodeEls.set(id, d);
      }
      fillNodeEl(d, inf, lastIss.get(id), lastPath);
      if (fresh) {
        if (prevIds && prevIds.size && !prevIds.has(id)) {
          d.classList.add("enter");
          setTimeout(() => d.classList.remove("enter"), 420);
        }
        stage.append(d);
      }
    }
    for (const [id, d] of nodeEls)
      if (!shown.has(id)) {
        d.remove();
        nodeEls.delete(id);
      }
  }
  let cullPending = false;
  function scheduleCull() {
    if (cullPending) return;
    cullPending = true;
    requestAnimationFrame(() => {
      cullPending = false;
      const { r0, r1 } = rowRange();
      if (r0 + ":" + r1 !== lastRange) syncNodes(null);
    });
  }
  function createNodeEl(id) {
    const d = el("div", "node");
    d.dataset.id = id;
    d.dataset.drop = "node";
    d.setAttribute("role", "treeitem");
    d._conn = el("div", "conn");
    d._conn.hidden = true;
    d._nb = el("div", "nb");
    d.append(d._conn, d._nb);
    d.addEventListener("pointerdown", (e) => {
      if (e.target.closest("input")) return;
      e.stopPropagation();
      const f = find(id);
      if (!f) return;
      beginPointer(e, { kind: "node", id, label: nm(f.node), icon: () => shapeOf(f.node, true), onClick: () => clickNode(id, true, "canvas") });
    });
    d.addEventListener("keydown", (e) => {
      const f = find(id);
      if (f) keyNav(e, f.node, "canvas");
    });
    return d;
  }
  function fillNodeEl(d, inf, issues, path) {
    const n = inf.n,
      { x, y } = posOf(inf),
      entering = d.classList.contains("enter"),
      id = n.id;
    const p = inf.parent && L.info.get(inf.parent);
    const sig = [
      x,
      y,
      inf.d,
      p ? p.row : -1,
      nm(n),
      n.type,
      n.dtype,
      n.conf,
      n.min,
      n.max,
      n.status,
      termList(n)
        .map((t) => t.k + t.text)
        .join("~"),
      issues ? issues.map((i) => i.sev + i.text).join("~") : "",
      id === sel,
      path.has(id),
      isHit(n),
      isOpen(n),
      n.children ? n.children.length : 0,
      renaming && renaming.id === id ? renaming.where : "",
      id === (sel || L.order[0]),
      ui.lang,
      multi.has(id),
      n.choice,
      diffKey(id),
      refKey(n),
      hkKey(n),
    ].join("|");
    if (d._sig === sig) return;
    d._sig = sig;
    d.className =
      "node " +
      n.type +
      refCls(n) +
      (n.id === sel ? " sel" : "") +
      (multi.has(n.id) ? " msel" : "") +
      (path.has(n.id) ? " onpath" : "") +
      (isHit(n) ? " hit" : "") +
      (n.status === "deprecated" ? " dep" : "") +
      (entering ? " enter" : "") +
      (issues && issues.length ? " has-iss" : "") +
      (DIFF && DIFF.res.has(id) ? " has-df" : "") +
      (termKinds(n).length ? " has-term" : "") +
      hkCls(n);
    d.style.transform = `translate(${x}px, ${y}px)`;
    d.setAttribute("aria-level", inf.d + 1);
    d.setAttribute("aria-selected", n.id === sel);
    d.setAttribute("aria-label", `${nm(n)}: ${summary(n)}`);
    if (n.type === "group") d.setAttribute("aria-expanded", !!isOpen(n));
    else d.removeAttribute("aria-expanded");
    d.tabIndex = n.id === (sel || L.order[0]) ? 0 : -1;
    // Verbindungslinie zum Elternobjekt (bleibt bestehen, damit sie beim Auf-/Zuklappen mitgleitet)
    if (p) {
      const h = (inf.row - p.row) * ROW - SH / 2;
      d._conn.hidden = false;
      d._conn.style.height = h + "px";
      d._conn.style.top = SH / 2 - h + "px";
    } else d._conn.hidden = true;
    const nb = d._nb;
    nb.replaceChildren();
    const sh = shapeOf(n);
    if (n.status === "new" || n.status === "pending" || n.status === "final") sh.append(el("span", "stb " + n.status));
    if (issues && issues.length) sh.append(el("span", "iss " + (issues.some((i) => i.sev === "err") ? "err" : "warn")));
    const df = DIFF && DIFF.res.get(id);
    if (df) sh.append(el("span", "dfb " + df.art, df.art === "neu" ? "+" : df.art === "geaendert" ? "✎" : "↕"));
    nb.append(sh);
    if (n.type === "group" && n.children.length) {
      const t = el("button", "tog " + (isOpen(n) ? "open" : "closed"), isOpen(n) ? "" : String(n.children.length));
      t.title = isOpen(n) ? "Zuklappen" : `${n.children.length} Unterelemente aufklappen`;
      t.tabIndex = -1;
      t.addEventListener("pointerdown", (e) => e.stopPropagation());
      t.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleOpen(id);
      });
      nb.append(t);
    }
    const lab = el("div", "lab");
    if (renaming && renaming.id === n.id && renaming.where === "canvas") lab.append(renameInput(n));
    else lab.append(el("span", "nm", nm(n)));
    const hb = hkBadge(n);
    if (hb) lab.append(hb);
    const kinds = termKinds(n);
    if (kinds.length) {
      const dots = el("span", "dots");
      kinds.forEach((k) => {
        const b = tdot(k, false, "button");
        b.tabIndex = -1;
        b.setAttribute("aria-label", TERM[k].label + " – Details");
        b.addEventListener("pointerdown", (e) => e.stopPropagation());
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          openTerm(id, k);
        });
        dots.append(b);
      });
      lab.append(dots);
    }
    nb.append(lab);
    d.style.width = nodeW(n) + "px";
  }
  const refKey = (n) => {
    if (!REF) return "";
    const r = refState(n);
    return r ? r.st : "";
  };
  const refCls = (n) => {
    const k = refKey(n);
    return k ? " rf rf-" + k : "";
  };
  const diffKey = (id) => {
    const df = DIFF && DIFF.res.get(id);
    return df ? df.art + ":" + df.felder.join(",") + (df.moved ? ":m" : "") : "";
  };
  const diffText = (df) =>
    DIFF_ART[df.art] +
    (df.felder.length ? ": " + df.felder.map((k) => FIELD_LABEL[k]).join(", ") : "") +
    (df.moved && df.art === "geaendert" ? " · verschoben" : "");
  // Handler suchen den Knoten über die ID (nach Rückgängig sind es neue Objekte, unveränderte Knoten werden aber nicht neu aufgebaut)
  function toggleOpen(id) {
    const f = find(id);
    if (f && f.node.type === "group") {
      setOpen(f.node, !isOpen(f.node));
      save();
      render();
    }
  }
  function renameInput(n) {
    const inp = el("input", "rename");
    inp.value = n.name[ui.lang] || "";
    inp.setAttribute("aria-label", "Name");
    const where = renaming.where;
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      const v = inp.value.trim();
      renaming = null;
      if (ok && v !== (n.name[ui.lang] || ""))
        change(() => {
          n.name[ui.lang] = v;
        });
      else render();
      focusSel(where);
    };
    inp.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") finish(true);
      if (e.key === "Escape") finish(false);
    });
    inp.addEventListener("blur", () => finish(true));
    inp.addEventListener("pointerdown", (e) => e.stopPropagation());
    setTimeout(() => {
      inp.focus();
      inp.select();
    }, 0);
    return inp;
  }
  function startRename(id, where) {
    sel = id;
    pop = null;
    renaming = { id, where: where || "canvas" };
    render();
  }
  function selList() {
    return multi.size > 1 ? [...multi] : sel ? [sel] : [];
  }
  // oberste gewählte Knoten in Modellreihenfolge (Unterelemente gewählter Gruppen zählen nicht extra)
  function topSel() {
    const ids = new Set(selList()),
      out = [];
    const walk = (l, anc) =>
      l.forEach((n) => {
        const x = ids.has(n.id);
        if (x && !anc) out.push(n.id);
        walk(n.children || [], anc || x);
      });
    walk(model.nodes, false);
    return out;
  }
  function selectRange(a, b) {
    const o = L.order,
      i = o.indexOf(a),
      j = o.indexOf(b);
    if (i < 0 || j < 0) return;
    multi = new Set(o.slice(Math.min(i, j), Math.max(i, j) + 1));
    if (multi.size < 2) multi.clear();
    sel = b;
    pop = null;
  }
  function clickNode(id, withPop, where) {
    if (renaming) return;
    const mods = lastMods;
    lastMods = {};
    if (mods.ctrl) {
      // Strg/Cmd: einzeln hinzufügen oder entfernen
      if (!multi.size && sel) multi.add(sel);
      if (multi.has(id)) multi.delete(id);
      else multi.add(id);
      sel = multi.has(id) ? id : [...multi].pop() || null;
      if (multi.size < 2) multi.clear();
      anchor = id;
      pop = null;
      render();
      focusSel(where);
      return;
    }
    if (mods.shift && (anchor || sel)) {
      selectRange(anchor || sel, id);
      render();
      focusSel(where);
      return;
    }
    multi.clear();
    anchor = id;
    const now = Date.now();
    if (lastClick.id === id && lastClick.where === where && now - lastClick.t < 400) {
      lastClick = {};
      return startRename(id, where);
    } // Doppelklick
    lastClick = { id, t: now, where };
    const again = sel === id && pop === id;
    sel = id;
    pop = withPop && ui.quick && !again ? id : null;
    render();
    focusSel(where);
    if (where === "list") {
      centerOn(id);
      ping(id);
    } else scrollListTo(id);
  }
  function focusSel(where) {
    const host = where === "list" ? treeEl : stage;
    const r = sel && host.querySelector(`[data-id="${sel}"]`);
    if (r) r.focus({ preventScroll: true });
  }
  function scrollListTo(id) {
    if (!ui.list) return;
    const r = treeEl.querySelector(`[data-id="${id}"]`);
    if (r) r.scrollIntoView({ block: "nearest" });
  }
  function ping(id) {
    const d = nodeEls.get(id);
    if (!d) return;
    d.classList.remove("ping");
    void d.offsetWidth;
    d.classList.add("ping");
    setTimeout(() => d.classList.remove("ping"), 2100);
  }
  // Bildschirmposition eines Knotens aus dem Layout (nicht aus dem DOM – Knoten gleiten evtl. gerade)
  function screenOf(id) {
    const inf = L.info.get(id);
    if (!inf) return null;
    const p = posOf(inf);
    return { x: ui.panX + p.x * ui.zoom, y: ui.panY + p.y * ui.zoom, inf };
  }
  // Gleiten (Schwenken zur Auswahl) – wird abgebrochen, sobald man selbst verschiebt oder zoomt
  function glide() {
    pan.classList.add("glide");
    stage.classList.add("glide");
    grid.classList.add("glide");
    applyView();
    clearTimeout(glide.t);
    glide.t = setTimeout(stopGlide, 520);
    save();
  }
  function stopGlide() {
    clearTimeout(glide.t);
    pan.classList.remove("glide");
    stage.classList.remove("glide");
    grid.classList.remove("glide");
  }
  function centerOn(id) {
    const s = screenOf(id);
    if (!s) return;
    ui.panX += view.w * 0.3 - s.x;
    ui.panY += view.h * 0.42 - s.y;
    glide();
  }
  function ensureVisible(id) {
    const s = screenOf(id);
    if (!s) return;
    const m = 60;
    let dx = 0,
      dy = 0;
    if (s.x < m) dx = m - s.x;
    else if (s.x + 260 > view.w - m) dx = view.w - m - s.x - 260;
    if (s.y < m) dy = m - s.y;
    else if (s.y + SH * ui.zoom > view.h - m) dy = view.h - m - s.y - SH * ui.zoom;
    if (dx || dy) {
      ui.panX += dx;
      ui.panY += dy;
      glide();
    }
  }
  function reveal(id) {
    let x = find(id);
    while (x && x.parent) {
      setOpen(x.parent, true);
      x = find(x.parent.id);
    }
    sel = id;
    pop = null;
    render();
    centerOn(id);
    ping(id);
    scrollListTo(id);
    focusSel("canvas");
  }

  // Verschieben und Zoomen – nur Transformationen (kein Neuzeichnen der Fläche je Bild)
  const grid = el("div", "grid");
  grid.setAttribute("aria-hidden", "true");
  canvas.prepend(grid);
  let lastTile = 0,
    lastZoomTxt = "",
    lastZoom = 0;
  function applyView() {
    // Verschieben ändert nur die äußere, dauerhaft eigene Grafikebene (kein Neuzeichnen); Zoom skaliert die innere (bleibt scharf)
    pan.style.transform = `translate(${ui.panX}px, ${ui.panY}px)`;
    if (ui.zoom !== lastZoom) {
      stage.style.transform = `scale(${ui.zoom})`;
      lastZoom = ui.zoom;
    }
    const t = 22 * ui.zoom,
      mod = (v) => ((v % t) + t) % t;
    if (t !== lastTile) {
      grid.style.backgroundSize = `${t}px ${t}px`;
      lastTile = t;
    }
    grid.style.transform = `translate(${mod(ui.panX) - t}px, ${mod(ui.panY) - t}px)`;
    const zt = Math.round(ui.zoom * 100) + " %";
    if (zt !== lastZoomTxt) {
      $("#z-val").textContent = zt;
      lastZoomTxt = zt;
    }
    positionPop();
    scheduleCull();
  }
  function zoomAt(cx, cy, f) {
    stopGlide();
    const nz = clamp(ui.zoom * f, 0.3, 2),
      wx = (cx - ui.panX) / ui.zoom,
      wy = (cy - ui.panY) / ui.zoom;
    ui.zoom = nz;
    ui.panX = cx - wx * nz;
    ui.panY = cy - wy * nz;
    applyView();
    save();
  }
  function zoomCenter(f) {
    zoomAt(view.w / 2, view.h / 2, f);
  }
  function fit() {
    const w = lastBounds.w + 80,
      h = lastBounds.h + 80;
    ui.zoom = clamp(Math.min((view.w - 20) / w, (view.h - 20) / h), 0.3, 1.2);
    ui.panX = Math.max(40, (view.w - lastBounds.w * ui.zoom) / 2);
    ui.panY = Math.max(60, (view.h - lastBounds.h * ui.zoom) / 2);
    glide();
  }
  // Größe der Fläche merken statt bei jeder Bewegung abzufragen
  function measureView() {
    const r = canvas.getBoundingClientRect();
    Object.assign(view, { w: r.width, h: r.height, left: r.left, top: r.top });
  }
  new ResizeObserver(() => {
    measureView();
    scheduleCull();
    positionPop();
  }).observe(canvas);
  window.addEventListener("scroll", measureView, true);
  measureView();
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    if (e.target.closest(".node,.overlay")) return;
    stopGlide();
    const sx = e.clientX,
      sy = e.clientY,
      px = ui.panX,
      py = ui.panY;
    let moved = false;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* kein echter Zeiger */
    }
    const mv = (ev) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        moved = true;
        canvas.classList.add("panning");
      }
      ui.panX = px + ev.clientX - sx;
      ui.panY = py + ev.clientY - sy;
      applyView();
    };
    const up = () => {
      canvas.removeEventListener("pointermove", mv);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.classList.remove("panning");
      if (moved) save();
      else if (sel || pop || multi.size) {
        sel = null;
        pop = null;
        multi.clear();
        render();
      }
    };
    canvas.addEventListener("pointermove", mv);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
  });
  // Mausrad: zur Mausposition zoomen · Umschalt + Mausrad: verschieben
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (e.target.closest(".pop,.legend")) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.h : 1;
      if (e.shiftKey) {
        stopGlide();
        ui.panX -= e.deltaX * unit;
        ui.panY -= e.deltaY * unit;
        applyView();
        save();
        return;
      }
      const dy = clamp(e.deltaY * unit, -120, 120),
        r = canvas.getBoundingClientRect(); // Lage frisch lesen (Leisten können sich verschoben haben)
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)));
    },
    { passive: false },
  );
  $$(".overlay").forEach((o) => o.addEventListener("pointerdown", (e) => e.stopPropagation()));
  $("#z-in").addEventListener("click", () => zoomCenter(1.2));
  $("#z-out").addEventListener("click", () => zoomCenter(1 / 1.2));
  $("#z-val").addEventListener("click", () => zoomCenter(1 / ui.zoom));
  $("#z-fit").addEventListener("click", fit);
  $("#z-leg").addEventListener("click", () => {
    ui.legend = !ui.legend;
    save();
    renderChrome();
  });
  $("#note-x").addEventListener("click", () => {
    ui.note = false;
    save();
    renderChrome();
  });

  // Legende: dieselben Formen wie auf der Fläche
  (function buildLegend() {
    const lg = $("#legend"),
      ALL = "struktur terminologie pruefung aenderungen eu";
    let grp = lg;
    const group = (title, modes) => {
      grp = el("div", "lg-grp");
      grp.dataset.vm = modes;
      grp.append(el("h5", null, title));
      lg.append(grp);
    };
    const row = (vis, text) => {
      const r = el("div", "lg"),
        a = el("span");
      a.append(vis);
      r.append(a, el("span", null, text));
      grp.append(r);
    };
    const head = el("div", "pop-h");
    head.append(el("b", null, "Formen und Farben"));
    const x = el("button", "x", "✕");
    x.title = "Schließen";
    x.addEventListener("click", () => {
      ui.legend = false;
      save();
      renderChrome();
    });
    head.append(x);
    lg.append(head, el("div", "note", "Gezeigt wird, was die gewählte Ansicht markiert (oben auf der Fläche umschaltbar)."));
    group("Form", ALL);
    row(makeShape({ group: true }), "Gruppe");
    row(makeShape({ group: true, choice: true }), "Auswahl – aus den Unterelementen wählen (ART-DECOR®: „…-Auswahl“)");
    row(makeShape({ dtype: "code" }), "Element – das Symbol zeigt den Datentyp (hier Kode)");
    row(makeShape({}), "Element ohne Datentyp – anklicken und Typ wählen");
    group("Füllung = Konformanz · Stapel = mehrfach", ALL);
    row(makeShape({ dtype: "text", conf: "R" }), "gefüllt: erforderlich (R)");
    row(makeShape({ dtype: "text", conf: "M" }), "Doppelring: Pflicht (M)");
    row(makeShape({ dtype: "text", conf: "O" }), "hell: optional (O)");
    row(makeShape({ dtype: "text", conf: "C" }), "gestrichelt: bedingt (C)");
    row(makeShape({ dtype: "text", conf: "NP" }), "durchgestrichen: nicht erlaubt (NP)");
    row(makeShape({ dtype: "date", conf: "O", multi: true }), "gestapelt: mehrfach möglich (max > 1, z. B. 0..*)");
    const st = (cls) => {
      const s2 = makeShape({ dtype: "text" });
      s2.append(el("span", cls));
      return s2;
    };
    group("Status", "struktur");
    row(st("stb final"), "links oben: grün final · blau neu · lila in Prüfung (Entwurf ohne Punkt)");
    group("Terminologie und FHIR", "terminologie");
    ["vs", "fv", "ta", "fhir"].forEach((k) => row(tdot(k, true), TERM[k].label));
    group("Herkunft", "herkunft");
    const hkl = (cls, t) => {
      const x2 = el("span", "lg-hk " + cls, "Name");
      row(x2, t);
    };
    hkl("hk-eu hk-gleich", "gefüllt: 1:1 übernommen (EU Referenzmodell · AD ART-DECOR® · ↧ geerbt · B Baustein)");
    hkl("hk-eu hk-veraendert", "nur Rand mit ✎: aus der Quelle, aber verändert");
    hkl("hk-eigen", "neutral: eigenes Element · ● Inhalt verändert");
    group("Vorgaben", "terminologie eu");
    row(tdot("obl", true), "Obligation: wer muss befüllen, anzeigen, verarbeiten");
    row(tdot("cs", true), "vorgesehene Codesysteme");
    row(el("span", "lg-dim", "Name"), "blass: Element ohne Terminologie");
    group("Prüfung", ALL);
    row(st("iss err"), "rechts oben: rot Fehler · gelb Warnung");
    group("Änderungen", "aenderungen");
    const dfs = (a2, t) => {
      const x2 = makeShape({ dtype: "text" });
      x2.append(el("span", "dfb " + a2, t));
      return x2;
    };
    row(dfs("neu", "+"), "neu · ✎ geändert · ↕ verschoben; unverändert blass");
    group("Referenz-Abgleich (Strich am Namen)", "eu");
    [
      ["deckungsgleich", "deckungsgleich"],
      ["enger", "enger (z. B. 0..1 → 1..1)"],
      ["weiter", "weiter"],
      ["ungenau", "ungenau / anderer Datentyp"],
      ["zusatz", "zusätzlich – kein Gegenstück"],
    ].forEach(([k, t]) => row(el("span", "lg-rf rf-" + k, "Name"), t));
  })();

  // ---------- Schnellmenü ----------
  let popSize = { w: 0, h: 0 };
  function renderPop() {
    popEl.replaceChildren();
    popEl.hidden = true;
    popSize = { w: 0, h: 0 };
    if (!pop) return;
    const s = find(pop);
    if (!s || !L.info.has(pop)) {
      pop = null;
      return;
    }
    const n = s.node;
    const head = el("div", "pop-h");
    const x = el("button", "x", "✕");
    x.title = "Schließen (Esc)";
    x.addEventListener("click", () => {
      pop = null;
      renderPop();
      focusSel("canvas");
    });
    head.append(shapeOf(n, true), el("b", null, nm(n)), x);
    popEl.append(head, el("div", "pop-sum", summary(n)));
    const tl = termList(n);
    if (tl.length) {
      const box = el("div", "pop-terms");
      tl.forEach((t) => {
        const r = el("div");
        r.append(tdot(t.k), el("span", null, t.text));
        r.title = TERM[t.k].label;
        box.append(r);
      });
      popEl.append(box);
    }
    const chips = (title, items) => {
      popEl.append(el("h5", null, title));
      const w = el("div", "qcs");
      items.forEach((i) => w.append(i));
      popEl.append(w);
    };
    const qc = (label, pressed, fn, cls) => {
      const b = el("button", "qc" + (cls ? " " + cls : ""));
      if (typeof label === "string") b.textContent = label;
      else b.append(...label);
      b.setAttribute("aria-pressed", !!pressed);
      b.addEventListener("click", fn);
      return b;
    };
    if (n.type === "item") {
      const list = QUICK_DT.map((t) =>
        qc(DT[t], n.dtype === t, () =>
          change(() => {
            n.dtype = t;
          }),
        ),
      );
      const more = el("select");
      more.setAttribute("aria-label", "weitere Datentypen");
      more.append(new Option("weitere …", ""));
      Object.keys(DT)
        .filter((t) => !QUICK_DT.includes(t))
        .forEach((t) => {
          const o = new Option(DT[t], t);
          o.selected = n.dtype === t;
          more.append(o);
        });
      more.addEventListener("change", () => {
        if (more.value)
          change(() => {
            n.dtype = more.value;
          });
      });
      list.push(more);
      chips("Datentyp", list);
    }
    chips(
      "Kardinalität",
      CARD_PRESETS.map(([a, b]) => qc(`${a}..${b}`, n.min === a && n.max === b, () => setCard(n, a, b))),
    );
    if (n.type === "group")
      chips("Art", [
        qc([makeShape({ group: true, small: true }), "Gruppe"], !n.choice, () =>
          change(() => {
            n.choice = false;
          }),
        ),
        qc([makeShape({ group: true, choice: true, small: true }), "Auswahl"], n.choice, () =>
          change(() => {
            n.choice = true;
          }),
        ),
      ]);
    if (n.conf === "C")
      chips("Bedingung", [
        qc(condSentence(n) ? "✓ Bedingung bearbeiten" : "+ Bedingung festlegen", false, () => {
          pop = null;
          focusSection = "cond";
          if (!n.condition)
            change(() => {
              n.condition = { rules: [{ ref: "", op: "present", value: "", then: "R" }], otherwise: "O", text: "" };
            });
          else render();
        }),
      ]);
    if (n.type === "group")
      chips("Hinzufügen", [
        qc([makeShape({ small: true }), "Element"], false, () => addChild(n, "item")),
        qc([makeShape({ group: true, small: true }), "Gruppe"], false, () => addChild(n, "group")),
      ]);
    const kinds = n.type === "group" ? ["ta", "fhir", "obl"] : ["vs", "fv", "ta", "fhir", "obl", "cs"];
    chips(
      "Terminologie, FHIR & Vorgaben",
      kinds.map((k) => {
        const has = k === "vs" ? !!n.vs : k === "fv" ? !!n.fixed : k === "ta" ? n.ta.length > 0 : k === "obl" ? !!n.obl : k === "cs" ? !!n.cs : n.fhir != null;
        const lbl = TERM[k].label.replace("Terminologie-", "");
        return qc(
          [tdot(k), (has && k !== "ta" ? "✓ " : "+ ") + lbl],
          false,
          () => {
            if (has && k !== "ta") openTerm(n.id, k);
            else addTerm(k, n.id);
          },
          has ? "done" : "",
        );
      }),
    );
    const f = el("div", "pop-f");
    const rn = el("button", null, "Umbenennen (F2)");
    rn.addEventListener("click", () => startRename(n.id, "canvas"));
    const sb = el("button", null, "★ Als Baustein");
    sb.title = "Als eigenen Baustein speichern (mit allen Unterelementen)";
    sb.addEventListener("click", () => saveAsBlock(n.id));
    const all = el("button", null, "Alle Eigenschaften →");
    all.addEventListener("click", () => {
      pop = null;
      focusSection = "allg";
      render();
    });
    f.append(rn, sb, all);
    popEl.append(f);
    popEl.hidden = false;
    positionPop();
  }
  function positionPop() {
    if (popEl.hidden || !pop) return;
    const s = screenOf(pop);
    if (!s) {
      popEl.hidden = true;
      return;
    }
    if (!popSize.w) popSize = { w: popEl.offsetWidth, h: popEl.offsetHeight };
    const pw = popSize.w,
      ph = popSize.h;
    const left = clamp(s.x + 34 * ui.zoom, 8, Math.max(8, view.w - pw - 8));
    let top = s.y + (SH + 10) * ui.zoom;
    if (top + ph > view.h - 8) top = Math.max(8, s.y - ph - 10);
    popEl.style.left = left + "px";
    popEl.style.top = top + "px";
  }

  // ---------- Bearbeiten ----------
  function setCard(n, a, b) {
    change(() => {
      n.min = a;
      n.max = b;
      if (a > 0 && n.conf === "O") n.conf = "R";
      if (a === 0 && (n.conf === "R" || n.conf === "M")) n.conf = "O";
    });
  }
  function addChild(parent, type) {
    change(() => {
      const c = type === "group" ? G("Neue Gruppe", 0, 1, [], { open: true }) : I("Neues Element", null, 0, 1);
      parent.children.push(c);
      setOpen(parent, true);
      sel = c.id;
      pop = type === "item" && ui.quick ? c.id : null;
    });
    ensureVisible(sel);
  }
  function insertNear(node) {
    change(() => {
      const s = sel && find(sel);
      if (!s) model.nodes.push(node);
      else if (s.node.type === "group") {
        s.node.children.push(node);
        setOpen(s.node, true);
      } else s.list.splice(s.list.indexOf(s.node) + 1, 0, node);
      sel = node.id;
      pop = node.type === "item" && !node.dtype && ui.quick ? node.id : null;
    });
    ensureVisible(sel);
  }
  function clone(n) {
    const c = JSON.parse(JSON.stringify(n));
    const re = (x) => {
      x.id = nid();
      delete x.ad;
      (x.children || []).forEach(re);
    };
    re(c);
    return c;
  }
  function duplicate(id) {
    change(() => {
      const s = find(id);
      const c = clone(s.node);
      c.name.de = (c.name.de || "") + " (Kopie)";
      s.list.splice(s.list.indexOf(s.node) + 1, 0, c);
      sel = c.id;
      pop = null;
    });
  }
  async function remove(id) {
    const s = find(id);
    if (!s) return;
    const k = allNodes([s.node]).length - 1;
    if (
      k > 0 &&
      !(await ask({
        title: "Mit Unterelementen löschen?",
        text: `„${s.node.name.de || "(ohne Namen)"}“ enthält ${k} Unterelement(e), die mitgelöscht werden.`,
        note: UNDO_NOTE,
        ok: "Löschen",
        danger: true,
      }))
    )
      return;
    change(() => {
      s.list.splice(s.list.indexOf(s.node), 1);
      sel = s.parent ? s.parent.id : null;
      pop = null;
    });
    toast(`„${s.node.name.de || "ohne Namen"}“ gelöscht`, "Rückgängig", undo);
  }
  async function removeMany(ids) {
    const total = ids.reduce((k, id) => {
      const f = find(id);
      return k + (f ? allNodes([f.node]).length : 0);
    }, 0);
    if (
      !(await ask({
        title: `${ids.length} Objekte löschen?`,
        text: total > ids.length ? `Mit Unterelementen werden ${total} Knoten gelöscht.` : "",
        note: UNDO_NOTE,
        ok: "Löschen",
        danger: true,
      }))
    )
      return;
    change(() => {
      ids.forEach((id) => {
        const f = find(id);
        if (f) f.list.splice(f.list.indexOf(f.node), 1);
      });
      sel = null;
      multi.clear();
      pop = null;
    });
    toast(`${ids.length} Objekte gelöscht`, "Rückgängig", undo);
  }
  function duplicateMany(ids) {
    change(() => {
      const fresh = ids.map((id) => {
        const f = find(id);
        const c = clone(f.node);
        c.name.de = (c.name.de || "") + " (Kopie)";
        f.list.splice(f.list.indexOf(f.node) + 1, 0, c);
        return c.id;
      });
      multi = new Set(fresh);
      sel = fresh[0];
      pop = null;
    });
  }
  function groupMany(ids) {
    if (!ids.length) return;
    let gid = null;
    change(() => {
      const first = find(ids[0]),
        g = G("Neue Gruppe", 0, 1, [], { open: true });
      first.list.splice(first.list.indexOf(first.node), 0, g);
      ids.forEach((id) => {
        const f = find(id);
        f.list.splice(f.list.indexOf(f.node), 1);
        g.children.push(f.node);
      });
      gid = g.id;
      sel = g.id;
      multi.clear();
      pop = null;
      renaming = { id: g.id, where: "canvas" };
    });
    ensureVisible(gid);
  }
  function selectAll() {
    if (!L.order.length) return;
    multi = new Set(L.order);
    if (multi.size < 2) multi.clear();
    sel = L.order[0];
    anchor = sel;
    pop = null;
    render();
    toast(`${L.order.length} sichtbare Objekte ausgewählt`);
  }

  // ---------- Kopieren, Ausschneiden, Einfügen (auch zwischen Modellen und als Text) ----------
  const CLIP_MIME = "application/x-ad-mod+json";
  let internalClip = null;
  const editingText = () => {
    const a = document.activeElement;
    return !!(a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable)) || !!document.querySelector("dialog[open]") || cmdkOpen();
  };
  function outlineText(nodes) {
    const lines = [];
    const w = (n, dd) => {
      lines.push("  ".repeat(dd) + (n.name.de || "") + ` [${n.min}..${n.max}]` + (n.type === "item" && n.dtype ? ` (${DT[n.dtype]})` : ""));
      (n.children || []).forEach((c) => w(c, dd + 1));
    };
    nodes.forEach((n) => w(n, 0));
    return lines.join("\n");
  }
  function onCopy(e, cut) {
    if (editingText() || String(window.getSelection() || "")) return; // normales Text-Kopieren
    const ids = topSel();
    if (!ids.length) return;
    const nodes = ids.map((id) => stripIds(find(id).node, cut)),
      clip = { format: ADM.schema.CLIPBOARD_FORMAT, nodes, cut: !!cut };
    internalClip = clip;
    e.clipboardData.setData("text/plain", outlineText(nodes)); // lesbar in Word, E-Mail …
    e.clipboardData.setData(CLIP_MIME, JSON.stringify(clip)); // vollständig für AD-Mod
    e.preventDefault();
    const k = nodes.reduce((a, n) => a + allNodes([n]).length, 0);
    if (cut) {
      change(() => {
        ids.forEach((id) => {
          const f = find(id);
          if (f) f.list.splice(f.list.indexOf(f.node), 1);
        });
        sel = null;
        multi.clear();
        pop = null;
      });
      toast(`${k} Knoten ausgeschnitten – mit Strg+V einfügen`);
    } else toast(`${k} Knoten kopiert – Strg+V fügt ein, auch in einem anderen Modell`);
  }
  // Text als Struktur: je Zeile ein Knoten, Einrückung = Ebene, optional [min..max] und (Datentyp)
  const parseOutline = (txt) => ADM.outline.parse(txt);
  function pasteNodes(raw, how, keepAd) {
    if (readOnly) return roToast();
    const chk0 = ADM.schema.nodeList(raw);
    if (!chk0.ok)
      return problems("Nicht eingefügt", "Der Inhalt der Zwischenablage lässt sich nicht als AD-Mod-Knoten lesen. Das Modell ist unverändert.", chk0.errors);
    raw = chk0.nodes;
    // Ausgeschnittenes behält seinen ART-DECOR®-Bezug (= verschoben), solange es nicht schon im Modell steckt
    const present = new Set(
      allNodes(model.nodes)
        .filter((n) => n.ad)
        .map((n) => n.ad.id),
    );
    const nodes = raw.map((n) => {
      const c = stripIds(n, keepAd);
      const chk = (x) => {
        if (x.ad && present.has(x.ad.id)) delete x.ad;
        (x.children || []).forEach(chk);
      };
      chk(c);
      return normalize(c);
    });
    change(() => {
      const f = sel && find(sel);
      if (!f) model.nodes.push(...nodes);
      else if (f.node.type === "group") {
        f.node.children.push(...nodes);
        setOpen(f.node, true);
      } else f.list.splice(f.list.indexOf(f.node) + 1, 0, ...nodes);
      sel = nodes[0].id;
      multi = nodes.length > 1 ? new Set(nodes.map((n) => n.id)) : new Set();
      pop = null;
    });
    ensureVisible(sel);
    scrollListTo(sel);
    const k = nodes.reduce((a, n) => a + allNodes([n]).length, 0);
    toast(how === "text" ? `${k} Knoten aus Text angelegt` : `${k} Knoten eingefügt`, "Rückgängig", undo);
  }
  function onPaste(e) {
    if (editingText()) return;
    const raw = e.clipboardData ? e.clipboardData.getData(CLIP_MIME) : "",
      txt = e.clipboardData ? e.clipboardData.getData("text/plain") : "";
    let nodes = null,
      how = "";
    const tryJson = (x) => {
      try {
        const c = JSON.parse(x);
        return c && Array.isArray(c.nodes) ? c.nodes : null;
      } catch (err) {
        return null;
      }
    };
    if (raw) nodes = tryJson(raw);
    if (!nodes && txt.trim().startsWith("{")) nodes = tryJson(txt.trim());
    if (!nodes && txt.trim()) {
      nodes = parseOutline(txt);
      how = "text";
    }
    let keepAd = false;
    if (raw) {
      try {
        keepAd = !!JSON.parse(raw).cut;
      } catch (err) {
        keepAd = false;
      }
    }
    if (!nodes && internalClip) {
      nodes = internalClip.nodes;
      keepAd = !!internalClip.cut;
    }
    if (!nodes || !nodes.length) return;
    e.preventDefault();
    pasteNodes(nodes, how, keepAd);
    if (internalClip) internalClip.cut = false;
  }
  document.addEventListener("copy", (e) => onCopy(e, false));
  document.addEventListener("cut", (e) => onCopy(e, true));
  document.addEventListener("paste", onPaste);

  const termAllowed = (term, n) => (term === "vs" || term === "fv" || term === "cs" ? n.type === "item" : true);
  async function addTerm(kind, id) {
    const s = find(id);
    if (!s) return;
    const n = s.node;
    if (!termAllowed(kind, n)) return toast(`${TERM[kind].label} nur an Elementen – Gruppen bekommen eine Assoziation, ein FHIR-Mapping oder eine Obligation.`);
    if (kind === "vs" && n.vs) return openTerm(id, "vs");
    if (kind === "fv" && n.fixed) {
      sel = id;
      pop = null;
      focusSection = "fv";
      render();
      return toast("Das Element hat schon einen festen Wert.");
    }
    if (kind === "fhir" && n.fhir != null) {
      sel = id;
      pop = null;
      focusSection = "fhir";
      render();
      return;
    }
    if ((kind === "obl" && n.obl) || (kind === "cs" && n.cs)) {
      sel = id;
      pop = null;
      focusSection = kind;
      render();
      return;
    }
    if (
      kind === "cs" &&
      n.dtype &&
      !CODED.has(n.dtype) &&
      !(await ask({
        title: "Datentyp auf „Kode“ umstellen?",
        text: `„${n.name.de}“ hat den Datentyp „${DT[n.dtype]}“. Codesysteme gibt es nur bei kodierten Elementen – der Datentyp wird auf „Kode“ gesetzt.`,
        note: UNDO_NOTE,
        ok: "Umstellen",
      }))
    )
      return;
    if (
      kind === "vs" &&
      n.dtype &&
      !CODED.has(n.dtype) &&
      !(await ask({
        title: "Datentyp auf „Kode“ umstellen?",
        text: `„${n.name.de}“ hat den Datentyp „${DT[n.dtype]}“. Ein ValueSet gibt es nur bei kodierten Elementen – der Datentyp wird beim Anlegen auf „Kode“ gesetzt.`,
        ok: "Umstellen und ValueSet anlegen",
      }))
    )
      return;
    if (kind === "vs") {
      sel = id;
      pop = null;
      render();
      return openVsDialog(id, newVs(n));
    } // wird erst mit „ValueSet anlegen“ übernommen
    let note = "";
    change(() => {
      if (kind === "fv") {
        if (!n.dtype) {
          n.dtype = "code";
          note = " – Datentyp auf „Kode“ gesetzt";
        }
        n.fixed = newFixed();
      }
      if (kind === "ta") n.ta.push({ code: "", system: "", display: "" });
      if (kind === "fhir") n.fhir = "";
      if (kind === "obl") {
        const eu = euObl(n);
        n.obl = eu || { prod: "", disp: "", proc: "", src: "" };
        if (eu) note = " – aus dem Referenzmodell vorbelegt";
      }
      if (kind === "cs") {
        if (!CODED.has(n.dtype)) {
          n.dtype = "code";
          note = " – Datentyp auf „Kode“ gesetzt";
        }
        const eu = euCs(n);
        n.cs = eu || [];
        if (eu && eu.length) note += " – EU-Empfehlung übernommen";
      }
      sel = id;
      pop = null;
      focusSection = kind;
    });
    toast(`${TERM[kind].label} an „${n.name.de || "ohne Namen"}“ angehängt${note}`);
  }

  // Codesystem-Auswahl: SNOMED CT, LOINC, Ad-hoc – oder OID/URL von Hand (z. B. FHIR-Codesysteme)
  function csPicker(val, set, opts) {
    const o = opts || {},
      wrap = el("div", "csp");
    const known = CS_QUICK.concat(o.noAdhoc ? [] : [{ oid: AD_HOC, name: "Ad-hoc (projekteigen, wird beim Import angelegt)" }]);
    let cur = val || "";
    const draw = (mode) => {
      wrap.replaceChildren();
      if (mode === "list") {
        const s = el("select");
        s.setAttribute("aria-label", o.label || "Codesystem");
        s.append(new Option("– Codesystem wählen –", ""));
        known.forEach((k) => s.append(new Option(k.oid === AD_HOC ? k.name : `${k.name} · ${k.oid}`, k.oid)));
        s.append(new Option("Andere: OID oder URL eingeben …", "__other"));
        s.value = known.some((k) => k.oid === cur) ? cur : "";
        s.addEventListener("change", () => {
          if (s.value === "__other") {
            draw("input");
            wrap.querySelector("input").focus();
            return;
          }
          cur = s.value;
          set(cur);
        });
        wrap.append(s);
      } else {
        const i = el("input");
        i.value = known.some((k) => k.oid === cur) ? "" : cur;
        i.placeholder = "OID oder URL, z. B. 2.16.840.1.113883.4.642.… oder http://…";
        i.setAttribute("aria-label", o.label || "Codesystem (OID oder URL)");
        const mark = () => {
          i.classList.toggle("bad", !!i.value.trim() && !csValid(i.value.trim()));
          i.title = i.value.trim() ? (csValid(i.value.trim()) ? csName(i.value.trim()) : "keine gültige OID oder URL") : "";
        };
        i.addEventListener("input", () => {
          cur = i.value.trim();
          mark();
          set(cur);
        });
        mark();
        const back = el("button", "csp-list", "▾");
        back.type = "button";
        back.title = "Liste: SNOMED CT, LOINC, Ad-hoc";
        back.addEventListener("click", () => draw("list"));
        wrap.append(i, back);
      }
    };
    draw(!cur || known.some((k) => k.oid === cur) ? "list" : "input");
    return wrap;
  }
  let lastSnapAt = 0;
  const burstSnap = () => {
    const t = Date.now();
    if (t - lastSnapAt > 1500) snapshot();
    lastSnapAt = t;
  };
  const propSet = (apply) => (v) => {
    burstSnap();
    apply(v);
    save();
    renderLight();
  };

  // ---------- ValueSet-Editor (komplettes ValueSet: Kopfdaten, Konzepte, ganze Codesysteme – oder Verweis auf ein bestehendes) ----------
  function openTerm(id, k) {
    if (k === "vs") {
      sel = id;
      pop = null;
      render();
      return openVsDialog(id);
    }
    sel = id;
    pop = null;
    focusSection = k;
    render();
  }
  function openVsDialog(id, draft) {
    const f = find(id);
    if (!f) return;
    const n = f.node,
      isNew = !!draft;
    if (!draft && !n.vs) return;
    const d = normVs(JSON.parse(JSON.stringify(draft || n.vs)));
    const dlg = $("#dlg-vs");
    let pasteOpen = false,
      dragFrom = -1;
    const inp = (val, set, attrs) => {
      const i = el("input");
      for (const [k, v] of Object.entries(attrs || {})) i.setAttribute(k, v);
      i.value = val || "";
      i.addEventListener("input", () => {
        set(i.value);
        refreshInfo();
      });
      return i;
    };
    const sel_ = (opts, val, set) => {
      const s = el("select");
      for (const [k, v] of Object.entries(opts)) {
        const o = new Option(v, k);
        o.selected = k === val;
        s.append(o);
      }
      s.addEventListener("change", () => set(s.value));
      return s;
    };
    let info = null;
    function problems() {
      const out = [];
      if (d.mode === "ref") {
        if (!d.ref.trim()) out.push("Verweis (OID oder URL) fehlt");
        return out;
      }
      if (!d.displayName.de.trim()) out.push("Anzeigename fehlt");
      if (!d.concepts.length && !d.includes.length) out.push("noch keine Konzepte und kein ganzes Codesystem");
      const seen = new Set();
      d.concepts.forEach((c, i) => {
        if (!c.code || !c.system) out.push(`Zeile ${i + 1}: Code und Codesystem angeben`);
        else if (!csValid(c.system)) out.push(`Zeile ${i + 1}: Codesystem ist keine gültige OID oder URL`);
        const k = c.system + "|" + c.code;
        if (c.code && seen.has(k)) out.push(`Zeile ${i + 1}: Code „${c.code}“ doppelt`);
        seen.add(k);
      });
      return out;
    }
    function refreshInfo() {
      if (!info) return;
      const p = problems();
      info.textContent = p.length
        ? "⚠ " + p.slice(0, 3).join(" · ") + (p.length > 3 ? ` · … (${p.length})` : "")
        : d.mode === "ref"
          ? "✓ Verweis vollständig"
          : `✓ ${d.concepts.length} Konzept(e)${d.includes.length ? " + " + d.includes.length + " ganze(s) Codesystem(e)" : ""}`;
      info.className = "vs-info" + (p.length ? " warn" : " ok");
    }
    function draw(focusRow) {
      dlg.replaceChildren();
      const h = el("div", "dlg-h vs-h");
      const close = el("button", "x", "✕");
      close.title = "Abbrechen";
      close.addEventListener("click", () => dlg.close());
      const tt = el("div");
      tt.append(el("h2", null, isNew ? "Neues ValueSet" : "ValueSet"), el("div", "hint", `für „${n.name.de || "ohne Namen"}“`));
      h.append(tdot("vs", true), tt, close);
      const b = el("div", "dlg-b vs-b");
      const seg = el("div", "seg vs-mode");
      [
        ["new", "Neues ValueSet anlegen"],
        ["ref", "Bestehendes verwenden"],
      ].forEach(([m, l]) => {
        const x = el("button", null, l);
        x.type = "button";
        x.setAttribute("aria-pressed", d.mode === m);
        x.addEventListener("click", () => {
          d.mode = m;
          draw();
        });
        seg.append(x);
      });
      b.append(seg);
      if (d.mode === "ref") {
        b.append(
          field(
            "Verweis auf das ValueSet (OID oder canonical URL)",
            inp(
              d.ref,
              (v) => {
                d.ref = v;
              },
              { placeholder: "z. B. 1.2.276.0.76.11.… oder http://hl7.org/fhir/ValueSet/…" },
            ),
          ),
          field(
            "Bindungsstärke",
            sel_(STRENGTH, d.strength, (v) => {
              d.strength = v;
            }),
          ),
          el("div", "note", "Das ValueSet wird nicht angelegt, sondern nur am Element referenziert."),
        );
      } else {
        const r1 = el("div", "two");
        r1.append(
          field(
            "Anzeigename (DE)",
            inp(
              d.displayName.de,
              (v) => {
                d.displayName.de = v;
                techPh();
              },
              { placeholder: "z. B. Klinischer Status" },
            ),
          ),
          field(
            "Anzeigename (EN)",
            inp(
              d.displayName.en,
              (v) => {
                d.displayName.en = v;
              },
              { placeholder: "optional" },
            ),
          ),
        );
        const r2 = el("div", "three");
        const tech = inp(
          d.name,
          (v) => {
            d.name = v;
          },
          {},
        );
        const techPh = () => tech.setAttribute("placeholder", "automatisch: " + (vsTechName({ ...d, name: "" }) || "…"));
        techPh();
        r2.append(
          field("Technischer Name", tech),
          field(
            "Version",
            inp(
              d.version,
              (v) => {
                d.version = v;
              },
              { placeholder: "z. B. 1.0.0" },
            ),
          ),
          field(
            "Status",
            sel_(STATUS, d.status, (v) => {
              d.status = v;
            }),
          ),
        );
        const ta = el("textarea");
        ta.value = d.desc;
        ta.placeholder = "Wofür ist das ValueSet gedacht?";
        ta.addEventListener("input", () => {
          d.desc = ta.value;
        });
        b.append(
          r1,
          r2,
          field("Beschreibung", ta),
          field(
            "Bindungsstärke am Element",
            sel_(STRENGTH, d.strength, (v) => {
              d.strength = v;
            }),
          ),
        );
        // Konzepte
        const ch = el("div", "vs-sec-h");
        ch.append(el("h4", null, `Konzepte (${d.concepts.length})`));
        const act = (label, fn, title) => {
          const x = el("button", "btn sm", label);
          x.type = "button";
          if (title) x.title = title;
          x.addEventListener("click", fn);
          ch.append(x);
        };
        act("+ Konzept", () => {
          d.concepts.push({ code: "", system: lastSystem(), display: "", type: "L" });
          draw(d.concepts.length - 1);
        });
        act(
          "+ Ad-hoc-Code",
          () => {
            d.concepts.push({ code: "", system: AD_HOC, display: "", type: "L" });
            draw(d.concepts.length - 1);
          },
          "Code aus einem projekteigenen Codesystem (wird beim Import angelegt)",
        );
        act(
          "+ Ausnahme",
          () => {
            d.concepts.push({ code: "UNK", system: NF_OID, display: NULLFLAVOR.UNK, type: "E" });
            draw(d.concepts.length - 1);
          },
          "Ausnahme (nullFlavor), z. B. unbekannt",
        );
        act(
          pasteOpen ? "Einfügen schließen" : "Liste einfügen …",
          () => {
            pasteOpen = !pasteOpen;
            draw();
          },
          "mehrere Codes auf einmal, z. B. aus Excel kopiert",
        );
        b.append(ch);
        if (pasteOpen) {
          const pw = el("div", "vs-paste");
          const area = el("textarea");
          area.placeholder = "Je Zeile: Code ⇥ Anzeigename [⇥ Codesystem]\nTrennzeichen: Tab, Semikolon oder |";
          let pasteSys = lastSystem();
          const sys = csPicker(
            pasteSys,
            (v) => {
              pasteSys = v;
            },
            { label: "Codesystem für Zeilen ohne eigenes Codesystem" },
          );
          const go = el("button", "btn primary sm", "Übernehmen");
          go.type = "button";
          go.addEventListener("click", () => {
            let k = 0;
            area.value.split(/\r?\n/).forEach((line) => {
              const c = line.split(/\t|;|\|/).map((x) => x.trim());
              if (!c[0] || /^code$/i.test(c[0])) return;
              d.concepts.push({ code: c[0], display: c[1] || "", system: c[2] ? csMigrate(c[2]) : pasteSys, type: "L" });
              k++;
            });
            pasteOpen = false;
            draw();
            toast(`${k} Konzept(e) übernommen`);
          });
          const row = el("div", "vs-paste-f");
          row.append(sys, go);
          pw.append(area, row);
          b.append(pw);
        }
        const tbl = el("div", "vs-table");
        if (d.concepts.length) ["", "Code", "Codesystem", "Anzeigename", "Art", ""].forEach((t) => tbl.append(el("div", "vs-th", t)));
        d.concepts.forEach((c, i) => {
          const handle = el("div", "vs-drag", "⋮⋮");
          handle.title = "Ziehen zum Umsortieren";
          handle.draggable = true;
          handle.addEventListener("dragstart", (e) => {
            dragFrom = i;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", String(i));
          });
          const cells = [handle];
          let code;
          if (c.type === "E") {
            // Ausnahme: Auswahl aus nullFlavor
            code = el("select");
            code.setAttribute("aria-label", `Ausnahme Zeile ${i + 1}`);
            Object.entries(NULLFLAVOR).forEach(([k2, v2]) => code.append(new Option(`${k2} – ${v2}`, k2)));
            code.value = NULLFLAVOR[c.code] ? c.code : "UNK";
            code.addEventListener("change", () => {
              const old = NULLFLAVOR[c.code];
              c.code = code.value;
              if (!c.display || c.display === old) {
                c.display = NULLFLAVOR[c.code];
                disp.value = c.display;
              }
              refreshInfo();
            });
          } else
            code = inp(
              c.code,
              (v) => {
                c.code = v;
              },
              { "aria-label": `Code Zeile ${i + 1}` },
            );
          const sys =
            c.type === "E"
              ? el("div", "csp-fixed", "HL7 NullFlavor")
              : csPicker(
                  c.system,
                  (v) => {
                    c.system = v;
                    refreshInfo();
                  },
                  { label: `Codesystem Zeile ${i + 1}` },
                );
          const disp = inp(
            c.display,
            (v) => {
              c.display = v;
            },
            { "aria-label": `Anzeigename Zeile ${i + 1}` },
          );
          const typ = sel_(VS_TYPES, c.type, (v) => {
            const wasE = c.type === "E";
            c.type = v;
            if (v === "E") {
              c.system = NF_OID;
              if (!NULLFLAVOR[c.code]) {
                c.code = "UNK";
                c.display = NULLFLAVOR.UNK;
              }
            } else if (wasE) {
              c.system = lastSystem();
            }
            draw(i);
          });
          const x = el("button", "x", "✕");
          x.type = "button";
          x.title = "Zeile entfernen";
          x.addEventListener("click", () => {
            d.concepts.splice(i, 1);
            draw();
          });
          // Enter in der Zeile: neue Zeile darunter
          [code, sys, disp].forEach((f2) =>
            f2.addEventListener("keydown", (e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                d.concepts.splice(i + 1, 0, { code: "", system: c.system, display: "", type: "L" });
                draw(i + 1);
              }
            }),
          );
          cells.push(code, sys, disp, typ, x);
          cells.forEach((cel) => {
            cel.addEventListener("dragover", (e) => {
              if (dragFrom < 0) return;
              e.preventDefault();
              tbl.querySelectorAll(".vs-over").forEach((o) => o.classList.remove("vs-over"));
              cells.forEach((cc) => cc.classList.add("vs-over"));
            });
            cel.addEventListener("drop", (e) => {
              e.preventDefault();
              if (dragFrom < 0 || dragFrom === i) return;
              const [m] = d.concepts.splice(dragFrom, 1);
              d.concepts.splice(i, 0, m);
              dragFrom = -1;
              draw(i);
            });
            tbl.append(cel);
          });
        });
        tbl.addEventListener("dragend", () => {
          dragFrom = -1;
          tbl.querySelectorAll(".vs-over").forEach((o) => o.classList.remove("vs-over"));
        });
        if (!d.concepts.length)
          tbl.append(el("div", "vs-empty", "Noch keine Konzepte – „+ Konzept“, „Liste einfügen …“ oder unten ein ganzes Codesystem einschließen."));
        b.append(tbl);
        // ganze Codesysteme
        const ih = el("div", "vs-sec-h");
        ih.append(el("h4", null, "Ganze Codesysteme einschließen"));
        b.append(ih);
        const chips = el("div", "vs-chips");
        d.includes.forEach((s, i) => {
          const c = el("span", "vs-chip", csName(s));
          c.title = s;
          const x = el("button", "x", "✕");
          x.type = "button";
          x.title = "Entfernen";
          x.addEventListener("click", () => {
            d.includes.splice(i, 1);
            draw();
          });
          c.append(x);
          chips.append(c);
        });
        let incVal = "";
        const ni = csPicker(
          "",
          (v) => {
            incVal = v;
          },
          { noAdhoc: true, label: "ganzes Codesystem" },
        );
        const add = el("button", "btn sm", "Einschließen");
        add.type = "button";
        const doAdd = () => {
          const v = incVal.trim();
          if (!v) return;
          if (!csValid(v)) return toast("Bitte eine gültige OID oder URL angeben.");
          if (!d.includes.includes(v)) {
            d.includes.push(v);
            draw();
          }
        };
        add.addEventListener("click", doAdd);
        chips.append(ni, add);
        b.append(chips);
      }
      const ft = el("div", "dlg-f vs-f");
      info = el("div", "vs-info");
      const rm = el("button", "btn danger", "ValueSet entfernen");
      rm.type = "button";
      rm.hidden = isNew;
      rm.addEventListener("click", async () => {
        if (
          !(await ask({
            title: "ValueSet entfernen?",
            text: "Das ValueSet mit allen Konzepten wird vom Element entfernt.",
            note: UNDO_NOTE,
            ok: "Entfernen",
            danger: true,
          }))
        )
          return;
        change(() => {
          const g = find(id);
          if (g) g.node.vs = null;
        });
        dlg.close();
      });
      const cancel = el("button", "btn", "Abbrechen");
      cancel.type = "button";
      cancel.addEventListener("click", () => dlg.close());
      const ok = el("button", "btn primary", isNew ? "ValueSet anlegen" : "Übernehmen");
      ok.type = "button";
      ok.addEventListener("click", () => {
        change(() => {
          const g = find(id);
          if (!g) return;
          if (!CODED.has(g.node.dtype)) g.node.dtype = "code";
          g.node.vs = normVs(d);
        });
        dlg.close();
        toast(isNew ? `ValueSet „${d.mode === "ref" ? d.ref : d.displayName.de || "ohne Namen"}“ angelegt` : "ValueSet übernommen");
      });
      ft.append(rm, info, cancel, ok);
      dlg.append(h, b, ft);
      refreshInfo();
      if (focusRow != null) {
        const r = tbl_inputs(focusRow);
        if (r) r.focus();
      } else if (isNew && d.mode === "new" && !d.concepts.length) {
        const first = b.querySelector("input");
        if (first) {
          first.focus();
          first.select();
        }
      }
    }
    const tbl_inputs = (i) => {
      const rows = dlg.querySelectorAll(".vs-table .vs-drag");
      const h = rows[i];
      return h && h.nextElementSibling;
    };
    const lastSystem = () => {
      for (let i = d.concepts.length - 1; i >= 0; i--) if (d.concepts[i].system && d.concepts[i].type !== "E") return d.concepts[i].system;
      return "";
    };
    draw();
    if (!dlg.open) dlg.showModal();
  }

  // ---------- Ziehen & Ablegen ----------
  let drag = null,
    ghost = null,
    suppressClickUntil = 0;
  function beginPointer(e, spec) {
    if (e.button !== 0) return;
    drag = Object.assign({ sx: e.clientX, sy: e.clientY, started: false, target: null }, spec);
    lastMods = { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey };
    const move = (ev) => onDragMove(ev);
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      onDragEnd(ev);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  function onDragMove(e) {
    if (!drag) return;
    if (!drag.started) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
      drag.started = true;
      closeMenus();
      if (drag.kind === "node" && multi.size > 1 && multi.has(drag.id)) {
        drag.ids = topSel();
        drag.label = `${drag.ids.length} Objekte`;
      }
      ghost = el("div", "ghost");
      ghost.append(drag.icon(), el("span", null, drag.label));
      document.body.append(ghost);
      document.body.classList.add("is-dragging");
      if (drag.kind === "node") (drag.ids || [drag.id]).forEach((i) => $$(`[data-id="${i}"]`).forEach((x) => x.classList.add("dragging")));
      if (pop) {
        pop = null;
        popEl.hidden = true;
      }
    }
    ghost.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 12}px)`;
    const h = hitTest(e.clientX, e.clientY);
    clearDrop();
    if (h) h.el.classList.add("drop-" + h.zone);
    ghost.classList.toggle("bad", !h || h.zone === "bad");
    drag.target = h;
  }
  function hitTest(x, y) {
    const t = document.elementFromPoint(x, y);
    if (!t) return null;
    const host = t.closest("[data-drop]");
    if (!host) return null;
    const kind = host.dataset.drop;
    if (kind === "canvas") return drag.kind === "new" ? { el: host, zone: "end" } : null;
    if (kind === "end") return drag.kind === "term" ? null : { el: host, zone: "end" };
    const f = find(host.dataset.id);
    if (!f) return null;
    const n = f.node;
    if (drag.kind === "term") return { el: host, id: n.id, zone: termAllowed(drag.term, n) ? "on" : "bad" };
    if (drag.kind === "node")
      for (const i of drag.ids || [drag.id]) {
        const src = find(i);
        if (!src || src.node === n || contains(src.node, n)) return null;
      }
    const r = host.getBoundingClientRect(),
      fy = (y - r.top) / r.height;
    const zone = n.type === "group" ? (fy < 0.25 ? "before" : fy > 0.8 ? "after" : "inside") : fy < 0.5 ? "before" : "after";
    return { el: host, id: n.id, zone };
  }
  function clearDrop() {
    $$(".drop-before,.drop-after,.drop-inside,.drop-on,.drop-bad,.drop-end").forEach((x) =>
      x.classList.remove("drop-before", "drop-after", "drop-inside", "drop-on", "drop-bad", "drop-end"),
    );
  }
  function onDragEnd() {
    const d = drag;
    drag = null;
    if (!d) return;
    clearDrop();
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
    document.body.classList.remove("is-dragging");
    $$(".dragging").forEach((x) => x.classList.remove("dragging"));
    if (!d.started) {
      if (d.onClick) d.onClick();
      return;
    }
    suppressClickUntil = Date.now() + 80;
    const h = d.target;
    if (!h) {
      render();
      return;
    }
    if (h.zone === "bad") {
      render();
      return toast(`${TERM[d.term].label} nur an Elementen – Gruppen bekommen eine Assoziation oder ein FHIR-Mapping.`);
    }
    if (d.kind === "term") return addTerm(d.term, h.id);
    let moved = null;
    change(() => {
      let nodes;
      if (d.kind === "node")
        nodes = (d.ids || [d.id]).map((i) => {
          const s = find(i);
          s.list.splice(s.list.indexOf(s.node), 1);
          return s.node;
        });
      else nodes = [d.make()];
      if (h.zone === "end") model.nodes.push(...nodes);
      else {
        const t = find(h.id);
        if (h.zone === "inside") {
          t.node.children.push(...nodes);
          setOpen(t.node, true);
        } else {
          const i = t.list.indexOf(t.node);
          t.list.splice(h.zone === "before" ? i : i + 1, 0, ...nodes);
        }
      }
      const node = nodes[0];
      sel = node.id;
      moved = node;
      multi = nodes.length > 1 ? new Set(nodes.map((x) => x.id)) : new Set();
      pop = d.kind === "new" && node.type === "item" && !node.dtype && ui.quick ? node.id : null;
    });
    if (moved) {
      ensureVisible(moved.id);
      scrollListTo(moved.id);
    }
  }

  // ---------- Bausteinleiste ----------
  const PALETTE = [
    {
      cap: "Element",
      items: [
        {
          label: "Gruppe",
          icon: () => makeShape({ group: true, small: true }),
          make: () => G("Neue Gruppe", 0, 1, [], { open: true }),
          tip: "Gruppe (ART-DECOR®: group)",
        },
        {
          label: "Element",
          icon: () => makeShape({ small: true }),
          make: () => I("Neues Element", null, 0, 1),
          tip: "Element (ART-DECOR®: item) – Datentyp nach dem Ablegen wählen",
        },
        {
          label: "Auswahl",
          icon: () => makeShape({ group: true, choice: true, small: true }),
          make: () => G("Neue Auswahl", 1, 1, [], { open: true, choice: true }),
          tip: "Auswahl: Gruppe, aus der eine (oder mehrere) Optionen gewählt werden – in ART-DECOR® „…-Auswahl“",
        },
      ],
    },
    {
      cap: "Terminologien",
      items: [
        { label: "ValueSet", icon: () => tdot("vs", true), term: "vs", tip: "ValueSet – auf ein Kode-Element ziehen" },
        { label: "Fester Wert", icon: () => tdot("fv", true), term: "fv", tip: "Fester Wert – auf ein Element ziehen, z. B. ad-hoc-Code statt festem Text" },
        { label: "Assoziation", icon: () => tdot("ta", true), term: "ta", tip: "Terminologie-Assoziation – auf ein Element oder eine Gruppe ziehen" },
      ],
    },
    {
      cap: "FHIR",
      items: [{ label: "FHIR-Mapping", icon: () => tdot("fhir", true), term: "fhir", tip: "FHIR-Mapping – auf ein Element oder eine Gruppe ziehen" }],
    },
    {
      cap: "Vorgaben",
      items: [
        {
          label: "Obligation",
          icon: () => tdot("obl", true),
          term: "obl",
          tip: "Obligation – wer muss das Element befüllen, anzeigen, verarbeiten (wie in den EU-Modellen); aus dem Referenzmodell vorbelegt",
        },
        {
          label: "Codesysteme",
          icon: () => tdot("cs", true),
          term: "cs",
          tip: "Vorgesehene Codesysteme – auf ein Kode-Element ziehen; daraus lässt sich ein ValueSet anlegen",
        },
      ],
    },
  ];
  function toolButton(it, cls) {
    const b = el("button", cls || "tool" + (it.term ? " term" : ""));
    if (it.term) b.setAttribute("aria-label", it.label);
    b.append(it.icon(), el("span", null, it.label));
    b.title = (it.tip || it.label) + "\nZiehen – oder anklicken: beim gewählten Element einfügen";
    b.addEventListener("pointerdown", (e) =>
      beginPointer(
        e,
        it.term ? { kind: "term", term: it.term, label: it.label, icon: it.icon } : { kind: "new", make: it.make, label: it.label, icon: it.icon },
      ),
    );
    b.addEventListener("click", () => {
      if (Date.now() < suppressClickUntil) return;
      closeMenus();
      if (it.term) {
        if (!sel) return toast("Erst ein Element auswählen – oder den Baustein direkt auf ein Element ziehen.");
        addTerm(it.term, sel);
      } else insertNear(it.make());
    });
    return b;
  }
  const tools = $("#tools");
  PALETTE.forEach((g) => {
    const tg = el("div", "tg"),
      items = el("div", "tg-i");
    tg.append(el("div", "tg-l", g.cap), items);
    g.items.forEach((it) => items.append(toolButton(it)));
    tools.insertBefore(tg, $(".tools-r"));
  });
  // Eigene Bausteine: im Browser gespeichert; Knoten werden beim Laden ins aktuelle Datenmodell umgewandelt
  const LS_BLOCKS = "ad-mod-blocks";
  let ownBlocks = [];
  try {
    ownBlocks = JSON.parse(lsGet(LS_BLOCKS, LEGACY_KEYS.blocks) || "[]");
  } catch (e) {
    ownBlocks = [];
  }
  ownBlocks = (Array.isArray(ownBlocks) ? ownBlocks : [])
    .filter((x) => x && typeof x.name === "string" && x.node)
    .map((x) => {
      const r = ADM.schema.nodeList([x.node]);
      return r.ok ? Object.assign({}, x, { node: r.nodes[0] }) : null;
    })
    .filter(Boolean);
  const saveBlocks = () => {
    try {
      localStorage.setItem(LS_BLOCKS, JSON.stringify(ownBlocks));
    } catch (e) {}
  };
  const stripIds = (n, keepAd) => {
    const c = JSON.parse(JSON.stringify(n));
    const re = (x) => {
      delete x.id;
      if (!keepAd) delete x.ad;
      (x.children || []).forEach(re);
    };
    re(c);
    return c;
  };
  const fromBlock = (node, name) => {
    const n = normalize(stripIds(node));
    return name ? stampTree(n, "block", name) : n;
  }; // normalize vergibt neue IDs
  async function saveAsBlock(id) {
    const f = find(id);
    if (!f) return;
    const name = await askText({
      title: "Als Baustein speichern",
      label: "Name des Bausteins",
      value: f.node.name.de || "Mein Baustein",
      note: "Eigene Bausteine liegen im Browser und lassen sich unter Bausteine ▾ exportieren.",
      ok: "Speichern",
    });
    if (!name || !name.trim()) return;
    const i = ownBlocks.findIndex((x) => x.name === name.trim());
    if (
      i >= 0 &&
      !(await ask({
        title: "Baustein ersetzen?",
        text: `Es gibt schon einen Baustein „${name.trim()}“. Er wird durch den neuen ersetzt.`,
        note: NO_UNDO_NOTE,
        ok: "Ersetzen",
        danger: true,
        irreversible: true,
      }))
    )
      return;
    const k = allNodes([f.node]).length;
    const blk = {
      name: name.trim(),
      desc: `${f.node.type === "group" ? "Gruppe" : "Element"} mit ${k} Knoten · gespeichert ${new Date().toLocaleDateString("de-DE")}`,
      at: new Date().toISOString(),
      node: stripIds(f.node),
    };
    if (i >= 0) ownBlocks[i] = blk;
    else ownBlocks.push(blk);
    saveBlocks();
    renderLib();
    toast(`Baustein „${blk.name}“ gespeichert – unter Bausteine ▾ › Eigene Bausteine`);
  }
  const lib = $("#lib");
  let libFilter = "";
  function renderLib() {
    const keepFocus = document.activeElement && document.activeElement.id === "lib-search";
    lib.replaceChildren();
    const search = el("input", "lib-search");
    search.id = "lib-search";
    search.type = "search";
    search.placeholder = "Baustein suchen …";
    search.value = libFilter;
    search.addEventListener("input", () => {
      libFilter = search.value;
      renderLib();
    });
    lib.append(search);
    const q = libFilter.trim().toLowerCase(),
      hit = (t) => !q || t.toLowerCase().includes(q);
    const list = el("div", "lib-list");
    lib.append(list);
    const cap = (t) => list.append(el("div", "dd-cap", t));
    // eigene Bausteine zuerst
    const own = ownBlocks.filter((x) => hit(x.name + " " + (x.desc || "")));
    if (!q || own.length) cap("Eigene Bausteine");
    if (!ownBlocks.length && !q)
      list.append(el("div", "lib-empty", "Noch keine – ein Element oder eine Gruppe anklicken und „Als Baustein speichern“ wählen."));
    own.forEach((x) => {
      const row = el("div", "lib-row");
      const btn = toolButton(
        {
          label: x.name,
          tip: x.desc,
          icon: () => (x.node.type === "group" ? makeShape({ group: true, small: true }) : makeShape({ dtype: x.node.dtype, small: true })),
          make: () => fromBlock(x.node, x.name),
        },
        "mi",
      );
      const del = el("button", "x", "✕");
      del.title = "Baustein löschen";
      del.addEventListener("click", async () => {
        if (
          !(await ask({
            title: "Baustein löschen?",
            text: `Der eigene Baustein „${x.name}“ wird gelöscht. Bereits eingefügte Kopien im Modell bleiben.`,
            note: NO_UNDO_NOTE,
            ok: "Löschen",
            danger: true,
            irreversible: true,
          }))
        )
          return;
        ownBlocks = ownBlocks.filter((y) => y !== x);
        saveBlocks();
        renderLib();
      });
      row.append(btn, del);
      list.append(row);
    });
    // Bibliothek nach Kategorien
    let lastCat = "";
    LIB.filter((x) => hit(x.name + " " + x.desc + " " + x.cat)).forEach((x) => {
      if (x.cat !== lastCat) {
        cap(x.cat);
        lastCat = x.cat;
      }
      list.append(toolButton({ label: x.name, tip: x.desc, icon: () => makeShape({ group: true, small: true }), make: x.make }, "mi"));
    });
    const types = ["code", "text", "string", "date", "datetime", "quantity", "boolean", "identifier"].filter((t) => hit(DT[t] + " datentyp element"));
    if (types.length) {
      cap("Element mit Datentyp");
      types.forEach((t) =>
        list.append(toolButton({ label: DT[t], icon: () => makeShape({ dtype: t, small: true }), make: () => I("Neues Element", t, 0, 1) }, "mi")),
      );
    }
    if (!list.querySelector(".mi")) list.append(el("div", "lib-empty", "Nichts gefunden."));
    // Austausch mit Kollegen
    const foot = el("div", "lib-foot");
    const ex = el("button", "btn sm", "Eigene exportieren");
    ex.disabled = !ownBlocks.length;
    ex.addEventListener("click", () => download("ad-mod-bausteine.json", { format: ADM.schema.BLOCKS_FORMAT, tool: WERKZEUG, blocks: ownBlocks }));
    const im = el("button", "btn sm", "Importieren …");
    const file = el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.hidden = true;
    im.addEventListener("click", () => file.click());
    file.addEventListener("change", async () => {
      const fl = file.files[0];
      if (!fl) return;
      try {
        const data = JSON.parse(await fl.text()),
          arr = Array.isArray(data) ? data : data.blocks || data.bausteine;
        if (!Array.isArray(arr)) throw new Error("keine Bausteindatei");
        let k = 0;
        const bad = [];
        arr.forEach((x, i) => {
          const r = x && typeof x === "object" && x.node && typeof x.name === "string" && x.name.trim() ? ADM.schema.nodeList([x.node]) : null;
          if (!r || !r.ok) {
            bad.push({
              where: `Baustein ${i + 1}` + (x && typeof x.name === "string" ? ` „${x.name}“` : ""),
              text: r ? r.errors.map((e) => e.where + ": " + e.text).join("; ") : "ohne Name oder Inhalt",
            });
            return;
          }
          let nm2 = x.name.trim(),
            j = 2;
          while (ownBlocks.some((y) => y.name === nm2)) nm2 = `${x.name.trim()} (${j++})`;
          ownBlocks.push({
            name: nm2,
            desc: typeof x.desc === "string" ? x.desc : "",
            at: typeof x.at === "string" ? x.at : new Date().toISOString(),
            node: r.nodes[0],
          });
          k++;
        });
        if (k) {
          saveBlocks();
          renderLib();
        }
        if (bad.length)
          problems(`${k} Baustein(e) importiert, ${bad.length} übersprungen`, "Diese Bausteine ließen sich nicht lesen und wurden nicht übernommen:", bad);
        else toast(`${k} Baustein(e) importiert`);
      } catch (err) {
        problems("Bausteine nicht importiert", "Die Datei ist keine lesbare Bausteindatei.", [{ where: fl.name, text: err.message }]);
      }
    });
    foot.append(ex, im, file);
    lib.append(foot);
    if (keepFocus) {
      const si = $("#lib-search");
      si.focus();
      si.setSelectionRange(si.value.length, si.value.length);
    }
  }
  renderLib();

  // ---------- Referenzmodell (z. B. EU-Logical-Model aus einem FHIR-Paket) ----------
  // Geladen wird ein FHIR-Paket (package.tgz) oder einzelne StructureDefinition-JSONs mit kind = logical.
  // Zuordnung je Element über Eigenschaften wie bei ISiK/AWS: <Kürzel>-<Version>-Mapping-1 / -Mapping-Overlap-1 / -Mapping-Kommentar-1.
  const LSR = "ad-mod-ref";
  const refIdx = new Map();
  let REF = null,
    refRoots = [],
    refMap = new Map(),
    pickFor = null;
  try {
    REF = JSON.parse(lsGet(LSR, LEGACY_KEYS.ref) || "null");
  } catch (e) {
    REF = null;
  }
  const OVERLAP = { deckungsgleich: "deckungsgleich", enger: "enger", weiter: "weiter", ungenau: "ungenau" };
  const FHIR_DT = {
    string: "string",
    markdown: "text",
    code: "code",
    Coding: "code",
    CodeableConcept: "code",
    CodeableReference: "code",
    boolean: "boolean",
    date: "date",
    dateTime: "datetime",
    instant: "datetime",
    time: "string",
    integer: "count",
    positiveInt: "count",
    unsignedInt: "count",
    integer64: "count",
    decimal: "decimal",
    Quantity: "quantity",
    SimpleQuantity: "quantity",
    Age: "quantity",
    Distance: "quantity",
    Duration: "duration",
    Count: "count",
    Money: "currency",
    Ratio: "ratio",
    Identifier: "identifier",
    Attachment: "blob",
    base64Binary: "blob",
    uri: "string",
    url: "string",
    canonical: "string",
    oid: "identifier",
    id: "identifier",
    uuid: "identifier",
    Annotation: "text",
    Narrative: "text",
  };
  // strukturierte FHIR-Datentypen: beim Übernehmen als Gruppe nach dem Muster der Bausteine
  const FHIR_STRUCT = {
    Period: () => [I("Beginn", "datetime", 0, 1), I("Ende", "datetime", 0, 1)],
    Range: () => [I("Untere Grenze", "quantity", 0, 1), I("Obere Grenze", "quantity", 0, 1)],
  };
  const refCtx = () => ADM.fhirRef.contextOf(REF && REF.models[REF.rootUrl] ? REF.models[REF.rootUrl].name : "");
  const euObl = (n) => {
    const rs = REF ? refState(n) : null;
    return rs && rs.r && rs.r.obl ? Object.assign({ prod: "", disp: "", proc: "" }, rs.r.obl, { src: refP() }) : null;
  };
  const euCs = (n) => {
    const rs = REF ? refState(n) : null;
    return rs && rs.r && rs.r.binding && !rs.r.binding.vs ? C.csFromText(rs.r.binding.d).hits.map((h) => h.id) : null;
  };
  const refP = () => (REF ? `${REF.label}-${REF.version}` : "");
  const P_MAP = () => refP() + "-Mapping-1",
    P_OV = () => refP() + "-Mapping-Overlap-1",
    P_KOM = () => refP() + "-Mapping-Kommentar-1";
  const propOf = (n, name) => {
    const x = n.props.find((p) => p.name === name);
    return x ? x.value : "";
  };
  const parentOf = (p) => p.slice(0, p.lastIndexOf("."));
  const capF = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const human = (seg) => {
    const t = seg
      .replace(/\[x\]$/, "")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .toLowerCase();
    return capF(t);
  };
  const typeLabel = (t) => (REF && REF.models[t] ? REF.models[t].name : t);
  const saveRef = () =>
    ADM.store.put("kv", REF, "ref").then(
      () => {
        try {
          localStorage.removeItem(LSR);
        } catch (e) {
          /* egal */
        }
      },
      () => {
        try {
          localStorage.setItem(LSR, JSON.stringify(REF));
        } catch (e) {
          toast("Referenzmodell zu groß für den Browser-Speicher – gilt nur in dieser Sitzung.");
        }
      },
    );
  async function loadRefFiles(files) {
    const r = await ADM.fhirRef.readFiles(files);
    REF = {
      fmt: 3,
      label: r.label,
      version: r.version,
      packageId: r.pkg ? `${r.pkg.name}#${r.pkg.version}` : "",
      rootUrl: r.rootUrl,
      models: r.models,
      meta: r.meta,
      geladenAm: new Date().toISOString(),
    };
    await saveRef();
    refRoots = [];
    refIdx.clear();
    ui.list = true;
    ui.leftTab = "ref";
    ui.refOpen = [];
    save();
    render();
    toast(
      `${Object.keys(r.models).length} logische Modelle geladen – Referenz: ${r.models[r.rootUrl].title} (${r.label} ${r.version})` +
        (r.meta && r.meta.obligations ? ` · Obligations für ${r.meta.obligations} Elemente` : ""),
    );
  }
  // Referenzbaum: Elemente eines Modells; Verweise auf andere Modelle werden erst beim Aufklappen aufgelöst (mit Schleifenschutz)
  function mkRef(modelUrl, e, navParent, anc) {
    const m = REF.models[modelUrl],
      seg = e.p.slice(e.p.lastIndexOf(".") + 1),
      key = navParent + "." + seg;
    const r = {
      key,
      name: seg,
      min: +e.min || 0,
      max: e.max === "*" ? "*" : +e.max,
      types: e.t,
      short: e.s,
      def: e.d,
      binding: e.b || null,
      modelUrl,
      elemPath: e.p,
      anc,
      parentKey: navParent,
      req: e.r || "",
      com: e.c || "",
      ib: e.ib || "",
      obl: ADM.fhirRef.obligationFor(m, e.p, refCtx()),
    };
    const hasKids = m.elements.some((x) => parentOf(x.p) === e.p);
    if (seg.endsWith("[x]") && e.t.length > 1) r.kind = "choice";
    else if (hasKids) r.kind = "group";
    else if (e.t.length === 1 && REF.models[e.t[0]]) {
      r.kind = "ref";
      r.target = e.t[0];
      r.cycle = anc.includes(e.t[0]) || anc.length > 10;
    } else if (e.t.length === 1 && e.t[0] === "Base") r.kind = "group";
    else {
      r.kind = "item";
      r.dtype = FHIR_DT[e.t[0]] || "complex";
    }
    refIdx.set(key, r);
    return r;
  }
  function elementsUnder(modelUrl, parentPath, navParent, anc) {
    const m = REF.models[modelUrl];
    if (!m) return [];
    return m.elements.filter((x) => parentOf(x.p) === parentPath).map((x) => mkRef(modelUrl, x, navParent, anc));
  }
  function refKids(r) {
    if (r._kids) return r._kids;
    let out = [];
    if (r.kind === "choice")
      out = r.types.map((t) => {
        const tn = typeLabel(t),
          key = r.key.replace(/\[x\]$/, "") + capF(tn);
        const o = {
          key,
          name: r.name.replace(/\[x\]$/, "") + capF(tn),
          min: 0,
          max: r.max,
          types: [t],
          short: `${r.short} – ${tn}`,
          def: r.def,
          binding: r.binding,
          modelUrl: r.modelUrl,
          elemPath: r.elemPath,
          anc: r.anc,
          parentKey: r.key,
          req: r.req,
          com: r.com,
          ib: r.ib,
          obl: r.obl,
        };
        if (REF.models[t]) {
          o.kind = "ref";
          o.target = t;
          o.cycle = r.anc.includes(t);
        } else {
          o.kind = "item";
          o.dtype = FHIR_DT[t] || "complex";
        }
        refIdx.set(key, o);
        return o;
      });
    else if (r.kind === "ref" && !r.cycle) {
      const m = REF.models[r.target];
      out = m ? elementsUnder(r.target, m.elements[0].p, r.key, r.anc.concat(r.target)) : [];
    } else if (r.kind === "group") out = elementsUnder(r.modelUrl, r.elemPath, r.key, r.anc);
    r._kids = out;
    return out;
  }
  function refTop() {
    if (!REF) return [];
    if (!refRoots.length) {
      const m = REF.models[REF.rootUrl];
      if (m) {
        refRoots = elementsUnder(REF.rootUrl, m.elements[0].p, m.name, [REF.rootUrl]);
        // geerbte Kopfdaten (z. B. header aus EHDSDataSet, presentedForm aus EHDSDocument) als einklappbarer Block – Schlüssel bleiben unverändert
        const inh = refRoots.filter((r) => r.ib);
        if (inh.length) {
          const from = [...new Set(inh.map((r) => r.ib))].join(", ");
          const v = {
            key: m.name + ".~kopfdaten",
            name: "Kopfdaten",
            kind: "virtual",
            min: "",
            max: "",
            types: [],
            short: `geerbt aus ${from} – in allen Dokumentmodellen gleich`,
            ib: from,
            anc: [REF.rootUrl],
            _kids: inh,
          };
          refIdx.set(v.key, v);
          refRoots = [v].concat(refRoots.filter((r) => !r.ib));
        }
      }
    }
    return refRoots;
  }
  function refByKey(key) {
    if (!REF) return null;
    if (refIdx.has(key)) return refIdx.get(key);
    const m = REF.models[REF.rootUrl];
    if (!m || !key.startsWith(m.name + ".")) return null;
    let level = refTop(),
      cur = null,
      acc = m.name;
    const top = level,
      kopf = top.find((x) => x.kind === "virtual");
    for (const seg of key.slice(m.name.length + 1).split(".")) {
      acc += "." + seg;
      cur = level.find((x) => x.key === acc) || (level === top && kopf ? kopf._kids.find((x) => x.key === acc) : null);
      if (!cur) return null;
      level = refKids(cur);
    }
    return cur;
  }
  // EU-Bindung: Stärke, ValueSet-Verweis (falls vorhanden) oder nur Text mit Codesystemen
  const STR_RANK = { example: 0, preferred: 1, extensible: 2, required: 3 };
  // Codesysteme aus dem Bindungstext (Tabelle in lib/core.js)
  function euSystems(desc) {
    const r = C.csFromText(desc);
    return { oids: r.hits.map((h) => h.id), rest: r.rest, hits: r.hits };
  }
  const bindText = (b) => (b ? `${b.st || "?"} · ${b.vs ? b.vs.split("/").pop() : b.d || "ohne Angabe"}` : "");
  function vsFromBinding(r) {
    const b = r.binding;
    if (!b) return null;
    if (b.vs) return { mode: "ref", ref: b.vs, displayName: { de: human(r.name) }, strength: STRENGTH[b.st] ? b.st : "preferred" };
    const sy = euSystems(b.d),
      notes = sy.hits.filter((h) => h.note || h.extra.length).map((h) => `${h.name}: ${[...h.extra, h.note].filter(Boolean).join("; ")}`);
    return {
      mode: "new",
      displayName: { de: human(r.name) },
      strength: STRENGTH[b.st] ? b.st : "preferred",
      includes: sy.oids,
      desc: `EU-Bindung (${b.st}): ${b.d}` + (notes.length ? "\n" + notes.join("\n") : ""),
      note: sy.rest.length ? "Codesystem noch festlegen: " + sy.rest.join(", ") : "",
    };
  }
  // Abgleich der Bindung: Stärke und empfohlene Codesysteme
  function bindingIssues(n, r) {
    const b = r && r.binding,
      out = [];
    if (!b || n.type !== "item" || !CODED.has(n.dtype)) return out;
    if (!n.vs) {
      out.push(`EU-Bindung ${bindText(b)} – eigenes Element ohne ValueSet`);
      return out;
    }
    if (b.st && STR_RANK[n.vs.strength] < STR_RANK[b.st]) out.push(`Bindung schwächer als EU (${n.vs.strength} statt ${b.st})`);
    if (n.vs.mode === "new" && !b.vs) {
      const own = new Set(n.vs.includes.concat(n.vs.concepts.map((c) => c.system)).concat(n.cs || []));
      const miss = euSystems(b.d).oids.filter((o) => !own.has(o));
      if (miss.length)
        out.push(`EU empfiehlt ${miss.map(csName).join(", ")} – euer ValueSet nutzt ${own.size ? [...own].map(csName).join(", ") : "noch kein Codesystem"}`);
    }
    if (n.vs.mode === "ref" && b.vs && n.vs.ref !== b.vs) out.push(`anderes ValueSet als die EU (${b.vs.split("/").pop()})`);
    return out;
  }
  const refCompat = (a, b) =>
    a === b ||
    b === "complex" ||
    (CODED.has(a) && CODED.has(b)) ||
    (["string", "text"].includes(a) && ["string", "text"].includes(b)) ||
    (["date", "datetime"].includes(a) && ["date", "datetime"].includes(b));
  function overlapOf(n, r) {
    if (!r) return null;
    const ok = n.type === "group" ? r.kind !== "item" : r.kind === "item" && n.dtype && refCompat(n.dtype, r.dtype);
    if (!ok || !cardKnown(n)) return "ungenau";
    const inf = (v) => (v === "*" ? Infinity : +v),
      a0 = +n.min,
      a1 = inf(n.max),
      b0 = r.min,
      b1 = inf(r.max);
    const weaker = r.binding && r.binding.st && n.vs && STR_RANK[n.vs.strength] < STR_RANK[r.binding.st];
    if (a0 === b0 && a1 === b1) return weaker ? "weiter" : "deckungsgleich";
    if (a0 >= b0 && a1 <= b1) return weaker ? "weiter" : "enger";
    if (a0 <= b0 && a1 >= b1) return "weiter";
    return "ungenau";
  }
  // Abgleich eines eigenen Elements: zugeordnet (mit gespeichertem oder berechnetem Overlap) oder zusätzlich
  function refState(n) {
    if (!REF) return null;
    const key = propOf(n, P_MAP());
    if (!key) return { st: "zusatz" };
    const r = refByKey(key),
      sug = overlapOf(n, r),
      stored = propOf(n, P_OV());
    return { st: r ? (OVERLAP[stored] ? stored : sug) : "fehlerhaft", r, sug, stored, key };
  }
  function buildRefMap() {
    refMap = new Map();
    if (!REF) return;
    allNodes(model.nodes).forEach((n) => {
      const k = propOf(n, P_MAP());
      if (k) {
        if (!refMap.has(k)) refMap.set(k, []);
        refMap.get(k).push(n.id);
      }
    });
  }
  // Vorlage übernehmen: Referenzelement (mit Unterelementen bis depth) als eigene Elemente samt Zuordnung
  function refToNode(r, depth) {
    const st = r.kind === "item" && r.types.length === 1 && FHIR_STRUCT[r.types[0]];
    const grp = r.kind !== "item" || !!st;
    const o = {
      type: grp ? "group" : "item",
      name: { de: human(r.name), en: human(r.name) },
      desc: { de: "", en: (r.def || r.short || "") + (r.com ? "\n\nComment: " + r.com : "") },
      min: r.min,
      max: r.max,
      status: "draft",
      open: depth > 0,
      choice: r.kind === "choice",
      props: [
        { name: P_MAP(), value: r.key },
        { name: P_OV(), value: "deckungsgleich" },
      ],
    };
    if (r.req && ui.refQuelle !== false) o.props.push({ name: refP() + "-Quelle-1", value: r.req });
    if (r.obl) {
      o.obl = Object.assign({ prod: "", disp: "", proc: "" }, r.obl, { src: refP() });
      o.conf = r.obl.prod === "SHALL" ? "R" : r.min > 0 ? "R" : "O";
    }
    if (r.kind === "item" && r.types.length === 1 && /^(Reference|Resource)$/.test(r.types[0]))
      o.desc.de = "Verweis auf eine andere Ressource – Ziel festlegen.";
    if (st) {
      o.fhir = r.types[0];
      o.children = FHIR_STRUCT[r.types[0]]();
      return stampTree(normalize(o), "reference", refP(), r.key);
    }
    if (!grp) o.dtype = r.dtype;
    if (!grp && r.binding && CODED.has(r.dtype) && !r.binding.vs) o.cs = euSystems(r.binding.d).oids;
    if (!grp && r.binding) {
      if (CODED.has(r.dtype)) o.vs = vsFromBinding(r);
      else o.desc.en = (o.desc.en ? o.desc.en + "\n\n" : "") + `EU binding (${r.binding.st}): ${r.binding.d || r.binding.vs}`;
    }
    if (grp)
      o.children =
        depth > 0
          ? refKids(r)
              .filter((k) => k.max !== 0)
              .map((k) => refToNode(k, depth - 1))
          : [];
    return stampOne(normalize(o), "reference", refP(), r.key);
  }
  function adoptRef(r, depth) {
    const target = (refMap.get(r.parentKey) || [])[0];
    let nid2 = null;
    change(() => {
      const node = refToNode(r, depth);
      nid2 = node.id;
      const t = target && find(target);
      if (t && t.node.type === "group") {
        t.node.children.push(node);
        setOpen(t.node, true);
      } else {
        const s2 = sel && find(sel);
        if (s2 && s2.node.type === "group") {
          s2.node.children.push(node);
          setOpen(s2.node, true);
        } else model.nodes.push(node);
      }
      sel = node.id;
      multi.clear();
      pop = null;
    });
    ensureVisible(nid2);
    ping(nid2);
    toast(`„${human(r.name)}“ nach Vorlage übernommen – deutschen Namen und Beschreibung ergänzen`);
  }
  function adoptMissing(r) {
    const own = (refMap.get(r.key) || [])[0],
      f = own && find(own);
    if (!f || f.node.type !== "group") return;
    const miss = refKids(r).filter((k) => k.max !== 0 && !refMap.has(k.key));
    if (!miss.length) return toast("Alle Bestandteile sind schon zugeordnet.");
    change(() => {
      miss.forEach((k) => f.node.children.push(refToNode(k, 1)));
      setOpen(f.node, true);
      sel = f.node.id;
      multi.clear();
    });
    toast(`${miss.length} fehlende Bestandteil(e) nach Vorlage übernommen`);
  }
  function setMapping(nodeId, key) {
    const f = find(nodeId);
    if (!f) return;
    change(() => {
      const n = f.node;
      n.props = n.props.filter((p) => p.name !== P_MAP() && p.name !== P_OV());
      if (key) {
        const r = refByKey(key);
        n.props.unshift({ name: P_OV(), value: overlapOf(n, r) || "ungenau" });
        n.props.unshift({ name: P_MAP(), value: key });
      }
      sel = nodeId;
      pickFor = null;
    });
    toast(key ? `Zugeordnet: ${key}` : "Zuordnung gelöst");
  }
  // Referenz-Ansicht im linken Bereich
  const refPane = $("#refpane");
  const refFile = el("input");
  refFile.type = "file";
  refFile.multiple = true;
  refFile.accept = ".tgz,.gz,.json,application/json,application/gzip";
  refFile.hidden = true;
  document.body.append(refFile);
  refFile.addEventListener("change", async () => {
    const fs = [...refFile.files];
    refFile.value = "";
    if (!fs.length) return;
    try {
      await loadRefFiles(fs);
    } catch (err) {
      toast("Referenzmodell nicht geladen: " + err.message);
    }
  });
  const openRef = () => {
    ui.list = true;
    ui.leftTab = "ref";
    save();
    render();
  };
  function renderRef() {
    if (!ui.list || ui.leftTab !== "ref") return;
    refPane.replaceChildren();
    if (!REF) {
      const b = el("div", "ref-empty");
      b.append(el("p", null, "Ein offizielles Modell als Vorlage und Vergleich laden – z. B. das EU-Logical-Model der Patient Summary (Xt-EHR)."));
      const btn = el("button", "btn primary", "Paket laden (package.tgz oder JSON) …");
      btn.addEventListener("click", () => refFile.click());
      const a = el("a", null, "Download-Seite der EU-Modelle");
      a.href = "https://www.xt-ehr.eu/fhir/models/1.0.0/en/downloads.html";
      a.target = "_blank";
      a.rel = "noopener";
      b.append(btn, el("p", "note", "Die Datei wird nur im Browser gelesen. Das Paket gibt es auf der "), a);
      refPane.append(b);
      return;
    }
    const head = el("div", "ref-head");
    const roots = Object.values(REF.models)
      .filter((m) => !/Obligations$/.test(m.name))
      .sort((a, b) => a.name.localeCompare(b.name));
    const rs = el("select");
    rs.setAttribute("aria-label", "Referenzmodell");
    roots.forEach((m) => {
      const o = new Option(m.title || m.name, m.url);
      o.selected = m.url === REF.rootUrl;
      rs.append(o);
    });
    rs.addEventListener("change", () => {
      REF.rootUrl = rs.value;
      refRoots = [];
      refIdx.clear();
      ui.refOpen = [];
      saveRef();
      render();
    });
    const lab = el("input");
    lab.value = REF.label;
    lab.title = "Kürzel für die Mapping-Eigenschaften";
    lab.setAttribute("aria-label", "Kürzel");
    lab.addEventListener("change", () => {
      const v = lab.value.trim().replace(/[^A-Za-z0-9-]/g, "");
      if (v) {
        REF.label = v;
        saveRef();
        render();
      }
    });
    const more = el("button", "x", "⟳");
    more.title = "anderes Paket laden";
    more.addEventListener("click", () => refFile.click());
    head.append(rs, lab, more);
    refPane.append(head, el("div", "ref-sub", `Eigenschaften: ${P_MAP()} · -Overlap-1 · -Kommentar-1` + (ui.refQuelle !== false ? " · -Quelle-1" : "")));
    if (REF.fmt !== 3) {
      const w = el("div", "ref-pick");
      w.append(el("span", null, "Paket bitte erneut laden – erst dann erscheinen Obligations, Herkunft und Kopfdaten."));
      refPane.append(w);
    }
    if (REF.meta) {
      const mt = REF.meta,
        det = el("details", "ref-meta-box"),
        sm = el("summary", null, `Paket: ${mt.title || REF.packageId}` + (mt.date ? ` · Stand ${new Date(mt.date).toLocaleDateString("de-DE")}` : ""));
      det.append(sm);
      const ul = el("ul");
      [
        ["Paket", REF.packageId],
        ["Lizenz", mt.license],
        ["FHIR", mt.fhir],
        ["Akteure", mt.actors.map((a) => a.title).join(", ")],
        ["Obligations", mt.profiles ? `${mt.profiles} Profile, ${mt.obligations} Elemente · Kontext: ${refCtx() || "allgemein"}` : "keine"],
        ["Abhängigkeiten", mt.deps.join(", ")],
      ]
        .filter(([, v]) => v)
        .forEach(([k, v]) => {
          const li = el("li");
          li.append(el("b", null, k + ": "), v);
          ul.append(li);
        });
      const q = checkbox("Herkunft beim Übernehmen als Eigenschaft speichern (" + refP() + "-Quelle-1)", ui.refQuelle !== false);
      q.c.addEventListener("change", () => {
        ui.refQuelle = q.c.checked;
        save();
        renderRef();
      });
      det.append(ul, q.l);
      refPane.append(det);
    }
    if (pickFor) {
      const f = find(pickFor),
        pb = el("div", "ref-pick");
      pb.append(el("span", null, `EU-Element für „${f ? f.node.name.de : "?"}“ anklicken`));
      const c = el("button", "x", "✕");
      c.title = "abbrechen";
      c.addEventListener("click", () => {
        pickFor = null;
        render();
      });
      pb.append(c);
      refPane.append(pb);
    }
    // Abdeckung (über alle bisher aufgebauten Referenzelemente)
    const open = new Set(ui.refOpen),
      list = el("div", "ref-list");
    let total = 0,
      covered = 0;
    const selOwn = sel && multi.size < 2 ? find(sel) : null;
    const walk = (arr, depth) =>
      arr.forEach((r) => {
        if (r.max === 0) return; // im Referenzmodell nicht erlaubt
        if (r.kind === "virtual") {
          const row = el("div", "ref-row virt");
          row.style.paddingLeft = 4 + depth * 14 + "px";
          row.dataset.key = r.key;
          const tw = el("span", "tw", open.has(r.key) ? "▾" : "▸");
          const tg = () => {
            if (open.has(r.key)) open.delete(r.key);
            else open.add(r.key);
            ui.refOpen = [...open];
            save();
            renderRef();
          };
          row.addEventListener("click", tg);
          row.append(tw, makeShape({ group: true, small: true }), el("span", "nm", r.name), el("span", "ref-meta", r.short));
          list.append(row);
          if (open.has(r.key)) walk(r._kids, depth + 1);
          return;
        }
        total++;
        const ids = refMap.get(r.key) || [];
        if (ids.length) covered++;
        const row = el("div", "ref-row" + (ids.length ? " has" : " miss") + (pickFor ? " pick" : ""));
        row.style.paddingLeft = 4 + depth * 14 + "px";
        const canOpen = r.kind !== "item" && !r.cycle;
        const tw = el("span", "tw", canOpen ? (open.has(r.key) ? "▾" : "▸") : "");
        tw.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!canOpen) return;
          if (open.has(r.key)) open.delete(r.key);
          else open.add(r.key);
          ui.refOpen = [...open];
          save();
          renderRef();
        });
        const shp = makeShape({
          group: r.kind !== "item",
          choice: r.kind === "choice",
          dtype: r.dtype,
          conf: r.min > 0 ? "R" : "O",
          multi: r.max === "*" || +r.max > 1,
          small: true,
        });
        const nmEl = el("span", "nm", r.name);
        const meta = el(
          "span",
          "ref-meta",
          `${r.min}..${r.max}` + (r.kind === "ref" ? " · " + typeLabel(r.target) + (r.cycle ? " ↺" : "") : r.kind === "item" ? " · " + r.types.join("|") : ""),
        );
        row.append(tw, shp, nmEl, meta);
        if (r.binding) {
          const bd = el("span", "ref-bind");
          bd.append(tdot("vs"), el("span", null, r.binding.st || "?"));
          row.append(bd);
        }
        if (r.binding && !r.binding.vs && euSystems(r.binding.d).oids.length) {
          const c2 = tdot("cs");
          c2.classList.add("mini");
          row.append(c2);
        }
        if (r.obl && r.obl.prod) {
          const ob = tdot("obl");
          ob.classList.add("mini", "lv-" + r.obl.prod);
          ob.dataset.lv = r.obl.prod === "SHALL" ? "S" : r.obl.prod === "SHOULD" ? "s" : "k";
          row.append(ob);
        }
        if (ids.length) {
          const f = find(ids[0]),
            st = f ? refState(f.node) : null;
          const dot = el("span", "ref-dot " + (st ? st.st : ""));
          dot.title = (st ? st.st : "") + (ids.length > 1 ? ` · ${ids.length} eigene Elemente` : "");
          row.append(dot);
        } else row.append(el("span", "ref-miss", "fehlt"));
        if (canOpen && open.has(r.key) && ids.length) {
          const kk = refKids(r).filter((k) => k.max !== 0);
          const m2 = kk.filter((k) => !refMap.has(k.key)).length;
          if (m2) {
            const mb = el("button", "mini", `⇣ ${m2} fehlende`);
            mb.title = "fehlende Bestandteile nach Vorlage übernehmen";
            mb.addEventListener("click", (e) => {
              e.stopPropagation();
              adoptMissing(r);
            });
            row.append(mb);
          }
        }
        if (selOwn && !pickFor) {
          const mp = el("button", "mini", "↦");
          mp.title = `„${selOwn.node.name.de}“ diesem EU-Element zuordnen`;
          mp.addEventListener("click", (e) => {
            e.stopPropagation();
            setMapping(selOwn.node.id, r.key);
          });
          row.append(mp);
        }
        const ad = el("button", "mini", "＋");
        ad.title = "nach Vorlage ins Modell übernehmen (mit Unterelementen)";
        ad.addEventListener("click", (e) => {
          e.stopPropagation();
          adoptRef(r, e.shiftKey ? 0 : 2);
        });
        row.append(ad);
        row.dataset.key = r.key;
        row.addEventListener("pointerdown", (e) => {
          if (e.target.closest("button,.tw") || r.kind === "virtual") return;
          beginPointer(e, {
            kind: "new",
            make: () => refToNode(r, 2),
            label: human(r.name),
            icon: () => makeShape({ group: r.kind !== "item", choice: r.kind === "choice", dtype: r.dtype, small: true }),
            onClick: () => {
              if (pickFor) setMapping(pickFor, r.key);
              else if (ids.length) {
                multi.clear();
                reveal(ids[0]);
              }
            },
          });
        });
        list.append(row);
        if (canOpen && open.has(r.key)) walk(refKids(r), depth + 1);
      });
    walk(refTop(), 0);
    refPane.append(el("div", "ref-cov", `Abgedeckt: ${covered} von ${total} angezeigten EU-Bestandteilen · Ziehen oder ＋ übernimmt nach Vorlage`), list);
  }

  // ---------- Liste links ----------
  // Zeilen bleiben bestehen und werden nur bei Änderungen neu aufgebaut
  const rowEls = new Map();
  let endRow = null;
  function renderList(cs) {
    if (!ui.list || ui.leftTab !== "list") return;
    const iss = issueMap(cs),
      q = filter.trim(),
      els = [];
    for (const id of L.order) {
      const inf = L.info.get(id),
        n = inf.n,
        is = iss.get(id),
        kinds = termKinds(n);
      const sig = [
        inf.d,
        nm(n),
        n.type,
        n.dtype,
        n.conf,
        n.min,
        n.max,
        n.status,
        kinds.join(),
        is ? is.map((i) => i.sev + i.text).join("~") : "",
        id === sel,
        isHit(n),
        isOpen(n) || !!q,
        n.children ? n.children.length : 0,
        renaming && renaming.id === id ? renaming.where : "",
        id === (sel || L.order[0]),
        ui.lang,
        multi.has(id),
        n.choice,
        diffKey(id),
        refKey(n),
        hkKey(n),
      ].join("|");
      let row = rowEls.get(id);
      if (!row || row._sig !== sig) {
        row = buildRow(inf, is, kinds, q);
        row._sig = sig;
        rowEls.set(id, row);
      }
      els.push(row);
    }
    for (const id of [...rowEls.keys()]) if (!layoutIds.has(id)) rowEls.delete(id);
    if (!endRow) {
      endRow = el("div", "dropend", "hierher ziehen: ans Ende der obersten Ebene");
      endRow.dataset.drop = "end";
    }
    if (!els.length) els.push(el("div", "empty", "Leer – Gruppe oder Element aus der Leiste hierher ziehen."));
    els.push(endRow);
    const cur = treeEl.children;
    if (cur.length !== els.length || els.some((e, i) => cur[i] !== e)) treeEl.replaceChildren(...els);
  }
  function buildRow(inf, is, kinds, q) {
    const n = inf.n,
      id = n.id,
      depth = inf.d;
    const row = el(
      "div",
      "row " +
        n.type +
        refCls(n) +
        hkCls(n) +
        (is ? " has-iss" : "") +
        (DIFF && DIFF.res.has(id) ? " has-df" : "") +
        (kinds.length ? " has-term" : "") +
        (id === sel ? " sel" : "") +
        (multi.has(id) ? " msel" : "") +
        (isHit(n) ? " hit" : ""),
    );
    row.dataset.id = id;
    row.dataset.drop = "node";
    row.setAttribute("role", "treeitem");
    row.setAttribute("aria-level", depth + 1);
    row.setAttribute("aria-selected", id === sel);
    row.tabIndex = id === (sel || L.order[0]) ? 0 : -1;
    row.style.paddingLeft = 4 + depth * 16 + "px";
    row.style.setProperty("--indent", 4 + depth * 16 + "px");
    if (n.type === "group") row.setAttribute("aria-expanded", !!(isOpen(n) || q));
    const tw = el("span", "tw", n.type === "group" && n.children.length ? (isOpen(n) || q ? "▾" : "▸") : "");
    tw.addEventListener("pointerdown", (e) => e.stopPropagation());
    tw.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleOpen(id);
    });
    row.append(tw, shapeOf(n, true));
    row.append(renaming && renaming.id === id && renaming.where === "list" ? renameInput(n) : el("span", "nm", nm(n)));
    row.append(el("span", "card", card(n)));
    if (kinds.length) {
      const d = el("span", "dots");
      kinds.forEach((k) => d.append(tdot(k)));
      row.append(d);
    }
    if (is) {
      const w = el("span", "warnmark" + (is.some((i) => i.sev === "err") ? " err" : ""));
      w.title = is.map((i) => i.text).join("\n");
      row.append(w);
    }
    const df = DIFF && DIFF.res.get(id);
    if (df) row.append(el("span", "dfb inl " + df.art, df.art === "neu" ? "+" : df.art === "geaendert" ? "✎" : "↕"));
    row.addEventListener("pointerdown", (e) => {
      if (e.target.closest("input")) return;
      const f = find(id);
      if (!f) return;
      beginPointer(e, { kind: "node", id, label: nm(f.node), icon: () => shapeOf(f.node, true), onClick: () => clickNode(id, false, "list") });
    });
    row.addEventListener("keydown", (e) => {
      const f = find(id);
      if (f) keyNav(e, f.node, "list");
    });
    return row;
  }
  // Spaltenbreiten ziehen
  function dragSplit(id, side) {
    const sp = $(id);
    sp.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      try {
        sp.setPointerCapture(e.pointerId);
      } catch (err) {
        /* egal */
      }
      const mr = main.getBoundingClientRect();
      sp.classList.add("on");
      const mv = (ev) => {
        if (side === "l") ui.lw = clamp(ev.clientX - listpane.getBoundingClientRect().left, 200, 560);
        else ui.pw = clamp(mr.right - ev.clientX, 260, 680);
        main.style.setProperty(side === "l" ? "--lw" : "--pw", (side === "l" ? ui.lw : ui.pw) + "px");
      };
      const up = () => {
        sp.removeEventListener("pointermove", mv);
        sp.removeEventListener("pointerup", up);
        sp.classList.remove("on");
        save();
        positionPop();
      };
      sp.addEventListener("pointermove", mv);
      sp.addEventListener("pointerup", up);
    });
    sp.addEventListener("dblclick", () => {
      if (side === "l") ui.lw = 290;
      else ui.pw = 340;
      save();
      renderChrome();
    });
  }
  dragSplit("#split-l", "l");
  dragSplit("#split-r", "r");
  $("#props-open").addEventListener("click", () => {
    ui.propsOpen = true;
    save();
    render();
  });
  const toggleFocus = () => {
    ui.focus = !ui.focus;
    pop = null;
    save();
    render();
  };
  $("#focus-exit").addEventListener("click", toggleFocus);
  const setList = (v) => {
    ui.list = v;
    if (v) ui.leftTab = "list";
    save();
    render();
    if (v && sel) scrollListTo(sel);
  };
  $("#list-btn").addEventListener("click", () => setList(!(ui.list && ui.leftTab === "list")));
  $("#ref-btn").addEventListener("click", () => {
    if (ui.list && ui.leftTab === "ref") {
      ui.list = false;
      save();
      render();
    } else openRef();
  });
  $("#lp-list").addEventListener("click", () => {
    ui.leftTab = "list";
    save();
    render();
  });
  $("#lp-ref").addEventListener("click", () => {
    ui.leftTab = "ref";
    save();
    render();
  });
  $("#list-x").addEventListener("click", () => setList(false));

  // ---------- Tastatur ----------
  function setCardRaw(n, a, b) {
    n.min = a;
    n.max = b;
    if (a > 0 && n.conf === "O") n.conf = "R";
    if (a === 0 && (n.conf === "R" || n.conf === "M")) n.conf = "O";
  }
  function quickAdd(n, type, where) {
    let nn = null;
    change(() => {
      nn = type === "group" ? G("Neue Gruppe", 0, 1, [], { open: true }) : I("Neues Element", n.type === "item" ? n.dtype : null, 0, 1);
      const s2 = find(n.id);
      if (n.type === "group" && isOpen(n)) n.children.unshift(nn);
      else s2.list.splice(s2.list.indexOf(n) + 1, 0, nn);
      sel = nn.id;
      multi.clear();
      pop = null;
      renaming = { id: nn.id, where };
    });
    if (!nn) return; // Nur-Ansicht: nichts angelegt
    ensureVisible(nn.id);
  }
  function indent(n, where) {
    const s2 = find(n.id),
      i = s2.list.indexOf(n),
      prev = s2.list[i - 1];
    if (!prev) return toast("Davor steht nichts – Einrücken nicht möglich.");
    if (prev.type !== "group") return toast(`„${prev.name.de}“ ist ein Element – nur Gruppen können Unterelemente haben.`);
    change(() => {
      s2.list.splice(i, 1);
      prev.children.push(n);
      setOpen(prev, true);
    });
    focusSel(where);
  }
  function outdent(n, where) {
    const s2 = find(n.id);
    if (!s2.parent) return toast("Schon auf oberster Ebene.");
    const pp = find(s2.parent.id),
      list = pp.list;
    change(() => {
      s2.list.splice(s2.list.indexOf(n), 1);
      list.splice(list.indexOf(s2.parent) + 1, 0, n);
    });
    focusSel(where);
  }
  function keyNav(e, n, where) {
    if (renaming) return;
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const ck = { 1: [1, 1], "?": [0, 1], "*": [0, "*"], "+": [1, "*"] }[e.key];
      if (ck) {
        e.preventDefault();
        const ids = selList();
        change(() =>
          ids.forEach((id) => {
            const f = find(id);
            if (f) setCardRaw(f.node, ck[0], ck[1]);
          }),
        );
        focusSel(where);
        return;
      }
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        return quickAdd(n, "item", where);
      }
      if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        return quickAdd(n, "group", where);
      }
      if (e.key === "Tab") {
        e.preventDefault();
        return e.shiftKey ? outdent(n, where) : indent(n, where);
      }
    }
    const order = L.order,
      i = order.indexOf(n.id);
    const go = (j, extend) => {
      const id = order[clamp(j, 0, order.length - 1)];
      if (!id) return;
      if (extend) {
        if (!anchor || !multi.size) anchor = n.id;
        selectRange(anchor, id);
      } else {
        multi.clear();
        anchor = id;
        sel = id;
        pop = null;
      }
      render();
      focusSel(where);
      if (where === "list") centerOn(id);
      else {
        ensureVisible(id);
        scrollListTo(id);
      }
    };
    const s = find(n.id);
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const k = s.list.indexOf(n),
        j = e.key === "ArrowUp" ? k - 1 : k + 1;
      if (j >= 0 && j < s.list.length) {
        change(() => {
          s.list.splice(k, 1);
          s.list.splice(j, 0, n);
        });
        focusSel(where);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      go(i + 1, e.shiftKey);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      go(i - 1, e.shiftKey);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (n.type === "group" && !isOpen(n) && n.children.length) {
        setOpen(n, true);
        save();
        render();
        focusSel(where);
      } else go(i + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (n.type === "group" && isOpen(n)) {
        setOpen(n, false);
        save();
        render();
        focusSel(where);
      } else if (s.parent) go(order.indexOf(s.parent.id));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (where === "canvas") {
        sel = n.id;
        pop = pop === n.id ? null : n.id;
        render();
        focusSel(where);
      } else startRename(n.id, "list");
    } else if (e.key === "F2") {
      e.preventDefault();
      startRename(n.id, where);
    } else if (e.key === "Delete") {
      e.preventDefault();
      if (multi.size > 1) removeMany(topSel());
      else remove(n.id);
      focusSel(where);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
      e.preventDefault();
      if (multi.size > 1) duplicateMany(topSel());
      else duplicate(n.id);
      focusSel(where);
    } else if (e.key === "Escape" && pop) {
      pop = null;
      renderPop();
    }
  }

  // ---------- Eigenschaften des ausgewählten Objekts ----------
  function field(label, ctrl, note) {
    const f = el("label", "fld");
    f.append(el("span", null, label), ctrl);
    if (note) f.append(el("div", "note", note));
    return f;
  }
  // Eingaben wirken sofort (Fläche und Prüfung laufen mit); ein Rückgängig-Schritt je Feldbearbeitung
  function liveInput(val, apply, attrs, key, area) {
    const i = el(area ? "textarea" : "input");
    for (const [k, v] of Object.entries(attrs || {})) i.setAttribute(k, v);
    i.value = val == null ? "" : String(val);
    i.dataset.k = key;
    let snap = true;
    i.addEventListener("focus", () => {
      snap = true;
    });
    i.addEventListener("input", () => {
      if (snap) {
        snapshot();
        snap = false;
      }
      apply(i.value);
      save();
      renderLight();
    });
    return i;
  }
  // Eingabefeld passend zum Datentyp (Datum, Zahl, Ja/Nein, sonst Text) – Werte bleiben Text wie in ART-DECOR®
  function typedInput(dtype, val, apply, key) {
    if (dtype === "boolean") return selectBox({ "": "–", true: "ja (true)", false: "nein (false)" }, val || "", (v) => change(() => apply(v)), key);
    const attrs =
      dtype === "date"
        ? { type: "date" }
        : dtype === "datetime"
          ? { type: "datetime-local", step: "1" }
          : dtype === "count"
            ? { type: "number", step: "1", inputmode: "numeric" }
            : ["decimal", "quantity", "duration", "currency"].includes(dtype)
              ? { type: "number", step: "any", inputmode: "decimal" }
              : {};
    return liveInput(val, apply, attrs, key);
  }
  // Wertangaben je Datentyp (wie valueDomain/property in ART-DECOR®); leer = keine Angabe
  const emptyConstraints = () => ({ minLength: null, maxLength: null, timePrecision: "", ranges: [], defaultValue: "" });
  function setConstraint(n, fn) {
    const c = n.constraints || emptyConstraints();
    fn(c);
    n.constraints = C.constraintsEmpty(c) ? null : c;
  }
  const numOrNull = (v, int) => {
    const t = String(v).trim().replace(",", ".");
    if (!t) return null;
    const x = Number(t);
    return Number.isFinite(x) && (!int || (Number.isInteger(x) && x >= 0)) ? x : null;
  };
  const constraintPreview = (n) => {
    const t = C.constraintText(n.constraints);
    return t ? "Zusammengefasst: " + t : "Noch keine Wertangaben – leere Felder gelten als „keine Angabe“.";
  };
  function constraintsSection(n) {
    if (n.type !== "item" || !n.dtype || CODED.has(n.dtype)) return null;
    const kinds = C.CONSTRAINT_KINDS[n.dtype] || [],
      c = n.constraints || emptyConstraints();
    const sec = section("werte", "Wertangaben");
    if (kinds.includes("length")) {
      const two = el("div", "two");
      two.append(
        liveInput(
          c.minLength,
          (v) => setConstraint(n, (k) => (k.minLength = numOrNull(v, true))),
          { type: "number", min: "0", step: "1", "aria-label": "Mindestlänge", placeholder: "min." },
          "c-minlen",
        ),
        liveInput(
          c.maxLength,
          (v) => setConstraint(n, (k) => (k.maxLength = numOrNull(v, true))),
          { type: "number", min: "0", step: "1", "aria-label": "Höchstlänge", placeholder: "max." },
          "c-maxlen",
        ),
      );
      sec.append(field("Länge (Zeichen)", two));
    }
    if (kinds.includes("time")) {
      const exact = c.timePrecision.endsWith("!"),
        p = c.timePrecision.replace("!", "");
      const opts = Object.assign({ "": "– keine Angabe –" }, ...Object.entries(C.TIME_PRECISION).map(([k, l]) => ({ [k]: `${l} (${k})` })));
      const ps = selectBox(opts, p, (v) => change(() => setConstraint(n, (k) => (k.timePrecision = v ? v + (exact ? "!" : "") : ""))), "c-time");
      const ex = checkbox("genau diese Genauigkeit (!)", exact, !p);
      ex.c.addEventListener("change", () => change(() => setConstraint(n, (k) => (k.timePrecision = p + (ex.c.checked ? "!" : "")))));
      sec.append(field("Zeitgenauigkeit", ps, "wie timeStampPrecision in ART-DECOR®"), ex.l);
    }
    if (kinds.includes("range")) {
      const box = el("div", "c-ranges");
      const head = el("div", "c-range c-head");
      head.append(el("span", null, "Minimum"), el("span", null, "Maximum"));
      if (kinds.includes("digits")) head.append(el("span", null, "Nachkommast."));
      if (kinds.includes("unit")) head.append(el("span", null, "Einheit"));
      head.append(el("span"));
      if (c.ranges.length) box.append(head);
      c.ranges.forEach((r, i) => {
        const row = el("div", "c-range");
        const upd = (f) => (v) => setConstraint(n, (k) => f(k.ranges[i], v));
        row.append(
          liveInput(
            r.min,
            upd((x, v) => (x.min = numOrNull(v))),
            { type: "number", step: "any", "aria-label": "Minimum" },
            "c-min-" + i,
          ),
          liveInput(
            r.max,
            upd((x, v) => (x.max = numOrNull(v))),
            { type: "number", step: "any", "aria-label": "Maximum" },
            "c-max-" + i,
          ),
        );
        if (kinds.includes("digits"))
          row.append(
            liveInput(
              r.fractionDigits,
              upd((x, v) => (x.fractionDigits = numOrNull(v, true))),
              { type: "number", min: "0", step: "1", "aria-label": "Nachkommastellen" },
              "c-dig-" + i,
            ),
          );
        if (kinds.includes("unit"))
          row.append(
            liveInput(
              r.unit,
              upd((x, v) => (x.unit = v.trim())),
              { "aria-label": "Einheit", placeholder: "z. B. kg" },
              "c-unit-" + i,
            ),
          );
        const x = el("button", "x", "✕");
        x.title = "Wertebereich entfernen";
        x.addEventListener("click", () => change(() => setConstraint(n, (k) => k.ranges.splice(i, 1))));
        row.append(x);
        box.append(row);
      });
      const add = el("button", "btn sm", kinds.includes("unit") ? "+ Einheit / Wertebereich" : "+ Wertebereich");
      add.addEventListener("click", () => change(() => setConstraint(n, (k) => k.ranges.push({ unit: "", min: null, max: null, fractionDigits: null }))));
      box.append(add);
      sec.append(
        field(
          kinds.includes("unit") ? "Wertebereiche je Einheit" : "Wertebereich",
          box,
          kinds.includes("unit") ? "je Einheit eine Zeile – in ART-DECOR® je eine property" : "",
        ),
      );
    }
    sec.append(
      field(
        "Vorgabewert",
        typedInput(n.dtype, c.defaultValue, (v) => setConstraint(n, (k) => (k.defaultValue = v)), "c-default"),
        "Wert, der ohne Angabe gilt (default)",
      ),
    );
    const pv = el("div", "preview", constraintPreview(n));
    pv.id = "c-preview";
    sec.append(pv);
    return sec;
  }
  function selectBox(opts, val, onChange, key, placeholder) {
    const s = el("select");
    s.dataset.k = key;
    if (placeholder) {
      const o = new Option(placeholder, "");
      o.disabled = true;
      o.selected = !val;
      s.append(o);
    }
    for (const [k, v] of Object.entries(opts)) {
      const o = new Option(v, k);
      o.selected = k === val;
      s.append(o);
    }
    s.addEventListener("change", () => onChange(s.value));
    return s;
  }
  // Abschnitt mit einklappbarer Überschrift (Zustand je Abschnitt gemerkt)
  function section(id, title) {
    const s2 = el("section", "sec");
    s2.id = "sec-" + id;
    if (title) {
      const closed = ui.secClosed.includes(id) && focusSection !== id;
      if (closed) s2.classList.add("closed");
      const h4 = el("h4"),
        b = el("button", "sec-t", title);
      b.setAttribute("aria-expanded", !closed);
      b.addEventListener("click", () => {
        const i = ui.secClosed.indexOf(id);
        if (i >= 0) ui.secClosed.splice(i, 1);
        else ui.secClosed.push(id);
        s2.classList.toggle("closed");
        b.setAttribute("aria-expanded", i >= 0);
        save();
      });
      h4.append(b);
      s2.append(h4);
    }
    return s2;
  }
  // fester Kopf: Symbol, Name, Pfad (anklickbar) und Aktionen
  function propsHead(title, shape, sub, extra) {
    const hd = el("div", "props-head");
    const top = el("div", "props-h");
    if (shape) {
      shape.id = "props-shape";
      top.append(shape);
    }
    const h = el("h2", null, title);
    h.id = "props-title";
    top.append(h);
    const col = el("button", "x props-col", "»");
    col.title = "Eigenschaften ausblenden";
    col.addEventListener("click", () => {
      ui.propsOpen = false;
      save();
      render();
    });
    top.append(col);
    hd.append(top);
    if (sub) hd.append(sub);
    if (extra) hd.append(extra);
    props.append(hd);
  }
  function crumbs(s2) {
    const nav = el("nav", "crumbs");
    nav.setAttribute("aria-label", "Pfad");
    const path = [];
    let x = s2;
    while (x && x.parent) {
      path.unshift(x.parent);
      x = find(x.parent.id);
    }
    if (!path.length) nav.append(el("span", null, "oberste Ebene"));
    path.forEach((p, i) => {
      if (i) nav.append(el("span", "sep", "›"));
      const b = el("button", null, p.name.de || "(ohne Namen)");
      b.addEventListener("click", () => {
        multi.clear();
        reveal(p.id);
      });
      nav.append(b);
    });
    return nav;
  }
  function addButton(kind, label, fn) {
    const b = el("button", "addb");
    b.append(tdot(kind), el("span", null, label));
    b.addEventListener("click", fn);
    return b;
  }
  function tbox(kind, title, onRemove) {
    const b = el("div", "tbox " + kind),
      h = el("div", "tbox-h");
    h.append(tdot(kind), el("span", null, title));
    if (onRemove) {
      const x = el("button", "x", "✕");
      x.title = "Entfernen";
      x.addEventListener("click", onRemove);
      h.append(x);
    }
    b.append(h);
    return b;
  }
  let propsFor;
  function renderProps() {
    const act = props.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    props.replaceChildren();
    const key = selList().join(",");
    if (propsFor !== key) {
      props.scrollTop = 0;
      propsFor = key;
    }
    const s = sel && find(sel);
    if (multi.size > 1) multiProps();
    else if (!s) modelProps();
    else nodeProps(s);
    if (focusSection) {
      const sec = $("#sec-" + focusSection, props);
      if (sec) {
        sec.scrollIntoView({ block: "nearest" });
        sec.classList.remove("flash");
        void sec.offsetWidth;
        sec.classList.add("flash");
        if (focusSection !== "allg") {
          const ins = $$("input,textarea", sec);
          const inp = ins.find((x) => !x.value) || ins[0];
          if (inp) inp.focus({ preventScroll: true });
        }
      }
      focusSection = null;
    } else if (act) {
      const x = props.querySelector(`[data-k="${act}"]`);
      if (x) x.focus({ preventScroll: true });
    }
  }
  function multiProps() {
    const ids = selList(),
      nodes = ids
        .map((id) => find(id))
        .filter(Boolean)
        .map((f) => f.node);
    const groups = nodes.filter((n) => n.type === "group").length,
      items = nodes.length - groups;
    propsHead(`${nodes.length} Objekte ausgewählt`, null, el("div", "kind", `${groups} Gruppe(n), ${items} Element(e) – Änderungen gelten für alle`));
    const names = el("div", "msel-names");
    nodes.slice(0, 12).forEach((n) => {
      const c = el("span", "msel-chip");
      c.append(shapeOf(n, true), el("span", null, nm(n)));
      names.append(c);
    });
    if (nodes.length > 12) names.append(el("span", "note", `… und ${nodes.length - 12} weitere`));
    props.append(names);
    const same = (fn) => {
      const v = nodes.map(fn);
      return v.every((x) => x === v[0]) ? v[0] : null;
    };
    const g = section("allg", "Gemeinsam ändern");
    const cw = el("div", "qcs");
    CARD_PRESETS.forEach(([a, b]) => {
      const q = el("button", "qc", `${a}..${b}`);
      q.setAttribute(
        "aria-pressed",
        nodes.every((n) => n.min === a && n.max === b),
      );
      q.addEventListener("click", () =>
        change(() =>
          nodes.forEach((n) => {
            n.min = a;
            n.max = b;
            if (a > 0 && n.conf === "O") n.conf = "R";
            if (a === 0 && (n.conf === "R" || n.conf === "M")) n.conf = "O";
          }),
        ),
      );
      cw.append(q);
    });
    g.append(field("Kardinalität", cw));
    const r2 = el("div", "two");
    r2.append(
      field(
        "Konformanz",
        selectBox(
          CONF,
          same((n) => n.conf),
          (v) =>
            change(() =>
              nodes.forEach((n) => {
                n.conf = v;
                if (v === "M" && n.min < 1) n.min = 1;
                if (v === "NP") {
                  n.min = 0;
                  n.max = 0;
                }
              }),
            ),
          "m-conf",
          "– unterschiedlich –",
        ),
      ),
      field(
        "Status",
        selectBox(
          STATUS,
          same((n) => n.status),
          (v) =>
            change(() =>
              nodes.forEach((n) => {
                n.status = v;
              }),
            ),
          "m-status",
          "– unterschiedlich –",
        ),
      ),
    );
    g.append(r2);
    if (items)
      g.append(
        field(
          `Datentyp (für ${items} Element(e))`,
          selectBox(
            Object.fromEntries(Object.entries(DT).map(([a, b]) => [a, `${b} (${a})`])),
            (() => {
              const it = nodes.filter((n) => n.type === "item");
              return it.every((n) => n.dtype === it[0].dtype) ? it[0].dtype : null;
            })(),
            (v) =>
              change(() =>
                nodes.forEach((n) => {
                  if (n.type === "item") n.dtype = v;
                }),
              ),
            "m-dtype",
            "– unterschiedlich –",
          ),
        ),
      );
    // Eigenschaft für alle setzen (z. B. Arbeitspaket)
    const pr = el("div", "proprow");
    const pn = el("input");
    pn.placeholder = "Name, z. B. Arbeitspaket";
    pn.setAttribute("list", "prop-names-m");
    pn.value = "Arbeitspaket";
    const pv = el("input");
    pv.placeholder = "Wert";
    const ok = el("button", "btn sm", "Setzen");
    ok.title = "Eigenschaft bei allen gewählten Objekten setzen";
    ok.addEventListener("click", () => {
      const k = pn.value.trim(),
        v = pv.value;
      if (!k) return;
      change(() =>
        nodes.forEach((n) => {
          const ex = n.props.find((x) => x.name === k);
          if (ex) ex.value = v;
          else n.props.push({ name: k, value: v });
        }),
      );
      toast(`„${k}“ bei ${nodes.length} Objekten gesetzt`);
    });
    const dl = el("datalist");
    dl.id = "prop-names-m";
    PROP_NAMES.forEach((v) => dl.append(new Option(v)));
    pr.append(pn, pv, ok);
    g.append(el("div", "fld-l", "Eigenschaft für alle setzen"), pr, dl);
    props.append(g);
    const a = section("act", "Aktionen");
    const btn = (label, fn, cls) => {
      const b = el("button", "btn sm" + (cls ? " " + cls : ""), label);
      b.addEventListener("click", fn);
      a.append(b);
    };
    btn("In neue Gruppe zusammenfassen", () => groupMany(topSel()));
    btn("Duplizieren (Strg+D)", () => duplicateMany(topSel()));
    btn("Löschen (Entf)", () => removeMany(topSel()), "danger");
    btn("Auswahl aufheben (Esc)", () => {
      multi.clear();
      render();
    });
    a.append(el("div", "note", "Strg+C / Strg+X kopiert bzw. schneidet aus, Strg+V fügt beim gewählten Objekt ein."));
    props.append(a);
  }
  function modelProps() {
    propsHead("Modell", null, el("div", "kind", "Kein Element gewählt – Einstellungen des Modells"));
    const a = section("allg", "Allgemein");
    a.append(
      field(
        "Name des Modells (DE)",
        liveInput(
          model.name.de,
          (v) => {
            model.name.de = v;
          },
          {},
          "m-de",
        ),
      ),
      field(
        "Name des Modells (EN)",
        liveInput(
          model.name.en,
          (v) => {
            model.name.en = v;
          },
          {},
          "m-en",
        ),
      ),
      field(
        "Zielprojekt (Präfix in ART-DECOR®)",
        liveInput(
          model.target.project,
          (v) => {
            model.target.project = v;
          },
          { placeholder: "z. B. demo-" },
          "m-pr",
        ),
        "Für erste Tests ein Übungsprojekt verwenden.",
      ),
      field(
        "Zieldatensatz",
        liveInput(
          model.target.dataset,
          (v) => {
            model.target.dataset = v;
          },
          { placeholder: "Name des Datensatzes" },
          "m-ds",
        ),
        "wird beim ersten Import angelegt (nach Rückfrage)",
      ),
    );
    props.append(a);
    const st = section("stat", "Inhalt"),
      all = allNodes(model.nodes),
      grid = el("div", "stats");
    [
      ["Gruppen", all.filter((n) => n.type === "group").length],
      ["Elemente", all.filter((n) => n.type === "item").length],
      ["ValueSets", all.filter((n) => n.vs).length],
      ["feste Werte", all.filter((n) => n.fixed).length],
      ["Assoziationen", all.reduce((k, n) => k + n.ta.length, 0)],
      ["FHIR-Mappings", all.filter((n) => n.fhir).length],
    ].forEach(([l, v]) => {
      const d = el("div");
      d.append(el("b", null, String(v)), l);
      grid.append(d);
    });
    st.append(grid);
    props.append(st);
    const hp = section("help", "So geht’s"),
      ul = el("ul", "help");
    [
      "Gruppe oder Element aus der Leiste auf die Fläche ziehen – auf eine Gruppe: hinein, auf ein Element: davor/danach",
      "Element anklicken: Schnellmenü mit allen Angaben als Text, Datentyp, Kardinalität und Terminologie",
      "VS, FV, TA oder FHIR auf ein Element ziehen – sie erscheinen als farbige Punkte; VS öffnet den ValueSet-Editor",
      "Formen und Farben erklärt die Legende (? unten rechts)",
      "Strg+Klick / Umschalt+Klick: mehrere auswählen · Strg+C/X/V: kopieren, ausschneiden, einfügen – auch eingerückter Text wird zur Struktur",
      "Strg+K: Befehlspalette (Aktionen, Bausteine, „Gehe zu“)",
      "Tastatur am Element: 1 · ? · * · + setzt die Kardinalität, N/G legt darunter an, Tab/Umschalt+Tab rückt ein/aus",
      "Oben auf der Fläche wählen, was markiert wird: Struktur, Terminologie, Prüfung, Änderungen, Referenz-Abgleich",
      "Doppelklick: umbenennen · Fläche ziehen: verschieben · Mausrad: zoomen (zur Mausposition)",
    ].forEach((t) => ul.append(el("li", null, t)));
    hp.append(ul);
    props.append(hp);
  }
  function nodeProps(s) {
    const n = s.node;
    const sb = el("button", "btn sm", "★ Als Baustein");
    sb.title = "Als eigenen Baustein speichern (mit allen Unterelementen)";
    sb.addEventListener("click", () => saveAsBlock(n.id));
    const kind = el("div", "kind props-kind");
    kind.append(el("span", null, `${typeText(n)} · ${card(n)} · ${CONF[n.conf]}`), sb);
    propsHead(n.name.de || "(ohne Namen)", shapeOf(n), crumbs(s), kind);
    const g = section("allg", "Allgemein");
    g.append(
      field(
        "Name (DE)",
        liveInput(
          n.name.de,
          (v) => {
            n.name.de = v;
          },
          {},
          "name-de",
        ),
      ),
    );
    g.append(
      field(
        "Name (EN)",
        liveInput(
          n.name.en,
          (v) => {
            n.name.en = v;
          },
          { placeholder: "optional" },
          "name-en",
        ),
      ),
    );
    const cw = el("div", "two");
    cw.append(
      liveInput(
        n.min,
        (v) => {
          const k = parseInt(v, 10);
          if (!isNaN(k) && k >= 0) n.min = k;
        },
        { inputmode: "numeric", title: "Minimum", "aria-label": "Minimum" },
        "min",
      ),
      liveInput(
        n.max,
        (v) => {
          const t = v.trim();
          if (t === "*" || t === "n") n.max = "*";
          else {
            const k = parseInt(t, 10);
            if (!isNaN(k) && k >= 0) n.max = k;
          }
        },
        { title: "Maximum (Zahl oder *)", "aria-label": "Maximum", placeholder: "* = unbegrenzt" },
        "max",
      ),
    );
    g.append(field("Kardinalität (min .. max)", cw));
    const pv = el("div", "preview");
    pv.id = "props-preview";
    pv.append("In ART-DECOR®: ", el("b", null, fullName(n, "de")));
    g.append(pv);
    const r2 = el("div", "two");
    r2.append(
      field(
        "Konformanz",
        selectBox(
          CONF,
          n.conf,
          (v) =>
            change(() => {
              n.conf = v;
              if (v === "M" && n.min < 1) n.min = 1;
              if (v === "NP") {
                n.min = 0;
                n.max = 0;
              }
            }),
          "conf",
        ),
      ),
      field(
        "Status",
        selectBox(
          STATUS,
          n.status,
          (v) =>
            change(() => {
              n.status = v;
            }),
          "status",
        ),
      ),
    );
    g.append(r2);
    if (n.type === "item")
      g.append(
        field(
          "Datentyp",
          selectBox(
            Object.fromEntries(Object.entries(DT).map(([a, b]) => [a, `${b} (${a})`])),
            n.dtype,
            (v) =>
              change(() => {
                n.dtype = v;
              }),
            "dtype",
            "– bitte wählen –",
          ),
        ),
      );
    if (n.type === "group")
      g.append(
        field(
          "Art",
          selectBox(
            { group: "Gruppe", choice: "Auswahl – aus den Unterelementen wählen" },
            n.choice ? "choice" : "group",
            (v) =>
              change(() => {
                n.choice = v === "choice";
              }),
            "gtype",
          ),
          n.choice
            ? "Die Kardinalität gibt an, wie viele Optionen gewählt werden: [1..1] genau eine, [1..*] mindestens eine. Name in ART-DECOR®: „…-Auswahl“."
            : "",
        ),
      );
    if (n.conf === "C") g.append(condEditor(n));
    g.append(
      field(
        "Beschreibung (DE)",
        liveInput(
          n.desc.de,
          (v) => {
            n.desc.de = v;
          },
          {},
          "desc-de",
          true,
        ),
      ),
      field(
        "Beschreibung (EN)",
        liveInput(
          n.desc.en,
          (v) => {
            n.desc.en = v;
          },
          {},
          "desc-en",
          true,
        ),
      ),
    );
    props.append(g);
    const addRow = [];
    const hasTerm = !!(n.vs || n.fixed || n.ta.length);
    const t = section("term", "Terminologie");
    if (n.type === "item") {
      const vsH = el("div");
      vsH.id = "sec-vs";
      if (n.vs) {
        const v = n.vs,
          b = tbox("vs", v.mode === "ref" ? "ValueSet (Verweis)" : "ValueSet", () =>
            change(() => {
              n.vs = null;
            }),
          );
        b.append(el("div", "vs-sum", vsText(v)));
        if (v.mode === "new" && v.concepts.length) {
          const ul = el("div", "vs-mini");
          v.concepts.slice(0, 6).forEach((c) => {
            const r = el("div");
            r.append(el("code", null, c.code || "?"), " " + (c.display || "–"));
            ul.append(r);
          });
          if (v.concepts.length > 6) ul.append(el("div", "note", `… und ${v.concepts.length - 6} weitere`));
          b.append(ul);
        }
        const ed = el("button", "btn sm", "ValueSet bearbeiten …");
        ed.addEventListener("click", () => openVsDialog(n.id));
        const wrap = el("div", "vs-edit");
        wrap.append(ed);
        b.append(wrap);
        vsH.append(b);
      } else addRow.push(addButton("vs", "ValueSet", () => addTerm("vs", n.id)));
      const fvH = el("div");
      fvH.id = "sec-fv";
      if (n.fixed) {
        const b = tbox("fv", "Fester Wert", () =>
          change(() => {
            n.fixed = null;
          }),
        );
        if (CODED.has(n.dtype)) {
          b.append(el("div", "note", "Fester Code statt festem Text – z. B. ein Ad-hoc-Code aus einem projekteigenen Codesystem."));
          const two = el("div", "two");
          two.append(
            field(
              "Code",
              liveInput(
                n.fixed.code,
                (v) => {
                  n.fixed.code = v;
                },
                {},
                "fv-code",
              ),
            ),
            field(
              "Codesystem",
              csPicker(
                n.fixed.system,
                propSet((v) => {
                  n.fixed.system = v;
                }),
              ),
            ),
          );
          b.append(
            two,
            field(
              "Anzeigename",
              liveInput(
                n.fixed.display,
                (v) => {
                  n.fixed.display = v;
                },
                {},
                "fv-disp",
              ),
            ),
          );
        } else
          b.append(
            field(
              "Wert",
              typedInput(
                n.dtype,
                n.fixed.value,
                (v) => {
                  n.fixed.value = v;
                },
                "fv-val",
              ),
            ),
          );
        fvH.append(b);
      } else addRow.push(addButton("fv", "Fester Wert", () => addTerm("fv", n.id)));
      t.append(vsH, fvH);
    }
    const taH = el("div");
    taH.id = "sec-ta";
    n.ta.forEach((a, i) => {
      const b = tbox("ta", "Terminologie-Assoziation" + (n.ta.length > 1 ? " " + (i + 1) : ""), () =>
        change(() => {
          n.ta.splice(i, 1);
        }),
      );
      const two = el("div", "two");
      two.append(
        field(
          "Code",
          liveInput(
            a.code,
            (v) => {
              a.code = v;
            },
            {},
            "ta-code-" + i,
          ),
        ),
        field(
          "Codesystem",
          csPicker(
            a.system,
            propSet((v) => {
              a.system = v;
            }),
          ),
        ),
      );
      b.append(
        two,
        field(
          "Anzeigename",
          liveInput(
            a.display,
            (v) => {
              a.display = v;
            },
            {},
            "ta-disp-" + i,
          ),
        ),
      );
      taH.append(b);
    });
    if (n.ta.length) taH.append(addButton("ta", "weitere Assoziation", () => addTerm("ta", n.id)));
    else addRow.push(addButton("ta", "Assoziation", () => addTerm("ta", n.id)));
    t.append(taH);
    if (hasTerm) props.append(t);
    const wa = constraintsSection(n);
    if (wa) props.append(wa);
    const vg = vorgabenSection(n, addRow);
    if (vg) props.append(vg);
    const hs = herkunftSection(n);
    if (hs) props.append(hs);
    if (REF) props.append(refSection(n));
    if (n.fhir != null) {
      const f = section("fhir", "FHIR");
      const b = tbox("fhir", "FHIR-Mapping", () =>
        change(() => {
          n.fhir = null;
        }),
      );
      b.append(
        field(
          "Pfad im FHIR-Profil",
          liveInput(
            n.fhir,
            (v) => {
              n.fhir = v;
            },
            { placeholder: "z. B. Condition.code" },
            "fhir",
          ),
          "Export als Eigenschaft „FHIR-Mapping-1“",
        ),
      );
      f.append(b);
      props.append(f);
    } else addRow.push(addButton("fhir", "FHIR-Mapping", () => addTerm("fhir", n.id)));
    // Mapping-Eigenschaften des Referenzmodells stehen im Abschnitt „Referenz“
    const isRefProp = (p) => REF && p.name.startsWith(refP() + "-Mapping");
    const m = section("more", "Weitere Eigenschaften");
    n.props.forEach((p, i) => {
      if (isRefProp(p)) return;
      const r = el("div", "proprow");
      const x = el("button", "x", "✕");
      x.title = "Entfernen";
      x.addEventListener("click", () =>
        change(() => {
          n.props.splice(i, 1);
        }),
      );
      r.append(
        liveInput(
          p.name,
          (v) => {
            p.name = v;
          },
          { placeholder: "Name", list: "prop-names", "aria-label": "Name der Eigenschaft" },
          "pn-" + i,
        ),
        liveInput(
          p.value,
          (v) => {
            p.value = v;
          },
          { placeholder: "Wert", "aria-label": "Wert" },
          "pv-" + i,
        ),
        x,
      );
      m.append(r);
    });
    const pdl = el("datalist");
    pdl.id = "prop-names";
    PROP_NAMES.forEach((v) => pdl.append(new Option(v)));
    const addProp = () => {
      change(() => {
        n.props.push({ name: n.props.some((p) => p.name === "Arbeitspaket") ? "" : "Arbeitspaket", value: "" });
      });
      const last = $$("#sec-more .proprow input", props).slice(-1)[0];
      if (last) last.focus();
    };
    m.append(pdl);
    if (n.props.some((p) => !isRefProp(p))) {
      const add = el("button", "btn sm", "+ Eigenschaft");
      add.addEventListener("click", addProp);
      m.append(add);
      props.append(m);
    } else {
      const ab = el("button", "addb", "+ Eigenschaft");
      ab.addEventListener("click", addProp);
      addRow.push(ab);
      props.append(pdl);
    }
    if (addRow.length) {
      const ar = section("add", "Hinzufügen");
      const w = el("div", "add-row");
      addRow.forEach((x) => w.append(x));
      ar.append(w);
      props.append(ar);
    }
  }

  // Vorgaben: Obligation (Verbindlichkeit) und vorgesehene Codesysteme – eigene Angaben, aus dem Referenzmodell vorbelegt und abgeglichen
  const OBL_OPTS = { "": "–", SHALL: "muss (SHALL)", SHOULD: "soll (SHOULD)", MAY: "kann (MAY)" };
  function vorgabenSection(n, addRow) {
    const rs = REF ? refState(n) : null,
      euO = rs && rs.r ? rs.r.obl : null;
    if (!n.obl) addRow.push(addButton("obl", "Obligation", () => addTerm("obl", n.id)));
    if (n.type === "item" && !n.cs) addRow.push(addButton("cs", "Codesysteme", () => addTerm("cs", n.id)));
    if (!n.obl && !n.cs) return null;
    const sec = section("vorg", "Vorgaben");
    if (n.obl) {
      const o = n.obl,
        oh = el("div");
      oh.id = "sec-obl";
      const b = tbox("obl", "Obligation", () =>
        change(() => {
          n.obl = null;
        }),
      );
      const grid = el("div", "obl-grid");
      C.OBL_ACTS.forEach(([k, l]) =>
        grid.append(
          field(
            k === "prod" ? "Erzeuger: befüllen können" : `Empfänger: ${l}`,
            selectBox(
              OBL_OPTS,
              o[k],
              (v) =>
                change(() => {
                  o[k] = v;
                }),
              "obl-" + k,
            ),
          ),
        ),
      );
      b.append(
        grid,
        field(
          "Quelle",
          liveInput(
            o.src,
            (v) => {
              o.src = v.trim().replace(/[^\w.-]/g, "");
            },
            { placeholder: REF ? "z. B. " + refP() : "z. B. EHDS-1.0.0" },
            "obl-src",
          ),
          "bestimmt den Namen der Eigenschaft in ART-DECOR®",
        ),
      );
      const ob = C.oblProp(n);
      b.append(el("div", "preview", ob ? `In ART-DECOR®: ${ob.name} = ${ob.value}` : "Noch keine Angabe – wird erst mit einer Auswahl exportiert."));
      if (euO && JSON.stringify([o.prod, o.disp, o.proc]) !== JSON.stringify([euO.prod || "", euO.disp || "", euO.proc || ""])) {
        const eb = el("button", "btn sm", "EU-Vorgabe übernehmen");
        eb.title = C.oblText(euO);
        eb.addEventListener("click", () =>
          change(() => {
            n.obl = Object.assign({ prod: "", disp: "", proc: "", src: refP() }, euO, { src: refP() });
          }),
        );
        b.append(el("div", "note", "EU: " + C.oblText(euO)), eb);
      }
      oh.append(b);
      sec.append(oh);
    }
    if (n.cs) {
      const ch = el("div");
      ch.id = "sec-cs";
      const b = tbox("cs", "Codesysteme", () =>
        change(() => {
          n.cs = null;
        }),
      );
      const list = el("div", "cs-list");
      n.cs.forEach((x, i) => {
        const t = C.CS_TABLE.find((c) => c.id === x),
          chip = el("div", "cs-chip" + (csValid(x) ? "" : " bad"));
        chip.append(el("b", null, csName(x)), el("code", null, x));
        if (t) chip.title = C.CS_Q[t.q] + (t.note ? " – " + t.note : "");
        const rm = el("button", "x", "✕");
        rm.title = "entfernen";
        rm.addEventListener("click", () =>
          change(() => {
            n.cs.splice(i, 1);
          }),
        );
        chip.append(rm);
        list.append(chip);
        if (t && t.note) list.append(el("div", "note", "↳ " + t.note));
      });
      if (!n.cs.length) list.append(el("div", "note", "Noch kein Codesystem – unten auswählen."));
      // Auswahl: bekannte Codesysteme aus der Tabelle, sonst OID/URL
      const known = [...new Map(C.CS_TABLE.map((c) => [c.id, c])).values()].filter((c) => !n.cs.includes(c.id));
      const pick = el("select");
      pick.setAttribute("aria-label", "Codesystem hinzufügen");
      pick.append(new Option("+ Codesystem hinzufügen …", ""));
      known.forEach((c) => pick.append(new Option(`${c.name} · ${c.id}`, c.id)));
      pick.append(new Option("Andere: OID oder URL eingeben …", "__other"));
      const other = el("div", "cs-other");
      other.hidden = true;
      const oi = el("input");
      oi.placeholder = "OID oder URL";
      oi.setAttribute("aria-label", "Codesystem (OID oder URL)");
      const ok = el("button", "btn sm", "Hinzufügen");
      const addCs = (v) => {
        v = csMigrate(v);
        if (!v || n.cs.includes(v)) return;
        change(() => {
          n.cs.push(v);
        });
      };
      ok.addEventListener("click", () => addCs(oi.value));
      oi.addEventListener("keydown", (e) => {
        if (e.key === "Enter") addCs(oi.value);
      });
      other.append(oi, ok);
      pick.addEventListener("change", () => {
        if (pick.value === "__other") {
          other.hidden = false;
          oi.focus();
        } else if (pick.value) addCs(pick.value);
      });
      b.append(list, pick, other);
      const acts = el("div", "cs-acts");
      if (n.cs.length && !n.vs) {
        const vb = el("button", "btn sm", "ValueSet mit diesen Codesystemen anlegen …");
        vb.addEventListener("click", () =>
          openVsDialog(
            n.id,
            normVs({
              displayName: { de: n.name.de || "" },
              strength: rs && rs.r && rs.r.binding && STRENGTH[rs.r.binding.st] ? rs.r.binding.st : "required",
              includes: n.cs.slice(),
            }),
          ),
        );
        acts.append(vb);
      }
      if (n.cs.length && n.vs && n.vs.mode === "new") {
        const own = new Set(n.vs.includes.concat(n.vs.concepts.map((c) => c.system))),
          miss = n.cs.filter((x) => !own.has(x));
        if (miss.length) {
          const ab = el("button", "btn sm", `Im ValueSet ergänzen (${miss.map(csName).join(", ")})`);
          ab.title = "als ganze Codesysteme ins ValueSet aufnehmen";
          ab.addEventListener("click", () =>
            change(() => {
              miss.forEach((x) => n.vs.includes.push(x));
            }),
          );
          acts.append(ab);
        }
      }
      const eu = euCs(n);
      if (eu && eu.some((x) => !n.cs.includes(x))) {
        const eb = el("button", "btn sm", "EU-Empfehlung übernehmen");
        eb.title = eu.map(csName).join(", ");
        eb.addEventListener("click", () =>
          change(() => {
            eu.forEach((x) => {
              if (!n.cs.includes(x)) n.cs.push(x);
            });
          }),
        );
        acts.append(eb);
      }
      if (acts.childNodes.length) b.append(acts);
      ch.append(b);
      sec.append(ch);
    }
    return sec;
  }

  // Bedingung: Regeln „wenn … dann …“, sonst …, dazu Freitext – als Satz an die Beschreibung angehängt
  const COND_OP = { present: "ist angegeben", absent: "ist nicht angegeben", equals: "hat den Wert" };
  function condEditor(n) {
    const box = el("div", "cond");
    box.id = "sec-cond";
    box.append(el("div", "cond-h", "Bedingung"));
    if (!n.condition) {
      const b = el("button", "addb", "+ Bedingung festlegen");
      b.addEventListener("click", () =>
        change(() => {
          n.condition = { rules: [{ ref: "", op: "present", value: "", then: "R" }], otherwise: "O", text: "" };
        }),
      );
      box.append(b, el("div", "note", "Ohne Bedingung meldet die Prüfung eine Warnung."));
      return box;
    }
    const c = n.condition,
      own = new Set(allNodes([n]).map((x) => x.id));
    const opts = { "": "– Element wählen –" };
    const walk = (l, path) =>
      l.forEach((x) => {
        const p = path.concat(x.name.de || "(ohne Namen)");
        if (!own.has(x.id)) opts[x.id] = p.slice(-2).join(" › ");
        walk(x.children || [], p);
      });
    walk(model.nodes, []);
    c.rules.forEach((r, i) => {
      const row = el("div", "cond-row");
      row.append(el("span", "cond-w", i ? "oder wenn" : "Wenn"));
      const ref = selectBox(
        opts,
        r.ref,
        (v) =>
          change(() => {
            r.ref = v;
          }),
        "cr-" + i,
      );
      const op = selectBox(
        COND_OP,
        r.op,
        (v) =>
          change(() => {
            r.op = v;
          }),
        "co-" + i,
      );
      row.append(ref, op);
      if (r.op === "equals")
        row.append(
          liveInput(
            r.value,
            (v) => {
              r.value = v;
            },
            { placeholder: "Code oder Wert" },
            "cv-" + i,
          ),
        );
      row.append(
        el("span", "cond-w", "dann"),
        selectBox(
          { R: "erforderlich (R)", M: "verpflichtend (M)", NP: "nicht erlaubt (NP)" },
          r.then,
          (v) =>
            change(() => {
              r.then = v;
            }),
          "cd-" + i,
        ),
      );
      const x = el("button", "x", "✕");
      x.title = "Regel entfernen";
      x.addEventListener("click", () =>
        change(() => {
          c.rules.splice(i, 1);
        }),
      );
      row.append(x);
      box.append(row);
    });
    const add = el("button", "btn sm", "+ Regel");
    add.addEventListener("click", () =>
      change(() => {
        c.rules.push({ ref: "", op: "present", value: "", then: "R" });
      }),
    );
    const sonst = el("div", "cond-row");
    sonst.append(
      el("span", "cond-w", "Sonst"),
      selectBox(
        { O: "optional (O)", NP: "nicht erlaubt (NP)" },
        c.otherwise,
        (v) =>
          change(() => {
            c.otherwise = v;
          }),
        "cs",
      ),
      add,
    );
    box.append(
      sonst,
      field(
        "Ergänzender Text",
        liveInput(
          c.text,
          (v) => {
            c.text = v;
          },
          { placeholder: "z. B. Begründung oder Sonderfall" },
          "ct",
          true,
        ),
      ),
    );
    const pv = el("div", "preview");
    pv.append("An die Beschreibung angehängt: ");
    const b = el("b", null, condSentence(n) || "(noch keine Bedingung)");
    b.id = "cond-preview";
    pv.append(b);
    const rm = el("button", "btn sm danger", "Bedingung entfernen");
    rm.addEventListener("click", () =>
      change(() => {
        n.condition = null;
      }),
    );
    box.append(pv, rm);
    return box;
  }

  function refSection(n) {
    const sec = section("ref", `Referenz ${REF.label} ${REF.version}`),
      rs = refState(n);
    if (!rs || rs.st === "zusatz") {
      sec.append(el("div", "note", "Kein Gegenstück im Referenzmodell – gilt als zusätzlich."));
      const b = el("button", "btn sm", "EU-Element zuordnen …");
      b.addEventListener("click", () => {
        pickFor = n.id;
        openRef();
        toast("Links das passende EU-Element anklicken");
      });
      sec.append(b);
      return sec;
    }
    const box = el("div", "tbox ref " + rs.st);
    const h = el("div", "tbox-h");
    h.append(el("code", null, rs.key));
    const x = el("button", "x", "✕");
    x.title = "Zuordnung lösen";
    x.addEventListener("click", () => setMapping(n.id, null));
    h.append(x);
    box.append(h);
    if (rs.r)
      box.append(el("div", "note", `${rs.r.min}..${rs.r.max} · ${rs.r.kind === "ref" ? typeLabel(rs.r.target) : rs.r.types.join("|")} – ${rs.r.short || ""}`));
    if (rs.r && rs.r.obl) {
      const ol = el("div", "ref-bline");
      ol.append(tdot("obl"), el("span", null, "EU-Obligation: " + C.oblText(rs.r.obl)));
      box.append(ol);
    }
    if (rs.r && rs.r.req) box.append(el("div", "note", "Herkunft: " + rs.r.req));
    if (rs.r && rs.r.com) box.append(el("div", "note", "Kommentar: " + rs.r.com));
    else box.append(el("div", "note", "Pfad nicht im geladenen Referenzmodell."));
    if (rs.r && rs.r.binding) {
      const bl = el("div", "ref-bline");
      bl.append(tdot("vs"), el("span", null, "EU-Bindung: " + bindText(rs.r.binding)));
      if (n.type === "item" && CODED.has(n.dtype)) {
        const tb = el("button", "btn sm", n.vs ? "EU-Bindung übernehmen (ersetzt ValueSet)" : "EU-Bindung übernehmen");
        tb.addEventListener("click", async () => {
          if (
            n.vs &&
            !(await ask({
              title: "ValueSet ersetzen?",
              text: "Das vorhandene ValueSet wird durch ein neues aus der EU-Bindung ersetzt.",
              note: UNDO_NOTE,
              ok: "Ersetzen",
              danger: true,
            }))
          )
            return;
          change(() => {
            n.vs = normVs(vsFromBinding(rs.r));
          });
          toast("EU-Bindung als ValueSet übernommen");
        });
        bl.append(tb);
      }
      box.append(bl);
      bindingIssues(n, rs.r).forEach((t) => box.append(el("div", "note bind-hint", "⚠ " + t)));
    }
    box.append(
      field(
        "Overlap",
        selectBox(
          OVERLAP,
          OVERLAP[rs.stored] ? rs.stored : rs.sug,
          (v) =>
            change(() => {
              n.props = n.props.filter((p) => p.name !== P_OV());
              n.props.push({ name: P_OV(), value: v });
            }),
          "ref-ov",
        ),
        rs.sug ? `nach Struktur: ${rs.sug}` : "",
      ),
    );
    box.append(
      field(
        "Kommentar",
        liveInput(
          propOf(n, P_KOM()),
          (v) => {
            const e = n.props.find((p) => p.name === P_KOM());
            if (e) e.value = v;
            else n.props.push({ name: P_KOM(), value: v });
          },
          { placeholder: "optional" },
          "ref-kom",
        ),
      ),
    );
    const re = el("button", "btn sm", "Anderes EU-Element …");
    re.addEventListener("click", () => {
      pickFor = n.id;
      openRef();
    });
    box.append(re);
    sec.append(box);
    return sec;
  }

  // ---------- Prüfleiste ----------
  function renderChecks(cs) {
    renderViewbar(cs);
    const cnt = { err: 0, warn: 0, info: 0 };
    cs.forEach((c) => cnt[c.sev]++);
    const host = $("#check-counts");
    host.replaceChildren();
    for (const [k, l] of [
      ["err", "Fehler"],
      ["warn", "Warnungen"],
      ["info", "Hinweise"],
    ])
      host.append(el("span", "cnt " + k, `${cnt[k]} ${l}`), " ");
    $("#check-toggle").textContent = ui.checksOpen ? "einklappen" : "aufklappen";
    const dh = $("#diff-counts");
    dh.replaceChildren();
    dh.hidden = !DIFF;
    if (!DIFF) ui.footTab = "checks";
    if (DIFF) {
      dh.append(el("b", null, compare ? "Seit Version" : "Änderungen"), " ");
      const k = DIFF.counts,
        any = k.neu + k.geaendert + k.verschoben + k.entfernt;
      if (!any) dh.append(el("span", "cnt none", "keine"));
      for (const a of ["neu", "geaendert", "verschoben", "entfernt"])
        if (k[a]) dh.append(el("span", "cnt df " + a, `${k[a]} ${DIFF_ART[a].toLowerCase()}`), " ");
    }
    $("#checks-h").classList.toggle("tab-diff", ui.footTab === "diff");
    const ul = $("#check-list");
    ul.replaceChildren();
    if (!ui.checksOpen) return;
    if (ui.footTab === "diff" && DIFF) {
      const path = (id) => {
        const ps = [];
        let x = find(id);
        while (x && x.parent) {
          ps.unshift(x.parent.name.de);
          x = find(x.parent.id);
        }
        return ps.join(" › ");
      };
      allNodes(model.nodes).forEach((n) => {
        const df = DIFF.res.get(n.id);
        if (!df) return;
        const li = el("li");
        li.append(
          el("span", "sev df " + df.art, DIFF_ART[df.art]),
          el(
            "span",
            null,
            (n.name.de || "(ohne Namen)") +
              (df.felder.length ? " – " + df.felder.map((k) => FIELD_LABEL[k]).join(", ") : "") +
              (df.moved && df.art === "geaendert" ? " · verschoben" : ""),
          ),
          el("span", "where", path(n.id)),
        );
        li.addEventListener("click", () => reveal(n.id));
        ul.append(li);
      });
      DIFF.entfernt.forEach((e) => {
        const li = el("li");
        const rb = el("button", "btn sm", "Wiederherstellen");
        rb.addEventListener("click", (ev) => {
          ev.stopPropagation();
          restoreRemoved(e.key);
        });
        li.append(
          el("span", "sev df entfernt", "Entfernt"),
          el(
            "span",
            null,
            (e.node.name.de || "(ohne Namen)") +
              (e.k > 1 ? ` (mit ${e.k - 1} Unterelement(en))` : "") +
              (compare ? "" : " – wird in ART-DECOR® auf „cancelled“ gesetzt"),
          ),
          rb,
        );
        ul.append(li);
      });
      if (!ul.children.length)
        ul.append(el("li", "note", compare ? `Keine Änderungen seit ${compare.label}.` : "Keine Änderungen gegenüber dem geladenen ART-DECOR®-Stand."));
      if (compare) {
        const li = el("li", "note");
        const eb = el("button", "btn sm", "Vergleich beenden");
        eb.addEventListener("click", endCompare);
        li.append(`Vergleich mit ${compare.label}`, eb);
        ul.prepend(li);
      }
      return;
    }
    const order = { err: 0, warn: 1, info: 2 };
    cs.slice()
      .sort((a, b) => order[a.sev] - order[b.sev])
      .slice(0, 250)
      .forEach((c) => {
        const li = el("li");
        li.append(
          el("span", "sev " + c.sev, { err: "Fehler", warn: "Warnung", info: "Hinweis" }[c.sev]),
          el("span", null, c.text),
          el("span", "where", c.where),
        );
        li.addEventListener("click", () => reveal(c.id));
        ul.append(li);
      });
  }
  const toggleChecks = () => {
    ui.checksOpen = !ui.checksOpen;
    save();
    render();
  };
  const openFoot = (tab) => {
    if (ui.checksOpen && ui.footTab === tab) ui.checksOpen = false;
    else {
      ui.footTab = tab;
      ui.checksOpen = true;
    }
    save();
    render();
  };
  $("#checks-h").addEventListener("click", (e) => openFoot(e.target.closest("#diff-counts") ? "diff" : "checks"));
  $("#checks-h").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleChecks();
    }
  });

  // ---------- Export (Übergabe an das Import-Werkzeug), Speichern, Laden ----------
  // Austauschformat mit dem Import-Werkzeug unverändert: Bedingungs-Operatoren deutsch
  const EXCHANGE_OP = { present: "da", absent: "fehlt", equals: "wert" };
  function exportData() {
    const AD = computeAdDiff();
    const strip = (n) => {
      const df = AD ? AD.res.get(n.id) : null;
      const o = {
        type: n.type,
        ad: n.ad || null,
        aenderung: !AD ? { art: "neu", felder: [] } : df ? { art: df.art, felder: df.felder, verschoben: !!df.moved } : { art: "unveraendert", felder: [] },
        name: { de: fullName(n, "de"), en: n.name.en ? fullName(n, "en") : "" },
        nameOhneKardinalitaet: { de: (n.name.de || "").trim(), en: (n.name.en || "").trim() },
        desc: { de: composedDesc(n, "de"), en: composedDesc(n, "en") },
        min: n.min,
        max: n.max,
        conformance: n.conf,
        status: n.status,
        properties: [],
      };
      if (n.type === "group") o.auswahl = !!n.choice;
      if (n.conf === "C" && n.condition)
        o.bedingung = {
          satz: condSentence(n),
          sonst: n.condition.otherwise,
          text: n.condition.text,
          regeln: n.condition.rules
            .filter((r) => r.ref)
            .map((r) => {
              const f = find(r.ref);
              return { bezug: f ? f.node.name.de : null, bezugAd: f && f.node.ad ? f.node.ad.id : null, op: EXCHANGE_OP[r.op], wert: r.value, dann: r.then };
            }),
        };
      if (n.fhir) o.properties.push({ name: "FHIR-Mapping-1", value: n.fhir });
      o.properties.push(...n.props.filter((p) => p.name && p.value && !C.OBL_PROP_RE.test(p.name)));
      const ob = C.oblProp(n);
      if (ob) o.properties.push(ob);
      if (n.cs && n.cs.length) o.codesysteme = n.cs.map((x) => ({ codeSystem: x, codeSystemName: csName(x) }));
      if (n.type === "item") {
        o.valueDomain = { type: n.dtype };
        const ps = ADM.decorExport.propertiesOf(Object.assign({}, n, { fixed: null }));
        if (ps.length) o.valueDomain.properties = ps;
        if (n.vs) {
          const v = n.vs;
          o.valueDomain.valueSet =
            v.mode === "ref"
              ? { ref: v.ref, strength: v.strength }
              : {
                  name: vsTechName(v),
                  displayName: v.displayName,
                  desc: v.desc,
                  statusCode: v.status,
                  versionLabel: v.version,
                  strength: v.strength,
                  concepts: v.concepts.map((c) => ({
                    code: c.code,
                    codeSystem: c.system,
                    codeSystemName: csName(c.system),
                    displayName: c.display,
                    type: c.type,
                  })),
                  include: v.includes.map((x) => ({ codeSystem: x, codeSystemName: csName(x) })),
                };
        }
        if (n.fixed)
          o.valueDomain.fixedValue = CODED.has(n.dtype)
            ? { code: n.fixed.code, codeSystem: n.fixed.system, codeSystemName: csName(n.fixed.system), displayName: n.fixed.display }
            : { value: n.fixed.value };
      }
      const ta = n.ta.filter((t) => t.code);
      if (ta.length)
        o.terminologyAssociations = ta.map((t) => ({ code: t.code, codeSystem: t.system, codeSystemName: csName(t.system), displayName: t.display }));
      if (n.children && n.children.length) o.children = n.children.map(strip);
      return o;
    };
    // ad-modell-1: neues Modell (lesbar für den vorhandene Import-Werkzeuge) · ad-modell-2: Änderungen zu einem geladenen ART-DECOR®-Stand
    return {
      format: basis ? "ad-modell-2" : "ad-modell-1",
      werkzeug: WERKZEUG,
      erstellt: new Date().toISOString(),
      modell: model.name,
      ziel: { projekt: model.target.project, datensatz: model.target.dataset },
      quelle: basis ? basis.quelle : null,
      basisGeladenAm: basis ? basis.geladenAm : null,
      zusammenfassung: AD ? AD.counts : null,
      entfernt: AD ? AD.entfernt.map((e) => ({ ad: e.node.ad, name: e.node.name.de, unterelemente: e.k - 1, ziel: "cancelled" })) : [],
      nodes: model.nodes.map(strip),
    };
  }
  const slug = () => (model.name.de || "modell").replace(/[^\wäöüÄÖÜß-]+/g, "_");
  function download(name, data) {
    const a = el("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  // Qualitätsschranke vor dem Export: Fehler sperren, Warnungen und viele Löschungen brauchen eine ausdrückliche Bestätigung
  const cardInName = (n) => ADM.schema.CARD_IN_NAME.test(n.name.de || "") || ADM.schema.CARD_IN_NAME.test(n.name.en || "");
  function fixCardNames() {
    const hit = allNodes(model.nodes).filter(cardInName);
    if (!hit.length) return toast("Keine Kardinalität in den Namen");
    change(() =>
      allNodes(model.nodes)
        .filter(cardInName)
        .forEach((n) => {
          n.name.de = ADM.schema.stripCardFromName(n.name.de);
          n.name.en = ADM.schema.stripCardFromName(n.name.en);
        }),
    );
    toast(`Kardinalität aus ${hit.length} Namen entfernt – sie wird beim Export aus den Feldern angehängt`, "Rückgängig", undo);
  }
  function exportGate() {
    const cs = checks(),
      AD = computeAdDiff();
    const pl = AD
      ? ADM.schema.exportPlausibility(
          basis.nodes,
          model.nodes,
          AD.entfernt.reduce((k, e) => k + e.k, 0),
        )
      : { errors: [], warnings: [], removedShare: 0 };
    const errs = cs.filter((c) => c.sev === "err"),
      warns = cs.filter((c) => c.sev === "warn");
    return {
      errs,
      warns,
      pl,
      cardNames: allNodes(model.nodes).filter(cardInName).length,
      massRemove: pl.removedShare > 0.2 && pl.warnings.some((w) => /cancelled/.test(w)),
    };
  }
  let gateAck = { warn: false, rm: false };
  function renderGate() {
    const g = exportGate(),
      box = $("#ex-gate"),
      save = $("#ex-save");
    box.replaceChildren();
    const issueList = (arr, max) => {
      const ul = el("ul", "gate-list");
      arr.slice(0, max).forEach((c) => {
        const li = el("li");
        if (c.id) {
          const a = el("button", "linkbtn", c.where);
          a.type = "button";
          a.addEventListener("click", () => {
            dEx.close();
            reveal(c.id);
          });
          li.append(a, " – ", c.text);
        } else li.append(c.text || c);
        ul.append(li);
      });
      if (arr.length > max) ul.append(el("li", "more", `… und ${arr.length - max} weitere (unten in der Prüfleiste)`));
      return ul;
    };
    if (g.cardNames) {
      const r = el("div", "gate fix");
      r.append(el("span", null, `${g.cardNames} Name(n) enthalten schon eine Kardinalität wie „[0..1]“ – beim Export stünde sie doppelt.`));
      const b = el("button", "btn sm", "Kardinalität aus den Namen entfernen");
      b.type = "button";
      b.addEventListener("click", () => {
        fixCardNames();
        renderGate();
        refreshExportPreview();
      });
      r.append(b);
      box.append(r);
    }
    const blockers = g.errs.length + g.pl.errors.length;
    if (blockers) {
      const r = el("div", "gate err");
      r.append(
        el("b", null, `Export gesperrt: ${blockers} Fehler`),
        el("div", null, "Die Datei würde in ART-DECOR® ein fehlerhaftes Modell anlegen. Bitte zuerst beheben – ein Klick auf die Fundstelle springt hin."),
      );
      if (g.pl.errors.length)
        r.append(
          issueList(
            g.pl.errors.map((t) => ({ text: t })),
            3,
          ),
        );
      if (g.errs.length) r.append(issueList(g.errs, 6));
      box.append(r);
    }
    const warnTexts = g.pl.warnings.filter((w) => !/cancelled/.test(w));
    if (!blockers && (g.warns.length || warnTexts.length)) {
      const r = el("div", "gate warn");
      r.append(el("b", null, `${g.warns.length + warnTexts.length} Warnung(en)`));
      r.append(issueList(warnTexts.map((t) => ({ text: t })).concat(g.warns), 6));
      const c = checkbox("Ich habe die Warnungen geprüft und möchte trotzdem exportieren", gateAck.warn);
      c.c.addEventListener("change", () => {
        gateAck.warn = c.c.checked;
        renderGate();
      });
      r.append(c.l);
      box.append(r);
    }
    if (!blockers && g.massRemove) {
      const r = el("div", "gate err");
      r.append(
        el("b", null, "Viele Elemente würden gelöscht"),
        el("div", null, g.pl.warnings.find((w) => /cancelled/.test(w)) + ". Bitte prüfen, ob der Ausgangsstand zum Modell gehört."),
      );
      const c = checkbox("Ja, diese Elemente sollen auf „cancelled“ gesetzt werden", gateAck.rm);
      c.c.addEventListener("change", () => {
        gateAck.rm = c.c.checked;
        renderGate();
      });
      r.append(c.l);
      box.append(r);
    }
    const ok = !blockers && (gateAck.warn || !(g.warns.length || warnTexts.length)) && (gateAck.rm || !g.massRemove);
    save.disabled = !ok;
    save.textContent = blockers ? "Export gesperrt" : "Datei speichern";
    box.hidden = !box.childNodes.length;
    return { ok, g };
  }
  function refreshExportPreview() {
    const txt = JSON.stringify(exportData(), null, 1);
    $("#ex-json").textContent = txt.length > 5000 ? txt.slice(0, 5000) + "\n…" : txt;
  }
  const dEx = $("#dlg-export");
  $("#export-btn").addEventListener("click", () => {
    gateAck = { warn: false, rm: false };
    renderGate();
    const all = allNodes(model.nodes),
      cs = checks(),
      st = $("#ex-stats");
    st.replaceChildren();
    [
      ["Gruppen", all.filter((n) => n.type === "group").length],
      ["Elemente", all.filter((n) => n.type === "item").length],
      ["offene Fehler/Warnungen", cs.filter((c) => c.sev !== "info").length],
      ["ValueSets", all.filter((n) => n.vs).length],
      ["feste Werte", all.filter((n) => n.fixed).length],
      ["Assoziationen", all.reduce((k, n) => k + n.ta.length, 0)],
    ].forEach(([l, v]) => {
      const d = el("div");
      d.append(el("b", null, String(v)), l);
      st.append(d);
    });
    const AD = computeAdDiff(),
      dx = $("#ex-diff");
    dx.replaceChildren();
    dx.hidden = !AD;
    if (AD) {
      const k = AD.counts;
      dx.append(
        el("b", null, "Gegenüber dem ART-DECOR®-Stand vom " + new Date(basis.geladenAm).toLocaleString("de-DE") + ": "),
        `${k.neu} neu, ${k.geaendert} geändert, ${k.verschoben} verschoben, ${k.entfernt} entfernt (→ „cancelled“). Geschrieben werden nur diese Änderungen – Import mit einem dafür erweiterten Import-Werkzeug.`,
      );
    }
    refreshExportPreview();
    dEx.showModal();
  });
  $("#ex-cancel").addEventListener("click", () => dEx.close());
  $("#ex-save").addEventListener("click", () => {
    const { ok, g } = renderGate();
    if (!ok) return;
    const data = exportData();
    data.pruefung = { fehler: 0, warnungen: g.warns.length + g.pl.warnings.length, warnungenBestaetigt: g.warns.length + g.pl.warnings.length > 0 };
    download("modell_" + slug() + ".json", data);
    dEx.close();
    toast("Exportdatei gespeichert – zum Übernehmen nach ART-DECOR® mit dem Import-Werkzeug");
  });
  $("#save-btn").addEventListener("click", () => {
    download(slug() + ".admod.json", { format: ADM.schema.MODEL_FORMAT, tool: WERKZEUG, savedAt: new Date().toISOString(), model, basis });
    toast("Modell als Datei gespeichert – im echten Tool speichert der lokale Server mit Versionen");
  });
  $("#load-btn").addEventListener("click", () => $("#load-file").click());
  // Laden: erst vollständig prüfen, dann als Ganzes ersetzen – eine fehlerhafte Datei ändert nichts
  $("#load-file").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (readOnly) return roToast();
    let data;
    try {
      data = JSON.parse(await f.text());
    } catch (err) {
      return problems(
        `„${f.name}“ nicht geladen`,
        "Die Datei ist kein gültiges JSON (beschädigt oder keine AD-Mod-Datei). Das aktuelle Modell ist unverändert.",
        [{ where: "Datei", text: err.message }],
      );
    }
    if (ADM.schema.kind(data) === "artdecor") return loadArtDecorFile(data, f.name);
    return loadModelFile(data, f.name);
  });
  const fixList = (r) => r.fixes.map((x) => `${x.where}: ${x.text}`).concat(r.nFix > r.fixes.length ? [`… und ${r.nFix - r.fixes.length} weitere`] : []);
  async function loadModelFile(data, fname) {
    const r = ADM.schema.modelFile(data);
    if (!r.ok) return problems(`„${fname}“ nicht geladen`, "Die Datei lässt sich nicht als Modell lesen. Das aktuelle Modell ist unverändert.", r.errors);
    if (
      r.nFix &&
      !(await ask({
        title: "Datei mit Auffälligkeiten",
        text: `„${fname}“ lässt sich laden, enthält aber ${r.nFix} Auffälligkeit(en), die beim Laden bereinigt werden:`,
        list: fixList(r),
        note: "Vorher wird automatisch gesichert; " + UNDO_NOTE,
        ok: "Bereinigt laden",
      }))
    )
      return;
    const m = loadModel(r.model),
      b = basisFrom(r.basis);
    if (!blocked) backupNow("vor Laden einer Datei");
    if (!replaceAll(m, b, () => (r.openIds.length ? adoptOpen(r) : openTopLevel(m)))) return;
    const other = r.tool && r.tool.version && r.tool.version !== ADM.VERSION ? ` (gespeichert mit AD-Mod ${r.tool.version})` : "";
    toast(`„${model.name.de || fname}“ geladen` + (basis ? " – mit ART-DECOR®-Ausgangsstand" : "") + other, "Rückgängig", undo);
  }
  async function loadArtDecorFile(data, fname) {
    const r = ADM.schema.artDecorFile(data);
    if (!r.ok)
      return problems(`„${fname}“ nicht geladen`, "Die Datei des Import-Werkzeugs lässt sich nicht lesen. Das aktuelle Modell ist unverändert.", r.errors);
    const nm = r.model.name.de || (r.quelle.datensatz && r.quelle.datensatz.name) || fname;
    if (
      (allNodes(model.nodes).length || r.nFix) &&
      !(await ask({
        title: "Datensatz aus ART-DECOR® laden?",
        text:
          `„${nm}“ ersetzt das aktuelle Modell und wird zum Ausgangsstand der Änderungsansicht.` +
          (r.nFix ? ` Beim Laden werden ${r.nFix} Auffälligkeit(en) bereinigt:` : ""),
        list: fixList(r),
        note: "Vorher wird automatisch gesichert; " + UNDO_NOTE,
        ok: "Laden",
      }))
    )
      return;
    const m = loadModel(r.model);
    fromArtDecor(m.nodes);
    const b = {
      quelle: r.quelle,
      geladenAm: typeof r.quelle.geladenAm === "string" ? r.quelle.geladenAm : new Date().toISOString(),
      nodes: JSON.parse(JSON.stringify(m.nodes)),
    };
    if (!blocked) backupNow("vor Laden aus ART-DECOR®");
    if (
      !replaceAll(m, b, () => {
        ui.footTab = "diff";
      })
    )
      return;
    fit();
    toast(`Datensatz „${model.name.de}“ aus ART-DECOR® geladen – Änderungen erscheinen unten unter „Änderungen“`, "Rückgängig", undo);
  }

  // ---------- Menü und Kopf ----------
  function closeMenus() {
    $$(".dd").forEach((d) => {
      d.hidden = true;
    });
    $$(".dd-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
  }
  function toggleMenu(btn, dd) {
    const open = dd.hidden;
    closeMenus();
    dd.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  }
  $$(".mb.dd-btn[data-menu]").forEach((b) => {
    b.addEventListener("click", () => toggleMenu(b, $("#" + b.dataset.menu)));
    // wie eine Menüleiste: ist ein Menü offen, wechselt Überfahren zum Nachbarmenü
    b.addEventListener("pointerenter", () => {
      if ($$(".menu-dd").some((d) => !d.hidden) && $("#" + b.dataset.menu).hidden) toggleMenu(b, $("#" + b.dataset.menu));
    });
  });
  $("#lib-btn").addEventListener("click", () => toggleMenu($("#lib-btn"), lib));
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.target.closest(".dd,.dd-btn")) closeMenus();
    },
    true,
  );
  // Knopf oben zeigt, wohin umgeschaltet wird: im Hellen der Mond, im Dunklen die Sonne
  const ICON_MOON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  const ICON_SUN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
  function applyTheme() {
    const dark = ui.theme ? ui.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    const tb = $("#theme-btn");
    if (tb) {
      tb.innerHTML = dark ? ICON_SUN : ICON_MOON;
      tb.setAttribute("aria-pressed", dark);
      tb.title = dark ? "Zur hellen Darstellung wechseln" : "Zur dunklen Darstellung wechseln";
    }
  }
  const toggleTheme = () => {
    ui.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme();
    save();
  };
  $("#theme-btn").addEventListener("click", toggleTheme);
  // Einklappen als Übersicht: alles zu bis auf die oberste Ebene (Hauptabschnitte bleiben sichtbar); ist das schon so, auch die oberste Ebene
  const toTop = () => {
    if (ui.zoom < 0.6) ui.zoom = 1;
    ui.panX = 56;
    ui.panY = 70;
    glide();
  };
  $("#collapse-btn").addEventListener("click", (e) => {
    if (e.shiftKey) {
      setOpenAll(true);
      return toast("Alle Gruppen aufgeklappt");
    }
    const top = new Set(model.nodes),
      groups = allNodes(model.nodes).filter((x) => x.type === "group");
    const deep = groups.filter((x) => !top.has(x) && isOpen(x));
    if (deep.length) {
      deep.forEach((x) => {
        setOpen(x, false);
      });
      groups
        .filter((x) => top.has(x))
        .forEach((x) => {
          setOpen(x, true);
        });
    } else if (groups.some((x) => isOpen(x)))
      groups.forEach((x) => {
        setOpen(x, false);
      });
    else
      groups
        .filter((x) => top.has(x))
        .forEach((x) => {
          setOpen(x, true);
        }); // alles war zu: wieder die Übersicht
    sel = null;
    pop = null;
    save();
    render();
    toTop();
    toast(
      deep.length
        ? `Übersicht: ${deep.length} Gruppe(n) eingeklappt – oberste Ebene bleibt offen`
        : groups.some((x) => isOpen(x))
          ? "Übersicht: oberste Ebene aufgeklappt"
          : "Alles eingeklappt",
      "Alle aufklappen",
      () => setOpenAll(true),
    );
  });
  $$(".menu-dd").forEach((mdd) =>
    mdd.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const a = b.dataset.act;
      closeMenus();
      if (a === "new") newModel();
      if (a === "sample") loadSample();
      if (a === "load-ad") $("#load-file").click();
      if (a === "ref-load") refFile.click();
      if (a.startsWith("vm-")) setVm(a.slice(3));
      if (a === "list") setList(!(ui.list && ui.leftTab === "list"));
      if (a === "refpane") {
        if (ui.list && ui.leftTab === "ref") {
          ui.list = false;
          save();
          render();
        } else openRef();
      }
      if (a === "props") {
        ui.propsOpen = !ui.propsOpen;
        save();
        render();
      }
      if (a === "focus") toggleFocus();
      if (a === "expand") setOpenAll(true);
      if (a === "collapse") setOpenAll(false);
      if (a === "fit") fit();
      if (a === "load") $("#load-btn").click();
      if (a === "save") $("#save-btn").click();
      if (a === "export") $("#export-btn").click();
      if (a === "version-save") saveVersion();
      if (a === "cmdk") openCmd();
      if (a === "legend") {
        ui.legend = true;
        save();
        renderChrome();
      }
      if (a === "quick") {
        ui.quick = !ui.quick;
        if (!ui.quick) pop = null;
        save();
        render();
      }
      if (a === "theme") toggleTheme();
      if (a === "versions") {
        dV.showModal();
        renderVersions();
      }
      if (a === "doc") openDocDialog();
      if (a === "fhir") openFhirDialog();
      if (a === "decor") openDecorDialog();
      if (a === "keys") $("#dlg-keys").showModal();
      if (a === "about") showAbout();
      if (a === "reset") resetDraft();
    }),
  );
  async function newModel() {
    if (
      !(await ask({
        title: "Neues leeres Modell?",
        text: "Das aktuelle Modell wird durch ein leeres ersetzt" + (basis ? " und der Bezug zum ART-DECOR®-Stand gelöst." : "."),
        note: "Vorher wird automatisch gesichert; " + UNDO_NOTE,
        ok: "Neu beginnen",
      }))
    )
      return;
    backupNow("vor neuem Modell");
    replaceAll(
      { format: ADM.schema.MODEL_FORMAT, name: { de: "Neues Modell", en: "" }, status: "draft", target: { project: "", dataset: "" }, nodes: [] },
      null,
    );
  }
  async function loadSample() {
    if (
      !(await ask({
        title: "Beispielmodell laden?",
        text: "Das aktuelle Modell wird durch das Beispielmodell ersetzt" + (basis ? " und der Bezug zum ART-DECOR®-Stand gelöst." : "."),
        note: "Vorher wird automatisch gesichert; " + UNDO_NOTE,
        ok: "Beispiel laden",
      }))
    )
      return;
    backupNow("vor Beispielmodell");
    replaceAll(seed(), null);
  }
  async function resetDraft() {
    if (
      !(await ask({
        title: "Entwurf zurücksetzen?",
        text: "Das Modell wird durch das Beispiel ersetzt und die Oberfläche auf die Grundeinstellungen gesetzt.",
        note: "Versionen, automatische Sicherungen und eigene Bausteine bleiben; vorher wird gesichert. Rückgängig ist danach nicht möglich – nur über „Versionen und Sicherungen“.",
        ok: "Zurücksetzen",
        danger: true,
        irreversible: true,
      }))
    )
      return;
    {
      backupNow("vor Zurücksetzen").finally(() => {
        [LS, LSB, LSO, ...LEGACY_KEYS.state, ...LEGACY_KEYS.basis, ...LEGACY_KEYS.owner].forEach((k) => localStorage.removeItem(k));
        ADM.store.del("kv", "state").finally(() => location.reload());
      });
    }
  }
  $("#keys-close").addEventListener("click", () => $("#dlg-keys").close());
  $("#src-chip").addEventListener("click", () => {
    ui.footTab = "diff";
    ui.checksOpen = true;
    save();
    render();
  });
  // Versionen (mit Inhalt) und automatische Sicherungen
  const dV = $("#dlg-versions");
  let vTab = "versions";
  const vLabel = (v) => `${v.reason ? "Sicherung" : "Version"} vom ${new Date(v.at).toLocaleString("de-DE")}`;
  function startCompare(v) {
    const r = ADM.schema.modelFile({ model: JSON.parse(JSON.stringify(v.model)) });
    if (!r.ok) return problems(`${vLabel(v)} nicht lesbar`, "Diese Fassung lässt sich nicht vergleichen.", r.errors);
    compare = { label: vLabel(v) + (v.note ? ` („${v.note}“)` : ""), nodes: r.model.nodes.map(normalize) };
    ui.footTab = "diff";
    ui.checksOpen = true;
    dV.close();
    save();
    render();
    toast("Vergleich aktiv – Änderungen seit dieser Fassung sind markiert");
  }
  function endCompare() {
    compare = null;
    render();
    toast("Vergleich beendet");
  }
  async function restoreVersion(v) {
    const r = ADM.schema.modelFile({ model: v.model, basis: v.basis || null });
    if (!r.ok)
      return problems(`${vLabel(v)} nicht lesbar`, "Diese Fassung lässt sich nicht wiederherstellen; der aktuelle Stand bleibt unverändert.", r.errors);
    if (
      !(await ask({
        title: `${vLabel(v)} wiederherstellen?`,
        text: "Das aktuelle Modell" + (basis || v.basis ? " und der ART-DECOR®-Ausgangsstand werden" : " wird") + " durch diese Fassung ersetzt.",
        note: "Der aktuelle Stand wird vorher gesichert; " + UNDO_NOTE,
        ok: "Wiederherstellen",
      }))
    )
      return;
    if (!blocked) backupNow("vor Wiederherstellen");
    if (!replaceAll(loadModel(r.model), basisFrom(r.basis), () => adoptOpen(r))) return;
    dV.close();
    toast(`${vLabel(v)} wiederhergestellt`, "Rückgängig", undo);
  }
  async function renderVersions() {
    const body = $("#ver-body");
    body.replaceChildren();
    const seg = el("div", "seg ver-tabs");
    [
      ["versions", "Versionen"],
      ["backups", "Automatische Sicherungen"],
    ].forEach(([k, l]) => {
      const b = el("button", null, l);
      b.setAttribute("aria-pressed", vTab === k);
      b.addEventListener("click", () => {
        vTab = k;
        renderVersions();
      });
      seg.append(b);
    });
    body.append(seg);
    let list;
    try {
      list = (await ADM.store.all(vTab)).reverse();
    } catch (e) {
      body.append(el("p", "note", "Die Browser-Datenbank ist nicht verfügbar (z. B. im privaten Fenster). Bitte Stände über „Speichern“ als Datei sichern."));
      return;
    }
    body.append(
      el(
        "p",
        "note",
        vTab === "versions"
          ? "Eine Version hält den ganzen Modellstand fest – zum Vergleichen und Zurückkehren."
          : "Automatisch alle 10 Minuten bei Änderungen und vor jedem Ersetzen des Modells; die neuesten 20 bleiben.",
      ),
    );
    if (!list.length) body.append(el("p", "note", vTab === "versions" ? "Noch keine Version gespeichert." : "Noch keine Sicherung vorhanden."));
    const ul = el("ul", "ver-list");
    list.forEach(({ key, value: v }) => {
      const li = el("li");
      const t = el("div", "ver-t");
      t.append(el("b", null, new Date(v.at).toLocaleString("de-DE")), el("span", null, ` · ${v.note || v.reason || ""} · ${v.n} Knoten · ${v.name || ""}`));
      const acts = el("div", "ver-a");
      const btn = (l, fn, cls) => {
        const b = el("button", "btn sm" + (cls ? " " + cls : ""), l);
        b.addEventListener("click", fn);
        acts.append(b);
      };
      btn("Vergleichen", () => startCompare(v));
      btn("Wiederherstellen", () => restoreVersion(v));
      btn("Als Datei", () => {
        const r = ADM.schema.modelFile({ model: v.model, basis: v.basis || null });
        if (!r.ok) return problems(`${vLabel(v)} nicht lesbar`, "Diese Fassung lässt sich nicht als Datei speichern.", r.errors);
        download(`${slug()}_${String(v.at).slice(0, 10)}.admod.json`, {
          format: ADM.schema.MODEL_FORMAT,
          tool: WERKZEUG,
          savedAt: v.at,
          model: r.model,
          basis: r.basis,
        });
      });
      btn(
        "Löschen",
        async () => {
          if (
            !(await ask({
              title: `${vLabel(v)} löschen?`,
              text: `${v.note || v.reason || ""} · ${v.n} Knoten`,
              note: NO_UNDO_NOTE,
              ok: "Löschen",
              danger: true,
              irreversible: true,
            }))
          )
            return;
          await ADM.store.del(vTab, key);
          renderVersions();
        },
        "danger",
      );
      li.append(t, acts);
      ul.append(li);
    });
    body.append(ul);
    const est = await ADM.store.estimate();
    if (est && est.quota)
      body.append(el("p", "note", `Browser-Speicher: ${(est.usage / 1048576).toFixed(1)} MB von ${(est.quota / 1048576).toFixed(0)} MB belegt`));
  }
  async function saveVersion() {
    const note = await askText({
      title: "Version speichern",
      label: "Kommentar zur Version",
      value: "Zwischenstand",
      note: "Die Version hält Modell und ART-DECOR®-Ausgangsstand vollständig fest – zum Vergleichen und Zurückkehren.",
      ok: "Version speichern",
    });
    if (note == null) return;
    try {
      await ADM.store.put("versions", {
        at: new Date().toISOString(),
        note,
        name: model.name.de,
        n: allNodes(model.nodes).length,
        model: JSON.parse(JSON.stringify(model)),
        basis: basis ? JSON.parse(JSON.stringify(basis)) : null,
      });
      vTab = "versions";
      if (dV.open) renderVersions();
      toast(`Version „${note}“ gespeichert`);
    } catch (e) {
      toast("Version nicht gespeichert – Browser-Datenbank nicht verfügbar. Bitte „Speichern“ (Datei) nutzen.");
    }
  }
  $("#ver-close").addEventListener("click", () => dV.close());
  $("#ver-save").addEventListener("click", saveVersion);

  // ---------- Dokumentation (lib/doc-export.js) und FHIR Logical Model (lib/fhir-export.js) ----------
  function downloadText(name, text, type) {
    const a = el("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function dialog(id) {
    let d = document.getElementById(id);
    if (!d) {
      d = el("dialog", "wide-dlg");
      d.id = id;
      document.body.append(d);
    }
    d.replaceChildren();
    return d;
  }
  function checkbox(label, on, dis) {
    const l = el("label", "opt"),
      c = el("input");
    c.type = "checkbox";
    c.checked = on;
    c.disabled = !!dis;
    l.append(c, el("span", null, label));
    return { l, c };
  }
  function openDocDialog() {
    const d = dialog("dlg-doc");
    const h = el("div", "dlg-h");
    h.append(el("h2", null, "Dokumentation erzeugen"));
    const b = el("div", "dlg-b");
    b.append(el("p", null, "Lesbare Übersicht des Modells für Fachexperten – als HTML-Datei oder über „Drucken“ als PDF."));
    const en = checkbox("Englische Namen und Beschreibungen", false),
      ck = checkbox("Prüfhinweise (Fehler und Warnungen)", true),
      rf = checkbox(REF ? `Zuordnung zum Referenzmodell (${REF.label} ${REF.version})` : "Zuordnung zum Referenzmodell (keins geladen)", !!REF, !REF),
      va = checkbox("Anhang mit allen ValueSet-Konzepten", true);
    b.append(en.l, ck.l, rf.l, va.l);
    const build = () => {
      const iss = new Map();
      checks()
        .filter((c) => c.sev !== "info")
        .forEach((c) => {
          if (!iss.has(c.id)) iss.set(c.id, []);
          iss.get(c.id).push(c);
        });
      return ADM.docExport.build(model, {
        en: en.c.checked,
        checks: ck.c.checked,
        ref: rf.c.checked && !!REF,
        vsAppendix: va.c.checked,
        nameOf: nameOfId,
        issuesOf: (id) => iss.get(id) || [],
        refOf: REF
          ? (n) => {
              const r = refState(n);
              return r && r.st !== "zusatz" ? { key: r.key, st: r.st } : null;
            }
          : null,
        refLabel: REF ? `${REF.label} ${REF.version}` : "",
      });
    };
    const f = el("div", "dlg-f");
    const x = el("button", "btn", "Abbrechen");
    x.addEventListener("click", () => d.close());
    const pr = el("button", "btn", "Drucken / als PDF");
    pr.addEventListener("click", () => {
      const w = window.open(URL.createObjectURL(new Blob([build()], { type: "text/html" })), "_blank");
      if (!w) return toast("Neues Fenster wurde blockiert – bitte „Als HTML speichern“ nutzen.");
      w.addEventListener("load", () => setTimeout(() => w.print(), 300));
      d.close();
    });
    const sv = el("button", "btn primary", "Als HTML speichern");
    sv.addEventListener("click", () => {
      downloadText(`Dokumentation_${slug()}.html`, build(), "text/html");
      d.close();
      toast("Dokumentation gespeichert");
    });
    f.append(x, pr, sv);
    d.append(h, b, f);
    d.showModal();
  }
  function openFhirDialog() {
    const d = dialog("dlg-fhir");
    const h = el("div", "dlg-h");
    h.append(el("h2", null, "Als FHIR Logical Model exportieren"));
    const b = el("div", "dlg-b");
    b.append(
      el("p", null, "Das Modell als StructureDefinition (kind = logical) – z. B. zum Vergleich mit den EU-Modellen oder als Startpunkt für die Profilierung."),
    );
    const fv = selectBox({ "4.0.1": "FHIR R4 (4.0.1)", "5.0.0": "FHIR R5 (5.0.0)" }, ui.fhirVersion || "4.0.1", () => preview(), "fx-v");
    const base = el("input");
    base.value = ui.fhirBase || "http://example.org/fhir";
    base.placeholder = "kanonische Basis-URL";
    const nme = el("input");
    nme.value = ADM.fhirExport.typeName(model.name.en || model.name.de);
    const ver = el("input");
    ver.value = ui.fhirVer || "0.1.0";
    const bun = checkbox("als Bundle mit den neu angelegten ValueSets", ui.fhirBundle !== false);
    const two = el("div", "two");
    two.append(field("FHIR-Version", fv), field("Version", ver));
    b.append(
      two,
      field("Basis-URL (canonical)", base, "z. B. https://fhir.example.org – die URL des Modells wird <Basis>/StructureDefinition/<Name>"),
      field("Name", nme),
      bun.l,
    );
    const warn = el("div", "fx-warn");
    b.append(warn);
    const opts = () => ({
      fhirVersion: fv.value,
      baseUrl: base.value.trim(),
      name: ADM.fhirExport.typeName(nme.value),
      version: ver.value.trim() || "0.1.0",
      nameOf: nameOfId,
    });
    function preview() {
      const out = ADM.fhirExport.build(model, opts());
      warn.replaceChildren(
        el(
          "div",
          "note",
          `${out.sd.snapshot.element.length} Elemente · ${out.valueSets.length} ValueSet(s)` +
            (out.warnings.length ? ` · ${out.warnings.length} Hinweis(e):` : " · keine Hinweise"),
        ),
      );
      if (out.warnings.length) {
        const ul = el("ul");
        out.warnings.slice(0, 12).forEach((t) => ul.append(el("li", null, t)));
        if (out.warnings.length > 12) ul.append(el("li", null, `… und ${out.warnings.length - 12} weitere`));
        warn.append(ul);
      }
    }
    [base, nme, ver].forEach((i) => i.addEventListener("input", preview));
    preview();
    const f = el("div", "dlg-f");
    const x = el("button", "btn", "Abbrechen");
    x.addEventListener("click", () => d.close());
    const ex = el("button", "btn primary", "Exportieren");
    ex.addEventListener("click", () => {
      const o = opts(),
        out = ADM.fhirExport.build(model, o);
      Object.assign(ui, { fhirVersion: o.fhirVersion, fhirBase: o.baseUrl, fhirVer: o.version, fhirBundle: bun.c.checked });
      save();
      download(bun.c.checked ? `${out.sd.name}.bundle.json` : `StructureDefinition-${out.sd.name}.json`, bun.c.checked ? out.bundle : out.sd);
      d.close();
      toast(`Logical Model „${out.sd.name}“ exportiert`);
    });
    f.append(x, ex);
    d.append(h, b, f);
    d.showModal();
  }
  // ART-DECOR®-XML (lib/decor-export.js): Datensatz + Terminologie als Ausschnitt einer DECOR-Projektdatei
  function decorOpts(zweck, baseOid, en) {
    const AD = computeAdDiff(),
      iss = issueMap(checks());
    return {
      zweck,
      baseOid,
      en,
      nameOf: nameOfId,
      quelle: basis ? basis.quelle : null,
      changed: AD ? (n) => AD.res.has(n.id) : null,
      issuesOf: (id) => iss.get(id) || [],
    };
  }
  function openDecorDialog() {
    const d = dialog("dlg-decor");
    const h = el("div", "dlg-h");
    h.append(el("h2", null, "Als ART-DECOR®-XML exportieren"));
    const b = el("div", "dlg-b");
    b.append(
      el(
        "p",
        null,
        "Datensatz und Terminologie im Aufbau einer ART-DECOR®-Projektdatei (DECOR) – als Ausschnitt mit <datasets> und <terminology> zum Einfügen in ein bestehendes Projekt.",
      ),
    );
    let zweck = ui.decorZweck || "import";
    const seg = el("div", "seg");
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", "Zweck");
    [
      ["import", "Für ART-DECOR® (Import)"],
      ["ansicht", "Zur Ansicht/Prüfung"],
    ].forEach(([k, l]) => {
      const x = el("button", null, l);
      x.type = "button";
      x.dataset.z = k;
      x.addEventListener("click", () => {
        zweck = k;
        preview();
      });
      seg.append(x);
    });
    const oid = el("input");
    oid.value = ui.decorBase || "";
    oid.placeholder = "z. B. 1.2.3.4.5 (leer = Platzhalter TEMP.…)";
    oid.spellcheck = false;
    const en = checkbox("Englische Namen und Beschreibungen (en-US)", ui.decorEn !== false);
    b.append(
      field("Zweck", seg, null),
      field(
        "Basis-OID des Zielprojekts (für neue Elemente)",
        oid,
        "Neue Konzepte bekommen <Basis>.2.n, neue ValueSets <Basis>.11.n, ein neuer Datensatz <Basis>.1.n. Geladene Elemente behalten ihre ART-DECOR®-ID.",
      ),
      en.l,
    );
    const info = el("div", "fx-warn");
    b.append(info);
    const f = el("div", "dlg-f");
    const x = el("button", "btn", "Abbrechen");
    x.addEventListener("click", () => d.close());
    const ex = el("button", "btn primary", "Exportieren");
    let ack = false;
    function preview() {
      $$("button", seg).forEach((s) => s.setAttribute("aria-pressed", s.dataset.z === zweck));
      const out = ADM.decorExport.build(model, decorOpts(zweck, oid.value, en.c.checked));
      const cs = checks(),
        errs = cs.filter((c) => c.sev === "err"),
        warns = cs.filter((c) => c.sev === "warn");
      info.replaceChildren(
        el(
          "div",
          "note",
          `${out.counts.concepts} Konzepte · ${out.counts.valueSets} neue ValueSet(s) · ${out.counts.associations} Terminologie-Assoziation(en)` +
            (out.counts.placeholders ? ` · ${out.counts.placeholders} Platzhalter-ID(s)` : ""),
        ),
      );
      if (out.warnings.length) {
        const ul = el("ul");
        out.warnings.forEach((t) => ul.append(el("li", null, t)));
        info.append(ul);
      }
      let ok = true;
      if (zweck === "import" && errs.length) {
        info.append(
          el(
            "div",
            "gate err",
            `Für den Import gesperrt: ${errs.length} Fehler in der Prüfleiste – bitte zuerst beheben (zur Ansicht lässt sich trotzdem exportieren).`,
          ),
        );
        ok = false;
      } else if (zweck === "import" && warns.length) {
        const c = checkbox(`Ich habe die ${warns.length} Warnung(en) der Prüfleiste geprüft und möchte trotzdem exportieren`, ack);
        c.c.addEventListener("change", () => {
          ack = c.c.checked;
          preview();
        });
        const g = el("div", "gate warn");
        g.append(c.l);
        info.append(g);
        ok = ack;
      }
      ex.disabled = !ok;
      return out;
    }
    oid.addEventListener("input", preview);
    en.c.addEventListener("change", preview);
    ex.addEventListener("click", () => {
      const out = preview();
      if (ex.disabled) return;
      Object.assign(ui, { decorZweck: zweck, decorBase: oid.value.trim(), decorEn: en.c.checked });
      save();
      downloadText(`DECOR_${slug()}${zweck === "ansicht" ? "_Ansicht" : ""}.xml`, out.xml, "application/xml");
      d.close();
      toast(
        `ART-DECOR®-XML exportiert (${out.counts.concepts} Konzepte)` +
          (out.counts.placeholders ? ` – ${out.counts.placeholders} Platzhalter-ID(s) vor dem Einfügen ersetzen` : ""),
      );
    });
    f.append(x, ex);
    d.append(h, b, f);
    d.showModal();
    preview();
  }
  $("#lang-de").addEventListener("click", () => {
    ui.lang = "de";
    save();
    render();
  });
  $("#lang-en").addEventListener("click", () => {
    ui.lang = "en";
    save();
    render();
  });
  $("#undo").addEventListener("click", undo);
  $("#redo").addEventListener("click", redo);
  $("#search").addEventListener("input", (e) => {
    filter = e.target.value;
    render();
  });
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && !typing && (e.key === "z" || e.key === "Z")) {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if ((e.ctrlKey || e.metaKey) && !typing && e.key === "y") {
      e.preventDefault();
      redo();
    } else if (e.altKey && !e.ctrlKey && /^[1-6]$/.test(e.key) && !typing) {
      e.preventDefault();
      setVm(VMODES[+e.key - 1][0]);
    } else if ((e.ctrlKey || e.metaKey) && e.key === ".") {
      e.preventDefault();
      toggleFocus();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      if (cmdkOpen()) closeCmd();
      else openCmd();
    } else if ((e.ctrlKey || e.metaKey) && !typing && (e.key === "a" || e.key === "A") && !document.querySelector("dialog[open]")) {
      e.preventDefault();
      selectAll();
    } else if (e.key === "Escape") {
      closeMenus();
      hcHide();
      if (pop) {
        pop = null;
        renderPop();
        focusSel("canvas");
      } else if (multi.size && !typing) {
        multi.clear();
        render();
      } else if (ui.focus && !typing && !document.querySelector("dialog[open]")) toggleFocus();
    }
  });
  window.addEventListener("resize", () => positionPop());

  // ---------- Befehlspalette (Strg+K): Aktionen, Bausteine, „Gehe zu“ ----------
  const cmdk = el("div", "cmdk");
  cmdk.hidden = true;
  const cmdBox = el("div", "cmdk-box");
  cmdBox.setAttribute("role", "dialog");
  cmdBox.setAttribute("aria-label", "Befehlspalette");
  const cmdIn = el("input", "cmdk-in");
  cmdIn.placeholder = "Befehl, Baustein oder Element suchen …";
  cmdIn.setAttribute("aria-label", "Befehl suchen");
  const cmdList = el("div", "cmdk-list");
  cmdList.setAttribute("role", "listbox");
  cmdBox.append(cmdIn, cmdList, el("div", "cmdk-foot", "↑ ↓ wählen · Enter ausführen · Esc schließen"));
  cmdk.append(cmdBox);
  document.body.append(cmdk);
  function cmdkOpen() {
    return !cmdk.hidden;
  }
  let cmdItems = [],
    cmdIdx = 0,
    cmdShown = [];
  function setOpenAll(v) {
    allNodes(model.nodes).forEach((n) => {
      if (n.type === "group") setOpen(n, v);
    });
    save();
    render();
  }
  function firstIssue() {
    const c = checks()
      .filter((x) => x.sev !== "info")
      .sort((a, b) => (a.sev === "err" ? 0 : 1) - (b.sev === "err" ? 0 : 1))[0];
    if (c) reveal(c.id);
    else toast("Keine Fehler oder Warnungen");
  }
  function buildCommands() {
    const c = [];
    const add = (group, label, run, extra) => c.push(Object.assign({ group, label, run, sub: "", kbd: "", kw: "" }, extra || {}));
    add("Bearbeiten", "Neue Gruppe einfügen", () => insertNear(G("Neue Gruppe", 0, 1, [], { open: true })), { kw: "hinzufügen anlegen" });
    add("Bearbeiten", "Neues Element einfügen", () => insertNear(I("Neues Element", null, 0, 1)), { kw: "hinzufügen anlegen" });
    if (sel) add("Bearbeiten", "Umbenennen", () => startRename(sel, "canvas"), { kbd: "F2" });
    if (selList().length) add("Bearbeiten", "Duplizieren", () => (multi.size > 1 ? duplicateMany(topSel()) : duplicate(sel)), { kbd: "Strg+D" });
    if (selList().length) add("Bearbeiten", "Löschen", () => (multi.size > 1 ? removeMany(topSel()) : remove(sel)), { kbd: "Entf" });
    if (multi.size > 1) add("Bearbeiten", "In neue Gruppe zusammenfassen", () => groupMany(topSel()));
    if (sel && multi.size < 2) add("Bearbeiten", "Als Baustein speichern", () => saveAsBlock(sel));
    if (internalClip) add("Bearbeiten", "Einfügen (zuletzt kopiert)", () => pasteNodes(internalClip.nodes, ""), { kbd: "Strg+V" });
    add("Bearbeiten", "Rückgängig", undo, { kbd: "Strg+Z" });
    add("Bearbeiten", "Wiederholen", redo, { kbd: "Strg+Y" });
    add("Auswahl", "Alles auswählen (sichtbar)", selectAll, { kbd: "Strg+A" });
    if (multi.size > 1 || sel)
      add(
        "Auswahl",
        "Auswahl aufheben",
        () => {
          multi.clear();
          sel = null;
          pop = null;
          render();
        },
        { kbd: "Esc" },
      );
    VMODES.forEach(([k, l], i) => add("Ansicht", `Markierungen: ${l}`, () => setVm(k), { kbd: `Alt+${i + 1}` }));
    add("Ansicht", ui.focus ? "Fokus beenden" : "Nur Fläche (Fokus)", toggleFocus, { kbd: "Strg+." });
    add("Ansicht", ui.propsOpen ? "Eigenschaften ausblenden" : "Eigenschaften einblenden", () => {
      ui.propsOpen = !ui.propsOpen;
      save();
      render();
    });
    add("Ansicht", "Alles aufklappen", () => setOpenAll(true));
    add("Ansicht", "Alles zuklappen", () => setOpenAll(false));
    add("Ansicht", "Alles einpassen", fit, { kw: "zoom" });
    add("Ansicht", "Zoom 100 %", () => zoomCenter(1 / ui.zoom), { kw: "zoom" });
    add("Ansicht", ui.list ? "Liste ausblenden" : "Liste einblenden", () => setList(!ui.list));
    add(
      "Ansicht",
      ui.legend ? "Legende schließen" : "Legende öffnen",
      () => {
        ui.legend = !ui.legend;
        save();
        renderChrome();
      },
      { kw: "formen farben" },
    );
    add("Ansicht", "Hell / Dunkel umschalten", toggleTheme, { kw: "theme dunkelmodus dark mode" });
    add("Ansicht", ui.lang === "de" ? "Sprache: Englisch" : "Sprache: Deutsch", () => {
      ui.lang = ui.lang === "de" ? "en" : "de";
      save();
      render();
    });
    add("Prüfung", "Zum nächsten Fehler / zur nächsten Warnung", firstIssue);
    add("Prüfung", ui.checksOpen ? "Prüfleiste einklappen" : "Prüfleiste aufklappen", toggleChecks);
    add("Datei", "Modell speichern", () => $("#save-btn").click());
    add("Datei", "Modell laden …", () => $("#load-btn").click());
    add("Datei", "Export für den Import nach ART-DECOR®", () => $("#export-btn").click());
    add("Datei", "Datensatz aus ART-DECOR® laden (Datei des Import-Werkzeugs) …", () => $("#load-file").click(), { kw: "import werkzeug" });
    if (basis)
      add(
        "Prüfung",
        "Änderungen gegenüber ART-DECOR® anzeigen",
        () => {
          ui.footTab = "diff";
          ui.checksOpen = true;
          save();
          render();
        },
        { kw: "diff vergleich" },
      );
    add("Datei", "Version speichern …", saveVersion, { kw: "sichern stand" });
    add(
      "Datei",
      "Versionen und Sicherungen …",
      () => {
        dV.showModal();
        renderVersions();
      },
      { kw: "wiederherstellen vergleichen backup" },
    );
    add("Datei", "Dokumentation erzeugen (HTML/PDF) …", openDocDialog, { kw: "drucken pdf übersicht" });
    add("Datei", "Als FHIR Logical Model exportieren …", openFhirDialog, { kw: "structuredefinition fhir logical export" });
    add("Datei", "Als ART-DECOR®-XML exportieren …", openDecorDialog, { kw: "decor xml dataset datensatz export" });
    if (compare) add("Prüfung", "Vergleich mit Version beenden", endCompare);
    add("Datei", "Referenzmodell laden (FHIR-Paket) …", () => refFile.click(), { kw: "eu ehds logical model vorlage package" });
    if (REF) add("Ansicht", "Referenzmodell anzeigen", openRef, { kw: "eu ehds vorlage" });
    add("Datei", "Beispielmodell laden", loadSample);
    if (allNodes(model.nodes).some(cardInName)) add("Prüfung", "Kardinalität aus den Namen entfernen", fixCardNames, { kw: "name kardinalität korrigieren" });
    add("Hilfe", `Über AD-Mod (Version ${ADM.VERSION})`, showAbout, { kw: "version changelog" });
    add("Hilfe", "Tastenkürzel anzeigen", () => $("#dlg-keys").showModal());
    ownBlocks.forEach((x) => add("Baustein", x.name, () => insertNear(fromBlock(x.node, x.name)), { sub: "eigener Baustein", kw: "einfügen vorlage" }));
    LIB.forEach((x) => add("Baustein", x.name, () => insertNear(x.make()), { sub: x.cat, kw: "einfügen vorlage " + x.desc }));
    const walk = (l, path) =>
      l.forEach((n) => {
        const p = path.concat(n.name.de || "(ohne Namen)");
        add(
          "Gehe zu",
          nm(n),
          () => {
            multi.clear();
            reveal(n.id);
          },
          { sub: path.join(" › "), kw: n.name.en || "", node: n },
        );
        walk(n.children || [], p);
      });
    walk(model.nodes, []);
    return c;
  }
  function renderCmd() {
    const q = cmdIn.value.trim().toLowerCase(),
      words = q.split(/\s+/).filter(Boolean);
    const score = (x) => {
      const l = x.label.toLowerCase();
      if (!q) return x.group === "Gehe zu" || x.group === "Baustein" ? -1 : 1;
      const hay = (x.label + " " + x.sub + " " + x.kw + " " + x.group).toLowerCase();
      if (!words.every((w) => hay.includes(w))) return -1;
      return l.startsWith(q) ? 3 : l.includes(q) ? 2 : 1;
    };
    cmdShown = cmdItems
      .map((x, i) => ({ x, s: score(x), i }))
      .filter((o) => o.s >= 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .slice(0, 60)
      .map((o) => o.x);
    cmdIdx = clamp(cmdIdx, 0, Math.max(0, cmdShown.length - 1));
    cmdList.replaceChildren();
    if (!cmdShown.length) cmdList.append(el("div", "cmdk-empty", "Nichts gefunden"));
    cmdShown.forEach((x, i) => {
      const r = el("div", "cmdk-item" + (i === cmdIdx ? " on" : ""));
      r.setAttribute("role", "option");
      r.setAttribute("aria-selected", i === cmdIdx);
      const ic = x.node ? shapeOf(x.node, true) : x.group === "Baustein" ? makeShape({ group: true, small: true }) : el("span", "cmdk-dot");
      const t = el("div", "cmdk-t");
      t.append(el("span", "cmdk-l", x.label));
      if (x.sub) t.append(el("span", "cmdk-s", x.sub));
      r.append(ic, t, el("span", "cmdk-g", x.group));
      if (x.kbd) r.append(el("kbd", null, x.kbd));
      r.addEventListener("pointermove", () => {
        if (cmdIdx !== i) {
          cmdIdx = i;
          renderCmd();
        }
      });
      r.addEventListener("click", () => runCmd(x));
      cmdList.append(r);
    });
    const on = cmdList.querySelector(".on");
    if (on) on.scrollIntoView({ block: "nearest" });
  }
  function openCmd() {
    closeMenus();
    pop = null;
    renderPop();
    cmdItems = buildCommands();
    cmdIdx = 0;
    cmdIn.value = "";
    cmdk.hidden = false;
    renderCmd();
    cmdIn.focus();
  }
  function closeCmd() {
    cmdk.hidden = true;
  }
  function runCmd(x) {
    closeCmd();
    x.run();
  }
  cmdIn.addEventListener("input", () => {
    cmdIdx = 0;
    renderCmd();
  });
  cmdIn.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      cmdIdx = Math.min(cmdIdx + 1, cmdShown.length - 1);
      renderCmd();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      cmdIdx = Math.max(cmdIdx - 1, 0);
      renderCmd();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (cmdShown[cmdIdx]) runCmd(cmdShown[cmdIdx]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeCmd();
      focusSel("canvas");
    }
  });
  cmdk.addEventListener("pointerdown", (e) => {
    if (e.target === cmdk) closeCmd();
  });
  $("#cmdk-btn").addEventListener("click", openCmd);

  // ---------- Hover-Karte (statt Browser-Tooltip): erscheint kurz nach dem Überfahren, mit allen Angaben formatiert ----------
  const hc = el("div", "hcard");
  hc.hidden = true;
  hc.setAttribute("role", "tooltip");
  document.body.append(hc);
  let hcT = null,
    hcFor = null;
  const HC_SEL = ".node[data-id], .row[data-id], .ref-row[data-key]";
  function hcHide() {
    clearTimeout(hcT);
    hcT = null;
    hcFor = null;
    hc.hidden = true;
  }
  function hcNode(n) {
    const top = el("div", "hc-h");
    top.append(shapeOf(n, true));
    const t = el("div");
    t.append(el("b", null, n.name.de || "(ohne Namen)"));
    if (n.name.en && n.name.en !== n.name.de) t.append(el("div", "hc-en", n.name.en));
    top.append(t);
    hc.append(top, el("div", "hc-sum", summary(n)));
    const desc = composedDesc(n, "de");
    if (desc) hc.append(el("div", "hc-desc", desc));
    termList(n).forEach((x) => {
      const r = el("div", "hc-row");
      r.append(tdot(x.k), el("span", null, x.text));
      hc.append(r);
    });
    const ct = C.constraintText(n.constraints);
    if (ct) hc.append(el("div", "hc-row", "Wertangaben: " + ct));
    if (REF) {
      const r = refState(n);
      if (r) {
        const d2 = el("div", "hc-row hc-ref rf-" + r.st);
        d2.append(el("span", "hc-strip"), el("span", null, r.st === "zusatz" ? "kein Gegenstück im Referenzmodell" : `${r.key} · ${r.st}`));
        hc.append(d2);
      }
    }
    const df = DIFF && DIFF.res.get(n.id);
    if (df) hc.append(el("div", "hc-row hc-df", diffText(df)));
    const hh = hkOf(n);
    if (hh) {
      const r3 = el("div", "hc-row hc-hk");
      r3.append(el("span", "hkb hk-" + hh.art, HK[hh.art].k), el("span", null, hkText(hh) + (hh.inhalt ? " · Inhalt verändert" : "")));
      hc.append(r3);
    }
    (lastIss.get(n.id) || []).forEach((i) => hc.append(el("div", "hc-iss " + i.sev, i.text)));
  }
  function hcRef(r) {
    const top = el("div", "hc-h");
    top.append(makeShape({ group: r.kind !== "item", choice: r.kind === "choice", dtype: r.dtype, small: true }));
    top.append(el("b", null, r.name));
    hc.append(top, el("div", "hc-sum", `${r.min}..${r.max} · ${r.kind === "ref" ? typeLabel(r.target) : r.types.join(" | ")}`));
    if (r.short) hc.append(el("div", "hc-desc", r.short));
    if (r.binding) {
      const b = el("div", "hc-row");
      b.append(tdot("vs"), el("span", null, "Bindung: " + bindText(r.binding)));
      hc.append(b);
    }
    if (r.binding && !r.binding.vs) {
      const sy = euSystems(r.binding.d);
      if (sy.hits.length) {
        const c2 = el("div", "hc-row");
        c2.append(
          tdot("cs"),
          el(
            "span",
            null,
            sy.hits.map((h) => h.name + (h.extra.length ? ` (${h.extra.join(", ")})` : "")).join(", ") +
              (sy.rest.length ? " · offen: " + sy.rest.join(", ") : ""),
          ),
        );
        hc.append(c2);
      }
    }
    if (r.obl) {
      const o2 = el("div", "hc-row");
      o2.append(tdot("obl"), el("span", null, C.oblText(r.obl)));
      hc.append(o2);
    }
    if (r.def && r.def !== r.short) hc.append(el("div", "hc-def", r.def));
    if (r.com) hc.append(el("div", "hc-def", "Kommentar: " + r.com));
    if (r.req) hc.append(el("div", "hc-row", "Herkunft: " + r.req));
    if (r.ib) hc.append(el("div", "hc-row", "geerbt aus " + r.ib));
    if (r.kind === "virtual") return;
    const ids = refMap.get(r.key) || [];
    hc.append(el("div", "hc-row", ids.length ? `zugeordnet: ${ids.length} eigene(s) Element(e)` : "noch nicht im Modell – ＋ übernimmt nach Vorlage"));
  }
  function hcShow(t) {
    hc.replaceChildren();
    if (t.dataset.key) {
      const r = refByKey(t.dataset.key);
      if (!r) return;
      hcRef(r);
    } else {
      const f = find(t.dataset.id);
      if (!f) return;
      hcNode(f.node);
    }
    hc.hidden = false;
    const r = t.getBoundingClientRect(),
      w = hc.offsetWidth,
      h2 = hc.offsetHeight;
    let x = r.left + 12,
      y = r.bottom + 8;
    if (x + w > innerWidth - 8) x = innerWidth - w - 8;
    if (y + h2 > innerHeight - 8) y = Math.max(8, r.top - h2 - 8);
    hc.style.left = Math.max(8, x) + "px";
    hc.style.top = y + "px";
  }
  document.addEventListener("pointerover", (e) => {
    if (drag || e.buttons || e.pointerType === "touch") return;
    const t = e.target.closest(HC_SEL);
    if (t === hcFor) return;
    hcHide();
    if (!t || t.querySelector(".rename")) return;
    hcFor = t;
    hcT = setTimeout(() => {
      if (hcFor === t && t.isConnected) hcShow(t);
    }, 450);
  });
  document.addEventListener("pointerout", (e) => {
    if (hcFor && !hcFor.contains(e.relatedTarget)) hcHide();
  });
  ["pointerdown", "wheel"].forEach((ev) => document.addEventListener(ev, hcHide, true));

  // ---------- Eigene Rückfragen statt confirm()/prompt(): mit Folgen und dem Hinweis, ob Rückgängig möglich ist ----------
  const WERKZEUG = { name: "AD-Mod", version: ADM.VERSION };
  const UNDO_NOTE = "Rückgängig mit Strg+Z ist möglich.",
    NO_UNDO_NOTE = "Das lässt sich nicht rückgängig machen.";
  // buttons: [{ label, value, cls, focus }]; Esc oder Schließen ergibt null. Mit input wird der eingegebene Text zurückgegeben (value "@input").
  function choose(o) {
    return new Promise((resolve) => {
      const d = el("dialog", "ask-dlg" + (o.danger ? " danger" : ""));
      d.setAttribute("aria-label", o.title);
      const h = el("div", "dlg-h");
      h.append(el("h2", null, o.title));
      const b = el("div", "dlg-b");
      if (o.text) b.append(el("p", null, o.text));
      if (o.list && o.list.length) {
        const ul = el("ul", "ask-list");
        o.list.slice(0, 12).forEach((x) => ul.append(el("li", null, x)));
        if (o.list.length > 12) ul.append(el("li", "more", `… und ${o.list.length - 12} weitere`));
        b.append(ul);
      }
      let inp = null;
      if (o.input) {
        inp = el("input", "ask-in");
        inp.value = o.input.value || "";
        inp.setAttribute("aria-label", o.input.label || o.title);
        const l = el("label", "fld");
        l.append(el("span", null, o.input.label || ""), inp);
        b.append(l);
      }
      if (o.note) b.append(el("p", "ask-note" + (o.irreversible ? " irr" : ""), o.note));
      const f = el("div", "dlg-f");
      let result = null,
        first = null;
      const finish = (v) => {
        result = v === "@input" ? inp.value : v;
        d.close();
      };
      o.buttons.forEach((bt) => {
        const x = el("button", "btn" + (bt.cls ? " " + bt.cls : ""), bt.label);
        x.type = "button";
        x.addEventListener("click", () => finish(bt.value));
        f.append(x);
        if (bt.focus) first = x;
      });
      if (inp)
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            finish("@input");
          }
        });
      d.addEventListener("close", () => {
        d.remove();
        resolve(result);
      });
      d.append(h, b, f);
      document.body.append(d);
      d.showModal();
      (inp || first || f.lastChild).focus();
      if (inp) inp.select();
    });
  }
  const ask = (o) =>
    choose(
      Object.assign({}, o, {
        buttons: [
          { label: o.cancel || "Abbrechen", value: false, focus: !!o.irreversible },
          { label: o.ok || "OK", value: true, cls: o.danger ? "danger strong" : "primary", focus: !o.irreversible },
        ],
      }),
    ).then((v) => v === true);
  const askText = (o) =>
    choose(
      Object.assign({}, o, {
        input: { value: o.value, label: o.label },
        buttons: [
          { label: "Abbrechen", value: null },
          { label: o.ok || "OK", value: "@input", cls: "primary" },
        ],
      }),
    );
  const notice = (o) => choose(Object.assign({}, o, { buttons: [{ label: "OK", value: true, cls: "primary", focus: true }] }));
  const problems = (title, text, errs) => notice({ title, text, list: errs.map((x) => `${x.where}: ${x.text}`) });
  function showAbout() {
    notice({
      title: `AD-Mod ${ADM.VERSION}`,
      text: "Modellierungshilfe für ART-DECOR®-Datensätze – Entwurf ohne Server; alles bleibt im eigenen Browser.",
      list: [
        `Werkzeug-Version: ${ADM.VERSION}`,
        `Modelldatei: ${ADM.schema.MODEL_FORMAT} (liest ${ADM.schema.KNOWN_MODEL.join(", ")})`,
        "Exportdatei: ad-modell-1 (neues Modell), ad-modell-2 (Änderungen zu einem ART-DECOR®-Stand)",
        "Jede gespeicherte und exportierte Datei trägt die Werkzeug-Version im Feld „werkzeug“.",
        "Änderungen je Version: CHANGELOG.md im Repository",
      ],
    });
  }

  // ---------- Tabs abstimmen: nur ein Tab bearbeitet; ein zweiter zeigt nur an (und folgt den Änderungen) ----------
  let roBar = null,
    wantTake = false,
    probing = false;
  function roToast() {
    toast("Nur Ansicht – das Modell wird in einem anderen Tab bearbeitet. Oben „Hier bearbeiten“ wählen.");
  }
  function enterReadOnly(why) {
    clearTimeout(saveT);
    readOnly = true;
    props.inert = true;
    $("#app").classList.add("readonly");
    pop = null;
    if (!roBar) {
      roBar = el("div", "ro-bar");
      roBar.setAttribute("role", "status");
      document.body.append(roBar);
    }
    roBar.replaceChildren(
      el(
        "span",
        null,
        why === "conflict"
          ? "Ein anderer Tab hat dieses Modell inzwischen gespeichert. Damit nichts überschrieben wird, speichert dieser Tab nicht mehr."
          : why === "taken"
            ? "Die Bearbeitung wurde in einem anderen Tab übernommen – hier nur Ansicht."
            : "Dieses Modell ist schon in einem anderen Tab geöffnet – hier nur Ansicht, damit sich die Tabs nicht gegenseitig überschreiben.",
      ),
    );
    const b = el("button", "btn sm primary", why === "conflict" ? "Neu laden" : "Hier bearbeiten");
    b.type = "button";
    b.addEventListener("click", () => {
      if (why === "conflict" || !bc) return location.reload();
      wantTake = true;
      b.disabled = true;
      bc.postMessage({ t: "uebernehmen", tab: TAB });
      setTimeout(() => location.reload(), 1500);
    });
    roBar.append(b);
    showSaved();
    render();
  }
  // Nur-Ansicht folgt dem bearbeitenden Tab
  function followStored() {
    try {
      const s = JSON.parse(localStorage.getItem(LS) || "null"),
        b = JSON.parse(localStorage.getItem(LSB) || "null");
      const r = ADM.schema.modelFile({ model: s && s.model, basis: b });
      if (!r.ok) return;
      model = loadModel(r.model);
      basis = basisFrom(r.basis);
      adoptOpen(r, s.ui);
      knownAt = +s.savedAt || knownAt;
      render();
    } catch (e) {
      /* nächster Stand kommt mit der nächsten Speicherung */
    }
  }
  const bc = (() => {
    try {
      return typeof BroadcastChannel === "function" ? new BroadcastChannel("ad-mod-3") : null;
    } catch (e) {
      return null;
    }
  })();
  if (bc) {
    bc.onmessage = (e) => {
      const m = e.data || {};
      if (m.tab === TAB) return;
      if (m.t === "hallo" && !readOnly) bc.postMessage({ t: "da", tab: TAB, at: TAB_AT });
      else if (m.t === "da" && probing && !readOnly && (m.at < TAB_AT || (m.at === TAB_AT && m.tab < TAB))) enterReadOnly("other");
      else if (m.t === "uebernehmen" && !readOnly) {
        if (saveT) {
          clearTimeout(saveT);
          persist();
        }
        enterReadOnly("taken");
        bc.postMessage({ t: "freigegeben", tab: TAB });
      } else if (m.t === "freigegeben" && wantTake) location.reload();
    };
    probing = true;
    bc.postMessage({ t: "hallo", tab: TAB });
    setTimeout(() => {
      probing = false;
    }, 600);
  }
  // Sicherheitsnetz auch ohne BroadcastChannel: speichert ein anderer Tab, hört dieser auf zu speichern
  window.addEventListener("storage", (e) => {
    if (e.key !== LSO || !e.newValue) return;
    let o;
    try {
      o = JSON.parse(e.newValue);
    } catch (x) {
      return;
    }
    if (!o || o.tab === TAB) return;
    if (readOnly) followStored();
    else if ((+o.savedAt || 0) > knownAt) enterReadOnly("conflict");
  });
  $("#saved").addEventListener("click", () => {
    if (blocked) return showRecovery();
    if (!saveStat.ls && saveStat.db === false)
      notice({
        title: "Nicht gespeichert",
        text: "Der Browser hat das Speichern abgelehnt (Speicher voll oder gesperrt, z. B. durch Richtlinien oder ein privates Fenster). Bitte den Stand über „Speichern“ als Datei sichern.",
      });
    else if (saveStat.db === false)
      notice({
        title: "Gespeichert – ohne Datenbank",
        text: "Der Stand liegt im Schnellspeicher des Browsers. Die Browser-Datenbank ist nicht verfügbar, deshalb gibt es keine Versionen und automatischen Sicherungen. Wichtige Stände bitte zusätzlich als Datei speichern.",
      });
  });

  // ---------- Meldungen ----------
  function toast(msg, actLabel, act) {
    const t = el("div", "toast");
    t.append(el("span", null, msg));
    if (actLabel) {
      const b = el("button", null, actLabel);
      b.addEventListener("click", () => {
        act();
        t.remove();
      });
      t.append(b);
    }
    $("#toasts").append(t);
    setTimeout(() => t.remove(), 4200);
  }

  window.ENTWURF_REF = { loadRefFiles, refByKey, refTop, refKids, adoptRef, setMapping, get: () => REF };
  window.ENTWURF = {
    reset: () => {
      localStorage.removeItem(LS);
      location.reload();
    },
    model: () => model,
    ui,
    render,
    renderLightNow,
    domNodes: () => nodeEls.size,
    saveVersion,
    backupNow,
    renderVersions,
    startCompare,
    endCompare,
    openDocDialog,
    openFhirDialog,
    openDecorDialog,
    exportData,
    isOpen: (id) => openSet.has(id),
    setOpen: (id, v) => {
      if (v) openSet.add(id);
      else openSet.delete(id);
    },
    hkOf: (id) => {
      const f = find(id);
      return f ? hkOwn(f.node) : null;
    },
    get compare() {
      return compare;
    },
    get basis() {
      return basis;
    },
    undo,
    redo,
    exportGate,
    loadModelFile,
    loadArtDecorFile,
    restoreVersion,
    enterReadOnly,
    get readOnly() {
      return readOnly;
    },
    get blocked() {
      return blocked;
    },
    persist,
    saveStat: () => saveStat,
  };
  $("#app-ver").textContent = ADM.VERSION;
  applyTheme();
  render();
  loadFromStore().then(() => {
    if (blocked) showRecovery();
  });
})();
