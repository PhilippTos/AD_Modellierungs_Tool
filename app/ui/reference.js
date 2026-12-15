/* AD-Mod – Referenzmodell
   Referenzmodelle (z. B. EU-Logical-Model) laden, übernehmen, abgleichen. */
(function (app) {
  "use strict";
  const C = ADM.core;
  const { CODED, STRENGTH, csName, allNodes, cardKnown } = ADM.core;
  const state = app.state;
  const {
    $,
    el,
    makeShape,
    tdot,
    setOpen,
    normalize,
    I,
    LEGACY_KEYS,
    lsGet,
    ui,
    find,
    save,
    change,
    stampOne,
    stampTree,
    render,
    ping,
    ensureVisible,
    reveal,
    beginPointer,
    checkbox,
    toast,
    iconButton,
    textIconButton,
  } = app;
  Object.assign(app, {
    loadRefFiles,
    refKids,
    refTop,
    refByKey,
    euSystems,
    vsFromBinding,
    bindingIssues,
    refState,
    buildRefMap,
    adoptRef,
    setMapping,
    renderRef,
  });

  // ---------- Referenzmodell (z. B. EU-Logical-Model aus einem FHIR-Paket) ----------
  // Geladen wird ein FHIR-Paket (package.tgz) oder einzelne StructureDefinition-JSONs mit kind = logical.
  // Zuordnung je Element über Eigenschaften wie bei ISiK/AWS: <Kürzel>-<Version>-Mapping-1 / -Mapping-Overlap-1 / -Mapping-Kommentar-1.
  const LSR = "ad-mod-ref";
  const refIdx = new Map();
  state.REF = null;
  state.refRoots = [];
  state.refMap = new Map();
  state.pickFor = null;
  try {
    state.REF = JSON.parse(lsGet(LSR, LEGACY_KEYS.ref) || "null");
  } catch (e) {
    state.REF = null;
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
  const refCtx = () => ADM.fhirRef.contextOf(state.REF && state.REF.models[state.REF.rootUrl] ? state.REF.models[state.REF.rootUrl].name : "");
  const euObl = (n) => {
    const rs = state.REF ? refState(n) : null;
    return rs && rs.r && rs.r.obl ? Object.assign({ prod: "", disp: "", proc: "" }, rs.r.obl, { src: refP() }) : null;
  };
  const euCs = (n) => {
    const rs = state.REF ? refState(n) : null;
    return rs && rs.r && rs.r.binding && !rs.r.binding.vs ? C.csFromText(rs.r.binding.d).hits.map((h) => h.id) : null;
  };
  const refP = () => (state.REF ? `${state.REF.label}-${state.REF.version}` : "");
  const P_MAP = () => refP() + "-Mapping-1",
    P_OV = () => refP() + "-Mapping-Overlap-1",
    P_COMMENT = () => refP() + "-Mapping-Kommentar-1";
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
  const typeLabel = (t) => (state.REF && state.REF.models[t] ? state.REF.models[t].name : t);
  const saveRef = () =>
    ADM.store.put("kv", state.REF, "ref").then(
      () => {
        try {
          localStorage.removeItem(LSR);
        } catch (e) {
          /* egal */
        }
      },
      () => {
        try {
          localStorage.setItem(LSR, JSON.stringify(state.REF));
        } catch (e) {
          toast("Referenzmodell zu groß für den Browser-Speicher – gilt nur in dieser Sitzung.");
        }
      },
    );
  async function loadRefFiles(files) {
    const r = await ADM.fhirRef.readFiles(files);
    state.REF = {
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
    state.refRoots = [];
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
    const m = state.REF.models[modelUrl],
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
    else if (e.t.length === 1 && state.REF.models[e.t[0]]) {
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
    const m = state.REF.models[modelUrl];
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
          // eigene Obligation des Typ-Slices (z. B. observationDate[x]:observationDatePeriod), sonst die des Elements
          obl:
            ADM.fhirRef.obligationFor(
              state.REF.models[r.modelUrl],
              `${r.elemPath}:${r.elemPath
                .split(".")
                .pop()
                .replace(/\[x\]$/, "")}${capF(t)}`,
              refCtx(),
            ) || r.obl,
        };
        if (state.REF.models[t]) {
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
      const m = state.REF.models[r.target];
      out = m ? elementsUnder(r.target, m.elements[0].p, r.key, r.anc.concat(r.target)) : [];
    } else if (r.kind === "group") out = elementsUnder(r.modelUrl, r.elemPath, r.key, r.anc);
    r._kids = out;
    return out;
  }
  function refTop() {
    if (!state.REF) return [];
    if (!state.refRoots.length) {
      const m = state.REF.models[state.REF.rootUrl];
      if (m) {
        state.refRoots = elementsUnder(state.REF.rootUrl, m.elements[0].p, m.name, [state.REF.rootUrl]);
        // geerbte Kopfdaten (z. B. header aus EHDSDataSet, presentedForm aus EHDSDocument) als einklappbarer Block – Schlüssel bleiben unverändert
        const inh = state.refRoots.filter((r) => r.ib);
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
            anc: [state.REF.rootUrl],
            _kids: inh,
          };
          refIdx.set(v.key, v);
          state.refRoots = [v].concat(state.refRoots.filter((r) => !r.ib));
        }
      }
    }
    return state.refRoots;
  }
  function refByKey(key) {
    if (!state.REF) return null;
    if (refIdx.has(key)) return refIdx.get(key);
    const m = state.REF.models[state.REF.rootUrl];
    if (!m || !key.startsWith(m.name + ".")) return null;
    let level = refTop(),
      cur = null,
      acc = m.name;
    const top = level,
      header = top.find((x) => x.kind === "virtual");
    for (const seg of key.slice(m.name.length + 1).split(".")) {
      acc += "." + seg;
      cur = level.find((x) => x.key === acc) || (level === top && header ? header._kids.find((x) => x.key === acc) : null);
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
    if (!state.REF) return null;
    const key = propOf(n, P_MAP());
    if (!key) return { st: "zusatz" };
    const r = refByKey(key),
      sug = overlapOf(n, r),
      stored = propOf(n, P_OV());
    return { st: r ? (OVERLAP[stored] ? stored : sug) : "fehlerhaft", r, sug, stored, key };
  }
  function buildRefMap() {
    state.refMap = new Map();
    if (!state.REF) return;
    allNodes(state.model.nodes).forEach((n) => {
      const k = propOf(n, P_MAP());
      if (k) {
        if (!state.refMap.has(k)) state.refMap.set(k, []);
        state.refMap.get(k).push(n.id);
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
    if (r.req && ui.refSource !== false) o.props.push({ name: refP() + "-Quelle-1", value: r.req });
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
    const target = (state.refMap.get(r.parentKey) || [])[0];
    let nid2 = null;
    change(() => {
      const node = refToNode(r, depth);
      nid2 = node.id;
      const t = target && find(target);
      if (t && t.node.type === "group") {
        t.node.children.push(node);
        setOpen(t.node, true);
      } else {
        const s2 = state.sel && find(state.sel);
        if (s2 && s2.node.type === "group") {
          s2.node.children.push(node);
          setOpen(s2.node, true);
        } else state.model.nodes.push(node);
      }
      state.sel = node.id;
      state.multi.clear();
      state.pop = null;
    });
    ensureVisible(nid2);
    ping(nid2);
    toast(`„${human(r.name)}“ nach Vorlage übernommen – deutschen Namen und Beschreibung ergänzen`);
  }
  function adoptMissing(r) {
    const own = (state.refMap.get(r.key) || [])[0],
      f = own && find(own);
    if (!f || f.node.type !== "group") return;
    const miss = refKids(r).filter((k) => k.max !== 0 && !state.refMap.has(k.key));
    if (!miss.length) return toast("Alle Bestandteile sind schon zugeordnet.");
    change(() => {
      miss.forEach((k) => f.node.children.push(refToNode(k, 1)));
      setOpen(f.node, true);
      state.sel = f.node.id;
      state.multi.clear();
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
      state.sel = nodeId;
      state.pickFor = null;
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
    if (!state.REF) {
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
    const roots = Object.values(state.REF.models)
      .filter((m) => !/Obligations$/.test(m.name))
      .sort((a, b) => a.name.localeCompare(b.name));
    const rs = el("select");
    rs.setAttribute("aria-label", "Referenzmodell");
    roots.forEach((m) => {
      const o = new Option(m.title || m.name, m.url);
      o.selected = m.url === state.REF.rootUrl;
      rs.append(o);
    });
    rs.addEventListener("change", () => {
      state.REF.rootUrl = rs.value;
      state.refRoots = [];
      refIdx.clear();
      ui.refOpen = [];
      saveRef();
      render();
    });
    const lab = el("input");
    lab.value = state.REF.label;
    lab.title = "Kürzel für die Mapping-Eigenschaften";
    lab.setAttribute("aria-label", "Kürzel");
    lab.addEventListener("change", () => {
      const v = lab.value.trim().replace(/[^A-Za-z0-9-]/g, "");
      if (v) {
        state.REF.label = v;
        saveRef();
        render();
      }
    });
    const more = iconButton("refresh", "anderes Paket laden");
    more.addEventListener("click", () => refFile.click());
    head.append(rs, lab, more);
    refPane.append(head, el("div", "ref-sub", `Eigenschaften: ${P_MAP()} · -Overlap-1 · -Kommentar-1` + (ui.refSource !== false ? " · -Quelle-1" : "")));
    if (state.REF.fmt !== 3) {
      const w = el("div", "ref-pick");
      w.append(el("span", null, "Paket bitte erneut laden – erst dann erscheinen Obligations, Herkunft und Kopfdaten."));
      refPane.append(w);
    }
    if (state.REF.meta) {
      const mt = state.REF.meta,
        det = el("details", "ref-meta-box"),
        sm = el("summary", null, `Paket: ${mt.title || state.REF.packageId}` + (mt.date ? ` · Stand ${new Date(mt.date).toLocaleDateString("de-DE")}` : ""));
      det.append(sm);
      const ul = el("ul");
      [
        ["Paket", state.REF.packageId],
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
      const q = checkbox("Herkunft beim Übernehmen als Eigenschaft speichern (" + refP() + "-Quelle-1)", ui.refSource !== false);
      q.c.addEventListener("change", () => {
        ui.refSource = q.c.checked;
        save();
        renderRef();
      });
      det.append(ul, q.l);
      refPane.append(det);
    }
    if (state.pickFor) {
      const f = find(state.pickFor),
        pb = el("div", "ref-pick");
      pb.append(el("span", null, `EU-Element für „${f ? f.node.name.de : "?"}“ anklicken`));
      const c = iconButton("close", "Abbrechen");
      c.addEventListener("click", () => {
        state.pickFor = null;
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
    const selOwn = state.sel && state.multi.size < 2 ? find(state.sel) : null;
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
        const ids = state.refMap.get(r.key) || [];
        if (ids.length) covered++;
        const row = el("div", "ref-row" + (ids.length ? " has" : " miss") + (state.pickFor ? " pick" : ""));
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
          const m2 = kk.filter((k) => !state.refMap.has(k.key)).length;
          if (m2) {
            const mb = textIconButton("arrowDown", `${m2} fehlende`, "btn sm");
            mb.title = "fehlende Bestandteile nach Vorlage übernehmen";
            mb.addEventListener("click", (e) => {
              e.stopPropagation();
              adoptMissing(r);
            });
            row.append(mb);
          }
        }
        if (selOwn && !state.pickFor) {
          const mp = iconButton("mapTo", `„${selOwn.node.name.de}“ diesem EU-Element zuordnen`, "bordered");
          mp.addEventListener("click", (e) => {
            e.stopPropagation();
            setMapping(selOwn.node.id, r.key);
          });
          row.append(mp);
        }
        const ad = iconButton("plus", "nach Vorlage ins Modell übernehmen (mit Unterelementen)", "bordered");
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
              if (state.pickFor) setMapping(state.pickFor, r.key);
              else if (ids.length) {
                state.multi.clear();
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

  Object.assign(app, { LSR, refIdx, OVERLAP, euObl, euCs, refP, P_OV, P_COMMENT, propOf, typeLabel, bindText, refFile, openRef });
})(ADM.app);
