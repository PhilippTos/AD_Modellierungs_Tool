/* AD-Mod – Eigenschaften
   Eigenschaften des ausgewählten Eintrags. */
(function (app) {
  "use strict";
  const C = ADM.core;
  const { DT, CODED, CONF, STATUS, STRENGTH, csMigrate, csName, csValid, PROP_NAMES, CARD_PRESETS, allNodes, card, fullName } = ADM.core;
  const state = app.state;
  const {
    $,
    $$,
    el,
    shapeOf,
    tdot,
    normVs,
    vsText,
    ui,
    find,
    condSentence,
    nm,
    typeText,
    save,
    snapshot,
    change,
    provenanceSection,
    props,
    render,
    renderLight,
    selList,
    topSel,
    reveal,
    removeMany,
    duplicateMany,
    groupMany,
    addTerm,
    csPicker,
    propSet,
    openVsDialog,
    saveAsBlock,
    OVERLAP,
    euCs,
    refP,
    P_OV,
    P_COMMENT,
    propOf,
    typeLabel,
    bindText,
    vsFromBinding,
    bindingIssues,
    refState,
    setMapping,
    openRef,
    field,
    checkbox,
    UNDO_NOTE,
    ask,
    toast,
    iconButton,
    textIconButton,
  } = app;
  Object.assign(app, { selectBox, section, renderProps });

  // Eingaben wirken sofort (Fläche und Prüfung laufen mit); ein Rückgängig-Schritt je Feldbearbeitung
  function liveInput(val, apply, attrs, key, area) {
    const i = el(area ? "textarea" : "input");
    for (const [k, v] of Object.entries(attrs || {})) i.setAttribute(k, v);
    i.value = val == null ? "" : String(val);
    i.dataset.k = key;
    let snap = true;
    i.addEventListener("focus", () => {
      snap = true;
    });
    i.addEventListener("input", () => {
      if (snap) {
        snapshot();
        snap = false;
      }
      apply(i.value);
      save();
      renderLight();
    });
    return i;
  }
  // Textfeld wächst mit dem Inhalt (bis zu einer Höchsthöhe, danach rollt es)
  function growArea(t, maxPx) {
    const fit = () => {
      t.style.height = "auto";
      t.style.height = Math.min(t.scrollHeight + 2, maxPx || 420) + "px";
    };
    t.addEventListener("input", fit);
    requestAnimationFrame(fit);
    return t;
  }
  // zweisprachiges Feld: ein Eingabefeld mit Umschalter DE | EN. Vorgabe: Deutsch, sonst die Sprache mit Inhalt;
  // ein Punkt am Umschalter zeigt, dass die andere Sprache Inhalt hat. Die Wahl gilt je Eintrag und Feld (nur in dieser Sitzung).
  const langPick = new Map();
  function biField(label, obj, key, opts) {
    const o = opts || {},
      pk = (o.scope || "") + ":" + key,
      has = (l) => !!String(obj[l] || "").trim();
    const lang = langPick.get(pk) || (has("de") || !has("en") ? "de" : "en");
    const wrap = el("div", "fld bi"),
      head = el("div", "bi-h"),
      sw = el("div", "bi-sw");
    head.append(el("span", "bi-l", label));
    sw.setAttribute("role", "group");
    sw.setAttribute("aria-label", label + ": Sprache");
    for (const l of ["de", "en"]) {
      const b = el("button", "bi-b" + (l !== lang && has(l) ? " has" : ""), l.toUpperCase());
      b.type = "button";
      b.dataset.k = key + "-lang-" + l;
      b.setAttribute("aria-pressed", String(l === lang));
      b.title = (l === "de" ? "Deutsch" : "Englisch") + (has(l) ? " – mit Inhalt" : " – leer");
      b.addEventListener("click", () => {
        if (l === lang) return;
        langPick.set(pk, l);
        app.render();
        requestAnimationFrame(() => {
          const x = props.querySelector(`[data-k="${key}-${l}"]`);
          if (x) x.focus();
        });
      });
      sw.append(b);
    }
    head.append(sw);
    const inp = liveInput(
      obj[lang],
      (v) => {
        obj[lang] = v;
      },
      Object.assign(
        { lang, "aria-label": `${label} (${lang === "de" ? "Deutsch" : "Englisch"})` },
        lang === "en" && o.placeholderEn ? { placeholder: o.placeholderEn } : {},
      ),
      key + "-" + lang,
      !!o.area,
    );
    if (o.area) {
      inp.classList.add("desc-area");
      growArea(inp);
    }
    wrap.append(head, inp);
    if (o.note) wrap.append(el("div", "note", o.note));
    return wrap;
  }
  // Eingabefeld passend zum Datentyp (Datum, Zahl, Ja/Nein, sonst Text) – Werte bleiben Text wie in ART-DECOR®
  function typedInput(dtype, val, apply, key) {
    if (dtype === "boolean") return selectBox({ "": "–", true: "ja (true)", false: "nein (false)" }, val || "", (v) => change(() => apply(v)), key);
    const attrs =
      dtype === "date"
        ? { type: "date" }
        : dtype === "datetime"
          ? { placeholder: "z. B. 2026-12-15T10:30:00+01:00", "aria-label": "Datum/Zeit nach FHIR dateTime" }
          : dtype === "count"
            ? { type: "number", step: "1", inputmode: "numeric" }
            : ["decimal", "quantity", "duration", "currency"].includes(dtype)
              ? { type: "number", step: "any", inputmode: "decimal" }
              : {};
    return liveInput(val, apply, attrs, key);
  }
  // Wertangaben je Datentyp (wie valueDomain/property in ART-DECOR®); leer = keine Angabe
  const emptyConstraints = () => ({ minLength: null, maxLength: null, timePrecision: "", ranges: [], defaultValue: "" });
  function setConstraint(n, fn) {
    const c = n.constraints || emptyConstraints();
    fn(c);
    n.constraints = C.constraintsEmpty(c) ? null : c;
  }
  const numOrNull = (v, int) => {
    const t = String(v).trim().replace(",", ".");
    if (!t) return null;
    const x = Number(t);
    return Number.isFinite(x) && (!int || (Number.isInteger(x) && x >= 0)) ? x : null;
  };
  const constraintPreview = (n) => {
    const t = C.constraintText(n.constraints);
    return t ? "Zusammengefasst: " + t : "Noch keine Wertangaben – leere Felder gelten als „keine Angabe“.";
  };
  function constraintsSection(n) {
    if (n.type !== "item" || !n.dtype || CODED.has(n.dtype)) return null;
    const kinds = C.CONSTRAINT_KINDS[n.dtype] || [],
      c = n.constraints || emptyConstraints();
    const sec = section("werte", "Wertangaben");
    const ru = C.DT_RULES[n.dtype] || {};
    if (ru.hint) sec.append(el("div", "note c-fhir", ru.hint));
    if (kinds.includes("length")) {
      const two = el("div", "two");
      two.append(
        liveInput(
          c.minLength,
          (v) => setConstraint(n, (k) => (k.minLength = numOrNull(v, true))),
          { type: "number", min: "0", step: "1", "aria-label": "Mindestlänge", placeholder: "min." },
          "c-minlen",
        ),
        liveInput(
          c.maxLength,
          (v) => setConstraint(n, (k) => (k.maxLength = numOrNull(v, true))),
          { type: "number", min: "0", step: "1", "aria-label": "Höchstlänge", placeholder: "max." },
          "c-maxlen",
        ),
      );
      sec.append(field("Länge (Zeichen)", two));
    }
    if (kinds.includes("time")) {
      const exact = c.timePrecision.endsWith("!"),
        p = c.timePrecision.replace("!", "");
      // nur die Genauigkeiten, die der FHIR-Datentyp kennt; eine abweichende frühere Angabe bleibt sichtbar
      const allowed = C.precisionsOf(n.dtype);
      const opts = Object.assign(
        { "": "– keine Angabe –" },
        ...Object.entries(C.TIME_PRECISION)
          .filter(([k]) => allowed.includes(k) || k === p)
          .map(([k, l]) => ({ [k]: `${l} (${k})${allowed.includes(k) ? "" : " – nicht nach FHIR"}` })),
      );
      const ps = selectBox(opts, p, (v) => change(() => setConstraint(n, (k) => (k.timePrecision = v ? v + (exact ? "!" : "") : ""))), "c-time");
      const ex = checkbox("genau diese Genauigkeit (!)", exact, !p);
      ex.c.addEventListener("change", () => change(() => setConstraint(n, (k) => (k.timePrecision = p + (ex.c.checked ? "!" : "")))));
      sec.append(field("Zeitgenauigkeit", ps, "wie timeStampPrecision in ART-DECOR®"), ex.l);
    }
    if (kinds.includes("range")) {
      const box = el("div", "c-ranges");
      const head = el("div", "c-range c-head");
      head.append(el("span", null, "Minimum"), el("span", null, "Maximum"));
      if (kinds.includes("digits")) head.append(el("span", null, "Nachkommast."));
      if (kinds.includes("unit")) head.append(el("span", null, ru.unitLabel || "Einheit"));
      head.append(el("span"));
      if (c.ranges.length) box.append(head);
      c.ranges.forEach((r, i) => {
        const row = el("div", "c-range");
        const upd = (f) => (v) => setConstraint(n, (k) => f(k.ranges[i], v));
        row.append(
          liveInput(
            r.min,
            upd((x, v) => (x.min = numOrNull(v))),
            { type: "number", step: "any", "aria-label": "Minimum" },
            "c-min-" + i,
          ),
          liveInput(
            r.max,
            upd((x, v) => (x.max = numOrNull(v))),
            { type: "number", step: "any", "aria-label": "Maximum" },
            "c-max-" + i,
          ),
        );
        if (kinds.includes("digits"))
          row.append(
            liveInput(
              r.fractionDigits,
              upd((x, v) => (x.fractionDigits = numOrNull(v, true))),
              { type: "number", min: "0", step: "1", "aria-label": "Nachkommastellen" },
              "c-dig-" + i,
            ),
          );
        if (kinds.includes("unit"))
          row.append(
            liveInput(
              r.unit,
              upd((x, v) => (x.unit = v.trim())),
              Object.assign({ "aria-label": ru.unitLabel || "Einheit", placeholder: ru.unitHint || "z. B. kg" }, ru.units ? { list: "dl-ucum-time" } : {}),
              "c-unit-" + i,
            ),
          );
        const x = iconButton("close", "Wertebereich entfernen", "danger");
        x.addEventListener("click", () => change(() => setConstraint(n, (k) => k.ranges.splice(i, 1))));
        row.append(x);
        box.append(row);
      });
      const add = el("button", "btn sm", kinds.includes("unit") ? `+ ${ru.unitLabel || "Einheit"} / Wertebereich` : "+ Wertebereich");
      if (ru.units) {
        const dl = el("datalist");
        dl.id = "dl-ucum-time";
        ru.units.forEach((u) => dl.append(new Option(u, u)));
        box.append(dl);
      }
      add.addEventListener("click", () => change(() => setConstraint(n, (k) => k.ranges.push({ unit: "", min: null, max: null, fractionDigits: null }))));
      box.append(add);
      sec.append(
        field(
          kinds.includes("unit") ? `Wertebereiche je ${ru.unitLabel || "Einheit"}` : "Wertebereich",
          box,
          kinds.includes("unit") ? `je ${ru.unitLabel || "Einheit"} eine Zeile – in ART-DECOR® je eine property` : ru.integer ? "ganze Zahlen ≥ 0" : "",
        ),
      );
    }
    sec.append(
      field(
        "Vorgabewert",
        typedInput(n.dtype, c.defaultValue, (v) => setConstraint(n, (k) => (k.defaultValue = v)), "c-default"),
        "Wert, der ohne Angabe gilt (default)",
      ),
    );
    const pv = el("div", "preview", constraintPreview(n));
    pv.id = "c-preview";
    sec.append(pv);
    return sec;
  }
  // Auswahl mit Gruppen (optgroup): groups = [[Gruppenname, [[Wert, Text], …]], …]
  function groupedSelect(groups, val, onChange, key, placeholder) {
    const s = el("select");
    s.dataset.k = key;
    if (placeholder) {
      const o = new Option(placeholder, "");
      o.disabled = true;
      o.selected = !val;
      s.append(o);
    }
    for (const [label, items] of groups) {
      const g = el("optgroup");
      g.label = label;
      for (const [k, v] of items) {
        const o = new Option(v, k);
        if (k === val) o.selected = true;
        g.append(o);
      }
      s.append(g);
    }
    s.addEventListener("change", () => onChange(s.value));
    return s;
  }
  function selectBox(opts, val, onChange, key, placeholder) {
    const s = el("select");
    s.dataset.k = key;
    if (placeholder) {
      const o = new Option(placeholder, "");
      o.disabled = true;
      o.selected = !val;
      s.append(o);
    }
    for (const [k, v] of Object.entries(opts)) {
      const o = new Option(v, k);
      o.selected = k === val;
      s.append(o);
    }
    s.addEventListener("change", () => onChange(s.value));
    return s;
  }
  // Abschnitt mit einklappbarer Überschrift (Zustand je Abschnitt gemerkt)
  function section(id, title) {
    const s2 = el("section", "sec");
    s2.id = "sec-" + id;
    if (title) {
      const closed = ui.secClosed.includes(id) && state.focusSection !== id;
      if (closed) s2.classList.add("closed");
      const h4 = el("h4"),
        b = el("button", "sec-t", title);
      b.setAttribute("aria-expanded", !closed);
      b.addEventListener("click", () => {
        const i = ui.secClosed.indexOf(id);
        if (i >= 0) ui.secClosed.splice(i, 1);
        else ui.secClosed.push(id);
        s2.classList.toggle("closed");
        b.setAttribute("aria-expanded", i >= 0);
        save();
      });
      h4.append(b);
      s2.append(h4);
    }
    return s2;
  }
  // fester Kopf: Symbol, Name, Pfad (anklickbar) und Aktionen
  function propsHead(title, shape, sub, extra) {
    const hd = el("div", "props-head");
    const top = el("div", "props-h");
    if (shape) {
      shape.id = "props-shape";
      top.append(shape);
    }
    const h = el("h2", null, title);
    h.id = "props-title";
    top.append(h);
    const col = iconButton("collapseRight", "Eigenschaften ausblenden", "props-col");
    col.addEventListener("click", () => {
      ui.propsOpen = false;
      save();
      render();
    });
    top.append(col);
    hd.append(top);
    if (sub) hd.append(sub);
    if (extra) hd.append(extra);
    props.append(hd);
  }
  function crumbs(s2) {
    const nav = el("nav", "crumbs");
    nav.setAttribute("aria-label", "Pfad");
    const path = [];
    let x = s2;
    while (x && x.parent) {
      path.unshift(x.parent);
      x = find(x.parent.id);
    }
    if (!path.length) nav.append(el("span", null, "oberste Ebene"));
    path.forEach((p, i) => {
      if (i) nav.append(el("span", "sep", "›"));
      const b = el("button", null, p.name.de || "(ohne Namen)");
      b.addEventListener("click", () => {
        state.multi.clear();
        reveal(p.id);
      });
      nav.append(b);
    });
    return nav;
  }
  function addButton(kind, label, fn) {
    const b = el("button", "addb");
    b.append(tdot(kind), el("span", null, label));
    b.addEventListener("click", fn);
    return b;
  }
  function tbox(kind, title, onRemove) {
    const b = el("div", "tbox " + kind),
      h = el("div", "tbox-h");
    h.append(tdot(kind), el("span", null, title));
    if (onRemove) {
      const x = iconButton("close", "Entfernen", "danger");
      x.addEventListener("click", onRemove);
      h.append(x);
    }
    b.append(h);
    return b;
  }
  let propsFor;
  function renderProps() {
    const act = props.contains(document.activeElement) ? /** @type {any} */ (document.activeElement).dataset.k : null;
    props.replaceChildren();
    const key = selList().join(",");
    if (propsFor !== key) {
      props.scrollTop = 0;
      propsFor = key;
    }
    const s = state.sel && find(state.sel);
    if (state.multi.size > 1) multiProps();
    else if (!s) modelProps();
    else nodeProps(s);
    if (state.focusSection) {
      const sec = $("#sec-" + state.focusSection, props);
      if (sec) {
        sec.scrollIntoView({ block: "nearest" });
        sec.classList.remove("flash");
        void sec.offsetWidth;
        sec.classList.add("flash");
        if (state.focusSection !== "allg") {
          const ins = $$("input,textarea", sec);
          const inp = ins.find((x) => !x.value) || ins[0];
          if (inp) inp.focus({ preventScroll: true });
        }
      }
      state.focusSection = null;
    } else if (act) {
      const x = props.querySelector(`[data-k="${act}"]`);
      if (x) x.focus({ preventScroll: true });
    }
  }
  function multiProps() {
    const ids = selList(),
      nodes = ids
        .map((id) => find(id))
        .filter(Boolean)
        .map((f) => f.node);
    const groups = nodes.filter((n) => n.type === "group").length,
      items = nodes.length - groups;
    propsHead(`${nodes.length} Einträge ausgewählt`, null, el("div", "kind", `${groups} Gruppe(n), ${items} Element(e) – Änderungen gelten für alle`));
    const names = el("div", "msel-names");
    nodes.slice(0, 12).forEach((n) => {
      const c = el("span", "msel-chip");
      c.append(shapeOf(n, true), el("span", null, nm(n)));
      names.append(c);
    });
    if (nodes.length > 12) names.append(el("span", "note", `… und ${nodes.length - 12} weitere`));
    props.append(names);
    const same = (fn) => {
      const v = nodes.map(fn);
      return v.every((x) => x === v[0]) ? v[0] : null;
    };
    const g = section("allg", "Gemeinsam ändern");
    const cw = el("div", "qcs");
    CARD_PRESETS.forEach(([a, b]) => {
      const q = el("button", "qc", `${a}..${b}`);
      q.setAttribute(
        "aria-pressed",
        nodes.every((n) => n.min === a && n.max === b),
      );
      q.addEventListener("click", () =>
        change(() =>
          nodes.forEach((n) => {
            n.min = a;
            n.max = b;
            if (a > 0 && n.conf === "O") n.conf = "R";
            if (a === 0 && (n.conf === "R" || n.conf === "M")) n.conf = "O";
          }),
        ),
      );
      cw.append(q);
    });
    g.append(field("Kardinalität", cw));
    const r2 = el("div", "two");
    r2.append(
      field(
        "Konformanz",
        selectBox(
          CONF,
          same((n) => n.conf),
          (v) =>
            change(() =>
              nodes.forEach((n) => {
                n.conf = v;
                if (v === "M" && n.min < 1) n.min = 1;
                if (v === "NP") {
                  n.min = 0;
                  n.max = 0;
                }
              }),
            ),
          "m-conf",
          "– unterschiedlich –",
        ),
      ),
      field(
        "Status",
        selectBox(
          STATUS,
          same((n) => n.status),
          (v) =>
            change(() =>
              nodes.forEach((n) => {
                n.status = v;
              }),
            ),
          "m-status",
          "– unterschiedlich –",
        ),
      ),
    );
    g.append(r2);
    if (items)
      g.append(
        field(
          `Datentyp (für ${items} Element(e))`,
          selectBox(
            Object.fromEntries(Object.entries(DT).map(([a, b]) => [a, `${b} (${a})`])),
            (() => {
              const it = nodes.filter((n) => n.type === "item");
              return it.every((n) => n.dtype === it[0].dtype) ? it[0].dtype : null;
            })(),
            (v) =>
              change(() =>
                nodes.forEach((n) => {
                  if (n.type === "item") n.dtype = v;
                }),
              ),
            "m-dtype",
            "– unterschiedlich –",
          ),
        ),
      );
    // Eigenschaft für alle setzen (z. B. Arbeitspaket)
    const pr = el("div", "proprow");
    const pn = el("input");
    pn.placeholder = "Name, z. B. Arbeitspaket";
    pn.setAttribute("list", "prop-names-m");
    pn.value = "Arbeitspaket";
    const pv = el("input");
    pv.placeholder = "Wert";
    const ok = el("button", "btn sm", "Setzen");
    ok.title = "Eigenschaft bei allen gewählten Einträgen setzen";
    ok.addEventListener("click", () => {
      const k = pn.value.trim(),
        v = pv.value;
      if (!k) return;
      change(() =>
        nodes.forEach((n) => {
          const ex = n.props.find((x) => x.name === k);
          if (ex) ex.value = v;
          else n.props.push({ name: k, value: v });
        }),
      );
      toast(`„${k}“ bei ${nodes.length} Einträgen gesetzt`);
    });
    const dl = el("datalist");
    dl.id = "prop-names-m";
    PROP_NAMES.forEach((v) => dl.append(new Option(v)));
    pr.append(pn, pv, ok);
    g.append(el("div", "fld-l", "Eigenschaft für alle setzen"), pr, dl);
    props.append(g);
    const a = section("act", "Aktionen");
    const btn = (label, fn, cls) => {
      const b = el("button", "btn sm" + (cls ? " " + cls : ""), label);
      b.addEventListener("click", fn);
      a.append(b);
    };
    btn("In neue Gruppe zusammenfassen", () => groupMany(topSel()));
    btn("Duplizieren (Strg+D)", () => duplicateMany(topSel()));
    btn("Löschen (Entf)", () => removeMany(topSel()), "danger");
    btn("Auswahl aufheben (Esc)", () => {
      state.multi.clear();
      render();
    });
    a.append(el("div", "note", "Strg+C / Strg+X kopiert bzw. schneidet aus, Strg+V fügt beim gewählten Eintrag ein."));
    props.append(a);
  }
  function modelProps() {
    propsHead("Modell", null, el("div", "kind", "Kein Element gewählt – Einstellungen des Modells"));
    const a = section("allg", "Allgemein");
    a.append(
      biField("Name des Modells", state.model.name, "m", { scope: "model", placeholderEn: "optional" }),
      field(
        "Zielprojekt (Präfix in ART-DECOR®)",
        liveInput(
          state.model.target.project,
          (v) => {
            state.model.target.project = v;
          },
          { placeholder: "z. B. demo-" },
          "m-pr",
        ),
        "Für erste Tests ein Übungsprojekt verwenden.",
      ),
      field(
        "Zieldatensatz",
        liveInput(
          state.model.target.dataset,
          (v) => {
            state.model.target.dataset = v;
          },
          { placeholder: "Name des Datensatzes" },
          "m-ds",
        ),
        "wird beim ersten Import angelegt (nach Rückfrage)",
      ),
    );
    props.append(a);
    const st = section("stat", "Inhalt"),
      all = allNodes(state.model.nodes),
      grid = el("div", "stats");
    [
      ["Gruppen", all.filter((n) => n.type === "group").length],
      ["Elemente", all.filter((n) => n.type === "item").length],
      ["ValueSets", all.filter((n) => n.vs).length],
      ["feste Werte", all.filter((n) => n.fixed).length],
      ["Assoziationen", all.reduce((k, n) => k + n.ta.length, 0)],
      ["FHIR-Mappings", all.filter((n) => n.fhir).length],
      ["xBDT-Mappings", all.filter((n) => (C.mapGet(n, "xBDT") || "").trim()).length],
    ].forEach(([l, v]) => {
      const d = el("div");
      d.append(el("b", null, String(v)), l);
      grid.append(d);
    });
    st.append(grid);
    props.append(st);
    const hp = section("help", "So geht’s"),
      ul = el("ul", "help");
    [
      "Gruppe oder Element aus der Leiste auf die Fläche ziehen – auf eine Gruppe: hinein, auf ein Element: davor/danach",
      "Element anklicken: Schnellmenü mit allen Angaben als Text, Datentyp, Kardinalität und Terminologie",
      "VS, FV, TA oder FHIR auf ein Element ziehen – sie erscheinen als farbige Punkte; VS öffnet den ValueSet-Editor",
      "Formen und Farben erklärt die Legende (? unten rechts)",
      "Strg+Klick / Umschalt+Klick: mehrere auswählen · Strg+C/X/V: kopieren, ausschneiden, einfügen – auch eingerückter Text wird zur Struktur",
      "Strg+K: Befehlspalette (Aktionen, Bausteine, „Gehe zu“)",
      "Tastatur am Element: 1 · ? · * · + setzt die Kardinalität, N/G legt darunter an, Tab/Umschalt+Tab rückt ein/aus",
      "Oben auf der Fläche wählen, was markiert wird: Struktur, Terminologie, Prüfung, Änderungen, Referenz-Abgleich",
      "Doppelklick: umbenennen · Fläche ziehen: verschieben · Mausrad: zoomen (zur Mausposition)",
    ].forEach((t) => ul.append(el("li", null, t)));
    hp.append(ul);
    props.append(hp);
  }
  // Slice-Gruppe: Diskriminator (Art und Pfad) und Regel
  function slicingBox(n) {
    const box = el("div", "tbox slc-box"),
      sl = n.slicing;
    box.append(el("div", "tbox-h", "Slicing"));
    const two = el("div", "two");
    two.append(
      field(
        "Diskriminator",
        selectBox(C.SLICE_DISCRIMINATORS, sl.discriminator, (v) => change(() => (sl.discriminator = v)), "slc-disc"),
      ),
      field(
        "Pfad",
        liveInput(
          sl.path,
          (v) => {
            sl.path = v.trim();
          },
          { placeholder: "z. B. system" },
          "slc-path",
        ),
      ),
    );
    box.append(
      two,
      field(
        "Regel",
        selectBox(C.SLICE_RULES, sl.rules, (v) => change(() => (sl.rules = v)), "slc-rules"),
      ),
      el("div", "note", "Beispiel Identifikator: Diskriminator „Wert“, Pfad „system“ – jeder Slice nennt seine System-URL als Unterscheidungswert."),
    );
    return box;
  }
  // Slice (Unterelement einer Slice-Gruppe): Slice-Name und Unterscheidungswert
  function sliceBox(n, parent) {
    const box = el("div", "tbox slc-box"),
      sug = C.sliceNameFrom(n.name.en || n.name.de),
      sl = () => n.slice || (n.slice = { name: "", value: "" });
    box.append(el("div", "tbox-h", "Slice von „" + (parent.name.de || "…") + "“"));
    const nameIn = liveInput(
      n.slice ? n.slice.name : "",
      (v) => {
        sl().name = v.trim();
      },
      { placeholder: sug || "sliceName" },
      "slc-name",
    );
    const row = el("div", "slc-name");
    row.append(nameIn);
    if (sug && (!n.slice || n.slice.name !== sug)) {
      const b = el("button", "btn sm", "Vorschlag „" + sug + "“");
      b.type = "button";
      b.addEventListener("click", () => change(() => (sl().name = sug)));
      row.append(b);
    }
    const disc = parent.slicing.discriminator;
    box.append(field("Slice-Name", row, "für FHIR: Buchstaben, Ziffern, - und _"));
    if (disc === "value" || disc === "pattern")
      box.append(
        field(
          "Unterscheidungswert" + (parent.slicing.path ? " (" + parent.slicing.path + ")" : ""),
          liveInput(
            n.slice ? n.slice.value : "",
            (v) => {
              sl().value = v.trim();
            },
            { placeholder: parent.slicing.path === "system" ? "z. B. http://fhir.de/sid/…" : "" },
            "slc-value",
          ),
        ),
      );
    return box;
  }
  // Mapping zu einem anderen System (z. B. xBDT): Code(s), Angaben aus dem Katalog, Vorschläge, Kommentar
  function mappingSection(n, sys) {
    const K = ADM.catalog,
      def = C.MAP_SYSTEMS[sys],
      cat = app.catalogOf(sys),
      val = C.mapGet(n, sys) || "";
    const sec = section("map", "Mappings");
    const b = tbox("map", `${def.label}-Mapping`, () => change(() => C.mapSet(n, sys, null)));
    const inp = liveInput(
      val,
      (v) => C.mapSet(n, sys, v),
      Object.assign({ placeholder: `${def.code}, z. B. ${def.example || "…"}`, autocomplete: "off" }, cat ? { list: "dl-map-" + sys } : {}),
      "map-" + sys,
    );
    if (cat) {
      // Vorschlagsliste: Suche über Code und Bezeichnung (Browser-Liste, gefiltert beim Tippen)
      const dl = el("datalist");
      dl.id = "dl-map-" + sys;
      cat.entries.forEach((e) => dl.append(new Option(K.entryText(e), e.code)));
      b.append(dl);
    }
    b.append(field(def.code + (K.codesOf(val).length > 1 ? "en" : "") + " (mehrere mit Komma)", inp));
    // Angaben zu den eingetragenen Codes
    if (cat) {
      const m = K.index(cat);
      K.codesOf(val).forEach((code) => {
        const e = m.get(code),
          box = el("div", "map-info" + (e ? "" : " miss"));
        if (!e) box.append(el("b", null, code), el("span", null, ` – nicht im Katalog ${cat.system} ${cat.version}`));
        else {
          box.append(el("b", null, K.entryText(e)));
          const sa = [...new Set(e.uses.map((u) => (u.codes.length ? u.codes.join("/") : u.satzart) + (u.obligation ? " " + u.obligation : "")))];
          if (sa.length) box.append(el("div", "note", "Satzarten: " + sa.slice(0, 8).join(" · ") + (sa.length > 8 ? " …" : "")));
          if (e.typeText) box.append(el("div", "note", "Typ: " + e.typeText + (e.length ? ", Länge " + e.length : "")));
        }
        b.append(box);
      });
      // Vorschläge aus dem Namen (nur, wenn noch kein Code eingetragen ist)
      if (!val.trim()) {
        const sug = K.suggest(cat, n, 3);
        if (sug.length) {
          const row = el("div", "map-sug");
          row.append(el("span", "note", "Vorschläge:"));
          sug.forEach(({ e, via }) => {
            const x = el("button", "btn sm", K.entryText(e, via));
            x.type = "button";
            x.addEventListener("click", () => change(() => C.mapSet(n, sys, e.code)));
            row.append(x);
          });
          b.append(row);
        }
      }
    } else
      b.append(
        el("div", "note", `Kein ${def.label}-Katalog geladen – mit Datei › Mapping-Katalog laden gibt es Vorschläge und eine Prüfung der ${def.code}en.`),
      );
    b.append(
      field(
        "Kommentar",
        liveInput(C.mapComment(n, sys), (v) => C.mapSet(n, sys, C.mapGet(n, sys) || "", v), { placeholder: "optional" }, "map-com-" + sys),
        `Export als Eigenschaften „${C.mapPropName(sys)}“ und „${C.mapCommentName(sys)}“`,
      ),
    );
    sec.append(b);
    return sec;
  }
  function nodeProps(s) {
    const n = s.node;
    const sb = textIconButton("star", "Als Baustein", "btn sm");
    sb.title = "Als eigenen Baustein speichern (mit allen Unterelementen)";
    sb.addEventListener("click", () => saveAsBlock(n.id));
    const kind = el("div", "kind props-kind");
    kind.append(el("span", null, `${typeText(n)} · ${card(n)} · ${CONF[n.conf]}`), sb);
    propsHead(n.name.de || "(ohne Namen)", shapeOf(n), crumbs(s), kind);
    const g = section("allg", "Allgemein");
    g.append(biField("Name", n.name, "name", { scope: n.id, placeholderEn: "optional" }));
    const cw = el("div", "two");
    cw.append(
      liveInput(
        n.min,
        (v) => {
          const k = parseInt(v, 10);
          if (!isNaN(k) && k >= 0) n.min = k;
        },
        { inputmode: "numeric", title: "Minimum", "aria-label": "Minimum" },
        "min",
      ),
      liveInput(
        n.max,
        (v) => {
          const t = v.trim();
          if (t === "*" || t === "n") n.max = "*";
          else {
            const k = parseInt(t, 10);
            if (!isNaN(k) && k >= 0) n.max = k;
          }
        },
        { title: "Maximum (Zahl oder *)", "aria-label": "Maximum", placeholder: "* = unbegrenzt" },
        "max",
      ),
    );
    g.append(field("Kardinalität (min .. max)", cw));
    const pv = el("div", "preview");
    pv.id = "props-preview";
    pv.append("In ART-DECOR®: ", el("b", null, fullName(n, "de")));
    g.append(pv);
    const r2 = el("div", "two");
    r2.append(
      field(
        "Konformanz",
        selectBox(
          CONF,
          n.conf,
          (v) =>
            change(() => {
              n.conf = v;
              if (v === "M" && n.min < 1) n.min = 1;
              if (v === "NP") {
                n.min = 0;
                n.max = 0;
              }
            }),
          "conf",
        ),
      ),
      field(
        "Status",
        selectBox(
          STATUS,
          n.status,
          (v) =>
            change(() => {
              n.status = v;
            }),
          "status",
        ),
      ),
    );
    g.append(r2);
    if (n.type === "item")
      g.append(
        field(
          "Datentyp",
          groupedSelect(
            C.DT_GROUPS.map(([label, keys]) => [label, keys.map((a) => [a, `${DT[a]} – FHIR ${C.DT_FHIR[a]}`])]),
            n.dtype,
            (v) =>
              change(() => {
                n.dtype = v;
              }),
            "dtype",
            "– bitte wählen –",
          ),
        ),
      );
    if (n.type === "group")
      g.append(
        field(
          "Art",
          selectBox(
            { group: "Gruppe", choice: "Auswahl – aus den Unterelementen wählen", slices: "Slices – wiederholbares Element in benannte Teile zerlegen" },
            n.slicing ? "slices" : n.choice ? "choice" : "group",
            (v) => change(() => app.setGroupKind(n, v)),
            "gtype",
          ),
          n.choice
            ? "Die Kardinalität gibt an, wie viele Optionen gewählt werden: [1..1] genau eine, [1..*] mindestens eine. Name in ART-DECOR®: „…-Auswahl“."
            : n.slicing
              ? "Die Gruppe steht für das wiederholbare Element (z. B. Identifikator), jedes Unterelement ist ein Slice. Für FHIR: slicing am Element, sliceName an den Slices; in ART-DECOR® als Eigenschaften FHIR-Slicing-1 / FHIR-Slice-1."
              : "",
        ),
      );
    if (n.type === "group" && n.slicing) g.append(slicingBox(n));
    if (s.parent && s.parent.slicing) g.append(sliceBox(n, s.parent));
    if (n.conf === "C") g.append(condEditor(n));
    g.append(biField("Beschreibung", n.desc, "desc", { scope: n.id, area: true }));
    props.append(g);
    const addRow = [];
    const hasTerm = !!(n.vs || n.fixed || n.ta.length);
    const t = section("term", "Terminologie");
    if (n.type === "item") {
      const vsH = el("div");
      vsH.id = "sec-vs";
      if (n.vs) {
        const v = n.vs,
          b = tbox("vs", v.mode === "ref" ? "ValueSet (Verweis)" : "ValueSet", () =>
            change(() => {
              n.vs = null;
            }),
          );
        b.append(el("div", "vs-sum", vsText(v)));
        if (v.mode === "new" && v.concepts.length) {
          const ul = el("div", "vs-mini");
          v.concepts.slice(0, 6).forEach((c) => {
            const r = el("div");
            r.append(el("code", null, c.code || "?"), " " + (c.display || "–"));
            ul.append(r);
          });
          if (v.concepts.length > 6) ul.append(el("div", "note", `… und ${v.concepts.length - 6} weitere`));
          b.append(ul);
        }
        const ed = el("button", "btn sm", "ValueSet bearbeiten …");
        ed.addEventListener("click", () => openVsDialog(n.id));
        const wrap = el("div", "vs-edit");
        wrap.append(ed);
        b.append(wrap);
        vsH.append(b);
      } else addRow.push(addButton("vs", "ValueSet", () => addTerm("vs", n.id)));
      const fvH = el("div");
      fvH.id = "sec-fv";
      if (n.fixed) {
        const b = tbox("fv", "Fester Wert", () =>
          change(() => {
            n.fixed = null;
          }),
        );
        if (CODED.has(n.dtype)) {
          b.append(el("div", "note", "Fester Code statt festem Text – z. B. ein Ad-hoc-Code aus einem projekteigenen Codesystem."));
          const two = el("div", "two");
          two.append(
            field(
              "Code",
              liveInput(
                n.fixed.code,
                (v) => {
                  n.fixed.code = v;
                },
                {},
                "fv-code",
              ),
            ),
            field(
              "Codesystem",
              csPicker(
                n.fixed.system,
                propSet((v) => {
                  n.fixed.system = v;
                }),
              ),
            ),
          );
          b.append(
            two,
            field(
              "Anzeigename",
              liveInput(
                n.fixed.display,
                (v) => {
                  n.fixed.display = v;
                },
                {},
                "fv-disp",
              ),
            ),
          );
        } else
          b.append(
            field(
              "Wert",
              typedInput(
                n.dtype,
                n.fixed.value,
                (v) => {
                  n.fixed.value = v;
                },
                "fv-val",
              ),
            ),
          );
        fvH.append(b);
      } else addRow.push(addButton("fv", "Fester Wert", () => addTerm("fv", n.id)));
      t.append(vsH, fvH);
    }
    const taH = el("div");
    taH.id = "sec-ta";
    n.ta.forEach((a, i) => {
      const b = tbox("ta", "Terminologie-Assoziation" + (n.ta.length > 1 ? " " + (i + 1) : ""), () =>
        change(() => {
          n.ta.splice(i, 1);
        }),
      );
      const two = el("div", "two");
      two.append(
        field(
          "Code",
          liveInput(
            a.code,
            (v) => {
              a.code = v;
            },
            {},
            "ta-code-" + i,
          ),
        ),
        field(
          "Codesystem",
          csPicker(
            a.system,
            propSet((v) => {
              a.system = v;
            }),
          ),
        ),
      );
      b.append(
        two,
        field(
          "Anzeigename",
          liveInput(
            a.display,
            (v) => {
              a.display = v;
            },
            {},
            "ta-disp-" + i,
          ),
        ),
      );
      taH.append(b);
    });
    if (n.ta.length) taH.append(addButton("ta", "weitere Assoziation", () => addTerm("ta", n.id)));
    else addRow.push(addButton("ta", "Assoziation", () => addTerm("ta", n.id)));
    t.append(taH);
    if (hasTerm) props.append(t);
    const wa = constraintsSection(n);
    if (wa) props.append(wa);
    const vg = specsSection(n, addRow);
    if (vg) props.append(vg);
    const hs = provenanceSection(n);
    if (hs) props.append(hs);
    if (state.REF) props.append(refSection(n));
    if (n.fhir != null) {
      const f = section("fhir", "FHIR");
      const b = tbox("fhir", "FHIR-Mapping", () =>
        change(() => {
          n.fhir = null;
        }),
      );
      b.append(
        field(
          "Pfad im FHIR-Profil",
          liveInput(
            n.fhir,
            (v) => {
              n.fhir = v;
            },
            { placeholder: "z. B. Condition.code" },
            "fhir",
          ),
          "Export als Eigenschaft „FHIR-Mapping-1“",
        ),
      );
      f.append(b);
      props.append(f);
    } else addRow.push(addButton("fhir", "FHIR-Mapping", () => addTerm("fhir", n.id)));
    if (C.mapGet(n, "xBDT") !== null) props.append(mappingSection(n, "xBDT"));
    else addRow.push(addButton("map", "xBDT-Mapping", () => addTerm("map", n.id)));
    // Mapping-Eigenschaften des Referenzmodells stehen im Abschnitt „Referenz“
    const isRefProp = (p) => (state.REF && p.name.startsWith(refP() + "-Mapping")) || C.isMapProp(p.name); // eigene Abschnitte
    const m = section("more", "Weitere Eigenschaften");
    n.props.forEach((p, i) => {
      if (isRefProp(p)) return;
      const r = el("div", "proprow");
      const x = iconButton("close", "Entfernen", "danger");
      x.addEventListener("click", () =>
        change(() => {
          n.props.splice(i, 1);
        }),
      );
      r.append(
        liveInput(
          p.name,
          (v) => {
            p.name = v;
          },
          { placeholder: "Name", list: "prop-names", "aria-label": "Name der Eigenschaft" },
          "pn-" + i,
        ),
        liveInput(
          p.value,
          (v) => {
            p.value = v;
          },
          { placeholder: "Wert", "aria-label": "Wert" },
          "pv-" + i,
        ),
        x,
      );
      m.append(r);
    });
    const pdl = el("datalist");
    pdl.id = "prop-names";
    PROP_NAMES.forEach((v) => pdl.append(new Option(v)));
    const addProp = () => {
      change(() => {
        n.props.push({ name: n.props.some((p) => p.name === "Arbeitspaket") ? "" : "Arbeitspaket", value: "" });
      });
      const last = $$("#sec-more .proprow input", props).slice(-1)[0];
      if (last) last.focus();
    };
    m.append(pdl);
    if (n.props.some((p) => !isRefProp(p))) {
      const add = el("button", "btn sm", "+ Eigenschaft");
      add.addEventListener("click", addProp);
      m.append(add);
      props.append(m);
    } else {
      const ab = el("button", "addb", "+ Eigenschaft");
      ab.addEventListener("click", addProp);
      addRow.push(ab);
      props.append(pdl);
    }
    if (addRow.length) {
      const ar = section("add", "Hinzufügen");
      const w = el("div", "add-row");
      addRow.forEach((x) => w.append(x));
      ar.append(w);
      props.append(ar);
    }
  }

  // Vorgaben: Obligation (Verbindlichkeit) und vorgesehene Codesysteme – eigene Angaben, aus dem Referenzmodell vorbelegt und abgeglichen
  const OBL_OPTS = { "": "–", SHALL: "muss (SHALL)", SHOULD: "soll (SHOULD)", MAY: "kann (MAY)" };
  function specsSection(n, addRow) {
    const rs = state.REF ? refState(n) : null,
      euO = rs && rs.r ? rs.r.obl : null;
    if (!n.obl) addRow.push(addButton("obl", "Obligation", () => addTerm("obl", n.id)));
    if (n.type === "item" && !n.cs) addRow.push(addButton("cs", "Codesysteme", () => addTerm("cs", n.id)));
    if (!n.obl && !n.cs) return null;
    const sec = section("vorg", "Vorgaben");
    if (n.obl) {
      const o = n.obl,
        oh = el("div");
      oh.id = "sec-obl";
      const b = tbox("obl", "Obligation", () =>
        change(() => {
          n.obl = null;
        }),
      );
      const grid = el("div", "obl-grid");
      C.OBL_ACTS.forEach(([k, l]) =>
        grid.append(
          field(
            k === "prod" ? "Erzeuger: befüllen können" : `Empfänger: ${l}`,
            selectBox(
              OBL_OPTS,
              o[k],
              (v) =>
                change(() => {
                  o[k] = v;
                }),
              "obl-" + k,
            ),
          ),
        ),
      );
      b.append(
        grid,
        field(
          "Quelle",
          liveInput(
            o.src,
            (v) => {
              o.src = v.trim().replace(/[^\w.-]/g, "");
            },
            { placeholder: state.REF ? "z. B. " + refP() : "z. B. EHDS-1.0.0" },
            "obl-src",
          ),
          "bestimmt den Namen der Eigenschaft in ART-DECOR®",
        ),
      );
      const ob = C.oblProp(n);
      b.append(el("div", "preview", ob ? `In ART-DECOR®: ${ob.name} = ${ob.value}` : "Noch keine Angabe – wird erst mit einer Auswahl exportiert."));
      if (euO && JSON.stringify([o.prod, o.disp, o.proc]) !== JSON.stringify([euO.prod || "", euO.disp || "", euO.proc || ""])) {
        const eb = el("button", "btn sm", "EU-Vorgabe übernehmen");
        eb.title = C.oblText(euO);
        eb.addEventListener("click", () =>
          change(() => {
            n.obl = Object.assign({ prod: "", disp: "", proc: "", src: refP() }, euO, { src: refP() });
          }),
        );
        b.append(el("div", "note", "EU: " + C.oblText(euO)), eb);
      }
      oh.append(b);
      sec.append(oh);
    }
    if (n.cs) {
      const ch = el("div");
      ch.id = "sec-cs";
      const b = tbox("cs", "Codesysteme", () =>
        change(() => {
          n.cs = null;
        }),
      );
      const list = el("div", "cs-list");
      n.cs.forEach((x, i) => {
        const t = C.CS_TABLE.find((c) => c.id === x),
          chip = el("div", "cs-chip" + (csValid(x) ? "" : " bad"));
        chip.append(el("b", null, csName(x)), el("code", null, x));
        if (t) chip.title = C.CS_Q[t.q] + (t.note ? " – " + t.note : "");
        const rm = iconButton("close", "Entfernen", "danger");
        rm.addEventListener("click", () =>
          change(() => {
            n.cs.splice(i, 1);
          }),
        );
        chip.append(rm);
        list.append(chip);
        if (t && t.note) list.append(el("div", "note", "↳ " + t.note));
      });
      if (!n.cs.length) list.append(el("div", "note", "Noch kein Codesystem – unten auswählen."));
      // Auswahl: bekannte Codesysteme aus der Tabelle, sonst OID/URL
      const known = [...new Map(C.CS_TABLE.map((c) => [c.id, c])).values()].filter((c) => !n.cs.includes(c.id));
      const pick = el("select");
      pick.setAttribute("aria-label", "Codesystem hinzufügen");
      pick.append(new Option("+ Codesystem hinzufügen …", ""));
      known.forEach((c) => pick.append(new Option(`${c.name} · ${c.id}`, c.id)));
      pick.append(new Option("Andere: OID oder URL eingeben …", "__other"));
      const other = el("div", "cs-other");
      other.hidden = true;
      const oi = el("input");
      oi.placeholder = "OID oder URL";
      oi.setAttribute("aria-label", "Codesystem (OID oder URL)");
      const ok = el("button", "btn sm", "Hinzufügen");
      const addCs = (v) => {
        v = csMigrate(v);
        if (!v || n.cs.includes(v)) return;
        change(() => {
          n.cs.push(v);
        });
      };
      ok.addEventListener("click", () => addCs(oi.value));
      oi.addEventListener("keydown", (e) => {
        if (e.key === "Enter") addCs(oi.value);
      });
      other.append(oi, ok);
      pick.addEventListener("change", () => {
        if (pick.value === "__other") {
          other.hidden = false;
          oi.focus();
        } else if (pick.value) addCs(pick.value);
      });
      b.append(list, pick, other);
      const acts = el("div", "cs-acts");
      if (n.cs.length && !n.vs) {
        const vb = el("button", "btn sm", "ValueSet mit diesen Codesystemen anlegen …");
        vb.addEventListener("click", () =>
          openVsDialog(
            n.id,
            normVs({
              displayName: { de: n.name.de || "" },
              strength: rs && rs.r && rs.r.binding && STRENGTH[rs.r.binding.st] ? rs.r.binding.st : "required",
              includes: n.cs.slice(),
            }),
          ),
        );
        acts.append(vb);
      }
      if (n.cs.length && n.vs && n.vs.mode === "new") {
        const own = new Set(n.vs.includes.concat(n.vs.concepts.map((c) => c.system))),
          miss = n.cs.filter((x) => !own.has(x));
        if (miss.length) {
          const ab = el("button", "btn sm", `Im ValueSet ergänzen (${miss.map(csName).join(", ")})`);
          ab.title = "als ganze Codesysteme ins ValueSet aufnehmen";
          ab.addEventListener("click", () =>
            change(() => {
              miss.forEach((x) => n.vs.includes.push(x));
            }),
          );
          acts.append(ab);
        }
      }
      const eu = euCs(n);
      if (eu && eu.some((x) => !n.cs.includes(x))) {
        const eb = el("button", "btn sm", "EU-Empfehlung übernehmen");
        eb.title = eu.map(csName).join(", ");
        eb.addEventListener("click", () =>
          change(() => {
            eu.forEach((x) => {
              if (!n.cs.includes(x)) n.cs.push(x);
            });
          }),
        );
        acts.append(eb);
      }
      if (acts.childNodes.length) b.append(acts);
      ch.append(b);
      sec.append(ch);
    }
    return sec;
  }

  // Bedingung: Regeln „wenn … dann …“, sonst …, dazu Freitext – als Satz an die Beschreibung angehängt
  const COND_OP = { present: "ist angegeben", absent: "ist nicht angegeben", equals: "hat den Wert" };
  function condEditor(n) {
    const box = el("div", "cond");
    box.id = "sec-cond";
    box.append(el("div", "cond-h", "Bedingung"));
    if (!n.condition) {
      const b = el("button", "addb", "+ Bedingung festlegen");
      b.addEventListener("click", () =>
        change(() => {
          n.condition = { rules: [{ ref: "", op: "present", value: "", then: "R" }], otherwise: "O", text: "" };
        }),
      );
      box.append(b, el("div", "note", "Ohne Bedingung meldet die Prüfung eine Warnung."));
      return box;
    }
    const c = n.condition,
      own = new Set(allNodes([n]).map((x) => x.id));
    const opts = { "": "– Element wählen –" };
    const walk = (l, path) =>
      l.forEach((x) => {
        const p = path.concat(x.name.de || "(ohne Namen)");
        if (!own.has(x.id)) opts[x.id] = p.slice(-2).join(" › ");
        walk(x.children || [], p);
      });
    walk(state.model.nodes, []);
    c.rules.forEach((r, i) => {
      const row = el("div", "cond-row");
      row.append(el("span", "cond-w", i ? "oder wenn" : "Wenn"));
      const ref = selectBox(
        opts,
        r.ref,
        (v) =>
          change(() => {
            r.ref = v;
          }),
        "cr-" + i,
      );
      const op = selectBox(
        COND_OP,
        r.op,
        (v) =>
          change(() => {
            r.op = v;
          }),
        "co-" + i,
      );
      row.append(ref, op);
      if (r.op === "equals")
        row.append(
          liveInput(
            r.value,
            (v) => {
              r.value = v;
            },
            { placeholder: "Code oder Wert" },
            "cv-" + i,
          ),
        );
      row.append(
        el("span", "cond-w", "dann"),
        selectBox(
          { R: "erforderlich (R)", M: "verpflichtend (M)", NP: "nicht erlaubt (NP)" },
          r.then,
          (v) =>
            change(() => {
              r.then = v;
            }),
          "cd-" + i,
        ),
      );
      const x = iconButton("close", "Regel entfernen", "danger");
      x.addEventListener("click", () =>
        change(() => {
          c.rules.splice(i, 1);
        }),
      );
      row.append(x);
      box.append(row);
    });
    const add = el("button", "btn sm", "+ Regel");
    add.addEventListener("click", () =>
      change(() => {
        c.rules.push({ ref: "", op: "present", value: "", then: "R" });
      }),
    );
    const sonst = el("div", "cond-row");
    sonst.append(
      el("span", "cond-w", "Sonst"),
      selectBox(
        { O: "optional (O)", NP: "nicht erlaubt (NP)" },
        c.otherwise,
        (v) =>
          change(() => {
            c.otherwise = v;
          }),
        "cs",
      ),
      add,
    );
    box.append(
      sonst,
      field(
        "Ergänzender Text",
        liveInput(
          c.text,
          (v) => {
            c.text = v;
          },
          { placeholder: "z. B. Begründung oder Sonderfall" },
          "ct",
          true,
        ),
      ),
    );
    const pv = el("div", "preview");
    pv.append("An die Beschreibung angehängt: ");
    const b = el("b", null, condSentence(n) || "(noch keine Bedingung)");
    b.id = "cond-preview";
    pv.append(b);
    const rm = el("button", "btn sm danger", "Bedingung entfernen");
    rm.addEventListener("click", () =>
      change(() => {
        n.condition = null;
      }),
    );
    box.append(pv, rm);
    return box;
  }

  function refSection(n) {
    const sec = section("ref", `Referenz ${state.REF.label} ${state.REF.version}`),
      rs = refState(n);
    if (!rs || rs.st === "zusatz") {
      sec.append(el("div", "note", "Kein Gegenstück im Referenzmodell – gilt als zusätzlich."));
      const b = el("button", "btn sm", "EU-Element zuordnen …");
      b.addEventListener("click", () => {
        state.pickFor = n.id;
        openRef();
        toast("Links das passende EU-Element anklicken");
      });
      sec.append(b);
      return sec;
    }
    const box = el("div", "tbox ref " + rs.st);
    const h = el("div", "tbox-h");
    h.append(el("code", null, rs.key));
    const x = iconButton("close", "Zuordnung lösen", "danger");
    x.addEventListener("click", () => setMapping(n.id, null));
    h.append(x);
    box.append(h);
    if (rs.r)
      box.append(el("div", "note", `${rs.r.min}..${rs.r.max} · ${rs.r.kind === "ref" ? typeLabel(rs.r.target) : rs.r.types.join("|")} – ${rs.r.short || ""}`));
    if (rs.r && rs.r.obl) {
      const ol = el("div", "ref-bline");
      ol.append(tdot("obl"), el("span", null, "EU-Obligation: " + C.oblText(rs.r.obl)));
      box.append(ol);
    }
    if (rs.r && rs.r.req) box.append(el("div", "note", "Herkunft: " + rs.r.req));
    if (rs.r && rs.r.com) box.append(el("div", "note", "Kommentar: " + rs.r.com));
    else box.append(el("div", "note", "Pfad nicht im geladenen Referenzmodell."));
    if (rs.r && rs.r.binding) {
      const bl = el("div", "ref-bline");
      bl.append(tdot("vs"), el("span", null, "EU-Bindung: " + bindText(rs.r.binding)));
      if (n.type === "item" && CODED.has(n.dtype)) {
        const tb = el("button", "btn sm", n.vs ? "EU-Bindung übernehmen (ersetzt ValueSet)" : "EU-Bindung übernehmen");
        tb.addEventListener("click", async () => {
          if (
            n.vs &&
            !(await ask({
              title: "ValueSet ersetzen?",
              text: "Das vorhandene ValueSet wird durch ein neues aus der EU-Bindung ersetzt.",
              note: UNDO_NOTE,
              ok: "Ersetzen",
              danger: true,
            }))
          )
            return;
          change(() => {
            n.vs = normVs(vsFromBinding(rs.r));
          });
          toast("EU-Bindung als ValueSet übernommen");
        });
        bl.append(tb);
      }
      box.append(bl);
      bindingIssues(n, rs.r).forEach((t) => box.append(el("div", "note bind-hint", "⚠ " + t)));
    }
    box.append(
      field(
        "Overlap",
        selectBox(
          OVERLAP,
          OVERLAP[rs.stored] ? rs.stored : rs.sug,
          (v) =>
            change(() => {
              n.props = n.props.filter((p) => p.name !== P_OV());
              n.props.push({ name: P_OV(), value: v });
            }),
          "ref-ov",
        ),
        rs.sug ? `nach Struktur: ${rs.sug}` : "",
      ),
    );
    box.append(
      field(
        "Kommentar",
        liveInput(
          propOf(n, P_COMMENT()),
          (v) => {
            const e = n.props.find((p) => p.name === P_COMMENT());
            if (e) e.value = v;
            else n.props.push({ name: P_COMMENT(), value: v });
          },
          { placeholder: "optional" },
          "ref-kom",
        ),
      ),
    );
    const re = el("button", "btn sm", "Anderes EU-Element …");
    re.addEventListener("click", () => {
      state.pickFor = n.id;
      openRef();
    });
    box.append(re);
    sec.append(box);
    return sec;
  }

  Object.assign(app, { constraintPreview });
})(ADM.app);
