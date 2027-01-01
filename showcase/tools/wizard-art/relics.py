#!/usr/bin/env python3
"""Draws Prismet's wizard relics as small pixel-art sprites and writes them into src/site.css as data URIs.

    python3 showcase/tools/wizard-art/relics.py            # rewrite the generated block in site.css
    python3 showcase/tools/wizard-art/relics.py --sheet F  # also save a 6x preview sheet as F

Everything here is drawn from code (rectangles, ellipses, lines and an automatic outline), so the art is original and
reproducible. The palette follows the castle hall: indigo stone, amethyst glass, parchment and lamplight gold.
"""
import base64, io, math, random, re, sys
from PIL import Image

PAL = {
    'K': (20, 14, 31), 'D': (38, 28, 66), 'I': (61, 45, 110), 'V': (106, 79, 146), 'L': (180, 154, 224), 'l': (214, 200, 245),
    'W': (248, 245, 255), 'G': (238, 199, 90), 'g': (168, 128, 44), 'h': (255, 232, 160), 'C': (139, 227, 255), 'c': (58, 167, 201),
    'B': (78, 50, 34), 'b': (128, 86, 56), 'n': (170, 120, 80), 'P': (236, 222, 184), 'p': (196, 172, 124), 'R': (176, 50, 62),
    'r': (120, 30, 44), 'S': (150, 156, 182), 's': (92, 98, 128), 'O': (242, 150, 70), 'Y': (255, 240, 160), 'M': (226, 120, 222),
    'm': (150, 60, 160), 'F': (232, 190, 160), 'f': (196, 140, 110), 'T': (52, 120, 92), 't': (110, 196, 150),
}

