/* AD-Mod – Schema-Prüfung: Dateien und Zwischenablage prüfen, bereinigen und ins aktuelle Datenmodell (Format 2) umwandeln,
   bevor irgendetwas ersetzt wird (ohne DOM). Vertrag des Formats: docs/schema/ad-mod-model-2.schema.json.
   Ergebnis immer { ok, errors, fixes, … }:
     errors – lässt sich nicht sinnvoll lesen → nichts wird geladen (mit Fundstelle)
     fixes  – wurde beim Lesen bereinigt (z. B. Zahl statt Text) → wird vor dem Laden angezeigt
   Format 1 (ad-mod-1, bis 0.14) wird stillschweigend umgewandelt: cond → condition, herkunft → provenance, ziel → target,
   „open“ (aufgeklappt) wandert in den Oberflächenzustand (Rückgabe openIds).
   Klassisches Skript; in Node über tests/helpers/lib.js geladen. Benötigt lib/core.js. */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));
  const C = ADM.core;

  // Werkzeug- und Formatversionen
  const VERSION = "0.19.0";
  const MODEL_FORMAT = "ad-mod-model-2"; // Modelldatei (.admod.json) und gespeicherter Stand
  const KNOWN_MODEL = ["ad-mod-1", "ad-mod-model-2"];
  const BLOCKS_FORMAT = "ad-mod-blocks-1"; // eigene Bausteine (früher ad-mod-bausteine-1)
  const CLIPBOARD_FORMAT = "ad-mod-clipboard-1"; // Zwischenablage (früher ad-mod-clip-1)
  const MAX_NODES = 50000,
    MAX_DEPTH = 40,
    MAX_ISSUES = 200;

  // Format 1 → 2: Bedingungs-Operatoren und Herkunftsarten
  const LEGACY_OP = { da: "present", fehlt: "absent", wert: "equals" };
  const LEGACY_PROVENANCE = { eu: "reference", baustein: "block" };
  const OPS = ["present", "absent", "equals"];
  const TIME_PRECISION = /^(Y|YM|YMD|YMDH|YMDHM|YMDHMS)!?$/;

  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const typeOf = (x) =>
    x === null
      ? "leer (null)"
      : Array.isArray(x)
        ? "Liste"
        : typeof x === "number"
          ? "Zahl"
          : typeof x === "boolean"
            ? "Wahrheitswert"
            : typeof x === "object"
              ? "Objekt"
              : typeof x === "string"
                ? "Text"
                : typeof x;

  function report() {
    const r = { errors: [], fixes: [], nFix: 0 };
    r.err = (where, text) => {
      if (r.errors.length < MAX_ISSUES) r.errors.push({ where, text });
    };
    r.fix = (where, text) => {
      if (r.fixes.length < MAX_ISSUES) r.fixes.push({ where, text });
      r.nFix++;
    };
    return r;
  }
  // Text: Zahlen und Wahrheitswerte werden zu Text (mit Hinweis), alles andere zu ""
  function str(v, where, label, r) {
    if (v == null) return "";
    if (typeof v === "string") return v;
    if (typeof v === "number" || typeof v === "boolean") {
      r.fix(where, `${label}: ${typeOf(v)} „${v}“ als Text übernommen`);
      return String(v);
    }
    r.fix(where, `${label}: ${typeOf(v)} statt Text – verworfen`);
    return "";
  }
  // zweisprachiger Text { de, en }; ein einfacher Text gilt als Deutsch
  function bi(v, where, label, r) {
    if (v == null) return { de: "", en: "" };
    if (typeof v === "string" || typeof v === "number") return { de: str(v, where, label, r), en: "" };
    if (!isObj(v)) {
      r.fix(where, `${label}: ${typeOf(v)} statt { de, en } – verworfen`);
      return { de: "", en: "" };
    }
    return { de: str(v.de, where, label + " (de)", r), en: str(v.en, where, label + " (en)", r) };
  }
  // Kardinalität: Zahl ≥ 0, "*" (auch "n"), null = unbekannt; unlesbar → unbekannt (die Prüfleiste meldet es dann)
  function cardVal(v, where, label, r) {
    if (v === null || v === "*") return v;
    if (v === undefined) return undefined;
    if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 1e6) return v;
    if (typeof v === "string") {
      const t = v.trim();
      if (/^\d{1,6}$/.test(t)) {
        r.fix(where, `${label} „${v}“ als Zahl übernommen`);
        return +t;
      }
      if (t === "n" || t === "N") {
        r.fix(where, `${label} „${v}“ als „*“ übernommen`);
        return "*";
      }
    }
    r.fix(where, `${label} „${typeof v === "object" ? typeOf(v) : String(v)}“ ist keine Kardinalität (Zahl oder *) – als unbekannt übernommen`);
    return null;
  }
  // Zahl (auch „1,5“ oder „2“ als Text); int: ganze Zahl ≥ 0; leer → null
  function num(v, where, label, r, int) {
    if (v == null || v === "") return null;
    const n = typeof v === "number" ? v : Number(String(v).trim().replace(",", "."));
    if (!Number.isFinite(n) || (int && (!Number.isInteger(n) || n < 0))) {
      r.fix(where, `${label} „${String(v)}“ ist keine ${int ? "ganze Zahl ≥ 0" : "Zahl"} – verworfen`);
      return null;
    }
    if (typeof v !== "number") r.fix(where, `${label} „${v}“ als Zahl übernommen`);
    return n;
  }
  const list = (v, where, label, r) => {
    if (v == null) return [];
    if (Array.isArray(v)) return v;
    r.fix(where, `${label}: ${typeOf(v)} statt Liste – verworfen`);
    return [];
  };
  // JSON-Text (Format 1 speicherte Abdrücke so) oder Objekt → Objekt
  function obj(v, where, label, r) {
    if (isObj(v)) return v;
    if (typeof v === "string" && v.trim()) {
      try {
        const x = JSON.parse(v);
        if (isObj(x)) return x;
      } catch (e) {
        /* unten gemeldet */
      }
    }
    if (v != null && v !== "") r.fix(where, `${label}: nicht lesbar – verworfen`);
    return null;
  }
  function coding(x, where, label, r, withValue) {
    if (!isObj(x)) {
      r.fix(where, `${label}: ${typeOf(x)} statt Objekt – verworfen`);
      return null;
    }
    const o = {
      code: str(x.code, where, label + " Code", r),
      system: str(x.system, where, label + " Codesystem", r),
      display: str(x.display, where, label + " Anzeigename", r),
    };
    if (withValue) o.value = str(x.value, where, label + " Wert", r);
    return o;
  }
  function valueSet(v, where, r) {
    if (v == null || v === false) return null;
    if (!isObj(v)) {
      r.fix(where, `ValueSet: ${typeOf(v)} statt Objekt – verworfen`);
      return null;
    }
    const o = {
      mode: str(v.mode, where, "ValueSet-Art", r),
      name: str(v.name, where, "ValueSet-Name", r),
      displayName: bi(v.displayName, where, "ValueSet-Anzeigename", r),
      desc: str(v.desc, where, "ValueSet-Beschreibung", r),
      status: str(v.status, where, "ValueSet-Status", r),
      version: str(v.version, where, "ValueSet-Version", r),
      strength: str(v.strength, where, "Bindungsstärke", r),
      ref: str(v.ref, where, "ValueSet-Verweis", r),
      note: str(v.note, where, "ValueSet-Hinweis", r),
    };
    if (v.displayName == null) delete o.displayName; // normVs nimmt dann name als Anzeigenamen (ältere Entwürfe)
    o.concepts = list(v.concepts, where, "ValueSet-Konzepte", r)
      .map((c, i) => {
        const k = coding(c, where, `ValueSet-Konzept ${i + 1}:`, r);
        if (k) k.type = str(c.type, where, `ValueSet-Konzept ${i + 1}: Art`, r);
        return k;
      })
      .filter(Boolean);
    o.includes = list(v.includes, where, "eingeschlossene Codesysteme", r)
      .map((x) => str(x, where, "eingeschlossenes Codesystem", r))
      .filter(Boolean);
    return o;
  }
  // Bedingung (Format 2: condition; Format 1: cond mit da/fehlt/wert, wert, dann, sonst)
  function condition(v, legacy, where, r) {
    const src = v != null ? v : legacy;
    if (src == null || src === false) return null;
    if (!isObj(src)) {
      r.fix(where, `Bedingung: ${typeOf(src)} statt Objekt – verworfen`);
      return null;
    }
    const old = v == null;
    return {
      rules: list(src.rules, where, "Bedingungsregeln", r)
        .filter((x) => isObj(x) || (r.fix(where, "Bedingungsregel ohne Inhalt – verworfen"), false))
        .map((x) => {
          let op = str(x.op, where, "Bedingung: Art", r);
          if (old || LEGACY_OP[op]) op = LEGACY_OP[op] || op;
          if (!OPS.includes(op)) {
            if (op) r.fix(where, `Bedingung: Art „${op}“ unbekannt – als „angegeben“ übernommen`);
            op = "present";
          }
          return {
            ref: str(x.ref, where, "Bedingung: Bezug", r),
            op,
            value: str(old ? x.wert : x.value, where, "Bedingung: Wert", r),
            then: str(old ? x.dann : x.then, where, "Bedingung: dann", r),
          };
        }),
      otherwise: str(old ? src.sonst : src.otherwise, where, "Bedingung: sonst", r),
      text: str(src.text, where, "Bedingung: Text", r),
    };
  }
  // Herkunft (Format 2: provenance mit Objekten; Format 1: herkunft mit art/quelle/… und JSON-Text als Abdruck)
  function provenance(v, legacy, where, r) {
    const src = v != null ? v : legacy;
    if (src == null) return null;
    if (!isObj(src)) {
      r.fix(where, `Herkunft: ${typeOf(src)} statt Objekt – verworfen`);
      return null;
    }
    const old = v == null;
    const kind = old ? LEGACY_PROVENANCE[src.art] || str(src.art, where, "Herkunft", r) : str(src.kind, where, "Herkunft", r);
    if (kind !== "reference" && kind !== "block") {
      r.fix(where, `Herkunft „${kind}“ unbekannt – verworfen`);
      return null;
    }
    const snapshot = obj(old ? src.abdruck : src.snapshot, where, "Herkunft (Abdruck)", r);
    if (!snapshot) return null;
    return {
      kind,
      source: str(old ? src.quelle : src.source, where, "Herkunft", r),
      key: str(old ? src.schluessel : src.key, where, "Herkunft", r),
      at: str(old ? src.am : src.at, where, "Herkunft", r),
      snapshot,
      textSnapshot: obj(old ? src.tabdruck : src.textSnapshot, where, "Herkunft (Text)", r) || {},
      childCount: (() => {
        const k = old ? src.kids : src.childCount;
        return typeof k === "number" && k >= 0 ? k : 0;
      })(),
    };
  }
  // Wertangaben je Datentyp (wie valueDomain/property in ART-DECOR®)
  function constraints(v, where, r) {
    if (v == null) return null;
    if (!isObj(v)) {
      r.fix(where, `Wertangaben: ${typeOf(v)} statt Objekt – verworfen`);
      return null;
    }
    let tp = str(v.timePrecision, where, "Zeitgenauigkeit", r).trim();
    if (tp && !TIME_PRECISION.test(tp)) {
      r.fix(where, `Zeitgenauigkeit „${tp}“ unbekannt – verworfen`);
      tp = "";
    }
    return {
      minLength: num(v.minLength, where, "Mindestlänge", r, true),
      maxLength: num(v.maxLength, where, "Höchstlänge", r, true),
      timePrecision: tp,
      ranges: list(v.ranges, where, "Wertebereiche", r)
        .filter((x) => isObj(x) || (r.fix(where, "Wertebereich ohne Inhalt – verworfen"), false))
        .map((x) => ({
          unit: str(x.unit, where, "Einheit", r).trim(),
          min: num(x.min, where, "Minimum", r),
          max: num(x.max, where, "Maximum", r),
          fractionDigits: num(x.fractionDigits, where, "Nachkommastellen", r, true),
        })),
      defaultValue: str(v.defaultValue, where, "Vorgabewert", r),
    };
  }
  function adRef(v, where, r) {
    if (v == null) return undefined;
    if (!isObj(v) || typeof v.id !== "string" || !v.id.trim()) {
      r.fix(where, "ART-DECOR®-Bezug ohne gültige ID – verworfen");
      return undefined;
    }
    const o = { id: v.id.trim() };
    ["effectiveDate", "lastModifiedDate", "statusCode", "ref", "iddisplay"].forEach((k) => {
      if (v[k] != null) o[k] = str(v[k], where, "ART-DECOR®-Bezug " + k, r);
    });
    // vom Import-Werkzeug unverändert durchgereicht (z. B. geerbte Elemente)
    ["inherit", "contains"].forEach((k) => {
      if (v[k] != null && typeof v[k] === "object") o[k] = JSON.parse(JSON.stringify(v[k]));
    });
    const cl = conceptList(v.conceptList, where, r);
    if (cl) o.conceptList = cl;
    return o;
  }
  // Werteliste des Konzepts in ART-DECOR® (valueDomain/conceptList): echte IDs für den DECOR-Export
  function conceptList(v, where, r) {
    if (v == null) return null;
    if (!isObj(v)) {
      r.fix(where, `Werteliste (conceptList): ${typeOf(v)} statt Objekt – verworfen`);
      return null;
    }
    const id = typeof v.id === "string" && v.id.trim() ? v.id.trim() : null,
      ref = typeof v.ref === "string" && v.ref.trim() ? v.ref.trim() : null;
    if (!id && !ref) {
      r.fix(where, "Werteliste (conceptList) ohne ID und ohne Verweis – verworfen");
      return null;
    }
    const concepts = list(v.concepts, where, "Konzepte der Werteliste", r)
      .filter((c) => (isObj(c) && typeof c.id === "string" && c.id.trim()) || (r.fix(where, "Konzept der Werteliste ohne ID – verworfen"), false))
      .map((c) => ({
        id: c.id.trim(),
        name: str(c.name, where, "Name in der Werteliste", r),
        codes: list(c.codes, where, "Codes in der Werteliste", r)
          .filter((k) => isObj(k) && k.code != null)
          .map((k) => ({
            code: str(k.code, where, "Code", r),
            codeSystem: str(k.codeSystem, where, "Codesystem", r),
            displayName: str(k.displayName, where, "Anzeigename", r),
          })),
      }));
    return { id, ref, concepts };
  }
  function obligation(v, where, r) {
    if (v == null) return null;
    if (!isObj(v)) {
      r.fix(where, `Obligation: ${typeOf(v)} statt Objekt – verworfen`);
      return null;
    }
    const lv = (x, l) => {
      const s = str(x, where, "Obligation " + l, r).toUpperCase();
      if (s && !/^(SHALL|SHOULD|MAY)$/.test(s)) {
        r.fix(where, `Obligation ${l} „${s}“ unbekannt – verworfen`);
        return "";
      }
      return s;
    };
    return { prod: lv(v.prod, "befüllen"), disp: lv(v.disp, "anzeigen"), proc: lv(v.proc, "verarbeiten"), src: str(v.src, where, "Obligation Quelle", r) };
  }

  // Slicing (Gruppe) und Slice (Unterelement), ab 0.19 – unbekannte Werte auf Vorgaben, kaputte Angaben verworfen
  function slicing(v, where, r) {
    if (v == null) return null;
    if (!isObj(v)) {
      r.fix(where, `Slicing: ${typeOf(v)} statt Objekt – verworfen`);
      return null;
    }
    const d = str(v.discriminator, where, "Slicing-Diskriminator", r),
      ru = str(v.rules, where, "Slicing-Regel", r);
    if (d && !C.SLICE_DISCRIMINATORS[d]) r.fix(where, `Slicing-Diskriminator „${d}“ unbekannt – „value“ übernommen`);
    if (ru && !C.SLICE_RULES[ru]) r.fix(where, `Slicing-Regel „${ru}“ unbekannt – „open“ übernommen`);
    return {
      discriminator: C.SLICE_DISCRIMINATORS[d] ? d : "value",
      path: str(v.path, where, "Slicing-Pfad", r).trim(),
      rules: C.SLICE_RULES[ru] ? ru : "open",
    };
  }
  function slice(v, where, r) {
    if (v == null) return null;
    if (!isObj(v)) {
      r.fix(where, `Slice: ${typeOf(v)} statt Objekt – verworfen`);
      return null;
    }
    return { name: str(v.name, where, "Slice-Name", r).trim(), value: str(v.value, where, "Slice-Wert", r).trim() };
  }

  // Knotenliste prüfen; opts.keepIds: IDs übernehmen (doppelte werden neu vergeben), opts.ctx: Zähler über mehrere Listen.
  // Gruppen, die in Format 1 aufgeklappt waren, landen in openIds (nur mit keepIds).
  function nodes(input, opts) {
    const o = opts || {},
      r = o.report || report(),
      ctx = o.ctx || { n: 0, ids: new Set() },
      openIds = [];
    const label = (path) => (path.length ? path.join(" › ") : "Modell");
    function walk(arr, path, depth) {
      const out = [];
      arr.forEach((raw, i) => {
        const here = path.concat(`Eintrag ${i + 1}`);
        if (!isObj(raw)) {
          r.err(label(here), `${typeOf(raw)} statt Eintrag (JSON-Objekt)`);
          return;
        }
        if (++ctx.n > MAX_NODES) {
          if (ctx.n === MAX_NODES + 1) r.err(label(path), `mehr als ${MAX_NODES} Einträge – zu groß für das Werkzeug`);
          return;
        }
        const name = bi(raw.name, label(here), "Name", r);
        const where = label(path.concat(name.de.trim() ? `„${name.de.trim().slice(0, 60)}“` : `Eintrag ${i + 1}`));
        const isGroup = raw.type === "group" || (raw.type == null && Array.isArray(raw.children));
        if (raw.type != null && raw.type !== "group" && raw.type !== "item")
          r.fix(where, `Art „${String(raw.type)}“ unbekannt – als ${isGroup ? "Gruppe" : "Element"} übernommen`);
        const n = { type: isGroup ? "group" : "item", name, desc: bi(raw.desc, where, "Beschreibung", r) };
        if (o.keepIds && raw.id != null) {
          const id = typeof raw.id === "string" ? raw.id.trim() : "";
          if (!/^[\w.:-]{1,80}$/.test(id)) r.fix(where, "ID ungültig – neu vergeben");
          else if (ctx.ids.has(id)) r.fix(where, `ID „${id}“ doppelt – neu vergeben`);
          else {
            n.id = id;
            ctx.ids.add(id);
          }
        }
        const mn = cardVal(raw.min, where, "Minimum", r),
          mx = cardVal(raw.max, where, "Maximum", r);
        if (mn === "*") {
          r.fix(where, "Minimum „*“ ist keine Kardinalität – als unbekannt übernommen");
          n.min = null;
        } else if (mn !== undefined) n.min = mn;
        if (mx !== undefined) n.max = mx;
        ["conf", "status", "dtype"].forEach((k) => {
          if (raw[k] != null) n[k] = str(raw[k], where, { conf: "Konformanz", status: "Status", dtype: "Datentyp" }[k], r);
        });
        if (n.dtype && C && !C.DT[n.dtype]) {
          r.fix(where, `Datentyp „${n.dtype}“ unbekannt – Datentyp offen`);
          n.dtype = null;
        }
        n.vs = valueSet(raw.vs, where, r);
        n.fixed = raw.fixed == null ? null : coding(raw.fixed, where, "Fester Wert:", r, true);
        n.ta = list(raw.ta, where, "Terminologie-Assoziationen", r)
          .map((t, k) => coding(t, where, `Assoziation ${k + 1}:`, r))
          .filter(Boolean);
        n.fhir = raw.fhir == null ? null : str(raw.fhir, where, "FHIR-Mapping", r);
        n.props = list(raw.props, where, "Eigenschaften", r)
          .filter((p) => isObj(p) || (r.fix(where, `Eigenschaft: ${typeOf(p)} statt { name, value } – verworfen`), false))
          .map((p) => ({ name: str(p.name, where, "Eigenschaftsname", r), value: str(p.value, where, "Eigenschaftswert", r) }));
        n.condition = condition(raw.condition, raw.cond, where, r);
        n.obl = obligation(raw.obl, where, r);
        n.slice = slice(raw.slice, where, r);
        // null = kein Codesystem-Satellit; [] = Satellit ohne Angabe
        n.cs =
          raw.cs == null
            ? null
            : list(raw.cs, where, "Codesysteme", r)
                .map((x) => str(x, where, "Codesystem", r).trim())
                .filter(Boolean);
        n.constraints = constraints(raw.constraints, where, r);
        n.provenance = provenance(raw.provenance, raw.herkunft, where, r);
        const ad = adRef(raw.ad, where, r);
        if (ad) n.ad = ad;
        if (n.type === "group") {
          n.choice = !!raw.choice;
          n.slicing = slicing(raw.slicing, where, r);
          if (n.slicing) n.choice = false;
          if (raw.open && n.id) openIds.push(n.id);
          if (raw.children != null && !Array.isArray(raw.children)) {
            r.err(where, `Unterelemente: ${typeOf(raw.children)} statt Liste`);
            n.children = [];
          } else if (depth >= MAX_DEPTH && (raw.children || []).length) {
            r.err(where, `mehr als ${MAX_DEPTH} Ebenen verschachtelt`);
            n.children = [];
          } else n.children = walk(raw.children || [], path.concat(name.de.trim() || `Eintrag ${i + 1}`), depth + 1);
        } else if (Array.isArray(raw.children) && raw.children.length) r.err(where, "Element (kein Gruppe) mit Unterelementen");
        out.push(n);
      });
      return out;
    }
    if (!Array.isArray(input)) {
      r.err("Modell", `„nodes“ ist ${input === undefined ? "nicht vorhanden" : typeOf(input)} statt Liste`);
      return { ok: false, nodes: null, openIds, errors: r.errors, fixes: r.fixes, nFix: r.nFix };
    }
    const res = walk(input, [], 0);
    return { ok: !r.errors.length, nodes: r.errors.length ? null : res, openIds, errors: r.errors, fixes: r.fixes, nFix: r.nFix };
  }

  // Ausgangsstand aus ART-DECOR® (in Modelldateien und gespeicherten Ständen)
  function baseline(b, r) {
    if (b == null) return null;
    if (!isObj(b)) {
      r.fix("Ausgangsstand", `${typeOf(b)} statt Objekt – verworfen (Änderungsansicht entfällt)`);
      return null;
    }
    const res = nodes(b.nodes, { keepIds: true, report: r, ctx: { n: 0, ids: new Set() } });
    if (!res.nodes) {
      r.err("Ausgangsstand", "Elemente des ART-DECOR®-Stands nicht lesbar");
      return null;
    }
    return { quelle: isObj(b.quelle) ? b.quelle : null, geladenAm: str(b.geladenAm, "Ausgangsstand", "geladen am", r) || null, nodes: res.nodes };
  }

  // Erkennung der Dateiart (vor dem Prüfen): Modell, Datensatz des Import-Werkzeugs, Exportdatei, Bausteine, unbekannt
  function kind(data) {
    if (!isObj(data)) return "unbekannt";
    const f = typeof data.format === "string" ? data.format : "";
    if (/^ad-modell-/.test(f)) return "export";
    if (f === BLOCKS_FORMAT || f === "ad-mod-bausteine-1" || Array.isArray(data.blocks) || Array.isArray(data.bausteine)) return "bausteine";
    if (data.quelle && Array.isArray(data.nodes) && !data.model) return "artdecor";
    if (isObj(data.model) || Array.isArray(data.nodes)) return "modell";
    return "unbekannt";
  }
  // Formatversion: bekannte Formate (Format 1 wird beim Lesen umgewandelt), neuere → verständlicher Fehler
  function checkFormat(m, r) {
    const f = m.format == null ? "ad-mod-1" : String(m.format);
    if (KNOWN_MODEL.includes(f)) return f;
    // neuere Formate: ad-mod-model-3 … bzw. ad-mod-2 … (die frühere Zählweise)
    const k = /^ad-mod-(model-)?(\d+)$/.exec(f);
    if (k && +k[2] > (k[1] ? 2 : 1))
      r.err(
        "Datei",
        `Format „${f}“ stammt aus einer neueren AD-Mod-Version – bitte das Werkzeug aktualisieren (diese Version ${VERSION} liest ${KNOWN_MODEL.join(", ")})`,
      );
    else r.err("Datei", `Format „${f}“ ist keine AD-Mod-Modelldatei`);
    return f;
  }
  function target(m, r) {
    const t = isObj(m.target) ? m.target : isObj(m.ziel) ? { project: m.ziel.projekt, dataset: m.ziel.datensatz } : {};
    return { project: str(t.project, "Ziel", "Projekt", r), dataset: str(t.dataset, "Ziel", "Datensatz", r) };
  }

  // Modelldatei oder gespeicherter Stand: { model, basis } bzw. das Modell direkt
  function modelFile(data) {
    const r = report();
    const k = kind(data);
    if (k === "export") {
      r.err("Datei", "Das ist eine Exportdatei für das Import-Werkzeug (Format „" + data.format + "“), keine Modelldatei – bitte die .admod.json-Datei laden");
      return done(r);
    }
    if (k === "bausteine") {
      r.err("Datei", "Das ist eine Bausteindatei – bitte unter Bausteine ▾ › Importieren laden");
      return done(r);
    }
    if (k === "unbekannt") {
      r.err("Datei", "keine AD-Mod-Modelldatei (weder „model“ noch „nodes“ vorhanden)");
      return done(r);
    }
    const m = isObj(data.model) ? data.model : data;
    const from = checkFormat(m, r);
    if (r.errors.length) return done(r);
    const res = nodes(m.nodes, { keepIds: true, report: r });
    const out = {
      format: MODEL_FORMAT,
      name: bi(m.name, "Modell", "Modellname", r),
      status: str(m.status, "Modell", "Status", r) || "draft",
      target: target(m, r),
      nodes: res.nodes,
    };
    const b = isObj(data.model) ? baseline(data.basis, r) : null;
    const tool = isObj(data.tool) ? data.tool : isObj(data.werkzeug) ? data.werkzeug : null;
    return done(r, { model: out, basis: b, tool, openIds: res.openIds, migratedFrom: from === MODEL_FORMAT ? null : from });
  }
  // Datei des Import-Werkzeugs (Datensatz aus ART-DECOR®; Austauschformat ad-mod-1 mit quelle, unverändert)
  function artDecorFile(data) {
    const r = report();
    if (kind(data) !== "artdecor") {
      r.err("Datei", "keine Datei des Import-Werkzeugs (Felder „quelle“ und „nodes“)");
      return done(r);
    }
    if (!isObj(data.quelle)) r.err("Datei", "„quelle“ ist kein Objekt");
    const res = nodes(data.nodes, { keepIds: true, report: r });
    const q = isObj(data.quelle) ? data.quelle : {};
    return done(r, {
      model: {
        format: MODEL_FORMAT,
        name: bi(data.name, "Datensatz", "Name", r),
        status: str(data.status, "Datensatz", "Status", r) || "draft",
        target: { project: str(q.projekt, "Quelle", "Projekt", r), dataset: str(isObj(q.datensatz) ? q.datensatz.id : q.datensatz, "Quelle", "Datensatz", r) },
        nodes: res.nodes,
      },
      quelle: q,
    });
  }
  // Zwischenablage, Bausteine: nur Knoten (IDs werden ohnehin neu vergeben)
  const nodeList = (arr) => {
    const r = report();
    const res = nodes(arr, { report: r });
    return done(r, { nodes: res.nodes });
  };
  function done(r, payload) {
    return Object.assign({ ok: !r.errors.length, errors: r.errors, fixes: r.fixes, nFix: r.nFix }, r.errors.length ? {} : payload || {});
  }

  // Plausibilität vor dem Export als Änderungen (ad-modell-2): passt der Ausgangsstand zum Modell?
  // baseNodes/curNodes: Knotenlisten; removed: Anzahl der Knoten, die auf „cancelled“ gehen würden
  function exportPlausibility(baseNodes, curNodes, removed) {
    const out = { errors: [], warnings: [], shared: 0, baseCount: 0, removedShare: 0 };
    if (!baseNodes) return out;
    const all = C.allNodes,
      baseIds = new Set(
        all(baseNodes)
          .filter((n) => n.ad)
          .map((n) => n.ad.id),
      );
    out.baseCount = baseIds.size;
    const seen = new Map(),
      foreign = [];
    all(curNodes).forEach((n) => {
      if (!n.ad) return;
      seen.set(n.ad.id, (seen.get(n.ad.id) || 0) + 1);
      if (baseIds.has(n.ad.id)) out.shared++;
      else foreign.push(n.name.de || n.ad.id);
    });
    const dup = [...seen].filter(([, k]) => k > 1).map(([id]) => id);
    if (dup.length)
      out.errors.push(
        `${dup.length} ART-DECOR®-ID(s) mehrfach im Modell (z. B. ${dup[0]}) – Elemente wurden wohl kopiert statt verschoben; die Kopie bitte neu anlegen`,
      );
    if (baseIds.size && !out.shared)
      out.errors.push(
        "Modell und ART-DECOR®-Stand haben kein einziges gemeinsames Element – der Ausgangsstand gehört offenbar zu einem anderen Datensatz. Export als Änderungen würde alles auf „cancelled“ setzen.",
      );
    if (foreign.length) out.warnings.push(`${foreign.length} Element(e) tragen ART-DECOR®-IDs, die im Ausgangsstand nicht vorkommen (z. B. „${foreign[0]}“)`);
    out.removedShare = baseIds.size ? removed / baseIds.size : 0;
    if (out.shared && removed && out.removedShare > 0.2)
      out.warnings.push(`${removed} von ${baseIds.size} Elementen (${Math.round(out.removedShare * 100)} %) würden in ART-DECOR® auf „cancelled“ gesetzt`);
    return out;
  }

  // Kardinalität, die (fälschlich) im Namen steht – wird beim Export ohnehin angehängt
  const CARD_IN_NAME = /\s*\[\s*\d+\s*\.\.\s*[\d*n]+\s*\]\s*/;
  const stripCardFromName = (s) =>
    String(s || "")
      .replace(new RegExp(CARD_IN_NAME.source, "g"), " ")
      .replace(/\s{2,}/g, " ")
      .trim();

  ADM.VERSION = VERSION;
  ADM.schema = {
    VERSION,
    MODEL_FORMAT,
    KNOWN_MODEL,
    BLOCKS_FORMAT,
    CLIPBOARD_FORMAT,
    TIME_PRECISION,
    kind,
    modelFile,
    artDecorFile,
    nodeList,
    nodes,
    exportPlausibility,
    CARD_IN_NAME,
    stripCardFromName,
  };
})(typeof window !== "undefined" ? window : globalThis);
