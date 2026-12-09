"""Seconda parte del build: creature, draghi, reliquie e icone, effetti, arene, cornici."""
import json, os
from PIL import Image
from sprites import PAL
from pxl import snake, to_img, sheet, strip
import creature, draghi, icone, effetti

BG = PAL['P'] + (255,)

def _dir(out, *p):
    d = os.path.join(out, *p)
    os.makedirs(d, exist_ok=True)
    return d

def _anim_meta(anims, w, h, cols):
    return {'frameWidth': w, 'frameHeight': h, 'columns': cols,
            'animations': {a: {'row': r, 'frames': n, 'fps': fps, 'loop': loop}
                           for r, (a, (n, fps, loop)) in enumerate(anims.items())}}

def _gif(path, frames_per_item, size, scale, cols, bg=BG):
    n = max(len(f) for f in frames_per_item)
    rows = (len(frames_per_item) + cols - 1) // cols
    pad = 8
    out = []
    for i in range(n * 2):
        im = Image.new('RGBA', (cols * (size * scale + pad) + pad, rows * (size * scale + pad) + pad), bg)
        for k, frs in enumerate(frames_per_item):
            f = frs[i % len(frs)]
            im.alpha_composite(to_img(f, size, size).resize((size * scale, size * scale), Image.NEAREST),
                               (pad + (k % cols) * (size * scale + pad), pad + (k // cols) * (size * scale + pad)))
        out.append(im.convert('RGB'))
    out[0].save(path, save_all=True, append_images=out[1:], duration=220, loop=0)

def slice9(tile, w, h, corner=5):
    """Ricompone una cornice 9-slice da 16x16 alla misura w x h (per l'anteprima)."""
    t = to_img(tile)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    c, m = corner, 16 - 2 * corner
    parts = {}
    for ry, (y0, y1) in enumerate(((0, c), (c, 16 - c), (16 - c, 16))):
        for rx, (x0, x1) in enumerate(((0, c), (c, 16 - c), (16 - c, 16))):
            parts[(rx, ry)] = t.crop((x0, y0, x1, y1))
    xs = [(0, c), (c, w - c), (w - c, w)]
    ys = [(0, c), (c, h - c), (h - c, h)]
    for ry in range(3):
        for rx in range(3):
            (X0, X1), (Y0, Y1) = xs[rx], ys[ry]
            out.alpha_composite(parts[(rx, ry)].resize((X1 - X0, Y1 - Y0), Image.NEAREST), (X0, Y0))
    return out

def build_extra(out):
    pv = _dir(out, 'anteprime')
    counts = {}

    # ---- creature ----
    cd = _dir(out, 'assets', 'creature')
    meta = _anim_meta(creature.ANIMS, 32, 32, 3)
    meta['creature'] = {}
    all_frames = []
    for area, names in creature.CREATURE.items():
        for i, name in enumerate(names):
            cid = snake(name)
            frs = creature.frames(getattr(creature, cid)())
            sheet([frs[a] for a in creature.ANIMS], 32, 32, 3).save(os.path.join(cd, cid + '.png'))
            meta['creature'][cid] = {'nome': name, 'area': area, 'forte': i == len(names) - 1}
            all_frames.append(frs['fermo'] + frs['attacco'] + frs['colpita'] + frs['sconfitta'])
    with open(os.path.join(cd, 'creature.json'), 'w') as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    _gif(os.path.join(pv, 'creature_animate.gif'), all_frames, 32, 3, 5)
    grid = Image.new('RGBA', (5 * (32 * 4 + 8) + 8, 5 * (32 * 4 + 8) + 8), BG)
    for k, frs in enumerate(all_frames):
        grid.alpha_composite(to_img(frs[0]).resize((128, 128), Image.NEAREST), (8 + (k % 5) * 136, 8 + (k // 5) * 136))
    grid.save(os.path.join(pv, 'creature.png'))
    counts['creature'] = len(meta['creature'])

    # ---- draghi ----
    dd = _dir(out, 'assets', 'draghi')
    meta = _anim_meta(draghi.ANIMS, 48, 48, 4)
    meta['draghi'] = list(draghi.KINDS)
    fly = []
    for kind in draghi.KINDS:
        frs = draghi.frames(kind)
        sheet([frs[a] for a in draghi.ANIMS], 48, 48, 4).save(os.path.join(dd, kind + '.png'))
        fly.append(frs['vola'] + frs['ruggito'])
    with open(os.path.join(dd, 'draghi.json'), 'w') as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    _gif(os.path.join(pv, 'draghi_animati.gif'), fly, 48, 3, 4)
    counts['draghi'] = len(draghi.KINDS)

    # ---- reliquie, interfaccia, presagi, titoli ----
    groups = icone.all_icons()
    dirs = {'reliquie': _dir(out, 'assets', 'reliquie'), 'ui': _dir(out, 'assets', 'ui'),
            'presagi': _dir(out, 'assets', 'presagi'), 'titoli': _dir(out, 'assets', 'titoli')}
    rel_meta = {}
    for g, items in groups.items():
        for name, (fr, sy) in items.items():
            to_img(icone.compose(fr, sy)).save(os.path.join(dirs[g], snake(name) + '.png'))
            if g == 'reliquie':
                if name in icone.RELIQUIE['normali']:
                    rel_meta[snake(name)] = {'nome': name, 'rarita': 'normale'}
                elif name in icone.RELIQUIE['rare']:
                    rel_meta[snake(name)] = {'nome': name, 'rarita': 'rara'}
                else:
                    drago = next(d for d, l in icone.RELIQUIE['draghi'].items() if name in l)
                    rel_meta[snake(name)] = {'nome': name, 'rarita': 'drago', 'drago': drago}
        counts[g] = len(items)
    with open(os.path.join(dirs['reliquie'], 'reliquie.json'), 'w') as f:
        json.dump(rel_meta, f, indent=2, ensure_ascii=False)
    S, pad = 5, 8
    rows = sum((len(d) + 9) // 10 for d in groups.values())
    im = Image.new('RGBA', (10 * (16 * S + pad) + pad, rows * (16 * S + pad) + pad), BG)
    r = 0
    for g, items in groups.items():
        for i, (n, (fr, sy)) in enumerate(items.items()):
            im.alpha_composite(to_img(icone.compose(fr, sy)).resize((16 * S, 16 * S), Image.NEAREST),
                               (pad + (i % 10) * (16 * S + pad), pad + (r + i // 10) * (16 * S + pad)))
        r += (len(items) + 9) // 10
    im.save(os.path.join(pv, 'reliquie_e_icone.png'))

    # ---- effetti ----
    ed = _dir(out, 'assets', 'effetti')
    emeta = {}
    prev = []
    for name, (fn, w, h, fps, loop) in effetti.EFFETTI.items():
        img, n = effetti.effetto_img(name)
        img.save(os.path.join(ed, name + '.png'))
        emeta[name] = {'frameWidth': w, 'frameHeight': h, 'frames': n, 'fps': fps, 'loop': loop}
        prev.append(img)
    for name, fn in effetti.STATICI.items():
        r_ = fn()
        img = to_img(r_[0], alpha=r_[1]) if isinstance(r_, tuple) else to_img(r_)
        img.save(os.path.join(ed, name + '.png'))
        emeta[name] = {'frameWidth': 16, 'frameHeight': 16, 'frames': 1, 'fps': 0, 'loop': False}
        prev.append(img)
    with open(os.path.join(ed, 'effetti.json'), 'w') as f:
        json.dump(emeta, f, indent=2, ensure_ascii=False)
    S = 4
    Wd = max(p.width for p in prev) * S + 20
    im = Image.new('RGBA', (Wd, sum(p.height * S + 10 for p in prev) + 10), PAL['H'] + (255,))
    y = 10
    for p in prev:
        im.alpha_composite(p.resize((p.width * S, p.height * S), Image.NEAREST), (10, y)); y += p.height * S + 10
    im.save(os.path.join(pv, 'effetti.png'))
    counts['effetti'] = len(emeta)

    # ---- arene ----
    ad = _dir(out, 'assets', 'arena')
    im = Image.new('RGB', (2 * 330 + 10, 3 * 210 + 10), PAL['P'])
    for i, area in enumerate(effetti.SKY):
        a = effetti.arena(area)
        a.save(os.path.join(ad, area + '.png'))
        im.paste(a.resize((320, 200), Image.NEAREST), (10 + (i % 2) * 330, 10 + (i // 2) * 210))
    im.save(os.path.join(pv, 'arene.png'))
    counts['arene'] = len(effetti.SKY)

    # ---- cornici 9-slice ----
    ud = dirs['ui']
    im = Image.new('RGBA', (440, 120), BG)
    x = 10
    for name, fn in effetti.CORNICI.items():
        t = fn()
        to_img(t).save(os.path.join(ud, name + '.png'))
        w = 160 if name == 'cornice_pannello' else 80
        im.alpha_composite(slice9(t, w // 2, 48 // 2).resize((w, 48), Image.NEAREST), (x, 10))
        im.alpha_composite(to_img(t).resize((48, 48), Image.NEAREST), (x, 66))
        x += w + 12
    im.save(os.path.join(pv, 'cornici.png'))
    counts['cornici'] = len(effetti.CORNICI)
    return counts
