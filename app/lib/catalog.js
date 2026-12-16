/* AD-Mod – Mapping-Kataloge (ohne DOM): Kataloge anderer Systeme (z. B. xBDT-Feldkennungen) prüfen, durchsuchen,
   Vorschläge aus dem Namen eines Eintrags ableiten und Mappings prüfen. Format „ad-mod-catalog-1“ (docs/DATENMODELL.md).
   Kataloge sind nicht Teil des Repos (Urheberrecht der Herausgeber); sie werden über „Mapping-Katalog laden“ eingelesen. */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));
  const FORMAT = "ad-mod-catalog-1";
  const MAX_ENTRIES = 20000;

  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  const str = (x) => (x == null ? "" : String(x));

  /**
   * Katalog prüfen und auf das Nötige reduzieren.
   * @returns {{ ok: boolean, catalog?: any, errors: string[], dropped: number }}
   */
  function parse(data) {
    const errors = [];
    if (!isObj(data)) return { ok: false, errors: ["keine Katalogdatei (kein JSON-Objekt)"], dropped: 0 };
    if (data.format !== FORMAT) return { ok: false, errors: [`unbekanntes Format „${str(data.format) || "–"}“ – erwartet „${FORMAT}“`], dropped: 0 };
    const prefix = str(data.propertyPrefix || data.system).trim();
    if (!/^[A-Za-z][A-Za-z0-9.\-_]*$/.test(prefix)) errors.push(`Kürzel des Systems „${prefix}“ ungeeignet (Buchstaben, Ziffern, . - _)`);
    if (!Array.isArray(data.entries) || !data.entries.length) errors.push("keine Einträge");
    if (errors.length) return { ok: false, errors, dropped: 0 };
    let dropped = 0;
    const seen = new Set();
    const entries = [];
    for (const e of data.entries.slice(0, MAX_ENTRIES)) {
      const code = isObj(e) ? str(e.code).trim() : "";
      if (!code || seen.has(code)) {
        dropped++;
        continue;
      }
      seen.add(code);
      entries.push({
        code,
        display: str(e.display).trim(),
        alt: (Array.isArray(e.alternativeNames) ? e.alternativeNames : []).map(str).filter(Boolean),
        type: str(e.type),
        typeText: str(e.typeText),
        length: str(e.length),
        uses: (Array.isArray(e.uses) ? e.uses : []).filter(isObj).map((u) => ({
          satzart: str(u.satzart),
          codes: (Array.isArray(u.satzartCodes) ? u.satzartCodes : []).map(str),
          occurrence: str(u.occurrence),
          obligation: str(u.obligation),
          name: str(u.name),
          type: str(u.type),
          length: str(u.length),
        })),
      });
    }
    dropped += Math.max(0, data.entries.length - MAX_ENTRIES);
    const src = isObj(data.source) ? data.source : {};
    return {
      ok: true,
      errors: [],
      dropped,
      catalog: {
        format: FORMAT,
        system: str(data.system) || prefix,
        prefix,
        version: str(data.version),
        source: { title: str(src.title), edition: str(src.edition), publisher: str(src.publisher), copyright: str(src.copyright), sha256: str(src.sha256) },
        entries,
      },
    };
  }

  const idx = new WeakMap();
  /** Einträge nach Code */
  function index(cat) {
    if (!idx.has(cat)) idx.set(cat, new Map(cat.entries.map((e) => [e.code, e])));
    return idx.get(cat);
  }
  const translit = (s) => str(s).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  const STOP = new Set([
    "des",
    "der",
    "die",
    "das",
    "und",
    "oder",
    "von",
    "vom",
    "zur",
    "zum",
    "fuer",
    "mit",
    "im",
    "in",
    "am",
    "an",
    "bei",
    "pat",
    "patient",
    "patienten",
  ]);
  const words = (s) =>
    translit(s)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 1 && !STOP.has(w));
  /** alle Namen eines Eintrags (Bezeichnung, abweichende Bezeichnungen je Satzart) */
  const namesOf = (e) => [e.display, ...e.alt, ...e.uses.map((u) => u.name)].filter(Boolean);

  /** Kurztext „3101 · Name (a, ≤45)“; mit Treffer aus einer Verwendung: deren Bezeichnung und Satzart */
  function entryText(e, via) {
    const u = via && via.use;
    const t = [(u && u.type) || e.type, (u && u.length) || e.length].filter(Boolean).join(", ");
    const nm = (via && via.name) || e.display;
    const sa = u && nm !== e.display ? ` – in ${u.codes.length ? u.codes.join("/") : u.satzart}` : "";
    return `${e.code} · ${nm}${t ? ` (${t})` : ""}${sa}`;
  }
  // gängige Synonyme (Modellnamen ↔ Bezeichnungen in Katalogen)
  const SYN = {
    nachname: ["name"],
    familienname: ["name"],
    postleitzahl: ["plz"],
    plz: ["postleitzahl"],
    koerpergroesse: ["groesse"],
    koerpergewicht: ["gewicht"],
    telefon: ["telefonnummer"],
    telefonnummer: ["telefon"],
    ort: ["wohnort"],
    anschrift: ["adresse"],
    adresse: ["anschrift"],
    diagnosecode: ["icd"],
    diagnose: ["icd"],
    code: ["schluessel", "kennung"],
    icd10: ["icd"],
  };

  /** Suche nach Code (Anfang) oder Wörtern im Namen; Treffer nach Güte */
  function search(cat, q, limit) {
    const s = str(q).trim();
    if (!s) return [];
    const qw = words(s),
      out = [];
    for (const e of cat.entries) {
      let score = 0;
      if (e.code === s) score = 100;
      else if (e.code.startsWith(s)) score = 60;
      else if (qw.length) {
        const hay = namesOf(e).map(translit).join(" ");
        if (qw.every((w) => hay.includes(w))) score = 30 + (translit(e.display).startsWith(qw[0]) ? 10 : 0);
      }
      if (score) out.push({ e, score });
    }
    return out
      .sort((a, b) => b.score - a.score || a.e.code.localeCompare(b.e.code))
      .slice(0, limit || 20)
      .map((x) => x.e);
  }

  /**
   * Vorschläge für einen Eintrag des Modells: Übereinstimmung der Wörter im Namen (deutsch und englisch) mit allen
   * Bezeichnungen des Katalogs – genaues Wort 1, Synonym 0,9, Wortanfang 0,6; passender Typ zählt mit.
   * @returns {{ e: any, score: number, via: { name: string, use: any } }[]}
   */
  function suggest(cat, node, limit) {
    const raw = words(node.name.de + " " + (node.name.en || "")),
      nw = new Set(raw),
      syn = new Set(raw.flatMap((w) => SYN[w] || []));
    if (!nw.size) return [];
    const wordScore = (w) => {
      if (nw.has(w)) return 1;
      if (syn.has(w)) return 0.9;
      return [...nw].some((x) => x.length > 4 && w.length > 4 && (x.startsWith(w) || w.startsWith(x))) ? 0.6 : 0;
    };
    const out = [];
    for (const e of cat.entries) {
      let best = 0,
        via = null;
      const other = [...new Set([...e.alt, ...e.uses.map((u) => u.name)].filter((x) => x && x !== e.display))];
      const cands = [{ name: e.display, use: null }, ...other.map((a) => ({ name: a, use: e.uses.find((u) => u.name === a) || null }))];
      for (const c of cands) {
        const ew = words(c.name);
        if (!ew.length) continue;
        const sc = ew.reduce((k, w) => k + wordScore(w), 0) / Math.max(ew.length, nw.size);
        if (sc > best + 1e-9) {
          best = sc;
          via = c;
        }
      }
      if (best >= 0.34) {
        const fit = typeFits(node, e, via && via.use);
        out.push({ e, score: best + (fit === true ? 0.1 : fit === false ? -0.1 : 0) + (via && via.use ? -0.05 : 0), via });
      }
    }
    return out.sort((a, b) => b.score - a.score || a.e.code.localeCompare(b.e.code)).slice(0, limit || 3);
  }

  // passt der Datentyp des Modells zum Typ im Katalog? (xBDT: a alphanumerisch, n numerisch, f Kommazahl, d Datum)
  const EXPECT = {
    date: ["d"],
    datetime: ["d"],
    count: ["n"],
    decimal: ["n", "f"],
    quantity: ["n", "f"],
    duration: ["n", "f"],
    currency: ["n", "f"],
    boolean: ["n", "a"],
  };
  /** true/false; null = keine Aussage (Gruppe, kein Typ). Ohne Angabe der Verwendung genügt eine passende Verwendung. */
  function typeFits(node, e, use) {
    if (node.type !== "item" || !node.dtype) return null;
    const types = use && use.type ? [use.type] : [...new Set([e.type, ...e.uses.map((u) => u.type)].filter(Boolean))];
    if (!types.length) return null;
    const exp = EXPECT[node.dtype];
    return types.some((t) => (exp ? exp.includes(t) : t === "a" || t === "n"));
  }
  /** höchstens erlaubte Länge aus „≤45“, „45“, „5...10“ – sonst null */
  function maxLen(e) {
    const m = /^(?:≤|<)?\s*(\d+)$/.exec(e.length) || /^\d+\s*(?:\.\.\.|…|-)\s*(\d+)$/.exec(e.length);
    return m ? +m[1] : null;
  }

  /** Codes aus einem Mapping-Wert („3101, 3102“) */
  const codesOf = (v) =>
    str(v)
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter(Boolean);

  /**
   * Mapping eines Eintrags gegen den Katalog prüfen.
   * @returns {{ sev: "err" | "warn" | "info", text: string }[]}
   */
  function check(cat, node, value) {
    /** @type {{ sev: "err" | "warn" | "info", text: string }[]} */
    const out = [];
    const m = index(cat);
    for (const code of codesOf(value)) {
      const e = m.get(code);
      if (!e) {
        out.push({ sev: "warn", text: `${cat.system} ${code}: nicht im Katalog ${cat.system} ${cat.version}` });
        continue;
      }
      if (typeFits(node, e) === false)
        out.push({ sev: "info", text: `${cat.system} ${code} (${e.display}) ist ${e.typeText || e.type} – Datentyp im Modell passt nicht` });
      const ml = maxLen(e),
        c = node.constraints;
      if (ml != null && node.type === "item" && ["string", "text", "identifier"].includes(node.dtype) && !(c && c.maxLength != null && c.maxLength <= ml))
        out.push({
          sev: "info",
          text: `${cat.system} ${code} erlaubt höchstens ${ml} Zeichen – Höchstlänge im Modell ${c && c.maxLength != null ? c.maxLength : "nicht gesetzt"}`,
        });
    }
    return out;
  }

  ADM.catalog = { FORMAT, parse, index, search, suggest, check, entryText, typeFits, maxLen, codesOf };
})(typeof window !== "undefined" ? window : globalThis);
