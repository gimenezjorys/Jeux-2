"""Découpe une planche sur fond magenta (#FF00FF) en éléments détourés.
Usage : python3 -I tools/decoupe_magenta.py planche.png dossier_sortie [dilatation=6]
Écrit el_00.png, el_01.png… (ordre de lecture : lignes puis colonnes) et index.txt (boîtes)."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], Path(sys.argv[2])
dil = int(sys.argv[3]) if len(sys.argv) > 3 else 6
out.mkdir(parents=True, exist_ok=True)
a = np.asarray(Image.open(src).convert('RGB')).astype(np.int32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
# « magenta-ité » : r et b hauts, g bas ; alpha progressif sur le liseré
mag = np.clip(((np.minimum(r, b) - g) - 60) / 120.0, 0, 1)
alpha = (1 - mag) * 255
fg = alpha > 128
lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=dil))
boxes = []
for i, sl in enumerate(ndimage.find_objects(lab), 1):
    ys, xs = sl
    if (ys.stop - ys.start) * (xs.stop - xs.start) < 900:
        continue
    boxes.append((ys.start, xs.start, ys.stop, xs.stop, i))
# ordre de lecture approximatif
boxes.sort(key=lambda t: (t[0] // 120, t[1]))
rgba = np.dstack([a.clip(0, 255), alpha]).astype(np.uint8)
# défrange : retire le rose des pixels semi-transparents (on remplace par la couleur voisine sans magenta)
semi = (alpha > 0) & (alpha < 250)
rgba[semi, 0] = np.minimum(rgba[semi, 0], rgba[semi, 1] + 40)
rgba[semi, 2] = np.minimum(rgba[semi, 2], rgba[semi, 1] + 40)
lines = []
for k, (y0, x0, y1, x1, i) in enumerate(boxes):
    m = lab[y0:y1, x0:x1] == i
    crop = rgba[y0:y1, x0:x1].copy()
    crop[..., 3] = np.where(m, crop[..., 3], 0)
    Image.fromarray(crop).save(out / f'el_{k:02d}.png')
    lines.append(f'el_{k:02d} x={x0} y={y0} w={x1 - x0} h={y1 - y0}')
(out / 'index.txt').write_text('\n'.join(lines) + '\n')
print('\n'.join(lines))
