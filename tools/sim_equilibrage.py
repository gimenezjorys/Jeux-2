#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Boingarden — simulateur d'équilibrage, version du 15/12/2026 (GDD v1.2, décisions D1 à D12).

Rejoue la boucle de lancer de GDD.md (sections 4 à 7 et 9) avec des robots joueurs :
vol à pas fixe 1/120 s (intégration exacte), battements, rebond parfait, rebonds sur les
chapeaux (cercles), crash, plantation, fusions, relais de mi-biome, gains,
achats, les 4 règles de biome et la liste d'objectifs du GDD 9 (la même, type par type).

Usage :
  python3 tools/sim_equilibrage.py                 # rapport complet : 300 parties (moyen, bon), 60 (autres robots),
                                                   # 60 par amélioration interdite ; tableau cibles / mesures à la fin
  python3 tools/sim_equilibrage.py --n 40 --ligne  # réglage rapide : une ligne par robot
  python3 tools/sim_equilibrage.py --n 40 --ligne --set G=18 --set "LEN=[240,300,360,300]"
  python3 tools/sim_equilibrage.py --bots moyen --n 60 --sans-valeur

Robots (dictionnaire BOTS), tous à graine :
  moyen           visée bruitée, 30 % de battements non visés, tente le rebond parfait 6 fois sur 10, achète au hasard
  bon             bruit divisé par deux, essaie quelques tirs « de tête », tente presque tous les rebonds parfaits
  dernier_moment  = bon, mais battements jamais visés (toujours au dernier moment) et aucun rebond parfait (critère D1)
  tir_fixe        = moyen, mais toujours le même tir (40°, 100 %)
  sans_plantation = moyen, mais un crash ne plante rien (que vaut la piste ?)

Ce que le script NE mesure PAS : l'adresse d'un humain, le plaisir, la lisibilité réelle, la caméra.
Le temps hors vol (visée, résultat, boutique) est une hypothèse (hors_vol, boutique dans BOTS).
Bibliothèque standard seulement. Déterministe : même graine, même partie.
"""
import argparse, bisect, json, math, os, random, statistics, sys, time
from multiprocessing import Pool

DT = 1.0 / 120.0
RG = float(os.environ.get('SIM_RG', '0.35'))   # rayon de collision de la graine (SIM_RG pour un essai)
Y0 = 1.5                       # hauteur de départ
BIG = 10 ** 9
TICK, BOUNCE, CRASH, DOOR = range(4)
UPS = ('puissance', 'battements', 'ressort', 'chapeau', 'tempo', 'plongeon', 'foulee')   # foulee : étude M59 (plafond vx)      # D4 : Récolte, Coque et Aperçu retirées

# ----------------------------------------------------------------------------
# Paramètres (GDD v1.2). Le GDD fait foi ; toute valeur changée ici doit l'être là-bas.
# ----------------------------------------------------------------------------
P = dict(
    G=16.0,
    V0=18.0, DV=2.0,                 # vitesse de lancer max, + par niveau de Puissance
    PMIN=0.30, AMIN=20.0, AMAX=70.0,
    ICE=None, ICE_E=0.55, ICE_KT=1.08, ICE_CAP=1.15, ICE_W=0.8, ICE_RAD=4.0, ICE_COMBO=3, ICE_REACH=1.5,   # étude Hiver (tools/etude_hiver.py), inactive ici
    VPLAF=30.0, VXMIN=5.0, VXMAX=9.0, VXVENT=10.0,   # D2 : vitesse horizontale plafonnée (hors vent / vent arrière compris)
    E=0.85, KT=0.97, PHI=30.0,       # restitution normale, tangentielle, inclinaison max (°) — D1 : 30°
    BATT0=0,                         # battements en stock sans amélioration
    FJ=8.0, FX=0.0,                  # battement : +vy, +vx ; un seul battement entre deux contacts
    PARF_W=0.10, PARF_DW=0.015, PARF_K=1.15,  # 16/12 : DW 0,01 avant. D1 : fenêtre du rebond parfait (s), + par niveau de Tempo, gain de sortie
    PARF_DK=0.05, PARF_NMAX=4, PARF_DNMAX=0.0, TEMPO_K=0.05, TEMPO_DCAP=0.5,   # 16/12 : Tempo renforce aussi chaque parfait       # série de parfaits : + gain par cran (au-delà du 1er), crans comptés au plus
    BON_W=0.08,                      # palier « bon » : marge après la fenêtre du parfait, et après le contact
    PARF_VX=6.5, PARF_DVX=0.25, PARF_DCAP=2.0, PARF_VXDE=-0.3,      # série de parfaits : vx de sortie minimale, + par cran (borné par VXMAX)
    MASS=[1, 2, 3, 5],               # D6 : 4 paliers
    R=[1.2, 1.6, 2.0, 2.5],
    H=[1.0, 1.4, 1.8, 2.2],
    VMIN=[13.0, 14.5, 16.0, 17.5],
    DM=2.0,                          # distance de fusion à la plantation (au-delà du rayon de base)
    X_PLANT_MIN=6.0,                 # D11 : abscisse de plantation minimale, comptée depuis le lance-pierre
    NEN_R=1.4, NEN_V=-3.0,           # nénuphar
    NEN_FLEUR=5.0,                   # livraison 2, Marais : seconde moitié, un parfait sur un nénuphar le fait fleurir (vMin -3 -> +2)
    CAPN=100,                        # plafond de champignons par biome (60 avant la livraison 1, biomes ×2)
    # Livraison 1 (16/12/2026) : biomes ×2, la disposition d'origine (LEN0) répétée ; 3 relais ; gains ×0,55,
    # distance ramenée à la longueur d'origine (le bout du biome rapporte ce qu'il rapportait).
    LEN=[569.0, 702.0, 726.0, 593.0],   # M59 (16/12) : ×1,21 (round(LEN0 × 2 × 1,21), comme biomes.ts)
    LEN0=[235.0, 290.0, 300.0, 245.0],
    CRISTAUX=[[], [], [], [[300, 306], [398, 404], [444, 450]]],
    ASCENDANTS=[[], [], [[399, 405], [453, 459], [532, 538]], []],   # livraison 2, Crêtes : colonnes ascendantes
    UP_V=13.0,                       # vitesse verticale donnée par une colonne (sous VENT_Y, une fois par colonne et par vol)   # livraison 2, Grotte : plaques qui rendent un battement
    RELAIS=[0.25, 0.5, 0.75],        # D3 : relais à ces fractions de la longueur (le 1er = l'ancien relais de mi-biome)
    GAIN_K=0.55,                     # coefficient des gains d'un lancer (distance, rebonds, ciel, objectifs ; pas la porte)
    MB=[1, 2, 3, 4],
    PORTE=200,
    # champignons sauvages : (x, masse, numéro du lancer après lequel il pousse ; 0 = présent d'entrée)
    START=[[(8, 2, 0), (14, 2, 0), (20, 2, 0), (36, 1, 1), (50, 2, 1), (66, 1, 1), (84, 2, 1), (104, 1, 1)],
           [(10, 2, 0), (21, 2, 0), (40, 2, 0), (75, 2, 0), (110, 2, 0)],
           [(10, 2, 0), (22, 2, 0), (50, 2, 0), (80, 2, 0), (110, 2, 0)],
           [(10, 2, 0), (22, 2, 0), (50, 2, 0), (80, 2, 0), (110, 2, 0)]],
    START_RELAIS=[(9, 2), (19, 2), (30, 1)],     # sauvages qui poussent après le relais, x compté depuis le relais
    # améliorations : effet par niveau
    CHAPEAU=0.06, RESSORT=1.0,                  # 16/12 (Tempo/Chapeau) : 0,03 avant
    # vague 4 : 0,01 et 0,5 un temps, rendus (revue) ; Tempo 0,02 avant
    COUTS=dict(puissance=[],      # v1.2b : Puissance retirée (valeur mesurée nulle une fois la vitesse horizontale plafonnée)
               # 16/12/2026 : moitié haute ×1,2 (moins de temps sans achat en fin de partie, D4)
               # 16/12 (Tempo/Chapeau) : tous les prix ×1,25 arrondis, Tempo divisé par 2 avant
               battements=[75, 375, 750, 1125, 1950, 2700, 3900, 5400],
               ressort=[110, 250, 625, 1075, 1625],
               chapeau=[190, 375, 625, 875, 1125, 1375, 1625, 1875, 2550, 2875, 3300, 3875, 4500, 5250, 6000, 6875],
               tempo=[125, 275, 475, 650, 1075, 1450, 2025, 2775],
               plongeon=[1125, 2375, 3750],
               foulee=[325, 750, 1375, 2250, 3375, 4750]),   # M59 (16/12) : Foulée, plafond horizontal +DVX par niveau
    DVX=1.5,    # livraison 3 : ouvert dès le Marais (biome 2)
    PLONGEON_DES=1,                  # indice du premier biome où le plongeon s'achète
    PL_V0=7.5, PL_DV=2.5,            # livraison 3 : vitesse de descente du plongeon au niveau n (10 ; 12,5 ; 15)
    INTERDIT=None,                   # amélioration rendue inachetable (mesure de sa valeur)
    OBJ_R=dict(dist=20, reb=20, nb=20, parf=20, pal=40, bul=30, nen=30, vent=30, voute=30),
    OBJ_BLOQUE=10,                   # D5 : un objectif non rempli après 10 lancers est remplacé
    PAL_MAX=3,                       # palier le plus haut demandé par un objectif
    FUSION_GARANTIE=3,               # D7 : lancer auquel la première fusion est forcée si elle n'a pas eu lieu
    AIDE_LANCERS=3, AIDE_MARGE=0.15, # D7 : aide à la visée
    # règles de biome
    BUL_R=1.5,
    VENT_A=2.0, VENT_Y=6.0, VENT_VXMIN=5.0,      # D8 : vent seulement au-dessus de VENT_Y
    PLAF=11.0, PLAF_BAS=8.0, PLAF_RAMPE=4.0, PLAF_E=0.3,
    # ciel habité (GDD 17.1 point 3) : arcs de bouffées (1 × M) et spores dorées (25 × M), une fois par lancer
    CIEL=True,
    CIEL_RP=0.6, CIEL_RD=0.6, CIEL_VP=1, CIEL_VD=25,
    CIEL_DE=2.0, CIEL_DXMIN=4.0, CIEL_GAP=18.0, CIEL_PM=500, CIEL_NMIN=6, CIEL_NMAX=10,
    CIEL_D0=45.0, CIEL_DD=58.0, CIEL_DJ=15,
    ROSEE=4,                         # goutte de rosée : gagnée tous les 4 parfaits de suite, sauve la série au prochain raté
)
# Vague 4 : champignons spéciaux (src/data/specials.ts, mêmes valeurs ; GDD 17.1 point 4). Places fixes par biome.
# Puissances réduites après équilibrage (16/12/2026) : 1 marguerite + 1 polypore par biome, sorties plus douces.
P.update(
    SPEC_M=[[28.0], [26.0], [35.0], [33.0]],                          # marguerites trampoline (x)
    SPEC_P=[[160.0], [200.0], [200.0], [175.0]],                      # polypores inclinés (x)
    SPEC_D=[[200.0], [], [], []],                                        # pissenlit : Pré seulement
    SPEC_D2=[[364.0, 390.0, 416.0], [], [], []],     # livraison 2, Pré : chaîne de pissenlits (remplace le répété de 435 m)
    SPEC_M_R=1.1, SPEC_M_H=1.4, SPEC_M_V=12.5, SPEC_M_A=45.0, SPEC_M_VP=14.0, SPEC_M_AP=40.0,
    SPEC_P_R=1.2, SPEC_P_H=1.9, SPEC_P_PHI=25.0, SPEC_P_K=1.1, SPEC_P_KP=1.1,
    SPEC_P_AMIN=20.0, SPEC_P_AMAX=70.0, SPEC_P_VMIN=9.0, SPEC_P_VXMAX=9.0,
    SPEC_S_DX=-1.94, SPEC_S_H=2.36, SPEC_S_R=0.9,                      # dessus de la souche du polypore (16/12, SIM 7)
    SPEC_D_Y=4.2, SPEC_D_R=1.0, SPEC_D_V=12.0, SPEC_D_A=15.0, SPEC_D_T=180,
    SPEC_CLEAR=1.5, SPEC_CLEAR_CAP=1.2,
)

# Robots. Bruits tronqués à ±2,5 sigma. hors_vol / boutique : secondes (hypothèses).
BOTS = dict(
    moyen=dict(sig_ang=1.5, sig_pow=0.025, sig_flap=0.10, sig_tap=0.07, p_inatt=0.30, p_parf=0.6, K=0, reuse=0.6,
               hors_vol=8.0, boutique=6.0, achat='naif', visee='libre', plante=True),
    bon=dict(sig_ang=0.7, sig_pow=0.012, sig_flap=0.05, sig_tap=0.035, p_inatt=0.08, p_parf=0.9, K=6, reuse=1.0,
             hors_vol=6.0, boutique=4.0, achat='glouton', visee='libre', plante=True),
)
BOTS['dernier_moment'] = dict(BOTS['bon'], p_inatt=1.0, p_parf=0.0)
BOTS['tir_fixe'] = dict(BOTS['moyen'], visee='fixe')
BOTS['sans_plantation'] = dict(BOTS['moyen'], plante=False)
BOTS['moyen_glouton'] = dict(BOTS['moyen'], achat='glouton')
BOTS['moyen_sans_achat'] = dict(BOTS['moyen'], achat='aucun')
BOTS['debutant'] = dict(BOTS['moyen'], sig_ang=3.0, sig_pow=0.05, sig_flap=0.18, sig_tap=0.12, p_inatt=0.6, p_parf=0.3,
                        reuse=0.3, hors_vol=10.0, boutique=8.0)


def cost(P, k, lvl):
    return P['COUTS'][k][lvl]


def tier(P, mass):
    t = 0
    for i, m in enumerate(P['MASS']):
        if mass >= m:
            t = i
    return t


# ----------------------------------------------------------------------------
# Disposition de référence des biomes : identique pour tous les joueurs, écrite en dur
# (reprise dans GDD.md section 7), donnée au-delà des longueurs et coupée à la porte.
# ----------------------------------------------------------------------------
BULLES = [(33.5, 5.5), (60.0, 6.0), (86.0, 5.0), (112.0, 6.5), (140.0, 5.5), (165.0, 6.0), (190.0, 5.0), (215.0, 6.5),
          (240.0, 5.5), (265.0, 6.0), (290.0, 5.0)]                      # (x, y) du centre
MARES = [(27.0, 35.0), (47.0, 65.0), (90.0, 105.0), (122.5, 141.0), (165.5, 185.0), (217.5, 231.0),
         (247.0, 255.0), (265.5, 278.5), (301.0, 310.0), (325.0, 342.0), (371.5, 391.0)]   # (début, fin)
# D8 : plus de zones de vent arrière que de face, aucune zone de face de plus de 30 m
VENT = [(30.0, 52.0, 1), (75.0, 93.0, -1), (112.0, 134.0, 1), (160.0, 182.0, 1), (205.0, 223.0, -1),
        (245.0, 267.0, 1), (290.0, 312.0, 1), (335.0, 353.0, -1), (375.0, 397.0, 1)]   # (début, fin, +1 arrière / -1 face)
PASSAGES = [(45.0, 70.0), (120.0, 142.0), (190.0, 212.0), (255.0, 278.0), (330.0, 352.0)]   # passages bas (début, fin)


def repete(P, kind, items, garde, idx=(0,)):
    """Livraison 1 : la disposition d'origine (gardée pour LEN0) est répétée tous les LEN0 m, puis coupée pour LEN.
    `idx` : positions des abscisses dans chaque élément."""
    L0 = P['LEN0'][kind]; L = P['LEN'][kind]
    base = [it for it in items if garde(it, L0)]
    out = []; k = 0
    while k * L0 < L:
        out += [tuple(v + k * L0 if i in idx else v for i, v in enumerate(it)) for it in base]
        k += 1
    return [it for it in out if garde(it, L)]


class Layout:
    def __init__(self, P, kind):
        self.kind = kind
        L = self.L = P['LEN'][kind]
        BULLES_ = repete(P, kind, BULLES, lambda b, l: b[0] < l - 10)
        MARES_ = repete(P, kind, MARES, lambda b, l: b[0] < l - 10, (0, 1))
        VENT_ = repete(P, kind, VENT, lambda b, l: b[0] < l - 10, (0, 1))
        PASSAGES_ = repete(P, kind, PASSAGES, lambda z, l: z[1] < l - 20, (0, 1))
        self.bub = [b for b in BULLES_ if b[0] < L - 10] if kind == 0 else []
        self.bx = [b[0] for b in self.bub]
        self.blow = (min(b[1] for b in self.bub) - P['BUL_R'] - RG - 0.05) if self.bub else 1e9
        self.ponds = [(a, min(b, L - 5)) for a, b in MARES_ if a < L - 10] if kind == 1 else []
        self.pstart = [p[0] for p in self.ponds]
        self.wb = []; self.wa = []; self.wz = []
        self.narr = 0
        if kind == 2:
            self.wb = [0.0]; self.wa = [0.0]
            for a, b, sg in VENT_:
                if a < L - 10:
                    self.wb += [a, min(b, L)]; self.wa += [sg * P['VENT_A'], 0.0]
                    self.narr += sg > 0
            # livraison 2 : bords des colonnes ascendantes ajoutés comme zones sans vent (les sauts s'y arrêtent)
            for a, b in P['ASCENDANTS'][kind]:
                j = bisect.bisect_right(self.wb, a)
                assert self.wa[j - 1] == 0.0 and (j == len(self.wb) or self.wb[j] >= b), 'colonne hors vent'
                self.wb[j:j] = [float(a), float(b)]; self.wa[j:j] = [0.0, 0.0]
            self.wb.append(1e9)
        self.up = [tuple(z) for z in P['ASCENDANTS'][kind]]
        self.low = [z for z in PASSAGES_ if z[1] < L - 20] if kind == 3 else []
        self.lstart = [a for a, _ in self.low]
        self.ch = P['PLAF']; self.cl = P['PLAF_BAS']; self.cr = P['PLAF_RAMPE']
        self.cri = [tuple(z) for z in P['CRISTAUX'][kind]]
        # vague 4 : spéciaux (genre 1 marguerite, 2 polypore, 3 pissenlit), dans l'ordre de src/data/specials.ts
        sp = [(x, 1) for x in P['SPEC_M'][kind]] + [(x, 2) for x in P['SPEC_P'][kind]] + [(x, 3) for x in P['SPEC_D'][kind]]
        sp = [(x, k) for x, k in repete(P, kind, [(float(x), k) for x, k in sp], lambda z, l: z[0] < l - 10)]
        L0 = P['LEN0'][kind]
        sp = [(x, k) for x, k in sp if not (k == 3 and x >= L0)] + [(float(x), 3) for x in P['SPEC_D2'][kind]]
        sp.sort()
        self.sp = []          # (début, fin de la zone de pas un à un, genre, x, y, r)
        self.keep = []        # zones où rien ne pousse
        for x, k in sp:
            r = P['SPEC_M_R'] if k == 1 else (P['SPEC_P_R'] if k == 2 else P['SPEC_D_R'])
            y = P['SPEC_M_H'] if k == 1 else (P['SPEC_P_H'] if k == 2 else P['SPEC_D_Y'])
            if k == 2:                # polypore + dessus de sa souche : une seule zone, le polypore testé d'abord (TS)
                xs2 = x + P['SPEC_S_DX']; r2 = P['SPEC_S_R']
                self.sp.append((min(x - r, xs2 - r2) - RG - 0.05, x + r + RG + 0.05, k, x, y, r, xs2, P['SPEC_S_H'], r2))
            else:
                self.sp.append((x - r - RG - 0.05, x + r + RG + 0.05, k, x, y, r))
            kk = r + P['SPEC_CLEAR'] + P['SPEC_CLEAR_CAP']
            self.keep.append((x - kk, x + kk))
        kept = []                                  # zones qui se chevauchent fusionnées (comme keepOutOf, TS)
        for a, b in sorted(self.keep):
            if kept and a <= kept[-1][1]:
                kept[-1] = (kept[-1][0], max(kept[-1][1], b))
            else:
                kept.append((a, b))
        self.keep = kept
        self.splo = [z[0] for z in self.sp]; self.sphi = [z[1] for z in self.sp]
        rd = lambda a: math.radians(a)
        self.dm = (P['SPEC_M_V'] * math.cos(rd(P['SPEC_M_A'])), P['SPEC_M_V'] * math.sin(rd(P['SPEC_M_A'])))
        self.dmp = (P['SPEC_M_VP'] * math.cos(rd(P['SPEC_M_AP'])), P['SPEC_M_VP'] * math.sin(rd(P['SPEC_M_AP'])))
        self.dd = (P['SPEC_D_V'] * math.cos(rd(P['SPEC_D_A'])), P['SPEC_D_V'] * math.sin(rd(P['SPEC_D_A'])))
        self.psn = math.sin(rd(P['SPEC_P_PHI'])); self.pcs = math.cos(rd(P['SPEC_P_PHI']))
        self.amin = (math.cos(rd(P['SPEC_P_AMIN'])), math.sin(rd(P['SPEC_P_AMIN'])))
        self.amax = (math.cos(rd(P['SPEC_P_AMAX'])), math.sin(rd(P['SPEC_P_AMAX'])))

    def keep_out(self, x, floor):
        """Vague 4 : plantation décalée hors de la zone d'un spécial (comme avoidKeepOut, src/sim/garden.ts)."""
        for a, b in self.keep:
            if a < x < b:
                return a if (x < (a + b) / 2 and a >= floor) else b
        return x

    def in_pond(self, x):
        i = bisect.bisect_right(self.pstart, x) - 1
        return i >= 0 and x < self.ponds[i][1]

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
# Jardin. Un champignon = [x, masse, type (0 commun, 1 nénuphar), sauvage (1) ou du joueur (0)]
# ----------------------------------------------------------------------------
def base_r(P, m):
    return P['R'][tier(P, m[1])] * (P['NEN_R'] if m[2] else 1.0)


