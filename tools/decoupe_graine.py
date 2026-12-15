"""Découpe la planche M19 (graine, 6 poses sur fond sombre avec halos) : corps principal + feuilles vertes.
Les halos jaunes et étincelles détachées sont retirés ; le contour est refait."""
import numpy as np
from PIL import Image
from scipy import ndimage

im = np.array(Image.open('_external/M19_graine_poses_chatgpt.png').convert('RGB')).astype(int)
names = ['idle', 'pull', None, 'flap', 'bounce', 'crash']
H, W = im.shape[0] // 2, im.shape[1] // 3
for k, n in enumerate(names):
    if not n:
        continue
    r, c = divmod(k, 3)
    cell = im[r * H:(r + 1) * H, c * W:(c + 1) * W]
    R, G = cell[..., 0], cell[..., 1]
    lab, nl = ndimage.label(cell.max(axis=2) >= 150)
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, nl + 1))
    body = lab == 1 + int(np.argmax(sizes))
    green = (G > R + 25) & (G > 90)
    glab, gn = ndimage.label(green)
    near = ndimage.binary_dilation(body, iterations=25)
    keep = [i for i in range(1, gn + 1) if (near & (glab == i)).any() and (glab == i).sum() > 300]
    obj = body | np.isin(glab, keep)
    obj = ndimage.binary_fill_holes(ndimage.binary_closing(obj, iterations=6))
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
    canvas.resize((256, 256), Image.LANCZOS).save(f'public/assets/seed/{n}.png', optimize=True)
