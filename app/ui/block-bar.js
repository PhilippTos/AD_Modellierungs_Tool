/* AD-Mod – Bausteinleiste
   Ziehen und Ablegen, Bausteinleiste, eigene Bausteine. */
(function (app) {
  "use strict";
  const { DT, allNodes } = ADM.core;
  const state = app.state;
  const {
    $,
    $$,
    el,
    TERM,
    makeShape,
    tdot,
    setOpen,
    normalize,
    G,
    I,
    LIB,
    LEGACY_KEYS,
    lsGet,
    ui,
    find,
    contains,
    change,
    stampTree,
    popEl,
    render,
    topSel,
    scrollListTo,
    ensureVisible,
    insertNear,
    termAllowed,
    addTerm,
    download,
    TOOL,
    NO_UNDO_NOTE,
    ask,
    askText,
    problems,
    toast,
    iconButton,
  } = app;
  Object.assign(app, { beginPointer, saveAsBlock });

  // ---------- Ziehen & Ablegen ----------
  state.drag = null;
  let ghost = null;
  let suppressClickUntil = 0;
  function beginPointer(e, spec) {
    if (e.button !== 0) return;
    state.drag = Object.assign({ sx: e.clientX, sy: e.clientY, started: false, target: null }, spec);
    state.lastMods = { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey };
    const move = (ev) => onDragMove(ev);
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      onDragEnd();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  function onDragMove(e) {
    if (!state.drag) return;
    if (!state.drag.started) {
      if (Math.hypot(e.clientX - state.drag.sx, e.clientY - state.drag.sy) < 5) return;
      state.drag.started = true;
      app.closeMenus();
      if (state.drag.kind === "node" && state.multi.size > 1 && state.multi.has(state.drag.id)) {
        state.drag.ids = topSel();
        state.drag.label = `${state.drag.ids.length} Einträge`;
      }
      ghost = el("div", "ghost");
      ghost.append(state.drag.icon(), el("span", null, state.drag.label));
      document.body.append(ghost);
      document.body.classList.add("is-dragging");
      if (state.drag.kind === "node") (state.drag.ids || [state.drag.id]).forEach((i) => $$(`[data-id="${i}"]`).forEach((x) => x.classList.add("dragging")));
      if (state.pop) {
        state.pop = null;
        popEl.hidden = true;
      }
    }
    ghost.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 12}px)`;
    const h = hitTest(e.clientX, e.clientY);
    clearDrop();
    if (h) h.el.classList.add("drop-" + h.zone);
    ghost.classList.toggle("bad", !h || h.zone === "bad");
    state.drag.target = h;
  }
  function hitTest(x, y) {
    const t = document.elementFromPoint(x, y);
    if (!t) return null;
    const host = /** @type {HTMLElement} */ (t.closest("[data-drop]"));
    if (!host) return null;
    const kind = host.dataset.drop;
    if (kind === "canvas") return state.drag.kind === "new" ? { el: host, zone: "end" } : null;
    if (kind === "end") return state.drag.kind === "term" ? null : { el: host, zone: "end" };
    const f = find(host.dataset.id);
    if (!f) return null;
    const n = f.node;
    if (state.drag.kind === "term") return { el: host, id: n.id, zone: termAllowed(state.drag.term, n) ? "on" : "bad" };
    if (state.drag.kind === "node")
      for (const i of state.drag.ids || [state.drag.id]) {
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
    const d = state.drag;
    state.drag = null;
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
    /** @type {any} */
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
      if (h.zone === "end") state.model.nodes.push(...nodes);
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
      state.sel = node.id;
      moved = node;
      state.multi = nodes.length > 1 ? new Set(nodes.map((x) => x.id)) : new Set();
      state.pop = d.kind === "new" && node.type === "item" && !node.dtype && ui.quick ? node.id : null;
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
        {
          label: "Slices",
          icon: () => makeShape({ group: true, slices: true, small: true }),
          make: () => G("Neue Slice-Gruppe", 0, "*", [], { open: true, slicing: { discriminator: "value", path: "system", rules: "open" } }),
          tip: "Slices: ein wiederholbares Element (z. B. Identifikator) in benannte Teile zerlegen – für die Umsetzung in FHIR (Slicing); Unterelemente sind die Slices",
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
      cap: "Mappings",
      items: [
        { label: "FHIR-Mapping", icon: () => tdot("fhir", true), term: "fhir", tip: "FHIR-Mapping – auf ein Element oder eine Gruppe ziehen" },
        {
          label: "xBDT",
          icon: () => tdot("map", true),
          term: "map",
          tip: "Mapping zu xBDT (Feldkennung) – auf ein Element oder eine Gruppe ziehen; mit geladenem Katalog Vorschläge und Prüfung",
        },
      ],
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
      app.closeMenus();
      if (it.term) {
        if (!state.sel) return toast("Erst ein Element auswählen – oder den Baustein direkt auf ein Element ziehen.");
        addTerm(it.term, state.sel);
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
  state.ownBlocks = [];
  try {
    state.ownBlocks = JSON.parse(lsGet(LS_BLOCKS, LEGACY_KEYS.blocks) || "[]");
  } catch (e) {
    state.ownBlocks = [];
  }
  state.ownBlocks = (Array.isArray(state.ownBlocks) ? state.ownBlocks : [])
    .filter((x) => x && typeof x.name === "string" && x.node)
    .map((x) => {
      const r = ADM.schema.nodeList([x.node]);
      return r.ok ? Object.assign({}, x, { node: r.nodes[0] }) : null;
    })
    .filter(Boolean);
  const saveBlocks = () => {
    try {
      localStorage.setItem(LS_BLOCKS, JSON.stringify(state.ownBlocks));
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
    const i = state.ownBlocks.findIndex((x) => x.name === name.trim());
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
      desc: `${f.node.type === "group" ? "Gruppe" : "Element"} mit ${k} Einträgen · gespeichert ${new Date().toLocaleDateString("de-DE")}`,
      at: new Date().toISOString(),
      node: stripIds(f.node),
    };
    if (i >= 0) state.ownBlocks[i] = blk;
    else state.ownBlocks.push(blk);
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
    const own = state.ownBlocks.filter((x) => hit(x.name + " " + (x.desc || "")));
    if (!q || own.length) cap("Eigene Bausteine");
    if (!state.ownBlocks.length && !q)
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
      const del = iconButton("close", "Baustein löschen", "danger");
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
        state.ownBlocks = state.ownBlocks.filter((y) => y !== x);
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
    ex.disabled = !state.ownBlocks.length;
    ex.addEventListener("click", () => download("ad-mod-bausteine.json", { format: ADM.schema.BLOCKS_FORMAT, tool: TOOL, blocks: state.ownBlocks }));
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
          while (state.ownBlocks.some((y) => y.name === nm2)) nm2 = `${x.name.trim()} (${j++})`;
          state.ownBlocks.push({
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

  Object.assign(app, { stripIds, fromBlock, lib });
})(ADM.app);
