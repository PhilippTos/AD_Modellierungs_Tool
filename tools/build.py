"""AD-Mod – Verteilpaket bauen (nur Python-Standardbibliothek).

Erzeugt in dist/:
  AD-Mod.html                 alles in einer Datei (HTML, CSS, alle Skripte) – Doppelklick genügt
  AD-Mod-<Version>/           Ordner zum Weitergeben: AD-Mod.html, Startdatei, Desktop-Verknüpfung, LIESMICH.txt
  AD-Mod-<Version>.zip        derselbe Ordner als ZIP (für GitHub-Releases, Teams, Netzlaufwerk)
  RELEASE_NOTES_<Version>.md  Abschnitt der Version aus CHANGELOG.md (Text für den Release)

Aufruf:  python tools/build.py
"""
import base64, io, os, re, shutil, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "entwurf")
DIST = os.path.join(ROOT, "dist")
EXTRA = os.path.join(ROOT, "tools", "verteilung")


def read(p):
    with io.open(p, encoding="utf-8") as f:
        return f.read()


def version():
    m = re.search(r'const VERSION = "([^"]+)"', read(os.path.join(SRC, "lib", "schema.js")))
    if not m:
        sys.exit("Version in entwurf/lib/schema.js nicht gefunden")
    return m.group(1)


def inline_js(code):
    # in einem <script>-Block dürfen weder "</script" noch "<!--" vorkommen; "\/" und "\!" sind in JS-Strings und Regex gleichwertig
    return code.replace("</script", "<\\/script").replace("<!--", "<\\!--")


def build_html(ver):
    html = read(os.path.join(SRC, "index.html"))
    css = read(os.path.join(SRC, "style.css"))
    html, n_css = re.subn(r'<link rel="stylesheet" href="style\.css"\s*/?>', lambda m: "<style>\n" + css + "\n</style>", html)
    scripts = []

    def js(m):
        scripts.append(m.group(1))
        return "<script>\n/* " + m.group(1) + " */\n" + inline_js(read(os.path.join(SRC, m.group(1)))) + "\n</script>"

    html = re.sub(r'<script src="([^"]+)"></script>', js, html)
    # Programmsymbol (tools/icon.py) als data-URI – Favicon und Fenstersymbol im Edge-App-Modus
    icon = base64.b64encode(read(os.path.join(SRC, "icon.svg")).strip().encode("utf-8")).decode("ascii")
    html = html.replace('href="icon.svg"', 'href="data:image/svg+xml;base64,' + icon + '"')
    html = re.sub(r"<title>[^<]*</title>", "<title>AD-Mod " + ver + "</title>", html, count=1)
    html = html.replace("<head>", "<head>\n<!-- AD-Mod " + ver + " – Einzeldatei, erzeugt mit tools/build.py aus entwurf/ -->", 1)
    # Prüfungen: nichts Lokales mehr nachzuladen, alle Skripte eingebettet
    left = re.findall(r'<(?:script|link|img)[^>]+(?:src|href)="(?!https?:|data:|#)[^"]+"', html)
    if n_css != 1 or not scripts or left:
        sys.exit("Einbetten unvollständig: CSS=%d, Skripte=%d, Verweise=%s" % (n_css, len(scripts), left))
    return html, scripts


def release_notes(ver):
    log = read(os.path.join(ROOT, "CHANGELOG.md"))
    m = re.search(r"^## " + re.escape(ver) + r"\b.*?$(.*?)(?=^## |\Z)", log, re.S | re.M)
    body = m.group(1).strip() if m else "(kein Abschnitt in CHANGELOG.md)"
    return ("# AD-Mod " + ver + "\n\n**Download:** `AD-Mod-" + ver + ".zip` – entpacken, „AD-Mod starten.cmd“ doppelklicken "
            "(oder AD-Mod.html direkt öffnen). Daten bleiben im eigenen Browser.\n\n" + body + "\n")


def main():
    ver = version()
    html, scripts = build_html(ver)
    os.makedirs(DIST, exist_ok=True)
    single = os.path.join(DIST, "AD-Mod.html")
    with io.open(single, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    # Ordner zum Weitergeben
    pkg = os.path.join(DIST, "AD-Mod-" + ver)
    if os.path.isdir(pkg):
        shutil.rmtree(pkg)
    os.makedirs(pkg)
    shutil.copy2(single, os.path.join(pkg, "AD-Mod.html"))
    for name in sorted(os.listdir(EXTRA)):
        if not name.endswith((".cmd", ".txt")):  # z. B. AD-Mod.ico: unverändert kopieren
            shutil.copy2(os.path.join(EXTRA, name), os.path.join(pkg, name))
            continue
        text = read(os.path.join(EXTRA, name)).replace("{{VERSION}}", ver)
        # Windows-Startdateien mit CRLF, Text ebenfalls (Editor)
        # .txt mit BOM (Umlaute auch in älteren Programmen richtig), .cmd ohne BOM (sonst stolpert cmd über die erste Zeile)
        with io.open(os.path.join(pkg, name), "w", encoding="utf-8-sig" if name.endswith(".txt") else "utf-8", newline="\r\n") as f:
            f.write(text)
    zpath = os.path.join(DIST, "AD-Mod-" + ver + ".zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for name in sorted(os.listdir(pkg)):
            z.write(os.path.join(pkg, name), "AD-Mod-" + ver + "/" + name)
    notes = os.path.join(DIST, "RELEASE_NOTES_" + ver + ".md")
    with io.open(notes, "w", encoding="utf-8", newline="\n") as f:
        f.write(release_notes(ver))
    kb = lambda p: "%d KB" % (os.path.getsize(p) // 1024)
    print("AD-Mod", ver)
    print("  ", os.path.relpath(single, ROOT), kb(single), "(%d Skripte eingebettet)" % len(scripts))
    print("  ", os.path.relpath(pkg, ROOT) + os.sep, ", ".join(sorted(os.listdir(pkg))))
    print("  ", os.path.relpath(zpath, ROOT), kb(zpath))
    print("  ", os.path.relpath(notes, ROOT))


if __name__ == "__main__":
    main()
