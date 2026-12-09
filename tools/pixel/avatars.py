"""Avatar 32x32 di Myldroll: corpo + faccia separata, cosi' le animazioni cambiano solo espressione e posa."""
from sprites import canvas, ellipse, rect, px, stamp, shade, outline, PAL

# ---------- facce ----------
def draw_face(c, f, mode):
    ex, ey, gap = f['eyes']
    owl = f.get('owl')
    for x in (ex, ex + gap):
        if owl:
            ellipse(c, x + 1, ey + 1.5, 2.6, 2.6, 'W')
            if mode == 'happy':
                px(c, [(x, ey + 1), (x + 1, ey + 1), (x - 1, ey + 2), (x + 2, ey + 2)], 'k')
            elif mode == 'sad':
                rect(c, x, ey + 2, x + 1, ey + 2, 'k')
            else:
                rect(c, x, ey + 1, x + 1, ey + 2, 'k')
            continue
        if mode == 'happy':
            px(c, [(x, ey + 1), (x + 1, ey + 1), (x - 1, ey + 2), (x + 2, ey + 2)], 'k')
        elif mode == 'sad':
            rect(c, x, ey + 1, x + 1, ey + 2, 'k')
            c[ey + 1][x if x == ex else x + 1] = 'W'
        else:
            rect(c, x, ey, x + 1, ey + 2, 'k')
            c[ey][x] = 'W'
    if mode == 'sad':                                   # sopracciglia tristi
        px(c, [(ex + 1, ey - 1), (ex + gap, ey - 1)], 'k')
    mx, my = f['mouth']
    if mode == 'happy':
        px(c, [(mx - 1, my - 1), (mx, my), (mx + 1, my), (mx + 2, my - 1)], 'k')
    elif mode == 'sad':
        px(c, [(mx - 1, my + 1), (mx, my), (mx + 1, my), (mx + 2, my + 1)], 'k')
    else:
        px(c, [(mx, my), (mx + 1, my)], 'k')
    if mode != 'sad':
        px(c, f.get('cheeks', []), 'Q')

