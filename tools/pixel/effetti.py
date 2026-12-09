"""Effetti animati (strisce orizzontali), arene di combattimento e cornici 9-slice."""
import math, random
from PIL import Image
from sprites import PAL, canvas, ellipse, rect, px, stamp, shade, outline, tile
from items import poly, regular
from maptiles import SPECIAL, GROUND, ground
from structures import nido
from pxl import to_img, strip

# ---------------- effetti ----------------
def colpo():
    out = []
    for r in (3, 6, 9, 11):
        c = canvas(32)
        pts = regular(15.5, 15.5, r + 3, 8, 0)
        inner = regular(15.5, 15.5, r * 0.45 + 1, 8, math.pi / 8)
        poly(c, [p for pair in zip(pts, inner) for p in pair], 'Y' if r < 11 else 'y')
        ellipse(c, 15.5, 15.5, max(1, r * 0.4), max(1, r * 0.4), 'W')
        if r >= 9:
            ellipse(c, 15.5, 15.5, r * 0.35, r * 0.35, None)
        outline(c, 'R' if r < 11 else 'O')
        out.append(c)
    return out

def scintille_gloria():
    out = []
    spots = [(3, 4), (11, 3), (7, 9), (12, 12), (3, 12)]
    for f in range(4):
        c = canvas(16)
        for i, (x, y) in enumerate(spots):
            ph = (f + i) % 4
            if ph == 0:
                px(c, [(x, y)], 'Y')
            elif ph == 1:
                px(c, [(x, y), (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], 'Y'); c[y][x] = 'W'
            elif ph == 2:
                px(c, [(x - 1, y - 1), (x + 1, y + 1), (x - 1, y + 1), (x + 1, y - 1)], 'y'); c[y][x] = 'W'
        out.append(c)
    return out

def monete():
    out = []
    for w in (6, 4, 1.4, 4):
        c = canvas(16)
        ellipse(c, 7.5, 7.5, w, 6, 'Y')
        shade(c, 'Y', 'e', 'y')
        if w > 3:
            rect(c, 7, 4, 7, 10, 'y')
        outline(c)
        out.append(c)
    return out

def teletrasporto():
    out = []
    for f in range(5):
        c = canvas(32)
        h = [8, 16, 28, 28, 20][f]
        w = [2, 4, 5, 3, 1][f]
        rect(c, 16 - w, 30 - h, 15 + w, 30, 'C')
        rect(c, 16 - max(0, w - 2), 30 - h, 15 + max(0, w - 2), 30, 'W')
        for k in range(f + 1):
            ry = 29 - k * 5
            if ry > 2:
                ellipse(c, 15.5, ry, 7 + k, 1.6, 'V')
                ellipse(c, 15.5, ry, 5 + k, 0.8, None if f < 4 else 'V')
        for x, y in ((8, 10 + f * 2), (23, 6 + f * 3), (11, 20 - f)):
            if 0 <= y < 32:
                c[y][x] = 'W'
        out.append(c)
    return out

def apertura_reliquia():
    out = []
    for f in range(5):
        c = canvas(32)
        n = 8
        L = [3, 7, 11, 14, 15][f]
        for i in range(n):
            a = 2 * math.pi * i / n + f * 0.2
            for t in range(2, L):
                x, y = round(15.5 + math.cos(a) * t), round(15.5 + math.sin(a) * t)
                if 0 <= x < 32 and 0 <= y < 32:
                    c[y][x] = 'y' if t > L - 3 else 'Y'
        ellipse(c, 15.5, 15.5, [2, 4, 6, 5, 3][f], [2, 4, 6, 5, 3][f], 'W')
        if f >= 3:
            for t in range(32):
                for k in range(32):
                    if c[t][k] == 'Y' and (t + k) % 2:
                        c[t][k] = 'y'
        out.append(c)
    return out

def santuario_acceso():
    out = []
    for big in (False, True):
        c = canvas(16)
        ellipse(c, 7.5, 7.5, 6.6, 6.6, 'B')
        shade(c, 'B', 'b')
        outline(c, 'Y' if big else 'e')
        rows = ['...W...', '..WYW..', '..WYW..', '.WYyYW.', 'WYyyyYW', 'WYyyyYW', '.WWWWW.'] if big else \
               ['...W...', '..WYW..', '.WYyYW.', 'WYyyyYW', '.WWWWW.']
        from pxl import cstamp
        cstamp(c, rows, 7, 7)
        out.append(c)
    return out

def portale():
    out = []
    for f in range(4):
        c = canvas(16)
        ellipse(c, 7.5, 7.5, 6.6, 6.6, 'V')
        shade(c, 'V', 'v')
        outline(c, 'e')
        ellipse(c, 7.5, 7.5, 4, 4.6, 'C')
        for i in range(3):
            a = f * math.pi / 2 / 2 + i * 2 * math.pi / 3
            for t in range(1, 5):
                x, y = round(7 + math.cos(a + t * 0.5) * t), round(7 + math.sin(a + t * 0.5) * t)
                if c[y][x] == 'C':
                    c[y][x] = 'W' if t < 3 else 'B'
        c[7][7] = 'W'
        out.append(c)
    return out

def nido_acceso():
    a = nido(True)
    b = nido(True)
    for y in range(48):
        for x in range(48):
            if b[y][x] == 'Y':
                b[y][x] = 'W'
            elif b[y][x] == 'e':
                b[y][x] = 'Y'
    px(b, [(24, 12), (18, 14), (30, 14), (14, 20), (34, 20)], 'W')
    return [a, b]

def ghiaccio():
    """Lastra di ghiaccio sopra una casella: opaca al centro, trasparente verso i bordi."""
    c = canvas(16)
    ellipse(c, 7.5, 7.5, 7.2, 7.2, 'C')
    px(c, [(5, 4), (6, 5), (7, 6), (7, 7), (9, 8), (10, 10), (4, 9), (5, 9)], 'W')
    px(c, [(3, 5), (4, 4), (11, 4), (12, 5)], 'W')
    alpha = [[0] * 16 for _ in range(16)]
    for y in range(16):
        for x in range(16):
            if c[y][x]:
                d = math.hypot(x + 0.5 - 8, y + 0.5 - 8)
                alpha[y][x] = 230 if d < 4.5 else (170 if d < 6 else 110)
    return c, alpha

def brace():
    c = canvas(16)
    ellipse(c, 7.5, 7.5, 6.6, 6.6, 'R')
    shade(c, 'R', 'r')
    outline(c, 'e')
    from pxl import cstamp
    cstamp(c, ['..Y.Y..', '.YY.YY.', '.YyYyY.', 'YyWyWyY', 'YyyyyyY', '.YyyyY.', '..YYY..'], 7, 7)
    for x, y in ((3, 10), (11, 4), (4, 4)):
        if c[y][x] == 'R':
            c[y][x] = 'Y'
    return c

def vento():
    out = []
    for f in range(4):
        c = canvas(32)
        for row, (y, ln, ph) in enumerate(((3, 14, 0), (8, 18, 6), (12, 12, 11))):
            x0 = (ph + f * 6) % 32
            for k in range(ln):
                x = (x0 + k) % 32
                c[y][x] = 'W'
            xe = (x0 + ln) % 32
            px(c, [(xe, y - 1), ((xe + 1) % 32, y - 2)], 'W')
        out.append([r[:] for r in c[:16]])
    return out

EFFETTI = {
    # nome: (funzione, larghezza, altezza, fps, ciclo)
    'colpo': (colpo, 32, 32, 12, False),
    'scintille_gloria': (scintille_gloria, 16, 16, 8, False),
    'monete': (monete, 16, 16, 8, False),
    'teletrasporto': (teletrasporto, 32, 32, 10, False),
    'apertura_reliquia': (apertura_reliquia, 32, 32, 10, False),
    'santuario_acceso': (santuario_acceso, 16, 16, 3, True),
    'portale': (portale, 16, 16, 6, True),
    'nido_acceso': (nido_acceso, 48, 48, 3, True),
    'vento': (vento, 32, 16, 8, True),
}
STATICI = {'ghiaccio': ghiaccio, 'brace': brace}

def effetto_img(name):
    fn, w, h, fps, loop = EFFETTI[name]
    frs = fn()
    return strip([to_img(f, w, h) for f in frs], w, h), len(frs)

# ---------------- arene ----------------
SKY = {'bosco': ('C', 'W'), 'paludi': ('A', 'C'), 'gole': ('y', 'P'), 'cascate': ('C', 'W'), 'rovine': ('E', 'C')}

def arena(area):
    W, H = 160, 100
    rnd = random.Random(area)
    img = Image.new('RGB', (W, H))
    top, low = SKY[area]
    for y in range(H):
        for x in range(W):
            col = top if (y < 30 or (y < 50 and (x + y) % 2 == 0 and y < 40)) else low
            img.putpixel((x, y), PAL[col])
    def put(c, x, y):
        im = to_img(c)
        img.paste(im, (x, y), im)
    base, dark, light = GROUND[area]
    hz = 62
    # fondale per area
    if area == 'bosco':
        for x in range(-8, W, 14):
            h = rnd.randint(18, 30)
            for yy in range(hz - h, hz):
                for xx in range(x, x + 14):
                    if 0 <= xx < W and abs(xx - x - 7) < (yy - (hz - h)) * 0.6 + 2:
                        img.putpixel((xx, yy), PAL['g'])
    elif area == 'paludi':
        for x in range(0, W, 23):
            h = rnd.randint(14, 26)
            for yy in range(hz - h, hz):
                img.putpixel((x + 3, yy), PAL['m']); img.putpixel((x + 4, yy), PAL['m'])
            for xx in range(x - 3, x + 11):
                for yy in range(hz - h - 4, hz - h + 3):
                    if 0 <= xx < W and (xx - x - 4) ** 2 / 36 + (yy - (hz - h)) ** 2 / 9 < 1:
                        img.putpixel((xx, yy), PAL['g'])
        for y in range(44, hz, 6):
            for x in range(W):
                if (x // 6 + y) % 3 == 0:
                    img.putpixel((x, y), PAL['W'])
    elif area == 'gole':
        for x0, h in ((-10, 40), (30, 52), (80, 46), (125, 56)):
            for yy in range(hz - h, hz):
                for xx in range(x0, x0 + 60):
                    if 0 <= xx < W and abs(xx - x0 - 30) < (yy - (hz - h)) * 0.75:
                        top_snow = yy - (hz - h) < 8
                        img.putpixel((xx, yy), PAL['W' if top_snow else ('s' if xx > x0 + 30 else 'S')])
    elif area == 'cascate':
        for xx in range(W):                                 # parete di roccia da cui scende la cascata
            top = 16 + int(5 * math.sin(xx / 9)) + (0 if 56 <= xx < 104 else 6)
            for yy in range(top, hz):
                img.putpixel((xx, yy), PAL['S' if xx % 9 == 0 or (xx + yy // 5) % 13 == 0 else 'a'])
        for xx in range(60, 100):
            for yy in range(16, hz):
                img.putpixel((xx, yy), PAL['B' if (xx + yy // 3) % 5 else 'W'])
        for xx in range(50, 110):
            for yy in range(hz - 4, hz):
                img.putpixel((xx, yy), PAL['W'])
    elif area == 'rovine':
        for x0, hh in ((8, 26), (34, 44), (60, 44), (108, 44), (134, 44), (150, 18)):
            for yy in range(hz - hh, hz):
                for xx in range(x0, x0 + 9):
                    img.putpixel((xx, yy), PAL['u' if xx > x0 + 5 else 'U'])
        for x0, x1 in ((30, 72), (104, 146)):            # architravi spezzati
            for xx in range(x0, x1):
                for yy in range(hz - 44, hz - 39):
                    if xx < x1 - 6 or yy > hz - 42:
                        img.putpixel((xx, yy), PAL['u' if yy == hz - 40 else 'U'])
        for x0 in (90, 18):                                 # erba sulle rovine
            for xx in range(x0, x0 + 12):
                img.putpixel((xx, hz - 1), PAL['G'])
    # terreno in basso, con la texture dell'area
    for ty in range(hz, H, 16):
        for tx in range(0, W, 16):
            t = to_img(ground(area, rnd.choice([0, 0, 1, 2])))
            img.paste(t, (tx, ty))
    for x in range(W):
        img.putpixel((x, hz), PAL[dark])
    return img

# ---------------- cornici 9-slice ----------------
def nine(fill, edge='K', light=None, shadow=None):
    """16x16 con angoli di 5 px: bordo K, angoli arrotondati, luce in alto e ombra in basso."""
    c = canvas(16)
    rect(c, 0, 0, 15, 15, fill)
    for x, y in ((0, 0), (1, 0), (0, 1), (15, 0), (14, 0), (15, 1), (0, 15), (1, 15), (0, 14), (15, 15), (14, 15), (15, 14)):
        c[y][x] = None
    outline_c = [r[:] for r in c]
    for y in range(16):
        for x in range(16):
            if outline_c[y][x] and any(not (0 <= x + dx < 16 and 0 <= y + dy < 16) or outline_c[y + dy][x + dx] is None
                                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                c[y][x] = edge
    if light:
        for x in range(2, 14):
            c[1][x] = light
    if shadow:
        for x in range(2, 14):
            c[14][x] = shadow; c[13][x] = shadow
    return c

CORNICI = {
    'cornice_pannello': lambda: nine('P', 'K', 'W', 'p'),
    'bottone_normale': lambda: nine('P', 'K', 'W', 'e'),
    'bottone_sopra': lambda: nine('y', 'K', 'W', 'Y'),
    'bottone_spento': lambda: nine('S', 's', 'P', 's'),
}
