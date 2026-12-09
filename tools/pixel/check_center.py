"""Controlla che numeri e simboli siano centrati nella loro forma (scarto in pixel, 0 = centrato)."""
import items, sprites

def bbox(c, pred):
    pts = [(x, y) for y, r in enumerate(c) for x, v in enumerate(r) if pred(x, y, v)]
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2

def diff_center(with_sym, without_sym):
    return bbox(with_sym, lambda x, y, v: v != without_sym[y][x])

def report(name, full, bare):
    sx, sy = bbox(full, lambda x, y, v: v is not None)
    ix, iy = diff_center(full, bare)
    ok = 'OK ' if sx == ix else 'NO '
    print(f'{ok}{name:12} forma x={sx:4} simbolo x={ix:4} | forma y={sy:4} simbolo y={iy:4}')
    return sx == ix

results = []
orig = items.number
for name, args in (('d4', ('tri', '4', 'comune', 8)), ('d6', ('square', '6', 'comune', 5)),
                   ('d8', ('diamond', '8', 'non_comune', 5)), ('d20', ('hex', '20', 'raro', 5)),
                   ('d100', ('round', 'i00', 'leggendario', 5))):
    full = items.die(*args)
    items.number = lambda *a, **k: None
    bare = items.die(*args)
    items.number = orig
    results.append(report(name, full, bare))

full = sprites.d12()
items.number = lambda *a, **k: None
bare = sprites.d12()
items.number = orig
results.append(report('d12', full, bare))

for kind in sprites.TILE_COL:
    if kind == 'normale':
        continue
    full = sprites.tile(kind)
    saved = sprites.ICONS[kind]; sprites.ICONS[kind] = []
    bare = sprites.tile(kind)
    sprites.ICONS[kind] = saved
    results.append(report('casella_' + kind, full, bare))

for name, f in (('moneta', sprites.moneta), ('scudo', items.scudo), ('portale', items.portale), ('gloria', items.gloria)):
    c = f()
    sx, _ = bbox(c, lambda x, y, v: v is not None)
    ax = [x for y, r in enumerate(c) for x, v in enumerate(r) if v is not None and r[int(2 * sx) - x] is None]
    sym = 'OK ' if not ax else 'NO '
    print(f'{sym}{name:12} simmetrica rispetto a x={sx}')
    results.append(not ax)
print(f'{sum(results)}/{len(results)} centrati')

# ---- reliquie, icone interfaccia, Presagi, Titoli: simbolo centrato sul pixel 7 ----
import icone
def _bb(cv):
    pts = [(x, y) for y, r in enumerate(cv) for x, v in enumerate(r) if v]
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
icon_ok = 0; icon_tot = 0
for g, d in icone.all_icons().items():
    for n, (fr, sy) in d.items():
        icon_tot += 1
        good = _bb(sy) == (7.0, 7.0) and (fr is None or _bb(fr) == (7.0, 7.0))
        icon_ok += good
        if not good:
            print(f'NO {g}/{n}: simbolo {_bb(sy)}')
print(f'{icon_ok}/{icon_tot} icone 16x16 (reliquie, interfaccia, presagi, titoli) centrate')