class Sprite:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px = [['.'] * w for _ in range(h)]
    def set(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h: self.px[y][x] = c
    def get(self, x, y):
        return self.px[y][x] if 0 <= x < self.w and 0 <= y < self.h else '.'
    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): self.set(x, y, c)
    def ellipse(self, cx, cy, rx, ry, c, shade=None):
        """Filled ellipse; shade(dx, dy) -> colour lets callers light it."""
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx, dy = (x + .5 - cx) / rx, (y + .5 - cy) / ry
                if dx * dx + dy * dy <= 1: self.set(x, y, shade(dx, dy) if shade else c)
    def line(self, x0, y0, x1, y1, c):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n):
            t = i / max(1, n - 1); self.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c)
    def poly(self, pts, c):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
                if (y0 <= y + .5 < y1) or (y1 <= y + .5 < y0):
                    xs.append(x0 + (y + .5 - y0) * (x1 - x0) / (y1 - y0))
            xs.sort()
            for a, b in zip(xs[::2], xs[1::2]):
                for x in range(int(math.ceil(a - .5)), int(math.floor(b - .5)) + 1): self.set(x, y, c)
    def outline(self, c='K'):
        hit = [(x, y) for y in range(self.h) for x in range(self.w) if self.px[y][x] == '.' and any(
            self.get(x + dx, y + dy) not in '.' for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for x, y in hit: self.px[y][x] = c
    def image(self, alpha=None):
        im = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        for y in range(self.h):
            for x in range(self.w):
                ch = self.px[y][x]
                if ch != '.':
                    a = 255 if not alpha or ch not in alpha else alpha[ch]
                    im.putpixel((x, y), PAL[ch] + (a,))
        return im

def glass(base, mid, dark, hi='W'):
    def f(dx, dy):
        d = dx * dx + dy * dy
        if (dx + .42) ** 2 + (dy + .45) ** 2 < .05: return hi
        if dx + dy > .9 or d > .78: return dark
        if dx + dy > .2: return mid
        return base
    return f

# ── 1. the scrying orb on a clawed stand (32 × 34) ───────────────────────────────────────
def orb():
    s = Sprite(32, 34)
    s.ellipse(16, 14, 11.5, 11.5, None, glass('L', 'V', 'I'))
    for t in range(0, 360, 14):  # a swirl of light inside the glass
        a = math.radians(t); r = 2 + t / 60
        s.set(16 + math.cos(a) * r, 14 + math.sin(a) * r * .8, 'C' if t % 28 else 'W')
    for x, y in ((11, 10), (20, 18), (13, 19), (21, 9)): s.set(x, y, 'l')
    s.rect(10, 25, 21, 26, 'g'); s.rect(9, 27, 22, 28, 'G'); s.rect(8, 29, 23, 31, 'g')
    for x in (9, 15, 22): s.rect(x, 24, x + 1, 25, 'G')   # claws
    s.rect(11, 30, 20, 30, 'h')
    s.outline()
    return s

# ── 2. the amethyst draught (24 × 34) ─────────────────────────────────────────────────────
def potion():
    s = Sprite(24, 34)
    s.ellipse(12, 23, 9.5, 9.5, None, lambda dx, dy: ('M' if dy > -.15 else 'S') if dx + dy < .7 else ('m' if dy > -.15 else 's'))
    s.rect(9, 7, 14, 14, 'S'); s.rect(13, 7, 14, 14, 's'); s.rect(8, 6, 15, 7, 'S')
    s.rect(9, 2, 14, 5, 'b'); s.rect(9, 2, 10, 5, 'n')
    for y in range(16, 30): s.set(6 if y < 26 else 7, y, 'W') if y % 5 else None
    s.set(7, 18, 'W'); s.set(8, 17, 'W'); s.set(14, 19, 'W'); s.set(11, 21, 'l'); s.set(15, 24, 'l')
    s.rect(10, 24, 11, 24, 'W')
    s.line(8, 14, 16, 14, 'G')  # a gold band at the neck
    s.outline()
    return s

# ── 3. the staff of the workshop (18 × 60) ───────────────────────────────────────────────
def staff():
    s = Sprite(18, 60)
    for y in range(18, 59): s.rect(8, y, 9, y, 'b' if y % 7 else 'n'); s.set(9, y, 'B')
    for y in (24, 25, 40, 41): s.rect(7, y, 10, y, 'G')
    s.poly([(9, 3), (14, 10), (9, 17), (4, 10)], 'C')     # the crystal
    s.poly([(9, 3), (9, 17), (4, 10)], 'c'); s.line(8, 6, 6, 10, 'W'); s.set(10, 7, 'W')
    s.line(4, 12, 8, 18, 'G'); s.line(14, 12, 10, 18, 'G'); s.line(3, 9, 4, 13, 'g'); s.line(15, 9, 14, 13, 'g')
    s.outline()
    return s

# ── 4. the open grimoire (36 × 26) ───────────────────────────────────────────────────────
def tome():
    s = Sprite(36, 26)
    s.poly([(1, 19), (17, 21), (18, 24), (2, 22)], 'I'); s.poly([(35, 19), (19, 21), (18, 24), (34, 22)], 'I')   # cover
    s.poly([(2, 5), (9, 3), (17, 6), (17, 21), (9, 18), (2, 20)], 'P')                                          # left page
    s.poly([(34, 5), (27, 3), (19, 6), (19, 21), (27, 18), (34, 20)], 'P')                                       # right page
    s.line(17, 6, 17, 21, 'p'); s.line(19, 6, 19, 21, 'p'); s.line(18, 5, 18, 22, 'B')
    for y in range(8, 18, 2): s.line(5, y, 14, y + 1, 'p')                                                       # lines of text
    for x, y, c in ((24, 8, 'V'), (27, 7, 'V'), (30, 8, 'V'), (25, 12, 'C'), (28, 11, 'C'), (31, 12, 'C'), (27, 15, 'V')):
        s.rect(x, y, x + 1, y + 1, c)                                                                            # glowing sigils
    s.line(22, 10, 32, 10, 'L'); s.line(22, 14, 32, 14, 'L')
    s.set(1, 22, 'G'); s.set(34, 22, 'G'); s.set(2, 23, 'G'); s.set(33, 23, 'G')
    s.outline()
    return s

# ── 5. the familiar: a horned owl on a branch (26 × 32) ─────────────────────────────────
def owl():
    s = Sprite(26, 32)
    s.rect(1, 27, 24, 28, 'B'); s.rect(1, 27, 24, 27, 'b'); s.set(22, 29, 'B'); s.set(23, 30, 'B')
    s.ellipse(13, 17, 8.5, 10, None, lambda dx, dy: 'n' if dx < .25 else 'b')
    s.ellipse(13, 21, 5, 5.5, 'p')
    for y in range(18, 26, 2): s.line(10, y, 16, y, 'n' if y % 4 else 'P')
    s.poly([(5, 6), (7, 2), (9, 8)], 'b'); s.poly([(21, 6), (19, 2), (17, 8)], 'b')                                   # ear tufts
    s.ellipse(9.5, 12, 3.2, 3.2, 'G'); s.ellipse(16.5, 12, 3.2, 3.2, 'G')
    s.rect(9, 11, 10, 13, 'K'); s.rect(16, 11, 17, 13, 'K'); s.set(9, 11, 'W'); s.set(16, 11, 'W')
    s.poly([(12, 14), (14, 14), (13, 17)], 'O')
    s.rect(9, 26, 10, 27, 'O'); s.rect(16, 26, 17, 27, 'O')
    s.outline()
    return s

# ── 6. the wizard (26 × 40) ───────────────────────────────────────────────────────────────
def wizard():
    s = Sprite(26, 40)
    s.poly([(4, 39), (8, 18), (17, 18), (21, 39)], 'V'); s.poly([(13, 18), (17, 18), (21, 39), (14, 39)], 'I')   # robe
    s.line(12, 20, 12, 38, 'G'); s.rect(6, 37, 19, 38, 'G')                                                       # trim
    s.ellipse(12.5, 14, 3.8, 3.6, 'F'); s.rect(10, 13, 15, 14, 'F')                                               # face
    s.poly([(8, 15), (17, 15), (15, 27), (12, 30), (10, 27)], 'W'); s.line(12, 17, 12, 28, 'l')                   # beard
    s.set(11, 13, 'K'); s.set(14, 13, 'K')
    s.poly([(3, 11), (22, 11), (19, 9), (6, 9)], 'D')                                                              # brim
    s.poly([(7, 9), (18, 9), (15, 3), (19, 0), (12, 2)], 'I'); s.line(13, 3, 16, 8, 'D')                          # hat
    s.set(11, 6, 'G'); s.set(15, 5, 'G'); s.set(12, 8, 'h')
    s.poly([(4, 22), (8, 20), (9, 25), (5, 27)], 'V')                                                              # sleeve
    s.line(22, 6, 22, 39, 'b'); s.line(23, 7, 23, 39, 'B')                                                         # staff
    s.ellipse(22.5, 4, 2.6, 2.6, 'C'); s.set(22, 3, 'W')
    s.rect(19, 22, 21, 24, 'F')                                                                                    # hand on the staff
    s.outline()
    return s

# ── 7. a sealed scroll (38 × 20) ──────────────────────────────────────────────────────────
def scroll():
    s = Sprite(38, 20)
    s.rect(5, 4, 32, 15, 'P'); s.rect(5, 13, 32, 15, 'p')
    for y in (6, 8, 10): s.line(9, y, 27 - (y % 3) * 2, y, 'V')
    s.rect(1, 2, 5, 17, 'b'); s.rect(32, 2, 36, 17, 'b'); s.rect(1, 2, 2, 17, 'n'); s.rect(32, 2, 33, 17, 'n')
    s.rect(2, 1, 4, 1, 'B'); s.rect(2, 18, 4, 18, 'B'); s.rect(33, 1, 35, 1, 'B'); s.rect(33, 18, 35, 18, 'B')
    s.ellipse(28, 12, 2.6, 2.6, 'R'); s.set(27, 11, 'M')
    s.outline()
    return s

# ── 8. three candles, two flame frames side by side (24 × 26 each → 48 × 26) ─────────────
def candles():
    s = Sprite(48, 26)
    for f in (0, 1):
        o = f * 24
        s.rect(o + 2, 22, o + 21, 23, 'g'); s.rect(o + 3, 24, o + 20, 24, 'G')
        for x, top in ((5, 13), (10, 9), (16, 15)):
            s.rect(o + x, top, o + x + 2, 21, 'W'); s.rect(o + x + 2, top, o + x + 2, 21, 'S'); s.set(o + x + 1, top - 1, 'K')
            lean = (1 if f else -1) * (1 if x != 10 else -1)
            s.set(o + x + 1, top - 2, 'O'); s.set(o + x + 1 + (lean if f else 0), top - 3, 'Y'); s.set(o + x + 1 + lean, top - 4, 'O')
            s.set(o + x + 1, top - 3, 'Y')
    s.outline()
    return s

# ── 9. the hourglass (18 × 30) ───────────────────────────────────────────────────────────
def hourglass():
    s = Sprite(18, 30)
    s.rect(1, 1, 16, 3, 'b'); s.rect(1, 26, 16, 28, 'b'); s.rect(1, 1, 16, 1, 'n')
    s.rect(2, 4, 2, 25, 'B'); s.rect(15, 4, 15, 25, 'B')
    s.poly([(4, 4), (13, 4), (9.5, 14.5), (8.5, 14.5)], 'S'); s.poly([(8.5, 15.5), (9.5, 15.5), (13, 25), (4, 25)], 'S')
    s.poly([(6, 9), (11, 9), (9.3, 14), (8.7, 14)], 'G'); s.poly([(6, 25), (11, 25), (9, 20)], 'G'); s.line(9, 15, 9, 20, 'h')
    s.set(5, 6, 'W'); s.set(5, 22, 'W')
    s.outline()
    return s

# ── 10. the crescent moon (28 × 28) ─────────────────────────────────────────────────────
def moon():
    s = Sprite(28, 28)
    s.ellipse(14, 14, 12, 12, None, lambda dx, dy: 'P' if dx < .2 else 'p')
    s.ellipse(19.5, 10.5, 10.5, 10.5, '.')
    for x, y in ((6, 12), (8, 18), (11, 22)): s.set(x, y, 'p')
    s.outline('D')
    return s

# ── 11. the divider sigil between chapters (33 × 9) ─────────────────────────────────────
def sigil():
    s = Sprite(33, 9)
    s.poly([(16.5, 0), (21, 4.5), (16.5, 9), (12, 4.5)], 'G'); s.poly([(16.5, 2), (19, 4.5), (16.5, 7), (14, 4.5)], 'V')
    s.set(16, 4, 'C'); s.set(16, 3, 'l')
    for x in (8, 24): s.rect(x, 4, x + 1, 4, 'G')
    for x in (3, 29): s.set(x, 4, 'L')
    s.line(10, 4, 11, 4, 'g'); s.line(22, 4, 23, 4, 'g'); s.line(5, 4, 6, 4, 'g'); s.line(26, 4, 27, 4, 'g')
    return s

def sparkle(n):
    s = Sprite(n, n); m = n // 2
    for i in range(n): s.set(m, i, 'l'); s.set(i, m, 'l')
    s.set(m, m, 'W')
    if n > 5:
        s.set(m - 1, m - 1, 'L'); s.set(m + 1, m + 1, 'L'); s.set(m - 1, m + 1, 'L'); s.set(m + 1, m - 1, 'L')
    return s

# ── the night vault: stars and two constellations in one tile (360 × 120) ─────────────────
def vault(seed, density):
    rnd = random.Random(seed)
    im = Image.new('RGBA', (360, 120), (0, 0, 0, 0))
    for _ in range(density):
        x, y = rnd.randrange(360), rnd.randrange(120)
        c = rnd.choice([(248, 245, 255), (214, 200, 245), (180, 154, 224), (255, 232, 160), (139, 227, 255)])
        im.putpixel((x, y), c + (rnd.choice([150, 200, 255]),))
    for _ in range(density // 18):
        sp = sparkle(rnd.choice([3, 5])).image()
        im.alpha_composite(sp, (rnd.randrange(355), rnd.randrange(115)))
    return im

def constellations():
    im = Image.new('RGBA', (360, 120), (0, 0, 0, 0))
    s = Sprite(360, 120)
    for figure in ([(18, 30), (40, 18), (63, 26), (82, 14), (98, 34)],       # the Prism: three stars and a long beam
                   [(250, 22), (268, 40), (290, 30), (306, 50), (326, 38), (340, 58)],
                   [(150, 70), (170, 58), (186, 76), (204, 64)]):
        for (x0, y0), (x1, y1) in zip(figure, figure[1:]):
            n = int(max(abs(x1 - x0), abs(y1 - y0)))
            for i in range(0, n, 3): s.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 'L')
        for x, y in figure:
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): s.set(x + dx, y + dy, 'W' if (dx, dy) == (0, 0) else 'l')
    return s.image(alpha={'L': 110, 'l': 220})

# ── the magic circle behind the prism (vector SVG; drawn, not pixelated, so it can turn) ──
RUNES = ['M0,-4 L0,4 M0,-4 L3,-1', 'M-3,-4 L3,4 M3,-4 L-3,4', 'M0,-4 L0,4 M-3,0 L3,0', 'M-3,4 L0,-4 L3,4',
         'M-3,-4 L3,-4 L-3,4 L3,4', 'M0,-4 L0,4 M0,0 L3,-3 M0,0 L-3,-3', 'M-3,-2 L0,-4 L3,-2 L0,4 Z', 'M-3,4 L-3,-4 L3,0 L-3,0']

def circle_svg(ring):
    if ring == 'outer':
        parts = ['<circle r="94" fill="none" stroke="#eec75a" stroke-width="1.6" opacity=".8"/>',
                 '<circle r="86" fill="none" stroke="#b49ae0" stroke-width="1" stroke-dasharray="2 5"/>',
                 '<circle r="70" fill="none" stroke="#eec75a" stroke-width="1.2" opacity=".7"/>']
        for i in range(24):
            a = i * 15
            parts.append(f'<g transform="rotate({a}) translate(0 -78)"><path d="{RUNES[i % len(RUNES)]}" fill="none" stroke="#d6c8f5" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></g>')
        for i in range(8):
            parts.append(f'<circle r="2.2" fill="#8be3ff" transform="rotate({i * 45 + 7.5}) translate(0 -94)"/>')
    else:
        tri = lambda r, rot: ' '.join(f'{r * math.sin(math.radians(rot + k * 120)):.2f},{-r * math.cos(math.radians(rot + k * 120)):.2f}' for k in range(3))
        parts = [f'<polygon points="{tri(62, 0)}" fill="none" stroke="#eec75a" stroke-width="1.4" opacity=".85"/>',
                 f'<polygon points="{tri(62, 180)}" fill="none" stroke="#b49ae0" stroke-width="1.1" opacity=".75"/>',
                 '<circle r="31" fill="none" stroke="#b49ae0" stroke-width="1" opacity=".7"/>',
                 '<circle r="58" fill="none" stroke="#8be3ff" stroke-width=".7" stroke-dasharray="1 4" opacity=".8"/>']
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200">{"".join(parts)}</svg>')

def png_uri(im):
    buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()

def svg_uri(svg):
    return 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode()).decode()

