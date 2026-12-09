"""Tileset della mappa: terreni (16x16), decorazioni e caselle speciali."""
import random
from sprites import PAL, canvas, ellipse, rect, px, stamp, shade, outline
from items import poly

PAL.update({
    'H': (140, 180, 105), 'h': (115, 155, 85),     # erba del Bosco
    'M': (124, 143, 102), 'm': (99, 116, 82),      # fango delle Paludi
    'T': (214, 170, 120), 't': (185, 140, 95),     # sabbia delle Gole
    'A': (150, 196, 172), 'a': (116, 166, 146),    # prato umido delle Cascate
    'U': (172, 164, 184), 'u': (140, 130, 155),    # pietra delle Rovine
})

AREAS = ['bosco', 'paludi', 'gole', 'cascate', 'rovine']
GROUND = {'bosco': ('H', 'h', 'L'), 'paludi': ('M', 'm', 'G'), 'gole': ('T', 't', 'y'),
          'cascate': ('A', 'a', 'C'), 'rovine': ('U', 'u', 'P')}

def ground(area, variant):
    base, dark, light = GROUND[area]
    rnd = random.Random(f'{area}-{variant}')
    c = [[base] * 16 for _ in range(16)]
    marks = {0: 0, 1: 4, 2: 8}[variant]
    for _ in range(marks):
        x, y = rnd.randrange(1, 14), rnd.randrange(1, 14)
        if area in ('bosco', 'paludi', 'cascate'):     # ciuffi d'erba
            px(c, [(x, y), (x + 1, y - 1), (x + 2, y)], dark)
        elif area == 'gole':                             # sassolini
            px(c, [(x, y), (x + 1, y)], dark); c[y - 1][x] = light
        else:                                            # fughe tra le pietre
            px(c, [(x, y), (x + 1, y), (x + 2, y), (x + 2, y + 1)], dark)
    if variant == 2:
        x, y = rnd.randrange(2, 13), rnd.randrange(2, 13)
        c[y][x] = light
    return c

# ---------- decorazioni (16x16, trasparenti) ----------
def albero():
    c = canvas(16)
    rect(c, 6, 10, 8, 14, 'o')
    ellipse(c, 7.5, 6.5, 6.2, 5.6, 'G')
    shade(c, 'G', 'g', 'L')
    outline(c)
    return c

def cespuglio():
    c = canvas(16)
    ellipse(c, 5.5, 10.5, 4, 3.5, 'G'); ellipse(c, 10.5, 10.5, 4, 3.5, 'G'); ellipse(c, 7.5, 8, 4, 3.5, 'G')
    shade(c, 'G', 'g', 'L')
    outline(c)
    px(c, [(5, 9), (10, 10)], 'R')
    return c

def funghetto():
    c = canvas(16)
    rect(c, 7, 9, 8, 12, 'P')
    ellipse(c, 7.5, 8.5, 4, 2.6, 'R')
    rect(c, 3, 9, 12, 10, None)
    outline(c)
    px(c, [(6, 7), (9, 7)], 'W')
    return c

def canne():
    c = canvas(16)
    for x, top in ((4, 4), (7, 2), (10, 5), (12, 7)):
        rect(c, x, top, x, 14, 'g')
        rect(c, x, top, x, top + 2, 'o')
    outline(c)
    return c

def pozza():
    c = canvas(16)
    ellipse(c, 7.5, 9.5, 6.5, 3.6, 'B')
    shade(c, 'B', 'b', 'C')
    outline(c, 'm')
    px(c, [(5, 9), (6, 9), (10, 10)], 'W')
    return c

def ninfea():
    c = canvas(16)
    ellipse(c, 7.5, 9.5, 6.5, 3.6, 'B')
    outline(c, 'm')
    ellipse(c, 6.5, 9.5, 2.6, 1.8, 'G')
    px(c, [(10, 9), (10, 8), (11, 9)], 'W'); c[9][10] = 'Y'
    return c

def roccia():
    c = canvas(16)
    poly(c, [(2, 14), (4, 7), (8, 4), (12, 6), (14, 14)], 'S')
    shade(c, 'S', 's', 'P')
    outline(c)
    px(c, [(7, 8), (8, 9), (8, 10)], 's')
    return c

