/* AD-Mod – Befehlspalette
   Strg+K: Aktionen, Bausteine, Gehe zu. */
(function (app) {
  "use strict";
  const { allNodes } = ADM.core;
  const state = app.state;
  const { $, el, clamp, makeShape, shapeOf, setOpen, LIB, nm, save, render, focusSel, reveal, renderPop, insertNear, fromBlock, closeMenus } = app;
  Object.assign(app, { cmdkOpen, setOpenAll, openCmd, closeCmd });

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
    allNodes(state.model.nodes).forEach((n) => {
      if (n.type === "group") setOpen(n, v);
    });
    save();
    render();
  }
  function buildCommands() {
    const c = [];
    const add = (group, label, run, extra) => c.push(Object.assign({ group, label, run, sub: "", kbd: "", kw: "" }, extra || {}));
    // Befehle aus der gemeinsamen Liste (commands.js); verfügbare zuerst, angehakte mit ✓
    app.COMMANDS.forEach((x) => {
      if (x.when && !x.when()) return;
      add(x.group, app.commandLabel(x, "palette"), x.run, { kbd: x.kbd || "", kw: x.kw || "", on: x.checked ? !!x.checked() : null });
    });
    state.ownBlocks.forEach((x) => add("Baustein", x.name, () => insertNear(fromBlock(x.node, x.name)), { sub: "eigener Baustein", kw: "einfügen vorlage" }));
    LIB.forEach((x) => add("Baustein", x.name, () => insertNear(x.make()), { sub: x.cat, kw: "einfügen vorlage " + x.desc }));
    const walk = (l, path) =>
      l.forEach((n) => {
        const p = path.concat(n.name.de || "(ohne Namen)");
        add(
          "Gehe zu",
          nm(n),
          () => {
            state.multi.clear();
            reveal(n.id);
          },
          { sub: path.join(" › "), kw: n.name.en || "", node: n },
        );
        walk(n.children || [], p);
      });
    walk(state.model.nodes, []);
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
      if (x.on) r.append(el("span", "cmdk-on", "✓"));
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
    state.pop = null;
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
})(ADM.app);
