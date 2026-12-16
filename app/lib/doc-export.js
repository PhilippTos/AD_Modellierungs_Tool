/* AD-Mod – lesbare Dokumentation des Modells als eigenständige HTML-Seite (ohne DOM; druckbar als PDF). */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));

  function build(model, opts) {
    const C = ADM.core,
      esc = C.escHtml;
    const o = Object.assign(
      { en: false, checks: true, ref: true, vsAppendix: true, nameOf: null, issuesOf: null, refOf: null, refLabel: "", stand: new Date() },
      opts || {},
    );
    const all = C.allNodes(model.nodes),
      vsList = [];
    const kind = (n) => (n.type === "group" ? (n.slicing ? "▥" : n.choice ? "◇" : "▣") : "●");
    const para = (t) =>
      esc(t)
        .replace(/\n{2,}/g, "<br><br>")
        .replace(/\n/g, "<br>");
    function termCell(n) {
      const out = [];
      if (n.vs) {
        const v = n.vs;
        if (v.mode === "ref") out.push(`<div><b>ValueSet</b> (Verweis): <code>${esc(v.ref)}</code> · ${esc(v.strength)}</div>`);
        else {
          const no = v.concepts.length ? vsList.push({ n, v }) : 0; // nur ValueSets mit eigenen Konzepten kommen in den Anhang
          out.push(
            `<div><b>ValueSet</b> ${esc(v.displayName.de || "(ohne Namen)")} · ${esc(v.strength)} · ${v.concepts.length} Konzept(e)${v.includes.length ? " + " + esc(v.includes.map(C.csName).join(", ")) : ""}${o.vsAppendix && no ? ` <a href="#vs-${no}">→ Anhang ${no}</a>` : ""}</div>`,
          );
        }
      }
      if (n.fixed)
        out.push(
          `<div><b>Fester Wert</b>: ${C.CODED.has(n.dtype) ? `${esc(n.fixed.code)} | ${esc(n.fixed.display)} (${esc(C.csName(n.fixed.system))})` : esc(n.fixed.value)}</div>`,
        );
      n.ta.forEach((t) => out.push(`<div><b>Assoziation</b>: ${esc(t.code)} ${esc(t.display)} (${esc(C.csName(t.system))})</div>`));
      if (!C.constraintsEmpty(n.constraints)) out.push(`<div><b>Wertangaben</b>: ${esc(C.constraintText(n.constraints))}</div>`);
      if ((n.cs || []).length) out.push(`<div><b>Codesysteme</b>: ${n.cs.map((x) => esc(C.csName(x))).join(", ")}</div>`);
      C.mappingsOf(n)
        .filter((m) => m.value)
        .forEach((m) => out.push(`<div><b>${esc(C.MAP_SYSTEMS[m.sys].label)}</b>: ${esc(m.value)}${m.comment ? ` – ${esc(m.comment)}` : ""}</div>`));
      if (!C.oblEmpty(n.obl)) out.push(`<div><b>Obligation</b>: ${esc(C.oblText(n.obl))}${n.obl.src ? ` (${esc(n.obl.src)})` : ""}</div>`);
      return out.join("");
    }
    function row(n, depth) {
      const desc = (n.desc.de || "").trim(),
        cond = n.conf === "C" ? C.condSentence(n, o.nameOf) : "";
      const props = n.props
        .filter((p) => p.name && p.value && !/-Mapping(-Overlap|-Kommentar)?-1$/.test(p.name) && !C.DERIVED_PROP_RE.test(p.name))
        .map((p) => `${esc(p.name)}: ${esc(p.value)}`);
      const ref = o.ref && o.refOf ? o.refOf(n) : null,
        iss = o.checks && o.issuesOf ? o.issuesOf(n.id) : [];
      let h = `<tr class="d${Math.min(depth, 6)} ${n.type}"><td class="nm" style="padding-left:${6 + depth * 16}px"><span class="k">${kind(n)}</span>${esc(n.name.de || "(ohne Namen)")}`;
      if (o.en && n.name.en && n.name.en !== n.name.de) h += `<div class="en">${esc(n.name.en)}</div>`;
      h += `</td><td class="c">${esc(C.card(n))}</td><td class="c">${esc(n.conf)}</td><td>${n.type === "group" ? (n.slicing ? `Slices<div class="pr">${esc(C.slicingText(n.slicing))}</div>` : n.choice ? "Auswahl" : "Gruppe") : esc(C.DT[n.dtype] || "–")}${n.slice && n.slice.name ? `<div class="pr">Slice ${esc(n.slice.name)}${n.slice.value ? " = " + esc(n.slice.value) : ""}</div>` : ""}</td>`;
      h += `<td>${para(desc)}${cond ? `<div class="cond">${esc(cond)}</div>` : ""}${o.en && n.desc.en ? `<div class="en">${para(n.desc.en)}</div>` : ""}${props.length ? `<div class="pr">${props.join(" · ")}</div>` : ""}</td>`;
      h += `<td>${termCell(n)}</td><td>${n.fhir ? `<code>${esc(n.fhir)}</code>` : ""}</td>`;
      if (o.ref && o.refOf)
        h += `<td>${ref ? `<code>${esc(ref.key)}</code><div class="ov ov-${esc(ref.st)}">${esc(ref.st)}</div>` : '<span class="ov ov-zusatz">zusätzlich</span>'}</td>`;
      if (o.checks && o.issuesOf) h += `<td>${iss.map((i) => `<div class="is ${i.sev}">${esc(i.text)}</div>`).join("")}</td>`;
      h += "</tr>";
      return h + (n.children || []).map((c) => row(c, depth + 1)).join("");
    }
    const head = `<tr><th>Element</th><th>Kard.</th><th>Konf.</th><th>Datentyp</th><th>Beschreibung</th><th>Terminologie</th><th>FHIR</th>${o.ref && o.refOf ? `<th>${esc(o.refLabel || "Referenz")}</th>` : ""}${o.checks && o.issuesOf ? "<th>Prüfhinweise</th>" : ""}</tr>`;
    const sections = model.nodes
      .map(
        (n, i) =>
          `<section><h2 id="s${i}">${kind(n)} ${esc(n.name.de || "(ohne Namen)")} <small>${esc(C.card(n))}</small></h2>${n.desc.de ? `<p>${para(n.desc.de)}</p>` : ""}<table><thead>${head}</thead><tbody>${row(n, 0)}</tbody></table></section>`,
      )
      .join("");
    const toc = model.nodes.map((n, i) => `<li><a href="#s${i}">${esc(n.name.de || "(ohne Namen)")}</a></li>`).join("");
    const cnt = { g: all.filter((n) => n.type === "group").length, i: all.filter((n) => n.type === "item").length, vs: all.filter((n) => n.vs).length };
    const appendix =
      o.vsAppendix && vsList.length
        ? `<section class="app"><h2>Anhang: ValueSets</h2>${vsList
            .map(
              ({ n, v }, k) =>
                `<h3 id="vs-${k + 1}">${k + 1}. ${esc(v.displayName.de || "(ohne Namen)")} <small>für „${esc(n.name.de)}“ · ${esc(v.strength)}</small></h3>${v.desc ? `<p>${para(v.desc)}</p>` : ""}<table class="vs"><thead><tr><th>Code</th><th>Anzeigename</th><th>Codesystem</th><th>Art</th></tr></thead><tbody>${v.concepts.map((c) => `<tr><td><code>${esc(c.code)}</code></td><td>${esc(c.display)}</td><td>${esc(C.csName(c.system))}</td><td>${esc(C.VS_TYPES[c.type] || c.type)}</td></tr>`).join("")}</tbody></table>`,
            )
            .join("")}</section>`
        : "";
    const stand = o.stand.toLocaleString ? o.stand.toLocaleString("de-DE") : String(o.stand);
    return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(model.name.de || "Modell")} – Dokumentation</title>
