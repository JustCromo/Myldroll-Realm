"""Aiuti comuni: immagini rettangolari, strisce e fogli di fotogrammi, trasformazioni delle pose."""
import re
from PIL import Image
from sprites import PAL, canvas
import maptiles  # noqa: F401  (registra i colori dei terreni nella palette)

def snake(name):
    """vespeGiganti -> vespe_giganti, serpeDAcqua -> serpe_d_acqua."""
    return re.sub(r'(?<!^)(?=[A-Z])', '_', name).lower()

def to_img(c, w=None, h=None, alpha=None):
    h = h or len(c); w = w or len(c[0])
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for y in range(h):
        for x in range(w):
            v = c[y][x]
            if v:
                a = 255 if alpha is None else alpha[y][x]
                img.putpixel((x, y), PAL[v] + (a,))
    return img

def strip(frames, w, h):
    im = Image.new('RGBA', (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        im.alpha_composite(f if isinstance(f, Image.Image) else to_img(f, w, h), (i * w, 0))
    return im

def sheet(rows, w, h, cols):
    im = Image.new('RGBA', (w * cols, h * len(rows)), (0, 0, 0, 0))
    for r, frames in enumerate(rows):
        for i, f in enumerate(frames):
            im.alpha_composite(to_img(f, w, h), (i * w, r * h))
    return im

def shift(c, dx=0, dy=0):
    n = len(c); o = canvas(n)
    for y in range(n):
        for x in range(n):
            if c[y][x] and 0 <= x + dx < n and 0 <= y + dy < n:
                o[y + dy][x + dx] = c[y][x]
    return o

def squash(c, row=None):
    n = len(c); row = row if row is not None else n // 2
    o = [r[:] for r in c]
    for y in range(row, 0, -1):
        o[y] = c[y - 1][:]
    o[0] = [None] * n
    return o

def recolor(c, mapping):
    return [[mapping.get(v, v) if v else v for v in r] for r in c]

def flash(c):
    """Lampo di colpo: tutto bianco tranne i contorni."""
    return [[('W' if v not in ('K', 'k') else v) if v else v for v in r] for r in c]

GRAY = {k: 'S' for k in 'GLHMAOTYyBCVURQEFPpWw'}
GRAY.update({k: 's' for k in 'gmhaotbvurerdlc'})

def gray(c):
    return recolor(c, GRAY)

def dither(c, keep=2):
    """Svanisce: tiene un pixel ogni `keep` a scacchiera."""
    return [[v if (x + y) % keep == 0 else None for x, v in enumerate(r)] for y, r in enumerate(c)]

def mirror(c):
    return [list(reversed(r)) for r in c]

def cstamp(c, rows, cx, cy):
    """Timbra un simbolo centrando il suo ingombro reale sul pixel (cx, cy)."""
    pts = [(x, y) for y, r in enumerate(rows) for x, ch in enumerate(r) if ch != '.']
    x0 = min(p[0] for p in pts); x1 = max(p[0] for p in pts)
    y0 = min(p[1] for p in pts); y1 = max(p[1] for p in pts)
    ox, oy = cx - (x0 + x1) // 2, cy - (y0 + y1) // 2
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != '.' and 0 <= y + oy < len(c) and 0 <= x + ox < len(c[0]):
                c[y + oy][x + ox] = ch
