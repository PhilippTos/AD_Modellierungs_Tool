/* AD-Mod – Liste
   Liste links, Seitenleisten. */
(function (app) {
  "use strict";
  const { card } = ADM.core;
  const state = app.state;
  const {
    $,
    el,
    clamp,
    shapeOf,
    tdot,
    isOpen,
    ui,
    find,
    nm,
    termKinds,
    isHit,
    save,
    provKey,
    provClass,
    issueMap,
    main,
    listpane,
    treeEl,
    render,
    renderChrome,
    refKey,
    refCls,
    diffKey,
    toggleOpen,
    renameInput,
    clickNode,
    scrollListTo,
    positionPop,
    beginPointer,
    openRef,
  } = app;
  Object.assign(app, { renderList });

  // ---------- Liste links ----------
  // Zeilen bleiben bestehen und werden nur bei Änderungen neu aufgebaut
  const rowEls = new Map();
  let endRow = null;
  function renderList(cs) {
    if (!ui.list || ui.leftTab !== "list") return;
    const iss = issueMap(cs),
      q = state.filter.trim(),
      els = [];
    for (const id of state.L.order) {
      const inf = state.L.info.get(id),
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
        id === state.sel,
        isHit(n),
        isOpen(n) || !!q,
        n.children ? n.children.length : 0,
        state.renaming && state.renaming.id === id ? state.renaming.where : "",
        id === (state.sel || state.L.order[0]),
        ui.lang,
        state.multi.has(id),
        n.choice,
        JSON.stringify(n.slicing || n.slice || null),
        diffKey(id),
        refKey(n),
        provKey(n),
      ].join("|");
      let row = rowEls.get(id);
      if (!row || row._sig !== sig) {
        row = buildRow(inf, is, kinds, q);
        row._sig = sig;
        rowEls.set(id, row);
      }
      els.push(row);
    }
    for (const id of [...rowEls.keys()]) if (!state.layoutIds.has(id)) rowEls.delete(id);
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
        provClass(n) +
        (is ? " has-iss" : "") +
        (state.DIFF && state.DIFF.res.has(id) ? " has-df" : "") +
        (kinds.length ? " has-term" : "") +
        (id === state.sel ? " sel" : "") +
        (state.multi.has(id) ? " msel" : "") +
        (isHit(n) ? " hit" : ""),
    );
    row.dataset.id = id;
    row.dataset.drop = "node";
    row.setAttribute("role", "treeitem");
    row.setAttribute("aria-level", depth + 1);
    row.setAttribute("aria-selected", id === state.sel);
    row.tabIndex = id === (state.sel || state.L.order[0]) ? 0 : -1;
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
    row.append(state.renaming && state.renaming.id === id && state.renaming.where === "list" ? renameInput(n) : el("span", "nm", nm(n)));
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
    const df = state.DIFF && state.DIFF.res.get(id);
    if (df) row.append(el("span", "dfb inl " + df.kind, df.kind === "added" ? "+" : df.kind === "changed" ? "✎" : "↕"));
    row.addEventListener("pointerdown", (e) => {
      if (e.target.closest("input")) return;
      const f = find(id);
      if (!f) return;
      beginPointer(e, { kind: "node", id, label: nm(f.node), icon: () => shapeOf(f.node, true), onClick: () => clickNode(id, false, "list") });
    });
    row.addEventListener("keydown", (e) => {
      const f = find(id);
      if (f) app.keyNav(e, f.node, "list");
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
        if (side === "l") ui.listWidth = clamp(ev.clientX - listpane.getBoundingClientRect().left, 200, 560);
        else ui.propsWidth = clamp(mr.right - ev.clientX, 260, 680);
        main.style.setProperty(side === "l" ? "--lw" : "--pw", (side === "l" ? ui.listWidth : ui.propsWidth) + "px");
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
      if (side === "l") ui.listWidth = 290;
      else ui.propsWidth = 340;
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
    state.pop = null;
    save();
    render();
  };
  $("#focus-exit").addEventListener("click", toggleFocus);
  const setList = (v) => {
    ui.list = v;
    if (v) ui.leftTab = "list";
    save();
    render();
    if (v && state.sel) scrollListTo(state.sel);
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

  Object.assign(app, { toggleFocus, setList });
})(ADM.app);
