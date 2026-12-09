"""Genera tutti gli asset pixel di Myldroll in una cartella di uscita.

Uso: python3 build.py <cartella_uscita>
"""
import json, os, sys
from PIL import Image
from sprites import PAL, TILE_COL, tile, moneta, d12, save
from avatars import AVATARS, ANIMS, FPS, frame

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

    # anteprima statica: 8 avatar x 4 stati (primo frame)
    S, pad = 5, 16
    W = len(rows) * (32 * S + pad) + pad
    H = len(AVATARS) // 2 * 0
    grid = Image.new('RGBA', (2 * W, 4 * (32 * S + pad) + pad), BG + (255,))
    for idx, name in enumerate(AVATARS):
        gx = (idx % 2) * W
        gy = (idx // 2) * (32 * S + pad) + pad
        for r, a in enumerate(rows):
            grid.alpha_composite(to_img(frames_cache[(name, a, 0)], S), (gx + pad + r * (32 * S + pad), gy))
    grid.save(os.path.join(pv_dir, 'avatar_stati.png'))

    # anteprima animata: tutti gli 8 avatar che camminano / respirano
    S = 5
    gif_frames = []
    seq = [('fermo', 0)] * 3 + [('fermo', 1)] * 3 + [('cammina', i % 4) for i in range(8)] + \
          [('felice', i % 2) for i in range(6)] + [('triste', i % 2) for i in range(6)]
    for a, i in seq:
        im = Image.new('RGBA', (4 * (32 * S + pad) + pad, 2 * (32 * S + pad) + pad), BG + (255,))
        for idx, name in enumerate(AVATARS):
            x = pad + (idx % 4) * (32 * S + pad)
            y = pad + (idx // 4) * (32 * S + pad)
            im.alpha_composite(to_img(frames_cache[(name, a, i)], S), (x, y))
        gif_frames.append(im.convert('RGB'))
    gif_frames[0].save(os.path.join(pv_dir, 'avatar_animati.gif'), save_all=True,
                       append_images=gif_frames[1:], duration=200, loop=0)
    return len(AVATARS)

if __name__ == '__main__':
    n = build(sys.argv[1])
    print(n, 'avatar generati')
