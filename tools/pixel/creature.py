"""Creature di Myldroll: 32x32, rivolte a sinistra. Ogni funzione disegna la posa base."""
from sprites import canvas, ellipse, rect, px, stamp, shade, outline
from items import poly
from pxl import shift, squash, flash, gray, dither

def eye(c, x, y, glow=None):
    if glow:
        px(c, [(x, y), (x + 1, y)], glow)
        return
    rect(c, x, y, x + 1, y + 1, 'k')
    c[y][x] = 'W'

def legs(c, xs, y0, y1, col):
    for x in xs:
        rect(c, x, y0, x + 1, y1, col)

# ---------------- BOSCO ----------------
def cinghialino():
    c = canvas(32)
    legs(c, (11, 15, 21, 24), 24, 29, 'e')
    ellipse(c, 18, 21, 9, 6, 'o')
    ellipse(c, 9, 21, 5.5, 4.5, 'o')
    stamp(c, 10, 13, ['e..', 'ee.', 'eee'])
    stamp(c, 27, 16, ['.e', 'e.', '.e'])
    shade(c, 'o', 'e')
    rect(c, 3, 21, 5, 24, 'Q')
    for x in range(12, 26, 3):
        c[15][x] = 'e'
    outline(c)
    px(c, [(4, 22), (4, 23)], 'k')
    px(c, [(6, 25), (6, 26), (5, 26)], 'W')
    eye(c, 8, 19)
    return c

def vespa(c, x, y, s=1.0):
    ellipse(c, x + 5 * s, y, 5 * s, 3 * s, 'Y')
    for dx in (3, 5, 7):
        for yy in range(int(y - 3 * s), int(y + 3 * s) + 1):
            xx = int(x + dx * s)
            if 0 <= yy < 32 and 0 <= xx < 32 and c[yy][xx] == 'Y':
                c[yy][xx] = 'k'
    ellipse(c, x, y, 2.4 * s, 2.4 * s, 'Y')
    ellipse(c, x + 4 * s, y - 4 * s, 3 * s, 2 * s, 'C')
    xs = int(x + 10 * s)
    if xs + 1 < 32:
        px(c, [(xs, int(y)), (xs + 1, int(y))], 'k')

def vespe_giganti():
    c = canvas(32)
    vespa(c, 6, 11, 1.2)
    vespa(c, 14, 23, 1.0)
    outline(c)
    px(c, [(5, 10), (13, 22)], 'k')
    return c

def lupo_grigio():
    c = canvas(32)
    legs(c, (12, 15, 22, 25), 22, 29, 's')
    ellipse(c, 19, 19, 9, 5.5, 'S')
    stamp(c, 26, 10, ['...SS', '..SSS', '.SSS.', 'SSS..', 'SS...'])
    ellipse(c, 9, 15, 5, 4.2, 'S')
    poly(c, [(2, 16), (7, 13), (7, 19)], 'S')
    stamp(c, 8, 8, ['S..S', 'SS.SS', 'SSSSS'])
    shade(c, 'S', 's', 'P')
    outline(c)
    px(c, [(2, 16), (3, 16)], 'k')
    px(c, [(4, 18), (5, 18), (6, 18)], 'k')
    eye(c, 8, 14, 'Y')
    return c

def folletto():
    c = canvas(32)
    rect(c, 13, 24, 14, 29, 'g'); rect(c, 18, 24, 19, 29, 'g')
    ellipse(c, 16, 21, 5, 5, 'G')
    ellipse(c, 15, 14, 5.5, 5, 'P')
    poly(c, [(9, 13), (16, 2), (22, 13)], 'G')
    shade(c, 'G', 'g', 'L')
    shade(c, 'P', 'p')
    stamp(c, 5, 18, ['.L.', 'LLL', 'LgL', '.g.', '.g.'])
    outline(c)
    eye(c, 12, 14); eye(c, 17, 14)
    px(c, [(14, 18), (15, 18)], 'k')
    return c

