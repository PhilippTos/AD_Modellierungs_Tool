/* AD-Mod – Bearbeiten
   Bearbeiten, Kopieren, Ausschneiden, Einfügen. */
(function (app) {
  "use strict";
  const C = ADM.core;
  const { DT, CODED, AD_HOC, CS_QUICK, csName, csValid, allNodes } = ADM.core;
  const state = app.state;
  const {
    el,
    TERM,
    nid,
    setOpen,
    normalize,
    G,
    I,
    newFixed,
    newVs,
    ui,
    find,
    save,
    snapshot,
    change,
    undo,
    render,
    renderLight,
    topSel,
    scrollListTo,
    ensureVisible,
    UNDO_NOTE,
    ask,
    problems,
    toast,
    iconButton,
  } = app;
  Object.assign(app, { setCard, addChild, insertNear, duplicate, remove, removeMany, duplicateMany, groupMany, selectAll, pasteNodes, addTerm, csPicker });

  // ---------- Bearbeiten ----------
  function setCard(n, a, b) {
    change(() => {
      n.min = a;
      n.max = b;
      if (a > 0 && n.conf === "O") n.conf = "R";
      if (a === 0 && (n.conf === "R" || n.conf === "M")) n.conf = "O";
    });
  }
  function addChild(parent, type) {
    change(() => {
      const c = type === "group" ? G("Neue Gruppe", 0, 1, [], { open: true }) : I("Neues Element", null, 0, 1);
      parent.children.push(c);
      setOpen(parent, true);
      state.sel = c.id;
      state.pop = type === "item" && ui.quick ? c.id : null;
    });
    ensureVisible(state.sel);
  }
  function insertNear(node) {
    change(() => {
      const s = state.sel && find(state.sel);
      if (!s) state.model.nodes.push(node);
      else if (s.node.type === "group") {
        s.node.children.push(node);
        setOpen(s.node, true);
      } else s.list.splice(s.list.indexOf(s.node) + 1, 0, node);
      state.sel = node.id;
      state.pop = node.type === "item" && !node.dtype && ui.quick ? node.id : null;
    });
    ensureVisible(state.sel);
  }
  function clone(n) {
    const c = JSON.parse(JSON.stringify(n));
    const re = (x) => {
      x.id = nid();
      delete x.ad;
      (x.children || []).forEach(re);
    };
    re(c);
    return c;
  }
  function duplicate(id) {
    change(() => {
      const s = find(id);
      const c = clone(s.node);
      c.name.de = (c.name.de || "") + " (Kopie)";
      s.list.splice(s.list.indexOf(s.node) + 1, 0, c);
      state.sel = c.id;
      state.pop = null;
    });
  }
  async function remove(id) {
    const s = find(id);
    if (!s) return;
    const k = allNodes([s.node]).length - 1;
    if (
      k > 0 &&
      !(await ask({
        title: "Mit Unterelementen löschen?",
        text: `„${s.node.name.de || "(ohne Namen)"}“ enthält ${k} Unterelement(e), die mitgelöscht werden.`,
        note: UNDO_NOTE,
        ok: "Löschen",
        danger: true,
      }))
    )
      return;
    change(() => {
      s.list.splice(s.list.indexOf(s.node), 1);
      state.sel = s.parent ? s.parent.id : null;
      state.pop = null;
    });
    toast(`„${s.node.name.de || "ohne Namen"}“ gelöscht`, "Rückgängig", undo);
  }
  async function removeMany(ids) {
    const total = ids.reduce((k, id) => {
      const f = find(id);
      return k + (f ? allNodes([f.node]).length : 0);
    }, 0);
    if (
      !(await ask({
        title: `${ids.length} Einträge löschen?`,
        text: total > ids.length ? `Mit Unterelementen werden ${total} Einträge gelöscht.` : "",
        note: UNDO_NOTE,
        ok: "Löschen",
        danger: true,
      }))
    )
      return;
    change(() => {
      ids.forEach((id) => {
        const f = find(id);
        if (f) f.list.splice(f.list.indexOf(f.node), 1);
      });
      state.sel = null;
      state.multi.clear();
      state.pop = null;
    });
    toast(`${ids.length} Einträge gelöscht`, "Rückgängig", undo);
  }
  function duplicateMany(ids) {
    change(() => {
      const fresh = ids.map((id) => {
        const f = find(id);
        const c = clone(f.node);
        c.name.de = (c.name.de || "") + " (Kopie)";
        f.list.splice(f.list.indexOf(f.node) + 1, 0, c);
        return c.id;
      });
      state.multi = new Set(fresh);
      state.sel = fresh[0];
      state.pop = null;
    });
  }
  function groupMany(ids) {
    if (!ids.length) return;
    let gid = null;
    change(() => {
      const first = find(ids[0]),
        g = G("Neue Gruppe", 0, 1, [], { open: true });
      first.list.splice(first.list.indexOf(first.node), 0, g);
      ids.forEach((id) => {
        const f = find(id);
        f.list.splice(f.list.indexOf(f.node), 1);
        g.children.push(f.node);
      });
      gid = g.id;
      state.sel = g.id;
      state.multi.clear();
      state.pop = null;
      state.renaming = { id: g.id, where: "canvas" };
    });
    ensureVisible(gid);
  }
  function selectAll() {
    if (!state.L.order.length) return;
    state.multi = new Set(state.L.order);
    if (state.multi.size < 2) state.multi.clear();
    state.sel = state.L.order[0];
    state.anchor = state.sel;
    state.pop = null;
    render();
    toast(`${state.L.order.length} sichtbare Einträge ausgewählt`);
  }

  // ---------- Kopieren, Ausschneiden, Einfügen (auch zwischen Modellen und als Text) ----------
  const CLIP_MIME = "application/x-ad-mod+json";
  state.internalClip = null;
  const editingText = () => {
    const a = /** @type {any} */ (document.activeElement);
    return !!(a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable)) || !!document.querySelector("dialog[open]") || app.cmdkOpen();
  };
  function outlineText(nodes) {
    const lines = [];
    const w = (n, dd) => {
      lines.push("  ".repeat(dd) + (n.name.de || "") + ` [${n.min}..${n.max}]` + (n.type === "item" && n.dtype ? ` (${DT[n.dtype]})` : ""));
      (n.children || []).forEach((c) => w(c, dd + 1));
    };
    nodes.forEach((n) => w(n, 0));
    return lines.join("\n");
  }
  function onCopy(e, cut) {
    if (editingText() || String(window.getSelection() || "")) return; // normales Text-Kopieren
    const ids = topSel();
    if (!ids.length) return;
    const nodes = ids.map((id) => app.stripIds(find(id).node, cut)),
      clip = { format: ADM.schema.CLIPBOARD_FORMAT, nodes, cut: !!cut };
    state.internalClip = clip;
    e.clipboardData.setData("text/plain", outlineText(nodes)); // lesbar in Word, E-Mail …
    e.clipboardData.setData(CLIP_MIME, JSON.stringify(clip)); // vollständig für AD-Mod
    e.preventDefault();
    const k = nodes.reduce((a, n) => a + allNodes([n]).length, 0);
    if (cut) {
      change(() => {
        ids.forEach((id) => {
          const f = find(id);
          if (f) f.list.splice(f.list.indexOf(f.node), 1);
        });
        state.sel = null;
        state.multi.clear();
        state.pop = null;
      });
      toast(`${k} Einträge ausgeschnitten – mit Strg+V einfügen`);
    } else toast(`${k} Einträge kopiert – Strg+V fügt ein, auch in einem anderen Modell`);
  }
  // Text als Struktur: je Zeile ein Knoten, Einrückung = Ebene, optional [min..max] und (Datentyp)
  const parseOutline = (txt) => ADM.outline.parse(txt);
  function pasteNodes(raw, how, keepAd) {
    if (state.readOnly) return app.roToast();
    const chk0 = ADM.schema.nodeList(raw);
    if (!chk0.ok)
      return problems("Nicht eingefügt", "Der Inhalt der Zwischenablage lässt sich nicht als AD-Mod-Einträge lesen. Das Modell ist unverändert.", chk0.errors);
    raw = chk0.nodes;
    // Ausgeschnittenes behält seinen ART-DECOR®-Bezug (= verschoben), solange es nicht schon im Modell steckt
    const present = new Set(
      allNodes(state.model.nodes)
        .filter((n) => n.ad)
        .map((n) => n.ad.id),
    );
    const nodes = raw.map((n) => {
      const c = app.stripIds(n, keepAd);
      const chk = (x) => {
        if (x.ad && present.has(x.ad.id)) delete x.ad;
        (x.children || []).forEach(chk);
      };
      chk(c);
      return normalize(c);
    });
    change(() => {
      const f = state.sel && find(state.sel);
      if (!f) state.model.nodes.push(...nodes);
      else if (f.node.type === "group") {
        f.node.children.push(...nodes);
        setOpen(f.node, true);
      } else f.list.splice(f.list.indexOf(f.node) + 1, 0, ...nodes);
      state.sel = nodes[0].id;
      state.multi = nodes.length > 1 ? new Set(nodes.map((n) => n.id)) : new Set();
      state.pop = null;
    });
    ensureVisible(state.sel);
    scrollListTo(state.sel);
    const k = nodes.reduce((a, n) => a + allNodes([n]).length, 0);
    toast(how === "text" ? `${k} Einträge aus Text angelegt` : `${k} Einträge eingefügt`, "Rückgängig", undo);
  }
  function onPaste(e) {
    if (editingText()) return;
    const raw = e.clipboardData ? e.clipboardData.getData(CLIP_MIME) : "",
      txt = e.clipboardData ? e.clipboardData.getData("text/plain") : "";
    let nodes = null,
      how = "";
    const tryJson = (x) => {
      try {
        const c = JSON.parse(x);
        return c && Array.isArray(c.nodes) ? c.nodes : null;
      } catch (err) {
        return null;
      }
    };
    if (raw) nodes = tryJson(raw);
    if (!nodes && txt.trim().startsWith("{")) nodes = tryJson(txt.trim());
    if (!nodes && txt.trim()) {
      nodes = parseOutline(txt);
      how = "text";
    }
    let keepAd = false;
    if (raw) {
      try {
        keepAd = !!JSON.parse(raw).cut;
      } catch (err) {
        keepAd = false;
      }
    }
    if (!nodes && state.internalClip) {
      nodes = state.internalClip.nodes;
      keepAd = !!state.internalClip.cut;
    }
    if (!nodes || !nodes.length) return;
    e.preventDefault();
    pasteNodes(nodes, how, keepAd);
    if (state.internalClip) state.internalClip.cut = false;
  }
  document.addEventListener("copy", (e) => onCopy(e, false));
  document.addEventListener("cut", (e) => onCopy(e, true));
  document.addEventListener("paste", onPaste);

  const termAllowed = (term, n) => (term === "vs" || term === "fv" || term === "cs" ? n.type === "item" : true);
  async function addTerm(kind, id) {
    const s = find(id);
    if (!s) return;
    const n = s.node;
    if (!termAllowed(kind, n)) return toast(`${TERM[kind].label} nur an Elementen – Gruppen bekommen eine Assoziation, ein FHIR-Mapping oder eine Obligation.`);
    if (kind === "vs" && n.vs) return app.openTerm(id, "vs");
    if (kind === "fv" && n.fixed) {
      state.sel = id;
      state.pop = null;
      state.focusSection = "fv";
      render();
      return toast("Das Element hat schon einen festen Wert.");
    }
    if (kind === "fhir" && n.fhir != null) {
      state.sel = id;
      state.pop = null;
      state.focusSection = "fhir";
      render();
      return;
    }
    if (kind === "map") {
      if (C.mapGet(n, "xBDT") === null) change(() => C.mapSet(n, "xBDT", ""));
      state.sel = id;
      state.pop = null;
      state.focusSection = "map";
      render();
      return;
    }
    if ((kind === "obl" && n.obl) || (kind === "cs" && n.cs)) {
      state.sel = id;
      state.pop = null;
      state.focusSection = kind;
      render();
      return;
    }
    if (
      kind === "cs" &&
      n.dtype &&
      !CODED.has(n.dtype) &&
      !(await ask({
        title: "Datentyp auf „Kode“ umstellen?",
        text: `„${n.name.de}“ hat den Datentyp „${DT[n.dtype]}“. Codesysteme gibt es nur bei kodierten Elementen – der Datentyp wird auf „Kode“ gesetzt.`,
        note: UNDO_NOTE,
        ok: "Umstellen",
      }))
    )
      return;
    if (
      kind === "vs" &&
      n.dtype &&
      !CODED.has(n.dtype) &&
      !(await ask({
        title: "Datentyp auf „Kode“ umstellen?",
        text: `„${n.name.de}“ hat den Datentyp „${DT[n.dtype]}“. Ein ValueSet gibt es nur bei kodierten Elementen – der Datentyp wird beim Anlegen auf „Kode“ gesetzt.`,
        ok: "Umstellen und ValueSet anlegen",
      }))
    )
      return;
    if (kind === "vs") {
      state.sel = id;
      state.pop = null;
      render();
      return app.openVsDialog(id, newVs(n));
    } // wird erst mit „ValueSet anlegen“ übernommen
    let note = "";
    change(() => {
      if (kind === "fv") {
        if (!n.dtype) {
          n.dtype = "code";
          note = " – Datentyp auf „Kode“ gesetzt";
        }
        n.fixed = newFixed();
      }
      if (kind === "ta") n.ta.push({ code: "", system: "", display: "" });
      if (kind === "fhir") n.fhir = "";
      if (kind === "obl") {
        const eu = app.euObl(n);
        n.obl = eu || { prod: "", disp: "", proc: "", src: "" };
        if (eu) note = " – aus dem Referenzmodell vorbelegt";
      }
      if (kind === "cs") {
        if (!CODED.has(n.dtype)) {
          n.dtype = "code";
          note = " – Datentyp auf „Kode“ gesetzt";
        }
        const eu = app.euCs(n);
        n.cs = eu || [];
        if (eu && eu.length) note += " – EU-Empfehlung übernommen";
      }
      state.sel = id;
      state.pop = null;
      state.focusSection = kind;
    });
    toast(`${TERM[kind].label} an „${n.name.de || "ohne Namen"}“ angehängt${note}`);
  }

  // Codesystem-Auswahl: SNOMED CT, LOINC, Ad-hoc – oder OID/URL von Hand (z. B. FHIR-Codesysteme)
  function csPicker(val, set, opts) {
    const o = opts || {},
      wrap = el("div", "csp");
    const known = CS_QUICK.concat(o.noAdhoc ? [] : [{ oid: AD_HOC, name: "Ad-hoc (projekteigen, wird beim Import angelegt)" }]);
    let cur = val || "";
    const draw = (mode) => {
      wrap.replaceChildren();
      if (mode === "list") {
        const s = el("select");
        s.setAttribute("aria-label", o.label || "Codesystem");
        s.append(new Option("– Codesystem wählen –", ""));
        known.forEach((k) => s.append(new Option(k.oid === AD_HOC ? k.name : `${k.name} · ${k.oid}`, k.oid)));
        s.append(new Option("Andere: OID oder URL eingeben …", "__other"));
        s.value = known.some((k) => k.oid === cur) ? cur : "";
        s.addEventListener("change", () => {
          if (s.value === "__other") {
            draw("input");
            wrap.querySelector("input").focus();
            return;
          }
          cur = s.value;
          set(cur);
        });
        wrap.append(s);
      } else {
        const i = el("input");
        i.value = known.some((k) => k.oid === cur) ? "" : cur;
        i.placeholder = "OID oder URL, z. B. 2.16.840.1.113883.4.642.… oder http://…";
        i.setAttribute("aria-label", o.label || "Codesystem (OID oder URL)");
        const mark = () => {
          i.classList.toggle("bad", !!i.value.trim() && !csValid(i.value.trim()));
          i.title = i.value.trim() ? (csValid(i.value.trim()) ? csName(i.value.trim()) : "keine gültige OID oder URL") : "";
        };
        i.addEventListener("input", () => {
          cur = i.value.trim();
          mark();
          set(cur);
        });
        mark();
        const back = iconButton("chevronDown", "Liste: SNOMED CT, LOINC, Ad-hoc", "bordered csp-list");
        back.type = "button";
        back.addEventListener("click", () => draw("list"));
        wrap.append(i, back);
      }
    };
    draw(!cur || known.some((k) => k.oid === cur) ? "list" : "input");
    return wrap;
  }
  let lastSnapAt = 0;
  const burstSnap = () => {
    const t = Date.now();
    if (t - lastSnapAt > 1500) snapshot();
    lastSnapAt = t;
  };
  const propSet = (apply) => (v) => {
    burstSnap();
    apply(v);
    save();
    renderLight();
  };

  Object.assign(app, { termAllowed, propSet });
})(ADM.app);
