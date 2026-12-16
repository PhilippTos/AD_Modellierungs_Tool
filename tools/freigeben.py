"""AD-Mod – eine Version auf einem gemeinsamen Laufwerk freigeben (nur Python-Standardbibliothek).

Grundsatz: Auf dem Laufwerk liegt immer genau ein freigegebener, getaggter Stand – unter festem Namen, damit
Verknüpfungen nie veralten. Das Skript baut die Version deshalb aus dem Git-Tag v<Version> (nicht aus dem
Arbeitsstand), prüft sie und kopiert sie so, dass nie eine halbe Datei dasteht.

Ablauf:
  1. Tag v<Version> muss es lokal und auf origin geben.
  2. Stand des Tags in einen temporären Ordner auspacken, dort Tests ausführen und das Paket bauen
     (tools/build.py), die Einzeldatei zusätzlich mit dem Oberflächentest prüfen.
  3. Version auf dem Laufwerk lesen (VERSION.txt): nie zurück; dieselbe Version nur mit --erneut.
  4. Dateien unter Zwischennamen schreiben, Prüfsumme vergleichen, dann ersetzen; VERSION.txt zuletzt.
  5. ZIP ins Archiv, Eintrag in Freigaben.log.

Ziel und Pfad zu jsdom stehen NICHT im Repository, sondern in _lokal/freigabe.json:
  { "ziel": "X:\\\\Pfad\\\\zum\\\\Ordner", "jsdom": "C:/…/node_modules/jsdom" }

Aufruf:
  python tools/freigeben.py              Version aus app/lib/schema.js freigeben
  python tools/freigeben.py --probe      nur prüfen und anzeigen, was geschähe
  python tools/freigeben.py --version 0.11.0 --erneut   dieselbe Version noch einmal freigeben
"""
import argparse, datetime, getpass, hashlib, io, json, os, re, shutil, subprocess, sys, tempfile, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(ROOT, "_lokal", "freigabe.json")
REPO_URL = "https://github.com/PhilippTos/AD_Modellierungs_Tool"


def fail(msg):
    print("\n✗ " + msg + "\nNichts freigegeben.")
    sys.exit(1)


def run(cmd, cwd=ROOT, env=None, check=True):
    r = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if check and r.returncode != 0:
        fail("Befehl fehlgeschlagen: %s\n%s%s" % (" ".join(cmd), r.stdout[-1500:], r.stderr[-1500:]))
    return r


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 16), b""):
            h.update(b)
    return h.hexdigest()


def vtuple(v):
    return tuple(int(x) for x in re.findall(r"\d+", v)[:3])


def share_version(target):
    p = os.path.join(target, "VERSION.txt")
    if not os.path.exists(p):
        return None
    m = re.search(r"^Version:\s*(\S+)", io.open(p, encoding="utf-8-sig").read(), re.M)
    return m.group(1) if m else None


def put(src, dst):
    """Schreiben unter Zwischennamen, Prüfsumme vergleichen, dann ersetzen (ersetzt auch Herkunftsmarkierungen)."""
    tmp = dst + ".neu"
    shutil.copyfile(src, tmp)
    if sha256(tmp) != sha256(src):
        os.remove(tmp)
        fail("Prüfsumme nach dem Kopieren abweichend: " + dst)
    os.replace(tmp, dst)


