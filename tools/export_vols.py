"""J0-7 : vols de référence pas à pas, calculés par tools/sim_equilibrage.py.
Sortie : tests/fixtures/vols-python.json. Le test TypeScript rejoue chaque vol et compare
les événements (même tick) et les positions (1e-6 m).
Règle de toucher (GDD 4.2 point 4, celle du jeu) : regard en avant de W pas ; rebond -> rebond
parfait armé ; sinon battement si permis ; sinon rien."""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(__file__))
import sim_equilibrage as S

P = S.P
B = S.Layout(P, 0)


def run(g, lv, deci, permille, touches):
    V = S.view(P, g, lv)
    st = S.new_state(P, lv, 0.0, deci / 10.0, permille / 1000.0)
    W = int(round((P['PARF_W'] + P['PARF_DW'] * lv['tempo']) / S.DT))
    ev = []
    pend = sorted(touches)
    k = 0
    while True:
        stop = pend[k] if k < len(pend) else S.BIG
        e = S.advance(P, st, V, B, stop)
        if e == S.TICK:
            k += 1
            if st[13]:
                ev.append([st[4], 'tapIgnored'])
                continue
            T = st[:]
            if S.advance(P, T, V, B, st[4] + W) == S.BOUNCE:
                st[13] = 1
                ev.append([st[4], 'perfectArmed'])
            elif st[5] > 0 and st[4] >= st[11]:
                S.do_flap(P, st)
                ev.append([st[4], 'flap'])
            else:
                ev.append([st[4], 'tapIgnored'])
            continue
        if e == S.BOUNCE:
            ev.append([st[4], 'bounce', st[0], st[1], st[2], st[3]])
            continue
        ev.append([st[4], 'door' if e == S.DOOR else 'crash', st[0], st[1]])
        return ev


def free_bounce_ticks(g, lv, deci, permille):
    return [e[0] for e in run(g, lv, deci, permille, []) if e[1] == 'bounce']


def main():
    rnd = random.Random(20261215)
    out = []
    for n in range(32):
        g = [[float(x), m, 0, 1] for x, m, k in P['START'][0] if k == 0]
        for _ in range(rnd.randint(0, 25)):
            S.plant(P, g, rnd.uniform(6, 200), 0, False, 6.0)
        lv = dict(puissance=0, battements=rnd.randint(0, 8), ressort=rnd.randint(0, 5),
                  chapeau=rnd.randint(0, 16), tempo=rnd.randint(0, 8))
        deci = rnd.randint(200, 700)
        permille = rnd.randint(300, 1000)
        bt = free_bounce_ticks(g, lv, deci, permille)
        touches = set()
        for t in bt[:3]:
            touches.add(max(1, t - rnd.randint(1, 40)))
        for _ in range(rnd.randint(0, 3)):
            touches.add(rnd.randint(1, 400))
        ev = run(g, lv, deci, permille, sorted(touches))
        out.append(dict(garden=[[m[0], m[1], bool(m[3])] for m in g], levels=lv, angleDeciDeg=deci,
                        powerPermille=permille, touches=sorted(touches), events=ev))
    path = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'vols-python.json')
    with open(path, 'w') as f:
        json.dump(out, f)
    print(len(out), 'vols ;', sum(len(v['events']) for v in out), 'événements')


if __name__ == '__main__':
    main()
