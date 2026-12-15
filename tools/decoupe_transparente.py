"""Découpe une planche déjà transparente (grille régulière) : chaque case recadrée sur son contenu.
Usage : python3 -I tools/decoupe_transparente.py planche.png colonnes lignes dossier nom1,nom2,... [hauteur_max]"""
import sys

from PIL import Image

src, cols, rows, out, names = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5].split(',')
hmax = int(sys.argv[6]) if len(sys.argv) > 6 else 256
im = Image.open(src).convert('RGBA')
W, H = im.width / cols, im.height / rows
for k, n in enumerate(names):
    r, c = divmod(k, cols)
    cell = im.crop((round(c * W), round(r * H), round((c + 1) * W), round((r + 1) * H)))
    a = cell.getchannel('A').point(lambda v: 255 if v > 24 else 0)
    cell = cell.crop(a.getbbox())
    k2 = min(1, hmax / max(cell.size))
    cell = cell.resize((round(cell.width * k2), round(cell.height * k2)), Image.LANCZOS)
    cell.save(f'{out}/{n}.png', optimize=True)
    print(n, cell.size)
