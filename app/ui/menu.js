/* AD-Mod – Menü
   Menü, Kopfzeile, Versionen. */
(function (app) {
  "use strict";
  const { allNodes } = ADM.core;
  const state = app.state;
  const {
    $,
    $$,
    el,
    icon,
    isOpen,
    setOpen,
    normalize,
    seed,
    loadModel,
    LS,
    LEGACY_KEYS,
    ui,
    LSB,
    LSO,
    adoptOpen,
    baselineFrom,
    save,
    backupNow,
    replaceAll,
    undo,
    render,
    glide,
    lib,
    slug,
    download,
    TOOL,
    UNDO_NOTE,
    NO_UNDO_NOTE,
    ask,
    askText,
    problems,
    toast,
    openDialog,
  } = app;
  Object.assign(app, {
    closeMenus,
    applyTheme,
    newModel,
    resetDraft,
    openVersions,
    openKeys,
    loadSample,
    startCompare,
    endCompare,
    restoreVersion,
    renderVersions,
    saveVersion,
  });

  // ---------- Menü und Kopf ----------
  function closeMenus() {
    $$(".dd").forEach((d) => {
      d.hidden = true;
    });
    $$(".dd-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
  }
  function toggleMenu(btn, dd) {
    const open = dd.hidden;
    closeMenus();
    dd.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  }
  $$(".mb.dd-btn[data-menu]").forEach((b) => {
    b.addEventListener("click", () => toggleMenu(b, $("#" + b.dataset.menu)));
    // wie eine Menüleiste: ist ein Menü offen, wechselt Überfahren zum Nachbarmenü
    b.addEventListener("pointerenter", () => {
      if ($$(".menu-dd").some((d) => !d.hidden) && $("#" + b.dataset.menu).hidden) toggleMenu(b, $("#" + b.dataset.menu));
    });
  });
  $("#lib-btn").addEventListener("click", () => toggleMenu($("#lib-btn"), lib));
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!(/** @type {any} */ (e.target).closest(".dd,.dd-btn"))) closeMenus();
    },
    true,
  );
  // Knopf oben zeigt, wohin umgeschaltet wird: im Hellen der Mond, im Dunklen die Sonne
  function applyTheme() {
    const dark = ui.theme ? ui.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    const tb = $("#theme-btn");
    if (tb) {
      tb.replaceChildren(icon(dark ? "sun" : "moon"));
      tb.setAttribute("aria-pressed", dark);
      tb.title = dark ? "Zur hellen Darstellung wechseln" : "Zur dunklen Darstellung wechseln";
    }
  }
  const toggleTheme = () => {
    ui.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme();
    save();
  };
  $("#theme-btn").addEventListener("click", toggleTheme);
  // Einklappen als Übersicht: alles zu bis auf die oberste Ebene (Hauptabschnitte bleiben sichtbar); ist das schon so, auch die oberste Ebene
  const toTop = () => {
    if (ui.zoom < 0.6) ui.zoom = 1;
    ui.panX = 56;
    ui.panY = 70;
    glide();
  };
  $("#collapse-btn").addEventListener("click", (e) => {
    if (e.shiftKey) {
      app.setOpenAll(true);
      return toast("Alle Gruppen aufgeklappt");
    }
    const top = new Set(state.model.nodes),
      groups = allNodes(state.model.nodes).filter((x) => x.type === "group");
    const deep = groups.filter((x) => !top.has(x) && isOpen(x));
    if (deep.length) {
      deep.forEach((x) => {
        setOpen(x, false);
      });
      groups
        .filter((x) => top.has(x))
        .forEach((x) => {
          setOpen(x, true);
        });
    } else if (groups.some((x) => isOpen(x)))
      groups.forEach((x) => {
        setOpen(x, false);
      });
    else
      groups
        .filter((x) => top.has(x))
        .forEach((x) => {
          setOpen(x, true);
        }); // alles war zu: wieder die Übersicht
    state.sel = null;
    state.pop = null;
    save();
    render();
    toTop();
    toast(
      deep.length
        ? `Übersicht: ${deep.length} Gruppe(n) eingeklappt – oberste Ebene bleibt offen`
        : groups.some((x) => isOpen(x))
          ? "Übersicht: oberste Ebene aufgeklappt"
          : "Alles eingeklappt",
      "Alle aufklappen",
      () => app.setOpenAll(true),
    );
  });
  async function newModel(force) {
    if (
      !force &&
      !(await ask({
        title: "Neues leeres Modell?",
        text: "Das aktuelle Modell wird durch ein leeres ersetzt" + (state.baseline ? " und der Bezug zum ART-DECOR®-Stand gelöst." : "."),
        note: "Vorher wird automatisch gesichert; " + UNDO_NOTE,
        ok: "Neu beginnen",
      }))
    )
      return;
    backupNow("vor neuem Modell");
    replaceAll(
      { format: ADM.schema.MODEL_FORMAT, name: { de: "Neues Modell", en: "" }, status: "draft", target: { project: "", dataset: "" }, nodes: [] },
      null,
    );
  }
  async function loadSample() {
    if (
      !(await ask({
        title: "Beispielmodell laden?",
        text: "Das aktuelle Modell wird durch das Beispielmodell ersetzt" + (state.baseline ? " und der Bezug zum ART-DECOR®-Stand gelöst." : "."),
        note: "Vorher wird automatisch gesichert; " + UNDO_NOTE,
        ok: "Beispiel laden",
      }))
    )
      return;
    backupNow("vor Beispielmodell");
    replaceAll(seed(), null);
  }
  async function resetDraft() {
    if (
      !(await ask({
        title: "Auf Grundeinstellungen zurücksetzen?",
        text: "Das Modell wird durch das Beispiel ersetzt und die Oberfläche auf die Grundeinstellungen gesetzt.",
        note: "Versionen, automatische Sicherungen und eigene Bausteine bleiben; vorher wird gesichert. Rückgängig ist danach nicht möglich – nur über „Versionen und Sicherungen“.",
        ok: "Zurücksetzen",
        danger: true,
        irreversible: true,
      }))
    )
      return;
    {
      backupNow("vor Zurücksetzen").finally(() => {
        [LS, LSB, LSO, ...LEGACY_KEYS.state, ...LEGACY_KEYS.basis, ...LEGACY_KEYS.owner].forEach((k) => localStorage.removeItem(k));
        ADM.store.del("kv", "state").finally(() => location.reload());
      });
    }
  }
  function openKeys() {
    openDialog($("#dlg-keys"));
  }
  $("#keys-close").addEventListener("click", () => $("#dlg-keys").close());
  $("#src-chip").addEventListener("click", () => {
    ui.footTab = "diff";
    ui.checksOpen = true;
    save();
    render();
  });
  // Versionen (mit Inhalt) und automatische Sicherungen
  const dV = $("#dlg-versions");
  state.vTab = "versions";
  const vLabel = (v) => `${v.reason ? "Sicherung" : "Version"} vom ${new Date(v.at).toLocaleString("de-DE")}`;
  function startCompare(v) {
    const r = ADM.schema.modelFile({ model: JSON.parse(JSON.stringify(v.model)) });
    if (!r.ok) return problems(`${vLabel(v)} nicht lesbar`, "Diese Fassung lässt sich nicht vergleichen.", r.errors);
    state.compare = { label: vLabel(v) + (v.note ? ` („${v.note}“)` : ""), nodes: r.model.nodes.map(normalize) };
    ui.footTab = "diff";
    ui.checksOpen = true;
    dV.close();
    save();
    render();
    toast("Vergleich aktiv – Änderungen seit dieser Fassung sind markiert");
  }
  function endCompare() {
    state.compare = null;
    render();
    toast("Vergleich beendet");
  }
  async function restoreVersion(v) {
    const r = ADM.schema.modelFile({ model: v.model, basis: v.basis || null });
    if (!r.ok)
      return problems(`${vLabel(v)} nicht lesbar`, "Diese Fassung lässt sich nicht wiederherstellen; der aktuelle Stand bleibt unverändert.", r.errors);
    if (
      !(await ask({
        title: `${vLabel(v)} wiederherstellen?`,
        text: "Das aktuelle Modell" + (state.baseline || v.basis ? " und der ART-DECOR®-Ausgangsstand werden" : " wird") + " durch diese Fassung ersetzt.",
        note: "Der aktuelle Stand wird vorher gesichert; " + UNDO_NOTE,
        ok: "Wiederherstellen",
      }))
    )
      return;
    if (!state.blocked) backupNow("vor Wiederherstellen");
    if (!replaceAll(loadModel(r.model), baselineFrom(r.basis), () => adoptOpen(r))) return;
    dV.close();
    toast(`${vLabel(v)} wiederhergestellt`, "Rückgängig", undo);
  }
  function openVersions() {
    openDialog(dV);
    renderVersions();
  }
  async function renderVersions() {
    const body = $("#ver-body");
    body.replaceChildren();
    const seg = el("div", "seg ver-tabs");
    [
      ["versions", "Versionen"],
      ["backups", "Automatische Sicherungen"],
    ].forEach(([k, l]) => {
      const b = el("button", null, l);
      b.setAttribute("aria-pressed", state.vTab === k);
      b.addEventListener("click", () => {
        state.vTab = k;
        renderVersions();
      });
      seg.append(b);
    });
    body.append(seg);
    let list;
    try {
      list = (await ADM.store.all(state.vTab)).reverse();
    } catch (e) {
      body.append(el("p", "note", "Die Browser-Datenbank ist nicht verfügbar (z. B. im privaten Fenster). Bitte Stände über „Speichern“ als Datei sichern."));
      return;
    }
    body.append(
      el(
        "p",
        "note",
        state.vTab === "versions"
          ? "Eine Version hält den ganzen Modellstand fest – zum Vergleichen und Zurückkehren."
          : "Automatisch alle 10 Minuten bei Änderungen und vor jedem Ersetzen des Modells; die neuesten 20 bleiben.",
      ),
    );
    if (!list.length) body.append(el("p", "note", state.vTab === "versions" ? "Noch keine Version gespeichert." : "Noch keine Sicherung vorhanden."));
    const ul = el("ul", "ver-list");
    list.forEach(({ key, value: v }) => {
      const li = el("li");
      const t = el("div", "ver-t");
      t.append(el("b", null, new Date(v.at).toLocaleString("de-DE")), el("span", null, ` · ${v.note || v.reason || ""} · ${v.n} Einträge · ${v.name || ""}`));
      const acts = el("div", "ver-a");
      const btn = (l, fn, cls) => {
        const b = el("button", "btn sm" + (cls ? " " + cls : ""), l);
        b.addEventListener("click", fn);
        acts.append(b);
      };
      btn("Vergleichen", () => startCompare(v));
      btn("Wiederherstellen", () => restoreVersion(v));
      btn("Als Datei", () => {
        const r = ADM.schema.modelFile({ model: v.model, basis: v.basis || null });
        if (!r.ok) return problems(`${vLabel(v)} nicht lesbar`, "Diese Fassung lässt sich nicht als Datei speichern.", r.errors);
        download(`${slug()}_${String(v.at).slice(0, 10)}.admod.json`, {
          format: ADM.schema.MODEL_FORMAT,
          tool: TOOL,
          savedAt: v.at,
          model: r.model,
          basis: r.basis,
        });
      });
      btn(
        "Löschen",
        async () => {
          if (
            !(await ask({
              title: `${vLabel(v)} löschen?`,
              text: `${v.note || v.reason || ""} · ${v.n} Einträge`,
              note: NO_UNDO_NOTE,
              ok: "Löschen",
              danger: true,
              irreversible: true,
            }))
          )
            return;
          await ADM.store.del(state.vTab, key);
          renderVersions();
        },
        "danger",
      );
      li.append(t, acts);
      ul.append(li);
    });
    body.append(ul);
    const est = await ADM.store.estimate();
    if (est && est.quota)
      body.append(el("p", "note", `Browser-Speicher: ${(est.usage / 1048576).toFixed(1)} MB von ${(est.quota / 1048576).toFixed(0)} MB belegt`));
  }
  async function saveVersion() {
    const note = await askText({
      title: "Version speichern",
      label: "Kommentar zur Version",
      value: "Zwischenstand",
      note: "Die Version hält Modell und ART-DECOR®-Ausgangsstand vollständig fest – zum Vergleichen und Zurückkehren.",
      ok: "Version speichern",
    });
    if (note == null) return;
    try {
      await ADM.store.put("versions", {
        at: new Date().toISOString(),
        note,
        name: state.model.name.de,
        n: allNodes(state.model.nodes).length,
        model: JSON.parse(JSON.stringify(state.model)),
        basis: state.baseline ? JSON.parse(JSON.stringify(state.baseline)) : null,
      });
      state.vTab = "versions";
      if (dV.open) renderVersions();
      toast(`Version „${note}“ gespeichert`);
    } catch (e) {
      toast("Version nicht gespeichert – Browser-Datenbank nicht verfügbar. Bitte „Speichern“ (Datei) nutzen.");
    }
  }
  $("#ver-close").addEventListener("click", () => dV.close());
  $("#ver-save").addEventListener("click", saveVersion);

  Object.assign(app, { toggleTheme, dV });
})(ADM.app);
