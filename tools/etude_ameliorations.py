"""Étude M59 (16/12) : les améliorations se sentent-elles ? Mesures demandées par les deux études externes.

Par robot et par tranche de temps de jeu (0-10, 10-30, 30-60, 60+ min) : distance médiane d'un lancer (x - x0),
saut médian et p95, part des rebonds parfaits ; puis rapport de durée entre deux robots (ex. moyen et dernier_moment).
Usage : python3 tools/etude_ameliorations.py --n 12 --bots moyen,dernier_moment,bon,debutant [--set PARAM=json]
"""
import argparse
import json
import statistics

import sim_equilibrage as se

TR = [(0, 10), (10, 30), (30, 60), (60, 1e9)]


def pct(v, q):
    if not v:
        return float('nan')
    v = sorted(v)
    return v[min(len(v) - 1, int(q * len(v)))]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--n', type=int, default=12)
    ap.add_argument('--bots', default='moyen,dernier_moment,bon,debutant')
    ap.add_argument('--set', action='append', default=[])
    a = ap.parse_args()
    P = dict(se.P)
    for kv in a.set:
        k, v = kv.split('=', 1)
        if k.startswith('COUTS.'):
            P['COUTS'] = dict(P['COUTS'])
            P['COUTS'][k[6:]] = json.loads(v)
        else:
            P[k] = json.loads(v)
    for bot in a.bots.split(','):
        L = []

        def hook(bi, t, x0, x, nb, nparf, J, lv, L=L):
            L.append((t / 60.0, x - x0, [d for d, _, _ in J], nb, nparf))

        se.LAUNCH_HOOK = hook
        mins = []
        for i in range(a.n):
            r = se.play((P, bot, i))
            mins.append(r['minutes'])
        base = None
        cells = []
        for lo, hi in TR:
            s = [e for e in L if lo <= e[0] < hi]
            d = [e[1] for e in s]
            j = [x for e in s for x in e[2]]
            nb = sum(e[3] for e in s)
            pf = sum(e[4] for e in s)
            md = statistics.median(d) if d else float('nan')
            if base is None:
                base = md
            cells.append(f"{lo:>2.0f}-{'fin' if hi > 1e8 else int(hi)} : lancer {md:5.1f} m (x{md / base:.2f}) saut {pct(j, .5):4.1f}/{pct(j, .95):4.1f} parf {100 * pf / max(1, nb):3.0f}% n{len(s)}")
        print(f"{bot:15s} {statistics.mean(mins):6.1f} min | " + ' | '.join(cells))


if __name__ == '__main__':
    main()
