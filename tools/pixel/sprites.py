from PIL import Image
import os

PAL = {
    'K': (74, 58, 42), 'k': (46, 36, 25), 'W': (255, 248, 232),
    'P': (243, 230, 200), 'p': (210, 176, 122), 'e': (138, 106, 66),
    'G': (110, 155, 90), 'g': (79, 122, 64), 'L': (156, 194, 126),
    'O': (185, 120, 74), 'o': (142, 87, 51), 'Y': (226, 179, 60), 'y': (243, 210, 122),
    'B': (95, 163, 184), 'b': (62, 127, 150), 'C': (159, 208, 222),
    'V': (142, 125, 176), 'v': (106, 90, 142),
    'R': (200, 85, 61), 'r': (154, 59, 40), 'F': (124, 184, 96),
    'S': (154, 143, 128), 's': (111, 102, 89), 'Q': (232, 160, 138), 'E': (108, 143, 212),
}

def canvas(n):
    return [[None] * n for _ in range(n)]

def ellipse(c, cx, cy, rx, ry, col):
    n = len(c)
    for y in range(n):
        for x in range(n):
            if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                c[y][x] = col

def rect(c, x0, y0, x1, y1, col):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            c[y][x] = col

def px(c, pts, col):
    for x, y in pts:
        c[y][x] = col

def stamp(c, x0, y0, rows):
    for dy, row in enumerate(rows):
        for dx, ch in enumerate(row):
            if ch != '.':
                c[y0 + dy][x0 + dx] = ch

def shade(c, base, dark, light=None):
    n = len(c)
    src = [r[:] for r in c]
    def same(x, y):
        return 0 <= x < n and 0 <= y < n and src[y][x] == base
    for y in range(n):
        for x in range(n):
            if src[y][x] != base:
                continue
            if not same(x + 1, y + 1) or not same(x, y + 2):
                c[y][x] = dark
            elif light and not same(x - 1, y - 1):
                c[y][x] = light

def outline(c, col='K'):
    n = len(c)
    src = [r[:] for r in c]
    for y in range(n):
        for x in range(n):
            if src[y][x] is not None:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, yy = x + dx, y + dy
                if 0 <= xx < n and 0 <= yy < n and src[yy][xx] is not None:
                    c[y][x] = col
                    break

def eyes(c, x, y, gap):
    for ex in (x, x + gap):
        rect(c, ex, y, ex + 1, y + 2, 'k')
        c[y][ex] = 'W'

def save(c, name, folder):
    n = len(c)
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    for y in range(n):
        for x in range(n):
            if c[y][x]:
                img.putpixel((x, y), PAL[c[y][x]] + (255,))
    img.save(os.path.join(folder, name + '.png'))
    return img

# ---------- AVATAR 32x32 ----------
def draghetto():
    c = canvas(32)
    stamp(c, 1, 7, ['V.......', 'VV......', 'VvV.....', 'VvvV....', 'VvvvVV..', '.VvvvvV.', '..VVvvV.', '....VVV.'])   # ala sx
    stamp(c, 23, 7, ['.......V', '......VV', '.....VvV', '....VvvV', '..VVvvvV', '.VvvvvV.', '.VvvVV..', '.VVV....'])  # ala dx
    for y in range(32):
        for x in range(32):
            if c[y][x] == 'V': c[y][x] = 'O'
            elif c[y][x] == 'v': c[y][x] = 'y'
    ellipse(c, 16, 15, 9, 9, 'O')                 # testa/corpo
    stamp(c, 10, 5, ['Y.', 'YY', '.Y'])            # cornetto sx
    stamp(c, 20, 5, ['.Y', 'YY', 'Y.'])            # cornetto dx
    stamp(c, 14, 4, ['.Y..', 'YYY.', 'YYYY'])       # cresta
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
    px(c, [(10, 26), (11, 27), (11, 28), (21, 25), (22, 26)], 'e')  # crepe
    outline(c)
    for x in range(5, 28):                         # linea scura sul bordo del guscio
        for y in range(19, 26):
            if c[y][x] == 'P' and c[y - 1][x] not in ('P', 'p'):
                c[y - 1][x] = 'K' if c[y - 1][x] is not None else c[y - 1][x]
                break
    eyes(c, 12, 11, 6)
    px(c, [(14, 15), (17, 15)], 'o')              # narici
    px(c, [(15, 17), (16, 17)], 'k')              # bocca
    px(c, [(10, 15), (22, 15)], 'Q')              # guance
    return c

def slime():
    c = canvas(32)
    ellipse(c, 16, 20, 12, 10, 'G')
    rect(c, 4, 22, 27, 28, 'G')
    for x in range(4, 28):                          # base ondulata
        if x % 5 == 0:
            c[28][x] = None
    rect(c, 3, 29, 28, 31, None)
    shade(c, 'G', 'g', 'L')
    px(c, [(9, 13), (10, 12), (11, 12), (9, 14)], 'W')   # riflesso
    stamp(c, 14, 4, ['.W.W.', 'WWYWW', '.WYW.', '..g..', '..g..', '..g..'])  # fiore
    outline(c)
    eyes(c, 12, 18, 6)
    px(c, [(15, 23), (16, 23), (14, 22), (17, 22)], 'k')  # sorriso
    px(c, [(9, 22), (23, 22)], 'Q')
    return c

