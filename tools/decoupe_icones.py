"""Découpe la planche d'icônes M16 (fond sombre non transparent) en 6 PNG transparents.
Fond = pixels sombres reliés au bord de la case ; le contour sombre est recréé par épaississement."""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src = sys.argv[1] if len(sys.argv) > 1 else '_external/M16_icones_chatgpt.png'
im = np.array(Image.open(src).convert('RGB')).astype(int)
names = ['flaps', 'wideCap', 'tempo', 'spring', 'spore', 'seed']
out = 'public/assets/ui'
H, W = im.shape[0] // 2, im.shape[1] // 3
for k, n in enumerate(names):
    r, c = divmod(k, 3)
    cell = im[r * H:(r + 1) * H, c * W:(c + 1) * W]
    bg = cell.max(axis=2) < 95
    lab, _ = ndimage.label(bg)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    obj = ~np.isin(lab, list(border))
    lab2, n2 = ndimage.label(obj)
    sizes = ndimage.sum(obj, lab2, range(1, n2 + 1))
    big = sizes.max()
    if k < 4:
        # médaillons : disque déduit de la plus grande pièce (l'anneau vert)
        ys, xs = np.nonzero(lab2 == 1 + int(np.argmax(sizes)))
        cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
        rad = max(ys.max() - ys.min(), xs.max() - xs.min()) / 2
        yy, xx = np.mgrid[0:H, 0:W]
        obj = (yy - cy) ** 2 + (xx - cx) ** 2 <= rad**2
    else:
        # sujets libres : toutes les pièces notables, joints sombres refermés
        keep = [i + 1 for i, v in enumerate(sizes) if v >= 0.02 * big]
        obj = np.isin(lab2, keep)
        obj = ndimage.binary_closing(obj, iterations=8)
        obj = ndimage.binary_fill_holes(obj)
    ring = ndimage.binary_dilation(obj, iterations=7) & ~obj
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    rgba[..., :3] = cell.clip(0, 255)
    rgba[obj, 3] = 255
    rgba[ring, :3] = (43, 27, 20)
    rgba[ring, 3] = 255
    img = Image.fromarray(rgba, 'RGBA')
    img = img.crop(img.getbbox())
    s = max(img.size)
    canvas = Image.new('RGBA', (s, s))
    canvas.paste(img, ((s - img.size[0]) // 2, (s - img.size[1]) // 2))
    canvas.resize((256, 256), Image.LANCZOS).save(f'{out}/{n}.png', optimize=True)
