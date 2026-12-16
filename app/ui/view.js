/* AD-Mod – Darstellung
   Prüfregeln, Ansichten und gemeinsame Darstellungshilfen. */
(function (app) {
  "use strict";
  const C = ADM.core;
  const { CODED, csName, csValid, allNodes, card, cardKnown, fullName } = ADM.core;
  const state = app.state;
  const { $, $$, el, shapeOf, ui, find, condSentence, save, guard, computeDiff, PROV_KINDS, provenanceOf, provGroup, toast } = app;
  Object.assign(app, { checks, issueMap, render, renderNow, renderLight, renderLightNow, renderChrome, setVm, renderViewbar });

  // ---------- Prüfregeln ----------
  function checks() {
    const out = [];
    const walk = (list, path, parent) => {
      const seen = new Map();
      for (const n of list) {
        const p = path.concat(n.name.de || "(ohne Namen)");
        const add = (sev, text) => out.push({ sev, text, id: n.id, where: p.join(" › ") });
        const name = (n.name.de || "").trim();
        if (!name) add("err", "Name fehlt");
        if (/\[\s*\d+\s*\.\.\s*[\d*n]+\s*\]/.test(name)) add("warn", "Kardinalität im Namen – wird automatisch angehängt, bitte aus dem Namen entfernen");
        if (/\s{2,}|^\s|\s$/.test(n.name.de || "")) add("warn", "Leerzeichen am Anfang/Ende oder doppelt");
        if (!(n.desc.de || "").trim()) add("info", "Beschreibung fehlt (MCG: jede Gruppe und jedes Element beschreiben)");
        if (!cardKnown(n)) add("warn", "Kardinalität unbekannt – stand in ART-DECOR® nicht im Namen");
        else if (n.max !== "*" && +n.max < +n.min) add("err", `Kardinalität ${card(n)}: Maximum kleiner als Minimum`);
        if (state.REF) {
          const rs = app.refState(n);
          if (rs && rs.st === "fehlerhaft") add("warn", `${app.refP()}-Zuordnung „${rs.key}“ nicht im geladenen Referenzmodell`);
          else if (rs && rs.r && app.OVERLAP[rs.stored] && rs.stored !== rs.sug) add("info", `Overlap „${rs.stored}“ – nach Struktur ergibt sich „${rs.sug}“`);
          if (rs && rs.r && (n.name.de || "").trim() && n.name.de === n.name.en) add("info", "Name noch englisch (aus der Vorlage) – deutschen Namen ergänzen");
          if (rs && rs.r) app.bindingIssues(n, rs.r).forEach((t) => add("info", t));
          if (rs && rs.r && rs.r.obl && rs.r.obl.prod === "SHALL") {
            if (!n.obl || C.OBL_RANK[n.obl.prod] < 3)
              add("info", `EU: Erzeuger muss befüllen (SHALL) – eigene Obligation ${n.obl && n.obl.prod ? "schwächer (" + n.obl.prod + ")" : "fehlt"}`);
            if (n.conf === "O") add("info", "EU verlangt Befüllbarkeit (SHALL) – eigenes Element optional (O)");
          }
        }
        if (n.conf === "C" && !condSentence(n)) add("warn", "Bedingt (C) ohne Bedingung – rechts unter „Bedingung“ festlegen");
        if (n.obl && C.oblEmpty(n.obl)) add("info", "Obligation ohne Angabe – rechts unter „Vorgaben“ festlegen");
        if (n.cs) {
          if (!n.cs.length) add("info", "Codesysteme ohne Angabe – rechts unter „Vorgaben“ festlegen");
          n.cs.forEach((x) => {
            if (!csValid(x)) add("warn", `Codesystem „${x}“ ist keine gültige OID oder URL`);
          });
          if (n.vs && n.vs.mode === "new") {
            const own = new Set(n.vs.includes.concat(n.vs.concepts.map((c) => c.system)));
            const miss = n.cs.filter((x) => !own.has(x));
            if (miss.length) add("info", `Vorgesehene(s) Codesystem(e) ${miss.map(csName).join(", ")} nicht im ValueSet`);
          }
        }
        if (n.conf === "C" && n.condition && n.condition.rules.some((r) => r.ref && !find(r.ref))) add("warn", "Bedingung verweist auf ein gelöschtes Element");
        if (n.type === "group" && n.choice) {
          const k = n.children.length;
          if (k < 2) add("warn", "Auswahl mit weniger als zwei Optionen");
          if (n.min != null && +n.min > k) add("err", `Auswahl verlangt mindestens ${n.min} Option(en), enthält aber nur ${k}`);
          n.children.filter((c) => +c.min > 0).forEach((c) => add("warn", `Option „${c.name.de}“: in einer Auswahl sollte das Minimum 0 sein`));
          if (!/Auswahl$/i.test(name)) add("info", "Auswahlgruppen heißen in ART-DECOR® „…-Auswahl“ – nur so wird die Auswahl beim Laden wieder erkannt");
        }
        if (n.type === "group" && n.slicing)
          C.slicingIssues(n).forEach((i) => {
            const c = i.id === n.id ? null : n.children.find((x) => x.id === i.id);
            out.push({ sev: i.sev, text: i.text, id: i.id, where: (c ? p.concat(c.name.de || "(ohne Namen)") : p).join(" › ") });
          });
        if (n.slice && !(parent && parent.slicing)) add("info", "Slice-Angaben außerhalb einer Slice-Gruppe – werden nicht verwendet");
        if (n.conf === "M" && +n.min < 1) add("err", "Pflicht (M) verlangt Minimum ≥ 1");
        if (n.conf === "NP" && (+n.min > 0 || n.max === "*" || +n.max > 0)) add("err", "nicht erlaubt (NP) verlangt Kardinalität 0..0");
        if (n.type === "group" && !n.children.length) add("info", "Gruppe ohne Inhalt");
        if (n.type === "item") {
          if (!n.dtype) add("err", "Datentyp fehlt – Element anklicken und Typ wählen");
          if (n.vs && !CODED.has(n.dtype)) add("err", "ValueSet nur bei kodierten Elementen (Kode, Ordinal)");
          if (n.vs && n.vs.mode === "ref" && !n.vs.ref.trim()) add("warn", "ValueSet-Verweis fehlt (OID oder URL)");
          if (n.vs && n.vs.mode === "new") {
            const v = n.vs,
              seenC = new Set();
            if (!v.displayName.de.trim()) add("warn", "ValueSet ohne Namen");
            if (!v.concepts.length && !v.includes.length) add("warn", "ValueSet ohne Konzepte");
            if (v.note) add("info", "ValueSet: " + v.note);
            v.includes.forEach((x) => {
              if (!csValid(x)) add("warn", `ValueSet: eingeschlossenes Codesystem „${x}“ ist keine gültige OID oder URL`);
            });
            v.concepts.forEach((c, i) => {
              if (!c.code || !c.system) add("warn", `ValueSet-Konzept ${i + 1}: Code und Codesystem angeben`);
              else if (!csValid(c.system)) add("warn", `ValueSet-Konzept ${i + 1}: Codesystem ist keine gültige OID oder URL`);
              const k = c.system + "|" + c.code;
              if (c.code && seenC.has(k)) add("warn", `ValueSet: Code „${c.code}“ doppelt`);
              seenC.add(k);
              if (c.code && !c.display) add("info", `ValueSet: Anzeigename für „${c.code}“ fehlt`);
            });
          }
          if (CODED.has(n.dtype) && !n.vs && !n.fixed) add("warn", "Kodiertes Element ohne ValueSet oder festen Wert");
          if (n.fixed && CODED.has(n.dtype) && (!n.fixed.code || !n.fixed.system)) add("err", "Fester Wert: Code und Codesystem angeben");
          else if (n.fixed && CODED.has(n.dtype) && !csValid(n.fixed.system)) add("warn", "Fester Wert: Codesystem ist keine gültige OID oder URL");
          if (n.fixed && n.dtype && !CODED.has(n.dtype) && !n.fixed.value) add("err", "Fester Wert ist leer");
          C.constraintIssues(n).forEach((x) => add(x.sev, "Wertangaben: " + x.text));
          app.mappingIssues(n).forEach((x) => add(x.sev, "Mapping: " + x.text));
        }
        n.ta.forEach((t, i) => {
          if (!t.code || !t.system) add("warn", `Terminologie-Assoziation ${i + 1}: Code und Codesystem angeben`);
          else if (!csValid(t.system)) add("warn", `Terminologie-Assoziation ${i + 1}: Codesystem ist keine gültige OID oder URL`);
        });
        if (n.fhir === "") add("info", "FHIR-Mapping noch leer");
        if (ui.lang === "en" && !(n.name.en || "").trim()) add("info", "englischer Name fehlt");
        const key = name.toLowerCase();
        if (key && seen.has(key)) add("warn", `Name doppelt auf dieser Ebene („${name}“)`);
        seen.set(key, true);
        if (n.children) walk(n.children, p, n);
      }
    };
    walk(state.model.nodes, []);
    return out;
  }
  function issueMap(cs) {
    const m = new Map();
    for (const c of cs)
      if (c.sev !== "info") {
        if (!m.has(c.id)) m.set(c.id, []);
        m.get(c.id).push(c);
      }
    return m;
  }

  // ---------- Darstellung ----------
  const main = $("#main"),
    canvas = $("#canvas"),
    pan = $("#pan"),
    stage = $("#stage"),
    popEl = $("#pop"),
    listpane = $("#listpane"),
    treeEl = $("#tree"),
    props = $("#props");
  function render() {
    guard(renderNow);
  }
  function renderNow() {
    state.DIFF = computeDiff();
    app.buildRefMap();
    state.provCache = new Map();
    for (const id of [...state.multi]) if (!find(id)) state.multi.delete(id);
    if (state.multi.size < 2) state.multi.clear();
    const cs = checks();
    renderChrome();
    app.renderCanvas(cs);
    app.renderList(cs);
    app.renderRef();
    app.renderProps();
    app.renderChecks(cs);
    app.renderPop();
  }
  // beim Tippen in den Eigenschaften: alles außer den Eingabefeldern aktualisieren – höchstens einmal je Bildschirmbild
  let lightPending = false;
  function renderLight() {
    if (lightPending) return;
    lightPending = true;
    requestAnimationFrame(() => {
      lightPending = false;
      renderLightNow();
    });
  }
  function renderLightNow() {
    guard(renderLightRaw);
  }
  function renderLightRaw() {
    state.DIFF = computeDiff();
    app.buildRefMap();
    state.provCache = new Map();
    const cs = checks();
    renderChrome();
    app.renderCanvas(cs);
    app.renderList(cs);
    app.renderRef();
    app.renderChecks(cs);
    app.renderPop();
    const s = state.sel && find(state.sel);
    const t = $("#props-title");
    if (t) t.textContent = s ? s.node.name.de || "(ohne Namen)" : "Modell";
    const pv = $("#props-preview b");
    if (pv && s) pv.textContent = fullName(s.node, "de");
    const cpv = $("#c-preview");
    if (cpv && s) cpv.textContent = app.constraintPreview(s.node);
    const cp = $("#cond-preview");
    if (cp && s) cp.textContent = condSentence(s.node) || "(noch keine Bedingung)";
    const ps = $("#props-shape");
    if (ps && s) {
      const ns = shapeOf(s.node);
      ns.id = "props-shape";
      ps.replaceWith(ns);
    }
  }
  function renderChrome() {
    $("#model-name").textContent = state.model.name[ui.lang] || state.model.name.de || "Neues Modell";
    $("#lang-de").setAttribute("aria-pressed", ui.lang === "de");
    $("#lang-en").setAttribute("aria-pressed", ui.lang === "en");
    $("#list-btn").setAttribute("aria-pressed", ui.list && ui.leftTab === "list");
    $("#ref-btn").setAttribute("aria-pressed", ui.list && ui.leftTab === "ref");
    $("#lp-list").setAttribute("aria-pressed", ui.leftTab === "list");
    $("#lp-ref").setAttribute("aria-pressed", ui.leftTab === "ref");
    treeEl.hidden = ui.leftTab !== "list";
    $("#refpane").hidden = ui.leftTab !== "ref";
    app.syncMenus();
    const sc = $("#src-chip");
    sc.hidden = !state.baseline && !state.compare;
    if (state.compare) {
      const k = state.DIFF ? state.DIFF.counts : { added: 0, changed: 0, moved: 0, removed: 0 },
        n = k.added + k.changed + k.moved + k.removed;
      sc.textContent = `Vergleich: ${state.compare.label} · ${n} Änderung${n === 1 ? "" : "en"}`;
      sc.title = "Anklicken: Änderungen anzeigen – unten „Vergleich beenden“";
    } else if (state.baseline) {
      const k = state.DIFF ? state.DIFF.counts : { added: 0, changed: 0, moved: 0, removed: 0 },
        n = k.added + k.changed + k.moved + k.removed;
      sc.textContent = `ART-DECOR®-Stand · ${n} Änderung${n === 1 ? "" : "en"}`;
      sc.title =
        `Geladen am ${new Date(state.baseline.geladenAm).toLocaleString("de-DE")}` +
        (state.baseline.quelle && state.baseline.quelle.projekt ? ` aus Projekt ${state.baseline.quelle.projekt}` : "") +
        " – anklicken: Änderungen anzeigen";
    }
    $("#undo").disabled = !state.hist.length;
    $("#redo").disabled = !state.fut.length;
    $("#legend").hidden = !ui.legend;
    $("#z-leg").setAttribute("aria-pressed", ui.legend);
    listpane.hidden = !ui.list;
    $("#split-l").hidden = !ui.list;
    props.hidden = !ui.propsOpen;
    $("#split-r").hidden = !ui.propsOpen;
    $("#props-open").hidden = ui.propsOpen || ui.focus;
    main.style.setProperty("--lw", ui.listWidth + "px");
    main.style.setProperty("--pw", ui.propsWidth + "px");
    const root = $("#app");
    root.classList.toggle("focus", !!ui.focus);
    $("#focus-exit").hidden = !ui.focus;
    VMODES.forEach(([k]) => root.classList.toggle("vm-" + k, vmode() === k));
    $$(".legend [data-vm]").forEach((g) => {
      g.hidden = !g.dataset.vm.split(" ").includes(vmode());
    });
    $("#app").classList.toggle("checks-open", !!ui.checksOpen);
  }

  // ---------- Ansichten: welche Markierungen die Fläche zeigt ----------
  const VMODES = [
    ["structure", "Struktur"],
    ["terminology", "Terminologie"],
    ["checks", "Prüfung"],
    ["changes", "Änderungen"],
    ["reference", "Referenz-Abgleich"],
    ["provenance", "Herkunft"],
  ];
  const vmode = () => ((ui.viewMode === "changes" && !state.DIFF) || (ui.viewMode === "reference" && !state.REF) ? "structure" : ui.viewMode);
  function setVm(k) {
    if (k === "changes" && !state.DIFF)
      return toast("Keine Änderungen zum Anzeigen – erst einen Datensatz aus ART-DECOR® laden oder mit einer Version vergleichen.");
    if (k === "reference" && !state.REF) return toast("Erst ein Referenzmodell laden (Datei › Referenzmodell laden).");
    ui.viewMode = k;
    save();
    render();
  }
  function renderViewbar(cs) {
    const vb = $("#viewbar");
    vb.replaceChildren();
    const nIss = cs.filter((c) => c.sev !== "info").length,
      nDf = state.DIFF ? state.DIFF.res.size + state.DIFF.removed.length : 0;
    VMODES.forEach(([k, l], i) => {
      const b = el("button", "vb-b", l);
      b.setAttribute("aria-pressed", vmode() === k);
      b.title = `${l} (Alt+${i + 1})`;
      if ((k === "changes" && !state.DIFF) || (k === "reference" && !state.REF)) b.disabled = true;
      const badge = k === "checks" ? nIss : k === "changes" ? nDf : 0;
      if (badge) b.append(el("span", "vb-n" + (k === "checks" ? " warn" : ""), String(badge)));
      b.addEventListener("click", () => setVm(k));
      vb.append(b);
    });
    // Herkunft: Zähler je Quelle und Zustand – anklicken hebt nur diese Gruppe hervor
    if (vmode() === "provenance") {
      const cnt = new Map();
      allNodes(state.model.nodes).forEach((n) => {
        const g = provGroup(provenanceOf(n));
        cnt.set(g, (cnt.get(g) || 0) + 1);
      });
      const order = ["reference", "artdecor", "inherited", "block"].flatMap((a) => [a + ":same", a + ":changed"]).concat("own");
      if (ui.provFilter && !cnt.has(ui.provFilter)) ui.provFilter = "";
      const box = el("div", "vb-prov");
      order
        .filter((g) => cnt.has(g))
        .forEach((g) => {
          const [a, st] = g.split(":"),
            c = el("button", "prov-chip " + (a === "own" ? "prov-own" : `prov-${a} prov-${st}`));
          c.append(
            el("span", "prov-swatch"),
            el("span", null, a === "own" ? "eigen" : `${PROV_KINDS[a].k} ${st === "same" ? "1:1" : "verändert"}`),
            el("b", null, String(cnt.get(g))),
          );
          c.title =
            a === "own"
              ? "eigene Elemente (ohne Quelle)"
              : `${PROV_KINDS[a].label}: ${st === "same" ? "fachlich unverändert übernommen" : "aus der Quelle, aber verändert"}`;
          c.setAttribute("aria-pressed", ui.provFilter === g);
          c.addEventListener("click", () => {
            ui.provFilter = ui.provFilter === g ? "" : g;
            save();
            render();
          });
          box.append(c);
        });
      vb.append(box);
    }
  }

  Object.assign(app, { main, canvas, pan, stage, popEl, listpane, treeEl, props, VMODES, vmode });
})(ADM.app);
