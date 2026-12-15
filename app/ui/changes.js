/* AD-Mod – Änderungen und Herkunft
   Vergleich mit dem ART-DECOR®-Stand, Herkunftsansicht. */
(function (app) {
  "use strict";
  const C = ADM.core;
  const { DT, allNodes, card } = ADM.core;
  const state = app.state;
  const { el, setOpen, normalize, normVs, ui, find, composedDesc, change, toast, iconButton } = app;
  Object.assign(app, {
    computeAdDiff,
    computeDiff,
    restoreRemoved,
    fromArtDecor,
    stampOne,
    stampTree,
    ownProvenance,
    provenanceOf,
    provClass,
    provBadge,
    provenanceText,
    provenanceSection,
  });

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
  const DIFF_KIND = { added: "Neu", changed: "Geändert", moved: "Verschoben", removed: "Entfernt" };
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
      props: JSON.stringify((n.props || []).concat(C.derivedProps(n))),
    };
  }
  // Anzeige: Vergleich mit einer Version (über Tool-IDs) oder mit dem ART-DECOR®-Stand (über ART-DECOR®-IDs); Export immer gegen ART-DECOR®
  state.compare = null;
  function computeAdDiff() {
    return state.baseline
      ? ADM.diff.compute(state.baseline.nodes, state.model.nodes, { key: (n) => (n.ad ? n.ad.id : null), sig: contentSig, cacheBase: true })
      : null;
  }
  function computeDiff() {
    return state.compare ? ADM.diff.compute(state.compare.nodes, state.model.nodes, { key: (n) => n.id, sig: contentSig }) : computeAdDiff();
  }
  function findByAd(adId, list = state.model.nodes) {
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
    const e = state.DIFF && state.DIFF.removed.find((x) => x.key === key);
    if (!e) return;
    const keyOf = state.compare ? (n) => n.id : (n) => (n.ad ? n.ad.id : null);
    const byKey = state.compare
      ? (k) => {
          const f = find(k);
          return f ? f.node : null;
        }
      : (k) => findByAd(k);
    const present = new Set(allNodes(state.model.nodes).map(keyOf).filter(Boolean));
    const prune = (n) => {
      const c = Object.assign({}, n);
      if (!state.compare) delete c.id;
      if (c.children) c.children = c.children.filter((x) => !present.has(keyOf(x))).map(prune);
      return c;
    };
    const node = normalize(JSON.parse(JSON.stringify(prune(e.node))));
    change(() => {
      const parent = e.parentKey ? byKey(e.parentKey) : null,
        list = parent ? parent.children : state.model.nodes;
      list.splice(Math.min(e.index, list.length), 0, node);
      if (parent) setOpen(parent, true);
      state.sel = node.id;
      state.multi.clear();
      state.pop = null;
    });
    app.ensureVisible(state.sel);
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
  const PROV_KINDS = {
    reference: { label: "Referenzmodell", k: "EU" },
    artdecor: { label: "ART-DECOR®-Datensatz", k: "AD" },
    inherited: { label: "geerbt aus anderem Projekt", k: "↧" },
    block: { label: "Baustein", k: "B" },
  };
  const BUSINESS_LABEL = {
    card: "Kardinalität",
    conf: "Konformanz",
    dtype: "Datentyp",
    choice: "Art (Gruppe/Auswahl)",
    slicing: "Slicing",
    slice: "Slice",
    vs: "ValueSet",
    fixed: "Fester Wert",
    ta: "Assoziationen",
    fhir: "FHIR-Mapping",
    obl: "Obligation",
    cs: "Codesysteme",
    constraints: "Wertangaben",
  };
  const TEXT_LABEL = { name: "Name", nameEn: "Name (EN)", desc: "Beschreibung", descEn: "Beschreibung (EN)", status: "Status" };
  function businessSig(n) {
    const o = C.oblEmpty(n.obl) ? null : [n.obl.prod, n.obl.disp, n.obl.proc];
    return {
      card: card(n),
      conf: n.conf,
      dtype: n.dtype || "",
      choice: !!n.choice,
      slicing: JSON.stringify(n.slicing || null),
      slice: JSON.stringify(n.slice || null),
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
      snapshot: businessSig(n),
      textSnapshot: textSig(n),
      childCount: n.children ? n.children.length : 0,
    };
    return n;
  }
  function stampTree(n, kind, source, key) {
    allNodes([n]).forEach((x) => stampOne(x, kind, source, x === n ? key : ""));
    return n;
  }
  let baseIdx = null;
  let baseIdxFor = null;
  state.provCache = new Map();
  function baseNode(adId) {
    if (!state.baseline) return null;
    if (baseIdxFor !== state.baseline) {
      baseIdx = new Map(
        allNodes(state.baseline.nodes)
          .filter((x) => x.ad)
          .map((x) => [x.ad.id, x]),
      );
      baseIdxFor = state.baseline;
    }
    return baseIdx.get(adId) || null;
  }
  function ownProvenance(n) {
    let kind = null,
      source = "",
      old = null,
      oldT = null,
      base = null,
      at = "",
      key = "";
    if (n.provenance) {
      const p = n.provenance;
      kind = p.kind;
      source = p.source;
      at = p.at;
      key = p.key;
      old = p.snapshot;
      oldT = p.textSnapshot;
    } else if (n.ad && (base = baseNode(n.ad.id))) {
      kind = n.ad.inherit ? "inherited" : "artdecor";
      old = businessSig(base);
      oldT = textSig(base);
      at = state.baseline.geladenAm || "";
      source =
        kind === "inherited"
          ? n.ad.inherit.prefix || n.ad.inherit.ref || "anderes Projekt"
          : state.baseline.quelle && state.baseline.quelle.projekt
            ? state.baseline.quelle.projekt
            : "";
    }
    if (!kind || !old) return null;
    const cur = businessSig(n),
      curT = textSig(n);
    const fields = Object.keys(BUSINESS_LABEL).filter((k) => old[k] !== undefined && String(old[k]) !== String(cur[k]));
    const textFields = oldT ? Object.keys(TEXT_LABEL).filter((k) => oldT[k] !== undefined && oldT[k] !== curT[k]) : [];
    return { kind, source, at, key, old, oldT, base, cur, curT, fields, textFields, status: fields.length ? "changed" : "same" };
  }
  // mit „Inhalt verändert“: ein Unterelement ist verändert, eigen oder fehlt gegenüber der Quelle
  function provenanceOf(n) {
    if (state.provCache.has(n.id)) return state.provCache.get(n.id);
    const h = ownProvenance(n);
    if (h && n.type === "group") {
      const kids = n.children.map((c) => provenanceOf(c));
      let removed = false;
      if (h.base) {
        const have = new Set(n.children.filter((c) => c.ad).map((c) => c.ad.id));
        removed = (h.base.children || []).some((c) => c.ad && !have.has(c.ad.id));
      } else if (n.provenance) removed = n.children.filter((c) => c.provenance).length < n.provenance.childCount;
      h.contentChanged = removed || kids.some((k) => !k || k.status === "changed" || k.contentChanged);
    }
    state.provCache.set(n.id, h);
    return h;
  }
  const provKey = (n) => {
    if (app.vmode() !== "provenance") return "";
    const h = provenanceOf(n);
    return h ? `${h.kind}-${h.status}-${h.contentChanged ? 1 : 0}-${h.textFields.length}-${ui.provFilter || ""}` : "own-" + (ui.provFilter || "");
  };
  const provGroup = (h) => (h ? h.kind + ":" + h.status : "own");
  function provClass(n) {
    if (app.vmode() !== "provenance") return "";
    const h = provenanceOf(n),
      f = ui.provFilter,
      dim = f && provGroup(h) !== f ? " prov-dim" : "";
    return (
      (h ? ` prov prov-${h.kind} prov-${h.status}` + (h.contentChanged ? " prov-content" : "") + (h.textFields.length ? " prov-text" : "") : " prov-own") + dim
    );
  }
  function provBadge(n) {
    const h = app.vmode() === "provenance" ? provenanceOf(n) : null;
    if (!h) return null;
    const b = el("span", "prov-badge prov-" + h.kind, PROV_KINDS[h.kind].k + (h.status === "changed" ? " ✎" : ""));
    if (h.contentChanged) b.append(el("span", "prov-icon"));
    return b;
  }
  const showProvenance = (k, v) =>
    k === "card" || k === "conf" || k === "dtype" || k === "fhir"
      ? k === "dtype"
        ? DT[v] || "–"
        : v || "–"
      : k === "choice"
        ? v
          ? "Auswahl"
          : "Gruppe"
        : null;
  function provenanceText(h) {
    const src = `${PROV_KINDS[h.kind].label}${h.source ? " " + h.source : ""}`;
    if (h.status === "same")
      return `aus ${src} – fachlich unverändert` + (h.textFields.length ? ` (Text angepasst: ${h.textFields.map((k) => TEXT_LABEL[k]).join(", ")})` : "");
    return (
      `aus ${src} – verändert: ` +
      h.fields
        .map((k) => {
          const a = showProvenance(k, h.old[k]),
            b2 = showProvenance(k, h.cur[k]);
          return BUSINESS_LABEL[k] + (a != null ? ` ${a} → ${b2}` : "");
        })
        .join(", ")
    );
  }
  // ein Feld auf den Stand der Quelle zurücksetzen
  function restoreProvenance(n, k, text) {
    const h = ownProvenance(n);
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
      else if (k === "slicing") n.slicing = JSON.parse(v);
      else if (k === "slice") n.slice = JSON.parse(v);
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
        n.obl = x ? { prod: x[0], disp: x[1], proc: x[2], src: (n.obl && n.obl.src) || (h.kind === "reference" ? h.source : "") } : null;
      }
    });
  }
  function provenanceSection(n) {
    const h = ownProvenance(n);
    if (!h) return null;
    const hf = provenanceOf(n),
      sec = app.section("herk", "Herkunft"),
      box = el("div", "tbox prov-box prov-" + h.kind + " prov-" + h.status);
    const hd = el("div", "tbox-h");
    hd.append(
      el("span", "prov-badge prov-" + h.kind, PROV_KINDS[h.kind].k),
      el("span", null, `${PROV_KINDS[h.kind].label}${h.source ? " · " + h.source : ""}`),
    );
    if (n.provenance) {
      const x = iconButton("close", "Herkunft lösen – gilt dann als eigenes Element", "danger");
      x.addEventListener("click", () =>
        change(() => {
          n.provenance = null;
        }),
      );
      hd.append(x);
    }
    box.append(hd);
    const when = h.at ? new Date(h.at).toLocaleDateString("de-DE") : "";
    box.append(
      el(
        "div",
        "note",
        (h.kind === "artdecor" || h.kind === "inherited" ? "Stand des geladenen Datensatzes" : "übernommen") +
          (when ? " am " + when : "") +
          (h.key ? ` · ${h.key}` : ""),
      ),
    );
    box.append(el("div", "prov-status", h.status === "same" ? "✓ fachlich unverändert" : "✎ verändert"));
    const row = (label, old, fn) => {
      const r = el("div", "prov-row");
      r.append(el("span", null, label));
      if (old != null) r.append(el("code", null, String(old)));
      const b = el("button", "btn sm", "auf Quelle zurücksetzen");
      b.addEventListener("click", fn);
      r.append(b);
      box.append(r);
    };
    h.fields.forEach((k) => row(BUSINESS_LABEL[k], showProvenance(k, h.old[k]), () => restoreProvenance(n, k)));
    if (h.textFields.length) {
      box.append(el("div", "note", "Text angepasst (zählt nicht als Veränderung):"));
      h.textFields.forEach((k) => row(TEXT_LABEL[k], (h.oldT[k] || "–").slice(0, 60), () => restoreProvenance(n, k, true)));
    }
    if (hf && hf.contentChanged) box.append(el("div", "note", "● Inhalt verändert: ein Unterelement ist verändert, neu oder fehlt."));
    sec.append(box);
    return sec;
  }

  Object.assign(app, { FIELD_LABEL, DIFF_KIND, PROV_KINDS, provKey, provGroup });
})(ADM.app);
