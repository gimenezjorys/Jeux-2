"""Détoure une couche de collines M17 (fond noir + halo vert) : chaque colonne commence au 1er pixel de contour.
Usage : python3 -I tools/decoupe_collines.py entree.png sortie.png [voile 0..1]"""
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import median_filter

src, dst = sys.argv[1], sys.argv[2]
veil = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
a = np.asarray(Image.open(src).convert('RGB')).astype(float)
h, w, _ = a.shape
R, G = a[..., 0], a[..., 1]
# le halo s'éclaircit en descendant jusqu'au contour, qui est une chute nette de luminosité
V = a.sum(2)
d = np.zeros_like(V)
d[3:] = V[:-3] - V[3:]
edge = (d > 90) & (np.vstack([np.zeros((3, w)), V[:-3]]) > 120)
top = np.full(w, h - 1)
for x in range(w):
    ys = np.nonzero(edge[:, x])[0]
    if len(ys):
        top[x] = ys[0] - 2
top = median_filter(top, size=9, mode='nearest')
# encoches (contour raté sur quelques colonnes) : on reprend la silhouette lissée
wide = median_filter(top, size=61, mode='wrap')
top = np.where(top > wide + 12, wide, top)
alpha = np.zeros((h, w))
yy = np.arange(h)[:, None]
alpha[yy >= top[None, :]] = 1.0
# voile vers le ciel pour la profondeur (couche lointaine)
sky = np.array([212, 244, 255], float)
rgb = a * (1 - veil) + sky * veil
out = np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8)
# recadre : on garde depuis le plus haut sommet (un peu de marge)
y0 = max(0, int(top.min()) - 4)
Image.fromarray(out[y0:], 'RGBA').resize((w // 2, (h - y0) // 2), Image.LANCZOS).save(dst, optimize=True)
print('sommet', y0, 'taille', w // 2, (h - y0) // 2)