def chain(P, g):
    """Fusion en chaîne (rayons de base). Retourne True si un palier a été gagné."""
    up = False
    ch = True
    mcap = P['MASS'][-1]
    while ch:
        ch = False
        for i in range(len(g) - 1):
            a, b = g[i], g[i + 1]
            if b[0] - a[0] < base_r(P, a) + base_r(P, b):
                big, sm = (a, b) if a[1] >= b[1] else (b, a)
                t0 = tier(P, big[1])
                big[1] = min(big[1] + sm[1], mcap)
                big[3] = big[3] and sm[3]
                if tier(P, big[1]) > t0:
                    up = True
                g.remove(sm); ch = True
                break
    while len(g) > P['CAPN']:
        i = min(range(len(g) - 1), key=lambda j: g[j + 1][0] - g[j][0])
        a, b = g[i], g[i + 1]
        big, sm = (a, b) if a[1] >= b[1] else (b, a)
        big[1] = min(big[1] + sm[1], mcap); big[3] = big[3] and sm[3]; g.remove(sm)
    return up


def plant(P, g, x, typ, force=False, xmin=0.0, keep=()):
    """Plante en x (crash). Fusions calculées sur le rayon de base (sans Chapeau large).
    D6 : un palier 4 plein (masse au plafond) ne fusionne plus ; le crash fait grossir le champignon
    non plein le plus proche à portée, sinon un champignon neuf pousse, repoussé jusqu'au bord de
    portée du palier 4 plein (r + DM de son centre) pour ne pas être avalé.
    force : la fusion se fait avec le champignon le plus proche quel que soit l'écart (D7).
    Retourne (nouveau, palier_gagné, fusion, repoussé)."""
    mcap = P['MASS'][-1]
    best = None; bd = 1e9; plein = None; pd = 1e9
    for m in g:
        d = abs(x - m[0])
        if force or d < base_r(P, m) + P['DM']:
            if m[1] >= mcap and not force:
                if d < pd:
                    plein = m; pd = d
            elif d < bd:
                best = m; bd = d
    new = up = fus = pousse = False
    if best is None and plein is not None:
        pousse = True
        r = base_r(P, plein) + P['DM']
        x = plein[0] + r if (x >= plein[0] or plein[0] - r < xmin) else plein[0] - r
        for a, b in keep:                 # vague 4 : pas de retour dans la zone d'un spécial (garden.ts)
            if a < x < b:
                x = b if (plein[0] <= a or a < xmin) else a
                break
        for m in g:                       # à sa nouvelle place, il peut être à portée d'un autre champignon non plein
            d = abs(x - m[0])
            if m[1] < mcap and d < base_r(P, m) + P['DM'] and d < bd:
                best = m; bd = d
    if best is None:
        g.append([x, 1, typ, 0]); g.sort(); new = True
    else:
        fus = True
        best[3] = 0                       # un sauvage touché devient un champignon du joueur
        if best[1] < mcap:
            t0 = tier(P, best[1]); best[1] += 1
            up = tier(P, best[1]) > t0
    if chain(P, g):
        up = True
    return new, up, fus, pousse


def grow_wild(P, g, x, mass):
    """Un sauvage pousse en x, sauf si un champignon occupe déjà la place."""
    w = [float(x), mass, 0, 1]
    for m in g:
        if abs(x - m[0]) < base_r(P, m) + base_r(P, w) + 0.5:
            return
    g.append(w); g.sort()