<style>
body{font:13px/1.45 system-ui,"Segoe UI",sans-serif;color:#1d1d1f;margin:24px;max-width:1400px}
h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:26px 0 6px;border-bottom:2px solid #e8590c;padding-bottom:3px}h2 small,h3 small{font-weight:400;color:#777;font-size:12px}h3{font-size:14px;margin:18px 0 4px}
.meta{color:#555;margin-bottom:10px}.stats span{display:inline-block;background:#f4f2ee;border-radius:8px;padding:3px 9px;margin-right:6px}
table{border-collapse:collapse;width:100%;margin:6px 0}th,td{border:1px solid #ddd8cd;padding:4px 6px;vertical-align:top;text-align:left}th{background:#f6f5f2;font-size:12px}
tr.group td.nm{font-weight:700}td.c{text-align:center;white-space:nowrap}.k{color:#b07a00;margin-right:5px}tr.item .k{color:#3b5bdb}
.en{color:#777;font-size:12px;font-style:italic}.cond{margin-top:4px;font-weight:600;color:#a63e00}.pr{margin-top:4px;color:#666;font-size:12px}
code{font-size:11.5px;background:#f4f2ee;border-radius:4px;padding:0 3px}.ov{font-size:11.5px;font-weight:600}.ov-deckungsgleich{color:#2f9e44}.ov-enger{color:#0ca678}.ov-weiter{color:#c77700}.ov-ungenau{color:#e8590c}.ov-zusatz{color:#3b82f6}.ov-fehlerhaft{color:#e03131}
.is{font-size:11.5px}.is.err{color:#e03131}.is.warn{color:#b26b00}.is.info{color:#3b82f6}
.legend{font-size:12px;color:#555;margin:6px 0 14px}footer{margin-top:28px;color:#888;font-size:11.5px}
@media print{body{margin:10mm;font-size:9.5pt}thead{display:table-header-group}tr{break-inside:avoid}section{break-before:auto}a{color:inherit;text-decoration:none}}
</style></head><body>
<h1>${esc(model.name.de || "Modell")}</h1>
<div class="meta">${model.name.en ? esc(model.name.en) + " · " : ""}Stand ${esc(stand)}${model.target && model.target.dataset ? ` · Ziel: ${esc(model.target.project)} ${esc(model.target.dataset)}` : ""}</div>
<div class="stats"><span>${cnt.g} Gruppen</span><span>${cnt.i} Elemente</span><span>${cnt.vs} ValueSets</span></div>
<div class="legend">▣ Gruppe · ◇ Auswahl (Kardinalität = Anzahl gewählter Optionen) · ● Element · Konformanz: R erforderlich, M Pflicht, C bedingt, O optional, NP nicht erlaubt</div>
${model.nodes.length > 1 ? `<ol>${toc}</ol>` : ""}
${sections}
${appendix}
<footer>Erstellt mit AD-Mod am ${esc(stand)}</footer>
</body></html>`;
  }

  ADM.docExport = { build };
})(typeof window !== "undefined" ? window : globalThis);
