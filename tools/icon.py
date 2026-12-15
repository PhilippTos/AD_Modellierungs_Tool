"""AD-Mod – Programmsymbol erzeugen (nur Python-Standardbibliothek).

Motiv: abgerundete Fläche im AD-Mod-Orange (Verlauf), darauf ein weißer Baum, der wie auf der Modellierungsfläche
nach unten wächst – Gruppe oben, darunter eingerückt ein Element (Rechteck) und ein Element (Kreis).
Gezeichnet über Distanzfunktionen mit Kantenglättung; kleine Größen (16, 24 px) mit kräftigeren Linien.

Ausgabe:
  tools/verteilung/AD-Mod.ico   16, 20, 24, 32, 40, 48, 64, 96, 128, 256 px (PNG in ICO) – für die Desktop-Verknüpfung
  entwurf/icon.svg              dasselbe Motiv als SVG – Favicon bzw. Fenstersymbol im Edge-App-Modus
Aufruf:  python tools/icon.py [--vorschau datei.png]
"""
import io, math, os, struct, sys, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]

# Farben (wie --g1/--accent in style.css, etwas kräftiger für das Symbol)
TOP, BOTTOM = (255, 146, 43), (224, 72, 8)   # Verlauf oben links → unten rechts
WHITE = (255, 255, 255)

# Motiv auf einer 256er-Fläche
BG = (8, 8, 248, 248, 58)                    # x0, y0, x1, y1, Radius
PARENT = (54, 46, 132, 102, 15)
CHILD = (126, 120, 204, 170, 13)
DOT = (165, 205, 27)                         # cx, cy, r
STEM_X, STEM_TOP, BR1_Y, BR2_Y = 80, 100, 145, 205
# Motiv mittig setzen: Mittelpunkt des Baums (129, 139) → Mitte der Fläche, verkleinert für mehr Luft
GC, SCALE, SCALE_SMALL = (129, 139), 0.84, 0.94


def sd_rrect(px, py, r):
    x0, y0, x1, y1, rad = r
    cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 - rad, (y1 - y0) / 2 - rad
    qx, qy = abs(px - cx) - hx, abs(py - cy) - hy
    return math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - rad


def sd_circle(px, py, c):
    return math.hypot(px - c[0], py - c[1]) - c[2]


def sd_seg(px, py, ax, ay, bx, by, w):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy) - w / 2


def glyph_sd(px, py, small):
    k = SCALE_SMALL if small else SCALE
    return glyph_raw((px - 128) / k + GC[0], (py - 128) / k + GC[1], small) * k


def glyph_raw(px, py, small):
    w = 26 if small else 16                  # Linienstärke (kleine Größen kräftiger)
    grow = 6 if small else 0                 # Formen bei kleinen Größen etwas größer
    p = (PARENT[0] - grow, PARENT[1] - grow, PARENT[2] + grow, PARENT[3] + grow, PARENT[4])
    c = (CHILD[0] - grow, CHILD[1] - grow, CHILD[2] + grow, CHILD[3] + grow, CHILD[4])
    dot = (DOT[0], DOT[1], DOT[2] + grow)
    return min(sd_rrect(px, py, p), sd_rrect(px, py, c), sd_circle(px, py, dot),
               sd_seg(px, py, STEM_X, STEM_TOP, STEM_X, BR2_Y, w),
               sd_seg(px, py, STEM_X, BR1_Y, c[0] + 2, BR1_Y, w),
               sd_seg(px, py, STEM_X, BR2_Y, dot[0] - dot[2] + 2, BR2_Y, w))