SPRITES = {'orb': orb, 'potion': potion, 'staff': staff, 'tome': tome, 'owl': owl, 'wizard': wizard,
           'scroll': scroll, 'candles': candles, 'hourglass': hourglass, 'moon': moon, 'sigil': sigil}

def main():
    images = {k: f().image() for k, f in SPRITES.items()}
    lines = ['/* ── wizard relics: generated by showcase/tools/wizard-art/relics.py, do not edit by hand ── */', ':root {']
    for k, im in images.items():
        lines.append(f'  --relic-{k}: url("{png_uri(im)}"); --relic-{k}-w: {im.width}px; --relic-{k}-h: {im.height}px;')
    lines.append(f'  --vault-stars-a: url("{png_uri(vault(7, 260))}");')
    lines.append(f'  --vault-stars-b: url("{png_uri(vault(11, 140))}");')
    lines.append(f'  --vault-figures: url("{png_uri(constellations())}");')
    lines.append(f'  --magic-outer: url("{svg_uri(circle_svg("outer"))}");')
    lines.append(f'  --magic-inner: url("{svg_uri(circle_svg("inner"))}");')
    lines.append(f'  --motes: url("{png_uri(motes())}");')
    lines.append('}')
    lines.append('/* ── end wizard relics ── */')
    block = '\n'.join(lines)
    css_path = __file__.rsplit('/showcase/', 1)[0] + '/showcase/prismet-site/src/site.css'
    css = open(css_path).read()
    pat = re.compile(r'/\* ── wizard relics: generated.*?/\* ── end wizard relics ── \*/', re.S)
    css = pat.sub(lambda _: block, css) if pat.search(css) else css.rstrip('\n') + '\n\n' + block + '\n'
    open(css_path, 'w').write(css)
    print(f'wrote {len(images)} relics + vault + circle into site.css ({len(block) // 1024} KB)')
    if '--sheet' in sys.argv:
        out = sys.argv[sys.argv.index('--sheet') + 1]
        ims = list(images.values()) + [constellations(), vault(7, 260)]
        W = sum(i.width for i in ims) + 6 * len(ims); H = max(i.height for i in ims)
        sheet = Image.new('RGBA', (W, H), (26, 20, 40, 255)); x = 0
        for im in ims: sheet.alpha_composite(im, (x, 0)); x += im.width + 6
        sheet.resize((W * 5, H * 5), Image.NEAREST).save(out)
        print('sheet', out)

def motes():
    rnd = random.Random(3)
    im = Image.new('RGBA', (240, 480), (0, 0, 0, 0))
    for _ in range(26):
        x, y = rnd.randrange(236), rnd.randrange(476)
        sp = sparkle(rnd.choice([3, 3, 5])).image() if rnd.random() < .5 else None
        if sp: im.alpha_composite(sp, (x, y))
        else:
            c = rnd.choice([(214, 200, 245), (139, 227, 255), (255, 232, 160)])
            for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)): im.putpixel((x + dx, y + dy), c + (200,))
    return im

if __name__ == '__main__':
    main()
