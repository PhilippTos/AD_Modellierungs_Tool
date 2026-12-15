/* AD-Mod – Modell
   Normalisieren, Knoten anlegen und suchen (Datenmodell 2). */
(function (app) {
  "use strict";
  const C = ADM.core;
  const { DT, CONF, STATUS, STRENGTH, csMigrate, csName, VS_TYPES, SCT, LNC } = ADM.core;
  Object.assign(app, { setGroupKind, setOpen, normalize, normVs, vsText, seed, loadModel });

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
    // ebenso Slicing-Eigenschaften (FHIR-Slicing-1 an der Gruppe, FHIR-Slice-1 am Slice)
    if (!n.slicing) n.slicing = C.slicingFromProp(n.props.find((p) => p.name === "FHIR-Slicing-1"));
    if (!n.slice) n.slice = C.sliceFromProp(n.props.find((p) => p.name === "FHIR-Slice-1"));
    n.props = n.props.filter((p) => !C.DERIVED_PROP_RE.test(p.name || ""));
    n.slice =
      n.slice && typeof n.slice === "object" && (n.slice.name || n.slice.value)
        ? { name: String(n.slice.name || ""), value: String(n.slice.value || "") }
        : null;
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
      n.slicing =
        n.slicing && typeof n.slicing === "object"
          ? {
              discriminator: C.SLICE_DISCRIMINATORS[n.slicing.discriminator] ? n.slicing.discriminator : "value",
              path: String(n.slicing.path || ""),
              rules: C.SLICE_RULES[n.slicing.rules] ? n.slicing.rules : "open",
            }
          : null;
      n.choice = !!n.choice && !n.slicing;
      delete n.dtype;
      n.vs = null;
      n.fixed = null;
      n.cs = null;
      n.constraints = null;
    } else {
      n.dtype = DT[n.dtype] ? n.dtype : null;
      delete n.children;
      delete n.choice;
      delete n.slicing;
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
  /** Art einer Gruppe: "group", "choice" (Auswahl) oder "slices" (Slice-Gruppe); Slices erhalten einen Namensvorschlag */
  function setGroupKind(n, kind) {
    n.choice = kind === "choice";
    if (kind !== "slices") n.slicing = null;
    else {
      if (!n.slicing) n.slicing = { discriminator: "value", path: "system", rules: "open" };
      if (n.max !== "*" && !(+n.max > 1)) n.max = "*";
      n.children.forEach((c) => {
        if (!c.slice) c.slice = { name: C.sliceNameFrom(c.name.en || c.name.de), value: "" };
      });
    }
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
    const libMake = (name) => app.LIB.find((x) => x.name === name).make();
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
                  vs: app.vsC("Geschlecht", "http://hl7.org/fhir/administrative-gender", [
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
                  vs: app.vsC("Klinischer Status", "http://terminology.hl7.org/CodeSystem/condition-clinical", [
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
                I("Auslöser", "code", 1, 1, { vs: app.vsInc("SNOMED CT", SCT), desc: { de: "Substanz oder Produkt, das die Reaktion auslöst." } }),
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

  Object.assign(app, { nid, openSet, isOpen, G, I, newFixed, newVs });
})(ADM.app);