# ---------- corpi ----------
def draghetto():
    c = canvas(32)
    stamp(c, 1, 7, ['O.......', 'OO......', 'OyO.....', 'OyyO....', 'OyyyOO..', '.OyyyyO.', '..OOyyO.', '....OOO.'])
    stamp(c, 23, 7, ['.......O', '......OO', '.....OyO', '....OyyO', '..OOyyyO', '.OyyyyO.', '.OyyOO..', '.OOO....'])
    ellipse(c, 16, 15, 9, 9, 'O')
    stamp(c, 10, 5, ['Y.', 'YY', '.Y'])
    stamp(c, 20, 5, ['.Y', 'YY', 'Y.'])
    stamp(c, 14, 4, ['.Y..', 'YYY.', 'YYYY'])
    shade(c, 'O', 'o')
    shell = canvas(32)
    ellipse(shell, 16, 25, 11, 6.5, 'P')
    for x in range(32):
        top = 21 if (x // 2) % 2 == 0 else 23
        for y in range(top):
            shell[y][x] = None
    shade(shell, 'P', 'p')
    for y in range(32):
        for x in range(32):
            if shell[y][x]:
                c[y][x] = shell[y][x]
    px(c, [(10, 26), (11, 27), (11, 28), (21, 25), (22, 26)], 'e')
    outline(c)
    for x in range(5, 28):
        for y in range(19, 26):
            if c[y][x] == 'P' and c[y - 1][x] not in ('P', 'p'):
                if c[y - 1][x] is not None:
                    c[y - 1][x] = 'K'
                break
    px(c, [(14, 15), (17, 15)], 'o')
    return c, {'eyes': (12, 11, 6), 'mouth': (15, 17), 'cheeks': [(10, 15), (22, 15)]}

def slime():
    c = canvas(32)
    ellipse(c, 16, 20, 12, 10, 'G')
    rect(c, 4, 22, 27, 28, 'G')
    for x in range(4, 28):
        if x % 5 == 0:
            c[28][x] = None
    rect(c, 3, 29, 28, 31, None)
    shade(c, 'G', 'g', 'L')
    px(c, [(9, 13), (10, 12), (11, 12), (9, 14)], 'W')
    stamp(c, 14, 4, ['.W.W.', 'WWYWW', '.WYW.', '..g..', '..g..', '..g..'])
    outline(c)
    return c, {'eyes': (12, 18, 6), 'mouth': (15, 23), 'cheeks': [(9, 22), (23, 22)]}

def fungotto():
    c = canvas(32)
    ellipse(c, 16, 22, 7, 8, 'P')
    rect(c, 10, 29, 13, 30, 'P'); rect(c, 18, 29, 21, 30, 'P')
    shade(c, 'P', 'p')
    cap = canvas(32)
    ellipse(cap, 16, 13, 13, 9, 'R')
    rect(cap, 2, 15, 30, 31, None)
    for y in range(32):
        for x in range(32):
            if cap[y][x]:
                c[y][x] = cap[y][x]
    rect(c, 5, 15, 26, 15, 'r')
    shade(c, 'R', 'r')
    for cx, cy, r in ((10, 10, 1.6), (17, 7, 2.0), (23, 11, 1.6), (14, 12, 1.2)):
        ellipse(c, cx, cy, r, r, 'W')
    outline(c)
    return c, {'eyes': (12, 19, 6), 'mouth': (15, 24), 'cheeks': [(11, 23), (21, 23)]}

def gufetto():
    c = canvas(32)
    ellipse(c, 16, 18, 11, 11, 'V')
    stamp(c, 6, 5, ['V...', 'VV..', 'VVV.', 'VVVV'])       # ciuffi
    stamp(c, 22, 5, ['...V', '..VV', '.VVV', 'VVVV'])
    shade(c, 'V', 'v')
    stamp(c, 4, 16, ['.v', 'vv', 'vv', 'vv', 'vv', '.v'])    # ali
    stamp(c, 26, 16, ['v.', 'vv', 'vv', 'vv', 'vv', 'v.'])
    ellipse(c, 16, 22, 6, 6, 'P')                             # pancia
    shade(c, 'P', 'p')
    stamp(c, 14, 20, ['.B..', 'BBB.', '.B.B', '..B.'])         # runa
    rect(c, 12, 29, 13, 30, 'Y'); rect(c, 18, 29, 19, 30, 'Y')  # zampette
    outline(c)
    stamp(c, 15, 15, ['YY', 'Y.'])                              # becco
    return c, {'eyes': (11, 11, 8), 'mouth': (15, 17), 'owl': True, 'cheeks': []}

def sassolino():
    c = canvas(32)
    ellipse(c, 16, 18, 11, 10, 'S')
    rect(c, 6, 18, 25, 25, 'S')
    rect(c, 3, 17, 5, 21, 'S'); rect(c, 26, 17, 28, 21, 'S')   # braccia
    rect(c, 9, 26, 13, 29, 'S'); rect(c, 18, 26, 22, 29, 'S')  # piedi
    shade(c, 'S', 's', 'P')
    px(c, [(9, 13), (10, 14), (10, 15), (22, 21), (23, 22), (21, 22)], 's')   # crepe
    stamp(c, 13, 5, ['..G.G.', 'G.GLG.', 'GLGGLG', '.GGGG.'])  # ciuffo d'erba
    outline(c)
    return c, {'eyes': (12, 15, 6), 'mouth': (15, 21), 'cheeks': [(10, 19), (22, 19)]}

def goccia():
    c = canvas(32)
    ellipse(c, 16, 20, 10, 9.5, 'B')
    for y in range(4, 14):
        half = (y - 3) * 0.75
        for x in range(32):
            if abs(x + 0.5 - 16) <= half:
                c[y][x] = 'B'
    shade(c, 'B', 'b', 'C')
    px(c, [(10, 15), (10, 16), (11, 14), (12, 13), (10, 17)], 'W')
    outline(c)
    return c, {'eyes': (12, 18, 6), 'mouth': (15, 23), 'cheeks': [(10, 22), (22, 22)]}

def micio():
    c = canvas(32)
    ellipse(c, 16, 20, 9, 8.5, 'p')                 # testa/corpo
    stamp(c, 7, 8, ['p....', 'pp...', 'pQp..', 'pQQp.', 'ppppp'])     # orecchio sx
    stamp(c, 20, 8, ['....p', '...pp', '..pQp', '.pQQp', 'ppppp'])    # orecchio dx
    stamp(c, 24, 20, ['..pp', '...p', '..pp', '.pp.', 'pp..'])         # coda
    rect(c, 11, 28, 13, 29, 'p'); rect(c, 19, 28, 21, 29, 'p')
    shade(c, 'p', 'e')
    stamp(c, 11, 2, ['....E....', '...EEb...', '...EYE...', '..EEEEE..', '.EEYEEEE.', 'bbbbbbbbb'])  # cappello tra le orecchie
    outline(c)
    px(c, [(5, 20), (6, 20), (7, 20), (5, 22), (6, 22), (25, 20), (26, 20), (27, 20), (26, 22), (27, 22)], 'K')  # baffi
    return c, {'eyes': (12, 16, 6), 'mouth': (15, 21), 'cheeks': [(10, 20), (22, 20)]}

def lucciolina(glow=False):
    c = canvas(32)
    ellipse(c, 8, 11, 6, 4.5, 'C'); ellipse(c, 24, 11, 6, 4.5, 'C')   # ali
    ellipse(c, 9, 17, 4, 3, 'C'); ellipse(c, 23, 17, 4, 3, 'C')       # ali piccole
    shade(c, 'C', 'B')
    ellipse(c, 16, 26, 4.5, 3.5, 'W' if glow else 'Y')             # coda luminosa
    ellipse(c, 16, 17, 8, 8, 'y')                                    # corpo
    shade(c, 'y', 'Y')
    px(c, [(12, 5), (13, 6), (14, 7), (20, 5), (19, 6), (18, 7)], 'K')  # antenne
    px(c, [(11, 4), (21, 4)], 'Y')
    outline(c)
    return c, {'eyes': (12, 15, 6), 'mouth': (15, 20), 'cheeks': [(10, 19), (22, 19)]}

AVATARS = {
    'draghetto': draghetto, 'slime': slime, 'fungotto': fungotto, 'gufetto': gufetto,
    'sassolino': sassolino, 'goccia': goccia, 'micio': micio, 'lucciolina': lucciolina,
}

# ---------- pose ----------
def shift(c, dx=0, dy=0):
    n = len(c); o = canvas(n)
    for y in range(n):
        for x in range(n):
            if c[y][x] and 0 <= x + dx < n and 0 <= y + dy < n:
                o[y + dy][x + dx] = c[y][x]
    return o

def squash(c, row=16):
    """Toglie una riga a meta' e abbassa la parte sopra: effetto respiro/schiacciato."""
    n = len(c)
    o = [r[:] for r in c]
    for y in range(row, 0, -1):
        o[y] = c[y - 1][:]
    o[0] = [None] * n
    return o

def lean(c, dx, row=16):
    n = len(c)
    o = [r[:] for r in c]
    for y in range(row):
        o[y] = [None] * n
        for x in range(n):
            if c[y][x] and 0 <= x + dx < n:
                o[y][x + dx] = c[y][x]
    return o

def frame(name, mode='normal', dy=0, sq=False, ln=0, glow=False, tear=False):
    fn = AVATARS[name]
    c, f = fn(glow) if name == 'lucciolina' else fn()
    draw_face(c, f, mode)
    if tear:
        ex, ey, gap = f['eyes']
        px(c, [(ex + gap + 1, ey + 3), (ex + gap + 1, ey + 4)], 'C')
    if sq:
        c = squash(c)
    if ln:
        c = lean(c, ln)
    if dy:
        c = shift(c, 0, dy)
    return c

ANIMS = {
    'fermo':   [dict(), dict(sq=True, glow=True)],
    'cammina': [dict(dy=-1, ln=-1), dict(), dict(dy=-1, ln=1), dict()],
    'felice':  [dict(mode='happy', dy=-2), dict(mode='happy', sq=True)],
    'triste':  [dict(mode='sad', sq=True), dict(mode='sad', sq=True, tear=True)],
}
FPS = {'fermo': 2, 'cammina': 6, 'felice': 4, 'triste': 2}
