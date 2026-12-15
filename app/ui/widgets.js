/* AD-Mod – Bedienelemente
   Meldungen, eigene Rückfragen statt confirm()/prompt(), Formularfelder. */
(function (app) {
  "use strict";
  const { $, el, icon } = app;
  Object.assign(app, { field, download, checkbox, choose, toast, iconButton, textIconButton, openDialog });

  // ---------- Knöpfe: fünf Arten – .btn, .btn.primary, .btn.danger, .btn-icon (nur Symbol), .btn-link (Textlink); Größe .sm ----------
  /** Knopf nur mit Symbol; label erscheint als Tooltip und für Screenreader. */
  function iconButton(name, label, cls) {
    const b = el("button", "btn-icon" + (cls ? " " + cls : ""));
    b.type = "button";
    b.title = label;
    b.setAttribute("aria-label", label);
    b.append(icon(name));
    return b;
  }

  /** Knopf mit Symbol und Text. */
  function textIconButton(name, text, cls) {
    const b = el("button", cls || null);
    b.type = "button";
    b.append(icon(name), document.createTextNode(text));
    return b;
  }

  // ---------- Dialoge: einheitlich öffnen ----------
  // Schließen-Knopf im Kopf, Fokus auf das erste Bedienelement (oder focusEl), nach dem Schließen zurück zum Auslöser; Esc schließt.
  function openDialog(d, focusEl) {
    const h = d.querySelector(".dlg-h");
    if (h && !h.querySelector(".dlg-x")) {
      const x = iconButton("close", "Schließen", "dlg-x");
      x.addEventListener("click", () => d.close());
      h.append(x);
    }
    if (!d.dataset.dlg) {
      d.dataset.dlg = "1";
      d.addEventListener("close", () => {
        const back = d.dlgBack;
        d.dlgBack = null;
        if (back && back !== document.body && back.isConnected && typeof back.focus === "function") back.focus();
        else if (d.contains(document.activeElement)) /** @type {any} */ (document.activeElement).blur(); // Fokus nicht im geschlossenen Dialog lassen
      });
    }
    if (!d.open) {
      d.dlgBack = document.activeElement;
      d.showModal();
    }
    const f =
      focusEl ||
      d.querySelector("[autofocus]") ||
      d.querySelector(".dlg-b input:not([type=hidden]):not([disabled]), .dlg-b select, .dlg-b textarea") ||
      d.querySelector(".dlg-f .btn.primary") ||
      d.querySelector(".dlg-f .btn");
    if (f) f.focus();
  }

  // ---------- Eigenschaften des ausgewählten Objekts ----------
  function field(label, ctrl, note) {
    const f = el("label", "fld");
    f.append(el("span", null, label), ctrl);
    if (note) f.append(el("div", "note", note));
    return f;
  }
  function download(name, data) {
    const a = el("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function checkbox(label, on, dis) {
    const l = el("label", "opt"),
      c = el("input");
    c.type = "checkbox";
    c.checked = on;
    c.disabled = !!dis;
    l.append(c, el("span", null, label));
    return { l, c };
  }

  // ---------- Eigene Rückfragen statt confirm()/prompt(): mit Folgen und dem Hinweis, ob Rückgängig möglich ist ----------
  const TOOL = { name: "AD-Mod", version: ADM.VERSION };
  const UNDO_NOTE = "Rückgängig mit Strg+Z ist möglich.",
    NO_UNDO_NOTE = "Das lässt sich nicht rückgängig machen.";
  // buttons: [{ label, value, cls, focus }]; Esc oder Schließen ergibt null. Mit input wird der eingegebene Text zurückgegeben (value "@input").
  function choose(o) {
    return new Promise((resolve) => {
      const d = el("dialog", "ask-dlg" + (o.danger ? " danger" : ""));
      d.setAttribute("aria-label", o.title);
      const h = el("div", "dlg-h");
      h.append(el("h2", null, o.title));
      const b = el("div", "dlg-b");
      if (o.text) b.append(el("p", null, o.text));
      if (o.list && o.list.length) {
        const ul = el("ul", "ask-list");
        o.list.slice(0, 12).forEach((x) => ul.append(el("li", null, x)));
        if (o.list.length > 12) ul.append(el("li", "more", `… und ${o.list.length - 12} weitere`));
        b.append(ul);
      }
      let inp = null;
      if (o.input) {
        inp = el("input", "ask-in");
        inp.value = o.input.value || "";
        inp.setAttribute("aria-label", o.input.label || o.title);
        const l = el("label", "fld");
        l.append(el("span", null, o.input.label || ""), inp);
        b.append(l);
      }
      if (o.note) b.append(el("p", "ask-note" + (o.irreversible ? " irr" : ""), o.note));
      const f = el("div", "dlg-f");
      let result = null,
        first = null;
      const finish = (v) => {
        result = v === "@input" ? inp.value : v;
        d.close();
      };
      o.buttons.forEach((bt) => {
        const x = el("button", "btn" + (bt.cls ? " " + bt.cls : ""), bt.label);
        x.type = "button";
        x.addEventListener("click", () => finish(bt.value));
        f.append(x);
        if (bt.focus) first = x;
      });
      if (inp)
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            finish("@input");
          }
        });
      d.addEventListener("close", () => {
        d.remove();
        resolve(result);
      });
      d.append(h, b, f);
      document.body.append(d);
      openDialog(d, inp || first || f.lastChild);
      if (inp) inp.select();
    });
  }
  const ask = (o) =>
    choose(
      Object.assign({}, o, {
        buttons: [
          { label: o.cancel || "Abbrechen", value: false, focus: !!o.irreversible },
          { label: o.ok || "OK", value: true, cls: o.danger ? "danger strong" : "primary", focus: !o.irreversible },
        ],
      }),
    ).then((v) => v === true);
  const askText = (o) =>
    choose(
      Object.assign({}, o, {
        input: { value: o.value, label: o.label },
        buttons: [
          { label: "Abbrechen", value: null },
          { label: o.ok || "OK", value: "@input", cls: "primary" },
        ],
      }),
    );
  const notice = (o) => choose(Object.assign({}, o, { buttons: [{ label: "OK", value: true, cls: "primary", focus: true }] }));
  const problems = (title, text, errs) => notice({ title, text, list: errs.map((x) => `${x.where}: ${x.text}`) });

  // ---------- Meldungen ----------
  function toast(msg, actLabel, act) {
    const t = el("div", "toast");
    t.append(el("span", null, msg));
    if (actLabel) {
      const b = el("button", null, actLabel);
      b.addEventListener("click", () => {
        act();
        t.remove();
      });
      t.append(b);
    }
    $("#toasts").append(t);
    setTimeout(() => t.remove(), 4200);
  }

  Object.assign(app, { TOOL, UNDO_NOTE, NO_UNDO_NOTE, ask, askText, notice, problems });
})(ADM.app);
