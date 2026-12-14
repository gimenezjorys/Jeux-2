#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Ça Repousse — simulateur d'équilibrage (économie + piste persistante), version du 14/12/2026.

Rejoue la boucle de lancer de GDD.md (sections 4 à 7 et 9) avec des robots joueurs :
vol balistique à pas fixe 1/120 s (intégration exacte), battements, rebonds sur les
chapeaux (cercles), ricochets, crash, plantation, fusions, gain de spores, achats.
Les 4 règles de biome sont simulées (bulles, mares, vent, plafond), ainsi qu'une file
simplifiée de 30 objectifs.

Usage :
  python3 tools/sim_equilibrage.py                 # 300 parties par robot (moyen, bon), rapport complet, ~6 min sur 4 coeurs
  python3 tools/sim_equilibrage.py --n 40 --ligne  # réglage rapide : une ligne par robot
  python3 tools/sim_equilibrage.py --n 40 --set G=18 --set "LEN=[300,400,540,400]"
  python3 tools/sim_equilibrage.py --gdd-v1        # paramètres du GDD v1 (avant réglage)
  python3 tools/sim_equilibrage.py --layout 2      # autre disposition des biomes (sensibilité)
  python3 tools/sim_equilibrage.py --bots moyen,bon,moyen_glouton,bon_naif,debutant,moyen_sans_achat

Robots (dictionnaire BOTS) : bruit de visée et de battement tronqué à ±2,5 sigma, part de
battements ratés, mémoire du meilleur tir du biome ; le robot « bon » essaie en plus K tirs
sans bruit avant de lancer. Achats : « glouton » = le moins cher d'abord ; « naif » = au hasard
parmi ce qui est payable ; les deux achètent dès que possible.

Lecture d'une ligne --ligne : fin = parties finies ; minutes moyennes [p10-p90] ; lancers ;
(part en 60-90 min / part en 35-60 min) ; par biome lancers/minutes/durée moyenne d'un vol/part
des parties où la porte tombe en 10 lancers ou moins ; lancers de moins de 8 s après la minute 2 ;
lancers sans progrès et plus longue série ; champignons max dans 32 m et par biome ; spores.

