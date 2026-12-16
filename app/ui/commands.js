/* AD-Mod – Befehle
   Eine Liste aller Befehle: Menü, Befehlspalette und Tastenhilfe beziehen Bezeichnung, Gruppe, Tastenkürzel,
   Verfügbarkeit und Häkchen von hier. Die Tastenkürzel selbst wertet die Tastaturbedienung aus (keyboard.js, exports.js). */
(function (app) {
  "use strict";
  const { allNodes } = ADM.core;
  const state = app.state;
  const {
    $,
    $$,
    el,
    G,
    I,
    ui,
    save,
    undo,
    redo,
    checks,
    render,
    renderChrome,
    VMODES,
    vmode,
    setVm,
    startRename,
    selList,
    topSel,
    reveal,
    zoomCenter,
    fit,
    insertNear,
    duplicate,
    remove,
    removeMany,
    duplicateMany,
    groupMany,
    selectAll,
    pasteNodes,
    saveAsBlock,
    refFile,
    openRef,
    toggleFocus,
    setList,
    toggleChecks,
    cardInName,
    fixCardNames,
    toggleTheme,
    loadSample,
    newModel,
    resetDraft,
    endCompare,
    openVersions,
    saveVersion,
    openDocDialog,
    openFhirDialog,
    openDecorDialog,
    openKeys,
    openWelcome,
    showAbout,
    setOpenAll,
    openCmd,
    toast,
  } = app;
  Object.assign(app, { commandById, runCommand, commandLabel, syncMenus });

  function firstIssue() {
    const c = checks()
      .filter((x) => x.sev !== "info")
      .sort((a, b) => (a.sev === "err" ? 0 : 1) - (b.sev === "err" ? 0 : 1))[0];
    if (c) reveal(c.id);
    else toast("Keine Fehler oder Warnungen");
  }
  const toggleUi = (key, after) => () => {
    ui[key] = !ui[key];
    if (after) after();
    save();
    render();
  };
  const hasSel = () => selList().length > 0;

  /**
   * Befehl: id, label (Text oder Funktion), group, kbd (Anzeige), kw (Suchwörter), when (verfügbar?), checked (Häkchen im Menü), run.
   * radio: Häkchen als Punkt (eine aus mehreren, z. B. Ansichten).
   */
  const COMMANDS = [
    // ---------- Datei ----------
    { id: "new", group: "Datei", label: "Neues leeres Modell", run: () => newModel() },
    { id: "sample", group: "Datei", label: "Beispielmodell laden", run: () => loadSample() },
    { id: "load", group: "Datei", label: "Modelldatei laden …", run: () => $("#load-btn").click() },
    { id: "save", group: "Datei", label: "Modell als Datei speichern", run: () => $("#save-btn").click() },
    { id: "load-ad", group: "Datei", label: "Datensatz aus ART-DECOR® laden …", kw: "import werkzeug", run: () => $("#load-file").click() },
    { id: "catalog-load", group: "Datei", label: "Mapping-Katalog laden …", kw: "xbdt katalog feldkennungen mapping", run: () => app.pickCatalogFile() },
    { id: "ref-load", group: "Datei", label: "Referenzmodell laden (FHIR-Paket) …", kw: "eu ehds logical model vorlage package", run: () => refFile.click() },
    { id: "version-save", group: "Datei", label: "Version speichern …", kw: "sichern stand", run: () => saveVersion() },
    { id: "versions", group: "Datei", label: "Versionen und Sicherungen …", kw: "wiederherstellen vergleichen backup", run: () => openVersions() },
    { id: "export", group: "Datei", label: "Export für ART-DECOR® …", kw: "import werkzeug übergabe", run: () => $("#export-btn").click() },
    { id: "doc", group: "Datei", label: "Dokumentation erzeugen (HTML/PDF) …", kw: "drucken pdf übersicht", run: () => openDocDialog() },
    { id: "fhir", group: "Datei", label: "Als FHIR Logical Model exportieren …", kw: "structuredefinition fhir logical export", run: () => openFhirDialog() },
    { id: "decor", group: "Datei", label: "Als ART-DECOR®-XML exportieren …", kw: "decor xml dataset datensatz export", run: () => openDecorDialog() },
    { id: "reset", group: "Datei", label: "Auf Grundeinstellungen zurücksetzen …", kw: "zurücksetzen reset", run: () => resetDraft() },
    // ---------- Bearbeiten ----------
    {
      id: "add-group",
      group: "Bearbeiten",
      label: "Neue Gruppe einfügen",
      kw: "hinzufügen anlegen",
      run: () => insertNear(G("Neue Gruppe", 0, 1, [], { open: true })),
    },
    { id: "add-item", group: "Bearbeiten", label: "Neues Element einfügen", kw: "hinzufügen anlegen", run: () => insertNear(I("Neues Element", null, 0, 1)) },
    { id: "rename", group: "Bearbeiten", label: "Umbenennen", kbd: "F2", when: () => !!state.sel, run: () => startRename(state.sel, "canvas") },
    {
      id: "duplicate",
      group: "Bearbeiten",
      label: "Duplizieren",
      kbd: "Strg+D",
      when: hasSel,
      run: () => (state.multi.size > 1 ? duplicateMany(topSel()) : duplicate(state.sel)),
    },
    {
      id: "delete",
      group: "Bearbeiten",
      label: "Löschen",
      kbd: "Entf",
      when: hasSel,
      run: () => (state.multi.size > 1 ? removeMany(topSel()) : remove(state.sel)),
    },
    { id: "group-many", group: "Bearbeiten", label: "In neue Gruppe zusammenfassen", when: () => state.multi.size > 1, run: () => groupMany(topSel()) },
    {
      id: "save-block",
      group: "Bearbeiten",
      label: "Als Baustein speichern",
      when: () => !!state.sel && state.multi.size < 2,
      run: () => saveAsBlock(state.sel),
    },
    {
      id: "paste",
      group: "Bearbeiten",
      label: "Einfügen (zuletzt kopiert)",
      kbd: "Strg+V",
      when: () => !!state.internalClip,
      run: () => pasteNodes(state.internalClip.nodes, ""),
    },
    { id: "undo", group: "Bearbeiten", label: "Rückgängig", kbd: "Strg+Z", run: () => undo() },
    { id: "redo", group: "Bearbeiten", label: "Wiederholen", kbd: "Strg+Y", run: () => redo() },
    { id: "select-all", group: "Bearbeiten", label: "Alles auswählen (sichtbar)", kbd: "Strg+A", run: () => selectAll() },
    {
      id: "deselect",
      group: "Bearbeiten",
      label: "Auswahl aufheben",
      kbd: "Esc",
      when: () => state.multi.size > 1 || !!state.sel,
      run: () => {
        state.multi.clear();
        state.sel = null;
        state.pop = null;
        render();
      },
    },
    // ---------- Ansicht ----------
    ...VMODES.map(([k, l], i) => ({
      id: "vm-" + k,
      group: "Ansicht",
      label: l,
      paletteLabel: "Ansicht: " + l,
      kbd: "Alt+" + (i + 1),
      radio: true,
      checked: () => vmode() === k,
      run: () => setVm(k),
    })),
    {
      id: "list",
      group: "Ansicht",
      label: "Liste links",
      checked: () => ui.list && ui.leftTab === "list",
      run: () => setList(!(ui.list && ui.leftTab === "list")),
    },
    {
      id: "refpane",
      group: "Ansicht",
      label: "Referenzmodell links",
      kw: "eu ehds vorlage",
      checked: () => ui.list && ui.leftTab === "ref",
      run: () => {
        if (ui.list && ui.leftTab === "ref") {
          ui.list = false;
          save();
          render();
        } else openRef();
      },
    },
    { id: "props", group: "Ansicht", label: "Eigenschaften rechts", checked: () => ui.propsOpen, run: toggleUi("propsOpen") },
    { id: "focus", group: "Ansicht", label: "Nur Fläche (Fokus)", kbd: "Strg+.", checked: () => !!ui.focus, run: () => toggleFocus() },
    { id: "expand", group: "Ansicht", label: "Alles aufklappen", run: () => setOpenAll(true) },
    { id: "collapse", group: "Ansicht", label: "Alles einklappen", run: () => setOpenAll(false) },
    { id: "fit", group: "Ansicht", label: "Alles einpassen", kw: "zoom", run: () => fit() },
    { id: "zoom-100", group: "Ansicht", label: "Zoom 100 %", kw: "zoom", run: () => zoomCenter(1 / ui.zoom) },
    {
      id: "quick",
      group: "Ansicht",
      label: "Schnellmenü beim Anklicken",
      checked: () => !!ui.quick,
      run: toggleUi("quick", () => {
        if (!ui.quick) state.pop = null; // beim Ausschalten Schnellmenü schließen
      }),
    },
    {
      id: "legend",
      group: "Ansicht",
      label: "Legende: Formen und Farben",
      kw: "formen farben",
      checked: () => !!ui.legend,
      run: () => {
        ui.legend = !ui.legend;
        save();
        renderChrome();
      },
    },
    { id: "theme", group: "Ansicht", label: "Hell / Dunkel umschalten", kw: "theme dunkelmodus dark mode", run: () => toggleTheme() },
    {
      id: "lang",
      group: "Ansicht",
      label: () => (ui.lang === "de" ? "Namen auf Englisch anzeigen" : "Namen auf Deutsch anzeigen"),
      kw: "sprache englisch deutsch",
      run: () => {
        ui.lang = ui.lang === "de" ? "en" : "de";
        save();
        render();
      },
    },
    // ---------- Prüfung ----------
    { id: "next-issue", group: "Prüfung", label: "Zum nächsten Fehler / zur nächsten Warnung", run: firstIssue },
    { id: "checks", group: "Prüfung", label: "Prüfleiste", checked: () => !!ui.checksOpen, run: () => toggleChecks() },
    {
      id: "show-diff",
      group: "Prüfung",
      label: "Änderungen gegenüber ART-DECOR® anzeigen",
      kw: "diff vergleich",
      when: () => !!state.baseline,
      run: () => {
        ui.footTab = "diff";
        ui.checksOpen = true;
        save();
        render();
      },
    },
    { id: "map-coverage", group: "Prüfung", label: "Mapping-Abdeckung (xBDT) …", kw: "xbdt mapping abdeckung fehlend", run: () => app.openCoverage("xBDT") },
    { id: "end-compare", group: "Prüfung", label: "Vergleich mit Version beenden", when: () => !!state.compare, run: () => endCompare() },
    {
      id: "fix-card-names",
      group: "Prüfung",
      label: "Kardinalität aus den Namen entfernen",
      kw: "name kardinalität korrigieren",
      when: () => allNodes(state.model.nodes).some(cardInName),
      run: () => fixCardNames(),
    },
    // ---------- Hilfe ----------
    { id: "cmdk", group: "Hilfe", label: "Befehlspalette", kbd: "Strg+K", run: () => openCmd() },
    { id: "welcome", group: "Hilfe", label: "Willkommen und erste Schritte", kw: "einführung hilfe start", run: () => openWelcome() },
    { id: "keys", group: "Hilfe", label: "Tastenkürzel …", run: () => openKeys() },
    { id: "about", group: "Hilfe", label: "Über AD-Mod", kw: "version changelog lizenz", run: () => showAbout() },
  ];
  app.COMMANDS = COMMANDS;
  const BY_ID = new Map(COMMANDS.map((c) => [c.id, c]));
  function commandById(id) {
    return BY_ID.get(id) || null;
  }
  function commandLabel(c, where) {
    const l = (where === "palette" && c.paletteLabel) || c.label;
    return typeof l === "function" ? l() : l;
  }
  function runCommand(id) {
    const c = commandById(id);
    if (!c) throw new Error("Unbekannter Befehl: " + id);
    if (c.when && !c.when()) return false;
    c.run();
    return true;
  }

  // ---------- Menü aus der Befehlsliste füllen ----------
  // Menüpunkte im HTML geben nur Reihenfolge und Gruppierung vor: <button class="mi" data-cmd="…">; ein vorhandenes
  // <span class="kbd"> (z. B. die Versionsnummer bei „Über AD-Mod“) bleibt erhalten.
  function fillMenus() {
    $$(".mi[data-cmd]").forEach((b) => {
      const c = commandById(b.dataset.cmd);
      if (!c) throw new Error("Menüpunkt ohne Befehl: " + b.dataset.cmd);
      const keep = b.querySelector(".kbd[id]");
      b.replaceChildren();
      if (c.checked) b.append(el("span", "ck" + (c.radio ? " radio" : "")));
      b.append(el("span", "mi-l", commandLabel(c, "menu")));
      if (keep) b.append(keep);
      else if (c.kbd) b.append(el("span", "kbd", c.kbd));
    });
  }
  function syncMenus() {
    $$(".mi[data-cmd]").forEach((b) => {
      const c = commandById(b.dataset.cmd);
      if (!c) return;
      if (c.checked) {
        const on = !!c.checked();
        b.querySelector(".ck").textContent = on ? (c.radio ? "●" : "✓") : "";
        b.setAttribute(c.radio ? "aria-checked" : "aria-pressed", String(on));
      }
      if (typeof c.label === "function") b.querySelector(".mi-l").textContent = commandLabel(c, "menu");
      b.disabled = !!(c.when && !c.when());
    });
  }
  fillMenus();
  $$(".menu-dd").forEach((mdd) =>
    mdd.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cmd]");
      if (!b) return;
      app.closeMenus();
      runCommand(b.dataset.cmd);
    }),
  );

  // ---------- Tastenhilfe: Abschnitt „Befehle“ aus der Liste ----------
  function fillKeys() {
    const host = $("#keys-cmds");
    if (!host) return;
    host.replaceChildren();
    COMMANDS.filter((c) => c.kbd).forEach((c) => {
      const tr = el("tr");
      tr.append(el("td", null, c.kbd), el("td", null, commandLabel(c, "palette")));
      host.append(tr);
    });
  }
  fillKeys();
})(ADM.app);
