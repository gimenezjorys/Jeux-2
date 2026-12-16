"""Étude Hiver (lot 13, M62/M63) : le Pré rejoué sous la neige, sur le jardin laissé par un robot à la fin de l'acte 1.

Les champignons hérités sont gelés ; ceux qu'on plante en hiver sont chauds. Équipement : celui de la fin du jeu.
Règles comparées (sim_equilibrage.advance, P['ICE']) :
  R1 (M62) : sur la glace on glisse (vitesse horizontale +8 %, plafond ×1,15, rebond ×0,55) ; un parfait (fenêtre ×0,8) dégèle.
  R2 (M63) : même glisse, pas de parfait sur la glace ; un contact sur un chapeau chaud dégèle les 2 gelés les plus proches (≤ ICE_RAD).
Porte des relais : 'distance' (comme l'acte 1) ou 'degel' (M62 : N = min(8, ⌈0,6 × gelés du tronçon⌉) dégels dans le tronçon).

Usage : python3 tools/etude_hiver.py --n 8 --procs 4
"""
import argparse
import math
import multiprocessing as mp
import random
import statistics
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))
import sim_equilibrage as se  # noqa: E402


def gel(V, fz):
    return V + (fz,)


def hiver(P, botname, g1, lv, seed, porte, bi=0):
    bot = se.BOTS[botname]
    rng = random.Random(seed * 7919 + 17)
    B = se.Layout(P, bi)
    L = B.L
    g = [m[:4] + [1] for m in g1]                     # tous gelés
    if P['ICE'] == 'R2':                              # M63 : le 1er champignon et ses 2 voisins sont chauds
        for m in g[:3]:
            m[4] = 0
    vols = []
    n_her = len(g)
    relaisL = [f * L for f in P['RELAIS']]
    nlit = 0; x0 = 0.0; mem = None; best = 0.0
    t_tot = 0.0; n = 0; chang = 0; ice_c = 0; all_c = 0; sans = 0; serie = 0; serie_max = 0
    degel_sec = [0] * (len(relaisL) + 1)
    t_relais = []
    PF = None

    def sec_of(x):
        k = 0
        while k < len(relaisL) and x >= relaisL[k]:
            k += 1
        return k

    def besoin(k):
        a = relaisL[k - 1] if k > 0 else 0.0
        b = relaisL[k] if k < len(relaisL) else L
        nf = sum(1 for m in g1 if a <= m[0] < b)
        return 0 if nf < 3 else min(8, math.ceil(0.6 * nf))

    need = [besoin(k) for k in range(len(relaisL) + 1)]
    depuis = 0
    while True:
        V = se.view(P, g, lv, P['LEN0'][bi])
        fz = [1 if len(m) > 4 and m[4] else 0 for m in g]
        PF = se.pf(P, lv)
        ang, pw = se.choose_aim(PF, gel(V, fz[:]), B, lv, x0, bot, rng, mem)
        a2 = max(P['AMIN'], min(P['AMAX'], ang + se.tgauss(rng, bot['sig_ang'])))
        p2 = max(P['PMIN'], min(1.0, pw * (1 + se.tgauss(rng, bot['sig_pow']))))
        # la glace change-t-elle le résultat ? même tir, sans bruit, gelé contre dégelé
        st0 = rng.getstate()
        xb = se.fly(PF, gel(V, [0] * len(fz)), B, lv, x0, a2, p2, bot, rng)[0]
        rng.setstate(st0)
        se.ICE_STATS[0] = se.ICE_STATS[1] = 0
        fzr = fz[:]
        x, t, nb, door, *_ = se.fly(PF, gel(V, fzr), B, lv, x0, a2, p2, bot, rng)   # mêmes tirages : seule la glace diffère
        chang += abs(x - xb) > 5.0
        vols.append(t)
        ice_c += se.ICE_STATS[0]; all_c += se.ICE_STATS[1]
        for k in range(len(g)):
            if fz[k] and not fzr[k]:
                g[k][4] = 0
                degel_sec[sec_of(g[k][0])] += 1
                if g[k][0] >= x0:
                    depuis += 1                            # 'degel2' : dégels devant le lance-pierre, où qu'ils soient
        n += 1; t_tot += t + bot['hors_vol']
        x = min(x, L)
        prog = x > best + 0.5 or any(fz[k] and not fzr[k] for k in range(len(g)))
        best = max(best, x)
        if mem:
            mem[2] *= 0.97
        if mem is None or x > mem[2]:
            mem = [a2, p2, x]
        if not door:
            xp = max(x, x0 + P['X_PLANT_MIN'])
            for relais in relaisL:
                if xp >= relais:
                    xp = max(xp, relais + P['X_PLANT_MIN'])
                elif xp > relais - 3.0:
                    xp = relais - 3.0
                    break
            xp = B.keep_out(xp, x0 + P['X_PLANT_MIN'])
            se.plant(P, g, xp, 0, False, x0 + P['X_PLANT_MIN'], B.keep)
        while nlit < len(relaisL) and x >= relaisL[nlit] and not door:
            if porte == 'degel' and degel_sec[nlit] < need[nlit]:
                break
            if porte == 'degel2' and depuis < need[nlit]:
                break
            depuis = 0
            x0 = relaisL[nlit]; nlit += 1; mem = None; t_relais.append(t_tot / 60.0)
        if door and porte in ('degel', 'degel2') and nlit < len(relaisL):
            door = False                                   # relais pas tous rallumés : la porte reste fermée
        if prog or door:
            serie = 0
        else:
            sans += 1; serie += 1; serie_max = max(serie_max, serie)
        if door or n >= 400:
            break
    reste = sum(1 for m in g if len(m) > 4 and m[4])
    return dict(min=t_tot / 60.0, n=n, chang=chang / n, ice=ice_c / max(all_c, 1), degel=1 - reste / max(n_her, 1),
                her=n_her, sans=sans / n, vol=statistics.mean(vols), serie=serie_max, relais=t_relais, fini=n < 400)


