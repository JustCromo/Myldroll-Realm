"""Icone 16x16 di usabili, dadi e Gloria."""
import math
from sprites import canvas, ellipse, rect, px, stamp, shade, outline

DIGITS = {
    '1': ['.k.', 'kk.', '.k.', '.k.', 'kkk'], '2': ['kk.', '..k', '.k.', 'k..', 'kkk'],
    '4': ['k.k', 'k.k', 'kkk', '..k', '..k'], '6': ['.kk', 'k..', 'kkk', 'k.k', 'kkk'],
    '8': ['kkk', 'k.k', 'kkk', 'k.k', 'kkk'], '0': ['kkk', 'k.k', 'k.k', 'k.k', 'kkk'],
    'i': ['k', 'k', 'k', 'k', 'k'],
}

def number(c, text, cx, y, col='k'):
    glyphs = [DIGITS[ch] for ch in text]
    w = sum(len(g[0]) for g in glyphs) + len(glyphs) - 1
    x = cx - w // 2
    for g in glyphs:
        for dy, row in enumerate(g):
            for dx, ch in enumerate(row):
                if ch != '.':
                    c[y + dy][x + dx] = col
        x += len(g[0]) + 1

def poly(c, pts, col):
    n = len(c)
    for y in range(n):
        for x in range(n):
            X, Y = x + 0.5, y + 0.5
            inside = False
            j = len(pts) - 1
            for i in range(len(pts)):
                xi, yi = pts[i]; xj, yj = pts[j]
                if (yi > Y) != (yj > Y) and X < (xj - xi) * (Y - yi) / (yj - yi) + xi:
                    inside = not inside
                j = i
            if inside:
                c[y][x] = col

def regular(cx, cy, r, k, rot=0):
    return [(cx + r * math.cos(rot + 2 * math.pi * i / k), cy + r * math.sin(rot + 2 * math.pi * i / k)) for i in range(k)]

# rarita': comune = pergamena, non comune = azzurro, raro = viola, leggendario = oro
RARITY = {'comune': ('P', 'p', 'W'), 'non_comune': ('C', 'B', 'W'), 'raro': ('V', 'v', 'C'), 'leggendario': ('Y', 'e', 'y')}

def die(shape, label, rarity, digit_y=6):
    c = canvas(16)
    base, dark, light = RARITY[rarity]
    if shape == 'tri':
        poly(c, [(7.5, 0.5), (14.6, 14.5), (0.4, 14.5)], base)
    elif shape == 'square':
        rect(c, 2, 2, 12, 12, base)
    elif shape == 'diamond':
        poly(c, [(7.5, 0.6), (14.4, 7.5), (7.5, 14.4), (0.6, 7.5)], base)
    elif shape == 'hex':
        poly(c, regular(7.5, 7.5, 6.9, 6, math.pi / 6), base)
    elif shape == 'round':
        ellipse(c, 7.5, 7.5, 6.6, 6.6, base)
    shade(c, base, dark, light)
    outline(c)
    number(c, label, 7, digit_y)
    return c

def d4(): return die('tri', '4', 'comune', 8)
def d6(): return die('square', '6', 'comune', 5)
def d8(): return die('diamond', '8', 'non_comune', 5)
def d20(): return die('hex', '20', 'raro', 5)

def d100():
    c = die('round', 'i00', 'leggendario', 5)
    px(c, [(1, 1), (14, 2), (2, 14), (14, 13)], 'Y')   # scintille
    px(c, [(0, 1), (1, 0), (15, 2), (14, 1)], 'y')
    return c

def dado_doppio():
    back = canvas(16)
    rect(back, 6, 1, 14, 9, 'P'); shade(back, 'P', 'p', 'W'); outline(back)
    px(back, [(8, 3), (12, 3), (10, 5), (8, 7), (12, 7)], 'k')
    front = canvas(16)
    rect(front, 1, 6, 9, 14, 'P'); shade(front, 'P', 'p', 'W'); outline(front)
    px(front, [(3, 8), (5, 10), (7, 12)], 'k')
    for y in range(16):
        for x in range(16):
            if front[y][x]:
                back[y][x] = front[y][x]
    return back

def scudo():
    c = canvas(16)
    poly(c, [(1.4, 1.5), (13.6, 1.5), (13.6, 8), (7.5, 14.6), (1.4, 8)], 'Y')
    poly(c, [(3.4, 3.5), (11.6, 3.5), (11.6, 8), (7.5, 12.6), (3.4, 8)], 'B')
    shade(c, 'B', 'b', 'C')
    outline(c)
    px(c, [(7, 5), (6, 6), (7, 6), (8, 6), (7, 7), (7, 8)], 'W')
    return c

def trappola():
    c = canvas(16)
    stamp(c, 0, 2, ['..W..........W..', '..SW........WS..', '..S.W......W.S..', '..SW.W....W.WS..',
                    '..S.W.W..W.W.S..', '..SW.W.SS.W.WS..', '..S..SSSSSS..S..', '..SSSSSRRSSSSS..',
                    '..sssssRRsssss..', '...ssssssssss...'])
    outline(c)
    return c

def scambio():
    c = canvas(16)
    stamp(c, 1, 2, ['.........Y...', '.........YY..', 'YYYYYYYYYYyY.', 'yyyyyyyyyyyyY', 'YYYYYYYYYYyY.', '.........YY..', '.........Y...'])
    stamp(c, 2, 8, ['...B.........', '..BB.........', '.BbBBBBBBBBBB', 'Bbbbbbbbbbbbb', '.BbBBBBBBBBBB', '..BB.........', '...B.........'])
    outline(c)
    return c

def portale():
    c = canvas(16)
    ellipse(c, 7.5, 7.5, 5.6, 6.6, 'V')
    ellipse(c, 7.5, 7.5, 3.8, 4.8, 'C')
    ellipse(c, 7.5, 7.5, 2, 3, 'B')
    ellipse(c, 7.5, 7.5, 0.7, 1.2, 'W')
    outline(c)
    px(c, [(5, 6), (10, 10)], 'W')
    return c

def fulmine():
    c = canvas(16)
    poly(c, [(9, 0.5), (3, 9), (7.5, 9), (5.5, 15.5), (13, 6), (8.5, 6), (11, 0.5)], 'Y')
    shade(c, 'Y', 'e', 'y')
    outline(c)
    return c

def gloria():
    c = canvas(16)
    outer = regular(7.5, 8.3, 7.4, 5, -math.pi / 2)
    inner = regular(7.5, 8.3, 3.1, 5, -math.pi / 2 + math.pi / 5)
    pts = [p for pair in zip(outer, inner) for p in pair]
    poly(c, pts, 'Y')
    shade(c, 'Y', 'e', 'y')
    outline(c)
    px(c, [(6, 7), (8, 7)], 'k')
    return c

ITEMS = {
    'd4': d4, 'd6': d6, 'dado_doppio': dado_doppio, 'd8': d8, 'd20': d20, 'd100': d100,
    'scudo': scudo, 'trappola': trappola, 'scambio': scambio, 'portale_tascabile': portale,
    'fulmine': fulmine, 'gloria': gloria,
}