def cervo_antico():
    c = canvas(32)
    legs(c, (11, 14, 23, 26), 22, 30, 'e')
    ellipse(c, 19, 19, 10, 6, 'o')
    poly(c, [(8, 18), (11, 10), (15, 12), (13, 20)], 'o')
    ellipse(c, 8, 10, 4.5, 3.5, 'o')
    poly(c, [(1.5, 11), (6, 8), (6, 13)], 'o')
    shade(c, 'o', 'e')
    for x, y in ((14, 14), (20, 14), (25, 15), (17, 16)):
        ellipse(c, x, y, 2, 1.4, 'G')
    stamp(c, 1, 0, ['P..P.....P..P', 'PP.P.....P.PP', '.PPP.P.P.PPP.', '..PP.P.P.PP..', '...PPP.PPP...', '....PP.PP....', '.....P.P.....'])
    shade(c, 'P', 'p')
    px(c, [(1, 0), (13, 0), (6, 2), (8, 2)], 'G')
    outline(c)
    eye(c, 6, 9)
    c[11][2] = 'k'
    return c

# ---------------- PALUDI ----------------
def ranocchione():
    c = canvas(32)
    ellipse(c, 16, 21, 12, 8, 'M')
    ellipse(c, 9, 13, 3.6, 3.6, 'M'); ellipse(c, 19, 13, 3.6, 3.6, 'M')
    stamp(c, 3, 26, ['MMMM.', 'MMMMM'])
    stamp(c, 24, 26, ['.MMMM', 'MMMMM'])
    shade(c, 'M', 'm', 'G')
    ellipse(c, 15, 25, 6, 3, 'L')
    for x, y in ((22, 17), (25, 20), (20, 21)):
        px(c, [(x, y), (x + 1, y)], 'm')
    outline(c)
    eye(c, 8, 12); eye(c, 18, 12)
    for x in range(5, 20):
        c[19 if 7 <= x <= 17 else 18][x] = 'k'
    return c

def sanguisuga(c, x, y, ln):
    ellipse(c, x + ln / 2, y, ln / 2, 2.4, 'm')
    for k in range(int(x + 2), int(x + ln - 1), 2):
        if 0 <= y - 1 < 32 and c[int(y) - 1][k] == 'm':
            c[int(y) - 1][k] = 'M'
    px(c, [(int(x), int(y)), (int(x) + 1, int(y))], 'r')

def sanguisughe():
    c = canvas(32)
    sanguisuga(c, 4, 10, 14)
    sanguisuga(c, 10, 18, 16)
    sanguisuga(c, 3, 26, 12)
    outline(c)
    return c

def fuoco_fatuo():
    c = canvas(32)
    ellipse(c, 15, 29, 7, 1.5, 'm')
    ellipse(c, 15, 16, 7, 7.5, 'A')
    poly(c, [(9, 13), (12, 3), (14, 9), (17, 1), (19, 9), (22, 5), (21.5, 14)], 'A')
    ellipse(c, 15, 17, 4.5, 5, 'C')
    ellipse(c, 15, 18, 2.4, 3, 'W')
    shade(c, 'A', 'a')
    outline(c, 'b')
    eye(c, 12, 15); eye(c, 17, 15)
    px(c, [(6, 24), (24, 8), (25, 22)], 'C')
    return c

def coccodrillo():
    c = canvas(32)
    legs(c, (9, 13, 20, 24), 24, 28, 'm')
    poly(c, [(1.5, 21), (6, 17), (20, 15.5), (30.5, 19), (24, 24), (4, 24)], 'M')
    poly(c, [(1.5, 21), (12, 21.5), (4, 24.5)], 'M')
    shade(c, 'M', 'm', 'G')
    for x in range(8, 28, 3):
        c[16 if x < 20 else 17][x] = 'm'
    outline(c)
    for x in range(2, 11, 2):
        c[22][x] = 'W'
    for x in range(2, 12):
        c[21][x] = 'k'
    ellipse(c, 9, 16, 1.6, 1.4, 'M')
    eye(c, 8, 16, 'Y')
    return c

