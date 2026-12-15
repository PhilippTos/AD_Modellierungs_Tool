// AD-Mod – gemeinsame Hilfen der Oberflächentests (tests/ui): Anwendung in jsdom öffnen, Eingaben auslösen, Prüfhilfe.
// Jede Testdatei öffnet die Anwendung frisch (eigener Browser-Speicher) und ist damit unabhängig von den anderen.
// npm run test:dist (oder ADM_DIST=1) prüft statt app/ die gebaute Einzeldatei dist/AD-Mod.html (tools/build.py).
"use strict";
const fs = require("fs"),
  path = require("path");
const { test } = require("node:test");
const assert = require("node:assert/strict");

let JSDOM = null;
try {
  ({ JSDOM } = require("jsdom"));
} catch (e) {
  if (process.env.ADM_JSDOM) ({ JSDOM } = require(process.env.ADM_JSDOM));
}

const DIR = path.join(__dirname, "..", "..", "app");
// gebaute Einzeldatei prüfen: ADM_DIST=1 oder über npm run test:dist (npm vererbt den Skriptnamen an die Testprozesse)
const DIST = !!process.env.ADM_DIST || process.env.npm_lifecycle_event === "test:dist";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// jede Prüfung wird ein eigener Test; die Bedingung wird sofort ausgewertet (die Schritte bauen aufeinander auf)
const ok = (cond, name, info) => test(name, () => assert.ok(cond, info !== undefined ? "→ " + JSON.stringify(info) : name));

function appHtml() {
  if (DIST) return fs.readFileSync(path.join(__dirname, "..", "..", "dist", "AD-Mod.html"), "utf8");
  return fs
    .readFileSync(path.join(DIR, "index.html"), "utf8")
    .replace(/<script src="([^"]+)"><\/script>/g, (m, src) => `<script>${fs.readFileSync(path.join(DIR, src), "utf8")}</script>`);
}

/**
 * Anwendung öffnen. storage: Einträge für den Browser-Speicher vor dem Start (z. B. ein beschädigter Stand).
 * Liefert Fenster, Abfragen und Eingabehilfen; errors sammelt Skriptfehler, downloads die erzeugten Dateien.
 */
async function openApp(opts = {}) {
  if (!JSDOM) throw new Error("jsdom nicht gefunden – npm install ausführen (oder ADM_JSDOM setzen)");
  const errors = [],
    downloads = [];
  const dom = new JSDOM(appHtml(), {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    url: "http://localhost/",
    beforeParse(w) {
      w.HTMLCanvasElement.prototype.getContext = () => ({ font: "", measureText: (s) => ({ width: String(s).length * 7 }) });
      w.ResizeObserver = class {
        observe() {}
        disconnect() {}
      };
      if (!w.PointerEvent)
        w.PointerEvent = class extends w.MouseEvent {
          constructor(t, o = {}) {
            super(t, o);
            this.pointerId = o.pointerId || 1;
            this.pointerType = o.pointerType || "mouse";
          }
        };
      w.matchMedia = () => ({ matches: false, addEventListener() {} });
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        if (!this.open) return;
        this.open = false;
        this.dispatchEvent(new w.Event("close"));
      };
      w.Element.prototype.scrollIntoView = function () {};
      w.URL.createObjectURL = (b) => {
        downloads.push(b);
        return "blob:test";
      };
      w.URL.revokeObjectURL = () => {};
      w.HTMLAnchorElement.prototype.click = function () {
        downloads.push(this.download);
      };
      // Browser-Dialoge sind ersetzt – ihre Verwendung gilt als Fehler
      w.confirm = () => {
        errors.push("confirm() benutzt");
        return true;
      };
      w.prompt = (q, d) => {
        errors.push("prompt() benutzt");
        return d;
      };
      if (!opts.welcome) w.localStorage.setItem("ad-mod-welcome-seen", "1");
      for (const [k, v] of Object.entries(opts.storage || {})) w.localStorage.setItem(k, v);
      w.addEventListener("error", (e) => errors.push(e.message));
    },
  });
  const w = dom.window;
  dom.virtualConsole.on("jsdomError", (e) => errors.push(e.message));
  await sleep(opts.wait || 200);
  const $ = (q) => w.document.querySelector(q),
    $$ = (q) => [...w.document.querySelectorAll(q)];
  const app = $("#app");
  const key = (el, k, o) => el.dispatchEvent(new w.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})));
  const nodeOf = (t) => $$("#stage .node").find((x) => x.querySelector(".nm") && x.querySelector(".nm").textContent === t);
  const pd = (el2) => {
    el2.dispatchEvent(new w.PointerEvent("pointerdown", { bubbles: true, button: 0, clientX: 1, clientY: 1 }));
    w.dispatchEvent(new w.PointerEvent("pointerup", { bubbles: true, button: 0, clientX: 1, clientY: 1 }));
  };
  const findIn = (name) => w.ADM.core.allNodes(w.ADM.debug.model().nodes).find((x) => x.name.de === name);
  return { w, $, $$, app, key, nodeOf, pd, findIn, errors, downloads };
}

/** Testdatei ausführen: Anwendung öffnen, Schritte ausführen, am Ende „keine Skriptfehler“ prüfen und schließen. */
function scenario(fn, opts) {
  (async () => {
    const a = await openApp(opts);
    try {
      await fn(a);
      ok(!a.errors.length, "keine Skriptfehler", a.errors.slice(0, 5));
    } finally {
      a.w.close();
    }
  })().catch((e) => {
    test("Ausnahme beim Ausführen der Schritte", () => {
      throw e;
    });
  });
}

module.exports = { openApp, scenario, ok, sleep };
