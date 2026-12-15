/* AD-Mod – Referenzmodelle aus FHIR-Paketen lesen (ohne DOM).
   package.tgz (ustar, gzip) oder einzelne StructureDefinition-/Bundle-JSONs; behalten werden logische Modelle (kind = logical).
   Obligations-Profile (derivation = constraint, z. B. EHDSConditionObligations) werden nicht als Modell behalten, sondern ihre
   Obligations je Element dem Basismodell zugeordnet – getrennt nach Kontext (z. B. "" allgemein, "Laboratory" im Laborbefund). */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));

  const RANK = { SHALL: 3, SHOULD: 2, MAY: 1 };
  function reduceSD(sd) {
    const els = (sd.snapshot && sd.snapshot.element) || (sd.differential && sd.differential.element) || [];
    return {
      url: sd.url,
      name: sd.name,
      title: sd.title || sd.name,
      version: sd.version || "",
      desc: String(sd.description || "").slice(0, 300),
      elements: els
        .filter((e) => e.path)
        .map((e) => {
          const o = {
            p: e.path,
            min: e.min == null ? 0 : e.min,
            max: e.max == null ? "1" : String(e.max),
            t: (e.type || []).map((t) => t.code),
            s: e.short || "",
            d: String(e.definition || "").slice(0, 600),
            b: e.binding
              ? {
                  st: e.binding.strength || "",
                  vs: e.binding.valueSet ? String(e.binding.valueSet).split("|")[0] : "",
                  d: String(e.binding.description || "").slice(0, 200),
                }
              : null,
          };
          if (e.requirements) o.r = String(e.requirements).slice(0, 200); // Herkunft (z. B. „eHN PS Guideline, ISO IPS“)
          if (e.comment) o.c = String(e.comment).slice(0, 400);
          const bp = e.base && e.base.path ? e.base.path.split(".")[0] : ""; // geerbt aus einem anderen Modell (z. B. EHDSDocument)
          if (bp && bp !== sd.name && bp !== "Base") o.ib = bp;
          return o;
        }),
    };
  }
  // Obligations eines Profils: { "<Elementpfad>": { prod, disp, proc } } – Slices (":…") gehören zum Element; das stärkste gilt.
  // Typ-Slices einer Auswahl (z. B. „value[x]:valueQuantity“) stehen zusätzlich unter ihrer eigenen ID – die EU vergibt je Datentyp
  // eigene Obligations; AD-Mod ordnet sie den Optionen der Auswahl zu.
  function obligationsOf(sd) {
    const out = {};
    for (const e of (sd.snapshot && sd.snapshot.element) || []) {
      const id = String(e.id || e.path),
        path = id.replace(/:[^.]+/g, ""),
        keys = /:[^.]+$/.test(id) && !/:[^.]+\./.test(id) ? [path, id] : [path];
      for (const x of e.extension || []) {
        if (!/\/obligation$/.test(x.url || "")) continue;
        const sub = (u) => (x.extension || []).find((y) => y.url === u) || {};
        const m = /^(SHALL|SHOULD|MAY):([\w-]+)$/.exec(sub("code").valueCode || ""),
          act = String(sub("actor").valueCanonical || "");
        if (!m) continue;
        const k =
          /producer/i.test(act) && m[2] === "able-to-populate"
            ? "prod"
            : /consumer/i.test(act) && m[2] === "display"
              ? "disp"
              : /consumer/i.test(act) && m[2] === "process"
                ? "proc"
                : null;
        if (!k) continue;
        for (const key of keys) {
          const o = out[key] || (out[key] = {});
          if (!o[k] || RANK[m[1]] > RANK[o[k]]) o[k] = m[1];
        }
      }
    }
    return out;
  }
  const hasObligations = (sd) => ((sd.snapshot && sd.snapshot.element) || []).some((e) => (e.extension || []).some((x) => /\/obligation$/.test(x.url || "")));
  // tar.gz lesen (ustar, lange Namen über „L“/PAX)
  async function readTgz(blob) {
    const buf = new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    const dec = new TextDecoder(),
      out = {};
    let off = 0,
      longName = null;
    const str = (a, b) => {
      const t = dec.decode(buf.subarray(off + a, off + b));
      const z = t.indexOf("\0");
      return z >= 0 ? t.slice(0, z) : t;
    };
    while (off + 512 <= buf.length) {
      const n0 = str(0, 100);
      if (!n0) break;
      const size = parseInt(str(124, 136).trim() || "0", 8) || 0,
        type = str(156, 157),
        prefix = str(345, 500),
        start = off + 512;
      const name = longName || (prefix ? prefix + "/" + n0 : n0);
      longName = null;
      if (type === "L") longName = dec.decode(buf.subarray(start, start + size)).split("\0")[0];
      else if (type === "x") {
        const m = /\d+ path=([^\n]+)\n/.exec(dec.decode(buf.subarray(start, start + size)));
        if (m) longName = m[1];
      } else if (type === "0" || type === "") out[name] = buf.subarray(start, start + size);
      off = start + Math.ceil(size / 512) * 512;
    }
    return out;
  }
  // gelesene JSON-Ressourcen → { models, pkg, rootUrl, label, version, meta }
  function collect(jsons, pkg) {
    const models = {},
      profiles = [],
      actors = [];
    /** @type {any} */
    let ig = null;
    const take = (j) => {
      if (!j) return;
      if (j.resourceType === "Bundle") (j.entry || []).forEach((e) => take(e.resource));
      else if (j.resourceType === "StructureDefinition" && j.kind === "logical" && j.url) {
        if (j.derivation === "constraint" && hasObligations(j)) profiles.push(j);
        else models[j.url] = reduceSD(j);
      } else if (j.resourceType === "ActorDefinition") actors.push({ url: j.url, title: j.title || j.name || "", type: j.type || "" });
      else if (j.resourceType === "ImplementationGuide") ig = j;
    };
    jsons.forEach(take);
    // Obligations dem Basismodell zuordnen: Kontext = Profilname ohne Basisname und ohne „Obligations“
    let nObl = 0;
    for (const p of profiles) {
      const base = models[p.baseDefinition];
      if (!base) continue;
      const ctx = String(p.name || "")
        .replace(/Obligations$/, "")
        .replace(base.name, "");
      const o = obligationsOf(p);
      base.obl = base.obl || {};
      base.obl[ctx] = o;
      nObl += Object.keys(o).length;
    }
    const urls = Object.keys(models);
    if (!urls.length) throw new Error("keine logischen Modelle (StructureDefinition, kind = logical) gefunden");
    const rootUrl = urls.find((u) => /PatientSummary$/.test(models[u].name)) || urls[0];
    const version = (pkg && pkg.version) || models[rootUrl].version || "";
    const label =
      pkg && /ehds/i.test(pkg.name || "")
        ? "EHDS"
        : String((pkg && pkg.name) || models[rootUrl].name)
            .replace(/[^A-Za-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 20);
    const d = pkg && /^\d{8}/.test(pkg.date || "") ? `${pkg.date.slice(0, 4)}-${pkg.date.slice(4, 6)}-${pkg.date.slice(6, 8)}` : (pkg && pkg.date) || "";
    const meta = {
      title: (ig && ig.title) || (pkg && (pkg.title || pkg.description)) || "",
      date: d,
      license: (pkg && pkg.license) || (ig && ig.license) || "",
      fhir: (pkg && (pkg.fhirVersions || [])[0]) || "",
      canonical: (pkg && pkg.canonical) || "",
      deps: pkg && pkg.dependencies ? Object.entries(pkg.dependencies).map(([k, v]) => `${k}#${v}`) : [],
      actors,
      profiles: profiles.length,
      obligations: nObl,
    };
    return { models, pkg, rootUrl, label, version, meta };
  }
  // Dateien (package.tgz oder JSON) lesen
  async function readFiles(files) {
    const jsons = [];
    /** @type {any} */
    let pkg = null;
    for (const f of files) {
      if (/\.t?gz$/i.test(f.name)) {
        const entries = await readTgz(f),
          dec = new TextDecoder();
        for (const [nme, data] of Object.entries(entries)) {
          if (!/\.json$/i.test(nme) || /(^|\/)(\.index|validation-[\w-]+)\.json$/.test(nme)) continue;
          let j;
          try {
            j = JSON.parse(dec.decode(data));
          } catch (e) {
            continue;
          }
          if (/(^|\/)package\.json$/.test(nme)) pkg = j;
          else jsons.push(j);
        }
      } else {
        try {
          const j = JSON.parse(await f.text());
          if (j && j.name && j.version && j.fhirVersions) pkg = j;
          else jsons.push(j);
        } catch (e) {
          /* keine JSON-Datei */
        }
      }
    }
    return collect(jsons, pkg);
  }
  // Kontext der Obligations zur gewählten Wurzel (z. B. EHDSLaboratoryReport → "Laboratory")
  const contextOf = (rootName) => (/Laboratory/.test(rootName || "") ? "Laboratory" : "");
  // Obligations eines Elements im Kontext; Rückfall auf den allgemeinen Kontext
  function obligationFor(model, path, ctx) {
    if (!model || !model.obl) return null;
    return (model.obl[ctx] && model.obl[ctx][path]) || (model.obl[""] && model.obl[""][path]) || null;
  }

  ADM.fhirRef = { reduceSD, readTgz, readFiles, collect, obligationsOf, contextOf, obligationFor };
})(typeof window !== "undefined" ? window : globalThis);