def strega_della_nebbia():
    c = canvas(32)
    poly(c, [(6, 31), (12, 12), (22, 12), (28, 31)], 'm')
    shade(c, 'm', 'k', 'M')
    ellipse(c, 16, 11, 4.5, 4.5, 'A')
    poly(c, [(4, 7.5), (28, 7.5), (22, 5.5), (19, -1), (13, 5.5)], 'V')
    shade(c, 'V', 'v')
    poly(c, [(10, 11), (12, 12.5), (12, 13.5)], 'A')
    rect(c, 3, 10, 4, 30, 'e')
    ellipse(c, 3.5, 8.5, 2.2, 2.2, 'C')
    for y, x0, x1 in ((27, 2, 9), (29, 0, 12), (28, 24, 31), (30, 20, 31)):
        rect(c, x0, y, x1, y, 'C')
    outline(c)
    eye(c, 13, 10, 'Y'); eye(c, 17, 10, 'Y')
    px(c, [(14, 14), (15, 14), (16, 14)], 'k')
    c[8][3] = 'W'
    return c

# ---------------- GOLE ----------------
def pipistrello(c, x, y):
    poly(c, [(x - 7, y - 3), (x - 3, y - 1), (x, y - 2), (x + 3, y - 1), (x + 7, y - 3), (x + 5, y + 2), (x + 2, y + 1), (x, y + 3), (x - 2, y + 1), (x - 5, y + 2)], 'o')
    ellipse(c, x, y, 2.4, 3, 'e')
    px(c, [(x - 2, y - 3), (x + 1, y - 3)], 'e')

def pipistrelli():
    c = canvas(32)
    pipistrello(c, 10, 9)
    pipistrello(c, 21, 17)
    pipistrello(c, 9, 25)
    outline(c)
    for x, y in ((10, 9), (21, 17), (9, 25)):
        px(c, [(x - 1, y - 1)], 'R')
    return c

def golem_di_sasso():
    c = canvas(32)
    rect(c, 10, 25, 13, 30, 'S'); rect(c, 18, 25, 21, 30, 'S')
    poly(c, [(8, 26), (7, 14), (12, 10), (21, 10), (25, 15), (24, 26)], 'S')
    rect(c, 3, 15, 7, 25, 'S'); rect(c, 25, 15, 28, 24, 'S')
    rect(c, 11, 4, 19, 11, 'S')
    shade(c, 'S', 's', 'P')
    px(c, [(14, 17), (15, 18), (15, 19), (20, 22), (21, 21)], 's')
    stamp(c, 15, 2, ['.G.', 'GLG'])
    outline(c)
    eye(c, 12, 7, 'Y'); eye(c, 16, 7, 'Y')
    return c

def grifone():
    c = canvas(32)
    legs(c, (12, 15, 22, 25), 23, 29, 't')
    ellipse(c, 19, 20, 9, 5.5, 'T')
    poly(c, [(15, 17), (20, 4), (26, 3), (24, 10), (28, 9), (23, 17)], 'O')
    stamp(c, 27, 17, ['.t', 't.', 't.', '.t'])
    ellipse(c, 9, 13, 5, 4.6, 'W')
    poly(c, [(5, 18), (11, 15), (12, 20)], 'W')
    poly(c, [(1.5, 14), (5, 12), (5, 16)], 'Y')
    shade(c, 'T', 't')
    shade(c, 'O', 'o', 'y')
    shade(c, 'W', 'P')
    outline(c)
    eye(c, 7, 11)
    c[16][2] = 'K'
    return c

def caprone_rupestre():
    c = canvas(32)
    poly(c, [(5, 31), (8, 27), (24, 27), (28, 31)], 'S')
    shade(c, 'S', 's')
    legs(c, (12, 15, 21, 24), 21, 27, 't')
    ellipse(c, 18, 18, 8.5, 5, 'P')
    ellipse(c, 8, 13, 4, 3.6, 'P')
    poly(c, [(2.5, 15), (6, 12), (6, 17)], 'P')
    poly(c, [(5, 17), (7, 17), (6, 21)], 'p')
    shade(c, 'P', 'p')
    stamp(c, 7, 4, ['.eeee.', 'ee..ee', 'e..e.e', '.e..ee', '..eee.'])
    outline(c)
    eye(c, 7, 12)
    return c

