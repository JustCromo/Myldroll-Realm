"""Draghi di Myldroll: 48x48, rivolti a destra. Un modello unico, colori e dettagli per tipo."""
from sprites import canvas, ellipse, rect, px, stamp, shade, outline
from items import poly

KINDS = {
    #          corpo, scuro, chiaro, pancia, ala, osso ala
    'fuoco':    ('R', 'r', 'Q', 'y', 'O', 'r'),
    'marea':    ('B', 'b', 'C', 'C', 'C', 'b'),
    'tempesta': ('T', 't', 'y', 'P', 'S', 's'),
    'pietra':   ('S', 's', 'P', 'U', 'u', 's'),
    'gelo':     ('C', 'B', 'W', 'W', 'W', 'B'),
    'bosco':    ('G', 'g', 'L', 'L', 'H', 'g'),
    'oro':      ('Y', 'e', 'y', 'y', 'y', 'e'),
    'ombra':    ('V', 'v', 'E', 'U', 'v', 'k'),
}

def chain(c, pts, r0, r1, col):
    n = len(pts) - 1
    for i, ((x0, y0), (x1, y1)) in enumerate(zip(pts, pts[1:])):
        for k in range(7):
            t = (i + k / 6) / n
            ellipse(c, x0 + (x1 - x0) * k / 6, y0 + (y1 - y0) * k / 6, r0 + (r1 - r0) * t, r0 + (r1 - r0) * t, col)

WING_TIPS = {'up': [(12, 1), (24, 2), (30, 10)], 'mid': [(4, 12), (14, 8), (24, 13)],
             'down': [(8, 44), (16, 42), (24, 37)], 'fold': None}

def wing(c, state, col, bone):
    sx, sy = 25, 21
    if state == 'fold':
        poly(c, [(sx - 2, sy), (sx + 8, sy - 6), (sx + 6, sy + 5), (sx - 4, sy + 6)], col)
        for k in range(6):
            c[sy - k + 1][sx + k] = bone
        return
    tips = WING_TIPS[state]
    poly(c, [(sx, sy)] + tips + [(sx + 6, sy + 3)], col)
    for tx, ty in tips[:2]:
        for k in range(1, 9):
            x = round(sx + (tx - sx) * k / 9); y = round(sy + (ty - sy) * k / 9)
            if 0 <= x < 48 and 0 <= y < 48:
                c[y][x] = bone

def dragon(kind, wing_state='mid', stand=False, roar=0, dy=0, back_wing=True):
    body, dark, light, belly, wcol, bone = KINDS[kind]
    c = canvas(48)
    if back_wing and wing_state != 'fold':
        tips = {'up': [(20, 0), (31, 2), (34, 10)], 'mid': [(12, 10), (22, 7), (30, 13)],
                'down': [(18, 43), (26, 41), (32, 36)]}[wing_state]
        poly(c, [(28, 21)] + tips + [(33, 24)], dark)
    ground = 41
    if stand:
        rect(c, 18, 28, 20, ground, dark); rect(c, 28, 28, 30, ground, dark)
        rect(c, 16, ground - 1, 21, ground, dark); rect(c, 27, ground - 1, 32, ground, dark)
    else:
        rect(c, 19, 30, 21, 35, dark); rect(c, 28, 30, 30, 34, dark)
    chain(c, [(20, 28), (12, 31), (6, 30), (2, 25)], 4, 1.2, body)
    head_y = 11 if not roar else 7
    chain(c, [(30, 24), (34, 18), (37, head_y + 4)], 4.4, 3.2, body)
    ellipse(c, 24, 27, 10.5, 7, body)
    ellipse(c, 39, head_y, 5.5, 4.4, body)
    poly(c, [(41, head_y - 3), (47, head_y + 0.5), (41, head_y + 3)], body)
    stamp(c, 33, head_y - 7, ['k...', '.k..', '.kk.', '..kk'])
    shade(c, body, dark, light)
    ellipse(c, 25, 31, 7, 2.6, belly)
    if roar:
        poly(c, [(40, head_y + 2), (47, head_y + 4), (41, head_y + 6)], body)
        for x in range(41, 47):
            c[head_y + 2][x] = 'k'
        for x in range(42, 47, 2):
            c[head_y + 1][x] = 'W'
    wing(c, wing_state, wcol, bone)
    feature(c, kind, head_y)
    outline(c)
    px(c, [(40, head_y - 1), (41, head_y - 1)], 'W' if kind == 'ombra' else 'k')
    if kind == 'ombra':
        px(c, [(40, head_y - 2), (41, head_y - 2)], 'W')
    if not roar:
        px(c, [(43, head_y + 1), (44, head_y + 1), (45, head_y + 1)], 'k')
    if roar == 2:
        breath(c, kind, head_y + 3)
    if dy:
        c = [[None] * 48] * max(0, dy) + c[:48 - dy] if dy > 0 else c[-dy:] + [[None] * 48] * (-dy)
        c = [list(r) for r in c]
    return c

