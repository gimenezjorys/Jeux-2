"""Vignette itch.io : image M29 + titre « Boingarden » en Baloo 2 (OFL).
Usage : python3 -I tools/vignette.py source.png police.woff sortie_dossier"""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

src, font_path, out = sys.argv[1:4]
for w, h, name in [(1260, 1000, 'vignette@2x.png'), (630, 500, 'vignette.png')]:
    im = Image.open(src).convert('RGB').resize((w, h), Image.LANCZOS)
    k = w / 630
    font = ImageFont.truetype(font_path, int(84 * k))
    title = 'Boingarden'
    d = ImageDraw.Draw(im)
    bx = d.textbbox((0, 0), title, font=font, stroke_width=int(7 * k))
    tw = bx[2] - bx[0]
    x = (w - tw) / 2 - bx[0]
    y = int(14 * k) - bx[1]
    # ombre douce sous le titre
    sh = Image.new('L', im.size, 0)
    ImageDraw.Draw(sh).text((x + 4 * k, y + 7 * k), title, font=font, fill=150, stroke_width=int(7 * k), stroke_fill=150)
    sh = sh.filter(ImageFilter.GaussianBlur(4 * k))
    im.paste(Image.new('RGB', im.size, (43, 27, 58)), (0, 0), sh)
    d = ImageDraw.Draw(im)
    d.text((x, y), title, font=font, fill=(255, 210, 63), stroke_width=int(7 * k), stroke_fill=(43, 27, 58))
    im.save(f'{out}/{name}', optimize=True)
