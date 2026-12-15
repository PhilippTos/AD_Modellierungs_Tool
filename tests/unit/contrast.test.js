// AD-Mod – Modultest: Kontrast der Farb-Tokens (WCAG 2.1) im hellen und dunklen Modus.
// Text: mindestens 4,5:1 (AA); Bedienelemente, Symbole und Markierungen: mindestens 3:1.
// Aufruf: npm test (alle) oder node --test tests/unit/contrast.test.js
"use strict";
const fs = require("fs");
const path = require("path");
const { ok } = require("../helpers/lib");

const css = fs.readFileSync(path.join(__dirname, "..", "..", "app", "style.css"), "utf8");
function tokens(marker) {
  const i = css.indexOf(marker);
  if (i < 0) throw new Error("Token-Block fehlt: " + marker);
  const t = {};
  for (const m of css.slice(i, css.indexOf("\n}", i)).matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)) t[m[1]] = m[2];
  return t;
}
// heller Modus: Block mit color-scheme: light; der dunkle ergänzt bzw. überschreibt ihn
const LIGHT = tokens("color-scheme: light;");
const DARK = Object.assign({}, LIGHT, tokens(':root[data-theme="dark"] {'));

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [Vordergrund, Hintergrund, Mindestkontrast, Verwendung]
const TEXT = 4.5,
  UI = 3;
const PAIRS = [
  ["fg", "bg", TEXT, "Text auf Seitenhintergrund"],
  ["fg", "panel", TEXT, "Text auf Flächen"],
  ["fg", "panel2", TEXT, "Text auf abgesetzten Flächen"],
  ["fg2", "panel", TEXT, "Nebentext"],
  ["fg2", "panel2", TEXT, "Nebentext auf abgesetzten Flächen"],
  ["muted", "panel", TEXT, "gedämpfter Text (Hinweise, Zähler)"],
  ["muted", "bg", TEXT, "gedämpfter Text auf Seitenhintergrund"],
  ["accent-ink", "panel", TEXT, "Akzenttext, Links"],
  ["accent-ink", "accent-soft", TEXT, "Akzenttext auf Akzentfläche (gewählte Knöpfe)"],
  ["accent-ink", "sel", TEXT, "Text in der Auswahl"],
  ["on-color", "accent-strong", TEXT, "Hauptknopf"],
  ["on-color", "err-strong", TEXT, "Knopf „gefährlich bestätigen“"],
  ["err-ink", "panel", TEXT, "Fehlertext"],
  ["warn-ink", "panel", TEXT, "Warnungstext"],
  ["ok-ink", "panel", TEXT, "Erfolgstext"],
  ["info-ink", "panel", TEXT, "Hinweistext"],
  ["on-warn", "warn", TEXT, "Text auf Warnungs-Kennzeichen"],
  ["on-bright", "info-strong", TEXT, "Zähler und Kennzeichen auf Blau"],
  ["on-bright", "diff-moved", TEXT, "Kennzeichen „verschoben“"],
  ["on-bright", "prov-reference", UI, "Herkunfts-Kennzeichen Referenzmodell (Symbol)"],
  ["on-bright", "prov-block", UI, "Herkunfts-Kennzeichen Baustein (Symbol)"],
  ["accent", "panel", UI, "Akzent als Rahmen, Fokus, Symbol"],
  ["err", "panel", UI, "Fehler-Symbol"],
  ["warn", "canvas", UI - 1, "Warnungs-Punkt auf der Fläche (mit Form und Zahl doppelt kodiert)"],
  ["ok", "panel", UI, "Erfolgs-Symbol"],
  ["info", "panel", UI, "Hinweis-Symbol"],
  ["line2", "panel", 1.3, "Rahmen von Eingabefeldern (zusätzlich Hintergrund abgesetzt)"],
];

for (const [mode, t] of [
  ["hell", LIGHT],
  ["dunkel", DARK],
]) {
  for (const [f, b, min, use] of PAIRS) {
    if (!t[f] || !t[b]) {
      ok(false, `${mode}: Token fehlt für ${use}`, { f, b });
      continue;
    }
    const r = ratio(t[f], t[b]);
    ok(r >= min, `${mode}: ${use} (--${f} auf --${b}) ${r.toFixed(2)}:1 ≥ ${min}:1`, { [f]: t[f], [b]: t[b] });
  }
}
