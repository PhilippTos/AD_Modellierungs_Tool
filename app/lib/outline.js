/* AD-Mod – eingerückten Text (z. B. aus Word) in eine Struktur umwandeln (ohne DOM).
   Je Zeile ein Knoten, Einrückung = Ebene, optional „[min..max]“ und „(Datentyp)“. */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));
  function parseOutline(txt) {
    const DT = ADM.core.DT;
    const lines = String(txt || "")
      .replace(/\r/g, "")
      .split("\n")
      .filter((l) => l.trim())
      .slice(0, 1000);
    if (!lines.length) return null;
    const items = lines.map((l) => {
      const m = /^([\t ]*)(?:[-*•–]\s+|\d+[.)]\s+)?(.*)$/.exec(l);
      let name = m[2].trim(),
        min = null,
        max = null,
        dt = null;
      const c = /\[\s*(\d+)\s*\.\.\s*(\d+|\*|n)\s*\]/.exec(name);
      if (c) {
        min = +c[1];
        max = c[2] === "*" || c[2] === "n" ? "*" : +c[2];
        name = name.replace(c[0], "").trim();
      }
      const t = /\(([^)]+)\)\s*$/.exec(name);
      if (t) {
        const v = t[1].trim().toLowerCase(),
          key = Object.keys(DT).find((k) => k === v || DT[k].toLowerCase() === v);
        if (key) {
          dt = key;
          name = name.slice(0, t.index).trim();
        }
      }
      return { ws: m[1].replace(/\t/g, "    ").length, d: 0, name, min, max, dt };
    });
    const widths = [...new Set(items.map((i) => i.ws))].sort((a, b) => a - b);
    items.forEach((i) => {
      i.d = widths.indexOf(i.ws);
    });
    const top = { children: [] },
      stack = [{ d: -1, node: top }];
    items.forEach((it, k) => {
      const kids = items[k + 1] && items[k + 1].d > it.d;
      const mn = it.min == null ? 0 : it.min;
      const raw = {
        type: kids ? "group" : "item",
        name: { de: it.name },
        min: mn,
        max: it.max == null ? 1 : it.max,
        conf: mn > 0 ? "R" : "O",
        dtype: it.dt,
        children: [],
        open: true,
      };
      while (stack[stack.length - 1].d >= it.d) stack.pop();
      stack[stack.length - 1].node.children.push(raw);
      stack.push({ d: it.d, node: raw });
    });
    return top.children;
  }
  ADM.outline = { parse: parseOutline };
})(typeof window !== "undefined" ? window : globalThis);