def viverna():
    c = canvas(32)
    poly(c, [(13, 14), (18, 1), (30.5, 2), (27, 8), (30, 11), (24, 15)], 'O')
    for x, y in ((21, 4), (24, 7), (27, 9)):
        c[y][x] = 'o'
    ellipse(c, 19, 20, 7, 6, 't')
    poly(c, [(22, 23), (31, 26), (31, 30), (25, 27)], 't')
    poly(c, [(8, 15), (12, 9), (16, 16), (14, 20)], 't')
    ellipse(c, 8, 9, 4.5, 3.6, 't')
    poly(c, [(1, 11), (5, 8), (6, 12.5)], 't')
    legs(c, (15, 21), 24, 30, 'o')
    shade(c, 't', 'o', 'T')
    shade(c, 'O', 'o', 'y')
    stamp(c, 9, 4, ['O.O', 'OOO'])
    outline(c)
    px(c, [(2, 11), (3, 11), (4, 11)], 'k')
    px(c, [(2, 12), (4, 12)], 'W')
    eye(c, 7, 8, 'R')
    return c

# ---------------- CASCATE ----------------
def granchio_di_cristallo():
    c = canvas(32)
    for x in (9, 12, 20, 23):
        px(c, [(x, 24), (x - 1, 25), (x - 1, 26), (x - 2, 27)] if x < 16 else [(x, 24), (x + 1, 25), (x + 1, 26), (x + 2, 27)], 'b')
    ellipse(c, 16, 20, 9, 5.5, 'B')
    ellipse(c, 4.5, 14, 3.6, 3, 'B'); ellipse(c, 27.5, 14, 3.6, 3, 'B')
    rect(c, 6, 15, 8, 18, 'B'); rect(c, 24, 15, 26, 18, 'B')
    shade(c, 'B', 'b', 'C')
    for x, h in ((11, 4), (15, 6), (19, 5), (22, 3)):
        poly(c, [(x - 1.5, 16), (x, 16 - h), (x + 1.5, 16)], 'C')
        c[16 - h + 1][x] = 'W'
    outline(c)
    px(c, [(3, 14), (2, 13)], 'K')
    eye(c, 11, 18); eye(c, 17, 18)
    return c

