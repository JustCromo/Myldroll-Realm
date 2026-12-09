"""Sprite di geografia e strutture per la mappa (montagne, colline, pini, case, torre, mulino, tempio...)."""
from sprites import canvas, ellipse, rect, px, stamp, shade, outline, PAL
from items import poly
import maptiles  # registra i colori dei terreni nella palette

def montagna(size=24):
    c = canvas(size)
    s = size
    poly(c, [(0.5, s - 1), (s * 0.5, 1.5), (s - 0.5, s - 1)], 'S')
    for y in range(s):                         # fianco destro in ombra
        for x in range(s // 2, s):
            if c[y][x] == 'S':
                c[y][x] = 's'
    snow = int(s * 0.45)
    for y in range(snow):
        for x in range(s):
            if c[y][x] in ('S', 's'):
                c[y][x] = 'W' if x < s // 2 + 1 else 'C'
    for x in range(s):                         # bordo frastagliato della neve
        y = snow + (1 if (x // 2) % 2 else 0)
        if 0 <= y < s and c[y][x] in ('S', 's'):
            c[y][x] = 'W' if x < s // 2 + 1 else 'C'
    outline(c)
    return c

def collina(base, dark, light):
    c = canvas(24)
    ellipse(c, 12, 18, 11.5, 8, base)
    rect(c, 0, 18, 23, 23, None)
    shade(c, base, dark, light)
    outline(c, dark)
    return c

def pino():
    c = canvas(16)
    rect(c, 7, 12, 8, 14, 'o')
    poly(c, [(2, 12.5), (7.5, 5), (13, 12.5)], 'g')
    poly(c, [(3.5, 8.5), (7.5, 2), (11.5, 8.5)], 'g')
    poly(c, [(5, 5), (7.5, 0.5), (10, 5)], 'g')
    for y in range(16):
        for x in range(4, 8):
            if c[y][x] == 'g' and (x + y) % 5 == 0:
                c[y][x] = 'G'
    outline(c)
    return c

def casetta(roof='R', roof_dark='r'):
    c = canvas(16)
    rect(c, 3, 8, 12, 14, 'P')
    shade(c, 'P', 'p')
    poly(c, [(1, 9), (7.5, 2), (14.5, 9)], roof)
    shade(c, roof, roof_dark)
    outline(c)
    rect(c, 6, 11, 8, 14, 'o')
    px(c, [(4, 10), (11, 10)], 'C')
    return c

def torre():
    c = canvas(32)
    rect(c, 11, 8, 20, 30, 'S')
    rect(c, 9, 4, 22, 8, 'S')
    for x in (9, 12, 15, 18, 21):
        rect(c, x, 2, x + 1, 3, 'S')
    shade(c, 'S', 's', 'P')
    outline(c)
    rect(c, 14, 25, 17, 30, 'o')
    rect(c, 15, 12, 16, 14, 'k')
    rect(c, 15, 18, 16, 20, 'k')
    c[2][15] = 'R'; c[1][15] = 'R'; c[0][15] = 'K'
    return c

def mulino():
    c = canvas(32)
    rect(c, 8, 14, 23, 28, 'P')
    shade(c, 'P', 'p')
    poly(c, [(6, 15), (15.5, 6), (25.5, 15)], 'O')
    shade(c, 'O', 'o')
    outline(c)
    ellipse(c, 25.5, 22.5, 6, 6, 'o')
    ellipse(c, 25.5, 22.5, 4, 4, None)
    for d in range(-5, 6):
        for (x, y) in ((25 + d, 22), (25, 22 + d)):
            if 0 <= x < 32 and 0 <= y < 32:
                c[y][x] = 'e'
    rect(c, 13, 22, 15, 28, 'o')
    px(c, [(10, 18), (19, 18)], 'C')
    return c

def tempio():
    c = canvas(32)
    rect(c, 2, 26, 29, 29, 'U')
    rect(c, 4, 23, 27, 25, 'U')
    for x in (6, 12, 19, 25):
        top = 10 if x != 19 else 15
        rect(c, x, top, x + 2, 22, 'U')
    poly(c, [(3, 10.5), (14, 3), (17, 5), (16, 10.5)], 'U')
    shade(c, 'U', 'u', 'P')
    outline(c)
    px(c, [(7, 14), (8, 18), (26, 13), (13, 6), (20, 24)], 'G')
    return c

def arco():
    c = canvas(16)
    rect(c, 2, 5, 4, 14, 'U'); rect(c, 11, 8, 13, 14, 'U')
    for x in range(2, 10):
        y = 5 - int(2.5 * (1 - ((x - 7.5) / 5.5) ** 2))
        rect(c, x, y, x, y + 2, 'U')
    shade(c, 'U', 'u', 'P')
    outline(c)
    return c

def statua():
    c = canvas(16)
    rect(c, 4, 11, 11, 14, 'U')
    ellipse(c, 7.5, 4, 2.2, 2.2, 'S')
    rect(c, 6, 6, 9, 10, 'S')
    rect(c, 4, 7, 5, 9, 'S'); rect(c, 10, 6, 11, 7, 'S')
    shade(c, 'S', 's', 'P')
    shade(c, 'U', 'u')
    outline(c)
    px(c, [(5, 12), (9, 13)], 'G')
    return c

def nido(lit=False):
    c = canvas(48)
    ellipse(c, 24, 28, 21, 13, 'o')
    ellipse(c, 24, 26, 15, 8, 'k')
    for i, (x, y) in enumerate(((6, 26), (12, 20), (22, 17), (32, 18), (40, 23), (42, 31), (34, 38), (22, 40), (10, 36))):
        ellipse(c, x, y, 4, 3.2, 'S')
    shade(c, 'S', 's', 'P')
    ellipse(c, 24, 25, 4.5, 6, 'Y' if lit else 'y')
    shade(c, 'Y' if lit else 'y', 'e' if lit else 'p')
    outline(c)
    if lit:
        px(c, [(24, 14), (19, 16), (29, 16), (16, 22), (32, 22)], 'Y')
    return c

def cascata():
    c = canvas(24)
    rect(c, 7, 0, 16, 18, 'B')
    for x in range(7, 17):
        for y in range(0, 19):
            if (x + y // 3) % 4 == 0:
                c[y][x] = 'C'
            if (x * 7 + y) % 11 == 0:
                c[y][x] = 'W'
    ellipse(c, 11.5, 20, 8, 3, 'W')
    ellipse(c, 11.5, 20, 6, 2, 'C')
    return c

SPRITES = {
    'montagna': lambda: montagna(24), 'montagnola': lambda: montagna(16), 'pino': pino,
    'casetta': casetta, 'casetta_blu': lambda: casetta('E', 'b'), 'torre': torre, 'mulino': mulino,
    'tempio': tempio, 'arco': arco, 'statua': statua, 'nido': nido, 'nido_acceso': lambda: nido(True),
    'cascata': cascata,
}
