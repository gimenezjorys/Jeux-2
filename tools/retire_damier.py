"""Retire un damier de transparence DESSINÉ (gris neutres) en remplissant depuis les bords ; sortie RGBA.
Usage : python3 -I tools/retire_damier.py image.png sortie.png"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int)
mx, mn = a.max(2), a.min(2)
neutral = (mx - mn <= 10) & (mn >= 130) & (mx <= 225)
lab, n = ndimage.label(neutral)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
# composantes touchant le bord + grosses composantes neutres (cases isolées du damier entre les bandes)
sizes = ndimage.sum(np.ones_like(lab), lab, range(n + 1))
bg = np.isin(lab, list(edge))
bg = ndimage.binary_closing(bg, iterations=2) | bg
out = np.dstack([a, np.where(bg, 0, 255)]).astype(np.uint8)
Image.fromarray(out).save(sys.argv[2])
print('fond', bg.mean())