def chap_factors(P, g, lvl):
    """D6 : facteur de Chapeau large de chaque champignon, borné par ses voisins :
    k_i = min(k, d/(r_i + r_j)) pour chaque voisin j. Deux chapeaux élargis ne se chevauchent jamais."""
    k = 1.0 + P['CHAPEAU'] * lvl
    n = len(g)
    br = [base_r(P, m) for m in g]
    ks = [k] * n
    for i in range(n - 1):
        f = (g[i + 1][0] - g[i][0]) / (br[i] + br[i + 1])
        if f < ks[i]:
            ks[i] = f
        if f < ks[i + 1]:
            ks[i + 1] = f
    return br, ks


def overlaps(P, g, lvl, borne=True):
    """Nombre de paires de chapeaux qui se chevauchent au niveau lvl de Chapeau large (toutes paires)."""
    br, ks = chap_factors(P, g, lvl)
    if not borne:
        ks = [1.0 + P['CHAPEAU'] * lvl] * len(g)
    c = 0
    for i in range(len(g)):
        for j in range(i + 1, len(g)):
            d = g[j][0] - g[i][0]
            if d > 12.0:
                break
            if d < br[i] * ks[i] + br[j] * ks[j] - 1e-9:
                c += 1
    return c


M32 = 0xffffffff


def fnv1a32(text):
    h = 0x811c9dc5
    for ch in text:
        h ^= ord(ch)
        h = (h * 0x01000193) & M32
    return h


def h32(seed, a):
    """Même mélange que src/sim/sky.ts (h32)."""
    h = (seed ^ ((a * 0x9e3779b1) & M32)) & M32
    h = ((h ^ (h >> 16)) * 0x85ebca6b) & M32
    h = ((h ^ (h >> 13)) * 0xc2b2ae35) & M32
    return (h ^ (h >> 16)) & M32


def sky_seed(bi):
    return fnv1a32('boingarden|sky|%d' % (bi + 1))


def build_sky(P, V, B, x0, seed):
    """Ciel habité, même calcul que buildSky (src/sim/sky.ts). Retourne (xs, ys, r2, kinds, arcs, steps, maxR, arcN, capArc)
    trié par x ; capArc : {indice du chapeau de départ: arc} (aimant du 16/12)."""
    xs, hs, Rs, rs, vm, tops, maxR = V[:7]
    G = P['G']; L = B.L
    items = []
    arc = 0
    caparc = {}
    last = float('-inf')
    ceil = B.ceil if B.kind == 3 else (lambda x: float('inf'))
    for i in range(len(xs) - 1):
        xi = xs[i]
        if xi < x0 + P['CIEL_DE'] or xi < last + P['CIEL_GAP']:
            continue
        hsd = h32(seed, math.floor(xi * 10))
        if hsd % 1000 >= P['CIEL_PM']:
            continue
        xA = xi + 0.5 * rs[i]; yA = hs[i] + rs[i] + RG
        vx = vy = tB = 0.0
        for j in range(i + 1, min(len(xs), i + 4)):     # le premier des 3 chapeaux suivants qu'un rebond peut atteindre
            if tB != 0.0:
                break
            xB = xs[j]; yB = hs[j] + rs[j] + RG
            dx = xB - xA
            if dx < P['CIEL_DXMIN']:
                continue
            if xB > L - 2:
                break
            for k in range(3):
                v = vm[i] * (0.7 + 0.15 * k if B.kind == 3 else 1 + 0.2 * k)
                disc = v * v - 2 * G * (yB - yA)
                if disc < 0:
                    continue
                t = (v + math.sqrt(disc)) / G
                u = dx / t
                if u > P['VXMAX']:
                    continue
                if u < P['VXMIN']:
                    break
                vx = u; vy = v; tB = t
                break
        if tB == 0.0:
            continue
        np_ = P['CIEL_NMIN'] + ((hsd >> 10) % (P['CIEL_NMAX'] - P['CIEL_NMIN'] + 1))
        pts = []
        ok = True
        for k in range(np_):
            t = (tB * (k + 1)) / (np_ + 1)
            px = xA + vx * t
            py = yA + vy * t - 0.5 * G * t * t
            if py + P['CIEL_RP'] > ceil(px) - 0.2:
                ok = False; break
            pts.append((px, py, 0, arc, k))
        if not ok:
            continue
        items += pts
        caparc[i] = arc
        arc += 1
        last = xi
    k = 0
    while True:
        hg = h32(seed, 100000 + k)
        x = P['CIEL_D0'] + P['CIEL_DD'] * k + (hg % (P['CIEL_DJ'] * 10)) / 10
        if x > L - 15:
            break
        frac = ((hg >> 12) % 15) / 10
        if B.kind == 3:
            y = B.ceil(x) - 1
        elif B.kind == 2:
            y = 8.5 + frac
        else:
            y = 9.5 + frac
        items.append((x, y, 1, -1, 0))
        k += 1
    order = sorted(range(len(items)), key=lambda j: (items[j][0], j))
    it = [items[j] for j in order]
    arcn = [0] * arc
    for e in it:
        if e[3] >= 0:
            arcn[e[3]] += 1
    r2 = [((P['CIEL_RD'] if e[2] else P['CIEL_RP']) + RG) ** 2 for e in it]
    mr = max((P['CIEL_RD'] if e[2] else P['CIEL_RP']) + RG for e in it) if it else 0.0
    return ([e[0] for e in it], [e[1] for e in it], r2, [e[2] for e in it], [e[3] for e in it], [e[4] for e in it], mr, arcn, caparc)


def sky_take(S, K, i):
    """Un élément du ciel ramassé ; un arc pris en entier rapporte CIEL_BONUS bouffées (16/12)."""
    S[25] |= 1 << i
    if K[3][i]:
        S[27] += 1
        return
    S[26] += 1
    a = K[4][i]
    c = S[36]
    c[a] = c.get(a, 0) + 1
    if c[a] == K[7][a]:
        S[26] += SKY_BONUS[0]


SKY_BONUS = [8]
SKY_MAG = 0.8      # 16/12 (retour joueur) : arc allumé = rayon de ramassage + SKY_MAG (plus de ramassage d'office)


def sky_hit(S, K, i, dx, dy):
    r2 = K[2][i]
    if dx * dx + dy * dy < r2:
        return True
    a = K[4][i]
    if a >= 0 and (S[35] >> a) & 1:
        R = math.sqrt(r2) + SKY_MAG
        return dx * dx + dy * dy < R * R
    return False


def sky_grab(S, x, y):
    """Ramassages du ciel à la position (x, y) d'un pas (sans effet sur la physique). Arc allumé (S[35]) : rayon + SKY_MAG."""
    K = S[24]
    kx = K[0]; mr = K[6] + SKY_MAG
    i = bisect.bisect_left(kx, x - mr)
    n = len(kx)
    while i < n and kx[i] <= x + mr:
        if not (S[25] >> i) & 1 and sky_hit(S, K, i, x - kx[i], y - K[1][i]):
            sky_take(S, K, i)
        i += 1


def sky_grab_jump(S, x, y, vx, vy, ax, n, G):
    """Ramassages pendant un saut de n pas (positions exactes de chaque pas)."""
    K = S[24]
    kx = K[0]; mr = K[6] + SKY_MAG
    T = n * DT
    xe = x + vx * T + 0.5 * ax * T * T
    i = bisect.bisect_left(kx, x - mr)
    v1 = min(vx, vx + ax * T); v2 = max(vx, vx + ax * T)
    while i < len(kx) and kx[i] <= xe + mr:
        if not (S[25] >> i) & 1:
            px = kx[i]; py = K[1][i]
            j0 = max(1, int((px - mr - x) / (v2 * DT)) - 1)
            j1 = min(n, int((px + mr - x) / (v1 * DT)) + 2)
            for j in range(j0, j1 + 1):
                t = j * DT
                dx = x + vx * t + 0.5 * ax * t * t - px
                dy = y + vy * t - 0.5 * G * t * t - py
                if sky_hit(S, K, i, dx, dy):
                    sky_take(S, K, i)
                    break
        i += 1


def view(P, g, lv, x_fleur=1e9):
    """Tableaux de collision pour un vol (rayon affiché = base × type × Chapeau large borné).
    x_fleur (livraison 2) : à partir de là, un parfait sur un nénuphar le fait fleurir (vMin + NEN_FLEUR)."""
    br, ks = chap_factors(P, g, lv['chapeau'])
    xs = []; hs = []; Rs = []; rs = []; vm = []; tops = []; vmp = []
    for i, m in enumerate(g):
        t = tier(P, m[1])
        r = br[i] * ks[i]
        xs.append(m[0]); hs.append(P['H'][t]); rs.append(r); Rs.append((r + RG) ** 2)
        vm.append(P['VMIN'][t] + P['RESSORT'] * lv['ressort'] + (P['NEN_V'] if m[2] else 0.0))
        vmp.append(vm[-1] + (P['NEN_FLEUR'] if m[2] and m[0] >= x_fleur else 0.0))
        tops.append(P['H'][t] + r + RG + 0.02)
    return (xs, hs, Rs, rs, vm, tops, (max(rs) + RG) if rs else 0.0, vmp)


# ----------------------------------------------------------------------------
# Vol. État S = [0 x, 1 y, 2 vx, 3 vy, 4 tick, 5 battements, 6 (libre), 7 rebonds, 8 masque des bulles,
#                 9 indice du dernier chapeau, 10 décalage s, 11 tick à partir duquel un battement est permis (0 après un contact, BIG après un battement), 12 contacts plafond,
#                 13 rebond parfait armé, 14 rebonds parfaits, 15 x du dernier contact, 16 plafond du stock (max + 1),
#                 17 masque des zones de vent arrière prises, 18 battements depuis le dernier contact,
#                 19 série de rebonds parfaits consécutifs, 20 « bon » armé, 21 série perdue au dernier rebond, 22 tick de ce rebond,
#                 23 goutte de rosée, 24 ciel (build_sky ou None), 25 masque des ramassages, 26 bouffées, 27 spores dorées,
#                 28 masque des plaques de cristal, 29 masque des colonnes ascendantes, 30 nénuphars en fleur (livraison 2), 31 plongeon pris dans ce saut, 32 plongeons, 33 vitesse du plongeon (livraison 3), 34 tick du dernier contact, 35..39 libres, vague 4 : 40 pas de poussée du pissenlit restants, 41 masque des pissenlits pris, 42 genre du dernier spécial touché]
# ----------------------------------------------------------------------------
def pf(P, lv):
    """M59 : la Foulée relève les plafonds de vitesse horizontale (hors vent et dans le vent)."""
    f = lv.get('foulee', 0)
    Q = P if not f else dict(P, VXMAX=P['VXMAX'] + P['DVX'] * f, VXVENT=P['VXVENT'] + P['DVX'] * f)
    t = lv.get('tempo', 0)
    if not t or not (P['PARF_DNMAX'] or P['TEMPO_K'] or P['TEMPO_DCAP']):
        return Q
    # étude Tempo : la série compte plus de crans ; un parfait renvoie plus fort ; chaque cran relève plus le plafond
    return dict(Q, PARF_NMAX=P['PARF_NMAX'] + int(P['PARF_DNMAX'] * t), PARF_K=P['PARF_K'] + P['TEMPO_K'] * t,
                PARF_DCAP=P['PARF_DCAP'] + P['TEMPO_DCAP'] * t)


def new_state(P, lv, x0, ang, pw, sky=None):
    v0 = (P['V0'] + P['DV'] * lv['puissance']) * pw
    a = math.radians(ang)
    f0 = P['BATT0'] + lv['battements']
    S = [x0, Y0, min(v0 * math.cos(a), P['VXMAX']), v0 * math.sin(a), 0, f0, 0, 0, 0, -1, 0.0, 0, 0,
         0, 0, x0, f0 + 1, 0, 0, 0, 0, 0, -1000, 0, sky, 0, 0, 0]
    S.extend([0] * (43 - len(S)))       # vague 4 : S[40] poussée, S[41] pissenlit pris, S[42] dernier spécial
    S[36] = {}                          # 16/12 : bouffées prises par arc ; S[35] masque des arcs aimantés
    S[37] = 0                           # étude Hiver (tools/etude_hiver.py) : dégels pendant ce vol
    lp = lv.get('plongeon', 0)          # livraison 3 : S[31] plongeon pris dans ce saut, S[32] plongeons, S[33] vitesse (0 : aucun)
    S[33] = P['PL_V0'] + P['PL_DV'] * lp if lp > 0 else 0.0
    S[34] = -1000                       # tick du dernier contact (pas de plongeon juste après : toucher de rythme en retard)
    return S


