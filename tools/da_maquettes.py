"""Génère 3 maquettes de direction artistique (SVG) pour Ça Repousse. Usage : python3 tools/da_maquettes.py"""
import math, random, os
W, H, G = 1280, 720, 560  # G = ligne de sol
OUT = os.path.join(os.path.dirname(__file__), '..', 'maquettes')

STYLES = {
 'A_papier_decoupe': dict(
    nom='A — Papier découpé', sky=('#fbe9c6', '#f6c995'), sun='#fff6dc',
    hills=['#e9b98a', '#d99a73', '#b9785f'], ground='#7a4a3c', grass='#8fae5a',
    cap=['#e2574c', '#f08a4b', '#f2b84b', '#c94f7c', '#7e4fa3'], stem='#f7e7cf', dot='#fff6e6',
    seed='#6b8f3a', leaf='#9cc152', stroke=None, shadow=True, glow=False, ink='#4a2f28', ui='#fff6e6'),
 'B_contours_epais': dict(
    nom='B — Dessin animé à contours épais', sky=('#7fd4f5', '#c9f0ff'), sun='#fff27a',
    hills=['#a6e08a', '#6fc76a', '#3fa35a'], ground='#8a5a2e', grass='#5cc04a',
    cap=['#ff4d4d', '#ff9a2e', '#ffd23f', '#ff5fa2', '#9b5de5'], stem='#fff3d6', dot='#ffffff',
    seed='#ffcf3f', leaf='#5cc04a', stroke='#2b1b3a', shadow=False, glow=False, ink='#2b1b3a', ui='#ffffff'),
 'C_crepuscule_lumineux': dict(
    nom='C — Crépuscule lumineux', sky=('#141a3c', '#3b2a66'), sun='#f3e9ff',
    hills=['#2b2f63', '#232652', '#1a1c40'], ground='#11132c', grass='#1f2a55',
    cap=['#45f0d0', '#6ac8ff', '#b28cff', '#ff7ad9', '#ffe27a'], stem='#cfd6ff', dot='#ffffff',
    seed='#ffe9a8', leaf='#8df5c0', stroke=None, shadow=False, glow=True, ink='#e9ecff', ui='#e9ecff'),
}
# (x, palier 1..5)
MUSH = [(170, 2), (360, 1), (520, 3), (760, 2), (930, 5), (1130, 1)]
R = {1: 34, 2: 46, 3: 58, 4: 72, 5: 88}

def hill(y0, amp, freq, phase, col):
    pts = [f'0,{H}']
    for x in range(0, W + 21, 20):
        y = y0 + amp * math.sin(x * freq + phase) + amp * 0.4 * math.sin(x * freq * 2.7 + phase * 2)
        pts.append(f'{x},{y:.1f}')
    pts.append(f'{W},{H}')
    return f'<polygon points="{" ".join(pts)}" fill="{col}"/>'

def mushroom(s, x, t):
    r = R[t]; col = s['cap'][t - 1]; sw = f'stroke="{s["stroke"]}" stroke-width="6" stroke-linejoin="round"' if s['stroke'] else ''
    stem_h = r * 0.9; cy = G - stem_h
    f = ' filter="url(#sh)"' if s['shadow'] else (' filter="url(#gl)"' if s['glow'] else '')
    o = f'<g{f}>'
    o += f'<rect x="{x - r*0.28:.1f}" y="{cy:.1f}" width="{r*0.56:.1f}" height="{stem_h + 6:.1f}" rx="{r*0.2:.1f}" fill="{s["stem"]}" {sw}/>'
    o += f'<path d="M{x - r},{cy} A{r},{r*0.85:.1f} 0 0 1 {x + r},{cy} Q{x},{cy + r*0.28:.1f} {x - r},{cy} Z" fill="{col}" {sw}/>'
    rnd = random.Random(x)
    for i in range(t + 1):
        a = math.pi * (0.2 + 0.6 * (i + 0.5) / (t + 1)); d = r * rnd.uniform(0.45, 0.7)
        o += f'<circle cx="{x - d*math.cos(a):.1f}" cy="{cy - d*math.sin(a)*0.8:.1f}" r="{r*rnd.uniform(0.09, 0.15):.1f}" fill="{s["dot"]}" opacity="0.9"/>'
    if t == 5:
        o += f'<path d="M{x - r},{cy} Q{x},{cy + r*0.28:.1f} {x + r},{cy}" fill="none" stroke="#ffd95e" stroke-width="7" stroke-linecap="round"/>'
    return o + '</g>'

