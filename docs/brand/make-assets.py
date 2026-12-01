"""Generate the Cicada mark (Board 5, option I) as SVG masters and PNG icon assets.

Usage: python docs/brand/make-assets.py docs/brand/assets   (needs Pillow)

The mark is drawn on a 100x100 grid, exactly as on the board. Cut-outs (veins, eye
highlights, page lines, the fold line) are real holes, so every asset works on any
background.
"""
import io, math, os, re, sys
from PIL import Image, ImageDraw

OUT = sys.argv[1]
NAVY, CREAM, NIGHT = (0x2C, 0x36, 0x5A), (0xEE, 0xE8, 0xDF), (0x0B, 0x0F, 0x1C)

A_WING = 'M48.5 33 C41 37 31 52 30.5 74 C30.3 86 37 92 43 86 C47.5 80 49.5 62 49.5 40 Z'
PAGE = 'M51.5 34 L58 36.5 L69.5 77 L62 88 L51.5 88 Z'
FLAP = 'M69.5 77 L62 88 L61.2 78.4 Z'
VEINS = ['M47 44 C42.5 52 36.5 62 33.5 71', 'M47 44 C45 54 41.5 65 39.5 75.5', 'M47 44 C47 55 46 66 45.4 75.6',
         'M32.6 70 C36 74.5 41 76.5 46.6 75.4', 'M36 73.4 L33.6 82', 'M40.6 75.8 L39.2 87', 'M45 75.6 L44.6 85']
LINES = ['M54.5 47 L60.5 47', 'M54.5 54.5 L62.6 54.5', 'M54.5 62 L64.6 62', 'M54.5 69.5 L60 69.5']
# Fills (in order) and cuts. ('e', cx, cy, rx, ry) ellipse; ('p', d) path; ('s', d, width) stroke cut.
FILLS = [('e', 50, 25, 12, 6.6), ('e', 37.5, 25, 4.4, 4.4), ('e', 62.5, 25, 4.4, 4.4),
         ('p', A_WING), ('p', PAGE), ('p', FLAP)]
CUTS = [('e', 36.6, 24.1, 1.5, 1.5), ('e', 61.6, 24.1, 1.5, 1.5)] + \
       [('s', v, 1.25) for v in VEINS] + [('s', FLAP, 1.4)] + [('s', l, 2.2) for l in LINES]
BIG = 1.15  # the board's enlargement about (50, 55)


def big(x, y):
    return 50 + (x - 50) * BIG, 55 + (y - 55) * BIG


def flatten(d, steps=24):
    """Absolute M/L/C/Z path -> list of polylines (each closed flag)."""
    toks = re.findall(r'[MLCZ]|-?\d*\.?\d+', d)
    polys, cur, i, pos = [], [], 0, (0, 0)
    while i < len(toks):
        t = toks[i]; i += 1
        if t == 'M':
            if cur: polys.append((cur, False))
            pos = (float(toks[i]), float(toks[i + 1])); i += 2; cur = [pos]
        elif t == 'L':
            pos = (float(toks[i]), float(toks[i + 1])); i += 2; cur.append(pos)
        elif t == 'C':
            p = [pos] + [(float(toks[i + k]), float(toks[i + k + 1])) for k in (0, 2, 4)]; i += 6
            for n in range(1, steps + 1):
                u = n / steps; v = 1 - u
                cur.append((v**3*p[0][0] + 3*v*v*u*p[1][0] + 3*v*u*u*p[2][0] + u**3*p[3][0],
                            v**3*p[0][1] + 3*v*v*u*p[1][1] + 3*v*u*u*p[2][1] + u**3*p[3][1]))
            pos = cur[-1]
        elif t == 'Z':
            polys.append((cur, True)); cur = []
    if cur: polys.append((cur, False))
    return polys


