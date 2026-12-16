/* AD-Mod – Zustand
   Oberflächenzustand, Speichern im Browser, Rückgängig, Schutz der Darstellung. */
(function (app) {
  "use strict";
  const C = ADM.core;
  const { DT, CODED, CONF, STATUS, csName, allNodes, card } = ADM.core;
  const state = app.state;
  const { $, openSet, setOpen, normalize, vsText, seed, loadModel, choose, ask, notice, toast } = app;
  Object.assign(app, {
    mergeUi,
    adoptOpen,
    find,
    contains,
    pathIds,
    nm,
    termList,
    save,
    showSaved,
    persist,
    backupNow,
    loadFromStore,
    snapshot,
    change,
    replaceAll,
    guard,
    showRecovery,
  });

  // ---------- Zustand ----------
  // Speicherschlüssel im Browser (localStorage); die früheren (bis 0.14) werden einmalig übernommen
  const LS = "ad-mod-state";
  const LEGACY_KEYS = {
    state: ["ad-mod-entwurf-3", "ad-mod-entwurf-2"],
    basis: ["ad-mod-basis-3"],
    owner: ["ad-mod-owner-3"],
    ref: ["ad-mod-ref-3"],
    blocks: ["ad-mod-bausteine"],
  };
  const lsGet = (key, legacy) => {
    const v = localStorage.getItem(key);
    if (v != null) return v;
    for (const k of legacy || []) {
      const x = localStorage.getItem(k);
      if (x != null) return x;
    }
    return null;
  };
  const ui = {
    viewMode: "structure",
    propsOpen: true,
    focus: false,
    listWidth: 290,
    propsWidth: 340,
    secClosed: [],
    refMarks: true,
    leftTab: "list",
    refOpen: [],
    diff: true,
    footTab: "checks",
    list: false,
    lang: "de",
    quick: true,
    zoom: 1,
    panX: 56,
    panY: 70,
    theme: null,
    checksOpen: false,
    legend: false,
    refSource: true,
    provFilter: "",
    openGroups: [],
  };
  state.model = null;
  state.sel = null;
  state.pop = null;
  state.renaming = null;
  state.filter = "";
  state.focusSection = null;
  state.lastClick = {};
  // Mehrfachauswahl: multi enthält alle gewählten IDs (ab 2), sel ist das zuletzt angeklickte; anchor für Umschalt-Bereiche
  state.multi = new Set();
  state.anchor = null;
  state.lastMods = {};
  state.L = { info: new Map(), order: [], rows: 0 };
  state.lastBounds = { w: 0, h: 0 };
  state.hist = [];
  state.fut = [];
  // Ausgangsstand aus ART-DECOR® (über das Import-Werkzeug geladen) – Grundlage der Änderungsansicht; Teil von Rückgängig (zusammen mit dem Modell)
  const LSB = "ad-mod-basis",
    LSO = "ad-mod-owner";
  state.baseline = null;
  state.DIFF = null;
  // blocked: der gespeicherte Stand war nicht lesbar – bis zur Entscheidung wird nichts überschrieben
  state.blocked = null;
  state.readOnly = false;
  const TAB = Math.random().toString(36).slice(2, 10),
    TAB_AT = Date.now();
  state.knownAt = 0; // Zeitpunkt des Stands, auf dem dieser Tab arbeitet (Schutz vor Überschreiben aus einem zweiten Tab)
  // Oberflächen-Einstellungen nur mit passendem Typ übernehmen (eine kaputte Einstellung darf die Darstellung nicht verhindern)
  // Oberflächenschlüssel und Ansichts-IDs bis 0.15 (deutsch bzw. abgekürzt)
  const LEGACY_UI_KEYS = { vm: "viewMode", lw: "listWidth", pw: "propsWidth", refQuelle: "refSource", hkFilter: "provFilter", decorZweck: "decorPurpose" };
  const LEGACY_VIEW = {
    struktur: "structure",
    terminologie: "terminology",
    pruefung: "checks",
    aenderungen: "changes",
    eu: "reference",
    herkunft: "provenance",
  };
  const LEGACY_PROV = { eu: "reference", ad: "artdecor", erbe: "inherited", baustein: "block", gleich: "same", veraendert: "changed", eigen: "own" };
  function migrateUi(src) {
    const out = {};
    for (const k of Object.keys(src)) if ((k !== "note" && !(k in LEGACY_UI_KEYS)) || !(LEGACY_UI_KEYS[k] in src)) out[LEGACY_UI_KEYS[k] || k] = src[k];
    if (typeof out.viewMode === "string") out.viewMode = LEGACY_VIEW[out.viewMode] || out.viewMode;
    if (typeof out.provFilter === "string") out.provFilter = out.provFilter.replace(/[a-z]+/g, (w) => LEGACY_PROV[w] || w);
    return out;
  }
  function mergeUi(src) {
    if (!src || typeof src !== "object") return;
    src = migrateUi(src);
    for (const k of Object.keys(src)) {
      const v = src[k],
        d = ui[k];
      if (k in ui && d !== null && d !== undefined) {
        if (typeof v === typeof d && (!Array.isArray(d) || Array.isArray(v))) ui[k] = v;
      } else if (v === null || ["string", "number", "boolean"].includes(typeof v)) ui[k] = v;
    }
  }
  // aufgeklappte Gruppen aus einem geladenen Stand übernehmen: Format 1 (open im Knoten) bzw. Oberflächenzustand
  function adoptOpen(r, uiSrc) {
    (r.openIds || []).forEach((id) => openSet.add(id));
    if (uiSrc && Array.isArray(uiSrc.openGroups)) uiSrc.openGroups.forEach((id) => openSet.add(id));
  }
  // ohne gespeicherten Zustand: Übersicht mit offener oberster Ebene
  const openTopLevel = (m) => m.nodes.forEach((n) => n.type === "group" && setOpen(n, true));
  const baselineFrom = (b) => (b ? { quelle: b.quelle || null, geladenAm: b.geladenAm || null, nodes: b.nodes.map(normalize) } : null);

  function find(id, list = state.model.nodes, parent = null) {
    for (const n of list) {
      if (n.id === id) return { node: n, parent, list };
      if (n.children) {
        const r = find(id, n.children, n);
        if (r) return r;
      }
    }
    return null;
  }
  function contains(a, b) {
    return !!a.children && a.children.some((c) => c.id === b.id || contains(c, b));
  }
  function pathIds(id) {
    const s = new Set();
    let x = id && find(id);
    while (x) {
      s.add(x.node.id);
      x = x.parent ? find(x.parent.id) : null;
    }
    return s;
  }
  // Bedingungssatz und Beschreibung (Kern in lib/core.js; Namen der Bezugselemente aus dem aktuellen Modell)
  const nameOfId = (id) => {
    const f = find(id);
    return f ? f.node.name.de : null;
  };
  const condSentence = (n) => C.condSentence(n, nameOfId);
  const composedDesc = (n, l) => C.composedDesc(n, l, nameOfId);
  function nm(n) {
    const v = (n.name[ui.lang] || "").trim();
    if (v) return v;
    if (ui.lang === "en" && n.name.de) return `(${n.name.de})`;
    return "(ohne Namen)";
  }
  const typeText = (n) =>
    n.type === "group" ? (n.slicing ? "Slice-Gruppe" : n.choice ? "Auswahl" : "Gruppe") : n.dtype ? DT[n.dtype] : "Datentyp noch nicht gewählt";
  const summary = (n) => `${typeText(n)} · ${card(n)} · ${CONF[n.conf]} · ${STATUS[n.status]}`;
  function fixedText(n) {
    const f = n.fixed;
    if (!f) return "";
    return CODED.has(n.dtype) ? `${f.code || "?"} | ${f.display || "–"} (${f.system ? csName(f.system) : "?"})` : f.value || "(leer)";
  }
  function termList(n) {
    const a = [];
    if (n.vs) a.push({ k: "vs", text: vsText(n.vs) });
    if (n.fixed) a.push({ k: "fv", text: fixedText(n) });
    n.ta.forEach((t) => a.push({ k: "ta", text: `${t.code || "?"} ${t.display || ""} (${t.system ? csName(t.system) : "?"})` }));
    if (n.fhir != null) a.push({ k: "fhir", text: n.fhir || "(noch leer)" });
    C.mappingsOf(n).forEach((m) => a.push({ k: "map", text: `${C.MAP_SYSTEMS[m.sys].label} ${m.value || "(noch leer)"}` }));
    if (n.obl) a.push({ k: "obl", text: (C.oblText(n.obl) || "(noch ohne Angabe)") + (n.obl.src ? ` · ${n.obl.src}` : "") });
    if (n.cs) a.push({ k: "cs", text: n.cs.length ? n.cs.map(csName).join(", ") : "(noch ohne Angabe)" });
    return a;
  }
  const termKinds = (n) => [...new Set(termList(n).map((t) => t.k))];
  const isHit = (n) => {
    const q = state.filter.trim().toLowerCase();
    return !!q && (n.name.de + " " + n.name.en).toLowerCase().includes(q);
  };

  state.saveT = null;
  function save() {
    if (state.readOnly || state.blocked) return;
    const sv = $("#saved");
    if (sv.textContent !== "speichert …") {
      sv.textContent = "speichert …";
      sv.className = "saved";
    }
    clearTimeout(state.saveT);
    state.saveT = setTimeout(persist, 300);
  }
  // Speicherstatus ehrlich anzeigen: wo der Stand tatsächlich liegt – oder dass er nirgends liegt
  state.saveStat = { ls: true, db: null };
  function showSaved() {
    const sv = $("#saved"),
      t = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }),
      { ls, db } = state.saveStat;
    if (state.readOnly) {
      sv.textContent = "nur Ansicht";
      sv.className = "saved warn";
      sv.title = "Dieser Tab speichert nicht – siehe Hinweis oben";
      return;
    }
    if (state.blocked) {
      sv.textContent = "Speichern pausiert";
      sv.className = "saved bad";
      sv.title = "Der gespeicherte Stand war nicht lesbar – anklicken für die Möglichkeiten";
      return;
    }
    if (ls && db !== false) {
      sv.textContent = "gespeichert " + t;
      sv.className = "saved";
      sv.title = db ? "im Browser gespeichert (localStorage und Datenbank)" : "im Browser gespeichert";
    } else if (db) {
      sv.textContent = `gespeichert ${t} (Datenbank)`;
      sv.className = "saved";
      sv.title = "Schnellspeicher (localStorage) ist voll – der Stand liegt in der Browser-Datenbank (IndexedDB)";
    } else if (ls) {
      sv.textContent = `gespeichert ${t} (ohne Datenbank)`;
      sv.className = "saved warn";
      sv.title =
        "Die Browser-Datenbank ist nicht verfügbar (z. B. privates Fenster) – Versionen und Sicherungen gehen nicht; Stände bitte zusätzlich als Datei speichern";
    } else {
      sv.textContent = "nicht gespeichert!";
      sv.className = "saved bad";
      sv.title = "Weder Schnellspeicher noch Datenbank konnten speichern – anklicken";
    }
  }
  // Speichern: Browser-Datenbank (IndexedDB, viel Platz) und – solange es passt – zusätzlich localStorage für den schnellen Start
  let lastBackupAt = Date.now(),
    lastBackupSig = "";
  function persist() {
    if (state.readOnly || state.blocked) return showSaved();
    const ids = new Set(allNodes(state.model.nodes).map((n) => n.id));
    ui.openGroups = [...openSet].filter((id) => ids.has(id));
    // hat ein anderer Tab inzwischen gespeichert? Dann nicht überschreiben
    try {
      const o = JSON.parse(localStorage.getItem(LSO) || "null");
      if (o && o.tab !== TAB && (+o.savedAt || 0) > state.knownAt) return app.enterReadOnly("conflict");
    } catch (e) {
      /* ohne Schnellspeicher keine Prüfung */
    }
    const savedAt = Date.now();
    let ls = true;
    try {
      localStorage.setItem(LS, JSON.stringify({ model: state.model, ui, savedAt, tab: TAB }));
    } catch (e) {
      ls = false;
    }
    try {
      if (state.baseline) localStorage.setItem(LSB, JSON.stringify(state.baseline));
      else localStorage.removeItem(LSB);
    } catch (e) {
      ls = false;
    }
    try {
      localStorage.setItem(LSO, JSON.stringify({ tab: TAB, savedAt }));
    } catch (e) {
      /* klein – gelingt fast immer */
    }
    state.knownAt = savedAt;
    state.saveStat = { ls, db: state.saveStat.db };
    showSaved();
    ADM.store.put("kv", { model: state.model, ui, basis: state.baseline, savedAt }, "state").then(
      () => {
        state.saveStat.db = true;
        showSaved();
      },
      () => {
        state.saveStat.db = false;
        showSaved();
      },
    );
    if (Date.now() - lastBackupAt > 10 * 60e3) backupNow("automatisch");
  }
  // Sicherung des aktuellen Stands (automatisch alle 10 Minuten bei Änderungen und vor jedem Ersetzen des Modells); die neuesten 20 bleiben
  function backupNow(reason) {
    const js = JSON.stringify(state.model);
    if (reason === "automatisch" && js === lastBackupSig) {
      lastBackupAt = Date.now();
      return Promise.resolve();
    }
    const rec = {
      at: new Date().toISOString(),
      reason,
      name: state.model.name.de,
      n: allNodes(state.model.nodes).length,
      model: JSON.parse(js),
      basis: state.baseline ? JSON.parse(JSON.stringify(state.baseline)) : null,
    };
    lastBackupSig = js;
    lastBackupAt = Date.now();
    return ADM.store
      .put("backups", rec)
      .then(() => ADM.store.trim("backups", 20))
      .catch(() => {
        state.saveStat.db = false;
      });
  }
  /** gespeicherten Stand aus der Datenbank übernehmen (falls neuer); liefert, ob dort ein Stand lag */
  async function loadFromStore() {
    let st = null;
    try {
      st = await ADM.store.get("kv", "state");
      state.saveStat.db = true;
    } catch (e) {
      state.saveStat.db = false;
    }
    try {
      let lsAt = 0;
      try {
        lsAt = (JSON.parse(lsGet(LS, LEGACY_KEYS.state) || "null") || {}).savedAt || 0;
      } catch (e) {
        lsAt = 0;
      }
      // neuer als der Schnellspeicher – oder der Schnellspeicher war unlesbar: Stand aus der Datenbank, aber nur nach Prüfung
      if (st && st.model && ((st.savedAt || 0) > lsAt || state.blocked)) {
        const r = ADM.schema.modelFile({ model: st.model, basis: st.basis || null });
        if (r.ok) {
          state.model = loadModel(r.model);
          state.baseline = baselineFrom(r.basis);
          mergeUi(st.ui);
          adoptOpen(r, st.ui);
          state.knownAt = Math.max(state.knownAt, +st.savedAt || 0);
          state.blocked = null;
          app.render();
        } else if (!state.blocked)
          state.blocked = { where: "Browser-Datenbank", errors: r.errors, raw: JSON.stringify({ model: st.model, basis: st.basis || null }) };
      }
      if (state.REF) {
        await ADM.store.put("kv", state.REF, "ref");
        try {
          localStorage.removeItem(app.LSR);
        } catch (e) {
          /* egal */
        }
      } // Referenz aus localStorage umziehen
      else {
        const r = await ADM.store.get("kv", "ref");
        if (r && r.models && r.rootUrl) {
          state.REF = r;
          state.refRoots = [];
          app.refIdx.clear();
          app.render();
        }
      }
      lastBackupSig = JSON.stringify(state.model);
    } catch (e) {
      state.saveStat.db = false;
    }
    showSaved();
    return !!(st && st.model); // gab es einen Stand in der Datenbank?
  }
  // Rückgängig hält Modell und ART-DECOR®-Ausgangsstand zusammen (der Ausgangsstand wird nie verändert, nur ersetzt – daher genügt der Verweis)
  function snapshot() {
    state.hist.push({ m: JSON.stringify(state.model), b: state.baseline });
    if (state.hist.length > 80) state.hist.shift();
    state.fut = [];
  }
  function change(fn) {
    if (state.readOnly) return app.roToast();
    snapshot();
    fn();
    save();
    app.render();
  }
  function restore(from, to) {
    if (state.readOnly) return app.roToast();
    if (!from.length) return toast(from === state.hist ? "Nichts rückgängig zu machen" : "Nichts zu wiederholen");
    to.push({ m: JSON.stringify(state.model), b: state.baseline });
    const s = from.pop();
    state.model = JSON.parse(s.m);
    state.baseline = s.b;
    if (state.sel && !find(state.sel)) state.sel = null;
    state.multi.clear();
    state.pop = null;
    state.renaming = null;
    save();
    app.render();
  }
  // Modell (und Ausgangsstand) als Ganzes ersetzen – scheitert die Darstellung, nimmt der Schutz in render() alles zurück
  function replaceAll(m, b, after) {
    state.compare = null;
    change(() => {
      state.model = m;
      state.baseline = b;
      state.sel = null;
      state.pop = null;
      state.renaming = null;
      state.multi.clear();
      if (after) after();
    });
    if (state.model !== m) return false;
    if (state.blocked) {
      state.blocked = null;
      save();
    }
    return true;
  }

  // ---------- Schutz der Darstellung: ein Fehler beim Anzeigen nimmt die letzte Änderung zurück, statt das Werkzeug lahmzulegen ----------
  let recovering = false;
  function guard(fn) {
    try {
      fn();
      return;
    } catch (e) {
      if (recovering) throw e;
      console.error("AD-Mod: Darstellungsfehler", e);
      clearTimeout(state.saveT); // den fehlerhaften Stand nicht speichern
      if (!state.hist.length) return fatal(e);
      recovering = true;
      try {
        const s = state.hist.pop();
        state.fut = [];
        state.model = JSON.parse(s.m);
        state.baseline = s.b;
        state.sel = null;
        state.pop = null;
        state.renaming = null;
        state.multi.clear();
        state.compare = null;
        app.renderNow();
        if (!state.blocked && !state.readOnly) persist();
      } catch (e2) {
        recovering = false;
        return fatal(e2);
      }
      recovering = false;
      notice({
        title: "Änderung zurückgenommen",
        text: `Beim Anzeigen ist ein Fehler aufgetreten („${e.message}“). Der Stand vor der letzten Änderung ist wiederhergestellt; der fehlerhafte Stand wurde nicht gespeichert.`,
      });
    }
  }
  // nicht behebbar (z. B. schon der gespeicherte Stand): Speichern anhalten und Auswege anbieten
  function fatal(e) {
    console.error("AD-Mod: Stand nicht darstellbar", e);
    if (!state.blocked)
      state.blocked = {
        where: "aktueller Stand",
        errors: [{ where: "Darstellung", text: e.message }],
        raw: (() => {
          try {
            return JSON.stringify({ model: state.model, basis: state.baseline });
          } catch (x) {
            return "";
          }
        })(),
      };
    state.model = seed();
    state.baseline = null;
    state.compare = null;
    state.sel = null;
    state.pop = null;
    state.multi.clear();
    state.hist = [];
    state.fut = [];
    try {
      app.renderNow();
    } catch (e2) {
      console.error(e2);
    }
    showRecovery();
  }
  async function showRecovery() {
    if (!state.blocked) return;
    showSaved();
    const v = await choose({
      title: "Gespeicherter Stand nicht lesbar",
      text: `Der zuletzt gespeicherte Stand (${state.blocked.where}) lässt sich nicht laden. Damit nichts verloren geht, speichert das Werkzeug vorerst nicht – angezeigt wird das Beispielmodell.`,
      list: state.blocked.errors.map((x) => `${x.where}: ${x.text}`),
      note: "Empfehlung: erst die Rohdaten als Datei sichern, dann eine automatische Sicherung wiederherstellen.",
      buttons: [
        { label: "Später entscheiden", value: null },
        { label: "Rohdaten als Datei sichern", value: "raw" },
        { label: "Sicherungen anzeigen …", value: "backups" },
        { label: "Mit dem Beispiel weiterarbeiten", value: "seed", cls: "danger" },
      ],
    });
    if (v === "raw") {
      app.downloadText(`ad-mod-rohdaten_${new Date().toISOString().slice(0, 10)}.json`, state.blocked.raw || "", "application/json");
      toast("Rohdaten gespeichert");
      showRecovery();
    } else if (v === "backups") {
      state.vTab = "backups";
      app.openVersions();
    } else if (
      v === "seed" &&
      (await ask({
        title: "Mit dem Beispiel weiterarbeiten?",
        text: "Der nicht lesbare Stand wird dann beim nächsten Speichern überschrieben.",
        note: "Versionen und automatische Sicherungen bleiben erhalten.",
        ok: "Weiterarbeiten",
        danger: true,
      }))
    ) {
      state.blocked = null;
      state.hist = [];
      state.fut = [];
      save();
      app.render();
    }
  }
  const undo = () => restore(state.hist, state.fut);
  const redo = () => restore(state.fut, state.hist);

  Object.assign(app, {
    LS,
    LEGACY_KEYS,
    lsGet,
    ui,
    LSB,
    LSO,
    TAB,
    TAB_AT,
    openTopLevel,
    baselineFrom,
    nameOfId,
    condSentence,
    composedDesc,
    typeText,
    summary,
    termKinds,
    isHit,
    undo,
    redo,
  });
})(ADM.app);