def spec_hit(P, S, B, z, x, y, vx, vy, tick, flaps):
    """Vague 4 : rebond sur une marguerite (genre 1) ou un polypore (genre 2), comme bounceOnSpecials
    (src/sim/specials.ts). Retourne (x, y, vx, vy, flaps) ou None sans contact."""
    k, xs_, ys_, r = z[2:6]
    dy = y - ys_
    if dy < 0.0:
        return None
    dx = x - xs_
    R = r + RG
    d2 = dx * dx + dy * dy
    if d2 >= R * R:
        return None
    parf = S[13]
    if parf:                          # même série qu'un chapeau (streakAtContact)
        S[19] += 1; S[13] = 0; S[20] = 0; S[14] += 1
        if flaps < S[16]:
            flaps += 1
        S[21] = 0
        if S[19] % P['ROSEE'] == 0 and not S[23]:
            S[23] = 1                 # goutte de rosée gagnée
    elif k == 1:                      # marguerite : la série est gardée sans toucher
        S[20] = 0; S[21] = 0
    elif S[20] and S[19] > 0:
        S[20] = 0
    elif S[23] and S[19] > 0:         # goutte : série gardée, un toucher juste après la rend
        S[23] = 0; S[21] = 0; S[22] = tick
    else:
        S[20] = 0; S[21] = S[19]; S[19] = 0; S[22] = tick
    if k == 1:
        vx, vy = B.dmp if parf else B.dm
    else:                             # polypore : réflexion sur la pente, + gain, angle borné, jamais vers l'arrière
        sn, cs = (0.0, 1.0) if k == 4 else (B.psn, B.pcs)    # genre 4 : dessus de la souche, plat
        vn = vx * sn + vy * cs
        if vn < 0:
            vx -= 2 * vn * sn
            vy -= 2 * vn * cs
        m = math.sqrt(vx * vx + vy * vy)
        sp = m * P['SPEC_P_K']
        if parf:
            sp *= P['SPEC_P_KP']
        if sp < P['SPEC_P_VMIN']:
            sp = P['SPEC_P_VMIN']
        if sp > P['VPLAF']:
            sp = P['VPLAF']
        if vx <= 0 or vy * B.amax[0] > vx * B.amax[1]:
            vx = sp * B.amax[0]; vy = sp * B.amax[1]
        elif vy * B.amin[0] < vx * B.amin[1]:
            vx = sp * B.amin[0]; vy = sp * B.amin[1]
        else:
            f = sp / m
            vx *= f; vy *= f
        if vx > P['SPEC_P_VXMAX']:
            vx = P['SPEC_P_VXMAX']
    d = math.sqrt(d2) or 1.0
    x = xs_ + dx / d * R; y = ys_ + dy / d * R
    S[42] = 2 if k == 4 else k
    return x, y, vx, vy, flaps


def advance(P, S, V, B, stop):
    """Avance jusqu'à un événement ou jusqu'au tick `stop`. Ordre dans un pas (GDD 4.2) :
    accélération du vent d'après la position de début de pas -> intégration exacte -> bornes de vx
    -> bulles -> plafond -> chapeaux -> porte -> sol.
    Les sauts de plusieurs pas donnent exactement le même état que les pas un à un."""
    x, y, vx, vy, tick, flaps, nb, mask = S[0], S[1], S[2], S[3], S[4], S[5], S[7], S[8]
    xs, hs, Rs, rs, vm, tops, maxR = V[:7]
    G = P['G']; GDT = G * DT; kind = B.kind; Lx = B.L
    VXMAX = P['VXMAX']
    lo = -1; hi = -1; Ys = 0.0
    ax = 0.0
    wind = kind == 2
    if wind:
        YV = P['VENT_Y']; VXW = P['VENT_VXMIN']; wb = B.wb; wa = B.wa; VXV = P['VXVENT']
    sqrt = math.sqrt
    sky = S[24] is not None
    ev = TICK
    while True:
        if tick >= stop:
            ev = TICK; break
        if tick > 120 * 240:
            ev = CRASH; break
        if wind:
            ax = 0.0
            if y > YV:
                zi = bisect.bisect_right(wb, x) - 1
                ax = wa[zi]
                if ax > 0.0:
                    S[17] |= 1 << zi
                    if vx >= VXV:
                        ax = 0.0
                elif ax < 0.0 and vx <= VXW:
                    ax = 0.0
        n = 0
        if vy > 0.0:
            n = int(vy / GDT)
        else:
            if lo < 0:
                tg = (vy + sqrt(vy * vy + 2 * G * max(y - RG, 0.0))) / G
                xe = x + (VXV if wind else vx) * tg
                lo = bisect.bisect_left(xs, x - maxR)
                hi = bisect.bisect_right(xs, xe + maxR)
                Ys = max(tops[lo:hi]) if hi > lo else RG
            if y > Ys:
                n = int((vy + sqrt(vy * vy + 2 * G * (y - Ys))) / GDT) - 1
        if n > 1 and B.sp:            # vague 4 : pas un à un près d'un spécial et pendant la poussée du pissenlit
            if S[40] > 0 or (wind and (vx > VXV or vx < VXW)):
                n = 0
            else:
                i = bisect.bisect_right(B.sphi, x)
                if i < len(B.sp):
                    if x >= B.splo[i]:
                        n = 0
                    else:
                        n = min(n, int((B.splo[i] - x) / ((max(vx, VXV) if wind else vx) * DT)))
        if n > 1 and B.up:            # livraison 2 : pas un à un dans une colonne ascendante pas encore prise
            for i, (a, b) in enumerate(B.up):
                if a <= x <= b and not (S[29] >> i) & 1:
                    n = 0; break
        if n > 1:
            if n > stop - tick:
                n = stop - tick
            # pas de saut au-delà de la porte : la porte est prise au premier pas qui la franchit, comme le jeu
            n = min(n, int((Lx - x) / ((max(vx, VXV) if wind else vx) * DT)))
            if kind == 0:
                top = y + (vy * vy / (2 * G) if vy > 0 else 0.0)
                if top > B.blow and B.bx:
                    i = bisect.bisect_left(B.bx, x - 1.9)
                    if i < len(B.bx):
                        d = B.bx[i] - 1.9 - x
                        n = min(n, int(d / (vx * DT))) if d > 0 else 0
            elif wind and (vx < VXW or vx > VXV):
                n = 0                          # vx hors bornes (lancer) : un pas simple le borne, comme le jeu
            elif wind:
                nbx = wb[bisect.bisect_right(wb, x)]
                n = min(n, int((nbx - x) / ((VXV if ax > 0 else vx) * DT)))
                if y > YV:
                    if vy <= 0.0:
                        n = min(n, int((vy + sqrt(vy * vy + 2 * G * (y - YV))) / GDT))
                elif vy > 0.0:
                    dd = vy * vy - 2 * G * (YV - y)
                    if dd > 0.0:
                        n = min(n, int((vy - sqrt(dd)) / GDT))
                if ax > 0.0:
                    n = min(n, int((VXV - vx) / (ax * DT)))
                elif ax < 0.0:
                    n = min(n, int((vx - VXW) / (-ax * DT)))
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
            if sky:
                sky_grab_jump(S, x, y, vx, vy, ax, n, G)
            x += vx * T + 0.5 * ax * T * T; y += vy * T - 0.5 * G * T * T
            vx += ax * T; vy -= G * T; tick += n
            if x >= Lx:
                ev = DOOR; break
            continue
        # --- un pas ---
        if S[40] > 0:                 # vague 4 : poussée du pissenlit, vitesse fixée, sans gravité
            x += vx * DT; y += vy * DT; tick += 1; S[40] -= 1
            if S[40] == 0:
                if vx > VXMAX:
                    vx = VXMAX
                lo = -1
        else:
            x += vx * DT + 0.5 * ax * DT * DT; y += vy * DT - 0.5 * GDT * DT
            vx += ax * DT; vy -= GDT; tick += 1
        if wind:
            if vx > VXV:
                vx = VXV
            elif vx < VXW:
                vx = VXW
            if B.up and y < YV:       # livraison 2 : courant ascendant, une fois par colonne et par vol
                for i, (a, b) in enumerate(B.up):
                    if a <= x <= b and not (S[29] >> i) & 1:
                        S[29] |= 1 << i
                        if vy < P['UP_V']:
                            vy = P['UP_V']
                        lo = -1
        elif kind == 0:
            if y > B.blow and B.bx:
                i = bisect.bisect_left(B.bx, x - 1.9)
                if i < len(B.bx) and not (mask >> i) & 1:
                    bx_, by_ = B.bub[i]
                    if (x - bx_) ** 2 + (y - by_) ** 2 < (P['BUL_R'] + RG) ** 2:
                        mask |= 1 << i
                        if flaps < S[16]:
                            flaps += 1          # D11 : stock plafonné à max + 1
        elif kind == 3:
            if y + RG > B.cl:
                c = B.ceil(x)
                if y + RG > c:
                    y = c - RG; vy = -P['PLAF_E'] * abs(vy); S[12] += 1
                    lo = -1
                    for i, (a, b) in enumerate(B.cri):   # livraison 2 : plaque de cristal = un battement rendu
                        if a <= x <= b and not (S[28] >> i) & 1:
                            S[28] |= 1 << i
                            if flaps < S[16]:
                                flaps += 1
        if B.sp:                      # vague 4 : pissenlit, puis marguerite / polypore (avant les chapeaux)
            i = bisect.bisect_right(B.sphi, x)
            if i < len(B.sp) and x >= B.splo[i]:
                z = B.sp[i]
                if z[2] == 3:                 # livraison 2 : chaque pissenlit une fois par lancer (masque), pas pendant une poussée
                    if not S[40] and not (S[41] >> i) & 1 and (x - z[3]) ** 2 + (y - z[4]) ** 2 < (z[5] + RG) ** 2:
                        S[41] |= 1 << i; S[40] = P['SPEC_D_T']; vx, vy = B.dd; lo = -1
                elif vy < 0.0:
                    h = spec_hit(P, S, B, z, x, y, vx, vy, tick, flaps)
                    if h is None and z[2] == 2:
                        h = spec_hit(P, S, B, (z[0], z[1], 4, z[6], z[7], z[8]), x, y, vx, vy, tick, flaps)
                    if h is not None:
                        x, y, vx, vy, flaps = h
                        nb += 1; S[9] = -1; S[10] = 0.0; S[11] = 0; S[31] = 0; S[34] = tick
                        if sky:
                            sky_grab(S, x, y)
                        ev = BOUNCE
                        if x >= Lx:
                            ev = DOOR
                        break
        if vy < 0.0:
            if lo < 0:
                tg = (vy + sqrt(vy * vy + 2 * G * max(y - RG, 0.0))) / G
                xe = x + (VXV if wind else vx) * tg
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
                            hit = i; hd = d2          # D11 : deux chapeaux au même pas -> centre le plus proche
                if hit >= 0:
                    i = hit; r = rs[i]
                    dx = x - xs[i]; dy = y - hs[i]
                    s = dx / r
                    s = -1.0 if s < -1.0 else (1.0 if s > 1.0 else s)
                    ph = math.radians(s * P['PHI'])
                    sn = math.sin(ph); cs = math.cos(ph)
                    vn = vx * sn + vy * cs; vt = vx * cs - vy * sn
                    parf = S[13]
                    ice = V[8][i] if len(V) > 8 else 0         # étude Hiver : chapeau gelé (tools/etude_hiver.py)
                    if len(V) > 8:
                        ICE_STATS[0] += ice; ICE_STATS[1] += 1
                    if ice and parf and P['ICE'] == 'R2':
                        parf = 0; S[13] = 0                     # R2 : pas de parfait sur la glace
                    vn2 = max(P['E'] * abs(vn), V[7][i] if parf else vm[i])   # livraison 2 : nénuphar en fleur
                    if parf and V[7][i] != vm[i]:
                        S[30] += 1                    # nénuphars en fleur pendant ce vol (mesure)
                    if parf:                          # D1 : rebond parfait, plus fort en série
                        S[19] += 1; ks = min(S[19] - 1, P['PARF_NMAX'])
                        vn2 *= P['PARF_K'] + P['PARF_DK'] * ks; S[13] = 0; S[14] += 1; S[20] = 0; S[21] = 0
                        if flaps < S[16]:
                            flaps += 1
                        if S[19] % P['ROSEE'] == 0 and not S[23]:
                            S[23] = 1                 # goutte de rosée gagnée
                        if sky and i in S[24][8]:     # 16/12 : parfait sur le départ d'un arc = arc aimanté
                            S[35] |= 1 << S[24][8][i]
                    elif S[20] and S[19] > 0:         # « bon » armé : la série reste, sans monter
                        S[20] = 0
                    elif S[23] and S[19] > 0:         # goutte de rosée : la série est gardée, sans monter
                        S[23] = 0; S[21] = 0; S[22] = tick   # un toucher juste après rend la goutte
                    else:
                        S[20] = 0; S[21] = S[19]; S[19] = 0; S[22] = tick
                    if vn2 > P['VPLAF']:
                        vn2 = P['VPLAF']
                    cap = VXMAX + P['PARF_DCAP'] * min(S[19], P['PARF_NMAX'])   # étude M59 : la série relève le plafond
                    if ice and not parf:                        # étude Hiver : on glisse, on rebondit moins haut
                        vn2 *= P['ICE_E']; vt *= P['ICE_KT']; cap = max(cap, VXMAX * P['ICE_CAP'])
                    else:
                        vt *= P['KT']
                    if ice and parf and P['ICE'] == 'R1':       # R1 : un parfait dégèle ce chapeau
                        V[8][i] = 0; S[37] += 1
                        S[38] += 1                              # M62 : 3 parfaits sur glace d'affilée -> voisins proches
                        if S[38] >= P['ICE_COMBO']:
                            S[38] = 0
                            for j in range(len(xs)):
                                if j != i and V[8][j] and abs(xs[j] - xs[i]) - rs[j] - r <= P['ICE_REACH']:
                                    V[8][j] = 0; S[37] += 1
                    elif len(V) > 8 and not parf:
                        S[38] = 0
                    elif len(V) > 8 and not ice and P['ICE'] == 'R2':   # R2 : un chapeau chaud dégèle ses 2 gelés les plus proches
                        near = sorted((abs(xs[j] - xs[i]), j) for j in range(len(xs)) if V[8][j] and abs(xs[j] - xs[i]) <= P['ICE_RAD'])
                        for _, j in near[:2]:
                            V[8][j] = 0; S[37] += 1
                    vx = min(cap, max(P['VXMIN'], vt * cs + vn2 * sn)); vy = -vt * sn + vn2 * cs
                    if parf and s >= P['PARF_VXDE']:  # poussée vers l'avant : un parfait au centre avance aussi
                        vx = min(cap, max(vx, P['PARF_VX'] + P['PARF_DVX'] * ks))
                    d = sqrt(hd) or 1.0; R = r + RG
                    x = xs[i] + dx / d * R; y = hs[i] + dy / d * R
                    nb += 1; S[9] = i; S[10] = s; S[11] = 0; S[31] = 0; S[34] = tick
                    if sky:
                        sky_grab(S, x, y)
                    ev = BOUNCE
                    if x >= Lx:
                        ev = DOOR
                    break
        if sky:
            sky_grab(S, x, y)
        if x >= Lx:
            ev = DOOR; break
        if y <= RG:
            ev = CRASH
            break
    S[0] = x; S[1] = y; S[2] = vx; S[3] = vy; S[4] = tick; S[5] = flaps; S[7] = nb; S[8] = mask
    return ev