def parete():
    c = canvas(16)
    poly(c, [(1, 14.5), (2, 6), (5, 3), (7, 5), (10, 2), (13, 4), (14.5, 14.5)], 'T')
    for y in (7, 10, 13):
        for x in range(16):
            if c[y][x] == 'T':
                c[y][x] = 'O'
    shade(c, 'T', 't')
    outline(c)
    px(c, [(9, 5), (9, 6), (4, 8)], 't')
    return c

def cristallo():
    c = canvas(16)
    poly(c, [(7.5, 1), (11, 6), (10, 14), (5, 14), (4, 6)], 'C')
    poly(c, [(11.5, 7), (14, 10), (13, 14), (10.5, 14)], 'B')
    shade(c, 'C', 'B', 'W')
    outline(c)
    return c

def acqua():
    c = canvas(16)
    ellipse(c, 7.5, 8.5, 7, 5, 'B')
    shade(c, 'B', 'b', 'C')
    outline(c, 'a')
    px(c, [(4, 7), (5, 7), (9, 9), (10, 9), (11, 9)], 'W')
    return c

def colonna():
    c = canvas(16)
    rect(c, 5, 4, 10, 13, 'U')
    rect(c, 4, 12, 11, 14, 'U')
    poly(c, [(4.5, 4), (11, 4), (11, 2), (8, 3.5), (6, 1.5), (4.5, 3)], 'U')
    shade(c, 'U', 'u', 'P')
    outline(c)
    px(c, [(7, 6), (7, 7), (7, 8), (7, 9)], 'u')
    px(c, [(9, 10), (10, 11), (5, 7)], 'G')
    return c

def runa():
    c = canvas(16)
    rect(c, 3, 6, 12, 14, 'U')
    shade(c, 'U', 'u', 'P')
    outline(c)
    stamp(c, 6, 8, ['.B..', 'BBB.', '.B.B', '..B.'])
    return c

DECOR = {
    'bosco': [('albero', albero, 5), ('cespuglio', cespuglio, 3), ('funghetto', funghetto, 1)],
    'paludi': [('canne', canne, 4), ('pozza', pozza, 2), ('ninfea', ninfea, 2), ('albero', albero, 1)],
    'gole': [('roccia', roccia, 4), ('parete', parete, 3), ('cespuglio', cespuglio, 1)],
    'cascate': [('acqua', acqua, 4), ('cristallo', cristallo, 3), ('roccia', roccia, 1)],
    'rovine': [('colonna', colonna, 4), ('runa', runa, 2), ('cespuglio', cespuglio, 2)],
}

# ---------- caselle speciali (stessa forma delle altre) ----------
def _disc(fill, dark):
    c = canvas(16)
    ellipse(c, 7.5, 7.5, 6.6, 6.6, fill)
    shade(c, fill, dark)
    outline(c, 'e')
    return c

def cstamp(c, rows, cx=7, cy=7):
    """Timbra un simbolo centrato sul pixel (cx, cy) usando il suo ingombro reale."""
    pts = [(x, y) for y, r in enumerate(rows) for x, ch in enumerate(r) if ch != '.']
    x0 = min(p[0] for p in pts); x1 = max(p[0] for p in pts)
    y0 = min(p[1] for p in pts); y1 = max(p[1] for p in pts)
    stamp(c, cx - (x0 + x1) // 2, cy - (y0 + y1) // 2, rows)

def casella_leva():
    c = _disc('S', 's')
    cstamp(c, ['.....RW', '.....W.', '....W..', '...W...', '.SkkkS.', 'SkkkkkS'])
    return c

def casella_portale():
    c = _disc('V', 'v')
    ellipse(c, 7.5, 7.5, 3.6, 4.6, 'C')
    ellipse(c, 7.5, 7.5, 1.6, 2.6, 'W')
    return c

def casella_bivio():
    c = _disc('p', 'e')
    cstamp(c, ['W.......W', '.W.....W.', '..W...W..', '...W.W...', '....W....', '....W....', '....W....'])
    return c

def casella_via():
    c = _disc('Y', 'e')
    cstamp(c, ['k....', 'kRRR.', 'kRRRR', 'kRRR.', 'k....', 'k....', 'kk...'])
    return c

SPECIAL = {'leva': casella_leva, 'portale': casella_portale, 'bivio': casella_bivio, 'via': casella_via}