def render(n):
    s = 256.0 / n                            # Motiv-Einheiten je Pixel
    small = n <= 24
    rows = []
    for y in range(n):
        row = bytearray()
        for x in range(n):
            px, py = (x + 0.5) * s, (y + 0.5) * s
            a_bg = max(0.0, min(1.0, 0.5 - sd_rrect(px, py, BG) / s))
            if a_bg <= 0:
                row += b"\0\0\0\0"
                continue
            t = max(0.0, min(1.0, (px + py) / 512.0))
            col = [TOP[i] + (BOTTOM[i] - TOP[i]) * t for i in range(3)]
            # leichter Glanz oben
            gl = max(0.0, 1 - py / 140.0) * 0.10
            col = [c + (255 - c) * gl for c in col]
            if n >= 32:  # weicher Schatten unter dem Baum (dunkleres Orange)
                a_sh = max(0.0, min(1.0, 0.5 - (glyph_sd(px - 3, py - 6, small) - 2) / 10.0)) * 0.28
                col = [col[i] * (1 - a_sh) + (150, 40, 0)[i] * a_sh for i in range(3)]
            a_g = max(0.0, min(1.0, 0.5 - glyph_sd(px, py, small) / s))
            col = [col[i] * (1 - a_g) + WHITE[i] * a_g for i in range(3)]
            row += bytes([int(round(c)) for c in col] + [int(round(a_bg * 255))])
        rows.append(bytes(row))
    return rows


def png(n, rows):
    raw = b"".join(b"\0" + r for r in rows)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def ico(pngs):
    head = struct.pack("<HHH", 0, 1, len(pngs))
    off, dirs, data = 6 + 16 * len(pngs), b"", b""
    for n, p in pngs:
        dirs += struct.pack("<BBBBHHII", n % 256, n % 256, 0, 0, 1, 32, len(p), off + len(data))
        data += p
    return head + dirs + data


def svg():
    x0, y0, x1, y1, r = BG
    rr = lambda q: '<rect x="%d" y="%d" width="%d" height="%d" rx="%d"/>' % (q[0], q[1], q[2] - q[0], q[3] - q[1], q[4])
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">'
            '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#%02x%02x%02x"/><stop offset="1" stop-color="#%02x%02x%02x"/></linearGradient></defs>' % (TOP + BOTTOM) +
            '<rect x="%d" y="%d" width="%d" height="%d" rx="%d" fill="url(#g)"/>' % (x0, y0, x1 - x0, y1 - y0, r) +
            ('<g transform="translate(128 128) scale(%s) translate(%d %d)">' % (SCALE, -GC[0], -GC[1])) + '<g fill="#fff">' + rr(PARENT) + rr(CHILD) + '<circle cx="%d" cy="%d" r="%d"/></g>' % DOT +
            '<path d="M%d %dV%dM%d %dH%dM%d %dH%d" stroke="#fff" stroke-width="16" stroke-linecap="round" fill="none"/>' % (
                STEM_X, STEM_TOP, BR2_Y, STEM_X, BR1_Y, CHILD[0] + 2, STEM_X, BR2_Y, DOT[0] - DOT[2] + 2) + "</g></svg>")


def main():
    imgs = [(n, png(n, render(n))) for n in SIZES]
    out = os.path.join(ROOT, "tools", "verteilung", "AD-Mod.ico")
    with open(out, "wb") as f:
        f.write(ico(imgs))
    with io.open(os.path.join(ROOT, "entwurf", "icon.svg"), "w", encoding="utf-8", newline="\n") as f:
        f.write(svg() + "\n")
    print("AD-Mod.ico:", ", ".join(str(n) for n, _ in imgs), "px –", os.path.getsize(out) // 1024, "KB")
    if "--vorschau" in sys.argv:
        # Vorschau: alle Größen nebeneinander auf hellem und dunklem Grund
        W = sum(SIZES) + 12 * (len(SIZES) + 1)
        H = 2 * (256 + 24)
        canvas = [[(246, 245, 242) if y < H // 2 else (30, 30, 30) for _ in range(W)] for y in range(H)]
        for half in (0, 1):
            x = 12
            for n in SIZES:
                rows = render(n)
                oy = half * (H // 2) + 12 + (256 - n)
                for yy in range(n):
                    for xx in range(n):
                        r, g, b, a = rows[yy][4 * xx: 4 * xx + 4]
                        br, bg_, bb = canvas[oy + yy][x + xx]
                        canvas[oy + yy][x + xx] = tuple(int(c * a / 255 + d * (255 - a) / 255) for c, d in zip((r, g, b), (br, bg_, bb)))
                x += n + 12
        rows = [bytes(sum((list(p) + [255] for p in line), [])) for line in canvas]
        p = sys.argv[sys.argv.index("--vorschau") + 1]
        raw = b"".join(b"\0" + r for r in rows)
        chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
        with open(p, "wb") as f:
            f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))
        print("Vorschau:", p)


if __name__ == "__main__":
    main()
