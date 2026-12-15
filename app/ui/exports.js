/* AD-Mod – Exporte
   Dokumentation, FHIR Logical Model, ART-DECOR®-XML, globale Tasten. */
(function (app) {
  "use strict";
  const state = app.state;
  const {
    $,
    $$,
    el,
    ui,
    nameOfId,
    save,
    undo,
    redo,
    computeAdDiff,
    checks,
    issueMap,
    render,
    VMODES,
    setVm,
    focusSel,
    renderPop,
    positionPop,
    selectAll,
    refState,
    toggleFocus,
    field,
    selectBox,
    slug,
    download,
    closeMenus,
    checkbox,
    toast,
    openDialog,
  } = app;
  Object.assign(app, { downloadText, openDocDialog, openFhirDialog, openDecorDialog });

  // ---------- Dokumentation (lib/doc-export.js) und FHIR Logical Model (lib/fhir-export.js) ----------
  function downloadText(name, text, type) {
    const a = el("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  /** @returns {HTMLDialogElement} */
  function dialog(id) {
    let d = /** @type {any} */ (document.getElementById(id));
    if (!d) {
      d = el("dialog", "wide-dlg");
      d.id = id;
      document.body.append(d);
    }
    d.replaceChildren();
    return d;
  }
  function openDocDialog() {
    const d = dialog("dlg-doc");
    const h = el("div", "dlg-h");
    h.append(el("h2", null, "Dokumentation erzeugen"));
    const b = el("div", "dlg-b");
    b.append(el("p", null, "Lesbare Übersicht des Modells für Fachexperten – als HTML-Datei oder über „Drucken“ als PDF."));
    const en = checkbox("Englische Namen und Beschreibungen", false),
      ck = checkbox("Prüfhinweise (Fehler und Warnungen)", true),
      rf = checkbox(
        state.REF ? `Zuordnung zum Referenzmodell (${state.REF.label} ${state.REF.version})` : "Zuordnung zum Referenzmodell (keins geladen)",
        !!state.REF,
        !state.REF,
      ),
      va = checkbox("Anhang mit allen ValueSet-Konzepten", true);
    b.append(en.l, ck.l, rf.l, va.l);
    const build = () => {
      const iss = new Map();
      checks()
        .filter((c) => c.sev !== "info")
        .forEach((c) => {
          if (!iss.has(c.id)) iss.set(c.id, []);
          iss.get(c.id).push(c);
        });
      return ADM.docExport.build(state.model, {
        en: en.c.checked,
        checks: ck.c.checked,
        ref: rf.c.checked && !!state.REF,
        vsAppendix: va.c.checked,
        nameOf: nameOfId,
        issuesOf: (id) => iss.get(id) || [],
        refOf: state.REF
          ? (n) => {
              const r = refState(n);
              return r && r.st !== "zusatz" ? { key: r.key, st: r.st } : null;
            }
          : null,
        refLabel: state.REF ? `${state.REF.label} ${state.REF.version}` : "",
      });
    };
    const f = el("div", "dlg-f");
    const x = el("button", "btn", "Abbrechen");
    x.addEventListener("click", () => d.close());
    const pr = el("button", "btn", "Drucken / als PDF");
    pr.addEventListener("click", () => {
      const w = window.open(URL.createObjectURL(new Blob([build()], { type: "text/html" })), "_blank");
      if (!w) return toast("Neues Fenster wurde blockiert – bitte „Als HTML speichern“ nutzen.");
      w.addEventListener("load", () => setTimeout(() => w.print(), 300));
      d.close();
    });
    const sv = el("button", "btn primary", "Als HTML speichern");
    sv.addEventListener("click", () => {
      downloadText(`Dokumentation_${slug()}.html`, build(), "text/html");
      d.close();
      toast("Dokumentation gespeichert");
    });
    f.append(x, pr, sv);
    d.append(h, b, f);
    openDialog(d);
  }
  function openFhirDialog() {
    const d = dialog("dlg-fhir");
    const h = el("div", "dlg-h");
    h.append(el("h2", null, "Als FHIR Logical Model exportieren"));
    const b = el("div", "dlg-b");
    b.append(
      el("p", null, "Das Modell als StructureDefinition (kind = logical) – z. B. zum Vergleich mit den EU-Modellen oder als Startpunkt für die Profilierung."),
    );
    const fv = selectBox({ "4.0.1": "FHIR R4 (4.0.1)", "5.0.0": "FHIR R5 (5.0.0)" }, ui.fhirVersion || "4.0.1", () => preview(), "fx-v");
    const base = el("input");
    base.value = ui.fhirBase || "http://example.org/fhir";
    base.placeholder = "kanonische Basis-URL";
    const nme = el("input");
    nme.value = ADM.fhirExport.typeName(state.model.name.en || state.model.name.de);
    const ver = el("input");
    ver.value = ui.fhirVer || "0.1.0";
    const bun = checkbox("als Bundle mit den neu angelegten ValueSets", ui.fhirBundle !== false);
    const two = el("div", "two");
    two.append(field("FHIR-Version", fv), field("Version", ver));
    b.append(
      two,
      field("Basis-URL (canonical)", base, "z. B. https://fhir.example.org – die URL des Modells wird <Basis>/StructureDefinition/<Name>"),
      field("Name", nme),
      bun.l,
    );
    const warn = el("div", "fx-warn");
    b.append(warn);
    const opts = () => ({
      fhirVersion: fv.value,
      baseUrl: base.value.trim(),
      name: ADM.fhirExport.typeName(nme.value),
      version: ver.value.trim() || "0.1.0",
      nameOf: nameOfId,
    });
    function preview() {
      const out = ADM.fhirExport.build(state.model, opts());
      warn.replaceChildren(
        el(
          "div",
          "note",
          `${out.sd.snapshot.element.length} Elemente · ${out.valueSets.length} ValueSet(s)` +
            (out.warnings.length ? ` · ${out.warnings.length} Hinweis(e):` : " · keine Hinweise"),
        ),
      );
      if (out.warnings.length) {
        const ul = el("ul");
        out.warnings.slice(0, 12).forEach((t) => ul.append(el("li", null, t)));
        if (out.warnings.length > 12) ul.append(el("li", null, `… und ${out.warnings.length - 12} weitere`));
        warn.append(ul);
      }
    }
    [base, nme, ver].forEach((i) => i.addEventListener("input", preview));
    preview();
    const f = el("div", "dlg-f");
    const x = el("button", "btn", "Abbrechen");
    x.addEventListener("click", () => d.close());
    const ex = el("button", "btn primary", "Exportieren");
    ex.addEventListener("click", () => {
      const o = opts(),
        out = ADM.fhirExport.build(state.model, o);
      Object.assign(ui, { fhirVersion: o.fhirVersion, fhirBase: o.baseUrl, fhirVer: o.version, fhirBundle: bun.c.checked });
      save();
      download(bun.c.checked ? `${out.sd.name}.bundle.json` : `StructureDefinition-${out.sd.name}.json`, bun.c.checked ? out.bundle : out.sd);
      d.close();
      toast(`Logical Model „${out.sd.name}“ exportiert`);
    });
    f.append(x, ex);
    d.append(h, b, f);
    openDialog(d);
  }
  // ART-DECOR®-XML (lib/decor-export.js): Datensatz + Terminologie als Ausschnitt einer DECOR-Projektdatei
  function decorOpts(purpose, baseOid, en) {
    const AD = computeAdDiff(),
      iss = issueMap(checks());
    return {
      zweck: purpose,
      baseOid,
      en,
      nameOf: nameOfId,
      quelle: state.baseline ? state.baseline.quelle : null,
      changed: AD ? (n) => AD.res.has(n.id) : null,
      issuesOf: (id) => iss.get(id) || [],
    };
  }
  function openDecorDialog() {
    const d = dialog("dlg-decor");
    const h = el("div", "dlg-h");
    h.append(el("h2", null, "Als ART-DECOR®-XML exportieren"));
    const b = el("div", "dlg-b");
    b.append(
      el(
        "p",
        null,
        "Datensatz und Terminologie im Aufbau einer ART-DECOR®-Projektdatei (DECOR) – als Ausschnitt mit <datasets> und <terminology> zum Einfügen in ein bestehendes Projekt.",
      ),
    );
    let purpose = ui.decorPurpose || "import";
    const seg = el("div", "seg");
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", "Zweck");
    [
      ["import", "Für ART-DECOR® (Import)"],
      ["ansicht", "Zur Ansicht/Prüfung"],
    ].forEach(([k, l]) => {
      const x = el("button", null, l);
      x.type = "button";
      x.dataset.z = k;
      x.addEventListener("click", () => {
        purpose = k;
        preview();
      });
      seg.append(x);
    });
    const oid = el("input");
    oid.value = ui.decorBase || "";
    oid.placeholder = "z. B. 1.2.3.4.5 (leer = Platzhalter TEMP.…)";
    oid.spellcheck = false;
    const en = checkbox("Englische Namen und Beschreibungen (en-US)", ui.decorEn !== false);
    b.append(
      field("Zweck", seg, null),
      field(
        "Basis-OID des Zielprojekts (für neue Elemente)",
        oid,
        "Neue Konzepte bekommen <Basis>.2.n, neue ValueSets <Basis>.11.n, ein neuer Datensatz <Basis>.1.n. Geladene Elemente behalten ihre ART-DECOR®-ID.",
      ),
      en.l,
    );
    const info = el("div", "fx-warn");
    b.append(info);
    const f = el("div", "dlg-f");
    const x = el("button", "btn", "Abbrechen");
    x.addEventListener("click", () => d.close());
    const ex = el("button", "btn primary", "Exportieren");
    let ack = false;
    function preview() {
      $$("button", seg).forEach((s) => s.setAttribute("aria-pressed", s.dataset.z === purpose));
      const out = ADM.decorExport.build(state.model, decorOpts(purpose, oid.value, en.c.checked));
      const cs = checks(),
        errs = cs.filter((c) => c.sev === "err"),
        warns = cs.filter((c) => c.sev === "warn");
      info.replaceChildren(
        el(
          "div",
          "note",
          `${out.counts.concepts} Konzepte · ${out.counts.valueSets} neue ValueSet(s) · ${out.counts.associations} Terminologie-Assoziation(en)` +
            (out.counts.placeholders ? ` · ${out.counts.placeholders} Platzhalter-ID(s)` : ""),
        ),
      );
      if (out.warnings.length) {
        const ul = el("ul");
        out.warnings.forEach((t) => ul.append(el("li", null, t)));
        info.append(ul);
      }
      let ok = true;
      if (purpose === "import" && errs.length) {
        info.append(
          el(
            "div",
            "gate err",
            `Für den Import gesperrt: ${errs.length} Fehler in der Prüfleiste – bitte zuerst beheben (zur Ansicht lässt sich trotzdem exportieren).`,
          ),
        );
        ok = false;
      } else if (purpose === "import" && warns.length) {
        const c = checkbox(`Ich habe die ${warns.length} Warnung(en) der Prüfleiste geprüft und möchte trotzdem exportieren`, ack);
        c.c.addEventListener("change", () => {
          ack = c.c.checked;
          preview();
        });
        const g = el("div", "gate warn");
        g.append(c.l);
        info.append(g);
        ok = ack;
      }
      ex.disabled = !ok;
      return out;
    }
    oid.addEventListener("input", preview);
    en.c.addEventListener("change", preview);
    ex.addEventListener("click", () => {
      const out = preview();
      if (ex.disabled) return;
      Object.assign(ui, { decorZweck: purpose, decorBase: oid.value.trim(), decorEn: en.c.checked });
      save();
      downloadText(`DECOR_${slug()}${purpose === "ansicht" ? "_Ansicht" : ""}.xml`, out.xml, "application/xml");
      d.close();
      toast(
        `ART-DECOR®-XML exportiert (${out.counts.concepts} Konzepte)` +
          (out.counts.placeholders ? ` – ${out.counts.placeholders} Platzhalter-ID(s) vor dem Einfügen ersetzen` : ""),
      );
    });
    f.append(x, ex);
    d.append(h, b, f);
    openDialog(d);
    preview();
  }
  $("#lang-de").addEventListener("click", () => {
    ui.lang = "de";
    save();
    render();
  });
  $("#lang-en").addEventListener("click", () => {
    ui.lang = "en";
    save();
    render();
  });
  $("#undo").addEventListener("click", undo);
  $("#redo").addEventListener("click", redo);
  $("#search").addEventListener("input", (e) => {
    state.filter = e.target.value;
    render();
  });
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && !typing && (e.key === "z" || e.key === "Z")) {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if ((e.ctrlKey || e.metaKey) && !typing && e.key === "y") {
      e.preventDefault();
      redo();
    } else if (e.altKey && !e.ctrlKey && /^[1-6]$/.test(e.key) && !typing) {
      e.preventDefault();
      setVm(VMODES[+e.key - 1][0]);
    } else if ((e.ctrlKey || e.metaKey) && e.key === ".") {
      e.preventDefault();
      toggleFocus();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      if (app.cmdkOpen()) app.closeCmd();
      else app.openCmd();
    } else if ((e.ctrlKey || e.metaKey) && !typing && (e.key === "a" || e.key === "A") && !document.querySelector("dialog[open]")) {
      e.preventDefault();
      selectAll();
    } else if (e.key === "Escape") {
      closeMenus();
      app.hcHide();
      if (state.pop) {
        state.pop = null;
        renderPop();
        focusSel("canvas");
      } else if (state.multi.size && !typing) {
        state.multi.clear();
        render();
      } else if (ui.focus && !typing && !document.querySelector("dialog[open]")) toggleFocus();
    }
  });
  window.addEventListener("resize", () => positionPop());
})(ADM.app);
