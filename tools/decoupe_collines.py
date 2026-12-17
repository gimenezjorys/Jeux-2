"""Découpe une image ChatGPT de collines (fond transparent, 2 bandes) en w{id}_far.webp et w{id}_near.webp (largeur 1084).
Usage : python3 -I tools/decoupe_collines.py image.png id"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, bid = sys.argv[1], sys.argv[2]
im = np.array(Image.open(src).convert('RGBA'))
a = im[:, :, 3]
# miettes : ne garder que les grosses composantes opaques (les poussières entre les bandes disparaissent)
lab, n = ndimage.label(a > 40)
sizes = ndimage.sum(np.ones_like(lab), lab, range(n + 1))
keep = np.isin(lab, np.nonzero(sizes > 4000)[0]) & (lab > 0)
keep = ndimage.binary_dilation(keep, iterations=2)
im[:, :, 3] = np.where(keep, a, 0)
rows = (im[:, :, 3] > 128).sum(1) > 20
bands, y = [], 0
while y < len(rows):
    if rows[y]:
        y0 = y
        while y < len(rows) and rows[y]:
            y += 1
        if y - y0 > 40:
            bands.append((y0, y))
    y += 1
assert len(bands) == 2, bands
# élargir chaque bande tant qu'il reste un pixel opaque (pointes des sapins, glaçons)
anyrow = (im[:, :, 3] > 40).any(1)
for k, (y0, y1) in enumerate(bands):
    while y0 > 0 and anyrow[y0 - 1]:
        y0 -= 1
    while y1 < len(anyrow) and anyrow[y1]:
        y1 += 1
    bands[k] = (y0, y1)
for name, (y0, y1) in zip(['far', 'near'], bands):
    strip = im[y0:y1]
    cols = np.nonzero((strip[:, :, 3] > 40).sum(0))[0]
    strip = strip[:, cols[0]:cols[-1] + 1]
    h = round(strip.shape[0] * 1084 / strip.shape[1])
    out = Image.fromarray(strip).resize((1084, h), Image.LANCZOS)
    out.save(f'public/assets/bg/w{bid}_{name}.webp', quality=86, method=6)
    print(name, (y0, y1), '->', out.size)
