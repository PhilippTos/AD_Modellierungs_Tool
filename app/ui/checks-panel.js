/* AD-Mod – Prüfleiste
   Prüfleiste und Änderungsliste. */
(function (app) {
  "use strict";
  const { allNodes } = ADM.core;
  const state = app.state;
  const { $, el, ui, find, save, FIELD_LABEL, DIFF_KIND, restoreRemoved, render, renderViewbar, reveal } = app;
  Object.assign(app, { renderChecks });

  // ---------- Prüfleiste ----------
  function renderChecks(cs) {
    renderViewbar(cs);
    const cnt = { err: 0, warn: 0, info: 0 };
    cs.forEach((c) => cnt[c.sev]++);
    const host = $("#check-counts");
    host.replaceChildren();
    for (const [k, l] of [
      ["err", "Fehler"],
      ["warn", "Warnungen"],
      ["info", "Hinweise"],
    ])
      host.append(el("span", "cnt " + k, `${cnt[k]} ${l}`), " ");
    $("#check-toggle").textContent = ui.checksOpen ? "einklappen" : "aufklappen";
    const dh = $("#diff-counts");
    dh.replaceChildren();
    dh.hidden = !state.DIFF;
    if (!state.DIFF) ui.footTab = "checks";
    if (state.DIFF) {
      dh.append(el("b", null, state.compare ? "Seit Version" : "Änderungen"), " ");
      const k = state.DIFF.counts,
        any = k.added + k.changed + k.moved + k.removed;
      if (!any) dh.append(el("span", "cnt none", "keine"));
      for (const a of ["added", "changed", "moved", "removed"]) if (k[a]) dh.append(el("span", "cnt df " + a, `${k[a]} ${DIFF_KIND[a].toLowerCase()}`), " ");
    }
    $("#checks-h").classList.toggle("tab-diff", ui.footTab === "diff");
    const ul = $("#check-list");
    ul.replaceChildren();
    if (!ui.checksOpen) return;
    if (ui.footTab === "diff" && state.DIFF) {
      const path = (id) => {
        const ps = [];
        let x = find(id);
        while (x && x.parent) {
          ps.unshift(x.parent.name.de);
          x = find(x.parent.id);
        }
        return ps.join(" › ");
      };
      allNodes(state.model.nodes).forEach((n) => {
        const df = state.DIFF.res.get(n.id);
        if (!df) return;
        const li = el("li");
        li.append(
          el("span", "sev df " + df.kind, DIFF_KIND[df.kind]),
          el(
            "span",
            null,
            (n.name.de || "(ohne Namen)") +
              (df.fields.length ? " – " + df.fields.map((k) => FIELD_LABEL[k]).join(", ") : "") +
              (df.moved && df.kind === "changed" ? " · verschoben" : ""),
          ),
          el("span", "where", path(n.id)),
        );
        li.addEventListener("click", () => reveal(n.id));
        ul.append(li);
      });
      state.DIFF.removed.forEach((e) => {
        const li = el("li");
        const rb = el("button", "btn sm", "Wiederherstellen");
        rb.addEventListener("click", (ev) => {
          ev.stopPropagation();
          restoreRemoved(e.key);
        });
        li.append(
          el("span", "sev df entfernt", "Entfernt"),
          el(
            "span",
            null,
            (e.node.name.de || "(ohne Namen)") +
              (e.k > 1 ? ` (mit ${e.k - 1} Unterelement(en))` : "") +
              (state.compare ? "" : " – wird in ART-DECOR® auf „cancelled“ gesetzt"),
          ),
          rb,
        );
        ul.append(li);
      });
      if (!ul.children.length)
        ul.append(
          el("li", "note", state.compare ? `Keine Änderungen seit ${state.compare.label}.` : "Keine Änderungen gegenüber dem geladenen ART-DECOR®-Stand."),
        );
      if (state.compare) {
        const li = el("li", "note");
        const eb = el("button", "btn sm", "Vergleich beenden");
        eb.addEventListener("click", app.endCompare);
        li.append(`Vergleich mit ${state.compare.label}`, eb);
        ul.prepend(li);
      }
      return;
    }
    const order = { err: 0, warn: 1, info: 2 };
    cs.slice()
      .sort((a, b) => order[a.sev] - order[b.sev])
      .slice(0, 250)
      .forEach((c) => {
        const li = el("li");
        li.append(
          el("span", "sev " + c.sev, { err: "Fehler", warn: "Warnung", info: "Hinweis" }[c.sev]),
          el("span", null, c.text),
          el("span", "where", c.where),
        );
        li.addEventListener("click", () => reveal(c.id));
        ul.append(li);
      });
  }
  const toggleChecks = () => {
    ui.checksOpen = !ui.checksOpen;
    save();
    render();
  };
  const openFoot = (tab) => {
    if (ui.checksOpen && ui.footTab === tab) ui.checksOpen = false;
    else {
      ui.footTab = tab;
      ui.checksOpen = true;
    }
    save();
    render();
  };
  $("#checks-h").addEventListener("click", (e) => openFoot(e.target.closest("#diff-counts") ? "diff" : "checks"));
  $("#checks-h").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleChecks();
    }
  });

  Object.assign(app, { toggleChecks });
})(ADM.app);
