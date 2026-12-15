/* AD-Mod – Modell als FHIR Logical Model (StructureDefinition, kind = logical) exportieren (ohne DOM).
   R4 (4.0.1) oder R5 (5.0.0); optional als Bundle mit den neu angelegten ValueSets. */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));

  const TYPE = {
    code: "CodeableConcept",
    ordinal: "CodeableConcept",
    string: "string",
    text: "string",
    date: "date",
    datetime: "dateTime",
    quantity: "Quantity",
    boolean: "boolean",
    identifier: "Identifier",
    count: "integer",
    decimal: "decimal",
    duration: "Duration",
    ratio: "Ratio",
    currency: "Money",
    blob: "Attachment",
  };
  const translit = (s) =>
    String(s || "")
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/Ä/g, "Ae")
      .replace(/Ö/g, "Oe")
      .replace(/Ü/g, "Ue")
      .replace(/ß/g, "ss");
  const words = (s) =>
    translit(s)
      .replace(/\[[^\]]*\]/g, " ")
      .split(/[^A-Za-z0-9]+/)
      .filter(Boolean);
  // FHIR-Elementname: [A-Za-z][A-Za-z0-9]*, lowerCamelCase, höchstens 64 Zeichen
  function elementName(s) {
    const w = words(s);
    if (!w.length) return "element";
    let n = w.map((x, i) => (i ? x.charAt(0).toUpperCase() + x.slice(1) : x.charAt(0).toLowerCase() + x.slice(1))).join("");
    if (!/^[A-Za-z]/.test(n)) n = "e" + n;
    return n.slice(0, 64);
  }
  function typeName(s) {
    const w = words(s);
    const n = w.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join("") || "Modell";
    return (/^[A-Za-z]/.test(n) ? n : "M" + n).slice(0, 64);
  }

  function build(model, opts) {
    const C = ADM.core,
      o = Object.assign(
        { fhirVersion: "4.0.1", baseUrl: "http://example.org/fhir", version: "0.1.0", status: "draft", bundle: true, nameOf: null },
        opts || {},
      );
    const r5 = /^5\./.test(o.fhirVersion),
      base = String(o.baseUrl || "").replace(/\/+$/, "");
    const groupType = r5 ? "Base" : "BackboneElement";
    const name = o.name || typeName(model.name.en || model.name.de);
    const url = `${base}/StructureDefinition/${name}`;
    const warnings = [],
      valueSets = [],
      vsUrls = new Map(),
      mappings = new Map();
    const els = [{ id: name, path: name, short: model.name.de || name, definition: model.name.de || name, min: 0, max: "*" }];
    if (!r5) els[0].base = { path: name, min: 0, max: "*" };
    const sysUri = (x) => (x === C.AD_HOC ? `${base}/CodeSystem/adhoc` : C.csUri(x));
    function valueSetFor(v, n) {
      if (v.mode === "ref") return /^[0-2](\.\d+)+$/.test(v.ref) ? "urn:oid:" + v.ref : v.ref;
      const id = C.vsTechName(v) || elementName(n.name.de);
      const vurl = `${base}/ValueSet/${id}`;
      if (!vsUrls.has(vurl)) {
        const bySys = new Map();
        v.concepts.forEach((c) => {
          const s = sysUri(c.system);
          if (!bySys.has(s)) bySys.set(s, []);
          bySys.get(s).push({ code: c.code, display: c.display || undefined });
        });
        const include = v.includes.map((s) => ({ system: sysUri(s) })).concat([...bySys].map(([system, concept]) => ({ system, concept })));
        if (v.concepts.some((c) => c.system === C.AD_HOC) || v.includes.includes(C.AD_HOC))
          warnings.push(`ValueSet „${v.displayName.de}“: projekteigenes Codesystem als ${base}/CodeSystem/adhoc – CodeSystem separat anlegen`);
        valueSets.push({
          resourceType: "ValueSet",
          id,
          url: vurl,
          version: o.version,
          name: id,
          title: v.displayName.de || id,
          status: "draft",
          description: v.desc || undefined,
          compose: { include },
        });
        vsUrls.set(vurl, true);
      }
      return vurl;
    }
    let ck = 0;
    // slicedBy: Slicing der Elterngruppe – dann sind die Einträge Slices (gleicher Pfad, ID mit „:sliceName“)
    function walk(list, parentPath, parentId, slicedBy) {
      const used = new Map();
      list.forEach((n) => {
        let en = slicedBy ? (n.slice && n.slice.name) || C.sliceNameFrom(n.name.en || n.name.de) || "slice" : elementName(n.name.en || n.name.de),
          k = 2;
        if (used.has(en)) {
          while (used.has(en + k)) k++;
          warnings.push(`„${n.name.de}“: ${slicedBy ? "Slice-Name" : "Elementname"} „${en}“ doppelt – als „${en + k}“ exportiert`);
          en = en + k;
        }
        used.set(en, true);
        const path = slicedBy ? parentPath : `${parentPath}.${en}`,
          id = slicedBy ? `${parentId}:${en}` : `${parentId}.${en}`,
          comments = [];
        let min = n.min,
          max = n.max;
        if (!C.cardKnown(n)) {
          min = 0;
          max = "*";
          comments.push("Kardinalität im Modell unbekannt");
          warnings.push(`„${n.name.de}“: Kardinalität unbekannt – als 0..* exportiert`);
        }
        if (n.conf === "NP") max = 0;
        const e = {
          id,
          path,
          short: (n.name.de || en).slice(0, 250),
          definition: C.composedDesc(n, "de", o.nameOf) || n.name.de || en,
          min: +min,
          max: String(max),
        };
        if (slicedBy) e.sliceName = en;
        if (!r5) e.base = { path, min: +min, max: String(max) };
        if (n.name.en && n.name.en !== n.name.de) comments.push(`EN: ${n.name.en}`);
        if (n.desc.en) comments.push(`EN: ${n.desc.en}`);
        comments.push(`Konformanz: ${C.CONF[n.conf]}`);
        if (n.type === "group") {
          e.type = [{ code: groupType }];
          if (n.slicing) {
            // R5 kennt „pattern“ nur noch als „value“
            const t = r5 && n.slicing.discriminator === "pattern" ? "value" : n.slicing.discriminator;
            e.slicing = { discriminator: [{ type: t, path: n.slicing.path || "$this" }], ordered: false, rules: n.slicing.rules };
            comments.push(`Slices: ${C.slicingText(n.slicing)}`);
          }
          if (n.choice && n.children.length) {
            const kids = new Map();
            n.children.forEach((c) => {
              let cn = elementName(c.name.en || c.name.de),
                j = 2;
              if (kids.has(cn)) {
                while (kids.has(cn + j)) j++;
                cn = cn + j;
              }
              kids.set(cn, true);
            });
            const u = `(${[...kids.keys()].join(" | ")}).count()`,
              cmin = n.min == null ? 0 : +n.min;
            const expr = n.max === "*" || n.max == null ? `${u} >= ${cmin}` : `${u} >= ${cmin} and ${u} <= ${+n.max}`;
            e.constraint = [
              {
                key: `adm-auswahl-${++ck}`,
                severity: "error",
                human: `Auswahl: ${n.max === 1 ? "genau eine" : "eine oder mehrere"} der Optionen (${C.card(n)})`,
                expression: expr,
              },
            ];
            comments.push("Auswahlgruppe");
          }
        } else {
          if (!n.dtype) {
            warnings.push(`„${n.name.de}“: kein Datentyp – als string exportiert`);
            comments.push("Datentyp im Modell nicht festgelegt");
          }
          if (n.dtype === "complex") {
            warnings.push(`„${n.name.de}“: Datentyp „Komplex“ – als ${groupType} exportiert`);
          }
          e.type = [{ code: n.dtype === "complex" ? groupType : TYPE[n.dtype] || "string" }];
          if (n.vs) e.binding = { strength: n.vs.strength || "required", description: n.vs.displayName.de || undefined, valueSet: valueSetFor(n.vs, n) };
          if (n.fixed) {
            if (C.CODED.has(n.dtype))
              e.patternCodeableConcept = { coding: [{ system: sysUri(n.fixed.system), code: n.fixed.code, display: n.fixed.display || undefined }] };
            else if (n.fixed.value) {
              const t = e.type[0].code;
              e["pattern" + t.charAt(0).toUpperCase() + t.slice(1)] =
                t === "boolean" ? n.fixed.value === "true" : t === "integer" ? +n.fixed.value : n.fixed.value;
            }
          }
        }
        if (n.ta.length) e.code = n.ta.filter((t) => t.code).map((t) => ({ system: sysUri(t.system), code: t.code, display: t.display || undefined }));
        // Wertangaben: Höchstlänge und – bei genau einem Bereich ohne Einheit – Minimum/Maximum
        const lim = n.constraints;
        if (lim && e.type && e.type[0]) {
          const t = e.type[0].code;
          if (lim.maxLength != null && t === "string") e.maxLength = lim.maxLength;
          const r0 = lim.ranges.length === 1 && !lim.ranges[0].unit ? lim.ranges[0] : null;
          if (r0 && (t === "integer" || t === "decimal")) {
            const T = t.charAt(0).toUpperCase() + t.slice(1);
            if (r0.min != null) e["minValue" + T] = r0.min;
            if (r0.max != null) e["maxValue" + T] = r0.max;
          }
        }
        if (n.conf === "C" && n.condition) {
          const h = C.condSentence(n, o.nameOf);
          if (h) {
            const key = `adm-bed-${++ck}`;
            e.constraint = (e.constraint || []).concat([{ key, severity: "error", human: h.replace(/^Bedingung:\s*/, "") }]);
            e.condition = [key];
          }
        }
        // Mappings: FHIR-Mapping-1 → „fhir“, übrige „…-Mapping-1“ (z. B. EHDS-1.0.0-Mapping-1) mit Overlap/Kommentar
        const maps = [];
        if (n.fhir) {
          maps.push({ identity: "fhir", map: n.fhir });
          mappings.set("fhir", "FHIR");
        }
        n.props
          .filter((p) => /-Mapping-1$/.test(p.name) && p.value && !/-Overlap-1$|-Kommentar-1$/.test(p.name))
          .forEach((p) => {
            const pre = p.name.replace(/-Mapping-1$/, ""),
              id = pre
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");
            const ov = (n.props.find((q) => q.name === `${pre}-Mapping-Overlap-1`) || {}).value,
              mapComment = (n.props.find((q) => q.name === `${pre}-Mapping-Kommentar-1`) || {}).value;
            maps.push({ identity: id, map: p.value, comment: [ov && `Overlap: ${ov}`, mapComment].filter(Boolean).join(" – ") || undefined });
            mappings.set(id, pre);
          });
        if (maps.length) e.mapping = maps;
        const other = n.props.filter((p) => p.name && p.value && !/-Mapping(-Overlap|-Kommentar)?-1$/.test(p.name)).map((p) => `${p.name}: ${p.value}`);
        if (other.length) comments.push(...other);
        e.comment = comments.join("\n");
        els.push(e);
        // Slice: Unterscheidungswert am Diskriminator-Pfad (value → fixed…, pattern → pattern…)
        const sv = slicedBy && n.slice && n.slice.value,
          dp = slicedBy && slicedBy.path;
        if (sv && dp && dp !== "$this" && (slicedBy.discriminator === "value" || slicedBy.discriminator === "pattern")) {
          if ((n.children || []).some((c) => elementName(c.name.en || c.name.de) === dp)) e.comment += `\nUnterscheidung über das Unterelement „${dp}“ = ${sv}`;
          else {
            const t = /^(https?:|urn:)/.test(sv) ? "uri" : "string",
              d = {
                id: `${id}.${dp}`,
                path: `${path}.${dp}`,
                short: `Unterscheidung des Slices (${dp})`,
                definition: `Diskriminator ${slicedBy.discriminator} am Pfad „${dp}“ für den Slice „${en}“`,
                min: 1,
                max: "1",
                type: [{ code: t }],
              };
            d[(slicedBy.discriminator === "pattern" ? "pattern" : "fixed") + (t === "uri" ? "Uri" : "String")] = sv;
            if (!r5) d.base = { path: d.path, min: 1, max: "1" };
            els.push(d);
          }
        }
        if (n.type === "group") walk(n.children, path, id, n.slicing || null);
      });
    }
    walk(model.nodes, name, name, null);
    const sd = {
      resourceType: "StructureDefinition",
      id: name,
      url,
      version: o.version,
      name,
      title: model.name.de || name,
      status: o.status,
      date: new Date().toISOString().slice(0, 10),
      publisher: o.publisher || undefined,
      description: o.description || `Logical Model aus AD-Mod: ${model.name.de || name}`,
      fhirVersion: o.fhirVersion,
      mapping: [...mappings].map(([identity, nme]) => ({ identity, name: nme })),
      kind: "logical",
      abstract: false,
      type: url,
      baseDefinition: r5 ? "http://hl7.org/fhir/StructureDefinition/Base" : "http://hl7.org/fhir/StructureDefinition/Element",
      derivation: "specialization",
      snapshot: { element: els },
      differential: {
        element: els.map((e) => {
          const c = Object.assign({}, e);
          delete c.base;
          return c;
        }),
      },
    };
    if (!sd.mapping.length) delete sd.mapping;
    const clean = (x) => JSON.parse(JSON.stringify(x)); // undefined-Felder entfernen
    const out = { sd: clean(sd), valueSets: valueSets.map(clean), warnings };
    out.bundle = {
      resourceType: "Bundle",
      type: "collection",
      entry: [{ fullUrl: url, resource: out.sd }].concat(out.valueSets.map((v) => ({ fullUrl: v.url, resource: v }))),
    };
    return out;
  }

  ADM.fhirExport = { build, elementName, typeName };
})(typeof window !== "undefined" ? window : globalThis);