def main():
    # Konsolen mit altem Zeichensatz (z. B. cp1252) sollen bei ✓/→ nicht abbrechen
    for st in (sys.stdout, sys.stderr):
        try:
            st.reconfigure(errors="replace")
        except Exception:
            pass
    ap = argparse.ArgumentParser(description="AD-Mod auf dem gemeinsamen Laufwerk freigeben")
    ap.add_argument("--version", help="freizugebende Version (Vorgabe: aus app/lib/schema.js)")
    ap.add_argument("--probe", action="store_true", help="nur prüfen, nichts schreiben")
    ap.add_argument("--erneut", action="store_true", help="dieselbe Version erneut freigeben")
    ap.add_argument("--ziel", help="anderer Zielordner (z. B. zum Testen); Vorgabe aus _lokal/freigabe.json")
    a = ap.parse_args()

    if not os.path.exists(CONFIG):
        fail("_lokal/freigabe.json fehlt (Ziel des Laufwerks und Pfad zu jsdom)")
    cfg = json.load(io.open(CONFIG, encoding="utf-8"))
    target, jsdom = a.ziel or cfg.get("ziel"), cfg.get("jsdom") or os.environ.get("ADM_JSDOM")
    if not target or not os.path.isdir(target):
        fail("Zielordner nicht erreichbar: %s" % target)
    if not jsdom:
        fail("Pfad zu jsdom fehlt (in _lokal/freigabe.json oder ADM_JSDOM) – ohne Oberflächentest keine Freigabe")

    ver = a.version or re.search(r'const VERSION = "([^"]+)"', io.open(os.path.join(ROOT, "app", "lib", "schema.js"), encoding="utf-8").read()).group(1)
    tag = "v" + ver
    print("AD-Mod %s freigeben → %s%s" % (ver, target, "  (Probe)" if a.probe else ""))

    # 1. Tag lokal und auf origin
    local = run(["git", "rev-parse", "--verify", "--quiet", tag + "^{commit}"], check=False).stdout.strip()
    if not local:
        fail("Tag %s gibt es nicht – erst committen, taggen und pushen" % tag)
    remote = run(["git", "ls-remote", "--tags", "origin", "refs/tags/%s^{}" % tag]).stdout.split()
    if not remote or remote[0] != local:
        fail("Tag %s ist nicht (oder anders) auf origin – erst pushen" % tag)
    print("  ✓ Tag %s (Commit %s) lokal und auf origin" % (tag, local[:7]))

    # 3. Version auf dem Laufwerk
    cur = share_version(target)
    if cur and vtuple(ver) < vtuple(cur):
        fail("Auf dem Laufwerk liegt schon %s – eine ältere Version (%s) wird nicht freigegeben" % (cur, ver))
    if cur and vtuple(ver) == vtuple(cur) and not a.erneut:
        fail("Auf dem Laufwerk liegt schon %s – zum erneuten Freigeben --erneut angeben" % cur)
    print("  ✓ Laufwerk: %s → %s" % (cur or "(noch keine Freigabe)", ver))

    # 2. Stand des Tags auspacken, testen, bauen
    work = tempfile.mkdtemp(prefix="admod-freigabe-")
    try:
        arc = os.path.join(work, "tag.zip")
        run(["git", "archive", "--format=zip", "-o", arc, tag])
        src = os.path.join(work, "src")
        zipfile.ZipFile(arc).extractall(src)
        # der ausgepackte Tag hat keine node_modules: Testabhängigkeiten (z. B. ajv) aus dem Repo nutzen
        env = dict(os.environ, ADM_JSDOM=jsdom, NODE_PATH=os.path.join(ROOT, "node_modules"))
        # ab 0.14: node --test mit tests/unit und tests/ui; ältere Tags: tests/run.js und tests/smoke.js
        if os.path.isdir(os.path.join(src, "tests", "unit")):
            suites = [("Modultests", ["node", "--test", "tests/unit/*.test.js"]), ("Oberflächentests", ["node", "--test", "--test-concurrency=1", "tests/ui/*.test.js"])]
            dist_suite = ["node", "--test", "--test-concurrency=1", "tests/ui/*.test.js"]
        else:
            suites = [("Modultests", ["node", "tests/run.js"]), ("Oberflächentest", ["node", "tests/smoke.js"])]
            dist_suite = ["node", "tests/smoke.js"]

        def tested(label, cmd, extra=None):
            r = run(cmd, cwd=src, env=dict(env, **(extra or {})), check=False)
            p, f = re.search(r"^# pass (\d+)", r.stdout, re.M), re.search(r"^# fail (\d+)", r.stdout, re.M)
            if p and f:  # node --test
                if r.returncode or int(f.group(1)) or not int(p.group(1)):
                    fail("%s: %s bestanden, %s fehlgeschlagen\n%s" % (label, p.group(1), f.group(1), r.stdout[-1500:]))
                return "%s Prüfungen bestanden" % p.group(1)
            last = [l for l in r.stdout.splitlines() if "Prüfungen" in l or "übersprungen" in l]
            if r.returncode or not last or "übersprungen" in last[-1] or "fehlgeschlagen" in last[-1]:
                fail("%s: %s" % (label, last[-1] if last else (r.stdout + r.stderr)[-800:]))
            return last[-1].strip()

        for label, cmd in suites:
            print("  ✓ %s: %s" % (label, tested(label, cmd)))
        run([sys.executable, "tools/build.py"], cwd=src)
        print("  ✓ Einzeldatei: %s" % tested("Einzeldatei", dist_suite, {"ADM_DIST": "1"}))
        pkg = os.path.join(src, "dist", "AD-Mod-" + ver)
        zpath = os.path.join(src, "dist", "AD-Mod-%s.zip" % ver)
        if not os.path.isdir(pkg):
            fail("Paket nicht gebaut: " + pkg)
        html_sha = sha256(os.path.join(pkg, "AD-Mod.html"))

        files = sorted(n for n in os.listdir(pkg) if n != "AD-Mod.html") + ["AD-Mod.html"]  # die Anwendung zuletzt
        # Mapping-Kataloge (urheberrechtlich geschützt, daher nicht im Repo): nur lokal in _lokal/kataloge, auf dem Laufwerk unter „Kataloge“
        kat_dir = os.path.join(ROOT, "_lokal", "kataloge")
        kats = sorted(n for n in os.listdir(kat_dir) if n.endswith(".catalog.json")) if os.path.isdir(kat_dir) else []
        print("  Dateien: " + ", ".join(files) + ", Änderungen.md, VERSION.txt; Archiv\\AD-Mod-%s.zip" % ver + ("; Kataloge\\" + ", ".join(kats) if kats else ""))
        if a.probe:
            print("\nProbe beendet – alles bereit, nichts geschrieben.")
            return

        # 4. Kopieren (Zwischenname → Prüfsumme → ersetzen); VERSION.txt zuletzt = Freigabe abgeschlossen
        os.makedirs(os.path.join(target, "Archiv"), exist_ok=True)
        put(zpath, os.path.join(target, "Archiv", "AD-Mod-%s.zip" % ver))
        put(os.path.join(src, "CHANGELOG.md"), os.path.join(target, "Änderungen.md"))
        for n in files:
            put(os.path.join(pkg, n), os.path.join(target, n))
        if kats:
            os.makedirs(os.path.join(target, "Kataloge"), exist_ok=True)
            for n in kats:
                put(os.path.join(kat_dir, n), os.path.join(target, "Kataloge", n))
        now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
        info = os.path.join(work, "VERSION.txt")
        # mit BOM, damit auch PowerShell 5.1 und ältere Programme Umlaute und Gedankenstriche richtig anzeigen
        with io.open(info, "w", encoding="utf-8-sig", newline="\r\n") as f:
            f.write("AD-Mod – freigegebene Version\n\nVersion: %s\nFreigegeben: %s\nVon: %s\nCommit: %s (Tag %s)\n"
                    "SHA-256 AD-Mod.html: %s\nRelease: %s/releases/tag/%s\n\n"
                    "Diese Dateien werden nur über tools/freigeben.py ersetzt – bitte nicht von Hand ändern.\n"
                    "Frühere Versionen: Ordner Archiv.\n"
                    "Mapping-Kataloge (z. B. xBDT): Ordner Kataloge – in AD-Mod über Datei › Mapping-Katalog laden einlesen.\n" % (ver, now, getpass.getuser(), local, tag, html_sha, REPO_URL, tag))
        put(info, os.path.join(target, "VERSION.txt"))
        with io.open(os.path.join(target, "Freigaben.log"), "a", encoding="utf-8", newline="\r\n") as f:
            f.write("%s  %s  %s  %s  %s\n" % (now, ver, getpass.getuser(), local[:7], html_sha[:12]))
        # Kontrolle
        if sha256(os.path.join(target, "AD-Mod.html")) != html_sha or share_version(target) != ver:
            fail("Kontrolle nach dem Kopieren fehlgeschlagen")
        print("\n✓ AD-Mod %s freigegeben: %s" % (ver, os.path.join(target, "AD-Mod.html")))
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