def fungotto():
    c = canvas(32)
    ellipse(c, 16, 22, 7, 8, 'P')                 # gambo/viso
    rect(c, 10, 29, 13, 30, 'P'); rect(c, 18, 29, 21, 30, 'P')  # piedini
    shade(c, 'P', 'p')
    cap = canvas(32)
    ellipse(cap, 16, 13, 13, 9, 'R')
    rect(cap, 2, 15, 30, 31, None)
    for y in range(32):
        for x in range(32):
            if cap[y][x]:
                c[y][x] = cap[y][x]
    rect(c, 5, 15, 26, 15, 'r')                   # bordo del cappello
    shade(c, 'R', 'r', None)
    for cx, cy, r in ((10, 10, 1.6), (17, 7, 2.0), (23, 11, 1.6), (14, 12, 1.2)):
        ellipse(c, cx, cy, r, r, 'W')             # pois
    outline(c)
    eyes(c, 12, 19, 6)
    px(c, [(15, 24), (16, 24)], 'k')
    px(c, [(11, 23), (21, 23)], 'Q')
    return c

# ---------- CASELLE 16x16 ----------
ICONS = {
    'fortuna': ['.WW.WW.', 'WyyWyyW', 'WyyyyyW', '.WyyyW.', 'WyyyyyW', 'WyyWyyW', '.WW.WW.'],
    'sfortuna': ['.WWWWW.', 'WWWWWWW', 'WkkWkkW', 'WkkWkkW', 'WWWkWWW', '.WWWWW.', '.W.W.W.'],
    'evento': ['.WWWWW.', 'WW...WW', '.....WW', '...WWW.', '...WW..', '.......', '...WW..'],
    'negozio': ['..kkk..', '...k...', '.WWWWW.', 'WWYYYWW', 'WWYWWWW', 'WWYYYWW', '.WWWWW.'],
    'creatura': ['W.W.W..', 'W.W.W..', 'W.W.W..', '.W.W.W.', '.W.W.W.', '..W.W.W', '..W.W.W'],
    'santuario': ['...W...', '..WYW..', '..WYW..', '.WYyYW.', 'WYyyyYW', 'WYyyyYW', '.WWWWW.'],
    'normale': [],
}
TILE_COL = {'normale': ('p', 'e'), 'fortuna': ('F', 'g'), 'sfortuna': ('R', 'r'),
            'evento': ('E', 'b'), 'negozio': ('O', 'o'), 'creatura': ('V', 'v'),
            'santuario': ('B', 'b')}

def tile(kind):
    c = canvas(16)
    fill, dark = TILE_COL[kind]
    ellipse(c, 8, 8, 7.5, 7.5, fill)
    shade(c, fill, dark)
    outline(c, 'e')
    ic = ICONS[kind]
    if ic:
        w, h = len(ic[0]), len(ic)
        stamp(c, 8 - w // 2, 8 - h // 2, ic)
    return c

def moneta():
    c = canvas(16)
    ellipse(c, 8, 8, 6, 6, 'Y')
    shade(c, 'Y', 'e', 'y')
    rect(c, 7, 5, 8, 10, 'y')
    outline(c)
    return c

def d12():
    c = canvas(16)
    rows = ['.....yyyyyy.....', '...yyyyyyyyyy...', '..yyyyyyyyyyyy..', '.yyyyyyyyyyyyyy.',
            '.yyyyyyyyyyyyyy.', 'yyyyyyyyyyyyyyyy', 'yyyyyyyyyyyyyyyy', 'yyyyyyyyyyyyyyyy',
            'yyyyyyyyyyyyyyyy', 'yyyyyyyyyyyyyyyy', '.yyyyyyyyyyyyyy.', '.yyyyyyyyyyyyyy.',
            '..yyyyyyyyyyyy..', '...yyyyyyyyyy...', '.....yyyyyy.....']
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != '.':
                c[y][x] = 'Y'
    shade(c, 'Y', 'e', 'y')
    outline(c)
    stamp(c, 4, 5, ['kk.kkk', '.k...k', '.k.kkk', '.k.k..', 'kkkkkk'])
    return c

if __name__ == '__main__':
    import sys
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    sprites = {'avatar_draghetto': draghetto(), 'avatar_slime': slime(), 'avatar_fungotto': fungotto(),
               'icona_moneta': moneta(), 'icona_d12': d12()}
    for k in TILE_COL:
        sprites['casella_' + k] = tile(k)
    for name, c in sprites.items():
        save(c, name, out)
    print(len(sprites), 'sprite salvati')