def job(args):
    P, botname, seed, regle, porte, biomes, patins = args
    r = se.play((P, botname, seed))
    out = []
    for bi in biomes:                                 # acte 2 : les biomes d'hiver à la suite ; Patins après le 1er Printemps
        P2 = dict(P, ICE=regle, ICE_E=patins if bi != biomes[0] and patins else P['ICE_E'])
        out.append(hiver(P2, 'moyen', r['biomes'][bi]['g'], r['lv'], seed, porte, bi) | {'source': botname, 'bi': bi})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--n', type=int, default=6)
    ap.add_argument('--procs', type=int, default=4)
    ap.add_argument('--sources', default='debutant,moyen,bon')
    ap.add_argument('--regles', default='R1,R2')
    ap.add_argument('--portes', default='distance,degel')
    ap.add_argument('--set', action='append', default=[])
    ap.add_argument('--biomes', default='0')
    ap.add_argument('--patins', type=float, default=0.0)
    a = ap.parse_args()
    P = dict(se.P)
    for kv in a.set:
        k, v = kv.split('=', 1)
        P[k] = __import__('json').loads(v)
    biomes = [int(b) for b in a.biomes.split(',')]
    jobs = [(P, s, i, rg, po, biomes, a.patins) for rg in a.regles.split(',') for po in a.portes.split(',')
            for s in a.sources.split(',') for i in range(a.n)]
    with mp.Pool(a.procs) as pool:
        res = pool.map(job, jobs)
    k = 0
    for rg in a.regles.split(','):
        for po in a.portes.split(','):
            print(f'== {rg}, relais par {po} (hiver joué par le robot moyen, équipement de fin de jeu)')
            for s in a.sources.split(','):
                chunk = res[k:k + a.n]; k += a.n
                tot = [sum(x['min'] for x in c) for c in chunk]
                print(f'  [{s}] acte 2 complet : {statistics.mean(tot):.1f} min ({min(tot):.1f}-{max(tot):.1f})')
                for j, bi in enumerate(biomes):
                    rs = [c[j] for c in chunk]
                    print(f'   biome {bi + 1}:', end='')
                    m = lambda f: statistics.mean(f(r) for r in rs)  # noqa: E731
                    rel = [r['relais'][0] for r in rs if r['relais']]
                    print(f" {m(lambda r: r['min']):5.1f} min ({min(r['min'] for r in rs):.1f}-{max(r['min'] for r in rs):.1f}), "
                          f"{m(lambda r: r['n']):5.1f} lancers, finies {sum(r['fini'] for r in rs)}/{len(rs)} ; "
                          f"glace change le tir {100 * m(lambda r: r['chang']):4.0f} % ; contacts sur glace {100 * m(lambda r: r['ice']):4.0f} % ; "
                          f"dégel {100 * m(lambda r: r['degel']):4.0f} % de {m(lambda r: r['her']):.0f} ; "
                          f"sans progrès {100 * m(lambda r: r['sans']):3.0f} % (série max {max(r['serie'] for r in rs)}) ; "
                          f"1er relais {statistics.median(rel) if rel else float('nan'):.1f} min ; vol moyen {m(lambda r: r['vol']):.0f} s")


if __name__ == '__main__':
    main()
