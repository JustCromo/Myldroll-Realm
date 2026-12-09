"""Generatore di mappa di Myldroll, versione 2: prima il mondo, poi i sentieri.

1. Regioni: 5 aree organiche in ordine attorno alla mappa (Voronoi deformato, grandezze diverse).
2. Geografia: altezza a terrazze, lago, fiumi dalle montagne, stagni, montagne, colline, boschi.
3. Sentieri: anello principale + bivi + scorciatoie a Leva dal centro + anello attorno al lago,
   tracciati con A* su una griglia di costi (evitano laghi e vette, attraversano i fiumi sui ponti).
4. Caselle lungo i sentieri, poi disegno.
Uso: python3 map2.py <cartella_uscita> [seme]
"""
import heapq, json, math, os, random, sys
import numpy as np
from PIL import Image
from sprites import PAL, tile
from maptiles import AREAS, GROUND, ground, SPECIAL, albero, cespuglio, funghetto, canne, ninfea, roccia, cristallo, colonna, runa
from structures import SPRITES, collina, montagna

W, H = 1520, 980
CX, CY = W / 2, H / 2
CELL = 8
STEP = 21            # distanza tra caselle in pixel

def rgba(c):
    n = len(c)
    a = np.zeros((n, n, 4), np.uint8)
    for y in range(n):
        for x in range(n):
            if c[y][x]:
                a[y, x, :3] = PAL[c[y][x]]; a[y, x, 3] = 255
    return a

def blit(img, spr, x, y):
    h, w = spr.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return
    s = spr[y0 - y:y1 - y, x0 - x:x1 - x]
    m = s[:, :, 3] > 0
    img[y0:y1, x0:x1][m] = s[:, :, :3][m]