def do_flap(P, S):
    S[3] = max(S[3], 0.0) + P['FJ']; S[5] -= 1
    if P['FX']:                      # vague 4 : vx peut dépasser VXMAX après un spécial ; un battement n'y touche pas
        S[2] = min(S[2] + P['FX'], P['VXMAX'])
    S[11] = BIG; S[18] += 1          # D2 : un seul battement entre deux contacts


PL_G = 6                                 # livraison 3 : marge du plongeon en pas (TUNING.diveGuard 0,05 s)


def do_dive(P, S):
    S[3] = min(S[3], -S[33]); S[31] = 1; S[32] += 1     # livraison 3 : une fois par saut


def plan_dive(P, S, V, B, bot, rng, noisy, t0, tc):
    """Tick du plongeon (ou BIG) quand la graine va au sol au tick tc sans aile disponible :
    le robot cherche l'instant qui le pose sur un chapeau (milieu de la plus longue plage gagnante)."""
    if S[33] <= 0.0 or S[31] or t0 >= tc:
        return BIG
    if noisy and rng.random() < bot['p_inatt']:
        return BIG                       # inattentif : ne pense pas à plonger
    succ = []
    for tk in range(t0, tc, 6):
        T = S[:]; T[24] = None
        if advance(P, T, V, B, tk) != TICK or T[40]:
            continue                     # contact avant, ou poussée du pissenlit (le toucher serait ignoré)
        do_dive(P, T)
        ev = advance(P, T, V, B, BIG)
        if ev == BOUNCE or ev == DOOR:
            succ.append(tk)
    if not succ:
        return BIG
    best = (0, 0); a = 0
    for j in range(1, len(succ) + 1):
        if j == len(succ) or succ[j] - succ[j - 1] > 6:
            if j - a > best[0]:
                best = (j - a, (succ[a] + succ[j - 1]) // 2)
            a = j
    tk = best[1]
    if noisy:
        tk += int(tgauss(rng, bot['sig_flap'] / DT))
    return max(t0, min(tc - 1, tk))


def tgauss(rng, sig):
    v = rng.gauss(0.0, sig)
    return max(-2.5 * sig, min(2.5 * sig, v))


def plan_flap(P, S, V, B, bot, rng, noisy, tc):
    """Tick du prochain battement (ou BIG), quand la graine va toucher le sol au tick tc.
    Le robot cherche l'instant de battement qui le pose sur un chapeau ; sinon (ou s'il ne vise
    pas) il bat au dernier moment pour gagner de la distance."""
    if S[5] <= 0:
        return BIG
    t0 = max(S[4] + 1, S[11], S[4] + S[40] + 1)    # vague 4 : pas de battement pendant la poussée
    if t0 >= tc:
        return BIG
    sig = bot['sig_flap'] / DT
    last = max(t0, tc - 14)
    if bot['p_inatt'] >= 1.0 or (noisy and rng.random() < bot['p_inatt']):
        return max(t0, min(tc - 1, last + (int(tgauss(rng, sig)) if noisy else 0)))
    succ = []
    for tk in range(t0, tc, 12):
        T = S[:]; T[24] = None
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


# études (tools/etude_trainees.py) : appelé à la fin de chaque vol avec (ciel, masque des ramassages, disposition)
ARC_HOOK = None
ICE_STATS = [0, 0]        # étude Hiver : contacts sur glace, contacts sur un chapeau
LAUNCH_HOOK = None      # étude des améliorations (16/12) : (biome, t, x0, x, rebonds, parfaits, sauts, niveaux) par lancer


def fly(P, V, B, lv, x0, ang, pw, bot, rng, noisy=True, J=None, sky=None):
    """Un lancer complet depuis x0. J : liste où ranger les longueurs de saut (entre deux contacts).
    Retourne (x, durée s, rebonds, porte, contacts plafond, rebonds parfaits, bulles, zones de vent arrière prises)."""
    S = new_state(P, lv, x0, ang, pw, sky)
    Wt0 = Wt = int(round((P['PARF_W'] + P['PARF_DW'] * lv['tempo']) / DT))
    p_parf = bot['p_parf']
    Gt = int(round(P['BON_W'] / DT))
    forced = -1
    late_good = False
    lastc = -1000                         # tick du dernier contact (le plongeon n'est pas tenté juste après)
    while True:
        T = S[:]; T[24] = None
        ev0 = advance(P, T, V if len(V) <= 8 else V[:8] + (V[8][:],), B, BIG)   # la prévision ne dégèle rien
        tc = T[4]
        ft = BIG
        act = 0
        if forced >= 0:                       # toucher en retard d'un rebond parfait raté : c'est un battement
            if S[5] > 0 and max(forced, S[4] + 1, S[11], S[4] + S[40] + 1) < tc:
                ft = max(forced, S[4] + 1, S[11], S[4] + S[40] + 1)   # pas pendant la poussée du pissenlit
            forced = -1
        if ft == BIG:
            if ev0 == BOUNCE:
                Wt = Wt0
                iceT = len(V) > 8 and T[9] >= 0 and V[8][T[9]]
                if iceT and P['ICE'] == 'R1':
                    Wt = int(round(Wt0 * P['ICE_W']))
                if p_parf > 0.0 and not (iceT and P['ICE'] == 'R2') and ((rng.random() < p_parf) if noisy else p_parf >= 0.5):
                    tp = tc - Wt // 2 + (int(tgauss(rng, bot['sig_tap']) / DT) if noisy else 0)
                    if tp >= tc:
                        if S[19] > 0 and tp - tc <= Gt:
                            late_good = True      # juste après le contact : « bon », la série est rendue
                        else:
                            forced = tp           # trop tard
                    elif max(tp, S[4] + 1) >= tc - Wt:
                        S[13] = 1                 # dans la fenêtre : rebond parfait
                    elif max(tp, S[4] + 1) >= tc - Wt - Gt:
                        S[20] = 1                 # un peu trop tôt : « bon », jamais un battement (décision 4)
                    elif S[5] > 0 and tp >= max(S[4] + 1, S[11]):
                        ft = tp                   # trop tôt : battement involontaire
            elif ev0 != DOOR:
                ft = plan_flap(P, S, V, B, bot, rng, noisy, tc)
                if ft == BIG and (S[5] <= 0 or S[11] == BIG):     # livraison 3 : plus d'aile dans ce saut
                    ft = plan_dive(P, S, V, B, bot, rng, noisy, max(S[4] + 1, lastc + Gt + PL_G + 1, S[4] + S[40] + 1), tc)
                    act = 1
        ev = advance(P, S, V, B, ft)
        if ev == TICK:
            if S[5] > 0 and S[4] >= S[11]:
                do_flap(P, S)
            elif act and S[33] > 0.0 and not S[31] and not S[40]:
                do_dive(P, S)
            continue
        lastc = S[4]
        if J is not None:
            J.append((S[0] - S[15], S[18], S[15] == x0))
        S[15] = S[0]; S[18] = 0
        if ev == BOUNCE:
            if late_good:
                late_good = False
                if S[21] > 0:
                    S[19] = S[21]; S[21] = 0
                elif S[19] > 0 and not S[23] and S[22] == S[4]:
                    S[23] = 1                     # goutte consommée à ce contact : le « bon » en retard la rend
            continue
        if ARC_HOOK is not None and S[24] is not None:
            ARC_HOOK(S[24], S[25], B)
        return (S[0], S[4] * DT, S[7], ev == DOOR, S[12], S[14], bin(S[8]).count('1'), bin(S[17]).count('1'), S[26], S[27])


# ----------------------------------------------------------------------------
# Visée
# ----------------------------------------------------------------------------
ANGLES = (20.0, 25.0, 30.0, 35.0, 40.0, 45.0, 52.0, 60.0)


def aim_candidates(P, V, B, lv, x0, nmax):
    """Tirs dont le premier contact est un chapeau (ce que montrent les pointillés),
    classés par une estimation du saut suivant. Validés par la simulation elle-même."""
    xs, hs, Rs, rs, vm, tops, maxR = V[:7]
    G = P['G']; vmax = P['V0'] + P['DV'] * lv['puissance']; VXMAX = P['VXMAX']
    raw = []
    for i in range(bisect.bisect_right(xs, x0 + 1.0), len(xs)):
        if xs[i] - x0 > vmax * vmax / G + 5:
            break
        for s in (0.0, 0.35):
            X = xs[i] + s * rs[i] - x0
            R = rs[i] + RG
            Yc = hs[i] + math.sqrt(max(R * R - (s * rs[i]) ** 2, 0.0)) - Y0
            for ang in ANGLES:
                a = math.radians(ang); c = math.cos(a); tn = math.tan(a)
                den = 2 * c * c * (X * tn - Yc)
                if den <= 0:
                    continue
                v0 = math.sqrt(G * X * X / den)
                pw = v0 / vmax
                if pw > 1.0 or pw < P['PMIN'] or v0 * c > VXMAX:
                    continue
                vx = v0 * c; vy = v0 * math.sin(a) - G * X / vx
                if vy >= 0:
                    continue
                ph = math.radians(s * P['PHI']); sn = math.sin(ph); cs = math.cos(ph)
                vn = vx * sn + vy * cs; vt = (vx * cs - vy * sn) * P['KT']
                vn2 = min(max(P['E'] * abs(vn), vm[i]), P['VPLAF'])
                vx2 = min(VXMAX, max(P['VXMIN'], vt * cs + vn2 * sn)); vy2 = -vt * sn + vn2 * cs
                raw.append((X + vx2 * 2 * vy2 / G, ang, pw))
    raw.sort(reverse=True)
    out = []
    for sc, ang, pw in raw[:nmax * 4]:
        S = new_state(P, lv, x0, ang, pw); S[5] = 0
        ev = advance(P, S, V, B, BIG)
        if ev == DOOR or (ev == BOUNCE and abs(S[10]) < 0.8):
            out.append((S[0] + S[2] * 2 * S[3] / G, ang, pw))
            if len(out) >= nmax:
                break
    out.sort(reverse=True)
    return out


def choose_aim(P, V, B, lv, x0, bot, rng, mem):
    """mem = [angle, puissance, distance retenue] ou None (meilleur tir connu depuis ce lance-pierre)."""
    if bot['visee'] == 'fixe':
        return 40.0, 1.0
    if bot['K'] == 0:
        if mem and rng.random() < bot['reuse']:
            return mem[0], mem[1]
        c = aim_candidates(P, V, B, lv, x0, 3)
        if not c:
            return 40.0, 1.0
        _, ang, pw = c[rng.randrange(len(c))]
        return ang, pw
    c = aim_candidates(P, V, B, lv, x0, bot['K'])
    cands = [(a, p) for _, a, p in c]
    if mem:
        cands.append((mem[0], mem[1]))
    if not cands:
        return 40.0, 1.0
    best = None
    for a, p in cands:
        r = fly(P, V, B, lv, x0, a, p, bot, rng, noisy=False)
        sc = r[0] + (1000 if r[3] else 0)
        if best is None or sc > best[0]:
            best = (sc, a, p)
    return best[1], best[2]


def aide_visee(P, V, B, lv, x0, ang, pw):
    """D7 : aide à la visée. La puissance s'aimante (± AIDE_MARGE) pour que le premier contact
    soit un chapeau, le plus près possible de son centre."""
    best = None
    for k in range(-6, 7):
        d = k * P['AIDE_MARGE'] / 6.0
        p = max(P['PMIN'], min(1.0, pw * (1 + d)))
        S = new_state(P, lv, x0, ang, p); S[5] = 0
        if advance(P, S, V, B, BIG) == BOUNCE and S[9] >= 0:   # un spécial n'est pas visé (aimAssist.ts)
            sc = (abs(S[10]), abs(d))
            if best is None or sc < best[0]:
                best = (sc, p)
    return best[1] if best else pw


# ----------------------------------------------------------------------------
# Objectifs (GDD 9.1 : même liste). Un type = une icône + un nombre. Seuil calculé au tirage,
# d'après le record du joueur dans le biome en cours. Tirage : ordre fixe ORDRE, en sautant
# les types déjà affichés ou sans objet ; « biome » = le type propre au biome en cours.
# ----------------------------------------------------------------------------
ORDRE = ('dist', 'reb', 'nb', 'parf', 'biome', 'pal')
OBJ_BIOME = ('bul', 'nen', 'vent', 'voute')
OBJ_TYPES = ('dist', 'reb', 'nb', 'parf', 'pal', 'bul', 'nen', 'vent', 'voute')


def obj_seuil(P, typ, st):
    """Seuil d'un nouvel objectif, ou None s'il est sans objet. st = état et records du biome."""
    if typ == 'dist':
        if st['dist'] >= st['L'] - 1:
            return None
        return min(st['L'], 5.0 * math.ceil((max(st['dist'], 20.0) + 10.0) / 5.0))
    if typ == 'reb':
        return max(3, int(round(0.75 * st['reb'])))
    if typ == 'parf':
        return max(1, int(round(0.75 * st['parf'])))
    if typ == 'nb':
        return st['nb'] + 3
    if typ == 'pal':
        return max(2, st['pal'] + 1) if st['pal'] < P['PAL_MAX'] else None
    if typ == 'nen':
        return st['nen'] + 1
    mx = {'bul': st['nbul'], 'vent': st['narr'], 'voute': st['nlow']}[typ]
    return st[typ] + 1 if st[typ] < mx else None


def obj_tire(P, bi, st, active, ptr):
    """Tire le prochain objectif applicable. Retourne ([type, seuil, âge], nouveau pointeur).
    Un type remplacé pour blocage (st['exclus']) ne revient pas avant le biome suivant."""
    for k in range(len(ORDRE)):
        typ = ORDRE[(ptr + k) % len(ORDRE)]
        if typ == 'biome':
            typ = OBJ_BIOME[bi]
        if typ in st['exclus'] or any(a and a[0] == typ for a in active):
            continue
        th = obj_seuil(P, typ, st)
        if th is not None:
            return [typ, th, 0], (ptr + k + 1) % len(ORDRE)
    return None, ptr


# ----------------------------------------------------------------------------
# Partie complète
# ----------------------------------------------------------------------------
def play(args):
    P, botname, seed = args
    bot = BOTS[botname]
    rng = random.Random(seed * 1000003 + sum(map(ord, botname)))
    lv = {k: 0 for k in UPS}
    maxlv = {k: len(P['COUTS'][k]) for k in UPS}
    spores = 0; tgame = 0.0; ng = 0
    log = []          # par lancer : (biome, t_début, durée, x, rebonds, porte, record, nouveau, palier, fusion, n_champ, gain, parfaits, plein)
    achats = []       # (t, amélioration, biome)
    per_biome = []
    earned_tot = 0; obj_tot = 0
    obj_n = {t: 0 for t in OBJ_TYPES}; obj_bloq = {t: 0 for t in OBJ_TYPES}
    jh = [dict() for _ in range(4)]; longs = [[0, 0, 0, 0] for _ in range(4)]
    first_fus = None; first_new = None; fus_forcee = False; d_forcee = None; t_crash1 = None
    aide_next = False; ov_max = 0; ov_sans = 0; tier_max = 0
    optr = 0
    ciel = [0] * 17      # gain distance + rebonds, des bouffées, des dorées, lancers, lancers avec une dorée ; par biome : lancers avec une dorée, lancers, bouffées
    for bi in range(4):
        B = Layout(P, bi)
        L = B.L; M = P['MB'][bi]
        g = [[float(x), m, 0, 1] for x, m, k in P['START'][bi] if k == 0]
        pending = [(x, m, k) for x, m, k in P['START'][bi] if k > 0]
        fr = P['RELAIS'] if isinstance(P['RELAIS'], list) else ([P['RELAIS']] if P['RELAIS'] else [])
        relaisL = [f * L for f in fr]                 # livraison 1 : plusieurs relais, allumés dans l'ordre
        nlit = 0
        x0 = 0.0
        best = 0.0; mem = None; n = 0; earned = 0; t_b0 = tgame; stuck = False
        sans_rec = 0; serie = 0; serie_max = 0; t_relais = None
        st = dict(L=L, dist=0.0, reb=0, parf=0, nb=0, pal=0, bul=0, nen=0, vent=0, voute=0,
                  nbul=len(B.bub), narr=B.narr, nlow=len(B.low), exclus=set())
        active = [None, None, None]
        for j in range(3):
            active[j], optr = obj_tire(P, bi, st, active, optr)
        while True:
            V = view(P, g, lv, P['LEN0'][bi])
            PF = pf(P, lv)
            ang, pw = choose_aim(PF, V, B, lv, x0, bot, rng, mem)
            a2 = max(P['AMIN'], min(P['AMAX'], ang + tgauss(rng, bot['sig_ang'])))
            p2 = max(P['PMIN'], min(1.0, pw * (1 + tgauss(rng, bot['sig_pow']))))
            if ng < P['AIDE_LANCERS'] or aide_next:
                p2 = aide_visee(PF, V, B, lv, x0, a2, p2)
                aide_next = False
            J = []
            x0_launch = x0
            sky = build_sky(P, V, B, x0, sky_seed(bi)) if P['CIEL'] else None
            x, t, nb, door, nceil, nparf, nbul, nvent, npuff, ngold = fly(PF, V, B, lv, x0, a2, p2, bot, rng, J=J, sky=sky)
            n += 1; ng += 1
            h = jh[bi]
            for d, nf, prem in J:
                k = int(d * 2)
                h[k] = h.get(k, 0) + 1
                if d > 32.0:                  # d'où viennent les sauts longs : 1er arc, 0, 1, 2 battements ou plus
                    lg = longs[bi]; lg[0 if prem else min(nf, 2) + 1] += 1
            x = min(x, L)
            if ng == 1:
                t_crash1 = t
            rec = x > best + 0.5
            if mem:
                mem[2] *= 0.97
            if mem is None or x > mem[2]:
                mem = [a2, p2, x]
            best = max(best, x)
            new = up = fus = plein = False
            if not door and bot['plante']:
                xp = max(x, x0 + P['X_PLANT_MIN'])            # D11 : plancher de plantation
                for relais in relaisL:
                    if xp >= relais:
                        xp = max(xp, relais + P['X_PLANT_MIN'])
                    elif xp > relais - 3.0:
                        xp = relais - 3.0
                        break
                xp = B.keep_out(xp, x0 + P['X_PLANT_MIN'])   # vague 4 : rien ne pousse près d'un spécial
                force = (first_fus is None and ng == P['FUSION_GARANTIE'])
                if force and not any(abs(xp - m[0]) < base_r(P, m) + P['DM'] for m in g):
                    fus_forcee = True         # hors de portée normale : la règle de garantie joue
                    d_forcee = min(abs(xp - m[0]) for m in g)
                new, up, fus, plein = plant(P, g, xp, 1 if (bi == 1 and B.in_pond(xp)) else 0, force, x0 + P['X_PLANT_MIN'], B.keep)
                if fus and first_fus is None:
                    first_fus = ng
                if new and first_new is None:
                    first_new = ng
            for wx, wm, wk in pending:
                if wk == n:
                    grow_wild(P, g, wx, wm)
            while nlit < len(relaisL) and x >= relaisL[nlit] and not door:
                relais = relaisL[nlit]; nlit += 1
                x0 = relais; mem = None
                if t_relais is None:
                    t_relais = tgame + t
                for dx, wm in P['START_RELAIS']:
                    grow_wild(P, g, B.keep_out(relais + dx, relais), wm)   # près d'un spécial : décalé au bord (16/12)
            o = overlaps(P, g, maxlv['chapeau'])
            if o:
                ov_max = max(ov_max, o)
            kg = P['GAIN_K'][bi] if isinstance(P['GAIN_K'], list) else P['GAIN_K']
            gain = int((x * P['LEN0'][bi] / L + 2 * nb) * M * kg)   # livraison 1 : distance ramenée à la longueur d'origine
            gciel = (npuff * P['CIEL_VP'] + ngold * P['CIEL_VD']) * M
            ciel[0] += gain; ciel[1] += npuff * P['CIEL_VP'] * M; ciel[2] += ngold * P['CIEL_VD'] * M; ciel[3] += 1
            ciel[4] += ngold > 0
            ciel[5 + bi] += ngold > 0; ciel[9 + bi] += 1; ciel[13 + bi] += npuff
            gain += int(gciel * kg)
            if door:
                gain += P['PORTE'] * M
            # records du biome et objectifs
            mine = [m for m in g if not m[3]]
            tmax = (max(tier(P, m[1]) for m in mine) + 1) if mine else 0
            tier_max = max(tier_max, tmax)
            nvoute = sum(1 for a, b in B.low if a >= x0 and b <= x) if bi == 3 else 0
            cur = dict(dist=x, reb=nb, parf=nparf, nb=len(mine), pal=tmax, bul=nbul,
                       nen=sum(1 for m in g if m[2]), vent=nvent, voute=nvoute)
            for k_ in ('dist', 'reb', 'parf', 'bul', 'vent', 'voute'):
                if cur[k_] > st[k_]:
                    st[k_] = cur[k_]
            st['nb'] = cur['nb']; st['pal'] = cur['pal']; st['nen'] = cur['nen']
            og = 0
            if not door:
                for j in range(3):
                    a = active[j]
                    if a is None:
                        active[j], optr = obj_tire(P, bi, st, active, optr)
                        continue
                    if cur[a[0]] >= a[1]:
                        og += int(P['OBJ_R'][a[0]] * M * kg); obj_n[a[0]] += 1
                        active[j] = None
                        active[j], optr = obj_tire(P, bi, st, active, optr)
                    else:
                        a[2] += 1
                        if a[2] >= P['OBJ_BLOQUE']:            # D5 : bloqué 10 lancers -> remplacé
                            obj_bloq[a[0]] += 1
                            if a[0] not in ('dist', 'nb'):     # ces deux-là restent toujours possibles
                                st['exclus'].add(a[0])
                            active[j] = None
                            active[j], optr = obj_tire(P, bi, st, active, optr)
            gain += og; obj_tot += og
            spores += gain; earned += gain
            if rec or door:
                serie = 0
            else:
                sans_rec += 1; serie += 1; serie_max = max(serie_max, serie)
            log.append((bi, tgame, t, x, nb, door, rec, new, up, fus, len(g), gain, nparf, plein))
            if LAUNCH_HOOK is not None:
                LAUNCH_HOOK(bi, tgame, x0_launch, x, nb, nparf, J, lv)
            tgame += t + bot['hors_vol']
            # achats
            while bot['achat'] != 'aucun':
                aff = [(cost(P, k, lv[k]), k) for k in UPS if lv[k] < maxlv[k] and k != P['INTERDIT']
                       and (k != 'plongeon' or bi + (1 if door else 0) >= P['PLONGEON_DES'])]   # comme r.unlocked
                aff = [c for c in aff if c[0] <= spores]
                if not aff:
                    break
                c, k = min(aff) if bot['achat'] == 'glouton' else aff[rng.randrange(len(aff))]
                spores -= c; lv[k] += 1
                achats.append((tgame, k, bi)); tgame += bot['boutique']
                if k == 'puissance':
                    aide_next = True          # D7 : un lancer aidé après chaque achat de Puissance
                    if mem:                   # le robot retrouve son tir habituel (même vitesse, tirage plus court)
                        v_new = P['V0'] + P['DV'] * lv[k]
                        mem[1] = max(P['PMIN'], mem[1] * (v_new - P['DV']) / v_new)
            if door:
                tgame += 10.0
                break
            if n >= 400:
                stuck = True
                break
        earned_tot += earned
        xs_ = [m[0] for m in g]
        per_biome.append(dict(n=n, t0=t_b0, t1=tgame, minutes=(tgame - t_b0) / 60.0, champ=len(g), gain=earned,
                              lv='/'.join(str(lv[k]) for k in UPS), stuck=stuck, sans_rec=sans_rec, serie=serie_max,
                              tiers=[tier(P, m[1]) for m in g], xs=xs_, nen=sum(1 for m in g if m[2]),
                              sauvages=sum(1 for m in g if m[3]), t_relais=t_relais,
                              ov_sans=overlaps(P, g, maxlv['chapeau'], borne=False), g=[m[:] for m in g]))
        if stuck:
            break
    return dict(bot=botname, seed=seed, log=log, biomes=per_biome, minutes=tgame / 60.0, tfin=tgame,
                fini=len(per_biome) == 4 and not per_biome[-1]['stuck'], achats=achats,
                reste=spores, gagne=earned_tot, obj=obj_tot, obj_n=obj_n, obj_bloq=obj_bloq, lv=dict(lv),
                jh=jh, longs=longs, d_forcee=d_forcee, first_fus=first_fus, first_new=first_new, fus_forcee=fus_forcee, t_crash1=t_crash1,
                ov_max=ov_max, tier_max=tier_max, ciel=ciel)


# ----------------------------------------------------------------------------
# Mesures
# ----------------------------------------------------------------------------
def pct(v, q):
    v = sorted(v)
    if not v:
        return float('nan')
    return v[min(len(v) - 1, int(q * len(v)))]


def hpct(h, q):
    """Centile d'un histogramme {tranche de 0,5 m : effectif} ; borne haute de la tranche."""
    tot = sum(h.values())
    if not tot:
        return float('nan')
    acc = 0
    for k in sorted(h):
        acc += h[k]
        if acc > q * tot or acc == tot:
            return (k + 1) / 2.0
    return float('nan')


def ecarts(points):
    return [b - a for a, b in zip(points, points[1:])]


def analyse(P, res):
    out = {}
    fin = [r for r in res if r['fini']]
    out['n'] = len(res); out['finis'] = len(fin)
    mins = [r['minutes'] for r in fin]
    out['minutes'] = (statistics.mean(mins), pct(mins, 0.1), pct(mins, 0.5), pct(mins, 0.9), min(mins), max(mins)) if mins else None
    out['lancers'] = statistics.mean(len(r['log']) for r in fin) if fin else None
    out['biomes'] = []
    for bi in range(4):
        bs = [r['biomes'][bi] for r in res if len(r['biomes']) > bi and not r['biomes'][bi]['stuck']]
        if not bs:
            out['biomes'].append(None); continue
        ls = [l for r in res for l in r['log'] if l[0] == bi]
        d = [l[2] for l in ls]
        h = {}
        for r in res:
            for k, v in r['jh'][bi].items():
                h[k] = h.get(k, 0) + v
        tot_j = sum(h.values())
        mn = [b['minutes'] for b in bs]
        # plus long temps sans achat dans le biome (par partie)
        sa = []
        for r in res:
            if len(r['biomes']) > bi and not r['biomes'][bi]['stuck']:
                b = r['biomes'][bi]
                pts = [b['t0']] + [a[0] for a in r['achats'] if a[2] == bi] + [b['t1']]
                sa.append(max(ecarts(pts)) / 60.0)
        tiers = [t for b in bs for t in b['tiers']]
        out['biomes'].append(dict(
            lancers=(statistics.mean(b['n'] for b in bs), min(b['n'] for b in bs), max(b['n'] for b in bs)),
            minutes=(statistics.mean(mn), pct(mn, 0.1), pct(mn, 0.9)),
            disp=pct(mn, 0.9) - pct(mn, 0.1),
            champ=(statistics.mean(b['champ'] for b in bs), max(b['champ'] for b in bs)),
            gain=statistics.mean(b['gain'] for b in bs),
            vol=(statistics.mean(d), pct(d, 0.5), pct(d, 0.05), max(d)),
            lv=bs[len(bs) // 2]['lv'],
            saut=(hpct(h, 0.5), hpct(h, 0.9), sum(v for k, v in h.items() if k >= 72) / max(tot_j, 1)),
            longs=[sum(r['longs'][bi][c] for r in res) / max(tot_j, 1) for c in range(4)],
            sans_rec=(sum(b['sans_rec'] for b in bs) / max(sum(b['n'] for b in bs), 1),
                      pct([b['serie'] for b in bs], 0.5), pct([b['serie'] for b in bs], 0.9), max(b['serie'] for b in bs)),
            sans_achat=(pct(sa, 0.5), pct(sa, 0.9), max(sa)),
            tiers=[sum(1 for t in tiers if t == k) / max(len(tiers), 1) for k in range(len(P['MASS']))],
            relais=statistics.mean(1.0 if b['t_relais'] is not None else 0.0 for b in bs),
            ov_sans=statistics.mean(b['ov_sans'] for b in bs)))
    # intervalles sans record ni achat ; intervalles sans achat (toute la partie, parties finies)
    rp = []; rp_max = []; ia = []; ia_max = []; nach = []
    for r in fin:
        ta = [a[0] for a in r['achats']]
        tr = [l[1] + l[2] for l in r['log'] if l[6] or l[5]]
        e1 = ecarts([0.0] + sorted(ta + tr) + [r['tfin']])
        e2 = ecarts([0.0] + ta + [r['tfin']])
        rp += e1; rp_max.append(max(e1)); ia += e2; ia_max.append(max(e2)); nach.append(len(ta))
    m60 = lambda v: [x / 60.0 for x in v]
    out['sans_rp'] = (pct(m60(rp), 0.5), pct(m60(rp), 0.9), max(m60(rp)) if rp else 0, pct(m60(rp_max), 0.5), pct(m60(rp_max), 0.9))
    out['sans_achat'] = (pct(m60(ia), 0.5), pct(m60(ia), 0.9), max(m60(ia)) if ia else 0, pct(m60(ia_max), 0.5), pct(m60(ia_max), 0.9))
    out['nachats'] = statistics.mean(nach) if nach else 0
    # lancers « sans progrès », fenêtres de lisibilité
    nop = tot = 0; maxstall = 0; maxw20 = maxw32 = 0; runaway = 0; volmax = 0.0
    for r in res:
        run = 0; cur = -1
        for l in r['log']:
            if l[0] != cur:
                cur = l[0]; run = 0
            tot += 1
            volmax = max(volmax, l[2])
            if l[2] > 90:
                runaway += 1
            if l[5] or l[6] or l[7] or l[8]:
                run = 0
            else:
                nop += 1; run += 1; maxstall = max(maxstall, run)
        for b in r['biomes']:
            xs = b['xs']
            for w, name in ((20.0, 0), (32.0, 1)):
                j = 0; mw = 0
                for i in range(len(xs)):
                    while xs[i] - xs[j] > w:
                        j += 1
                    mw = max(mw, i - j + 1)
                if name == 0:
                    maxw20 = max(maxw20, mw)
                else:
                    maxw32 = max(maxw32, mw)
    out['sans_progres'] = (nop / max(tot, 1), maxstall)
    out['maxwin'] = (maxw20, maxw32); out['runaway'] = runaway; out['volmax'] = volmax
    # objectifs
    out['obj'] = {}
    for t in OBJ_TYPES:
        out['obj'][t] = (statistics.mean(r['obj_n'][t] for r in fin) if fin else 0,
                         sum(1 for r in fin if r['obj_n'][t] > 0) / max(len(fin), 1),
                         statistics.mean(r['obj_bloq'][t] for r in fin) if fin else 0)
    out['obj_tot'] = (statistics.mean(sum(r['obj_n'].values()) for r in fin) if fin else 0,
                      statistics.mean(sum(r['obj_bloq'].values()) for r in fin) if fin else 0,
                      max(sum(r['obj_bloq'].values()) for r in fin) if fin else 0)
    # première minute
    a1 = [r['achats'][0][0] for r in res if r['achats']]
    out['achat1'] = (pct(a1, 0.5), pct(a1, 0.9), max(a1)) if a1 else (0, 0, 0)
    l1 = [next((i + 1 for i, l in enumerate(r['log']) if l[1] + l[2] <= r['achats'][0][0] < l[1] + l[2] + 60), 0) for r in res if r['achats']]
    out['achat1_lancer'] = (pct(l1, 0.5), pct(l1, 0.9)) if l1 else (0, 0)
    c1 = [r['t_crash1'] for r in res]
    out['crash1'] = (pct(c1, 0.5), pct(c1, 0.9), max(c1))
    ff = [r['first_fus'] if r['first_fus'] is not None else 999 for r in res]
    out['fusion1'] = (statistics.mean(ff), max(ff), sum(1 for f in ff if f <= 2) / len(ff),
                      sum(1 for r in res if r['fus_forcee']) / len(res))
    dfo = [r['d_forcee'] for r in res if r['d_forcee'] is not None]
    out['d_forcee'] = (pct(dfo, 0.5), max(dfo)) if dfo else (0.0, 0.0)
    fn = [r['first_new'] if r['first_new'] is not None else 999 for r in res]
    out['nouveau1'] = (pct(fn, 0.5), pct(fn, 0.9), max(fn))
    out['ov'] = max(r['ov_max'] for r in res)
    out['tiers'] = [sum(1 for r in fin if r['tier_max'] >= k) / max(len(fin), 1) for k in (3, 4)]
    out['gagne'] = statistics.mean(r['gagne'] for r in fin) if fin else None
    out['objsp'] = statistics.mean(r['obj'] for r in fin) if fin else None
    out['reste'] = statistics.mean(r['reste'] for r in fin) if fin else None
    out['niv'] = statistics.mean(sum(r['lv'].values()) for r in fin) if fin else None
    out['tout_achete'] = sum(1 for r in fin if sum(r['lv'].values()) >= sum(len(c) for c in P['COUTS'].values())) / max(len(fin), 1)
    return out


def courbes(res, pas=5):
    """Distance moyenne, champignons et durée de vol par tranche de `pas` lancers, par biome."""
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


def run(P, botname, n, seed0=0, procs=4):
    jobs = [(P, botname, seed0 + i) for i in range(n)]
    if procs <= 1:
        return [play(j) for j in jobs]
    with Pool(procs) as pool:
        return pool.map(play, jobs, chunksize=max(1, n // (procs * 8)))


def rapport(P, botname, res, detail=True):
    a = analyse(P, res)
    print('== robot %s : %d parties, %d finies' % (botname, a['n'], a['finis']))
    if a['minutes']:
        m = a['minutes']
        print('  fin : %.1f min en moyenne (p10 %.1f, médiane %.1f, p90 %.1f, min %.1f, max %.1f) ; %.0f lancers'
              % (m[0], m[1], m[2], m[3], m[4], m[5], a['lancers']))
    for bi, b in enumerate(a['biomes']):
        if b:
            print('  biome %d : lancers %.0f [%d-%d] ; %.1f min [p10 %.1f, p90 %.1f, écart %.1f] ; saut médian %.1f m, p90 %.1f m, > 36 m : %.1f %% ; '
                  'lancers sans record %.0f %% (série médiane %d, p90 %d, max %d) ; plus long temps sans achat : médiane %.1f, p90 %.1f, max %.1f min'
                  % (bi + 1, b['lancers'][0], b['lancers'][1], b['lancers'][2], b['minutes'][0], b['minutes'][1], b['minutes'][2], b['disp'],
                     b['saut'][0], b['saut'][1], 100 * b['saut'][2], 100 * b['sans_rec'][0], b['sans_rec'][1], b['sans_rec'][2], b['sans_rec'][3],
                     b['sans_achat'][0], b['sans_achat'][1], b['sans_achat'][2]))
            print('            champignons %.0f (max %d) ; paliers 1/2/3/4 : %s %% ; relais atteint %.0f %% ; gain %.0f ; vol moyen %.1f s (médian %.1f, p5 %.1f, max %.0f) ; '
                  'niveaux %s ; chevauchements au niveau max sans la borne : %.1f par jardin ; sauts > 32 m : 1er arc %.1f %%, sans battement %.1f %%, 1 battement %.1f %%, 2 ou plus %.1f %%'
                  % ((b['champ'][0], b['champ'][1], ' / '.join('%.0f' % (100 * t) for t in b['tiers']), 100 * b['relais'], b['gain'],
                      b['vol'][0], b['vol'][1], b['vol'][2], b['vol'][3], b['lv'], b['ov_sans']) + tuple(100 * v for v in b['longs'])))
    s = a['sans_rp']; q = a['sans_achat']
    print('  temps sans record ni achat (min) : médiane %.2f, p90 %.2f, max %.1f ; pire intervalle d\'une partie : médiane %.1f, p90 %.1f' % s)
    print('  temps sans achat (min) : médiane %.2f, p90 %.2f, max %.1f ; pire intervalle d\'une partie : médiane %.1f, p90 %.1f ; %.1f achats par partie' % (q + (a['nachats'],)))
    print('  objectifs : %.1f remplis et %.1f remplacés (bloqués 10 lancers) par partie, max %d ; par type (remplis / part des parties / bloqués) : %s'
          % (a['obj_tot'][0], a['obj_tot'][1], a['obj_tot'][2],
             ', '.join('%s %.1f / %.0f %% / %.1f' % (t, v[0], 100 * v[1], v[2]) for t, v in a['obj'].items())))
    print('  premier crash : médiane %.1f s, p90 %.1f s, max %.1f s après le lâcher (champignon sorti de terre 0,4 s plus tard) ; '
          'première fusion : lancer %.1f en moyenne, au plus tard %d, au lancer 1 ou 2 dans %.0f %% des parties, forcée hors de portée normale dans %.0f %% des parties (écart médian %.0f m, max %.0f m) ; '
          'premier champignon neuf du joueur : lancer médian %d, p90 %d'
          % (a['crash1'] + (a['fusion1'][0], a['fusion1'][1], 100 * a['fusion1'][2], 100 * a['fusion1'][3], a['d_forcee'][0], a['d_forcee'][1], a['nouveau1'][0], a['nouveau1'][1])))
    print('  premier achat : médiane %.0f s, p90 %.0f s, max %.0f s après le début de la partie' % a['achat1'])
    print('  chevauchements de chapeaux au niveau max de Chapeau large (avec la borne) : %d ; parties avec un palier 3 : %.0f %%, un palier 4 : %.0f %%'
          % (a['ov'], 100 * a['tiers'][0], 100 * a['tiers'][1]))
    print('  lancers sans progrès : %.1f %% (série max %d) ; champignons max dans 20 m : %d, dans 32 m : %d ; vol le plus long %.0f s ; vols > 90 s : %d'
          % (100 * a['sans_progres'][0], a['sans_progres'][1], a['maxwin'][0], a['maxwin'][1], a['volmax'], a['runaway']))
    if a['gagne']:
        print('  spores gagnées %.0f (dont objectifs %.0f) ; reste à la fin %.0f ; niveaux achetés %.1f / %d ; parties où tout est acheté avant la fin : %.0f %%'
              % (a['gagne'], a['objsp'], a['reste'], a['niv'], sum(len(c) for c in P['COUTS'].values()), 100 * a['tout_achete']))
    if detail:
        for bi, cv in enumerate(courbes(res)):
            print('  biome %d, courbe (lancer : distance m / champignons / vol s) : ' % (bi + 1)
                  + ' | '.join('%d : %.0f / %.0f / %.0f' % (k, d, c, t) for k, d, c, t, nn in cv if nn >= len(res) * 0.3))
    return a


def ligne(P, botname, res):
    a = analyse(P, res)
    m = a['minutes']
    bs = ' '.join('%d:%.0fL/%.1fm[%.1f]/j%.0f-%.0f(%s)/sa%.1f' % (i + 1, b['lancers'][0], b['minutes'][0], b['disp'], b['saut'][0], b['saut'][1], '/'.join('%.0f' % (100 * v) for v in b['longs']), b['sans_achat'][1])
                  if b else '-' for i, b in enumerate(a['biomes']))
    print('%-15s fin %d/%d %s | %s | sansRP p90 %.2f max %.1f | sansAchat p90 %.2f (%.0f ach) | obj %.0f bloq %.1f min%% %.0f | crash1 %.1f/%.1f fus1 max %d forcee %.0f%% | ov %d | T3 %.0f%% T4 %.0f%% | gagne %s reste %s niv %s tout %.0f%%' % (
        botname, a['finis'], a['n'], ('%.1f min [%.0f-%.0f] %.0fL' % (m[0], m[1], m[3], a['lancers'])) if m else '-', bs,
        a['sans_rp'][1], a['sans_rp'][2], a['sans_achat'][1], a['nachats'], a['obj_tot'][0], a['obj_tot'][1],
        100 * min(v[1] for v in a['obj'].values()), a['crash1'][0], a['crash1'][1], a['fusion1'][1], 100 * a['fusion1'][3], a['ov'],
        100 * a['tiers'][0], 100 * a['tiers'][1],
        '%.1fk' % (a['gagne'] / 1000) if a['gagne'] else '-', '%.1fk' % (a['reste'] / 1000) if a['gagne'] else '-',
        '%.1f' % a['niv'] if a['niv'] else '-', 100 * a['tout_achete']), flush=True)
    c = [sum(r['ciel'][k] for r in res) for k in range(17)]
    if c[0]:
        print('%-15s ciel : bouffées %.1f %% + dorées %.1f %% du gain distance + rebonds ; dorée prise dans %.1f %% des lancers (%s) ; bouffées par lancer %s' % (
            '', 100 * c[1] / c[0], 100 * c[2] / c[0], 100 * c[4] / max(1, c[3]),
            ' / '.join('%.0f' % (100 * c[5 + b] / max(1, c[9 + b])) for b in range(4)),
            ' / '.join('%.1f' % (c[13 + b] / max(1, c[9 + b])) for b in range(4))), flush=True)
    return a


def couts(P):
    print('== coûts')
    tot = 0
    for k in UPS:
        cs = P['COUTS'][k]
        tot += sum(cs)
        print('  %-11s %s = %d' % (k, cs, sum(cs)))
    print('  total %d spores, %d niveaux' % (tot, sum(len(c) for c in P['COUTS'].values())))


def temps_moyen(res):
    """Minutes moyennes ; une partie non finie compte pour son temps à l'arrêt (borne basse)."""
    return statistics.mean(r['minutes'] for r in res), sum(1 for r in res if not r['fini'])


def criteres(P, A, R, val):
    """Tableau cibles / mesures. A : analyses par robot ; R : résultats bruts ; val : valeur des améliorations."""
    rows = []

    def add(dec, nom, cible, mesure, ok):
        rows.append((dec, nom, cible, mesure, 'atteint' if ok else 'NON ATTEINT'))
    if 'bon' in R and 'dernier_moment' in R:
        nd = len(R['dernier_moment'])
        tb, _ = temps_moyen(R['bon'][:nd]); td, nf = temps_moyen(R['dernier_moment'])
        add('D1', 'bon plus rapide que dernier_moment', '>= 25 %',
            '%.1f %% (%.1f contre %.1f min%s)' % (100 * (1 - tb / td), tb, td, ', %d non finies' % nf if nf else ''), tb <= 0.75 * td)
    for b in ('moyen', 'bon'):
        if b in A:
            for bi, x in enumerate(A[b]['biomes']):
                if x:
                    add('D2', 'saut médian / p90, biome %d, %s' % (bi + 1, b), '<= 20 / <= 32 m',
                        '%.1f / %.1f m' % (x['saut'][0], x['saut'][1]), x['saut'][0] <= 20 and x['saut'][1] <= 32)
    for b, lo, hi in (('moyen', 45, 60), ('bon', 30, 45)):
        if b in A and A[b]['minutes']:
            m = A[b]['minutes'][0]
            add('D3', 'fin du jeu, moyenne, %s' % b, '%d à %d min' % (lo, hi), '%.1f min (%d/%d finies)' % (m, A[b]['finis'], A[b]['n']),
                lo <= m <= hi and A[b]['finis'] == A[b]['n'])
            b3, b4 = A[b]['biomes'][2], A[b]['biomes'][3]
            if b3 and b4:
                add('D3', 'biome 4 plus court que biome 3, %s' % b, 'durée 4 < durée 3', '%.1f contre %.1f min' % (b4['minutes'][0], b3['minutes'][0]),
                    b4['minutes'][0] < b3['minutes'][0])
            add('D3', 'temps sans record ni achat, p90, %s' % b, '<= 3 min', '%.2f min (médiane %.2f, max %.1f)' % (A[b]['sans_rp'][1], A[b]['sans_rp'][0], A[b]['sans_rp'][2]),
                A[b]['sans_rp'][1] <= 3.0)
            add('D4', 'plus long temps sans achat d\'une partie (fin comprise), p90, %s' % b, '<= 2 min', '%.2f min (médiane %.2f ; intervalles regroupés p90 %.2f)' % (A[b]['sans_achat'][4], A[b]['sans_achat'][3], A[b]['sans_achat'][1]),
                A[b]['sans_achat'][4] <= 2.0)
    if val:
        base, items = val
        for k, (tm, nf) in items.items():
            v = tm / base - 1
            add('D4', 'valeur de %s (moyen)' % k, '>= 8 % du temps', '+%.1f %% (%.1f contre %.1f min%s)' % (100 * v, tm, base, ', %d non finies' % nf if nf else ''), v >= 0.08)
    for b in ('moyen', 'bon'):
        if b in A:
            worst = min(A[b]['obj'].items(), key=lambda kv: kv[1][1])
            add('D5', 'type d\'objectif le moins souvent rempli, %s' % b, '>= 80 % des parties', '%s : %.0f %%' % (worst[0], 100 * worst[1][1]), worst[1][1] >= 0.8)
    if A:
        ov = max(a['ov'] for a in A.values())
        add('D6', 'chevauchements de chapeaux au niveau max (tous robots)', '0', '%d' % ov, ov == 0)
    for b in ('moyen', 'bon'):
        if b in A:
            c = A[b]['crash1']; f = A[b]['fusion1']
            add('D7', 'premier crash après le lâcher, médiane / p90, %s' % b, '<= 6 s', '%.1f / %.1f s' % (c[0], c[1]), c[1] <= 6.0)
            add('D7', 'première fusion au plus tard, %s' % b, 'avant le lancer 4', 'lancer %d' % f[1], f[1] <= 3)
            b2, b3 = A[b]['biomes'][1], A[b]['biomes'][2]
            if b2 and b3:
                add('D8', 'écart p10-p90 de durée, biome 3 contre biome 2, %s' % b, 'biome 3 <= biome 2', '%.1f contre %.1f min' % (b3['disp'], b2['disp']), b3['disp'] <= b2['disp'])
    print('== critères (cible / mesure)')
    for r in rows:
        print('  %-3s | %-58s | %-18s | %-48s | %s' % r)
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--n', type=int, default=300, help='parties pour moyen et bon')
    ap.add_argument('--n2', type=int, default=60, help='parties pour les autres robots et pour la valeur des améliorations')
    ap.add_argument('--bots', default='moyen,bon,dernier_moment,tir_fixe,sans_plantation')
    ap.add_argument('--set', action='append', default=[], help='PARAM=valeur JSON, ex. G=18 ou "LEN=[240,300,360,300]" ou COUTS.tempo=[100,500]')
    ap.add_argument('--procs', type=int, default=4)
    ap.add_argument('--bref', action='store_true')
    ap.add_argument('--ligne', action='store_true', help='une ligne par robot (réglage)')
    ap.add_argument('--sans-valeur', action='store_true', help='ne pas mesurer la valeur de chaque amélioration')
    ap.add_argument('--valeur', default=','.join(UPS), help='améliorations dont mesurer la valeur')
    a = ap.parse_args()
    Q = dict(P)
    for s in a.set:
        k, v = s.split('=', 1)
        v = json.loads(v)
        if k.startswith('COUTS.'):
            Q['COUTS'] = dict(Q['COUTS']); Q['COUTS'][k[6:]] = v
        elif k == 'KCOUT':      # multiplie tous les prix (essais d'économie)
            Q['COUTS'] = {c: [int(x * v) for x in t] for c, t in Q['COUTS'].items()}
        else:
            Q[k] = v
    t0 = time.time()
    if not a.ligne and not a.bref:
        couts(Q)
    A = {}; R = {}
    for b in a.bots.split(','):
        n = a.n if b in ('moyen', 'bon') else a.n2
        R[b] = run(Q, b, n, procs=a.procs)
        A[b] = ligne(Q, b, R[b]) if a.ligne else rapport(Q, b, R[b], detail=not a.bref)
    val = None
    if not a.sans_valeur and 'moyen' in R:
        base, _ = temps_moyen(R['moyen'][:a.n2])
        items = {}
        for k in a.valeur.split(','):
            if not Q['COUTS'][k]:
                continue
            items[k] = temps_moyen(run(dict(Q, INTERDIT=k), 'moyen', a.n2, procs=a.procs))
            print('== valeur de %-10s : sans elle, fin en %.1f min contre %.1f (%+.1f %%)%s'
                  % (k, items[k][0], base, 100 * (items[k][0] / base - 1), ' ; %d parties non finies' % items[k][1] if items[k][1] else ''), flush=True)
        val = (base, items)
    criteres(Q, A, R, val)
    print('(%.0f s)' % (time.time() - t0))


if __name__ == '__main__':
    main()
