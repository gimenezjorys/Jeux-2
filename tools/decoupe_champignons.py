"""Découpe la planche M18 (6 champignons sur fond sombre) en chapeau + pied séparés, fond transparent.
Le pied s'étire en jeu à la hauteur voulue ; le chapeau se cale sur le rayon de collision."""
import json
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

src = sys.argv[1] if len(sys.argv) > 1 else '_external/M18_champignons_chatgpt.png'
im = np.array(Image.open(src).convert('RGB')).astype(int)
names = ['t0', 't1', 't2', 't3', 'wild', 'lily']
out = 'public/assets/mush'
H, W = im.shape[0] // 2, im.shape[1] // 3
meta = {}
for k, n in enumerate(names):
    r, c = divmod(k, 3)
    cell = im[r * H:(r + 1) * H, c * W:(c + 1) * W]
    bg = cell.max(axis=2) < 95
    lab, _ = ndimage.label(bg)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    obj = ~np.isin(lab, list(border))
    lab2, n2 = ndimage.label(obj)
    sizes = ndimage.sum(obj, lab2, range(1, n2 + 1))
    keep = [i + 1 for i, v in enumerate(sizes) if v >= 0.02 * sizes.max()]
    obj = ndimage.binary_fill_holes(ndimage.binary_closing(np.isin(lab2, keep), iterations=6))
    ring = ndimage.binary_dilation(obj, iterations=7) & ~obj
    full = obj | ring
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    rgba[..., :3] = cell.clip(0, 255)
    rgba[obj, 3] = 255
    rgba[ring, :3] = (43, 27, 38)
    rgba[ring, 3] = 255
    ys, xs = np.nonzero(full)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    widths = full[y0:y1].sum(1)
    peak = int(np.argmax(widths))
    # bas du chapeau (pointes du rebord comprises) : dernière ligne encore à plus de la moitié de la largeur
    below = np.nonzero(widths[peak:] >= 0.5 * widths.max())[0]
    cut = peak + int(below.max()) + 1
    capw = int(widths.max())
    cap = Image.fromarray(rgba[y0:y0 + cut, x0:x1], 'RGBA')
    # pied : colonnes du pied mesurées plus bas, remonté de 30 px sous le chapeau (dessiné dessous)
    sxs = np.nonzero(full[y0 + cut + 10:y1].any(0))[0]
    sa, sb = sxs.min(), sxs.max() + 1
    st = rgba[y0 + cut - 30:y1, sa:sb].copy()
    stem = Image.fromarray(st, 'RGBA')
    cap.save(f'{out}/{n}_cap.png', optimize=True)
    stem.save(f'{out}/{n}_stem.png', optimize=True)
    # px de l'image : largeur du chapeau, sa hauteur, centre du pied par rapport au chapeau
    meta[n] = {'capW': capw, 'capH': cut, 'stemW': int(sb - sa), 'stemH': int(y1 - y0 - cut + 30),
               'stemDx': float((sa + sb) / 2 - (x0 + x1) / 2)}
print(json.dumps(meta))