def bbox():
    pts = []
    for f in FILLS:
        if f[0] == 'e':
            pts += [big(f[1] - f[3], f[2] - f[4]), big(f[1] + f[3], f[2] + f[4])]
        else:
            for poly, _ in flatten(f[1]): pts += [big(*p) for p in poly]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def mask(size, scale, cx, cy, ss=4):
    """Anti-aliased L mask of the mark. scale = px per grid unit; (cx, cy) = where the mark's bbox centre lands."""
    W, H = size[0] * ss, size[1] * ss
    m = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(m)
    x0, y0, x1, y1 = bbox(); mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    k = scale * BIG * ss

    def P(x, y):
        bx, by = big(x, y)
        return ((bx - mx) * scale + cx) * ss, ((by - my) * scale + cy) * ss

    def draw(shape, val):
        if shape[0] == 'e':
            (ax, ay) = P(shape[1] - shape[3], shape[2] - shape[4]); (bx, by) = P(shape[1] + shape[3], shape[2] + shape[4])
            dr.ellipse([ax, ay, bx, by], fill=val)
        elif shape[0] == 'p':
            for poly, _ in flatten(shape[1]): dr.polygon([P(*p) for p in poly], fill=val)
        else:
            w = shape[2] * k
            for poly, closed in flatten(shape[1]):
                pts = [P(*p) for p in poly] + ([P(*poly[0])] if closed else [])
                dr.line(pts, fill=val, width=max(1, round(w)), joint='curve')
                for (px, py) in pts:  # round caps and joins
                    dr.ellipse([px - w / 2, py - w / 2, px + w / 2, py + w / 2], fill=val)

    for f in FILLS: draw(f, 255)
    for c in CUTS: draw(c, 0)
    return m.resize(size, Image.LANCZOS)


def png(name, size, fit, colour, bg=None):
    """fit: ('h', frac) mark height = frac of canvas; ('r', frac) half-diagonal = frac of width (adaptive safe zone)."""
    x0, y0, x1, y1 = bbox(); w, h = x1 - x0, y1 - y0
    if fit[0] == 'h':
        scale = fit[1] * size[1] / h
    else:
        scale = fit[1] * size[0] / (math.hypot(w, h) / 2)
    m = mask(size, scale, size[0] / 2, size[1] / 2)
    img = Image.new('RGBA', size, bg + (255,) if bg else (0, 0, 0, 0))
    img.paste(Image.new('RGBA', size, colour + (255,)), (0, 0), m)
    img.save(os.path.join(OUT, name))
    print(name, size)


def svg(name, colour, tile=None):
    def d_of(shape, fill):
        if shape[0] == 'e':
            return '<ellipse cx="%g" cy="%g" rx="%g" ry="%g" fill="%s"/>' % (shape[1], shape[2], shape[3], shape[4], fill)
        if shape[0] == 'p':
            return '<path d="%s" fill="%s"/>' % (shape[1], fill)
        return '<path d="%s" fill="none" stroke="%s" stroke-width="%g" stroke-linecap="round" stroke-linejoin="round"/>' % (shape[1], fill, shape[2])
    hexc = '#%02X%02X%02X' % colour
    body = ('<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">'
            + ''.join(d_of(f, 'white') for f in FILLS) + ''.join(d_of(c, 'black') for c in CUTS) + '</mask>')
    rect = '<rect width="100" height="100" fill="#%02X%02X%02X"/>' % tile if tile else ''
    s = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n<!-- Cicada mark (Board 5, option I). '
         'Cut-outs are real holes. -->\n<defs>' + body + '</defs>\n' + rect +
         '<g transform="translate(50 55) scale(1.15) translate(-50 -55)">'
         '<rect width="100" height="100" fill="%s" mask="url(#cut)"/></g>\n</svg>\n' % hexc)
    if tile:  # the mark sits at 74% inside a tile, as on the board
        s = s.replace('<g transform="translate(50 55)', '<g transform="translate(13 13) scale(0.74)"><g transform="translate(50 55)', 1).replace('</g>\n</svg>', '</g></g>\n</svg>')
    io.open(os.path.join(OUT, name), 'w', encoding='utf-8', newline='\n').write(s)
    print(name)


os.makedirs(OUT, exist_ok=True)
svg('mark-navy.svg', NAVY)
svg('mark-cream.svg', CREAM)
svg('app-icon.svg', CREAM, tile=NAVY)
# Same file names and sizes as app/assets/images, ready to copy over.
png('icon.png', (1024, 1024), ('h', 0.62), CREAM, NAVY)
png('android-icon-foreground.png', (512, 512), ('r', 0.285), CREAM)
Image.new('RGBA', (512, 512), NAVY + (255,)).save(os.path.join(OUT, 'android-icon-background.png')); print('android-icon-background.png')
png('android-icon-monochrome.png', (432, 432), ('r', 0.285), (0, 0, 0))
png('splash-icon.png', (456, 456), ('h', 0.98), NAVY)
png('splash-icon-dark.png', (456, 456), ('h', 0.98), CREAM)
png('favicon.png', (48, 48), ('h', 0.80), CREAM, NAVY)
png('store-icon-512.png', (512, 512), ('h', 0.62), CREAM, NAVY)
