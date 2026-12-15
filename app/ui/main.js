/* AD-Mod – Start
   Startzustand, Zugang für Tests (ADM.debug), Start. */
(function (app) {
  "use strict";
  const state = app.state;
  const {
    $,
    clamp,
    openSet,
    seed,
    loadModel,
    LS,
    LEGACY_KEYS,
    lsGet,
    ui,
    LSB,
    LSO,
    mergeUi,
    adoptOpen,
    baselineFrom,
    find,
    persist,
    backupNow,
    loadFromStore,
    showRecovery,
    undo,
    redo,
    ownProvenance,
    render,
    renderLightNow,
    nodeEls,
    loadRefFiles,
    refKids,
    refTop,
    refByKey,
    adoptRef,
    setMapping,
    exportData,
    exportGate,
    loadModelFile,
    loadArtDecorFile,
    applyTheme,
    startCompare,
    endCompare,
    restoreVersion,
    renderVersions,
    saveVersion,
    openDocDialog,
    openFhirDialog,
    openDecorDialog,
    enterReadOnly,
  } = app;

  let hadState = false; // schon ein gespeicherter Stand vorhanden (für den Willkommensdialog)
  (function startState() {
    let raw, rawB;
    try {
      raw = lsGet(LS, LEGACY_KEYS.state);
      hadState = raw != null;
      rawB = lsGet(LSB, LEGACY_KEYS.basis);
    } catch (e) {
      raw = null;
    }
    try {
      state.knownAt = +(JSON.parse(lsGet(LSO, LEGACY_KEYS.owner) || "null") || {}).savedAt || 0;
    } catch (e) {
      state.knownAt = 0;
    }
    if (!raw) return;
    try {
      const s = JSON.parse(raw),
        b = rawB ? JSON.parse(rawB) : null;
      const r = ADM.schema.modelFile({ model: s && s.model, basis: b });
      if (!r.ok) {
        state.blocked = { where: "Browser-Speicher", errors: r.errors, raw };
        return;
      }
      state.model = loadModel(r.model);
      state.baseline = baselineFrom(r.basis);
      mergeUi(s.ui);
      adoptOpen(r, ui);
      state.knownAt = Math.max(state.knownAt, +s.savedAt || 0);
    } catch (e) {
      state.blocked = { where: "Browser-Speicher", errors: [{ where: "Datei", text: e.message }], raw };
      state.model = null;
      state.baseline = null;
    }
  })();
  if (!state.model) state.model = seed();
  ui.zoom = clamp(+ui.zoom || 1, 0.3, 2);

  // Zugang für Tests und Fehlersuche (Browser-Konsole): ADM.debug
  ADM.debug = {
    ref: { loadRefFiles, refByKey, refTop, refKids, adoptRef, setMapping, get: () => state.REF },
    reset: () => {
      localStorage.removeItem(LS);
      location.reload();
    },
    model: () => state.model,
    ui,
    render,
    renderLightNow,
    domNodes: () => nodeEls.size,
    saveVersion,
    backupNow,
    renderVersions,
    startCompare,
    endCompare,
    openDocDialog,
    openFhirDialog,
    openDecorDialog,
    exportData,
    isOpen: (id) => openSet.has(id),
    setOpen: (id, v) => {
      if (v) openSet.add(id);
      else openSet.delete(id);
    },
    provenanceOf: (id) => {
      const f = find(id);
      return f ? ownProvenance(f.node) : null;
    },
    get compare() {
      return state.compare;
    },
    get baseline() {
      return state.baseline;
    },
    undo,
    redo,
    exportGate,
    loadModelFile,
    loadArtDecorFile,
    restoreVersion,
    enterReadOnly,
    get readOnly() {
      return state.readOnly;
    },
    get blocked() {
      return state.blocked;
    },
    persist,
    saveStat: () => state.saveStat,
  };
  $("#app-ver").textContent = ADM.VERSION;
  applyTheme();
  render();
  loadFromStore().then((inDb) => {
    if (state.blocked) return showRecovery();
    app.maybeWelcome(hadState || inDb);
  });
})(ADM.app);
