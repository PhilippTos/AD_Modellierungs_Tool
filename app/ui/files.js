/* AD-Mod – Dateien
   Export, Speichern, Laden. */
(function (app) {
  "use strict";
  const C = ADM.core;
  const { CODED, csName, allNodes, fullName, vsTechName } = ADM.core;
  const state = app.state;
  const {
    $,
    el,
    loadModel,
    ui,
    adoptOpen,
    openTopLevel,
    baselineFrom,
    find,
    condSentence,
    composedDesc,
    backupNow,
    change,
    replaceAll,
    undo,
    computeAdDiff,
    fromArtDecor,
    checks,
    reveal,
    fit,
    download,
    checkbox,
    TOOL,
    UNDO_NOTE,
    ask,
    problems,
    toast,
    openDialog,
  } = app;
  Object.assign(app, { exportData, fixCardNames, exportGate, loadModelFile, loadArtDecorFile });

  // ---------- Export (Übergabe an das Import-Werkzeug), Speichern, Laden ----------
  // Austauschformat mit dem Import-Werkzeug unverändert: Bedingungs-Operatoren deutsch
  const EXCHANGE_OP = { present: "da", absent: "fehlt", equals: "wert" };
  const EXCHANGE_KIND = { changed: "geaendert", moved: "verschoben" };
  function exportData() {
    const AD = computeAdDiff();
    const strip = (n) => {
      const df = AD ? AD.res.get(n.id) : null;
      const o = {
        type: n.type,
        ad: n.ad || null,
        aenderung: !AD
          ? { art: "neu", felder: [] }
          : df
            ? { art: EXCHANGE_KIND[df.kind], felder: df.fields, verschoben: !!df.moved }
            : { art: "unveraendert", felder: [] },
        name: { de: fullName(n, "de"), en: n.name.en ? fullName(n, "en") : "" },
        nameOhneKardinalitaet: { de: (n.name.de || "").trim(), en: (n.name.en || "").trim() },
        desc: { de: composedDesc(n, "de"), en: composedDesc(n, "en") },
        min: n.min,
        max: n.max,
        conformance: n.conf,
        status: n.status,
        properties: [],
      };
      if (n.type === "group") o.auswahl = !!n.choice;
      if (n.conf === "C" && n.condition)
        o.bedingung = {
          satz: condSentence(n),
          sonst: n.condition.otherwise,
          text: n.condition.text,
          regeln: n.condition.rules
            .filter((r) => r.ref)
            .map((r) => {
              const f = find(r.ref);
              return { bezug: f ? f.node.name.de : null, bezugAd: f && f.node.ad ? f.node.ad.id : null, op: EXCHANGE_OP[r.op], wert: r.value, dann: r.then };
            }),
        };
      if (n.fhir) o.properties.push({ name: "FHIR-Mapping-1", value: n.fhir });
      o.properties.push(...n.props.filter((p) => p.name && p.value && !C.OBL_PROP_RE.test(p.name)));
      const ob = C.oblProp(n);
      if (ob) o.properties.push(ob);
      if (n.cs && n.cs.length) o.codesysteme = n.cs.map((x) => ({ codeSystem: x, codeSystemName: csName(x) }));
      if (n.type === "item") {
        o.valueDomain = { type: n.dtype };
        const ps = ADM.decorExport.propertiesOf(Object.assign({}, n, { fixed: null }));
        if (ps.length) o.valueDomain.properties = ps;
        if (n.vs) {
          const v = n.vs;
          o.valueDomain.valueSet =
            v.mode === "ref"
              ? { ref: v.ref, strength: v.strength }
              : {
                  name: vsTechName(v),
                  displayName: v.displayName,
                  desc: v.desc,
                  statusCode: v.status,
                  versionLabel: v.version,
                  strength: v.strength,
                  concepts: v.concepts.map((c) => ({
                    code: c.code,
                    codeSystem: c.system,
                    codeSystemName: csName(c.system),
                    displayName: c.display,
                    type: c.type,
                  })),
                  include: v.includes.map((x) => ({ codeSystem: x, codeSystemName: csName(x) })),
                };
        }
        if (n.fixed)
          o.valueDomain.fixedValue = CODED.has(n.dtype)
            ? { code: n.fixed.code, codeSystem: n.fixed.system, codeSystemName: csName(n.fixed.system), displayName: n.fixed.display }
            : { value: n.fixed.value };
      }
      const ta = n.ta.filter((t) => t.code);
      if (ta.length)
        o.terminologyAssociations = ta.map((t) => ({ code: t.code, codeSystem: t.system, codeSystemName: csName(t.system), displayName: t.display }));
      if (n.children && n.children.length) o.children = n.children.map(strip);
      return o;
    };
    // ad-modell-1: neues Modell (lesbar für den vorhandene Import-Werkzeuge) · ad-modell-2: Änderungen zu einem geladenen ART-DECOR®-Stand
    return {
      format: state.baseline ? "ad-modell-2" : "ad-modell-1",
      werkzeug: TOOL,
      erstellt: new Date().toISOString(),
      modell: state.model.name,
      ziel: { projekt: state.model.target.project, datensatz: state.model.target.dataset },
      quelle: state.baseline ? state.baseline.quelle : null,
      basisGeladenAm: state.baseline ? state.baseline.geladenAm : null,
      zusammenfassung: AD ? AD.counts : null,
      entfernt: AD ? AD.removed.map((e) => ({ ad: e.node.ad, name: e.node.name.de, unterelemente: e.k - 1, ziel: "cancelled" })) : [],
      nodes: state.model.nodes.map(strip),
    };
  }
  const slug = () => (state.model.name.de || "modell").replace(/[^\wäöüÄÖÜß-]+/g, "_");
  // Qualitätsschranke vor dem Export: Fehler sperren, Warnungen und viele Löschungen brauchen eine ausdrückliche Bestätigung
  const cardInName = (n) => ADM.schema.CARD_IN_NAME.test(n.name.de || "") || ADM.schema.CARD_IN_NAME.test(n.name.en || "");
  function fixCardNames() {
    const hit = allNodes(state.model.nodes).filter(cardInName);
    if (!hit.length) return toast("Keine Kardinalität in den Namen");
    change(() =>
      allNodes(state.model.nodes)
        .filter(cardInName)
        .forEach((n) => {
          n.name.de = ADM.schema.stripCardFromName(n.name.de);
          n.name.en = ADM.schema.stripCardFromName(n.name.en);
        }),
    );
    toast(`Kardinalität aus ${hit.length} Namen entfernt – sie wird beim Export aus den Feldern angehängt`, "Rückgängig", undo);
  }
  function exportGate() {
    const cs = checks(),
      AD = computeAdDiff();
    const pl = AD
      ? ADM.schema.exportPlausibility(
          state.baseline.nodes,
          state.model.nodes,
          AD.removed.reduce((k, e) => k + e.k, 0),
        )
      : { errors: [], warnings: [], removedShare: 0 };
    const errs = cs.filter((c) => c.sev === "err"),
      warns = cs.filter((c) => c.sev === "warn");
    return {
      errs,
      warns,
      pl,
      cardNames: allNodes(state.model.nodes).filter(cardInName).length,
      massRemove: pl.removedShare > 0.2 && pl.warnings.some((w) => /cancelled/.test(w)),
    };
  }
  let gateAck = { warn: false, rm: false };
  function renderGate() {
    const g = exportGate(),
      box = $("#ex-gate"),
      save = $("#ex-save");
    box.replaceChildren();
    const issueList = (arr, max) => {
      const ul = el("ul", "gate-list");
      arr.slice(0, max).forEach((c) => {
        const li = el("li");
        if (c.id) {
          const a = el("button", "btn-link", c.where);
          a.type = "button";
          a.addEventListener("click", () => {
            dEx.close();
            reveal(c.id);
          });
          li.append(a, " – ", c.text);
        } else li.append(c.text || c);
        ul.append(li);
      });
      if (arr.length > max) ul.append(el("li", "more", `… und ${arr.length - max} weitere (unten in der Prüfleiste)`));
      return ul;
    };
    if (g.cardNames) {
      const r = el("div", "gate fix");
      r.append(el("span", null, `${g.cardNames} Name(n) enthalten schon eine Kardinalität wie „[0..1]“ – beim Export stünde sie doppelt.`));
      const b = el("button", "btn sm", "Kardinalität aus den Namen entfernen");
      b.type = "button";
      b.addEventListener("click", () => {
        fixCardNames();
        renderGate();
        refreshExportPreview();
      });
      r.append(b);
      box.append(r);
    }
    const blockers = g.errs.length + g.pl.errors.length;
    if (blockers) {
      const r = el("div", "gate err");
      r.append(
        el("b", null, `Export gesperrt: ${blockers} Fehler`),
        el("div", null, "Die Datei würde in ART-DECOR® ein fehlerhaftes Modell anlegen. Bitte zuerst beheben – ein Klick auf die Fundstelle springt hin."),
      );
      if (g.pl.errors.length)
        r.append(
          issueList(
            g.pl.errors.map((t) => ({ text: t })),
            3,
          ),
        );
      if (g.errs.length) r.append(issueList(g.errs, 6));
      box.append(r);
    }
    const warnTexts = g.pl.warnings.filter((w) => !/cancelled/.test(w));
    if (!blockers && (g.warns.length || warnTexts.length)) {
      const r = el("div", "gate warn");
      r.append(el("b", null, `${g.warns.length + warnTexts.length} Warnung(en)`));
      r.append(issueList(warnTexts.map((t) => ({ text: t })).concat(g.warns), 6));
      const c = checkbox("Ich habe die Warnungen geprüft und möchte trotzdem exportieren", gateAck.warn);
      c.c.addEventListener("change", () => {
        gateAck.warn = c.c.checked;
        renderGate();
      });
      r.append(c.l);
      box.append(r);
    }
    if (!blockers && g.massRemove) {
      const r = el("div", "gate err");
      r.append(
        el("b", null, "Viele Elemente würden gelöscht"),
        el("div", null, g.pl.warnings.find((w) => /cancelled/.test(w)) + ". Bitte prüfen, ob der Ausgangsstand zum Modell gehört."),
      );
      const c = checkbox("Ja, diese Elemente sollen auf „cancelled“ gesetzt werden", gateAck.rm);
      c.c.addEventListener("change", () => {
        gateAck.rm = c.c.checked;
        renderGate();
      });
      r.append(c.l);
      box.append(r);
    }
    const ok = !blockers && (gateAck.warn || !(g.warns.length || warnTexts.length)) && (gateAck.rm || !g.massRemove);
    save.disabled = !ok;
    save.textContent = blockers ? "Export gesperrt" : "Datei speichern";
    box.hidden = !box.childNodes.length;
    return { ok, g };
  }
  function refreshExportPreview() {
    const txt = JSON.stringify(exportData(), null, 1);
    $("#ex-json").textContent = txt.length > 5000 ? txt.slice(0, 5000) + "\n…" : txt;
  }
  const dEx = $("#dlg-export");
  $("#export-btn").addEventListener("click", () => {
    gateAck = { warn: false, rm: false };
    renderGate();
    const all = allNodes(state.model.nodes),
      cs = checks(),
      st = $("#ex-stats");
    st.replaceChildren();
    [
      ["Gruppen", all.filter((n) => n.type === "group").length],
      ["Elemente", all.filter((n) => n.type === "item").length],
      ["offene Fehler/Warnungen", cs.filter((c) => c.sev !== "info").length],
      ["ValueSets", all.filter((n) => n.vs).length],
      ["feste Werte", all.filter((n) => n.fixed).length],
      ["Assoziationen", all.reduce((k, n) => k + n.ta.length, 0)],
    ].forEach(([l, v]) => {
      const d = el("div");
      d.append(el("b", null, String(v)), l);
      st.append(d);
    });
    const AD = computeAdDiff(),
      dx = $("#ex-diff");
    dx.replaceChildren();
    dx.hidden = !AD;
    if (AD) {
      const k = AD.counts;
      dx.append(
        el("b", null, "Gegenüber dem ART-DECOR®-Stand vom " + new Date(state.baseline.geladenAm).toLocaleString("de-DE") + ": "),
        `${k.added} neu, ${k.changed} geändert, ${k.moved} verschoben, ${k.removed} entfernt (→ „cancelled“). Geschrieben werden nur diese Änderungen – Import mit einem dafür erweiterten Import-Werkzeug.`,
      );
    }
    refreshExportPreview();
    openDialog(dEx);
  });
  $("#ex-cancel").addEventListener("click", () => dEx.close());
  $("#ex-save").addEventListener("click", () => {
    const { ok, g } = renderGate();
    if (!ok) return;
    const data = exportData();
    data.pruefung = { fehler: 0, warnungen: g.warns.length + g.pl.warnings.length, warnungenBestaetigt: g.warns.length + g.pl.warnings.length > 0 };
    download("modell_" + slug() + ".json", data);
    dEx.close();
    toast("Exportdatei gespeichert – zum Übernehmen nach ART-DECOR® mit dem Import-Werkzeug");
  });
  $("#save-btn").addEventListener("click", () => {
    download(slug() + ".admod.json", {
      format: ADM.schema.MODEL_FORMAT,
      tool: TOOL,
      savedAt: new Date().toISOString(),
      model: state.model,
      basis: state.baseline,
    });
    toast("Modell als Datei gespeichert – im echten Tool speichert der lokale Server mit Versionen");
  });
  $("#load-btn").addEventListener("click", () => $("#load-file").click());
  // Laden: erst vollständig prüfen, dann als Ganzes ersetzen – eine fehlerhafte Datei ändert nichts
  $("#load-file").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (state.readOnly) return app.roToast();
    let data;
    try {
      data = JSON.parse(await f.text());
    } catch (err) {
      return problems(
        `„${f.name}“ nicht geladen`,
        "Die Datei ist kein gültiges JSON (beschädigt oder keine AD-Mod-Datei). Das aktuelle Modell ist unverändert.",
        [{ where: "Datei", text: err.message }],
      );
    }
    if (ADM.schema.kind(data) === "artdecor") return loadArtDecorFile(data, f.name);
    return loadModelFile(data, f.name);
  });
  const fixList = (r) => r.fixes.map((x) => `${x.where}: ${x.text}`).concat(r.nFix > r.fixes.length ? [`… und ${r.nFix - r.fixes.length} weitere`] : []);
  async function loadModelFile(data, fname) {
    const r = ADM.schema.modelFile(data);
    if (!r.ok) return problems(`„${fname}“ nicht geladen`, "Die Datei lässt sich nicht als Modell lesen. Das aktuelle Modell ist unverändert.", r.errors);
    if (
      r.nFix &&
      !(await ask({
        title: "Datei mit Auffälligkeiten",
        text: `„${fname}“ lässt sich laden, enthält aber ${r.nFix} Auffälligkeit(en), die beim Laden bereinigt werden:`,
        list: fixList(r),
        note: "Vorher wird automatisch gesichert; " + UNDO_NOTE,
        ok: "Bereinigt laden",
      }))
    )
      return;
    const m = loadModel(r.model),
      b = baselineFrom(r.basis);
    if (!state.blocked) backupNow("vor Laden einer Datei");
    if (!replaceAll(m, b, () => (r.openIds.length ? adoptOpen(r) : openTopLevel(m)))) return;
    const other = r.tool && r.tool.version && r.tool.version !== ADM.VERSION ? ` (gespeichert mit AD-Mod ${r.tool.version})` : "";
    toast(`„${state.model.name.de || fname}“ geladen` + (state.baseline ? " – mit ART-DECOR®-Ausgangsstand" : "") + other, "Rückgängig", undo);
  }
  async function loadArtDecorFile(data, fname) {
    const r = ADM.schema.artDecorFile(data);
    if (!r.ok)
      return problems(`„${fname}“ nicht geladen`, "Die Datei des Import-Werkzeugs lässt sich nicht lesen. Das aktuelle Modell ist unverändert.", r.errors);
    const nm = r.model.name.de || (r.quelle.datensatz && r.quelle.datensatz.name) || fname;
    if (
      (allNodes(state.model.nodes).length || r.nFix) &&
      !(await ask({
        title: "Datensatz aus ART-DECOR® laden?",
        text:
          `„${nm}“ ersetzt das aktuelle Modell und wird zum Ausgangsstand der Änderungsansicht.` +
          (r.nFix ? ` Beim Laden werden ${r.nFix} Auffälligkeit(en) bereinigt:` : ""),
        list: fixList(r),
        note: "Vorher wird automatisch gesichert; " + UNDO_NOTE,
        ok: "Laden",
      }))
    )
      return;
    const m = loadModel(r.model);
    fromArtDecor(m.nodes);
    const b = {
      quelle: r.quelle,
      geladenAm: typeof r.quelle.geladenAm === "string" ? r.quelle.geladenAm : new Date().toISOString(),
      nodes: JSON.parse(JSON.stringify(m.nodes)),
    };
    if (!state.blocked) backupNow("vor Laden aus ART-DECOR®");
    if (
      !replaceAll(m, b, () => {
        ui.footTab = "diff";
      })
    )
      return;
    fit();
    toast(`Datensatz „${state.model.name.de}“ aus ART-DECOR® geladen – Änderungen erscheinen unten unter „Änderungen“`, "Rückgängig", undo);
  }

  Object.assign(app, { slug, cardInName });
})(ADM.app);
