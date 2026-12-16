/* AD-Mod – Mappings
   Mappings zu anderen Systemen (z. B. xBDT): Kataloge laden und speichern, Prüfung, Übersicht „Mapping-Abdeckung“.
   Gespeichert wird das Mapping als Eigenschaft „<Kürzel>-Mapping-1“ (Format der Kataloge: docs/DATENMODELL.md). */
(function (app) {
  "use strict";
  const C = ADM.core,
    K = ADM.catalog;
  const state = app.state;
  const { el, toast, ask, notice, openDialog, find, render } = app;
  Object.assign(app, { catalogOf, loadCatalog, removeCatalog, pickCatalogFile, mappingIssues, openCoverage });

  // geladene Kataloge je Kürzel (z. B. „xBDT“); dauerhaft in der Browser-Datenbank (kv „catalogs“)
  state.catalogs = {};
  function catalogOf(sys) {
    return state.catalogs[sys] || null;
  }
  function register(cat) {
    state.catalogs[cat.prefix] = cat;
    // Systeme aus Katalogen, die AD-Mod noch nicht kennt, werden als Mapping-Ziel aufgenommen
    if (!C.MAP_SYSTEMS[cat.prefix]) C.MAP_SYSTEMS[cat.prefix] = { label: cat.system, code: "Code", codeRe: null, example: "" };
  }
  function persistCatalogs() {
    return ADM.store
      .put("kv", Object.values(state.catalogs), "catalogs")
      .catch(() => toast("Katalog nur für diese Sitzung – Browser-Datenbank nicht verfügbar"));
  }
  ADM.store
    .get("kv", "catalogs")
    .then((list) => {
      if (!Array.isArray(list) || !list.length) return;
      list.forEach((c) => {
        const r = K.parse(Object.assign({}, c, { format: K.FORMAT, propertyPrefix: c.prefix, entries: c.entries.map(toFile) }));
        if (r.ok) register(r.catalog);
      });
      render();
    })
    .catch(() => {
      /* ohne Browser-Datenbank: Katalog bei Bedarf neu laden */
    });
  // gespeicherte Form → Dateiform (für die erneute Prüfung beim Start)
  const toFile = (e) => ({
    code: e.code,
    display: e.display,
    alternativeNames: e.alt,
    type: e.type,
    typeText: e.typeText,
    length: e.length,
    uses: e.uses.map((u) => ({ satzart: u.satzart, satzartCodes: u.codes, occurrence: u.occurrence, obligation: u.obligation, name: u.name })),
  });

  /** Katalog übernehmen (Objekt im Format ad-mod-catalog-1); fragt vor dem Ersetzen eines vorhandenen */
  async function loadCatalog(data, opts) {
    const r = K.parse(data);
    if (!r.ok) {
      notice({ title: "Katalog nicht lesbar", text: "Die Datei ist kein Mapping-Katalog von AD-Mod.", list: r.errors });
      return false;
    }
    const cat = r.catalog,
      old = catalogOf(cat.prefix);
    if (
      old &&
      !(opts && opts.quiet) &&
      !(await ask({
        title: `Katalog ${cat.system} ersetzen?`,
        text: `Geladen ist ${old.system} ${old.version} (${old.entries.length} Einträge). Er wird durch ${cat.system} ${cat.version} (${cat.entries.length} Einträge) ersetzt.`,
        ok: "Ersetzen",
      }))
    )
      return false;
    register(cat);
    await persistCatalogs();
    render();
    toast(`Katalog ${cat.system} ${cat.version} geladen – ${cat.entries.length} Einträge${r.dropped ? `, ${r.dropped} doppelte/leere übersprungen` : ""}`);
    return true;
  }
  async function removeCatalog(sys) {
    delete state.catalogs[sys];
    await persistCatalogs();
    render();
  }
  const catFile = el("input");
  catFile.type = "file";
  catFile.accept = ".json,application/json";
  catFile.hidden = true;
  document.body.append(catFile);
  catFile.addEventListener("change", async () => {
    const f = catFile.files[0];
    catFile.value = "";
    if (!f) return;
    let data;
    try {
      data = JSON.parse(await f.text());
    } catch (e) {
      return notice({ title: "Katalog nicht lesbar", text: `„${f.name}“ ist keine JSON-Datei.` });
    }
    loadCatalog(data);
  });
  function pickCatalogFile() {
    catFile.click();
  }

  /** Prüfung der Mappings eines Eintrags (Format bzw. gegen den Katalog) */
  function mappingIssues(n) {
    const out = [];
    for (const m of C.mappingsOf(n)) {
      const sys = C.MAP_SYSTEMS[m.sys],
        cat = catalogOf(m.sys);
      if (!m.value.trim()) {
        out.push({ sev: "info", text: `${sys.label}-Mapping angelegt, aber noch leer` });
        continue;
      }
      if (cat) out.push(...K.check(cat, n, m.value));
      else if (sys.codeRe)
        K.codesOf(m.value)
          .filter((c) => !sys.codeRe.test(c))
          .forEach((c) => out.push({ sev: "warn", text: `${sys.label} „${c}“: ${sys.code} erwartet (z. B. ${sys.example})` }));
    }
    return out;
  }

  // ---------- Übersicht „Mapping-Abdeckung“ ----------
  let dCov = null;
  function openCoverage(sys) {
    sys = sys || "xBDT";
    const all = C.allNodes(state.model.nodes),
      items = all.filter((n) => n.type === "item"),
      label = (C.MAP_SYSTEMS[sys] || { label: sys }).label,
      cat = catalogOf(sys);
    const mapped = items.filter((n) => (C.mapGet(n, sys) || "").trim()),
      open = items.filter((n) => !(C.mapGet(n, sys) || "").trim());
    if (!dCov) {
      dCov = el("dialog", "wide-dlg cov-dlg");
      dCov.id = "dlg-coverage";
      document.body.append(dCov);
    }
    dCov.replaceChildren();
    const h = el("div", "dlg-h");
    h.append(el("h2", null, `Mapping-Abdeckung ${label}`));
    const b = el("div", "dlg-b");
    const pct = items.length ? Math.round((mapped.length / items.length) * 100) : 0;
    b.append(
      el(
        "p",
        null,
        `${mapped.length} von ${items.length} Elementen haben ein ${label}-Mapping (${pct} %).` +
          (cat ? ` Katalog: ${cat.system} ${cat.version}.` : " Kein Katalog geladen."),
      ),
    );
    const bar = el("div", "cov-bar");
    const fill = el("span");
    fill.style.width = pct + "%";
    bar.append(fill);
    b.append(bar);
    const path = (n) => {
      const out = [];
      let f = find(n.id);
      while (f && f.parent) {
        out.unshift(f.parent.name.de);
        f = find(f.parent.id);
      }
      return out.join(" › ");
    };
    const list = (title, arr, withSug) => {
      if (!arr.length) return;
      b.append(el("h3", null, `${title} (${arr.length})`));
      const ul = el("ul", "cov-list");
      arr.slice(0, 200).forEach((n) => {
        const li = el("li"),
          a = el("button", "btn-link", n.name.de || "(ohne Namen)");
        a.type = "button";
        a.addEventListener("click", () => {
          dCov.close();
          state.multi.clear();
          app.reveal(n.id);
        });
        li.append(a, el("span", "cov-path", path(n)));
        const v = C.mapGet(n, sys);
        if (v && v.trim()) li.append(el("span", "cov-code", v));
        else if (withSug && cat) {
          const s = K.suggest(cat, n, 1)[0];
          if (s) li.append(el("span", "cov-sug", "Vorschlag: " + K.entryText(s.e, s.via)));
        }
        ul.append(li);
      });
      b.append(ul);
    };
    list("Ohne Mapping", open, true);
    list("Mit Mapping", mapped, false);
    const f = el("div", "dlg-f"),
      x = el("button", "btn primary", "Schließen");
    x.type = "button";
    x.addEventListener("click", () => dCov.close());
    f.append(x);
    dCov.append(h, b, f);
    openDialog(dCov);
  }
})(ADM.app);
