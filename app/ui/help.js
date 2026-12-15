/* AD-Mod – Hilfe
   Willkommensdialog beim ersten Start (später über Hilfe erreichbar) und „Über AD-Mod“ mit Lizenz und Datenschutz. */
(function (app) {
  "use strict";
  const { $, openDialog } = app;
  Object.assign(app, { openWelcome, maybeWelcome, showAbout });

  // gesehen = einmal geschlossen; wer schon einen gespeicherten Stand hat (Nutzung vor 0.18), bekommt den Dialog nicht ungefragt
  const LS_WELCOME = "ad-mod-welcome-seen";
  const dW = $("#dlg-welcome"),
    dA = $("#dlg-about");
  function seen() {
    try {
      return localStorage.getItem(LS_WELCOME) === "1";
    } catch (e) {
      return true;
    }
  }
  function markSeen() {
    try {
      localStorage.setItem(LS_WELCOME, "1");
    } catch (e) {}
  }
  function openWelcome() {
    openDialog(dW, $("#welcome-go"));
  }
  /** beim Start: nur für neue Nutzer (kein gespeicherter Stand vorhanden, Dialog noch nie geschlossen) */
  function maybeWelcome(hadState) {
    if (seen()) return;
    if (hadState) return markSeen();
    openWelcome();
  }
  dW.addEventListener("close", markSeen);
  $("#welcome-go").addEventListener("click", () => dW.close());
  $("#welcome-empty").addEventListener("click", () => {
    dW.close();
    app.newModel(true);
  });
  $("#welcome-keys").addEventListener("click", () => {
    dW.close();
    app.openKeys();
  });

  function showAbout() {
    $("#about-ver").textContent = ADM.VERSION;
    $("#about-formats").textContent =
      `Modelldatei ${ADM.schema.MODEL_FORMAT} (liest ${ADM.schema.KNOWN_MODEL.join(", ")}) · Exportdatei ad-modell-1 und ad-modell-2`;
    openDialog(dA);
  }
  $("#about-close").addEventListener("click", () => dA.close());
})(ADM.app);
