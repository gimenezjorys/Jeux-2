"""Découpe une planche transparente de couches de décor (bandes horizontales séparées par du vide).
Chaque bande : silhouette pleine par colonne (vers le bas, ou vers le haut avec 'h' = plafond),
franges et halos retirés, recadrée sur ses colonnes pleines, largeur divisée par 2.
Usage : python3 -I tools/decoupe_couches.py planche.png sortie1.png[:h] sortie2.png[:h] ..."""
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import median_filter

src, outs = sys.argv[1], sys.argv[2:]
a = np.asarray(Image.open(src).convert('RGBA')).astype(float)
A = a[..., 3]
rows = (A > 128).sum(1)
bands, y, H = [], 0, A.shape[0]
while y < H:
    if rows[y] > 4:
        y0 = y
        while y < H and rows[y] > 4:
            y += 1
        if y - y0 > 30:
            bands.append((y0, y))
    y += 1
assert len(bands) == len(outs), f'{len(bands)} bandes trouvées pour {len(outs)} sorties : {bands}'
for (y0, y1), spec in zip(bands, outs):
    path, _, mode = spec.partition(':')
    b = a[y0:y1].copy()
    h, w = b.shape[:2]
    op = b[..., 3] > 200
    yy = np.arange(h)[:, None]
    if mode == 'h':  # plafond : plein du haut jusqu'au dernier pixel opaque
        edge = np.array([np.nonzero(op[:, x])[0].max() if op[:, x].any() else -1 for x in range(w)])
        edge = median_filter(edge, size=5, mode='nearest')
        full = yy <= edge[None, :]
        cols = op[int(op.sum(1).argmax())]
    else:  # sol : plein du premier pixel opaque jusqu'en bas
        edge = np.array([np.nonzero(op[:, x])[0].min() if op[:, x].any() else h for x in range(w)])
        edge = median_filter(edge, size=5, mode='nearest')
        full = yy >= edge[None, :]
        cols = op[int(op.sum(1).argmax())]
    # garde l'anticrénelage d'origine sur le contour, sinon plein ou vide
    alpha = np.where(full, np.maximum(b[..., 3], 255 * (yy != edge[None, :])), 0)
    b[..., 3] = alpha
    # recadre sur les colonnes pleines (bords coupés nets pour la répétition en miroir)
    xs = np.nonzero(cols)[0]
    b = b[:, xs.min() + 2 : xs.max() - 1]
    im = Image.fromarray(b.clip(0, 255).astype(np.uint8), 'RGBA')
    im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    im.save(path, optimize=True)
    print(path, im.size)