def serpe_d_acqua():
    c = canvas(32)
    pts = [(27, 27), (22, 25), (15, 27), (9, 24), (11, 18), (18, 16), (20, 11), (14, 7)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        for k in range(11):
            ellipse(c, x0 + (x1 - x0) * k / 10, y0 + (y1 - y0) * k / 10, 2.6, 2.6, 'B')
    ellipse(c, 9, 7, 4.5, 3.4, 'B')
    poly(c, [(15, 9), (19, 4), (19, 10)], 'C')
    shade(c, 'B', 'b', 'C')
    outline(c)
    px(c, [(3, 9), (2, 9), (1, 8), (1, 10)], 'R')
    eye(c, 7, 6, 'Y')
    return c

def ondina():
    c = canvas(32)
    poly(c, [(9, 31), (11, 18), (21, 18), (24, 31)], 'B')
    ellipse(c, 16, 18, 4, 4, 'C')
    ellipse(c, 15, 11, 4.5, 4.5, 'C')
    poly(c, [(14, 6), (23, 6), (27, 18), (22, 14), (19, 10)], 'b')
    rect(c, 8, 17, 10, 18, 'C')
    shade(c, 'C', 'B', 'W')
    shade(c, 'B', 'b', 'C')
    for x in range(4, 30, 4):
        px(c, [(x, 29), (x + 1, 28), (x + 2, 29)], 'W')
    outline(c)
    eye(c, 12, 10); eye(c, 16, 10)
    px(c, [(14, 14)], 'k')
    return c

def anguilla_abissale():
    c = canvas(32)
    pts = [(29, 10), (24, 15), (20, 22), (15, 18), (10, 17)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        for k in range(11):
            ellipse(c, x0 + (x1 - x0) * k / 10, y0 + (y1 - y0) * k / 10, 2.8, 2.8, 'b')
    ellipse(c, 8, 17, 6, 4.6, 'b')
    shade(c, 'b', 'k', 'B')
    outline(c)
    poly(c, [(2, 16), (9, 17.5), (2, 20)], 'k')
    for x in range(3, 9, 2):
        c[17][x] = 'W'; c[19][x + 1] = 'W'
    for x, y in ((14, 18), (19, 21), (23, 16), (27, 12)):
        c[y][x] = 'Y'
    eye(c, 8, 14, 'Y')
    px(c, [(4, 11), (5, 10)], 'Y')
    return c

def leviatano():
    c = canvas(32)
    for cx_, cy_ in ((26, 22), (20, 27)):
        ellipse(c, cx_, cy_, 5, 4, 'b')
    poly(c, [(9, 30), (11, 12), (17, 12), (21, 30)], 'b')
    ellipse(c, 11, 10, 8, 6.5, 'b')
    poly(c, [(1, 11), (8, 7), (8, 15)], 'b')
    poly(c, [(14, 4), (20, 0.5), (21, 7)], 'B')
    poly(c, [(18, 10), (25, 7), (22, 14)], 'B')
    shade(c, 'b', 'k', 'B')
    poly(c, [(2, 12), (10, 12), (4, 16)], 'k')
    for x in range(2, 10, 2):
        c[12][x] = 'W'
    for x in range(0, 32):
        for y in (29, 30, 31):
            if c[y][x] is None:
                c[y][x] = 'C' if (x + y) % 3 else 'W'
    outline(c)
    eye(c, 9, 7, 'Y')
    return c

# ---------------- ROVINE ----------------
def automa_rotto():
    c = canvas(32)
    rect(c, 11, 24, 13, 30, 'u'); rect(c, 18, 24, 20, 30, 'u')
    rect(c, 9, 12, 22, 24, 'U')
    rect(c, 11, 4, 20, 11, 'U')
    rect(c, 5, 13, 8, 15, 'u'); rect(c, 4, 15, 6, 21, 'u')
    shade(c, 'U', 'u', 'P')
    ellipse(c, 15.5, 18, 3, 3, 'O')
    ellipse(c, 15.5, 18, 1.2, 1.2, 'o')
    stamp(c, 23, 14, ['.e.', 'e.e', '.e.', 'e.e', '.e.'])
    outline(c)
    eye(c, 13, 7, 'Y')
    px(c, [(17, 7), (18, 8)], 'k')
    px(c, [(20, 2), (21, 1), (19, 1)], 'Y')
    return c

def guardiano_di_pietra():
    c = canvas(32)
    rect(c, 13, 24, 16, 30, 'U'); rect(c, 19, 24, 22, 30, 'U')
    rect(c, 12, 11, 23, 24, 'U')
    ellipse(c, 17.5, 7, 4.5, 4.5, 'U')
    shade(c, 'U', 'u', 'P')
    poly(c, [(3, 11), (11, 11), (11, 22), (7, 26), (3, 22)], 'S')
    shade(c, 'S', 's', 'P')
    rect(c, 25, 2, 26, 30, 'e')
    poly(c, [(24, 4), (25.5, -1), (27, 4)], 'S')
    outline(c)
    stamp(c, 6, 15, ['.B.', 'BBB', '.B.', '.B.'])
    eye(c, 15, 6, 'B'); eye(c, 19, 6, 'B')
    px(c, [(15, 17), (16, 18), (20, 15)], 'B')
    return c

def spettro():
    c = canvas(32)
    ellipse(c, 14, 13, 9, 9, 'W')
    poly(c, [(5, 13), (23, 13), (25, 26), (21, 22), (17, 27), (13, 22), (9, 27), (6, 22)], 'W')
    poly(c, [(3, 19), (7, 15), (8, 19)], 'W')
    shade(c, 'W', 'C')
    outline(c, 'V')
    ellipse(c, 10, 11, 1.6, 2.4, 'k'); ellipse(c, 16, 11, 1.6, 2.4, 'k')
    ellipse(c, 12.5, 17, 1.8, 1.4, 'k')
    for y in range(30):
        for x in range(32):
            if c[y][x] == 'W' and y > 20 and (x + y) % 2 == 0:
                c[y][x] = None
    return c

def ingranaggio(c, x, y, r, col):
    ellipse(c, x, y, r, r, col)
    for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
        rect(c, int(x + dx * r) - (0 if dx else 1), int(y + dy * r) - (0 if dy else 1), int(x + dx * r) + (0 if dx else 0), int(y + dy * r) + (0 if dy else 0), col)
    ellipse(c, x, y, r * 0.4, r * 0.4, None)

def sciame_di_ruggine():
    c = canvas(32)
    for x, y, r in ((9, 10, 4), (21, 9, 3), (15, 19, 5), (7, 25, 3), (25, 23, 3.4)):
        ingranaggio(c, x, y, r, 'O')
    shade(c, 'O', 'o')
    outline(c)
    for x, y in ((3, 16), (27, 15), (12, 4), (20, 29), (28, 4)):
        px(c, [(x, y)], 'o')
    eye(c, 13, 18, 'Y'); eye(c, 17, 18, 'Y')
    return c

def colosso_addormentato():
    c = canvas(32)
    poly(c, [(0.5, 31), (3, 22), (10, 18), (22, 18), (29, 22), (31.5, 31)], 'U')
    rect(c, 8, 4, 24, 20, 'U')
    rect(c, 6, 8, 8, 14, 'U'); rect(c, 24, 8, 26, 14, 'U')
    shade(c, 'U', 'u', 'P')
    for x, y, r in ((10, 5, 2.6), (22, 4, 2), (5, 24, 2.4), (27, 25, 2.2), (16, 2.5, 1.8)):
        ellipse(c, x, y, r, r * 0.8, 'G')
    shade(c, 'G', 'g', 'L')
    outline(c)
    px(c, [(11, 11), (12, 12), (13, 12), (14, 11)], 'k')
    px(c, [(18, 11), (19, 12), (20, 12), (21, 11)], 'k')
    px(c, [(14, 16), (15, 16), (16, 16), (17, 16)], 'u')
    stamp(c, 14, 22, ['.B.B.', 'BBBBB', '.B.B.', '..B..'])
    return c

CREATURE = {
    'bosco': ['cinghialino', 'vespeGiganti', 'lupoGrigio', 'folletto', 'cervoAntico'],
    'paludi': ['ranocchione', 'sanguisughe', 'fuocoFatuo', 'coccodrillo', 'stregaDellaNebbia'],
    'gole': ['pipistrelli', 'golemDiSasso', 'grifone', 'caproneRupestre', 'viverna'],
    'cascate': ['granchioDiCristallo', 'serpeDAcqua', 'ondina', 'anguillaAbissale', 'leviatano'],
    'rovine': ['automaRotto', 'guardianoDiPietra', 'spettro', 'sciameDiRuggine', 'colossoAddormentato'],
}

# pose: fermo 2, attacco 3, colpita 2, sconfitta 3
ANIMS = {
    'fermo': (2, 2, True), 'attacco': (3, 8, False), 'colpita': (2, 8, False), 'sconfitta': (3, 5, False),
}

def frames(base):
    return {
        'fermo': [base, squash(base)],
        'attacco': [shift(base, 2, 0), shift(base, -3, -1), shift(base, -1, 0)],
        'colpita': [flash(shift(base, 2, 0)), shift(base, 1, 0)],
        'sconfitta': [squash(base), gray(squash(squash(base))), dither(gray(squash(squash(base))), 3)],
    }