def feature(c, kind, hy):
    if kind == 'fuoco':
        for x, y in ((3, 22), (16, 18), (21, 17), (26, 18)):
            stamp(c, x - 1, y - 3, ['.Y.', 'YRY', 'RRR'])
    elif kind == 'marea':
        for x in (15, 20, 25):
            poly(c, [(x - 2, 21), (x, 15), (x + 2.5, 21)], 'C')
        poly(c, [(1, 22), (4, 18), (5, 27), (0.5, 29)], 'C')
    elif kind == 'tempesta':
        for x, y in ((4, 22), (10, 26)):
            ellipse(c, x, y, 3.4, 2.2, 'W')
        stamp(c, 17, 13, ['..Y', '.Y.', 'YYY', '.Y.', 'Y..'])
    elif kind == 'pietra':
        for x in (14, 19, 24, 29):
            rect(c, x - 2, 19, x + 1, 21, 'P')
            c[19][x + 1] = 's'
        rect(c, 0, 23, 3, 26, 'P')
    elif kind == 'gelo':
        for x, h in ((15, 5), (20, 7), (25, 5), (30, 4)):
            poly(c, [(x - 1.5, 21), (x, 21 - h), (x + 1.5, 21)], 'W')
        poly(c, [(0.5, 26), (3, 20), (5, 26)], 'W')
    elif kind == 'bosco':
        stamp(c, 31, hy - 9, ['e.e..', '.ee.e', '..eee', '...ee'])
        for x, y in ((31, hy - 10), (34, hy - 9), (8, 27), (16, 20), (22, 19)):
            ellipse(c, x, y, 1.8, 1.4, 'L')
    elif kind == 'oro':
        for x, y in ((18, 24), (22, 22), (26, 24), (30, 22), (20, 28), (28, 27), (37, 16)):
            px(c, [(x, y)], 'W')
    elif kind == 'ombra':
        for x, y in ((6, 33), (12, 36), (3, 29), (30, 36)):
            px(c, [(x, y), (x + 1, y)], 'v')

BREATH = {'fuoco': ('Y', 'R', 'W'), 'marea': ('C', 'B', 'W'), 'tempesta': ('Y', 'W', 'Y'),
          'pietra': ('S', 's', 'P'), 'gelo': ('W', 'C', 'W'), 'bosco': ('L', 'G', 'L'),
          'oro': ('Y', 'W', 'y'), 'ombra': ('v', 'V', 'k')}

def breath(c, kind, y):
    a, b, w = BREATH[kind]
    if kind == 'tempesta':
        stamp(c, 42, y - 6, ['.Y..', 'Y...', 'YYY.', '..Y.', '.Y..', 'Y...'])
        return
    cone = ['....a', '..aba', '.abwb', 'awwba', '.abwb', '..aba', '....a']
    for dy, row in enumerate(cone):
        for dx, ch in enumerate(row):
            if ch != '.':
                xx, yy = 43 + dx, y - 3 + dy
                if 0 <= xx < 48 and 0 <= yy < 48 and c[yy][xx] is None or (0 <= xx < 48 and 0 <= yy < 48 and dx > 1):
                    c[yy][xx] = {'a': a, 'b': b, 'w': w}[ch]

ANIMS = {'vola': (4, 8, True), 'posato': (2, 2, True), 'ruggito': (3, 6, False)}

def frames(kind):
    return {
        'vola': [dragon(kind, 'up', dy=0), dragon(kind, 'mid', dy=1), dragon(kind, 'down', dy=2), dragon(kind, 'mid', dy=1)],
        'posato': [dragon(kind, 'fold', stand=True), dragon(kind, 'fold', stand=True, dy=1)],
        'ruggito': [dragon(kind, 'fold', stand=True), dragon(kind, 'up', stand=True, roar=1),
                    dragon(kind, 'up', stand=True, roar=2)],
    }
