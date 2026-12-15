/* AD-Mod – ValueSet-Editor
   Kopfdaten, Konzepte, Codesysteme, Verweise. */
(function (app) {
  "use strict";
  const { CODED, STATUS, STRENGTH, AD_HOC, NF_OID, csMigrate, csName, csValid, NULLFLAVOR, VS_TYPES, vsTechName } = ADM.core;
  const state = app.state;
  const { $, el, tdot, normVs, find, change, render, csPicker, field, UNDO_NOTE, ask, toast, openDialog, iconButton } = app;
  Object.assign(app, { openTerm, openVsDialog });

  // ---------- ValueSet-Editor (komplettes ValueSet: Kopfdaten, Konzepte, ganze Codesysteme – oder Verweis auf ein bestehendes) ----------
  function openTerm(id, k) {
    if (k === "vs") {
      state.sel = id;
      state.pop = null;
      render();
      return openVsDialog(id);
    }
    state.sel = id;
    state.pop = null;
    state.focusSection = k;
    render();
  }
  function openVsDialog(id, draft) {
    const f = find(id);
    if (!f) return;
    const n = f.node,
      isNew = !!draft;
    if (!draft && !n.vs) return;
    const d = normVs(JSON.parse(JSON.stringify(draft || n.vs)));
    const dlg = $("#dlg-vs");
    let pasteOpen = false,
      dragFrom = -1;
    const inp = (val, set, attrs) => {
      const i = el("input");
      for (const [k, v] of Object.entries(attrs || {})) i.setAttribute(k, v);
      i.value = val || "";
      i.addEventListener("input", () => {
        set(i.value);
        refreshInfo();
      });
      return i;
    };
    const sel_ = (opts, val, set) => {
      const s = el("select");
      for (const [k, v] of Object.entries(opts)) {
        const o = new Option(v, k);
        o.selected = k === val;
        s.append(o);
      }
      s.addEventListener("change", () => set(s.value));
      return s;
    };
    let info = null;
    function problems() {
      const out = [];
      if (d.mode === "ref") {
        if (!d.ref.trim()) out.push("Verweis (OID oder URL) fehlt");
        return out;
      }
      if (!d.displayName.de.trim()) out.push("Anzeigename fehlt");
      if (!d.concepts.length && !d.includes.length) out.push("noch keine Konzepte und kein ganzes Codesystem");
      const seen = new Set();
      d.concepts.forEach((c, i) => {
        if (!c.code || !c.system) out.push(`Zeile ${i + 1}: Code und Codesystem angeben`);
        else if (!csValid(c.system)) out.push(`Zeile ${i + 1}: Codesystem ist keine gültige OID oder URL`);
        const k = c.system + "|" + c.code;
        if (c.code && seen.has(k)) out.push(`Zeile ${i + 1}: Code „${c.code}“ doppelt`);
        seen.add(k);
      });
      return out;
    }
    function refreshInfo() {
      if (!info) return;
      const p = problems();
      info.textContent = p.length
        ? "⚠ " + p.slice(0, 3).join(" · ") + (p.length > 3 ? ` · … (${p.length})` : "")
        : d.mode === "ref"
          ? "✓ Verweis vollständig"
          : `✓ ${d.concepts.length} Konzept(e)${d.includes.length ? " + " + d.includes.length + " ganze(s) Codesystem(e)" : ""}`;
      info.className = "vs-info" + (p.length ? " warn" : " ok");
    }
    function draw(focusRow) {
      dlg.replaceChildren();
      const h = el("div", "dlg-h vs-h");
      const close = iconButton("close", "Abbrechen", "dlg-x");
      close.addEventListener("click", () => dlg.close());
      const tt = el("div");
      tt.append(el("h2", null, isNew ? "Neues ValueSet" : "ValueSet"), el("div", "hint", `für „${n.name.de || "ohne Namen"}“`));
      h.append(tdot("vs", true), tt, close);
      const b = el("div", "dlg-b vs-b");
      const seg = el("div", "seg vs-mode");
      [
        ["new", "Neues ValueSet anlegen"],
        ["ref", "Bestehendes verwenden"],
      ].forEach(([m, l]) => {
        const x = el("button", null, l);
        x.type = "button";
        x.setAttribute("aria-pressed", d.mode === m);
        x.addEventListener("click", () => {
          d.mode = m;
          draw();
        });
        seg.append(x);
      });
      b.append(seg);
      if (d.mode === "ref") {
        b.append(
          field(
            "Verweis auf das ValueSet (OID oder canonical URL)",
            inp(
              d.ref,
              (v) => {
                d.ref = v;
              },
              { placeholder: "z. B. 1.2.276.0.76.11.… oder http://hl7.org/fhir/ValueSet/…" },
            ),
          ),
          field(
            "Bindungsstärke",
            sel_(STRENGTH, d.strength, (v) => {
              d.strength = v;
            }),
          ),
          el("div", "note", "Das ValueSet wird nicht angelegt, sondern nur am Element referenziert."),
        );
      } else {
        const r1 = el("div", "two");
        r1.append(
          field(
            "Anzeigename (DE)",
            inp(
              d.displayName.de,
              (v) => {
                d.displayName.de = v;
                techPh();
              },
              { placeholder: "z. B. Klinischer Status" },
            ),
          ),
          field(
            "Anzeigename (EN)",
            inp(
              d.displayName.en,
              (v) => {
                d.displayName.en = v;
              },
              { placeholder: "optional" },
            ),
          ),
        );
        const r2 = el("div", "three");
        const tech = inp(
          d.name,
          (v) => {
            d.name = v;
          },
          {},
        );
        const techPh = () => tech.setAttribute("placeholder", "automatisch: " + (vsTechName({ ...d, name: "" }) || "…"));
        techPh();
        r2.append(
          field("Technischer Name", tech),
          field(
            "Version",
            inp(
              d.version,
              (v) => {
                d.version = v;
              },
              { placeholder: "z. B. 1.0.0" },
            ),
          ),
          field(
            "Status",
            sel_(STATUS, d.status, (v) => {
              d.status = v;
            }),
          ),
        );
        const ta = el("textarea");
        ta.value = d.desc;
        ta.placeholder = "Wofür ist das ValueSet gedacht?";
        ta.addEventListener("input", () => {
          d.desc = ta.value;
        });
        b.append(
          r1,
          r2,
          field("Beschreibung", ta),
          field(
            "Bindungsstärke am Element",
            sel_(STRENGTH, d.strength, (v) => {
              d.strength = v;
            }),
          ),
        );
        // Konzepte
        const ch = el("div", "vs-sec-h");
        ch.append(el("h4", null, `Konzepte (${d.concepts.length})`));
        const act = (label, fn, title) => {
          const x = el("button", "btn sm", label);
          x.type = "button";
          if (title) x.title = title;
          x.addEventListener("click", fn);
          ch.append(x);
        };
        act("+ Konzept", () => {
          d.concepts.push({ code: "", system: lastSystem(), display: "", type: "L" });
          draw(d.concepts.length - 1);
        });
        act(
          "+ Ad-hoc-Code",
          () => {
            d.concepts.push({ code: "", system: AD_HOC, display: "", type: "L" });
            draw(d.concepts.length - 1);
          },
          "Code aus einem projekteigenen Codesystem (wird beim Import angelegt)",
        );
        act(
          "+ Ausnahme",
          () => {
            d.concepts.push({ code: "UNK", system: NF_OID, display: NULLFLAVOR.UNK, type: "E" });
            draw(d.concepts.length - 1);
          },
          "Ausnahme (nullFlavor), z. B. unbekannt",
        );
        act(
          pasteOpen ? "Einfügen schließen" : "Liste einfügen …",
          () => {
            pasteOpen = !pasteOpen;
            draw();
          },
          "mehrere Codes auf einmal, z. B. aus Excel kopiert",
        );
        b.append(ch);
        if (pasteOpen) {
          const pw = el("div", "vs-paste");
          const area = el("textarea");
          area.placeholder = "Je Zeile: Code ⇥ Anzeigename [⇥ Codesystem]\nTrennzeichen: Tab, Semikolon oder |";
          let pasteSys = lastSystem();
          const sys = csPicker(
            pasteSys,
            (v) => {
              pasteSys = v;
            },
            { label: "Codesystem für Zeilen ohne eigenes Codesystem" },
          );
          const go = el("button", "btn primary sm", "Übernehmen");
          go.type = "button";
          go.addEventListener("click", () => {
            let k = 0;
            area.value.split(/\r?\n/).forEach((line) => {
              const c = line.split(/\t|;|\|/).map((x) => x.trim());
              if (!c[0] || /^code$/i.test(c[0])) return;
              d.concepts.push({ code: c[0], display: c[1] || "", system: c[2] ? csMigrate(c[2]) : pasteSys, type: "L" });
              k++;
            });
            pasteOpen = false;
            draw();
            toast(`${k} Konzept(e) übernommen`);
          });
          const row = el("div", "vs-paste-f");
          row.append(sys, go);
          pw.append(area, row);
          b.append(pw);
        }
        const tbl = el("div", "vs-table");
        if (d.concepts.length) ["", "Code", "Codesystem", "Anzeigename", "Art", ""].forEach((t) => tbl.append(el("div", "vs-th", t)));
        d.concepts.forEach((c, i) => {
          const handle = el("div", "vs-drag", "⋮⋮");
          handle.title = "Ziehen zum Umsortieren";
          handle.draggable = true;
          handle.addEventListener("dragstart", (e) => {
            dragFrom = i;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", String(i));
          });
          const cells = [handle];
          let code;
          if (c.type === "E") {
            // Ausnahme: Auswahl aus nullFlavor
            code = el("select");
            code.setAttribute("aria-label", `Ausnahme Zeile ${i + 1}`);
            Object.entries(NULLFLAVOR).forEach(([k2, v2]) => code.append(new Option(`${k2} – ${v2}`, k2)));
            code.value = NULLFLAVOR[c.code] ? c.code : "UNK";
            code.addEventListener("change", () => {
              const old = NULLFLAVOR[c.code];
              c.code = code.value;
              if (!c.display || c.display === old) {
                c.display = NULLFLAVOR[c.code];
                disp.value = c.display;
              }
              refreshInfo();
            });
          } else
            code = inp(
              c.code,
              (v) => {
                c.code = v;
              },
              { "aria-label": `Code Zeile ${i + 1}` },
            );
          const sys =
            c.type === "E"
              ? el("div", "csp-fixed", "HL7 NullFlavor")
              : csPicker(
                  c.system,
                  (v) => {
                    c.system = v;
                    refreshInfo();
                  },
                  { label: `Codesystem Zeile ${i + 1}` },
                );
          const disp = inp(
            c.display,
            (v) => {
              c.display = v;
            },
            { "aria-label": `Anzeigename Zeile ${i + 1}` },
          );
          const typ = sel_(VS_TYPES, c.type, (v) => {
            const wasE = c.type === "E";
            c.type = v;
            if (v === "E") {
              c.system = NF_OID;
              if (!NULLFLAVOR[c.code]) {
                c.code = "UNK";
                c.display = NULLFLAVOR.UNK;
              }
            } else if (wasE) {
              c.system = lastSystem();
            }
            draw(i);
          });
          const x = iconButton("close", "Zeile entfernen", "danger");
          x.type = "button";
          x.addEventListener("click", () => {
            d.concepts.splice(i, 1);
            draw();
          });
          // Enter in der Zeile: neue Zeile darunter
          [code, sys, disp].forEach((f2) =>
            f2.addEventListener("keydown", (e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                d.concepts.splice(i + 1, 0, { code: "", system: c.system, display: "", type: "L" });
                draw(i + 1);
              }
            }),
          );
          cells.push(code, sys, disp, typ, x);
          cells.forEach((cel) => {
            cel.addEventListener("dragover", (e) => {
              if (dragFrom < 0) return;
              e.preventDefault();
              tbl.querySelectorAll(".vs-over").forEach((o) => o.classList.remove("vs-over"));
              cells.forEach((cc) => cc.classList.add("vs-over"));
            });
            cel.addEventListener("drop", (e) => {
              e.preventDefault();
              if (dragFrom < 0 || dragFrom === i) return;
              const [m] = d.concepts.splice(dragFrom, 1);
              d.concepts.splice(i, 0, m);
              dragFrom = -1;
              draw(i);
            });
            tbl.append(cel);
          });
        });
        tbl.addEventListener("dragend", () => {
          dragFrom = -1;
          tbl.querySelectorAll(".vs-over").forEach((o) => o.classList.remove("vs-over"));
        });
        if (!d.concepts.length)
          tbl.append(el("div", "vs-empty", "Noch keine Konzepte – „+ Konzept“, „Liste einfügen …“ oder unten ein ganzes Codesystem einschließen."));
        b.append(tbl);
        // ganze Codesysteme
        const ih = el("div", "vs-sec-h");
        ih.append(el("h4", null, "Ganze Codesysteme einschließen"));
        b.append(ih);
        const chips = el("div", "vs-chips");
        d.includes.forEach((s, i) => {
          const c = el("span", "vs-chip", csName(s));
          c.title = s;
          const x = iconButton("close", "Entfernen", "danger");
          x.type = "button";
          x.addEventListener("click", () => {
            d.includes.splice(i, 1);
            draw();
          });
          c.append(x);
          chips.append(c);
        });
        let incVal = "";
        const ni = csPicker(
          "",
          (v) => {
            incVal = v;
          },
          { noAdhoc: true, label: "ganzes Codesystem" },
        );
        const add = el("button", "btn sm", "Einschließen");
        add.type = "button";
        const doAdd = () => {
          const v = incVal.trim();
          if (!v) return;
          if (!csValid(v)) return toast("Bitte eine gültige OID oder URL angeben.");
          if (!d.includes.includes(v)) {
            d.includes.push(v);
            draw();
          }
        };
        add.addEventListener("click", doAdd);
        chips.append(ni, add);
        b.append(chips);
      }
      const ft = el("div", "dlg-f vs-f");
      info = el("div", "vs-info");
      const rm = el("button", "btn danger", "ValueSet entfernen");
      rm.type = "button";
      rm.hidden = isNew;
      rm.addEventListener("click", async () => {
        if (
          !(await ask({
            title: "ValueSet entfernen?",
            text: "Das ValueSet mit allen Konzepten wird vom Element entfernt.",
            note: UNDO_NOTE,
            ok: "Entfernen",
            danger: true,
          }))
        )
          return;
        change(() => {
          const g = find(id);
          if (g) g.node.vs = null;
        });
        dlg.close();
      });
      const cancel = el("button", "btn", "Abbrechen");
      cancel.type = "button";
      cancel.addEventListener("click", () => dlg.close());
      const ok = el("button", "btn primary", isNew ? "ValueSet anlegen" : "Übernehmen");
      ok.type = "button";
      ok.addEventListener("click", () => {
        change(() => {
          const g = find(id);
          if (!g) return;
          if (!CODED.has(g.node.dtype)) g.node.dtype = "code";
          g.node.vs = normVs(d);
        });
        dlg.close();
        toast(isNew ? `ValueSet „${d.mode === "ref" ? d.ref : d.displayName.de || "ohne Namen"}“ angelegt` : "ValueSet übernommen");
      });
      ft.append(rm, info, cancel, ok);
      dlg.append(h, b, ft);
      refreshInfo();
      if (focusRow != null) {
        const r = tbl_inputs(focusRow);
        if (r) r.focus();
      } else if (isNew && d.mode === "new" && !d.concepts.length) {
        const first = b.querySelector("input");
        if (first) {
          first.focus();
          first.select();
        }
      }
    }
    const tbl_inputs = (i) => {
      const rows = dlg.querySelectorAll(".vs-table .vs-drag");
      const h = rows[i];
      return h && h.nextElementSibling;
    };
    const lastSystem = () => {
      for (let i = d.concepts.length - 1; i >= 0; i--) if (d.concepts[i].system && d.concepts[i].type !== "E") return d.concepts[i].system;
      return "";
    };
    draw();
    openDialog(dlg);
  }
})(ADM.app);
