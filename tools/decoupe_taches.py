"""Découpe une planche en grille irrégulière : lignes et colonnes trouvées par les vides entre objets clairs.
Chaque case est ensuite recadrée sur son contenu (fond noir opaque possible : il est rendu transparent).
Usage : python3 -I tools/decoupe_taches.py planche.png dossier nom1,nom2,... [taille_max]"""
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_fill_holes, label

src, out, names = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
hmax = int(sys.argv[4]) if len(sys.argv) > 4 else 128
im = Image.open(src).convert('RGBA')
px = np.asarray(im).astype(int)
A = (px[..., 3] > 128) & (px[..., :3].sum(2) > 150)


def segs(p, th=30):
    res, s = [], None
    for i, v in enumerate(list(p) + [0]):
        if v > th and s is None:
            s = i
        elif v <= th and s is not None:
            if i - s > 40:
                res.append((s, i))
            s = None
    return res


rows, cols = segs(A.sum(1)), segs(A.sum(0))
assert len(rows) * len(cols) == len(names), f'{len(rows)}x{len(cols)} cases pour {len(names)} noms'
for k, nm in enumerate(names):
    (y0, y1), (x0, x1) = rows[k // len(cols)], cols[k % len(cols)]
    m = 10  # marge pour le contour sombre
    c = im.crop((x0 - m, y0 - m, x1 + m, y1 + m))
    a = np.asarray(c).copy()
    dark = a[..., :3].sum(2) < 40
    # pixels noirs à l'extérieur : transparents (le contour intérieur reste)
    inside = binary_fill_holes(~dark & (a[..., 3] > 128))
    lab, _ = label(inside)
    inside = lab == np.bincount(lab.ravel())[1:].argmax() + 1  # la plus grande tache seule
    keep = binary_dilation(inside, iterations=4)
    a[..., 3] = np.where(keep, a[..., 3], 0)
    c = Image.fromarray(a.astype(np.uint8), 'RGBA')
    c = c.crop(c.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    kk = min(1, hmax / max(c.size))
    c = c.resize((round(c.width * kk), round(c.height * kk)), Image.LANCZOS)
    c.save(f'{out}/{nm}.png', optimize=True)
