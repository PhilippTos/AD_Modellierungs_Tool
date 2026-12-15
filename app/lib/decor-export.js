/* AD-Mod – Modell als Ausschnitt einer ART-DECOR®-Projektdatei (DECOR-XML) exportieren (ohne DOM).
   Inhalt: <datasets> mit dem Datensatz und <terminology> mit Terminologie-Assoziationen und neu angelegten ValueSets –
   zum Einfügen in ein bestehendes Projekt (project, ids usw. kommen aus dem Zielprojekt).
   IDs: geladene Elemente behalten ihre ART-DECOR®-ID; neue bekommen <Basis-OID>.<Typ>.<n> oder – ohne Basis-OID – Platzhalter TEMP.<Typ>.<n>
   (Typen wie in ART-DECOR®: 1 Datensatz, 2 Konzept, 11 ValueSet).
   Aufbau abgeglichen mit Projektdateien aus ART-DECOR® (Reihenfolge, Attribute, ID-Muster, equivalence, completeCodeSystem).
   Kardinalität, Auswahl und Bedingung nach den AD-Mod-Konventionen (im Namen bzw. in der Beschreibung) – eine Transaktion folgt später. */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));

  const LANG = { de: "de-DE", en: "en-US" };
  const STATUS = { draft: "draft", new: "new", pending: "pending", final: "final", deprecated: "deprecated" };
  const isOid = (x) => /^[0-2](\.(0|[1-9]\d*))+$/.test(String(x || ""));
  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const comment = (s) => "<!-- " + String(s).replace(/-{2,}/g, "–").replace(/-$/, "– ") + " -->";
  const attrs = (o) =>
    Object.entries(o)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([k, v]) => ` ${k}="${esc(v)}"`)
      .join("");
  // ART-DECOR®-Zeitstempel: ohne Zeitzone und Millisekunden
  const stamp = (iso) =>
    String(iso || "")
      .replace(/\.\d+/, "")
      .replace(/Z$|[+-]\d\d:\d\d$/, "")
      .slice(0, 19);
  // Beschreibung als einfaches XHTML: Leerzeile = Absatz, Zeilenumbruch = <br/>
  const xhtml = (t) =>
    String(t)
      .trim()
      .split(/\n{2,}/)
      .map((p) => p.split("\n").map(esc).join("<br/>"))
      .map((p, i, a) => (a.length > 1 ? `<p>${p}</p>` : p))
      .join("");

  // Wertangaben (constraints) und fester Wert eines nicht kodierten Elements → Attribute von valueDomain/property.
  // Reihenfolge der Attribute wie in ART-DECOR®; je Wertebereich (Einheit) eine property, Länge/Genauigkeit/Vorgabe/fester Wert an der ersten.
  function propertiesOf(n) {
    const c = n.constraints,
      fixed = n.fixed && n.fixed.value ? n.fixed.value : "";
    const common = {};
    if (c && c.defaultValue) common.default = c.defaultValue;
    if (fixed) common.fixed = fixed;
    if (c && c.minLength != null) common.minLength = c.minLength;
    if (c && c.maxLength != null) common.maxLength = c.maxLength;
    if (c && c.timePrecision) common.timeStampPrecision = c.timePrecision;
    const ranges = c ? c.ranges.map((r) => ({ minInclude: r.min, maxInclude: r.max, fractionDigits: r.fractionDigits, unit: r.unit })) : [];
    if (!ranges.length) return Object.keys(common).length ? [common] : [];
    return ranges.map((r, i) => (i ? r : Object.assign(r, common)));
  }

  function build(model, opts) {
    const C = ADM.core;
    const o = Object.assign(
      {
        zweck: "import",
        baseOid: "",
        now: new Date(Date.now() - new Date().getTimezoneOffset() * 60e3).toISOString(),
        en: true,
        nameOf: null,
        changed: null,
        issuesOf: null,
        quelle: null,
      },
      opts || {},
    );
    const warnings = [],
      view = o.zweck !== "import";
    const now = stamp(o.now),
      today = now.slice(0, 10) + "T00:00:00";
    let base = String(o.baseOid || "").trim();
    if (base && !isOid(base)) {
      warnings.push(`Basis-OID „${base}“ ist keine gültige OID – es werden Platzhalter verwendet`);
      base = "";
    }
    const all = C.allNodes(model.nodes);
    // Zähler je Typ; mit Basis-OID nach der höchsten schon vergebenen Nummer weiterzählen
    const seq = { 1: 0, 2: 0, 11: 0 };
    if (base) {
      const re = new RegExp("^" + base.replace(/\./g, "\\.") + "\\.(1|2|11)\\.(\\d+)$");
      const ids = all
        .filter((n) => n.ad)
        .map((n) => n.ad.id)
        .concat(o.quelle && o.quelle.datensatz ? [o.quelle.datensatz.id] : []);
      ids.forEach((id) => {
        const m = re.exec(id || "");
        if (m) seq[m[1]] = Math.max(seq[m[1]], +m[2]);
      });
    }
    let placeholders = 0;
    const newId = (type) => {
      if (!base) placeholders++;
      return `${base || "TEMP"}.${type}.${++seq[type]}`;
    };
    const langs = o.en ? ["de", "en"] : ["de"];
    const out = [],
      ind = (d) => "  ".repeat(d);
    const line = (d, s) => out.push(ind(d) + s);
    const names = (d, get, tag) =>
      langs.forEach((l) => {
        const v = get(l);
        if (v) line(d, `<${tag || "name"} language="${LANG[l]}">${esc(v)}</${tag || "name"}>`);
      });
    // desc steht in ART-DECOR® bei jedem Konzept und Datensatz – deutsch notfalls leer
    const descs = (d, get) =>
      langs.forEach((l) => {
        const v = get(l) || "";
        if (v.trim()) line(d, `<desc language="${LANG[l]}">${xhtml(v)}</desc>`);
        else if (l === "de") line(d, `<desc language="de-DE"/>`);
      });

    // ValueSets und Assoziationen sammeln (gleiche ValueSets nur einmal)
    const assoc = [],
      vsList = [],
      vsBySig = new Map();
    let unknownList = 0,
      urlRefs = 0,
      adHoc = 0,
      keptLists = 0;
    function valueSetId(v) {
      const sig = JSON.stringify([C.vsTechName(v), v.concepts, v.includes]);
      if (vsBySig.has(sig)) return vsBySig.get(sig).id;
      const vs = { id: newId(11), v };
      vsBySig.set(sig, vs);
      vsList.push(vs);
      return vs.id;
    }

    function concept(n, d) {
      const id = n.ad ? n.ad.id : newId(2);
      const eff = n.ad && n.ad.effectiveDate ? stamp(n.ad.effectiveDate) : today;
      const lm = n.ad ? (o.changed && o.changed(n) ? now : n.ad.lastModifiedDate ? stamp(n.ad.lastModifiedDate) : undefined) : undefined;
      if (view) {
        const info = [`Kardinalität ${C.card(n)}`, `Konformanz ${n.conf}`];
        if (n.type === "group" && n.choice) info.push("Auswahl");
        if (n.type === "group" && n.slicing) info.push("Slices (" + C.slicingText(n.slicing) + ")");
        if (!n.ad) info.push("neu");
        line(d, comment(info.join(" · ")));
        (o.issuesOf ? o.issuesOf(n.id) : []).forEach((i) => line(d, comment(`${i.sev === "err" ? "FEHLER" : "Warnung"}: ${i.text}`)));
      }
      line(
        d,
        `<concept${attrs({ id, effectiveDate: eff, statusCode: STATUS[n.status] || "draft", type: n.type === "group" ? "group" : "item", lastModifiedDate: lm })}>`,
      );
      names(d + 1, (l) => (l === "de" || (n.name.en || "").trim() ? C.fullName(n, l) : ""));
      descs(d + 1, (l) => C.composedDesc(n, l, o.nameOf));
      const props = [];
      if (n.fhir) props.push({ name: "FHIR-Mapping-1", value: n.fhir });
      n.props.filter((p) => p.name && p.value && !C.DERIVED_PROP_RE.test(p.name)).forEach((p) => props.push(p));
      props.push(...C.derivedProps(n));
      props.forEach((p) => line(d + 1, `<property${attrs({ name: p.name })}>${esc(p.value)}</property>`));
      if (n.type === "item") {
        const dt = n.dtype || "complex";
        if (!n.dtype) warnings.push(`„${n.name.de}“: Datentyp fehlt – als „complex“ geschrieben`);
        const coded = C.CODED.has(n.dtype);
        if (coded) {
          // Werteliste: echte IDs aus ART-DECOR® (ad.conceptList, vom Import-Werkzeug geliefert); sonst neu als <Konzept-ID>.0
          const known = n.ad && n.ad.conceptList ? n.ad.conceptList : null;
          if (n.ad && !known) unknownList++;
          const listRef = known && !known.id ? known.ref : null,
            listId = known && known.id ? known.id : listRef || id + ".0";
          const keep = known ? known.concepts : [];
          const base = listId.replace(/\.0$/, "");
          line(d + 1, `<valueDomain type="${dt}">`);
          if (listRef) line(d + 2, `<conceptList ref="${esc(listRef)}"/>`);
          else if (n.fixed) {
            // fester Wert: vorhandenes Konzept der Werteliste mit diesem Code weiterverwenden, sonst neu
            const hit =
              keep.find((c) => c.codes.some((k) => k.code === n.fixed.code && k.codeSystem === n.fixed.system)) || (keep.length === 1 ? keep[0] : null);
            const fid = hit ? hit.id : base + ".1";
            line(d + 2, `<conceptList id="${esc(listId)}">`);
            line(d + 3, `<concept id="${esc(fid)}">`);
            line(d + 4, `<name language="de-DE">${esc(n.fixed.display || (hit && hit.name) || n.fixed.code)}</name>`);
            line(d + 3, "</concept>");
            line(d + 2, "</conceptList>");
            assoc.push({
              conceptId: fid,
              code: n.fixed.code,
              codeSystem: n.fixed.system,
              codeSystemName: C.csName(n.fixed.system) !== n.fixed.system ? C.csName(n.fixed.system) : undefined,
              displayName: n.fixed.display,
              equivalence: "equivalent",
            });
            if (n.fixed.system === C.AD_HOC) adHoc++;
          } else if (keep.length) {
            // geladene Werteliste mit Konzepten: unverändert zurückschreiben (AD-Mod bearbeitet sie nicht)
            line(d + 2, `<conceptList id="${esc(listId)}">`);
            keep.forEach((c) => {
              line(d + 3, `<concept id="${esc(c.id)}">`);
              line(d + 4, `<name language="de-DE">${esc(c.name || c.id)}</name>`);
              line(d + 3, "</concept>");
              c.codes
                .filter((k) => k.code)
                .forEach((k) =>
                  assoc.push({
                    conceptId: c.id,
                    code: k.code,
                    codeSystem: k.codeSystem,
                    codeSystemName: C.csName(k.codeSystem) !== k.codeSystem ? C.csName(k.codeSystem) : undefined,
                    displayName: k.displayName,
                    equivalence: "equivalent",
                  }),
                );
            });
            line(d + 2, "</conceptList>");
            keptLists++;
          } else line(d + 2, `<conceptList id="${esc(listId)}"/>`);
          line(d + 1, "</valueDomain>");
          if (n.vs) {
            const v = n.vs;
            if (v.mode === "ref") {
              if (!isOid(v.ref)) urlRefs++;
              assoc.push({ conceptId: listId, valueSet: v.ref, flexibility: "dynamic", strength: v.strength });
            } else assoc.push({ conceptId: listId, valueSet: valueSetId(v), flexibility: today, strength: v.strength });
          }
        } else {
          // Wertangaben und fester Wert als valueDomain/property – je Wertebereich (Einheit) eine property, wie in ART-DECOR®
          const ps = propertiesOf(n);
          if (ps.length) {
            line(d + 1, `<valueDomain type="${dt}">`);
            ps.forEach((p) => line(d + 2, `<property${attrs(p)}/>`));
            line(d + 1, "</valueDomain>");
          } else line(d + 1, `<valueDomain type="${dt}"/>`);
        }
      }
      n.ta
        .filter((t) => t.code)
        .forEach((t) => {
          assoc.push({
            conceptId: id,
            code: t.code,
            codeSystem: t.system,
            codeSystemName: C.csName(t.system) !== t.system ? C.csName(t.system) : undefined,
            displayName: t.display,
            equivalence: "equivalent",
          });
          if (t.system === C.AD_HOC) adHoc++;
        });
      (n.children || []).forEach((c) => concept(c, d + 1));
      line(d, "</concept>");
    }

    // Datensatz
    const q = o.quelle && o.quelle.datensatz && typeof o.quelle.datensatz === "object" ? o.quelle.datensatz : null;
    const dsId = q && isOid(q.id) ? q.id : newId(1),
      dsEff = q && q.effectiveDate ? stamp(q.effectiveDate) : today;
    line(2, `<dataset${attrs({ id: dsId, effectiveDate: dsEff, statusCode: STATUS[model.status] || "draft" })}>`);
    names(3, (l) => (model.name[l] || "").trim());
    descs(3, () => "");
    model.nodes.forEach((n) => concept(n, 3));
    line(2, "</dataset>");

    // Terminologie
    const term = [];
    assoc.forEach((a) =>
      term.push(
        ind(2) +
          `<terminologyAssociation${attrs(Object.assign({ conceptId: a.conceptId }, a.valueSet ? { valueSet: a.valueSet, flexibility: a.flexibility, strength: a.strength } : { code: a.code, codeSystem: a.codeSystem, codeSystemName: a.codeSystemName, displayName: a.displayName }, { effectiveDate: today, equivalence: a.equivalence }))}/>`,
      ),
    );
    vsList.forEach(({ id, v }) => {
      term.push(
        ind(2) +
          `<valueSet${attrs({ id, name: C.vsTechName(v), displayName: v.displayName.de || C.vsTechName(v), effectiveDate: today, statusCode: STATUS[v.status] || "draft", versionLabel: v.version })}>`,
      );
      if (v.desc && v.desc.trim()) term.push(ind(3) + `<desc language="de-DE">${xhtml(v.desc)}</desc>`);
      v.includes.forEach((x) =>
        term.push(
          ind(3) + `<completeCodeSystem${attrs({ codeSystem: x, codeSystemName: C.csName(x) !== x ? C.csName(x) : undefined, flexibility: "dynamic" })}/>`,
        ),
      );
      if (v.concepts.length) {
        term.push(ind(3) + "<conceptList>");
        v.concepts
          .filter((c) => c.type !== "E")
          .forEach((c) => {
            term.push(
              ind(4) +
                `<concept${attrs({ code: c.code, codeSystem: c.system, codeSystemName: C.csName(c.system) !== c.system ? C.csName(c.system) : undefined, displayName: c.display, level: 0, type: c.type === "A" ? "A" : c.type === "D" ? "D" : "L" })}/>`,
            );
            if (c.system === C.AD_HOC) adHoc++;
          });
        v.concepts
          .filter((c) => c.type === "E")
          .forEach((c) => term.push(ind(4) + `<exception${attrs({ code: c.code, codeSystem: c.system, displayName: c.display, level: 0, type: "L" })}/>`));
        term.push(ind(3) + "</conceptList>");
      }
      term.push(ind(2) + "</valueSet>");
    });

    // Hinweise
    if (placeholders && !view)
      warnings.unshift(
        `${placeholders} Platzhalter-ID(s) „TEMP.…“ – vor dem Einfügen durch echte OIDs ersetzen (Basis-OID angeben) oder vom Import-Werkzeug ersetzen lassen`,
      );
    if (unknownList && !view)
      warnings.push(
        `${unknownList} geladene kodierte(s) Element(e): ID der Werteliste (conceptList) nicht bekannt – angenommen wird „<Konzept-ID>.0“; Datensatz mit einem aktuellen Import-Werkzeug neu laden oder beim Einfügen prüfen`,
      );
    if (keptLists) warnings.push(`${keptLists} geladene Werteliste(n) mit Konzepten unverändert übernommen (AD-Mod bearbeitet sie nicht)`);
    if (urlRefs) warnings.push(`${urlRefs} ValueSet-Verweis(e) als URL statt OID – ART-DECOR® erwartet in terminologyAssociation/@valueSet eine OID`);
    if (adHoc) warnings.push(`${adHoc} Code(s) aus dem Ad-hoc-Codesystem – vor dem Einfügen ein projekteigenes Codesystem (OID) festlegen`);

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      comment(
        `Erzeugt mit AD-Mod ${ADM.VERSION || ""} am ${now} – Ausschnitt einer DECOR-Projektdatei (datasets, terminology) zum Einfügen in ein bestehendes ART-DECOR®-Projekt`,
      ),
      comment(
        view
          ? "Zweck: Ansicht/Prüfung – Kommentare nennen Kardinalität, Konformanz und Prüfhinweise"
          : "Zweck: Import – Kardinalität, Auswahl und Bedingung nach den Konventionen im Namen bzw. in der Beschreibung",
      ),
      "<decor>",
      ind(1) + "<datasets>",
      ...out,
      ind(1) + "</datasets>",
      ...(term.length ? [ind(1) + "<terminology>", ...term, ind(1) + "</terminology>"] : []),
      "</decor>",
      "",
    ].join("\n");
    return {
      xml,
      warnings,
      counts: { concepts: all.length, valueSets: vsList.length, associations: assoc.length, placeholders, unknownLists: unknownList },
      datasetId: dsId,
    };
  }

  ADM.decorExport = { build, isOid, propertiesOf };
})(typeof window !== "undefined" ? window : globalThis);
