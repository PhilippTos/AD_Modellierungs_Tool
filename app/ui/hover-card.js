/* AD-Mod – Hover-Karte
   Angaben zum Element beim Überfahren. */
(function (app) {
  "use strict";
  const C = ADM.core;
  const state = app.state;
  const {
    el,
    makeShape,
    shapeOf,
    tdot,
    find,
    composedDesc,
    summary,
    termList,
    PROV_KINDS,
    provenanceOf,
    provenanceText,
    diffText,
    typeLabel,
    refByKey,
    euSystems,
    bindText,
    refState,
  } = app;
  Object.assign(app, { hcHide });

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
    if (n.slicing) hc.append(el("div", "hc-row", "Slicing: " + C.slicingText(n.slicing)));
    if (n.slice && (n.slice.name || n.slice.value)) hc.append(el("div", "hc-row", "Slice: " + n.slice.name + (n.slice.value ? " = " + n.slice.value : "")));
    if (state.REF) {
      const r = refState(n);
      if (r) {
        const d2 = el("div", "hc-row hc-ref rf-" + r.st);
        d2.append(el("span", "hc-strip"), el("span", null, r.st === "zusatz" ? "kein Gegenstück im Referenzmodell" : `${r.key} · ${r.st}`));
        hc.append(d2);
      }
    }
    const df = state.DIFF && state.DIFF.res.get(n.id);
    if (df) hc.append(el("div", "hc-row hc-df", diffText(df)));
    const hh = provenanceOf(n);
    if (hh) {
      const r3 = el("div", "hc-row hc-prov");
      r3.append(
        el("span", "prov-badge prov-" + hh.kind, PROV_KINDS[hh.kind].k),
        el("span", null, provenanceText(hh) + (hh.contentChanged ? " · Inhalt verändert" : "")),
      );
      hc.append(r3);
    }
    (state.lastIss.get(n.id) || []).forEach((i) => hc.append(el("div", "hc-iss " + i.sev, i.text)));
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
    const ids = state.refMap.get(r.key) || [];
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
    if (state.drag || e.buttons || e.pointerType === "touch") return;
    const t = /** @type {any} */ (e.target).closest(HC_SEL);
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
})(ADM.app);
