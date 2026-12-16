/* AD-Mod – Grundlagen
   DOM-Hilfen, Bibliotheksbezüge, Symbole. */
window.ADM.app = { state: {} };

(function (app) {
  "use strict";
  Object.assign(app, { el, makeShape, tdot, icon, fillIcons });

  /** @type {(s: string, r?: ParentNode) => any} */
  const $ = (s, r = document) => r.querySelector(s);
  /** @type {(s: string, r?: ParentNode) => any[]} */
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  /** @returns {any} */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- Fachliche Listen und reine Hilfen: lib/core.js (Logik ohne DOM, getestet mit tests/run.js) ----------

  // ---------- Bildsprache ----------
  const svg = (body, fill) =>
    `<svg viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const ICON = {
    group: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
    code: svg('<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15"/>'),
    text: svg('<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>'),
    date: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    datetime: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    quantity: svg('<path d="M4 17 17 4l3 3L7 20z"/><path d="M8 13l2 2M11 10l2 2M14 7l2 2"/>'),
    boolean: svg('<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle cx="16.5" cy="12" r="2.6" fill="currentColor"/>'),
    identifier: svg(
      '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6 16c1-1.6 5-1.6 6 0M14.5 10h3.5M14.5 13.5h2.5"/>',
    ),
  };
  ICON.choice = svg(
    '<path d="M12 20v-6M12 14 6 6M12 14l6-8"/><circle cx="6" cy="5" r="1.6" fill="currentColor"/><circle cx="18" cy="5" r="1.6" fill="currentColor"/>',
  );
  // Slice-Gruppe: ein Element, in Teile zerlegt
  // Slice-Gruppe: Tortendiagramm mit herausgezogenem Stück (übliches Bild für „Slice“)
  ICON.slices = svg('<path d="M10.5 4.6A8 8 0 1 0 19.4 13.5H10.5z"/><path d="M13.5 2.6a8 8 0 0 1 7.9 7.9h-7.9z"/>');
  const GLYPH = { string: "Aa", count: "123", decimal: "1,5", ordinal: "1.2", duration: "Du", ratio: "a:b", currency: "€", blob: "01", complex: "{ }" };
  const TERM = {
    vs: {
      label: "ValueSet",
      icon: svg(
        '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.4" fill="currentColor"/><circle cx="4.5" cy="12" r="1.4" fill="currentColor"/><circle cx="4.5" cy="18" r="1.4" fill="currentColor"/>',
      ),
    },
    fv: { label: "Fester Wert", icon: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>') },
    ta: {
      label: "Terminologie-Assoziation",
      icon: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    },
    obl: { label: "Obligation", icon: svg('<path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>') },
    cs: { label: "Codesysteme", icon: svg('<path d="M5 4h4v16H5zM10 4h4v16h-4z"/><path d="m15.5 4.6 3.6-.9 3 15.6-3.6.8z"/>') },
    map: { label: "Mapping (xBDT)", icon: svg('<path d="M4 8h12M12 4l4 4-4 4"/><path d="M20 16H8M12 12l-4 4 4 4"/>') },
    fhir: {
      label: "FHIR-Mapping",
      icon: svg('<path d="M12 2.5c.8 3.6 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4 1.8-6.4 1.6 1 2.6 2.6 2.7 4.4 1-1.8 1.4-5.3 1-9z"/>', true),
    },
  };
  const isMulti = (n) => n.max === "*" || +n.max > 1;
  function makeShape(o) {
    const s = el(
      "span",
      "shape " +
        (o.group ? "grp" : o.dtype ? "itm" : "unt") +
        (o.group && o.choice ? " chc" : "") +
        (o.group && o.slices ? " slc" : "") +
        " cf-" +
        (o.conf || "R") +
        (o.multi ? " multi" : "") +
        (o.small ? " sm" : ""),
    );
    const ic = o.group ? (o.slices ? ICON.slices : o.choice ? ICON.choice : ICON.group) : o.dtype ? ICON[o.dtype] : null;
    if (ic) s.innerHTML = ic;
    else s.append(el("span", "gl", o.dtype ? GLYPH[o.dtype] || "?" : "?"));
    return s;
  }
  const shapeOf = (n, small) =>
    makeShape({ group: n.type === "group", choice: !!n.choice, slices: !!n.slicing, dtype: n.dtype, conf: n.conf, multi: isMulti(n), small });
  function tdot(k, big, tag) {
    const s = el(tag || "span", "tdot " + k + (big ? " big" : ""));
    s.innerHTML = TERM[k].icon;
    return s;
  }

  // ---------- Bediensymbole (SVG, Strich in Textfarbe, 24er-Raster) statt Unicode-Zeichen ----------
  const UI_ICONS = {
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9a3 3 0 0 1 5.8 1c0 2-3 2.4-3 4.4"/><path d="M12 17.5h.01"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v6h-6"/>',
    collapseRight: '<path d="m6 17 5-5-5-5M13 17l5-5-5-5"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    mapTo: '<path d="M3 12h13M11 7l5 5-5 5M20 5v14"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  };
  /** Bediensymbol als SVG-Element (nur feste Pfade aus UI_ICONS). */
  function icon(name) {
    if (!UI_ICONS[name]) throw new Error("Unbekanntes Symbol: " + name);
    const t = document.createElement("template");
    t.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${UI_ICONS[name]}</svg>`;
    return t.content.firstChild;
  }
  // Elemente mit data-icon im HTML erhalten ihr Symbol (vorangestellt; vorhandener Text bleibt als Beschriftung)
  function fillIcons(root) {
    $$("[data-icon]", root || document).forEach((e) => {
      if (!e.querySelector(":scope > svg.ic")) e.prepend(icon(e.dataset.icon));
    });
  }
  fillIcons();

  Object.assign(app, { $, $$, clamp, TERM, shapeOf });
})(ADM.app);
