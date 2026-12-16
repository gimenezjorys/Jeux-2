"""Étude des traînées de bouffées dorées (retour joueur du 16/12) : combien d'arcs sont touchés, combien finis.

Pour chaque vol : arcs dont au moins une bouffée est prise, et parmi eux ceux pris en entier ; part des bouffées prises.
Usage : python3 tools/etude_trainees.py --n 12 --bots moyen,bon,debutant [--set PARAM=valeur]
"""
import argparse
import json
from collections import defaultdict

import sim_equilibrage as se


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--n', type=int, default=12)
    ap.add_argument('--bots', default='moyen,bon,debutant')
    ap.add_argument('--set', action='append', default=[])
    a = ap.parse_args()
    P = dict(se.P)
    for kv in a.set:
        k, v = kv.split('=', 1)
        P[k] = json.loads(v)
    for bot in a.bots.split(','):
        st = defaultdict(int)
        hist = defaultdict(int)

        def hook(K, mask, B, st=st, hist=hist):
            arcs = K[4]
            tot = defaultdict(int)
            got = defaultdict(int)
            for i, ar in enumerate(arcs):
                if ar < 0:
                    continue
                tot[ar] += 1
                if (mask >> i) & 1:
                    got[ar] += 1
            for ar, g in got.items():
                st['touches'] += 1
                st['pris'] += g
                st['possibles'] += tot[ar]
                hist[round(10 * g / tot[ar])] += 1
                if g == tot[ar]:
                    st['finis'] += 1
            st['vols'] += 1

        se.ARC_HOOK = hook
        for i in range(a.n):
            se.play((P, bot, i))
        t = max(1, st['touches'])
        print(f"{bot:9s} vols {st['vols']} | arcs touchés {st['touches']} ({st['touches'] / max(1, st['vols']):.2f}/vol) | "
              f"finis {100 * st['finis'] / t:.1f} % | bouffées prises dans un arc touché {100 * st['pris'] / max(1, st['possibles']):.0f} % | "
              f"répartition (dixièmes pris) {dict(sorted(hist.items()))}")


if __name__ == '__main__':
    main()