def seed(s, x, y, rot):
    sw = f'stroke="{s["stroke"]}" stroke-width="5"' if s['stroke'] else ''
    f = ' filter="url(#sh)"' if s['shadow'] else (' filter="url(#gl)"' if s['glow'] else '')
    eye = '#2b1b3a'
    return (f'<g transform="translate({x},{y}) rotate({rot})"{f}>'
      f'<path d="M-10,-22 Q-46,-52 -58,-18 Q-34,-10 -10,-22 Z" fill="{s["leaf"]}" {sw}/>'
      f'<path d="M10,-22 Q46,-52 58,-18 Q34,-10 10,-22 Z" fill="{s["leaf"]}" {sw}/>'
      f'<ellipse rx="26" ry="31" fill="{s["seed"]}" {sw}/>'
      f'<circle cx="-9" cy="-5" r="8" fill="#fff"/><circle cx="10" cy="-5" r="8" fill="#fff"/>'
      f'<circle cx="-7" cy="-4" r="4" fill="{eye}"/><circle cx="12" cy="-4" r="4" fill="{eye}"/>'
      f'<path d="M-7,11 Q1,19 9,11" fill="none" stroke="{eye}" stroke-width="3" stroke-linecap="round"/></g>')

def scene(key):
    s = STYLES[key]; random.seed(7)
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
         '<defs>',
         f'<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{s["sky"][0]}"/><stop offset="1" stop-color="{s["sky"][1]}"/></linearGradient>',
         '<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="7" stdDeviation="5" flood-color="#3a1f14" flood-opacity="0.35"/></filter>',
         '<filter id="gl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>',
         '</defs>', f'<rect width="{W}" height="{H}" fill="url(#sky)"/>']
    if s['glow']:
        for _ in range(90):
            o.append(f'<circle cx="{random.uniform(0, W):.0f}" cy="{random.uniform(0, 420):.0f}" r="{random.uniform(0.8, 2.4):.1f}" fill="#fff" opacity="{random.uniform(0.3, 0.9):.2f}"/>')
    o.append(f'<circle cx="1040" cy="130" r="62" fill="{s["sun"]}" opacity="0.95"{" filter=\"url(#gl)\"" if s["glow"] else ""}/>')
    for i, (y0, amp) in enumerate([(380, 46), (440, 36), (500, 26)]):
        g = hill(y0, amp, 0.006 + i * 0.002, i * 1.7, s['hills'][i])
        o.append(f'<g filter="url(#sh)">{g}</g>' if s['shadow'] else g)
    sw = f'stroke="{s["stroke"]}" stroke-width="6"' if s['stroke'] else ''
    o.append(f'<rect x="-10" y="{G}" width="{W + 20}" height="{H - G + 10}" fill="{s["ground"]}" {sw}/>')
    o.append(f'<rect x="-10" y="{G - 6}" width="{W + 20}" height="26" rx="12" fill="{s["grass"]}" {sw}/>')
    for x, t in MUSH: o.append(mushroom(s, x, t))
    # trajectoire : rebond sur le palier 3 (x=520) puis vol vers le palier 5
    pts = []
    for i in range(0, 26):
        u = i / 25; x = 520 + u * 380; y = (G - 58 * 0.9 - 50) - 330 * 4 * u * (1 - u) * (1 - 0.25 * u)
        pts.append((x, y))
    for i, (x, y) in enumerate(pts):
        if i % 2 == 0: o.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="5" fill="{s["ui"]}" opacity="{0.35 if i < 14 else 0.85}"/>')
    sx, sy = pts[13]
    o.append(seed(s, sx, sy - 6, 14))
    # spores qui s'envolent du dernier rebond
    for i in range(9):
        a = random.uniform(3.4, 6.0); d = random.uniform(30, 90)
        o.append(f'<circle cx="{520 + d*math.cos(a):.0f}" cy="{G - 110 + d*math.sin(a):.0f}" r="{random.uniform(4, 8):.1f}" fill="{s["cap"][2]}" opacity="0.9"/>')
    # HUD minimal sans texte : compteur de spores et barre de distance
    o.append(f'<g font-family="Verdana, sans-serif" font-weight="700" fill="{s["ui"]}">'
             f'<circle cx="52" cy="50" r="18" fill="{s["cap"][2]}" {sw}/><text x="82" y="62" font-size="34" {"stroke=\"" + s["stroke"] + "\" stroke-width=\"7\" paint-order=\"stroke\"" if s["stroke"] else ""}>1 240</text>'
             f'<rect x="{W - 420}" y="40" width="370" height="16" rx="8" fill="{s["ui"]}" opacity="0.3"/><rect x="{W - 420}" y="40" width="210" height="16" rx="8" fill="{s["cap"][2]}"/>'
             f'<text x="40" y="{H - 28}" font-size="22" opacity="0.9" fill="{s["ui"]}">{s["nom"]}</text></g>')
    o.append('</svg>')
    return '\n'.join(o)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for k in STYLES:
        open(os.path.join(OUT, k + '.svg'), 'w', encoding='utf-8').write(scene(k))
        print('écrit', k)