Ce que le script NE mesure PAS : l'adresse d'un humain, le plaisir, la lisibilité réelle.
Le temps hors vol (visée, résultat, boutique) est une hypothèse (hors_vol, boutique dans BOTS).
Bibliothèque standard seulement. Déterministe : même graine, même partie.
"""
import argparse, bisect, json, math, random, statistics, sys, time
from multiprocessing import Pool

DT = 1.0 / 120.0
RG = 0.35                      # rayon de la graine
Y0 = 1.5                       # hauteur de départ
BIG = 10 ** 9
TICK, BOUNCE, RICO, CRASH, DOOR = range(5)

# ----------------------------------------------------------------------------
# Paramètres du GDD v1 (avant réglage) : option --gdd-v1
# ----------------------------------------------------------------------------
GDD_V1 = dict(
    G=20.0,
    V0=18.0, DV=2.0,                 # vitesse de lancer max, + par niveau de Puissance
    PMIN=0.30, AMIN=20.0, AMAX=70.0,
    VPLAF=30.0, VXMIN=5.0,
    E=0.85, KT=0.97, PHI=20.0,       # restitution normale, tangentielle, inclinaison max (°)
    FJ=8.0, FX=1.5, FCD=0.25,        # battement : +vy, +vx, délai
    RIC0=0,                          # ricochets offerts
    MASS=[1, 2, 4, 7, 11],
    R=[1.2, 1.6, 2.0, 2.5, 3.0],
    H=[1.0, 1.4, 1.8, 2.2, 2.6],
    VMIN=[13.0, 14.5, 16.0, 17.5, 19.0],
    DM=1.5,                          # distance de fusion à la plantation (au-delà du rayon)
    NEN_R=1.4, NEN_V=-3.0,           # nénuphar
    CAPN=60,                         # plafond de champignons par biome
    GERBE=50,
    LEN=[240.0, 280.0, 320.0, 360.0],
    MB=[1, 2, 3, 5],
    PORTE=200,
    START=[[(9, 2), (18, 2), (28, 1)], [(10, 2), (21, 1)], [(10, 2), (22, 1)], [(10, 2), (23, 1)]],
    # améliorations : (base, raison, niveau max)
    UP=dict(puissance=(40, 2.6, 8), battements=(80, 4.5, 5), ressort=(100, 4.3, 5),
            chapeau=(100, 4.3, 5), coque=(300, 10.0, 3), recolte=(60, 4.5, 5),
            apercu=(150, 5.0, 3)),
    COUTS=dict(puissance=[40, 100, 270, 700, 1800, 4800, 12000, 32000], battements=[80, 360, 1600, 7300, 33000],
               ressort=[100, 430, 1850, 8000, 34000], chapeau=[100, 430, 1850, 8000, 34000],
               coque=[300, 3000, 30000], recolte=[60, 270, 1200, 5500, 25000], apercu=[150, 750, 3750]),
    RECOLTE=0.25, CHAPEAU=0.10, RESSORT=1.0,
    OBJ_K=1.0,                       # multiplicateur des récompenses d'objectifs
    # règles de biome
    BUL_PAS=40.0, BUL_Y=(6.0, 9.0), BUL_R=1.0,
    MARE_PART=0.40, MARE_W=(8.0, 20.0),
    VENT_A=4.0, VENT_W=(30.0, 50.0), VENT_VXMIN=2.0,
    PLAF=14.0, PLAF_BAS=11.0, PLAF_W=(20.0, 30.0), PLAF_RAMPE=4.0,
    PLAF_E=0.3, PLAF_F=0.9,
    LAYOUT_SEED=20261214,
)

# ----------------------------------------------------------------------------
# Paramètres réglés par simulation (repris dans GDD.md, « vérifié par simulation »)
# ----------------------------------------------------------------------------
_S1 = [(9, 3), (18, 2), (28, 2), (45, 2), (62, 2), (80, 1), (100, 1)]
_S2 = [(10, 4), (21, 2), (36, 2), (50, 2), (80, 2), (110, 2), (140, 2)]
_S3 = [(10, 4), (22, 2), (50, 2), (80, 2), (110, 2), (140, 2), (170, 2)]
TUNED = dict(
    G=16.0,
    MASS=[1, 2, 3, 5, 8],
    DM=2.0,
    START=[_S1, _S2, _S3, _S3],
    LEN=[300.0, 400.0, 540.0, 400.0],
    MB=[1, 2, 3, 4],
    PLAF_F=1.0,
)
P = dict(GDD_V1, **TUNED)

# File fixe de 30 objectifs (hypothèse de simulation : familles Distance, Rebonds, Jardin, Vol).
# (type, seuil, récompense de base) ; récompense × M_biome du biome en cours.
OBJ = [('dist', 40, 50), ('reb', 2, 50), ('nb', 5, 50), ('dist', 60, 80), ('reb', 3, 80),
       ('pal', 3, 100), ('vol', 8, 100), ('dist', 100, 120), ('reb', 5, 120), ('nb', 10, 120),
       ('dist', 150, 150), ('vol', 12, 150), ('pal', 4, 200), ('reb', 8, 200), ('dist', 200, 200),
       ('nb', 15, 250), ('vol', 16, 250), ('reb', 10, 250), ('pal', 5, 300), ('dist', 240, 300),
       ('nb', 20, 300), ('reb', 12, 350), ('vol', 20, 350), ('dist', 280, 400), ('pal', 5, 400),
       ('reb', 15, 400), ('nb', 25, 450), ('vol', 25, 450), ('dist', 320, 500), ('reb', 20, 500)]

# Robots. Bruits tronqués à ±2,5 sigma. hors_vol / boutique : secondes (hypothèses).
BOTS = dict(
    moyen=dict(sig_ang=1.5, sig_pow=0.025, sig_flap=0.10, p_inatt=0.30, K=0, reuse=0.6,
               hors_vol=8.0, boutique=6.0, achat='naif'),
    bon=dict(sig_ang=0.7, sig_pow=0.012, sig_flap=0.05, p_inatt=0.08, K=6, reuse=1.0,
             hors_vol=6.0, boutique=4.0, achat='glouton'),
)
BOTS['moyen_glouton'] = dict(BOTS['moyen'], achat='glouton')
BOTS['bon_naif'] = dict(BOTS['bon'], achat='naif')
BOTS['moyen_sans_achat'] = dict(BOTS['moyen'], achat='aucun')
BOTS['debutant'] = dict(sig_ang=3.0, sig_pow=0.05, sig_flap=0.18, p_inatt=0.6, K=0, reuse=0.3,
                        hors_vol=10.0, boutique=8.0, achat='naif')


def cost(P, k, lvl):
    """Prix du niveau lvl+1 : tableau explicite P['COUTS'] s'il existe (le tableau du GDD fait foi),
    sinon base × raison^lvl arrondi à 2 chiffres significatifs."""
    if k in P.get('COUTS', ()):
        return P['COUTS'][k][lvl]
    base, ratio, _ = P['UP'][k]
    c = base * ratio ** lvl
    if c < 100:
        return int(round(c / 5.0) * 5)
    e = 10 ** (int(math.floor(math.log10(c))) - 1)
    return int(round(c / e) * e)


def tier(P, mass):
    t = 0
    for i, m in enumerate(P['MASS']):
        if mass >= m:
            t = i
    return t


# ----------------------------------------------------------------------------
# Disposition des biomes : identique pour tous les joueurs. La disposition de référence
# (--layout 0) est écrite en clair ci-dessous et reprise dans GDD.md section 7 ; elle est
# donnée jusqu'à 700 m et coupée à la longueur du biome. --layout N (N > 0) en tire une autre
# au hasard, pour mesurer la sensibilité.
# ----------------------------------------------------------------------------
BULLES = [(33.5, 7.0), (86.0, 6.5), (127.5, 8.0), (157.0, 7.5), (202.5, 6.0), (234.0, 8.0), (283.5, 7.5),
          (320.5, 6.5), (353.0, 6.5), (392.5, 8.5), (448.0, 8.5), (473.0, 9.0), (515.5, 6.5), (562.0, 7.0),
          (606.5, 8.0), (635.5, 6.5), (682.5, 6.0)]                      # (x, y) du centre
MARES = [(30.0, 38.0), (47.0, 65.0), (90.0, 105.0), (122.5, 141.0), (165.5, 185.0), (217.5, 231.0),
         (247.0, 255.0), (265.5, 278.5), (301.0, 310.0), (325.0, 342.0), (371.5, 391.0), (416.0, 424.5),
         (440.0, 458.5), (478.0, 492.5), (517.5, 528.5), (540.5, 552.0), (569.5, 581.5), (596.5, 607.0),
         (628.0, 644.5), (667.0, 685.0)]                                 # (début, fin)
VENT = [(30.0, 77.5, 1), (101.5, 145.5, -1), (166.5, 211.5, 1), (238.5, 286.0, 1), (320.5, 364.5, -1),
        (399.5, 436.0, 1), (471.0, 514.0, -1), (553.5, 591.0, 1), (627.0, 659.5, -1)]   # (début, fin, +1 arrière / -1 face)
PASSAGES = [(45.0, 73.5), (128.5, 153.0), (196.0, 218.5), (268.5, 294.0), (340.0, 361.0), (404.5, 429.5),
            (488.0, 517.0), (560.0, 583.5), (642.5, 666.0)]              # passages bas (début, fin)


class Layout:
    def __init__(self, P, kind, seed_shift=0):
        self.kind = kind
        self.L = P['LEN'][kind]
        if seed_shift == 0:
            L = self.L
            self.bub = [b for b in BULLES if b[0] < L - 10] if kind == 0 else []
            self.bx = [b[0] for b in self.bub]
            self.ponds = [(a, min(b, L - 5)) for a, b in MARES if a < L - 10] if kind == 1 else []
            self.pstart = [p[0] for p in self.ponds]
            self.wb = []; self.wa = []
            if kind == 2:
                self.wb = [0.0]; self.wa = [0.0]
                for a, b, sg in VENT:
                    if a < L:
                        self.wb += [a, b]; self.wa += [sg * P['VENT_A'], 0.0]
                self.wb.append(1e9)
            self.low = [z for z in PASSAGES if z[0] < L - 30] if kind == 3 else []
            self.lstart = [a for a, _ in self.low]
            self.ch = P['PLAF']; self.cl = P['PLAF_BAS']; self.cr = P['PLAF_RAMPE']
            return
        rng = random.Random(P['LAYOUT_SEED'] + 7919 * kind + seed_shift)
        self.bub = []; self.bx = []
        self.ponds = []; self.pstart = []
        self.wb = []; self.wa = []
        self.low = []; self.lstart = []
        L = self.L
        if kind == 0:
            x = P['BUL_PAS']
            while x < L - 10:
                self.bub.append((x + rng.uniform(-8, 8), rng.uniform(*P['BUL_Y'])))
                x += P['BUL_PAS']
            self.bub.sort(); self.bx = [b[0] for b in self.bub]
        elif kind == 1:
            x = 30.0                       # pas de mare dans les 30 premiers mètres
            part = P['MARE_PART']
            while x < L - 10:
                w = rng.uniform(*P['MARE_W'])
                self.ponds.append((x, min(x + w, L - 5)))
                x += w + w * (1 - part) / part * rng.uniform(0.7, 1.3)
            self.pstart = [p[0] for p in self.ponds]
        elif kind == 2:
            x = 30.0                       # zone calme au départ
            sign = 1
            self.wb = [0.0]; self.wa = [0.0]
            while x < L:
                w = rng.uniform(*P['VENT_W'])
                self.wb.append(x); self.wa.append(sign * P['VENT_A'])
                self.wb.append(x + w); self.wa.append(0.0)
                x += w + rng.uniform(20, 40)
                sign = -sign if rng.random() < 0.7 else sign
            self.wb.append(1e9)
        elif kind == 3:
            x = 45.0
            while x < L - 30:
                w = rng.uniform(*P['PLAF_W'])
                self.low.append((x, x + w))
                x += w + rng.uniform(35, 60)
            self.lstart = [a for a, _ in self.low]
            self.ch = P['PLAF']; self.cl = P['PLAF_BAS']; self.cr = P['PLAF_RAMPE']

    def in_pond(self, x):
        i = bisect.bisect_right(self.pstart, x) - 1
        return i >= 0 and x < self.ponds[i][1]

    def wind(self, x):
        return self.wa[bisect.bisect_right(self.wb, x) - 1]

    def ceil(self, x):
        ch, cl, cr = self.ch, self.cl, self.cr
        i = bisect.bisect_right(self.lstart, x + cr) - 1
        if i < 0:
            return ch
        a, b = self.low[i]
        if x < a:
            return ch - (ch - cl) * (x - (a - cr)) / cr
        if x <= b:
            return cl
        if x < b + cr:
            return cl + (ch - cl) * (x - b) / cr
        return ch


# ----------------------------------------------------------------------------
# Jardin
# ----------------------------------------------------------------------------
def base_r(P, m):
    return P['R'][tier(P, m[1])] * (P['NEN_R'] if m[2] else 1.0)


def plant(P, g, x, typ):
    """Plante en x. Fusions calculées sur le rayon de base (sans Chapeau large).
    Retourne (nouveau, palier_gagné, gerbe)."""
    best = None; bd = 1e9
    for m in g:
        d = abs(x - m[0])
        dm = P['DM5'] if (m[1] >= P['MASS'][-1] and P.get('DM5') is not None) else P['DM']
        if d < base_r(P, m) + dm and d < bd:
            best = m; bd = d
    new = up = gerbe = False
    if best is None:
        g.append([x, 1, typ]); g.sort(); new = True
    elif best[1] >= P['MASS'][-1]:
        gerbe = True
    else:
        t0 = tier(P, best[1]); best[1] += 1
        up = tier(P, best[1]) > t0
    ch = True
    while ch:
        ch = False
        for i in range(len(g) - 1):
            a, b = g[i], g[i + 1]
            if b[0] - a[0] < base_r(P, a) + base_r(P, b):
                big, sm = (a, b) if a[1] >= b[1] else (b, a)
                t0 = tier(P, big[1])
                big[1] = min(big[1] + sm[1], 10 ** 6)
                if tier(P, big[1]) > t0:
                    up = True
                g.remove(sm); ch = True
                break
    while len(g) > P['CAPN']:
        i = min(range(len(g) - 1), key=lambda j: g[j + 1][0] - g[j][0])
        a, b = g[i], g[i + 1]
        big, sm = (a, b) if a[1] >= b[1] else (b, a)
        big[1] += sm[1]; g.remove(sm)
    return new, up, gerbe


def view(P, g, lv):
    """Tableaux de collision pour un vol (rayon affiché = base × type × Chapeau large)."""
    k = 1.0 + P['CHAPEAU'] * lv['chapeau']
    xs = []; hs = []; Rs = []; rs = []; vm = []; tops = []
    for m in g:
        t = tier(P, m[1])
        r = P['R'][t] * k * (P['NEN_R'] if m[2] else 1.0)
        xs.append(m[0]); hs.append(P['H'][t]); rs.append(r); Rs.append((r + RG) ** 2)
        vm.append(P['VMIN'][t] + P['RESSORT'] * lv['ressort'] + (P['NEN_V'] if m[2] else 0.0))
        tops.append(P['H'][t] + r + RG + 0.02)
    return (xs, hs, Rs, rs, vm, tops, (max(rs) + RG) if rs else 0.0)


# ----------------------------------------------------------------------------
# Vol. État S = [x, y, vx, vy, tick, battements, ricochets, rebonds, masque_bulles,
#                 indice du dernier chapeau, décalage s, tick de fin de délai, contacts plafond]
# ----------------------------------------------------------------------------
def advance(P, S, V, B, stop):
    """Avance jusqu'à un événement ou jusqu'au tick `stop`. Ordre dans un pas :
    intégration -> vent -> bulles -> plafond -> chapeaux -> sol -> porte.
    Les sauts de plusieurs pas (montée, descente au-dessus de tout chapeau) donnent
    exactement le même état que les pas un à un (intégration exacte)."""
    x, y, vx, vy, tick, flaps, ric, nb, mask = S[0], S[1], S[2], S[3], S[4], S[5], S[6], S[7], S[8]
    xs, hs, Rs, rs, vm, tops, maxR = V
    G = P['G']; GDT = G * DT; kind = B.kind; Lx = B.L
    lo = -1; hi = -1; Ys = 0.0
    ax = B.wind(x) if kind == 2 else 0.0
    if kind == 2 and vx < P['VENT_VXMIN']:
        vx = P['VENT_VXMIN']          # Crêtes : vx ne descend jamais sous 2 m/s (y compris après un ricochet)
    sqrt = math.sqrt
    ev = TICK
    while True:
        if tick >= stop:
            ev = TICK; break
        if tick > 120 * 240:
            ev = CRASH; break
        n = 0
        if vy > 0.0:
            n = int(vy / GDT)
        else:
            if lo < 0:
                tg = (vy + sqrt(vy * vy + 2 * G * max(y - RG, 0.0))) / G
                xe = x + vx * tg + (2.0 * tg * tg if kind == 2 else 0.0)
                lo = bisect.bisect_left(xs, x - maxR)
                hi = bisect.bisect_right(xs, xe + maxR)
                Ys = max(tops[lo:hi]) if hi > lo else RG
            if y > Ys:
                n = int((vy + sqrt(vy * vy + 2 * G * (y - Ys))) / GDT) - 1
        if n > 1:
            if n > stop - tick:
                n = stop - tick
            if kind == 0:
                top = y + (vy * vy / (2 * G) if vy > 0 else 0.0)
                if top > 4.6 and B.bx:
                    i = bisect.bisect_left(B.bx, x - 1.4)
                    if i < len(B.bx):
                        d = B.bx[i] - 1.4 - x
                        n = min(n, int(d / (vx * DT))) if d > 0 else 0
            elif kind == 2:
                nbx = B.wb[bisect.bisect_right(B.wb, x)]
                vmx = vx + (ax * n * DT if ax > 0 else 0.0)
                n = min(n, int((nbx - x) / (vmx * DT)))
                if ax < 0:
                    n = min(n, int((vx - P['VENT_VXMIN']) / (-ax * DT)))
            elif kind == 3:
                if vy > 0:
                    if y + vy * vy / (2 * G) + RG > B.cl - 0.1:
                        yl = B.cl - 0.5 - RG
                        if y < yl:
                            n = min(n, int((vy - sqrt(vy * vy - 2 * G * (yl - y))) / GDT))
                        else:
                            n = 0
                elif y + RG > B.cl - 0.5:
                    n = 0
        if n > 1:
            T = n * DT
            x += vx * T + 0.5 * ax * T * T; y += vy * T - 0.5 * G * T * T
            vx += ax * T; vy -= G * T; tick += n
            if x >= Lx:
                ev = DOOR; break
            continue
        # --- un pas ---
        x += vx * DT + 0.5 * ax * DT * DT; y += vy * DT - 0.5 * GDT * DT
        vx += ax * DT; vy -= GDT; tick += 1
        if kind == 2:
            if vx < P['VENT_VXMIN']:
                vx = P['VENT_VXMIN']
            ax = B.wind(x)
        elif kind == 0:
            if y > 4.6 and B.bx:
                i = bisect.bisect_left(B.bx, x - 1.4)
                if i < len(B.bx) and not (mask >> i) & 1:
                    bx_, by_ = B.bub[i]
                    if (x - bx_) ** 2 + (y - by_) ** 2 < (P['BUL_R'] + RG) ** 2:
                        mask |= 1 << i
                        flaps += 1
        elif kind == 3:
            if y + RG > B.cl:
                c = B.ceil(x)
                if y + RG > c:
                    y = c - RG; vy = -P['PLAF_E'] * abs(vy); vx *= P['PLAF_F']; S[12] += 1
                    lo = -1
        if vy < 0.0:
            if lo < 0:
                tg = (vy + sqrt(vy * vy + 2 * G * max(y - RG, 0.0))) / G
                xe = x + vx * tg + (2.0 * tg * tg if kind == 2 else 0.0)
                lo = bisect.bisect_left(xs, x - maxR)
                hi = bisect.bisect_right(xs, xe + maxR)
                Ys = max(tops[lo:hi]) if hi > lo else RG
            if y <= Ys:
                hit = -1; hd = 1e9
                for i in range(lo, hi):
                    dy = y - hs[i]
                    if dy >= 0.0:
                        dx = x - xs[i]
                        d2 = dx * dx + dy * dy
                        if d2 < Rs[i] and d2 < hd:
                            hit = i; hd = d2
                if hit >= 0:
                    i = hit; r = rs[i]
                    dx = x - xs[i]; dy = y - hs[i]
                    s = dx / r
                    s = -1.0 if s < -1.0 else (1.0 if s > 1.0 else s)
                    ph = math.radians(s * P['PHI'])
                    sn = math.sin(ph); cs = math.cos(ph)
                    vn = vx * sn + vy * cs; vt = vx * cs - vy * sn
                    vn2 = min(max(P['E'] * abs(vn), vm[i]), P['VPLAF']); vt *= P['KT']
                    vx = max(P['VXMIN'], vt * cs + vn2 * sn); vy = -vt * sn + vn2 * cs
                    d = sqrt(hd) or 1.0; R = r + RG
                    x = xs[i] + dx / d * R; y = hs[i] + dy / d * R
                    nb += 1; S[9] = i; S[10] = s
                    ev = BOUNCE
                    if x >= Lx:
                        ev = DOOR
                    break
        if x >= Lx:
            ev = DOOR; break
        if y <= RG:
            if ric > 0 and abs(vy) > 4.0:
                vy = -0.5 * vy; vx *= 0.8; ric -= 1; y = RG
                if kind == 2 and vx < P['VENT_VXMIN']:
                    vx = P['VENT_VXMIN']
                ev = RICO
            else:
                ev = CRASH
            break
    S[0] = x; S[1] = y; S[2] = vx; S[3] = vy; S[4] = tick; S[5] = flaps; S[6] = ric; S[7] = nb; S[8] = mask
    return ev


def do_flap(P, S):
    S[3] = max(S[3], 0.0) + P['FJ']; S[2] += P['FX']; S[5] -= 1
    S[11] = S[4] + int(round(P['FCD'] / DT))


def tgauss(rng, sig):
    v = rng.gauss(0.0, sig)
    return max(-2.5 * sig, min(2.5 * sig, v))


def plan_flap(P, S, V, B, bot, rng, noisy, apercu):
    """Tick du prochain battement (ou BIG). Le robot regarde où il va tomber ;
    s'il rate un chapeau, il cherche l'instant de battement qui le pose sur un chapeau ;
    sinon il bat au dernier moment pour gagner de la distance."""
    if S[5] <= 0:
        return BIG
    T = S[:]
    ev = advance(P, T, V, B, BIG)
    if ev == BOUNCE or ev == DOOR:
        return BIG
    tc = T[4]
    t0 = max(S[4] + 1, S[11])
    if t0 >= tc:
        return BIG
    sig = bot['sig_flap'] * (0.7 if apercu >= 1 else 1.0) / DT
    last = max(t0, tc - 14)
    p_in = bot['p_inatt'] * (0.5 if apercu >= 3 else 1.0)
    if noisy and rng.random() < p_in:
        return max(t0, min(tc - 1, last + int(tgauss(rng, sig))))
    succ = []
    for tk in range(t0, tc, 12):
        T = S[:]
        advance(P, T, V, B, tk)
        do_flap(P, T)
        ev = advance(P, T, V, B, BIG)
        if ev == BOUNCE or ev == DOOR:
            succ.append(tk)
    if succ:
        # milieu de la plus longue plage d'instants gagnants (tolère l'erreur de rythme)
        best = (0, 0); a = 0
        for j in range(1, len(succ) + 1):
            if j == len(succ) or succ[j] - succ[j - 1] > 12:
                if j - a > best[0]:
                    best = (j - a, (succ[a] + succ[j - 1]) // 2)
                a = j
        tk = best[1]
        if noisy:
            tk += int(tgauss(rng, sig))
        return max(t0, min(tc - 1, tk))
    if noisy:
        last += int(tgauss(rng, sig))
    return max(t0, min(tc - 1, last))


def fly(P, V, B, lv, ang, pw, bot, rng, noisy=True):
    """Un lancer complet. Retourne (x, durée s, rebonds, porte, contacts plafond, battements utilisés)."""
    v0 = (P['V0'] + P['DV'] * lv['puissance']) * pw
    a = math.radians(ang)
    f0 = 1 + lv['battements']
    S = [0.0, Y0, v0 * math.cos(a), v0 * math.sin(a), 0, f0, P['RIC0'] + lv['coque'], 0, 0, -1, 0.0, 0, 0]
    ap = lv['apercu']
    while True:
        ft = plan_flap(P, S, V, B, bot, rng, noisy, ap)
        ev = advance(P, S, V, B, ft)
        if ev == TICK:
            if S[5] > 0:
                do_flap(P, S)
            continue
        if ev == BOUNCE or ev == RICO:
            continue
        return S[0], S[4] * DT, S[7], ev == DOOR, S[12]


# ----------------------------------------------------------------------------
# Visée
# ----------------------------------------------------------------------------
ANGLES = (20.0, 25.0, 30.0, 35.0, 40.0, 45.0, 52.0, 60.0)


def aim_candidates(P, V, B, lv, nmax):
    """Tirs dont le premier contact est un chapeau (ce que montrent les pointillés),
    classés par une estimation du saut suivant. Validés par la simulation elle-même."""
    xs, hs, Rs, rs, vm, tops, maxR = V
    G = P['G']; vmax = P['V0'] + P['DV'] * lv['puissance']
    raw = []
    for i in range(len(xs)):
        if xs[i] > vmax * vmax / G + 5:
            break
        for s in (0.0, 0.35):
            X = xs[i] + s * rs[i]
            R = rs[i] + RG
            Yc = hs[i] + math.sqrt(max(R * R - (s * rs[i]) ** 2, 0.0)) - Y0
            for ang in ANGLES:
                a = math.radians(ang); c = math.cos(a); tn = math.tan(a)
                den = 2 * c * c * (X * tn - Yc)
                if den <= 0:
                    continue
                v0 = math.sqrt(G * X * X / den)
                pw = v0 / vmax
                if pw > 1.0 or pw < P['PMIN']:
                    continue
                vx = v0 * c; vy = v0 * math.sin(a) - G * X / vx
                if vy >= 0:
                    continue
                ph = math.radians(s * P['PHI']); sn = math.sin(ph); cs = math.cos(ph)
                vn = vx * sn + vy * cs; vt = (vx * cs - vy * sn) * P['KT']
                vn2 = min(max(P['E'] * abs(vn), vm[i]), P['VPLAF'])
                vx2 = max(P['VXMIN'], vt * cs + vn2 * sn); vy2 = -vt * sn + vn2 * cs
                raw.append((X + vx2 * 2 * vy2 / G, ang, pw))
    raw.sort(reverse=True)
    out = []
    for sc, ang, pw in raw[:nmax * 4]:
        a = math.radians(ang); v0 = vmax * pw
        S = [0.0, Y0, v0 * math.cos(a), v0 * math.sin(a), 0, 0, 0, 0, 0, -1, 0.0, 0, 0]
        ev = advance(P, S, V, B, BIG)
        if ev == DOOR or (ev == BOUNCE and abs(S[10]) < 0.8):
            out.append((S[0] + S[2] * 2 * S[3] / G, ang, pw))
            if len(out) >= nmax:
                break
    out.sort(reverse=True)
    return out


def choose_aim(P, V, B, lv, bot, rng, mem):
    """mem = [angle, puissance, distance retenue] ou None (meilleur tir connu dans ce biome)."""
    if bot['K'] == 0:
        if mem and rng.random() < bot['reuse']:
            return mem[0], mem[1]
        c = aim_candidates(P, V, B, lv, 3)
        if not c:
            return 40.0, 1.0
        _, ang, pw = c[rng.randrange(len(c))]
        return ang, pw
    c = aim_candidates(P, V, B, lv, bot['K'])
    cands = [(a, p) for _, a, p in c]
    if mem:
        cands.append((mem[0], mem[1]))
    if not cands:
        return 40.0, 1.0
    best = None
    for a, p in cands:
        x, t, nb, door, _ = fly(P, V, B, lv, a, p, bot, rng, noisy=False)
        sc = x + (1000 if door else 0)
        if best is None or sc > best[0]:
            best = (sc, a, p)
    return best[1], best[2]


# ----------------------------------------------------------------------------
# Partie complète
# ----------------------------------------------------------------------------
def play(args):
    P, botname, seed, layout_shift = args
    bot = BOTS[botname]
    rng = random.Random(seed * 1000003 + sum(map(ord, botname)))
    lv = {k: 0 for k in P['UP']}
    spores = 0; tgame = 0.0
    qi = 0; active = [0, 1, 2]; nextq = 3     # objectifs
    log = []          # par lancer : (biome, t_début, durée, x, rebonds, porte, record, nouveau, palier, gerbe, n_champ, gain)
    per_biome = []
    earned_tot = 0; obj_tot = 0; nobj = 0
    for bi in range(4):
        B = Layout(P, bi, layout_shift)
        g = [[float(x), m, 0] for x, m in P['START'][bi]]
        best = 0.0; mem = None; n = 0; earned = 0; t_b0 = tgame; stuck = False
        while True:
            V = view(P, g, lv)
            ang, pw = choose_aim(P, V, B, lv, bot, rng, mem)
            a2 = max(P['AMIN'], min(P['AMAX'], ang + tgauss(rng, bot['sig_ang'] * (0.9 if lv['apercu'] >= 2 else 1.0))))
            p2 = max(P['PMIN'], min(1.0, pw * (1 + tgauss(rng, bot['sig_pow']))))
            x, t, nb, door, nceil = fly(P, V, B, lv, a2, p2, bot, rng)
            n += 1
            x = min(x, B.L)
            rec = x > best + 0.5
            if mem:
                mem[2] *= 0.97
            if mem is None or x > mem[2]:
                mem = [a2, p2, x]
            best = max(best, x)
            new = up = gerbe = False
            if not door:
                new, up, gerbe = plant(P, g, x, 1 if (bi == 1 and B.in_pond(x)) else 0)
            gain = int((x + 2 * nb) * P['MB'][bi] * (1 + P['RECOLTE'] * lv['recolte']))
            if door:
                gain += P['PORTE'] * P['MB'][bi]
            if gerbe:
                gain += P['GERBE'] * P['MB'][bi]
            # objectifs
            og = 0
            maxt = max(tier(P, m[1]) for m in g) + 1
            for j in range(3):
                while active[j] is not None:
                    kd, th, rw = OBJ[active[j]]
                    ok = ((kd == 'dist' and x >= th) or (kd == 'reb' and nb >= th) or (kd == 'nb' and len(g) >= th)
                          or (kd == 'pal' and maxt >= th) or (kd == 'vol' and t >= th))
                    if not ok:
                        break
                    og += int(rw * P['MB'][bi] * P['OBJ_K']); nobj += 1
                    active[j] = nextq if nextq < len(OBJ) else None
                    nextq += 1
                    break   # un objectif par emplacement et par lancer
            gain += og; obj_tot += og
            spores += gain; earned += gain
            log.append((bi, tgame, t, x, nb, door, rec, new, up, gerbe, len(g), gain))
            tgame += t + bot['hors_vol']
            # achats
            while bot['achat'] != 'aucun':
                aff = [(cost(P, k, lv[k]), k) for k in P['UP'] if lv[k] < P['UP'][k][2]]
                aff = [c for c in aff if c[0] <= spores]
                if not aff:
                    break
                c, k = min(aff) if bot['achat'] == 'glouton' else aff[rng.randrange(len(aff))]
                spores -= c; lv[k] += 1; tgame += bot['boutique']
            if door:
                tgame += 10.0
                break
            if n >= 500:
                stuck = True
                break
        earned_tot += earned
        per_biome.append(dict(n=n, minutes=(tgame - t_b0) / 60.0, champ=len(g), gain=earned,
                              lv=''.join(str(lv[k]) for k in P['UP']), stuck=stuck,
                              masses=[m[1] for m in g], xs=[m[0] for m in g],
                              nen=sum(1 for m in g if m[2])))
        if stuck:
            break
    return dict(bot=botname, seed=seed, log=log, biomes=per_biome, minutes=tgame / 60.0,
                fini=len(per_biome) == 4 and not per_biome[-1]['stuck'],
                reste=spores, gagne=earned_tot, obj=obj_tot, nobj=nobj, lv=dict(lv))


# ----------------------------------------------------------------------------
# Mesures
# ----------------------------------------------------------------------------
def pct(v, q):
    v = sorted(v)
    if not v:
        return float('nan')
    return v[min(len(v) - 1, int(q * len(v)))]


def analyse(P, res):
    out = {}
    fin = [r for r in res if r['fini']]
    out['n'] = len(res); out['finis'] = len(fin)
    mins = [r['minutes'] for r in fin]
    out['minutes'] = (statistics.mean(mins), pct(mins, 0.1), pct(mins, 0.5), pct(mins, 0.9), min(mins), max(mins)) if mins else None
    out['lancers'] = statistics.mean(len(r['log']) for r in fin) if fin else None
    out['parts'] = [sum(1 for m in mins if lo <= m <= hi) / max(len(mins), 1) for lo, hi in ((60, 90), (35, 60))]
    out['biomes'] = []
    for bi in range(4):
        bs = [r['biomes'][bi] for r in res if len(r['biomes']) > bi and not r['biomes'][bi]['stuck']]
        if not bs:
            out['biomes'].append(None); continue
        ls = [l for r in res for l in r['log'] if l[0] == bi]
        d = [l[2] for l in ls]
        out['biomes'].append(dict(
            lancers=(statistics.mean(b['n'] for b in bs), min(b['n'] for b in bs), max(b['n'] for b in bs)),
            minutes=(statistics.mean(b['minutes'] for b in bs), pct([b['minutes'] for b in bs], 0.1), pct([b['minutes'] for b in bs], 0.9)),
            champ=(statistics.mean(b['champ'] for b in bs), max(b['champ'] for b in bs)),
            gain=statistics.mean(b['gain'] for b in bs),
            vol=(statistics.mean(d), pct(d, 0.5), pct(d, 0.05), max(d)),
            lv=bs[len(bs) // 2]['lv'],
            tot=sum(1 for b in bs if b['n'] <= 10) / len(bs), np5=pct([b['n'] for b in bs], 0.05),
            p5=statistics.mean(sum(1 for m in b['masses'] if m >= P['MASS'][-1]) for b in bs),
            nen=statistics.mean(b['nen'] for b in bs)))
    # lancers courts après la minute 2, blocages, lancers « sans progrès »
    court = tot2 = 0; nop = 0; tot = 0; maxstall = 0; stall5 = 0; maxwin = 0; runaway = 0
    gerbes = 0; d2 = []
    stall_hist = {}
    maxlarge = 0; parties5 = 0
    for r in res:
        run = 0; cur = -1; runl = 0; p5 = False
        for l in r['log']:
            bi, t0, dur, x, nb, door, rec, new, up, gerbe, nch, gain = l
            if bi != cur:
                cur = bi; run = 0; runl = 0
            runl = runl + 1 if (gerbe and not rec) else 0
            maxlarge = max(maxlarge, runl)
            tot += 1
            if t0 >= 120.0:
                tot2 += 1; d2.append(dur)
                if dur < 8.0:
                    court += 1
            if dur > 90:
                runaway += 1
            gerbes += gerbe
            if door or rec or new or up:
                if run:
                    stall_hist[run] = stall_hist.get(run, 0) + 1
                run = 0
            else:
                nop += 1; run += 1
                if run == 5:
                    stall5 += 1
                maxstall = max(maxstall, run)
        for b in r['biomes']:
            xs = b['xs']
            j = 0
            for i in range(len(xs)):
                while xs[i] - xs[j] > 32.0:
                    j += 1
                maxwin = max(maxwin, i - j + 1)
    out['court'] = (court, tot2, pct(d2, 0.01), pct(d2, 0.05), pct(d2, 0.5), min(d2) if d2 else 0)
    out['sans_progres'] = nop / max(tot, 1)
    out['stall'] = (maxstall, stall5, len(res), maxlarge)
    out['nobj'] = statistics.mean(r['nobj'] for r in fin) if fin else None
    out['maxwin'] = maxwin; out['runaway'] = runaway; out['gerbes'] = gerbes / max(len(res), 1)
    out['gagne'] = statistics.mean(r['gagne'] for r in fin) if fin else None
    out['obj'] = statistics.mean(r['obj'] for r in fin) if fin else None
    out['reste'] = statistics.mean(r['reste'] for r in fin) if fin else None
    out['niv'] = statistics.mean(sum(r['lv'].values()) for r in fin) if fin else None
    return out


def courbes(res, pas=5):
    """Distance moyenne et nombre de champignons par tranche de `pas` lancers, par biome."""
    out = []
    for bi in range(4):
        acc = {}
        for r in res:
            k = 0
            for l in r['log']:
                if l[0] == bi:
                    a = acc.setdefault(k // pas, [0, 0.0, 0, 0.0])
                    a[0] += 1; a[1] += l[3]; a[2] += l[10]; a[3] += l[2]
                    k += 1
        out.append([(i * pas, a[1] / a[0], a[2] / a[0], a[3] / a[0], a[0]) for i, a in sorted(acc.items())])
    return out


def zones_mortes(res, P, w=10.0):
    """Tranches de 10 m où les crashs se concentrent : part max des crashs d'un biome dans une tranche."""
    out = []
    for bi in range(4):
        worst = 0.0; tot = 0; h = {}
        for r in res:
            hh = {}
            c = 0
            for l in r['log']:
                if l[0] == bi and not l[5]:
                    hh[int(l[3] // w)] = hh.get(int(l[3] // w), 0) + 1; c += 1
            if c >= 10:
                worst = max(worst, max(hh.values()) / c)
            for k, v in hh.items():
                h[k] = h.get(k, 0) + v
            tot += c
        top = sorted(h.items(), key=lambda kv: -kv[1])[:3]
        out.append((worst, [(int(k * w), v / max(tot, 1)) for k, v in top]))
    return out


def run(P, botname, n, seed0=0, layout_shift=0, procs=4):
    jobs = [(P, botname, seed0 + i, layout_shift) for i in range(n)]
    if procs <= 1:
        return [play(j) for j in jobs]
    with Pool(procs) as pool:
        return pool.map(play, jobs, chunksize=max(1, n // (procs * 4)))


def rapport(P, botname, res, detail=True):
    a = analyse(P, res)
    print('== robot %s : %d parties, %d finies' % (botname, a['n'], a['finis']))
    if a['minutes']:
        m = a['minutes']
        print('  fin : %.0f min en moyenne (p10 %.0f, médiane %.0f, p90 %.0f, min %.0f, max %.0f) ; %.0f lancers'
              % (m[0], m[1], m[2], m[3], m[4], m[5], a['lancers']))
        print('  part des parties finies en 60 à 90 min : %.0f %% ; en 35 à 60 min : %.0f %%' % (100 * a['parts'][0], 100 * a['parts'][1]))
    for bi, b in enumerate(a['biomes']):
        if b:
            print('  biome %d : lancers %.0f [%d-%d] ; %.1f min [p10 %.1f, p90 %.1f] ; champignons %.0f (max %d, paliers 5 : %.1f, nénuphars %.1f) ; gain %.0f ; vol moy %.1f s, médian %.1f, p5 %.1f, max %.0f ; niveaux %s ; porte en 10 lancers ou moins : %.0f %% des parties (p5 : %d lancers)'
                  % (bi + 1, b['lancers'][0], b['lancers'][1], b['lancers'][2], b['minutes'][0], b['minutes'][1], b['minutes'][2],
                     b['champ'][0], b['champ'][1], b['p5'], b['nen'], b['gain'], b['vol'][0], b['vol'][1], b['vol'][2], b['vol'][3], b['lv'], 100 * b['tot'], b['np5']))
    c = a['court']
    print('  lancers < 8 s après la minute 2 : %d / %d (%.1f %%) ; durée p1 %.1f s, p5 %.1f s, médiane %.1f s, min %.1f s'
          % (c[0], c[1], 100.0 * c[0] / max(c[1], 1), c[2], c[3], c[4], c[5]))
    print('  lancers sans progrès (ni record, ni nouveau champignon, ni palier gagné) : %.1f %% ; plus longue série %d ; séries de 5 ou plus : %d (sur %d parties) ; plus longue série de gerbes sans record : %d'
          % (100 * a['sans_progres'], a['stall'][0], a['stall'][1], a['stall'][2], a['stall'][3]))
    print('  champignons max dans 32 m : %d ; vols > 90 s : %d ; gerbes par partie : %.1f' % (a['maxwin'], a['runaway'], a['gerbes']))
    if a['gagne']:
        print('  spores gagnées %.0f (dont objectifs %.0f, %.1f objectifs remplis sur %d) ; reste à la fin %.0f ; niveaux achetés %.1f / %d'
              % (a['gagne'], a['obj'], a['nobj'], len(OBJ), a['reste'], a['niv'], sum(v[2] for v in P['UP'].values())))
    if detail:
        for bi, (w, top) in enumerate(zones_mortes(res, P)):
            print('  biome %d, crashs : pire part d\'une tranche de 10 m dans une partie %.0f %% ; tranches les plus chargées %s'
                  % (bi + 1, 100 * w, ', '.join('%d m : %.0f %%' % (x, 100 * v) for x, v in top)))
        for bi, cv in enumerate(courbes(res)):
            print('  biome %d, courbe (lancer : distance m / champignons / vol s) : ' % (bi + 1)
                  + ' | '.join('%d : %.0f / %.0f / %.0f' % (k, d, c, t) for k, d, c, t, nn in cv if nn >= len(res) * 0.3))
    return a


def ligne(P, botname, res):
    a = analyse(P, res)
    m = a['minutes']; c = a['court']
    bs = ' '.join('%d:%.0fL/%.0fm/%.0fs/t%.0f%%' % (i + 1, b['lancers'][0], b['minutes'][0], b['vol'][0], 100 * b['tot']) if b else '-' for i, b in enumerate(a['biomes']))
    print('%-8s fin %d/%d %s | %s | <8s %.1f%% p1 %.1f p5 %.1f min %.1f | sansprog %.0f%% serie %d (%d) | win %d champ %s | gagne %s reste %s niv %s' % (
        botname, a['finis'], a['n'], ('%.0f min [%.0f-%.0f] %.0fL (%.0f%%/%.0f%%)' % (m[0], m[1], m[3], a['lancers'], 100 * a['parts'][0], 100 * a['parts'][1])) if m else '-', bs,
        100.0 * c[0] / max(c[1], 1), c[2], c[3], c[5], 100 * a['sans_progres'], a['stall'][0], a['stall'][1], a['maxwin'],
        '/'.join('%.0f' % b['champ'][1] if b else '-' for b in a['biomes']),
        '%.0fk' % (a['gagne'] / 1000) if a['gagne'] else '-', '%.0fk' % (a['reste'] / 1000) if a['gagne'] else '-',
        '%.1f' % a['niv'] if a['niv'] else '-'), flush=True)


def couts(P):
    print('== coûts')
    tot = 0
    for k, (b, r, mx) in P['UP'].items():
        cs = [cost(P, k, i) for i in range(mx)]
        tot += sum(cs)
        print('  %-11s %s = %d' % (k, cs, sum(cs)))
    print('  total', tot)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--n', type=int, default=300)
    ap.add_argument('--bots', default='moyen,bon')
    ap.add_argument('--set', action='append', default=[], help='PARAM=valeur JSON, ex. G=18 ou "LEN=[240,280,320,360]"')
    ap.add_argument('--gdd-v1', action='store_true')
    ap.add_argument('--layout', type=int, default=0, help='décalage de graine de disposition (robustesse)')
    ap.add_argument('--procs', type=int, default=4)
    ap.add_argument('--bref', action='store_true')
    ap.add_argument('--ligne', action='store_true', help='une ligne par robot (réglage)')
    a = ap.parse_args()
    Q = dict(GDD_V1) if a.gdd_v1 else dict(P)
    for s in a.set:
        k, v = s.split('=', 1)
        v = json.loads(v)
        if k.startswith('UP.'):
            Q['UP'] = dict(Q['UP']); Q['UP'][k[3:]] = tuple(v)
            Q['COUTS'] = {c: t for c, t in Q['COUTS'].items() if c != k[3:]}
        elif k == 'KCOUT':      # multiplie tous les prix (essais d'économie)
            Q['COUTS'] = {c: [int(x * v) for x in t] for c, t in Q['COUTS'].items()}
        else:
            Q[k] = v
    if a.ligne:
        for b in a.bots.split(','):
            ligne(Q, b, run(Q, b, a.n, layout_shift=a.layout, procs=a.procs))
        return
    if not a.bref:
        couts(Q)
    t0 = time.time()
    for b in a.bots.split(','):
        res = run(Q, b, a.n, layout_shift=a.layout, procs=a.procs)
        rapport(Q, b, res, detail=not a.bref)
    print('(%.0f s)' % (time.time() - t0))


if __name__ == '__main__':
    main()
