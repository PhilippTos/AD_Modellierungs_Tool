/* AD-Mod – Fläche
   Baum auf der Fläche, Zoom, Schnellmenü. */
(function (app) {
  "use strict";
  const C = ADM.core;
  const { DT, QUICK_DT, CARD_PRESETS } = ADM.core;
  const state = app.state;
  const {
    $,
    $$,
    el,
    clamp,
    TERM,
    makeShape,
    shapeOf,
    tdot,
    isOpen,
    setOpen,
    ui,
    find,
    pathIds,
    condSentence,
    nm,
    summary,
    termList,
    termKinds,
    isHit,
    save,
    change,
    FIELD_LABEL,
    DIFF_KIND,
    provKey,
    provClass,
    provBadge,
    issueMap,
    canvas,
    pan,
    stage,
    popEl,
    treeEl,
    render,
    renderChrome,
    iconButton,
    textIconButton,
  } = app;
  Object.assign(app, {
    renderCanvas,
    toggleOpen,
    renameInput,
    startRename,
    selList,
    topSel,
    selectRange,
    clickNode,
    focusSel,
    scrollListTo,
    ping,
    glide,
    centerOn,
    ensureVisible,
    reveal,
    zoomCenter,
    fit,
    renderPop,
    positionPop,
  });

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
    const q = state.filter.trim().toLowerCase();
    const m = (n) => !q || (n.name.de + " " + n.name.en).toLowerCase().includes(q) || (n.children || []).some(m);
    return m;
  };
  function layout() {
    const matches = matchFn(),
      q = state.filter.trim(),
      info = new Map(),
      order = [];
    let row = 0;
    const visit = (n, d, parent) => {
      const i = { n, d, row: row++, parent };
      info.set(n.id, i);
      order.push(n.id);
      if (n.type === "group" && (isOpen(n) || q)) for (const k of n.children) if (matches(k)) visit(k, d + 1, n.id);
    };
    state.model.nodes.filter(matches).forEach((n) => visit(n, 0, null));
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
  state.layoutIds = new Set();
  state.lastIss = new Map();
  let lastPath = new Set();
  let lastRange = "";
  const view = { w: 0, h: 0, left: 0, top: 0 };
  function rowRange() {
    const m = 14;
    return { r0: Math.floor(-ui.panY / ui.zoom / ROW) - m, r1: Math.ceil((view.h - ui.panY) / ui.zoom / ROW) + m };
  }
  function renderCanvas(cs) {
    const prevIds = state.layoutIds;
    state.L = layout();
    state.layoutIds = new Set(state.L.order);
    state.lastIss = issueMap(cs);
    lastPath = pathIds(state.sel);
    let maxX = 0;
    for (const id of state.L.order) {
      const inf = state.L.info.get(id);
      maxX = Math.max(maxX, posOf(inf).x + nodeW(inf.n));
    }
    state.lastBounds = { w: maxX, h: Math.max(0, state.L.rows - 1) * ROW + SH };
    syncNodes(prevIds);
    $("#empty").hidden = state.L.order.length > 0;
    applyView();
  }
  function syncNodes(prevIds) {
    const { r0, r1 } = rowRange(),
      shown = new Set();
    lastRange = r0 + ":" + r1;
    for (const id of state.L.order) {
      const inf = state.L.info.get(id),
        p = inf.parent && state.L.info.get(inf.parent);
      if (inf.row < r0 || (p ? p.row : inf.row) > r1) continue; // weder Knoten noch Verbindungslinie im Ausschnitt
      shown.add(id);
      let d = nodeEls.get(id);
      const fresh = !d;
      if (fresh) {
        d = createNodeEl(id);
        nodeEls.set(id, d);
      }
      fillNodeEl(d, inf, state.lastIss.get(id), lastPath);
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
      app.beginPointer(e, { kind: "node", id, label: nm(f.node), icon: () => shapeOf(f.node, true), onClick: () => clickNode(id, true, "canvas") });
    });
    d.addEventListener("keydown", (e) => {
      const f = find(id);
      if (f) app.keyNav(e, f.node, "canvas");
    });
    return d;
  }
  function fillNodeEl(d, inf, issues, path) {
    const n = inf.n,
      { x, y } = posOf(inf),
      entering = d.classList.contains("enter"),
      id = n.id;
    const p = inf.parent && state.L.info.get(inf.parent);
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
      id === state.sel,
      path.has(id),
      isHit(n),
      isOpen(n),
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
    if (d._sig === sig) return;
    d._sig = sig;
    d.className =
      "node " +
      n.type +
      refCls(n) +
      (n.id === state.sel ? " sel" : "") +
      (state.multi.has(n.id) ? " msel" : "") +
      (path.has(n.id) ? " onpath" : "") +
      (isHit(n) ? " hit" : "") +
      (n.status === "deprecated" ? " dep" : "") +
      (entering ? " enter" : "") +
      (issues && issues.length ? " has-iss" : "") +
      (state.DIFF && state.DIFF.res.has(id) ? " has-df" : "") +
      (termKinds(n).length ? " has-term" : "") +
      provClass(n);
    d.style.transform = `translate(${x}px, ${y}px)`;
    d.setAttribute("aria-level", inf.d + 1);
    d.setAttribute("aria-selected", n.id === state.sel);
    d.setAttribute("aria-label", `${nm(n)}: ${summary(n)}`);
    if (n.type === "group") d.setAttribute("aria-expanded", !!isOpen(n));
    else d.removeAttribute("aria-expanded");
    d.tabIndex = n.id === (state.sel || state.L.order[0]) ? 0 : -1;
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
    const df = state.DIFF && state.DIFF.res.get(id);
    if (df) sh.append(el("span", "dfb " + df.kind, df.kind === "added" ? "+" : df.kind === "changed" ? "✎" : "↕"));
    nb.append(sh);
    if (n.type === "group" && n.children.length) {
      const t = el("button", "tog " + (isOpen(n) ? "open" : "closed"), isOpen(n) ? "" : String(n.children.length));
      t.title = isOpen(n) ? "Einklappen" : `${n.children.length} Unterelemente aufklappen`;
      t.tabIndex = -1;
      t.addEventListener("pointerdown", (e) => e.stopPropagation());
      t.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleOpen(id);
      });
      nb.append(t);
    }
    const lab = el("div", "lab");
    if (state.renaming && state.renaming.id === n.id && state.renaming.where === "canvas") lab.append(renameInput(n));
    else lab.append(el("span", "nm", nm(n)));
    const hb = provBadge(n);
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
          app.openTerm(id, k);
        });
        dots.append(b);
      });
      lab.append(dots);
    }
    nb.append(lab);
    d.style.width = nodeW(n) + "px";
  }
  const refKey = (n) => {
    if (!state.REF) return "";
    const r = app.refState(n);
    return r ? r.st : "";
  };
  const refCls = (n) => {
    const k = refKey(n);
    return k ? " rf rf-" + k : "";
  };
  const diffKey = (id) => {
    const df = state.DIFF && state.DIFF.res.get(id);
    return df ? df.kind + ":" + df.fields.join(",") + (df.moved ? ":m" : "") : "";
  };
  const diffText = (df) =>
    DIFF_KIND[df.kind] +
    (df.fields.length ? ": " + df.fields.map((k) => FIELD_LABEL[k]).join(", ") : "") +
    (df.moved && df.kind === "changed" ? " · verschoben" : "");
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
    const where = state.renaming.where;
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      const v = inp.value.trim();
      state.renaming = null;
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
    state.sel = id;
    state.pop = null;
    state.renaming = { id, where: where || "canvas" };
    render();
  }
  function selList() {
    return state.multi.size > 1 ? [...state.multi] : state.sel ? [state.sel] : [];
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
    walk(state.model.nodes, false);
    return out;
  }
  function selectRange(a, b) {
    const o = state.L.order,
      i = o.indexOf(a),
      j = o.indexOf(b);
    if (i < 0 || j < 0) return;
    state.multi = new Set(o.slice(Math.min(i, j), Math.max(i, j) + 1));
    if (state.multi.size < 2) state.multi.clear();
    state.sel = b;
    state.pop = null;
  }
  function clickNode(id, withPop, where) {
    if (state.renaming) return;
    const mods = state.lastMods;
    state.lastMods = {};
    if (mods.ctrl) {
      // Strg/Cmd: einzeln hinzufügen oder entfernen
      if (!state.multi.size && state.sel) state.multi.add(state.sel);
      if (state.multi.has(id)) state.multi.delete(id);
      else state.multi.add(id);
      state.sel = state.multi.has(id) ? id : [...state.multi].pop() || null;
      if (state.multi.size < 2) state.multi.clear();
      state.anchor = id;
      state.pop = null;
      render();
      focusSel(where);
      return;
    }
    if (mods.shift && (state.anchor || state.sel)) {
      selectRange(state.anchor || state.sel, id);
      render();
      focusSel(where);
      return;
    }
    state.multi.clear();
    state.anchor = id;
    const now = Date.now();
    if (state.lastClick.id === id && state.lastClick.where === where && now - state.lastClick.t < 400) {
      state.lastClick = {};
      return startRename(id, where);
    } // Doppelklick
    state.lastClick = { id, t: now, where };
    const again = state.sel === id && state.pop === id;
    state.sel = id;
    state.pop = withPop && ui.quick && !again ? id : null;
    render();
    focusSel(where);
    if (where === "list") {
      centerOn(id);
      ping(id);
    } else scrollListTo(id);
  }
  function focusSel(where) {
    const host = where === "list" ? treeEl : stage;
    const r = state.sel && host.querySelector(`[data-id="${state.sel}"]`);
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
    const inf = state.L.info.get(id);
    if (!inf) return null;
    const p = posOf(inf);
    return { x: ui.panX + p.x * ui.zoom, y: ui.panY + p.y * ui.zoom, inf };
  }
  // Gleiten (Schwenken zur Auswahl) – wird abgebrochen, sobald man selbst verschiebt oder zoomt
  let glideTimer = 0;
  function glide() {
    pan.classList.add("glide");
    stage.classList.add("glide");
    grid.classList.add("glide");
    applyView();
    clearTimeout(glideTimer);
    glideTimer = setTimeout(stopGlide, 520);
    save();
  }
  function stopGlide() {
    clearTimeout(glideTimer);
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
    state.sel = id;
    state.pop = null;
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
    const w = state.lastBounds.w + 80,
      h = state.lastBounds.h + 80;
    ui.zoom = clamp(Math.min((view.w - 20) / w, (view.h - 20) / h), 0.3, 1.2);
    ui.panX = Math.max(40, (view.w - state.lastBounds.w * ui.zoom) / 2);
    ui.panY = Math.max(60, (view.h - state.lastBounds.h * ui.zoom) / 2);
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
      else if (state.sel || state.pop || state.multi.size) {
        state.sel = null;
        state.pop = null;
        state.multi.clear();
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

  // Legende: dieselben Formen wie auf der Fläche
  (function buildLegend() {
    const lg = $("#legend"),
      ALL = "structure terminology checks changes reference";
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
    const x = iconButton("close", "Schließen");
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
    row(makeShape({ group: true, slices: true }), "Slices – wiederholbares Element in benannte Teile zerlegt (FHIR-Slicing)");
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
    group("Status", "structure");
    row(st("stb final"), "links oben: grün final · blau neu · lila in Prüfung (Entwurf ohne Punkt)");
    group("Terminologie und FHIR", "terminology");
    ["vs", "fv", "ta", "fhir"].forEach((k) => row(tdot(k, true), TERM[k].label));
    group("Herkunft", "provenance");
    const provLegend = (cls, t) => {
      const x2 = el("span", "lg-prov " + cls, "Name");
      row(x2, t);
    };
    provLegend("prov-reference prov-same", "gefüllt: 1:1 übernommen (EU Referenzmodell · AD ART-DECOR® · ↧ geerbt · B Baustein)");
    provLegend("prov-reference prov-changed", "nur Rand mit ✎: aus der Quelle, aber verändert");
    provLegend("prov-own", "neutral: eigenes Element · ● Inhalt verändert");
    group("Vorgaben", "terminology reference");
    row(tdot("obl", true), "Obligation: wer muss befüllen, anzeigen, verarbeiten");
    row(tdot("cs", true), "vorgesehene Codesysteme");
    row(tdot("map", true), "Mapping zu einem anderen System (xBDT)");
    row(el("span", "lg-dim", "Name"), "blass: Element ohne Terminologie");
    group("Prüfung", ALL);
    row(st("iss err"), "rechts oben: rot Fehler · gelb Warnung");
    group("Änderungen", "changes");
    const dfs = (a2, t) => {
      const x2 = makeShape({ dtype: "text" });
      x2.append(el("span", "dfb " + a2, t));
      return x2;
    };
    row(dfs("added", "+"), "neu · ✎ geändert · ↕ verschoben; unverändert blass");
    group("Referenz-Abgleich (Strich am Namen)", "reference");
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
    if (!state.pop) return;
    const s = find(state.pop);
    if (!s || !state.L.info.has(state.pop)) {
      state.pop = null;
      return;
    }
    const n = s.node;
    const head = el("div", "pop-h");
    const x = iconButton("close", "Schließen (Esc)");
    x.addEventListener("click", () => {
      state.pop = null;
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
      CARD_PRESETS.map(([a, b]) => qc(`${a}..${b}`, n.min === a && n.max === b, () => app.setCard(n, a, b))),
    );
    if (n.type === "group")
      chips("Art", [
        qc([makeShape({ group: true, small: true }), "Gruppe"], !n.choice && !n.slicing, () => change(() => app.setGroupKind(n, "group"))),
        qc([makeShape({ group: true, choice: true, small: true }), "Auswahl"], n.choice, () => change(() => app.setGroupKind(n, "choice"))),
        qc([makeShape({ group: true, slices: true, small: true }), "Slices"], !!n.slicing, () => change(() => app.setGroupKind(n, "slices"))),
      ]);
    if (n.conf === "C")
      chips("Bedingung", [
        qc(condSentence(n) ? "✓ Bedingung bearbeiten" : "+ Bedingung festlegen", false, () => {
          state.pop = null;
          state.focusSection = "cond";
          if (!n.condition)
            change(() => {
              n.condition = { rules: [{ ref: "", op: "present", value: "", then: "R" }], otherwise: "O", text: "" };
            });
          else render();
        }),
      ]);
    if (n.type === "group")
      chips("Hinzufügen", [
        qc([makeShape({ small: true }), "Element"], false, () => app.addChild(n, "item")),
        qc([makeShape({ group: true, small: true }), "Gruppe"], false, () => app.addChild(n, "group")),
      ]);
    const kinds = n.type === "group" ? ["ta", "fhir", "map", "obl"] : ["vs", "fv", "ta", "fhir", "map", "obl", "cs"];
    chips(
      "Terminologie, FHIR & Vorgaben",
      kinds.map((k) => {
        const has =
          k === "vs"
            ? !!n.vs
            : k === "fv"
              ? !!n.fixed
              : k === "ta"
                ? n.ta.length > 0
                : k === "obl"
                  ? !!n.obl
                  : k === "cs"
                    ? !!n.cs
                    : k === "map"
                      ? C.mapGet(n, "xBDT") !== null
                      : n.fhir != null;
        const lbl = TERM[k].label.replace("Terminologie-", "");
        return qc(
          [tdot(k), (has && k !== "ta" ? "✓ " : "+ ") + lbl],
          false,
          () => {
            if (has && k !== "ta") app.openTerm(n.id, k);
            else app.addTerm(k, n.id);
          },
          has ? "done" : "",
        );
      }),
    );
    const f = el("div", "pop-f");
    const rn = el("button", null, "Umbenennen (F2)");
    rn.addEventListener("click", () => startRename(n.id, "canvas"));
    const sb = textIconButton("star", "Als Baustein");
    sb.title = "Als eigenen Baustein speichern (mit allen Unterelementen)";
    sb.addEventListener("click", () => app.saveAsBlock(n.id));
    const all = el("button", null, "Alle Eigenschaften →");
    all.addEventListener("click", () => {
      state.pop = null;
      state.focusSection = "allg";
      render();
    });
    f.append(rn, sb, all);
    popEl.append(f);
    popEl.hidden = false;
    positionPop();
  }
  function positionPop() {
    if (popEl.hidden || !state.pop) return;
    const s = screenOf(state.pop);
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

  Object.assign(app, { nodeEls, refKey, refCls, diffKey, diffText });
})(ADM.app);
