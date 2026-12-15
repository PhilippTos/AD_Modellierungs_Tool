/* AD-Mod – Änderungen zwischen zwei Ständen (ohne DOM).
   Vergleicht einen Ausgangsstand (baseNodes) mit dem aktuellen Modell (curNodes).
   key(n): Identität eines Knotens über beide Stände (ART-DECOR®-ID oder Tool-ID); sig(n): vergleichbare Inhalte je Feld. */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));
  const baseCache = new WeakMap(); // Ausgangsstand ändert sich nicht – Index und Inhalte nur einmal berechnen

  function indexBase(baseNodes, key, sig, cache) {
    if (cache && baseCache.has(baseNodes)) return baseCache.get(baseNodes);
    const idx = new Map();
    const walk = (list, parentKey) => {
      const sibs = list.map(key).filter(Boolean);
      list.forEach((n) => {
        const k = key(n);
        if (k) idx.set(k, { node: n, parentKey, sibs, sig: sig(n) });
        walk(n.children || [], k || parentKey);
      });
    };
    walk(baseNodes, null);
    if (cache) baseCache.set(baseNodes, idx);
    return idx;
  }
  // längste unveränderte Folge (LIS) – nur Elemente außerhalb gelten als verschoben, nicht ihre Nachbarn
  function stableSet(seq, posOf) {
    const idx = seq.map(posOf),
      prev = [],
      tails = [];
    idx.forEach((v, i) => {
      let lo = 0,
        hi = tails.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (idx[tails[m]] < v) lo = m + 1;
        else hi = m;
      }
      prev[i] = lo ? tails[lo - 1] : -1;
      tails[lo] = i;
    });
    const keep = new Set();
    let k = tails.length ? tails[tails.length - 1] : -1;
    while (k >= 0) {
      keep.add(seq[k]);
      k = prev[k];
    }
    return keep;
  }
  function compute(baseNodes, curNodes, opts) {
    const key = opts.key,
      sig = opts.sig,
      idOf = opts.id || ((n) => n.id);
    const bIdx = indexBase(baseNodes, key, sig, !!opts.cacheBase);
    const res = new Map(),
      cur = new Set();
    const walkC = (list, parentKey) => {
      const curSeq = list.map(key).filter((k) => k && bIdx.has(k) && bIdx.get(k).parentKey === parentKey);
      const stable = stableSet(curSeq, (k) => bIdx.get(k).sibs.indexOf(k));
      list.forEach((n) => {
        const k = key(n);
        if (!k || !bIdx.has(k) || cur.has(k)) res.set(idOf(n), { art: "neu", felder: [] });
        else {
          cur.add(k);
          const b = bIdx.get(k),
            a = sig(n),
            o = b.sig,
            felder = Object.keys(a).filter((f) => a[f] !== o[f]);
          const moved = b.parentKey !== parentKey || !stable.has(k);
          if (felder.length || moved) res.set(idOf(n), { art: felder.length ? "geaendert" : "verschoben", felder, moved, vonParent: b.parentKey });
        }
        walkC(n.children || [], k && bIdx.has(k) ? k : "neu:" + idOf(n));
      });
    };
    walkC(curNodes, null);
    const entfernt = [];
    const count = (n) => 1 + (n.children || []).reduce((a, c) => a + count(c), 0);
    const walkR = (list, parentKey) =>
      list.forEach((n, i) => {
        const k = key(n);
        if (k && !cur.has(k)) entfernt.push({ node: n, key: k, parentKey, index: i, k: count(n) });
        else walkR(n.children || [], k || parentKey);
      });
    walkR(baseNodes, null);
    const counts = { neu: 0, geaendert: 0, verschoben: 0, entfernt: entfernt.length };
    res.forEach((v) => {
      counts[v.art]++;
    });
    return { res, entfernt, counts };
  }

  ADM.diff = { compute, stableSet };
})(typeof window !== "undefined" ? window : globalThis);
