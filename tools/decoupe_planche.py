"""Découpe générale d'une planche (fond sombre non transparent) en PNG transparents carrés.
Usage : python3 -I tools/decoupe_planche.py planche.png colonnes lignes dossier nom1,nom2,... [taille] [seuil] [seul]
Fond = pixels sombres reliés au bord de la case ; le contour sombre est refait par épaississement."""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

src, cols, rows, out, names = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5].split(',')
size = int(sys.argv[6]) if len(sys.argv) > 6 else 256
thr = int(sys.argv[7]) if len(sys.argv) > 7 else 95
# « seul » : ne garder que la pièce principale (halos et étincelles détachés retirés)
only = len(sys.argv) > 8 and sys.argv[8] == 'seul'
im = np.array(Image.open(src).convert('RGB')).astype(int)
H, W = im.shape[0] // rows, im.shape[1] // cols
for k, n in enumerate(names):
    if not n or n == '-':
        continue
    r, c = divmod(k, cols)
    cell = im[r * H:(r + 1) * H, c * W:(c + 1) * W]
    bg = cell.max(axis=2) < thr
    lab, _ = ndimage.label(bg)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    obj = ~np.isin(lab, list(border))
    lab2, n2 = ndimage.label(obj)
    sizes = ndimage.sum(obj, lab2, range(1, n2 + 1))
    keep = [i + 1 for i, v in enumerate(sizes) if v >= (sizes.max() if only else 0.02 * sizes.max())]
    obj = ndimage.binary_fill_holes(ndimage.binary_closing(np.isin(lab2, keep), iterations=6))
    ring = ndimage.binary_dilation(obj, iterations=7) & ~obj
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    rgba[..., :3] = cell.clip(0, 255)
    rgba[obj, 3] = 255
    rgba[ring, :3] = (43, 27, 38)
    rgba[ring, 3] = 255
    img = Image.fromarray(rgba, 'RGBA')
    img = img.crop(img.getbbox())
    s = max(img.size)
    canvas = Image.new('RGBA', (s, s))
    canvas.paste(img, ((s - img.size[0]) // 2, (s - img.size[1]) // 2))
    canvas.resize((size, size), Image.LANCZOS).save(f'{out}/{n}.png', optimize=True)
    print(n, img.size)
