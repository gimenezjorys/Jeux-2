"""Convertit les PNG de public/assets en WebP (qualité 90, alpha sans perte) puis supprime les PNG.

Les outils de découpe écrivent encore des PNG : lancer ce script après eux.
Mesure du 16/12/2026 (M44, M45) : 6,85 Mo de PNG -> 1,39 Mo de WebP pour 110 images.
Usage : python3 tools/en_webp.py [dossier]   (par défaut public/assets)
"""
import glob
import os
import sys

from PIL import Image

root = sys.argv[1] if len(sys.argv) > 1 else 'public/assets'
avant = apres = n = 0
for f in sorted(glob.glob(os.path.join(root, '**', '*.png'), recursive=True)):
    out = f[:-4] + '.webp'
    im = Image.open(f)
    im.load()
    im.save(out, 'WEBP', quality=90, method=6, alpha_quality=100)
    avant += os.path.getsize(f)
    apres += os.path.getsize(out)
    os.remove(f)
    n += 1
print(f'{n} images : {avant / 1e6:.2f} Mo -> {apres / 1e6:.2f} Mo')
