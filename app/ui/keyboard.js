/* AD-Mod – Tastatur
   Tastaturbedienung der Fläche. */
(function (app) {
  "use strict";
  const state = app.state;
  const {
    clamp,
    isOpen,
    setOpen,
    G,
    I,
    find,
    save,
    change,
    render,
    startRename,
    selList,
    topSel,
    selectRange,
    focusSel,
    scrollListTo,
    centerOn,
    ensureVisible,
    renderPop,
    duplicate,
    remove,
    removeMany,
    duplicateMany,
    toast,
  } = app;
  Object.assign(app, { keyNav });

  // ---------- Tastatur ----------
  function setCardRaw(n, a, b) {
    n.min = a;
    n.max = b;
    if (a > 0 && n.conf === "O") n.conf = "R";
    if (a === 0 && (n.conf === "R" || n.conf === "M")) n.conf = "O";
  }
  function quickAdd(n, type, where) {
    /** @type {any} */
    let nn = null;
    change(() => {
      nn = type === "group" ? G("Neue Gruppe", 0, 1, [], { open: true }) : I("Neues Element", n.type === "item" ? n.dtype : null, 0, 1);
      const s2 = find(n.id);
      if (n.type === "group" && isOpen(n)) n.children.unshift(nn);
      else s2.list.splice(s2.list.indexOf(n) + 1, 0, nn);
      state.sel = nn.id;
      state.multi.clear();
      state.pop = null;
      state.renaming = { id: nn.id, where };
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
    if (state.renaming) return;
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
    const order = state.L.order,
      i = order.indexOf(n.id);
    const go = (j, extend) => {
      const id = order[clamp(j, 0, order.length - 1)];
      if (!id) return;
      if (extend) {
        if (!state.anchor || !state.multi.size) state.anchor = n.id;
        selectRange(state.anchor, id);
      } else {
        state.multi.clear();
        state.anchor = id;
        state.sel = id;
        state.pop = null;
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
        state.sel = n.id;
        state.pop = state.pop === n.id ? null : n.id;
        render();
        focusSel(where);
      } else startRename(n.id, "list");
    } else if (e.key === "F2") {
      e.preventDefault();
      startRename(n.id, where);
    } else if (e.key === "Delete") {
      e.preventDefault();
      if (state.multi.size > 1) removeMany(topSel());
      else remove(n.id);
      focusSel(where);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
      e.preventDefault();
      if (state.multi.size > 1) duplicateMany(topSel());
      else duplicate(n.id);
      focusSel(where);
    } else if (e.key === "Escape" && state.pop) {
      state.pop = null;
      renderPop();
    }
  }
})(ADM.app);
