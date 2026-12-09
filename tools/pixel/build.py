"""Genera tutti gli asset pixel di Myldroll in una cartella di uscita.

Uso: python3 build.py <cartella_uscita>
"""
import json, os, sys
from PIL import Image
from sprites import PAL, TILE_COL, tile, moneta, d12, save
from avatars import AVATARS, ANIMS, FPS, frame
from items import ITEMS
from maptiles import AREAS, DECOR, SPECIAL, ground

BG = PAL['P']

def to_img(c, scale=1):
    n = len(c)
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    for y in range(n):
        for x in range(n):
            if c[y][x]:
                img.putpixel((x, y), PAL[c[y][x]] + (255,))
    return img.resize((n * scale, n * scale), Image.NEAREST) if scale > 1 else img

def build(out):
    av_dir = os.path.join(out, 'assets', 'avatars')
    tl_dir = os.path.join(out, 'assets', 'tiles')
    ui_dir = os.path.join(out, 'assets', 'ui')
    pv_dir = os.path.join(out, 'anteprime')
    for d in (av_dir, tl_dir, ui_dir, pv_dir):
        os.makedirs(d, exist_ok=True)

    rows = list(ANIMS)
    cols = max(len(v) for v in ANIMS.values())
    meta = {'frameWidth': 32, 'frameHeight': 32, 'columns': cols, 'animations': {}}
    for r, a in enumerate(rows):
        meta['animations'][a] = {'row': r, 'frames': len(ANIMS[a]), 'fps': FPS[a],
                                 'loop': a in ('fermo', 'cammina')}

    frames_cache = {}
    for name in AVATARS:
        sheet = Image.new('RGBA', (32 * cols, 32 * len(rows)), (0, 0, 0, 0))
        for r, a in enumerate(rows):
            for i, spec in enumerate(ANIMS[a]):
                c = frame(name, **spec)
                frames_cache[(name, a, i)] = c
                sheet.alpha_composite(to_img(c), (32 * i, 32 * r))
        sheet.save(os.path.join(av_dir, f'{name}.png'))
    meta['avatars'] = list(AVATARS)
    with open(os.path.join(av_dir, 'avatars.json'), 'w') as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)

    for k in TILE_COL:
        save(tile(k), k, tl_dir)
    save(moneta(), 'moneta', ui_dir)
    save(d12(), 'd12', ui_dir)
    it_dir = os.path.join(out, 'assets', 'items')
    os.makedirs(it_dir, exist_ok=True)
    for k, f in ITEMS.items():
        save(f(), k, it_dir)
    for k, f in SPECIAL.items():
        save(f(), k, tl_dir)
    tr_dir = os.path.join(out, 'assets', 'map', 'terreni')
    dc_dir = os.path.join(out, 'assets', 'map', 'decorazioni')
    os.makedirs(tr_dir, exist_ok=True); os.makedirs(dc_dir, exist_ok=True)
    for a in AREAS:
        for v in range(3):
            save(ground(a, v), f'{a}_{v}', tr_dir)
    done = set()
    for a, lst in DECOR.items():
        for name, fn, _ in lst:
            if name not in done:
                save(fn(), name, dc_dir); done.add(name)
    import mapgen
    from structures import SPRITES
    st_dir = os.path.join(out, 'assets', 'map', 'strutture')
    os.makedirs(st_dir, exist_ok=True)
    for k, f in SPRITES.items():
        save(f(), k, st_dir)
    for seed in (7, 1):
        wd, nodes, paths, n_main = mapgen.generate(seed)
        im = mapgen.render(wd, nodes, paths)
        im.save(os.path.join(pv_dir, f'mappa_{seed}.png'))
        with open(os.path.join(pv_dir, f'mappa_{seed}.json'), 'w') as f:
            json.dump({'seme': seed, 'larghezza': mapgen.W, 'altezza': mapgen.H, 'giro_principale': n_main,
                       'caselle': [{k: v for k, v in nd.items() if k != 'bivio'} for nd in nodes]}, f, ensure_ascii=False)
        if seed == 7:
            im.crop((560, 140, 1040, 440)).resize((1440, 900), Image.NEAREST).save(os.path.join(pv_dir, 'mappa_zoom_lago_gole.png'))
            im.crop((560, 470, 1040, 770)).resize((1440, 900), Image.NEAREST).save(os.path.join(pv_dir, 'mappa_zoom_villaggio.png'))

    # anteprima statica: 8 avatar x 4 stati (primo fotogramma)
    S, pad = 5, 16
    Wp = len(rows) * (32 * S + pad) + pad
    grid = Image.new('RGBA', (2 * Wp, 4 * (32 * S + pad) + pad), BG + (255,))
    for idx, name in enumerate(AVATARS):
        gx = (idx % 2) * Wp
        gy = (idx // 2) * (32 * S + pad) + pad
        for r, a in enumerate(rows):
            grid.alpha_composite(to_img(frames_cache[(name, a, 0)], S), (gx + pad + r * (32 * S + pad), gy))
    grid.save(os.path.join(pv_dir, 'avatar_stati.png'))

    # anteprima animata degli 8 avatar
    seq = [('fermo', 0)] * 3 + [('fermo', 1)] * 3 + [('cammina', i % 4) for i in range(8)] + \
          [('felice', i % 2) for i in range(6)] + [('triste', i % 2) for i in range(6)]
    gif = []
    for a, i in seq:
        im = Image.new('RGBA', (4 * (32 * S + pad) + pad, 2 * (32 * S + pad) + pad), BG + (255,))
        for idx, name in enumerate(AVATARS):
            im.alpha_composite(to_img(frames_cache[(name, a, i)], S),
                               (pad + (idx % 4) * (32 * S + pad), pad + (idx // 4) * (32 * S + pad)))
        gif.append(im.convert('RGB'))
    gif[0].save(os.path.join(pv_dir, 'avatar_animati.gif'), save_all=True, append_images=gif[1:], duration=200, loop=0)

    # anteprima di icone e caselle
    icons = [f() for f in ITEMS.values()] + [d12(), moneta()] + [tile(k) for k in TILE_COL] + [f() for f in SPECIAL.values()]
    S2, cols = 6, 8
    sheet = Image.new('RGBA', (cols * (16 * S2 + pad) + pad, ((len(icons) + cols - 1) // cols) * (16 * S2 + pad) + pad), BG + (255,))
    for i, c in enumerate(icons):
        sheet.alpha_composite(to_img(c, S2), (pad + (i % cols) * (16 * S2 + pad), pad + (i // cols) * (16 * S2 + pad)))
    sheet.save(os.path.join(pv_dir, 'icone_e_caselle.png'))
    return len(AVATARS)

if __name__ == '__main__':
    n = build(sys.argv[1])
    print(n, 'avatar generati')
    from build_extra import build_extra
    print(build_extra(sys.argv[1]))