# ---------- rumore ----------
def noise(rng, cell):
    g = rng.random((H // cell + 3, W // cell + 3))
    ys, xs = np.arange(H) / cell, np.arange(W) / cell
    y0, x0 = ys.astype(int), xs.astype(int)
    fy, fx = ys - y0, xs - x0
    fy = (fy * fy * (3 - 2 * fy))[:, None]; fx = (fx * fx * (3 - 2 * fx))[None, :]
    a = g[np.ix_(y0, x0)]; b = g[np.ix_(y0, x0 + 1)]
    c = g[np.ix_(y0 + 1, x0)]; d = g[np.ix_(y0 + 1, x0 + 1)]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def fbm(rng, cell, octaves=4):
    out, amp, tot = 0, 1.0, 0
    for _ in range(octaves):
        out = out + amp * noise(rng, max(2, cell)); tot += amp
        amp *= 0.5; cell //= 2
    return out / tot

# ---------- mondo ----------
BIAS = {'bosco': 0.05, 'paludi': -0.30, 'gole': 0.42, 'cascate': 0.12, 'rovine': 0.22}

def world(seed):
    rng = np.random.default_rng(seed)
    rnd = random.Random(seed)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    seeds = []
    for k in range(5):
        th = math.pi / 2 + k * 2 * math.pi / 5 + rnd.uniform(-0.22, 0.22)
        r = rnd.uniform(0.55, 0.68)
        seeds.append((CX + 880 * r * math.cos(th), CY + 530 * r * math.sin(th)))
    wx = (fbm(rng, 160) - 0.5) * 260; wy = (fbm(rng, 160) - 0.5) * 260
    weights = [rnd.uniform(0.85, 1.15) for _ in range(5)]
    dist = np.stack([np.hypot(xx + wx - sx, yy + wy - sy) * w for (sx, sy), w in zip(seeds, weights)])
    region = np.argmin(dist, axis=0)
    soft = np.exp(-(dist - dist.min(axis=0)) / 70)
    soft /= soft.sum(axis=0)
    bias = sum(soft[k] * BIAS[a] for k, a in enumerate(AREAS))
    h = fbm(rng, 128, 5) * 0.9 + bias
    lo, hi = np.percentile(h, 2), np.percentile(h, 99)
    hn = np.clip((h - lo) / (hi - lo), 0, 0.999)
    level = (hn * 5).astype(int)

    # lago nelle Cascate, un po' verso il centro
    sx, sy = seeds[3]
    lake_c = (sx + (CX - sx) * 0.42, sy + (CY - sy) * 0.42)
    lw = (fbm(rng, 64) - 0.5) * 60
    lake = np.hypot((xx - lake_c[0]) / 1.25, yy - lake_c[1]) + lw < 92
    # stagni nelle Paludi
    ponds = (region == 1) & (fbm(rng, 40, 3) > 0.645)
    # fiumi: dalle montagne (Gole) verso il lago e verso le Paludi
    gx, gy = seeds[2]
    src = (gx + (gx - CX) * 0.25, max(30, gy + (gy - CY) * 0.35))
    rivers = [meander(src, lake_c, rnd), meander(src, (seeds[1][0] - 40, seeds[1][1] + 60), rnd)]
    river = np.zeros((H, W), bool)
    for line in rivers:
        stroke(river, line, 4)
    river &= ~lake
    water = lake | ponds | river
    return dict(seeds=seeds, region=region, level=level, lake=lake, ponds=ponds, river=river,
                water=water, lake_c=lake_c, rivers=rivers, rng=rng, rnd=rnd)

def meander(a, b, rnd):
    pts = [a]
    x, y = a
    ph = rnd.uniform(0, 6.28)
    n = int(math.dist(a, b) / 8)
    for i in range(1, n + 1):
        t = i / n
        bx, by = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        dx, dy = b[0] - a[0], b[1] - a[1]
        l = math.hypot(dx, dy)
        off = 38 * math.sin(t * math.pi * 3 + ph) * math.sin(t * math.pi)
        pts.append((bx - dy / l * off, by + dx / l * off))
    return pts

def stroke(mask, line, r):
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    disk = xx ** 2 + yy ** 2 <= r * r + r
    for (x0, y0), (x1, y1) in zip(line, line[1:]):
        steps = max(1, int(math.dist((x0, y0), (x1, y1)) / 2))
        for k in range(steps + 1):
            x = int(x0 + (x1 - x0) * k / steps); y = int(y0 + (y1 - y0) * k / steps)
            if r <= x < W - r and r <= y < H - r:
                mask[y - r:y + r + 1, x - r:x + r + 1] |= disk

# ---------- sentieri ----------
def cost_grid(wd):
    gh, gw = H // CELL, W // CELL
    sl = (slice(CELL // 2, H, CELL), slice(CELL // 2, W, CELL))
    lvl = wd['level'][sl][:gh, :gw].astype(float)
    cost = np.ones((gh, gw))
    gy, gx = np.gradient(lvl)
    cost += 5 * (np.abs(gx) + np.abs(gy))
    reg = wd['region'][sl][:gh, :gw]
    cost += np.where((reg == 2) & (lvl >= 4), 25, 0)            # vette delle Gole
    cost = np.where(wd['river'][sl][:gh, :gw], cost + 14, cost)  # ponte
    cost = np.where(wd['ponds'][sl][:gh, :gw], cost + 5, cost)   # passerella
    cost = np.where(wd['lake'][sl][:gh, :gw], 1e6, cost)
    margin = 4
    cost[:margin, :] = cost[-margin:, :] = 1e6
    cost[:, :margin] = cost[:, -margin:] = 1e6
    return cost

def astar(cost, a, b, extra=None):
    gh, gw = cost.shape
    c = cost if extra is None else cost + extra
    sa = (int(a[1] // CELL), int(a[0] // CELL)); sb = (int(b[1] // CELL), int(b[0] // CELL))
    openq = [(0, sa)]; g = {sa: 0}; came = {}
    while openq:
        _, cur = heapq.heappop(openq)
        if cur == sb:
            break
        cy, cx = cur
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if not dy and not dx:
                    continue
                ny, nx = cy + dy, cx + dx
                if not (0 <= ny < gh and 0 <= nx < gw):
                    continue
                step = (c[cy, cx] + c[ny, nx]) / 2 * (1.414 if dx and dy else 1)
                ng = g[cur] + step
                if ng < g.get((ny, nx), 1e18):
                    g[(ny, nx)] = ng; came[(ny, nx)] = cur
                    heapq.heappush(openq, (ng + math.hypot(ny - sb[0], nx - sb[1]), (ny, nx)))
    path = [sb]
    while path[-1] in came:
        path.append(came[path[-1]])
    pts = [(x * CELL + CELL / 2, y * CELL + CELL / 2) for y, x in reversed(path)]
    return chaikin(pts, 3)

def chaikin(pts, it):
    for _ in range(it):
        out = [pts[0]]
        for p, q in zip(pts, pts[1:]):
            out += [(0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]), (0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1])]
        out.append(pts[-1]); pts = out
    return pts

def resample(line, step):
    seg = [math.dist(line[i], line[i + 1]) for i in range(len(line) - 1)]
    total = sum(seg)
    n = max(2, round(total / step) + 1)
    out, i, acc = [], 0, 0.0
    for k in range(n):
        d = total * k / (n - 1)
        while i < len(seg) - 1 and acc + seg[i] < d:
            acc += seg[i]; i += 1
        f = (d - acc) / seg[i] if seg[i] else 0
        (x0, y0), (x1, y1) = line[i], line[i + 1]
        out.append((x0 + (x1 - x0) * f, y0 + (y1 - y0) * f))
    return out

def despur(pts, near=15, gap=12, closed=False):
    """Toglie i tratti in cui il sentiero torna vicino a dove era gia' passato
    (rametti morti, piccoli giri chiusi, incroci con se stesso)."""
    out, grid = [], {}
    def key(p):
        return int(p[0] // near), int(p[1] // near)
    total = len(pts)
    for idx, p in enumerate(pts):
        kx, ky = key(p)
        hit = None
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in grid.get((kx + dx, ky + dy), ()):
                    if closed and idx > total * 0.6 and j < total * 0.08:
                        continue          # la chiusura dell'anello non e' un ritorno indietro
                    if j < len(out) - gap and math.dist(out[j], p) < near and (hit is None or j < hit):
                        hit = j
        if hit is not None:
            for q in out[hit + 1:]:
                lst = grid.get(key(q))
                if lst:
                    lst[:] = [j for j in lst if j <= hit]
            out = out[:hit + 1]
            continue
        grid.setdefault((kx, ky), []).append(len(out))
        out.append(p)
    return out

def resample_closed(line, step):
    pts = line + [line[0]]
    seg = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    total = sum(seg); n = max(3, round(total / step))
    out, i, acc = [], 0, 0.0
    for k in range(n):
        d = total * k / n
        while i < len(seg) - 1 and acc + seg[i] < d:
            acc += seg[i]; i += 1
        f = (d - acc) / seg[i] if seg[i] else 0
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        out.append((x0 + (x1 - x0) * f, y0 + (y1 - y0) * f))
    return out

def resample_chord(line, step, closed=False):
    """Caselle lungo il sentiero, ognuna ad almeno `step` pixel in linea retta dalla precedente."""
    dense = []
    for (x0, y0), (x1, y1) in zip(line, line[1:]):
        k = max(1, int(math.dist((x0, y0), (x1, y1))))
        dense += [(x0 + (x1 - x0) * t / k, y0 + (y1 - y0) * t / k) for t in range(k)]
    dense.append(line[-1])
    out = [dense[0]]
    for p in dense[1:]:
        if math.dist(p, out[-1]) >= step:
            out.append(p)
    end = dense[0] if closed else dense[-1]
    while len(out) > 1 and math.dist(out[-1], end) < step * 0.85:
        out.pop()
    if not closed:
        out.append(end)
    return out

def network(wd):
    rnd = wd['rnd']
    cost = cost_grid(wd)
    seeds = wd['seeds']
    way = []
    for k in range(5):
        sx, sy = seeds[k]
        nx, ny = seeds[(k + 1) % 5]
        way.append(nearest_dry(wd, (sx, sy)))
        mx, my = (sx + nx) / 2, (sy + ny) / 2
        f = 1.18 + rnd.uniform(-0.06, 0.06)
        way.append(nearest_dry(wd, (CX + (mx - CX) * f, CY + (my - CY) * f)))
    loop = []
    for a, b in zip(way, way[1:] + way[:1]):
        seg = astar(cost, a, b)
        loop += seg if not loop else seg[1:]
    loop = despur(loop, closed=True)
    main = resample_chord(loop + [loop[0]], STEP, closed=True)
    nodes = [{'id': i, 'x': round(x), 'y': round(y), 'next': [(i + 1) % len(main)]} for i, (x, y) in enumerate(main)]
    paths = [loop + [loop[0]]]

    used = np.zeros_like(cost)
    for x, y in main:
        used[int(y // CELL), int(x // CELL)] = 1
    used = np.maximum.reduce([np.roll(np.roll(used, dy, 0), dx, 1) for dy in range(-4, 5) for dx in range(-4, 5)])

    segs = [((nodes[i]['x'], nodes[i]['y']), (nodes[(i + 1) % len(main)]['x'], nodes[(i + 1) % len(main)]['y']), i, (i + 1) % len(main)) for i in range(len(main))]

    def crosses(p1, p2, p3, p4):
        def ccw(a, b, c):
            return (c[1] - a[1]) * (b[0] - a[0]) > (b[1] - a[1]) * (c[0] - a[0])
        return ccw(p1, p3, p4) != ccw(p2, p3, p4) and ccw(p1, p2, p3) != ccw(p1, p2, p4)

    def add_route(s, e, pts, kind):
        pts = despur(pts)
        if len(pts) < 2:
            return None
        inner = resample_chord(pts, STEP)[1:-1]
        if len(inner) < 2:
            return None
        chain = [(nodes[s]['x'], nodes[s]['y'])] + [(round(x), round(y)) for x, y in inner] + [(nodes[e]['x'], nodes[e]['y'])]
        for x, y in chain[1:-1]:                      # niente caselle sovrapposte
            for nd in nodes:
                if nd['id'] not in (s, e) and math.dist((x, y), (nd['x'], nd['y'])) < 17:
                    return None
            if wd['lake'][int(y), int(x)]:
                return None
        for p, q in zip(chain, chain[1:]):            # niente incroci con altri sentieri
            for a1, a2, i1, i2 in segs:
                if {i1, i2} & {s, e}:
                    continue
                if crosses(p, q, a1, a2):
                    return None
        ids = []
        for x, y in chain[1:-1]:
            nid = len(nodes)
            nodes.append({'id': nid, 'x': x, 'y': y, 'next': []})
            ids.append(nid)
        allids = [s] + ids + [e]
        for (p, q), i1, i2 in zip(zip(chain, chain[1:]), allids, allids[1:]):
            segs.append((p, q, i1, i2))
        nodes[s]['next'].append(ids[0])
        for a, b in zip(ids, ids[1:]):
            nodes[a]['next'] = [b]
        nodes[ids[-1]]['next'] = [e]
        nodes[s]['bivio'] = kind
        paths.append(chain)
        for i in ids:
            used[nodes[i]['y'] // CELL, nodes[i]['x'] // CELL] = 1
        return ids

    n = len(main)
    # scorciatoie a Leva attraverso il centro (tra aree lontane), passando vicino al Nido
    for ka, kb in ((0, 2), (3, 1)):
        side = 1 if ka == 0 else -1
        done = False
        for so, eo in ((0.8, 0.3), (0.7, 0.4), (0.9, 0.2)):
            s = int((ka + so) * n / 5) % n
            e = int((kb + eo) * n / 5) % n
            for mx, my in ((70, 40), (40, 80), (100, 0), (0, 100)):
                mid = nearest_dry(wd, (CX + side * mx, CY + side * my))
                p1 = astar(cost, (nodes[s]['x'], nodes[s]['y']), mid, used * 200)
                p2 = astar(cost, mid, (nodes[e]['x'], nodes[e]['y']), used * 200)
                if add_route(s, e, p1 + p2[1:], 'leva'):
                    done = True
                    break
            if done:
                break
        used = np.maximum(used, np.maximum.reduce([np.roll(np.roll(used, dy, 0), dx, 1) for dy in range(-3, 4) for dx in range(-3, 4)]))

    # 2 bivi per area: uno corto e rischioso, uno lungo; passano da un punto spostato di lato
    for k in range(5):
        for off, span in ((0.15, 8), (0.55, 12)):
            placed = False
            for extra, dist, side in ((0, 70, 1), (0, 70, -1), (0, 95, 1), (0, 95, -1), (3, 110, 1), (3, 110, -1), (-2, 60, 1), (-2, 60, -1)):
                s = int((k + off) * n / 5) % n
                e = (s + span + extra) % n
                m = (s + (span + extra) // 2) % n
                a, b = nodes[(m - 1) % n], nodes[(m + 1) % n]
                tx, ty = b['x'] - a['x'], b['y'] - a['y']
                l = math.hypot(tx, ty) or 1
                px_, py_ = nodes[m]['x'] - ty / l * dist * side, nodes[m]['y'] + tx / l * dist * side
                if not (60 < px_ < W - 60 and 60 < py_ < H - 60) or wd['water'][int(py_), int(px_)]:
                    continue
                p1 = astar(cost, (nodes[s]['x'], nodes[s]['y']), (px_, py_), used * 200)
                p2 = astar(cost, (px_, py_), (nodes[e]['x'], nodes[e]['y']), used * 200)
                if add_route(s, e, p1 + p2[1:], 'bivio'):
                    placed = True
                    break
    return nodes, paths

def nearest_dry(wd, p):
    x, y = int(min(max(p[0], 50), W - 50)), int(min(max(p[1], 50), H - 50))
    if not wd['water'][y, x]:
        return (x, y)
    for r in range(8, 300, 8):
        for a in range(0, 360, 20):
            xx = int(x + r * math.cos(math.radians(a))); yy = int(y + r * math.sin(math.radians(a)))
            if 50 <= xx < W - 50 and 50 <= yy < H - 50 and not wd['water'][yy, xx]:
                return (xx, yy)
    return (x, y)

def assign_types(nodes, wd):
    rnd = wd['rnd']
    for nd in nodes:
        nd['area'] = AREAS[int(wd['region'][nd['y'], nd['x']])]
    weights = [('normale', 34), ('fortuna', 16), ('sfortuna', 13), ('evento', 13), ('creatura', 14)]
    for nd in nodes:
        r = rnd.uniform(0, 90); t = 'normale'
        for k, v in weights:
            r -= v
            if r <= 0:
                t = k; break
        nd['tipo'] = t
    for nd in nodes:
        if nd.get('bivio'):
            nd['tipo'] = 'leva' if nd['bivio'] == 'leva' else 'bivio'
    main = [nd for nd in nodes if nd['id'] < nodes[0]['next'][0] + 10**9 and 'bivio' not in nd]
    nodes[0]['tipo'] = 'via'
    n_main = next(i for i, nd in enumerate(nodes) if nd['next'] == [0]) + 1
    for k in range(5):
        for off, t in ((0.3, 'negozio'), (0.7, 'santuario'), (0.9, 'negozio')):
            i = int((k + off) * n_main / 5)
            while nodes[i]['tipo'] in ('bivio', 'leva', 'via'):
                i += 1
            nodes[i]['tipo'] = t
    nodes[int(3.5 * n_main / 5)]['tipo'] = 'portale'
    nodes[int(1.5 * n_main / 5)]['tipo'] = 'portale'
    return n_main

# ---------- disegno ----------
LIGHT = {'bosco': 'L', 'paludi': 'G', 'gole': 'y', 'cascate': 'C', 'rovine': 'P'}

def render(wd, nodes, paths):
    rng, rnd = wd['rng'], random.Random(1)
    region, level = wd['region'], wd['level']
    img = np.zeros((H, W, 3), np.uint8)
    tex_cache = {(a, v): rgba(ground(a, v))[:, :, :3] for a in AREAS for v in range(3)}
    for i, a in enumerate(AREAS):
        tex = np.zeros((H, W, 3), np.uint8)
        for ty in range(0, H, 16):
            for tx in range(0, W, 16):
                v = rnd.choices([0, 1, 2], [5, 3, 1])[0]
                tex[ty:ty + 16, tx:tx + 16] = tex_cache[(a, v)][:min(16, H - ty), :min(16, W - tx)]
        m = region == i
        img[m] = tex[m]
    # rilievo a terrazze: piu' chiaro in alto, bordo scuro sul lato sud di ogni gradino
    f = (0.84 + 0.06 * level)[:, :, None]
    img = np.clip(img * f, 0, 255).astype(np.uint8)
    cliff = np.zeros((H, W), bool)
    cliff[:-1, :] = level[:-1, :] > level[1:, :]
    cliff2 = np.zeros_like(cliff); cliff2[1:, :] = cliff[:-1, :]
    img[cliff | cliff2] = (img[cliff | cliff2] * 0.72).astype(np.uint8)
    # confini tra aree
    border = np.zeros((H, W), bool)
    border[1:, :] |= region[1:, :] != region[:-1, :]
    border[:, 1:] |= region[:, 1:] != region[:, :-1]
    img[border] = (img[border] * 0.8).astype(np.uint8)

    # acqua: sponda chiara, bordo d'acqua basso, acqua profonda
    water = wd['water']
    shore = dilate(water, 2) & ~water
    img[shore] = PAL['p']
    shallow = water & ~erode(water, 2)
    img[water] = PAL['B']
    img[water & erode(water, 6)] = PAL['b']
    img[shallow] = PAL['C']
    wav = water & erode(water, 4) & (noise(rng, 5) > 0.86)
    img[wav] = PAL['C']

    # sentieri, ponti e passerelle
    pm = np.zeros((H, W), bool)
    for p in paths:
        stroke(pm, p, 6)
    edge = dilate(pm, 1) & ~pm
    img[pm] = PAL['p']; img[edge] = PAL['e']
    bridge = pm & dilate(water, 1)
    yy, xx = np.mgrid[0:H, 0:W]
    img[bridge] = PAL['o']
    img[bridge & ((xx + yy) % 4 == 0)] = PAL['e']
    img[edge & dilate(water, 2)] = PAL['K']

    # decorazioni e strutture
    blocked = dilate(pm, 12) | dilate(water, 3)
    sprites = {k: rgba(f()) for k, f in SPRITES.items()}
    deco = {'albero': rgba(albero()), 'cespuglio': rgba(cespuglio()), 'funghetto': rgba(funghetto()),
            'canne': rgba(canne()), 'ninfea': rgba(ninfea()), 'roccia': rgba(roccia()),
            'cristallo': rgba(cristallo()), 'colonna': rgba(colonna()), 'runa': rgba(runa())}
    hills = {a: rgba(collina(LIGHT[a], GROUND[a][1], 'W' if a == 'gole' else LIGHT[a])) for a in AREAS}
    items = []                         # (y_base, x, y, sprite)
    occupied = np.zeros((H, W), bool)

    def place(name_or_spr, x, y, w, h, check=True):
        spr = sprites[name_or_spr] if isinstance(name_or_spr, str) else name_or_spr
        x0, y0 = int(x - w / 2), int(y - h)
        if x0 < 0 or y0 < 0 or x0 + w > W or y0 + h > H:
            return False
        foot = (slice(max(0, y0 + h // 2), y0 + h), slice(x0, x0 + w))
        if check and (blocked[foot].any() or occupied[foot].any()):
            return False
        occupied[foot] = True
        items.append((y0 + h, x0, y0, spr))
        return True

    forest = fbm(rng, 48, 3)
    for gy in range(8, H, 10):
        for gx in range(8, W, 10):
            x, y = gx + rnd.randint(-4, 4), gy + rnd.randint(-4, 4)
            if not (0 <= x < W and 0 <= y < H) or blocked[y, x]:
                continue
            a = AREAS[region[y, x]]; lv = level[y, x]; fo = forest[y, x]
            if a == 'gole' and lv >= 3:
                if rnd.random() < 0.55:
                    place('montagna' if lv == 4 or rnd.random() < 0.4 else 'montagnola', x, y + 8, 24 if lv == 4 else 16, 24 if lv == 4 else 16)
            elif a == 'gole':
                if rnd.random() < 0.10:
                    place(deco['roccia'], x, y + 8, 16, 16)
                elif rnd.random() < 0.06:
                    place('pino', x, y + 8, 16, 16)
            elif a == 'bosco':
                if fo > 0.55 and rnd.random() < 0.75:
                    place(deco['albero'], x, y + 8, 16, 16)
                elif rnd.random() < 0.04:
                    place(deco['cespuglio'], x, y + 8, 16, 16)
                elif rnd.random() < 0.02:
                    place(deco['funghetto'], x, y + 8, 16, 16)
            elif a == 'paludi':
                if dilate_point(wd['ponds'], x, y, 6) and rnd.random() < 0.5:
                    place(deco['canne'], x, y + 8, 16, 16)
                elif fo > 0.6 and rnd.random() < 0.35:
                    place(deco['albero'], x, y + 8, 16, 16)
            elif a == 'cascate':
                if fo > 0.58 and rnd.random() < 0.6:
                    place('pino', x, y + 8, 16, 16)
                elif rnd.random() < 0.05:
                    place(deco['cristallo'], x, y + 8, 16, 16)
            elif a == 'rovine':
                ruin = forest[y, x] < 0.42
                if ruin and rnd.random() < 0.22:
                    place(rnd.choice([deco['colonna'], deco['colonna'], 'arco', 'statua', deco['runa']]), x, y + 8, 16, 16)
                elif rnd.random() < 0.02:
                    place(deco['colonna'], x, y + 8, 16, 16)
                elif fo > 0.62 and rnd.random() < 0.4:
                    place(deco['cespuglio'], x, y + 8, 16, 16)

    # strutture vicino ai sentieri della loro area
    def near_path(area_i, want=34):
        cands = [nd for nd in nodes if nd['area'] == AREAS[area_i]]
        rnd.shuffle(cands)
        for nd in cands:
            for ang in range(0, 360, 30):
                x = nd['x'] + want * math.cos(math.radians(ang)); y = nd['y'] + want * math.sin(math.radians(ang))
                yield int(x), int(y)

    def put(name, area_i, w, h, count=1, dist=34):
        done = 0
        for x, y in near_path(area_i, dist):
            if place(name, x, y + h // 2, w, h):
                done += 1
                if done == count:
                    return

    for x, y in near_path(0, 46):
        offs = [(-14, -8), (6, -12), (-8, 10), (14, 6), (0, 26)]
        if all(not blocked[min(H - 1, max(0, y + dy)), min(W - 1, max(0, x + dx))] for dx, dy in offs):
            for i, (dx, dy) in enumerate(offs):
                place('casetta' if i % 2 == 0 else 'casetta_blu', x + dx, y + dy + 8, 16, 16, check=False)
            place('statua', x + 22, y + 24, 16, 16)
            break
    put('torre', 2, 32, 32, 1, 40)
    ring = dilate(wd['lake'], 22) & ~dilate(wd['lake'], 14)
    ys_, xs_ = np.nonzero(ring)
    order = list(range(len(xs_))); rnd.shuffle(order)
    for i in order[:400]:
        if place('mulino', int(xs_[i]), int(ys_[i]) + 16, 32, 32):
            break
    put('tempio', 4, 32, 32, 1, 40); put('arco', 4, 16, 16, 2); put('statua', 4, 16, 16, 2)
    put('statua', 0, 16, 16, 1)
    # cascate sul bordo nord del lago
    lx, ly = wd['lake_c']
    ys, xs = np.nonzero(wd['lake'])
    top = ys.min()
    for dx in (-40, 25):
        col = int(lx + dx)
        colys = ys[xs == col]
        if len(colys):
            items.append((int(colys.min()) + 2, col - 12, int(colys.min()) - 20, sprites['cascata']))
    # Nido del drago al centro
    nx, ny = nearest_dry(wd, (CX, CY))
    items.append((ny + 24, nx - 24, ny - 24, sprites['nido_acceso']))

    for _, x0, y0, spr in sorted(items, key=lambda t: t[0]):
        blit(img, spr, x0, y0)

    cache = {}
    for nd in nodes:
        t = nd['tipo']
        if t not in cache:
            cache[t] = rgba(SPECIAL[t]() if t in SPECIAL else tile(t))
        blit(img, cache[t], nd['x'] - 7, nd['y'] - 7)
    return Image.fromarray(img)

def dilate(m, r):
    o = m.copy()
    for _ in range(r):
        n = o.copy()
        n[1:, :] |= o[:-1, :]; n[:-1, :] |= o[1:, :]; n[:, 1:] |= o[:, :-1]; n[:, :-1] |= o[:, 1:]
        o = n
    return o

def erode(m, r):
    return ~dilate(~m, r)

def dilate_point(m, x, y, r):
    return m[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1].any()

def generate(seed):
    wd = world(seed)
    nodes, paths = network(wd)
    n_main = assign_types(nodes, wd)
    return wd, nodes, paths, n_main

if __name__ == '__main__':
    out = sys.argv[1]; seed = int(sys.argv[2]) if len(sys.argv) > 2 else 7
    os.makedirs(out, exist_ok=True)
    wd, nodes, paths, n_main = generate(seed)
    im = render(wd, nodes, paths)
    im.save(os.path.join(out, f'mappa_{seed}.png'))
    with open(os.path.join(out, f'mappa_{seed}.json'), 'w') as f:
        json.dump({'seme': seed, 'larghezza': W, 'altezza': H, 'giro_principale': n_main,
                   'caselle': [{k: v for k, v in nd.items() if k != 'bivio'} for nd in nodes]}, f, ensure_ascii=False)
    print('caselle', len(nodes), 'giro principale', n_main)
