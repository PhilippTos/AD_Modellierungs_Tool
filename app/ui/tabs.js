/* AD-Mod – Tabs abstimmen
   Nur ein Tab bearbeitet, weitere zeigen an. */
(function (app) {
  "use strict";
  const state = app.state;
  const { $, el, loadModel, LS, LSB, LSO, TAB, TAB_AT, adoptOpen, baselineFrom, showSaved, persist, showRecovery, props, render, notice, toast } = app;
  Object.assign(app, { roToast, enterReadOnly });

  // ---------- Tabs abstimmen: nur ein Tab bearbeitet; ein zweiter zeigt nur an (und folgt den Änderungen) ----------
  let roBar = null,
    wantTake = false,
    probing = false;
  function roToast() {
    toast("Nur Ansicht – das Modell wird in einem anderen Tab bearbeitet. Oben „Hier bearbeiten“ wählen.");
  }
  function enterReadOnly(why) {
    clearTimeout(state.saveT);
    state.readOnly = true;
    props.inert = true;
    $("#app").classList.add("readonly");
    state.pop = null;
    if (!roBar) {
      roBar = el("div", "ro-bar");
      roBar.setAttribute("role", "status");
      document.body.append(roBar);
    }
    roBar.replaceChildren(
      el(
        "span",
        null,
        why === "conflict"
          ? "Ein anderer Tab hat dieses Modell inzwischen gespeichert. Damit nichts überschrieben wird, speichert dieser Tab nicht mehr."
          : why === "taken"
            ? "Die Bearbeitung wurde in einem anderen Tab übernommen – hier nur Ansicht."
            : "Dieses Modell ist schon in einem anderen Tab geöffnet – hier nur Ansicht, damit sich die Tabs nicht gegenseitig überschreiben.",
      ),
    );
    const b = el("button", "btn sm primary", why === "conflict" ? "Neu laden" : "Hier bearbeiten");
    b.type = "button";
    b.addEventListener("click", () => {
      if (why === "conflict" || !bc) return location.reload();
      wantTake = true;
      b.disabled = true;
      bc.postMessage({ t: "uebernehmen", tab: TAB });
      setTimeout(() => location.reload(), 1500);
    });
    roBar.append(b);
    showSaved();
    render();
  }
  // Nur-Ansicht folgt dem bearbeitenden Tab
  function followStored() {
    try {
      const s = JSON.parse(localStorage.getItem(LS) || "null"),
        b = JSON.parse(localStorage.getItem(LSB) || "null");
      const r = ADM.schema.modelFile({ model: s && s.model, basis: b });
      if (!r.ok) return;
      state.model = loadModel(r.model);
      state.baseline = baselineFrom(r.basis);
      adoptOpen(r, s.ui);
      state.knownAt = +s.savedAt || state.knownAt;
      render();
    } catch (e) {
      /* nächster Stand kommt mit der nächsten Speicherung */
    }
  }
  const bc = (() => {
    try {
      return typeof BroadcastChannel === "function" ? new BroadcastChannel("ad-mod-3") : null;
    } catch (e) {
      return null;
    }
  })();
  if (bc) {
    bc.onmessage = (e) => {
      const m = e.data || {};
      if (m.tab === TAB) return;
      if (m.t === "hallo" && !state.readOnly) bc.postMessage({ t: "da", tab: TAB, at: TAB_AT });
      else if (m.t === "da" && probing && !state.readOnly && (m.at < TAB_AT || (m.at === TAB_AT && m.tab < TAB))) enterReadOnly("other");
      else if (m.t === "uebernehmen" && !state.readOnly) {
        if (state.saveT) {
          clearTimeout(state.saveT);
          persist();
        }
        enterReadOnly("taken");
        bc.postMessage({ t: "freigegeben", tab: TAB });
      } else if (m.t === "freigegeben" && wantTake) location.reload();
    };
    probing = true;
    bc.postMessage({ t: "hallo", tab: TAB });
    setTimeout(() => {
      probing = false;
    }, 600);
  }
  // Sicherheitsnetz auch ohne BroadcastChannel: speichert ein anderer Tab, hört dieser auf zu speichern
  window.addEventListener("storage", (e) => {
    if (e.key !== LSO || !e.newValue) return;
    let o;
    try {
      o = JSON.parse(e.newValue);
    } catch (x) {
      return;
    }
    if (!o || o.tab === TAB) return;
    if (state.readOnly) followStored();
    else if ((+o.savedAt || 0) > state.knownAt) enterReadOnly("conflict");
  });
  $("#saved").addEventListener("click", () => {
    if (state.blocked) return showRecovery();
    if (!state.saveStat.ls && state.saveStat.db === false)
      notice({
        title: "Nicht gespeichert",
        text: "Der Browser hat das Speichern abgelehnt (Speicher voll oder gesperrt, z. B. durch Richtlinien oder ein privates Fenster). Bitte den Stand über „Speichern“ als Datei sichern.",
      });
    else if (state.saveStat.db === false)
      notice({
        title: "Gespeichert – ohne Datenbank",
        text: "Der Stand liegt im Schnellspeicher des Browsers. Die Browser-Datenbank ist nicht verfügbar, deshalb gibt es keine Versionen und automatischen Sicherungen. Wichtige Stände bitte zusätzlich als Datei speichern.",
      });
  });
})(ADM.app);
