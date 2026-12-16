"""Livraison 4 : la Friche (mode sans fin) jouée par les robots du simulateur de campagne.

Les parcelles viennent du vrai générateur TypeScript (src/sim/friche.ts), exporté en JSON :
  FRICHE_EXPORT=/chemin/parcelles.json npx vitest run tests/unit/friche.test.ts
puis :
  python3 tools/sim_friche.py /chemin/parcelles.json --bots moyen,bon,debutant --n 200
Équipement : tous les niveaux au maximum (la Friche s'ouvre après la campagne, la boutique est alors vide).
Réserve : départ, rendu par porte et plafond comme src/sim/friche.ts (à garder égaux)."""
import argparse, json, os, random, sys
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(__file__))
import sim_equilibrage as S

START, CAP = 12, 15


def refill(n):
    return 5 if n <= 6 else (4 if n <= 10 else 3)


def play(args):
    P, botname, seed, parcels, cfg = args
    start, cap, (r1, r2, r3) = cfg
    rf = lambda n: r1 if n <= 6 else (r2 if n <= 10 else r3)
    bot = S.BOTS[botname]
    rng = random.Random(seed * 7919 + sum(map(ord, botname)))
    lv = {k: len(P['COUTS'][k]) for k in S.UPS}
    P2 = dict(P)
    P2['ASCENDANTS'] = [[], [], [], []]; P2['CRISTAUX'] = [[], [], [], []]; P2['SPEC_D2'] = [[], [], [], []]
    reserve = start
    t = 0.0
    per = []                      # lancers par parcelle franchie
    n = 0
    best = 0.0
    while n < len(parcels):
        pc = parcels[n]
        kind = pc['biome'] - 1
        P2['LEN'] = [pc['length'] if k == kind else P['LEN'][k] for k in range(4)]
        B = S.Layout(P2, kind)
        L = B.L
        g = [[float(x), m, 0, 1] for x, m in pc['wilds']]
        mem = None; best = 0.0; k = 0; door = False
        while reserve > 0:
            reserve -= 1; k += 1
            V = S.view(P2, g, lv)
            ang, pw = S.choose_aim(P2, V, B, lv, 0.0, bot, rng, mem)
            a2 = max(P['AMIN'], min(P['AMAX'], ang + S.tgauss(rng, bot['sig_ang'])))
            p2 = max(P['PMIN'], min(1.0, pw * (1 + S.tgauss(rng, bot['sig_pow']))))
            x, dt, nb, door, *_ = S.fly(P2, V, B, lv, 0.0, a2, p2, bot, rng)
            t += dt + bot['hors_vol']
            x = min(x, L)
            if mem:
                mem[2] *= 0.97
            if mem is None or x > mem[2]:
                mem = [a2, p2, x]
            best = max(best, x)
            if door:
                break
            xp = B.keep_out(max(x, P['X_PLANT_MIN']), P['X_PLANT_MIN'])
            S.plant(P2, g, xp, 1 if (kind == 1 and B.in_pond(xp)) else 0, False, P['X_PLANT_MIN'], B.keep)
        if not door:
            break
        per.append(k)
        t += 3.0                  # passage de porte
        n += 1
        reserve = min(cap, reserve + rf(n))
    return dict(parcels=n, meters=best, minutes=t / 60.0, per=per, capped=n >= len(parcels))


def pct(v, q):
    v = sorted(v)
    return v[min(len(v) - 1, int(q * len(v)))] if v else 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('parcelles')
    ap.add_argument('--bots', default='moyen,bon,debutant')
    ap.add_argument('--n', type=int, default=200)
    ap.add_argument('--procs', type=int, default=4)
    ap.add_argument('--start', type=int, default=START)
    ap.add_argument('--cap', type=int, default=CAP)
    ap.add_argument('--rendu', default='4,3,2', help='graines rendues : parcelles 1-6, 7-10, 11+')
    a = ap.parse_args()
    seeds = json.load(open(a.parcelles))
    rf = tuple(map(int, a.rendu.split(',')))
    for botname in a.bots.split(','):
        jobs = [(S.P, botname, i, seeds[i % len(seeds)], (a.start, a.cap, rf)) for i in range(a.n)]
        with Pool(a.procs) as p:
            res = p.map(play, jobs)
        ps = [r['parcels'] for r in res]
        mins = [r['minutes'] for r in res]
        per = [k for r in res for k in r['per']]
        first = [r['per'][0] for r in res if r['per']]
        print('%-9s parcelles moy %.1f (p10 %d, p50 %d, p90 %d, max %d) | partie %.1f min (p50 %.1f, p90 %.1f) | lancers/parcelle p50 %d p90 %d (1re : p50 %d p90 %d) | 0 parcelle %d %% | plafond 30 atteint %d %%' % (
            botname, sum(ps) / len(ps), pct(ps, .1), pct(ps, .5), pct(ps, .9), max(ps), sum(mins) / len(mins),
            pct(mins, .5), pct(mins, .9), pct(per, .5), pct(per, .9), pct(first, .5), pct(first, .9),
            100 * sum(1 for x in ps if x == 0) // len(ps), 100 * sum(1 for r in res if r['capped']) // len(res)))


if __name__ == '__main__':
    main()
