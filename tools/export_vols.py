"""J0-7 : vols de référence (32 vols tirés au hasard, puis 8 vols en série de parfaits) pas à pas, calculés par tools/sim_equilibrage.py.
Sortie : tests/fixtures/vols-python.json. Le test TypeScript rejoue chaque vol et compare
les événements (même tick) et les positions (1e-6 m).
Règle de toucher (GDD 4.2 point 4, celle du jeu) : regard en avant de W pas ; rebond -> rebond
parfait armé ; sinon battement si permis ; sinon rien."""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(__file__))
import sim_equilibrage as S

P = S.P
B = S.Layout(P, 0)


def run(g, lv, deci, permille, touches, x0=0.0):
    V = S.view(P, g, lv)
    st = S.new_state(P, lv, x0, deci / 10.0, permille / 1000.0)
    W = int(round((P['PARF_W'] + P['PARF_DW'] * lv['tempo']) / S.DT))
    Gt = int(round(P['BON_W'] / S.DT))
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
            if st[40] > 0:                # vague 4 : accroché au pissenlit, le toucher ne fait rien
                ev.append([st[4], 'tapIgnored'])
                continue
            T = st[:]
            if S.advance(P, T, V, B, st[4] + W) == S.BOUNCE:
                st[13] = 1
                ev.append([st[4], 'perfectArmed'])
            elif st[19] > 0 and not st[20] and S.advance(P, st[:], V, B, st[4] + W + Gt) == S.BOUNCE:
                st[20] = 1
                ev.append([st[4], 'good', 0, st[19]])
            elif st[21] > 0 and st[4] - st[22] <= Gt:
                st[19] = st[21]; st[21] = 0
                ev.append([st[4], 'good', 1, st[19]])
            elif st[5] > 0 and st[4] >= st[11]:
                S.do_flap(P, st)
                ev.append([st[4], 'flap'])
            else:
                ev.append([st[4], 'tapIgnored'])
            continue
        if e == S.BOUNCE:
            ev.append([st[4], 'bounce', st[0], st[1], st[2], st[3], st[19]])
            if st[42]:
                SPEC_HITS.append((st[42], bool(ev[-2][1] == 'perfectArmed') if len(ev) > 1 else False))
                st[42] = 0
            continue
        ev.append([st[4], 'door' if e == S.DOOR else 'crash', st[0], st[1]])
        LAST[:] = st
        return ev


SPEC_HITS = []      # (genre, parfait) des spéciaux touchés pendant le dernier run()
LAST = []           # état final du dernier run()


def free_bounce_ticks(g, lv, deci, permille, x0=0.0):
    return [e[0] for e in run(g, lv, deci, permille, [], x0) if e[1] == 'bounce']


def special_flights(rnd):
    """Vague 4 : vols qui touchent une marguerite (avec et sans parfait), le polypore, et traversent le pissenlit."""
    want = {(1, False): 3, (1, True): 2, (2, False): 2, (2, True): 2, (3, None): 3}
    got = []
    for _ in range(20000):
        if all(v <= 0 for v in want.values()):
            break
        target = rnd.choice([28.0, 160.0, 200.0])
        x0 = max(0.0, target - rnd.uniform(12, 45))
        g = [[float(x), m, 0, 1] for x, m, k in P['START'][0] if k == 0]
        for _ in range(rnd.randint(0, 25)):
            S.plant(P, g, rnd.uniform(6, 230), 0, False, 6.0)
        lv = dict(puissance=0, battements=rnd.randint(0, 8), ressort=rnd.randint(0, 5),
                  chapeau=rnd.randint(0, 16), tempo=rnd.randint(0, 8))
        deci = rnd.randint(200, 700)
        permille = rnd.randint(300, 1000)
        bt = free_bounce_ticks(g, lv, deci, permille, x0)
        touches = set()
        for t in bt[:3]:
            touches.add(max(1, t - rnd.randint(1, 12 if rnd.random() < 0.6 else 40)))
        for _ in range(rnd.randint(0, 2)):
            touches.add(rnd.randint(1, 400))
        del SPEC_HITS[:]
        ev = run(g, lv, deci, permille, sorted(touches), x0)
        hits = list(SPEC_HITS)
        dand = bool(LAST[41])         # pissenlit traversé pendant ce vol
        key = None
        for k, pf in hits:
            if want.get((k, pf), 0) > 0:
                key = (k, pf); break
        if key is None and dand and want[(3, None)] > 0:
            key = (3, None)
        if key is None:
            continue
        want[key] -= 1
        got.append(dict(garden=[[m[0], m[1], bool(m[3])] for m in g], levels=lv, angleDeciDeg=deci,
                        powerPermille=permille, touches=sorted(touches), events=ev, sling=x0))
    return got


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
    # séries de rebonds parfaits : un toucher juste avant chaque rebond, l'un après l'autre
    rnd = random.Random(20261216)
    for n in range(8):
        g = [[float(x), m, 0, 1] for x, m, k in P['START'][0] if k == 0]
        for k in range(40):              # jardin régulier et dense : les séries tiennent plus longtemps
            S.plant(P, g, 6.0 + k * rnd.uniform(3.0, 5.0), 0, False, 6.0)
        lv = dict(puissance=0, battements=rnd.randint(0, 8), ressort=rnd.randint(0, 5),
                  chapeau=rnd.randint(8, 16), tempo=rnd.randint(0, 8))
        deci = rnd.randint(300, 600)
        permille = rnd.randint(600, 1000)
        touches = []
        for _ in range(8):
            last = touches[-1] if touches else 0
            nxt = [e[0] for e in run(g, lv, deci, permille, touches) if e[1] == 'bounce' and e[0] > last + 1]
            if not nxt:
                break
            touches.append(max(last + 1, nxt[0] - rnd.randint(1, 10)))
        ev = run(g, lv, deci, permille, touches)
        out.append(dict(garden=[[m[0], m[1], bool(m[3])] for m in g], levels=lv, angleDeciDeg=deci,
                        powerPermille=permille, touches=touches, events=ev))
    # palier « bon » : après 2 parfaits, des touchers manqués de peu, trop tôt ou juste après le contact
    W0 = lambda lv: int(round((P['PARF_W'] + P['PARF_DW'] * lv['tempo']) / S.DT))
    Gt = int(round(P['BON_W'] / S.DT))
    rnd = random.Random(20261217)
    for n in range(8):
        g = [[float(x), m, 0, 1] for x, m, k in P['START'][0] if k == 0]
        for k in range(40):
            S.plant(P, g, 6.0 + k * rnd.uniform(3.0, 5.0), 0, False, 6.0)
        lv = dict(puissance=0, battements=rnd.randint(0, 8), ressort=rnd.randint(0, 5),
                  chapeau=rnd.randint(8, 16), tempo=rnd.randint(0, 8))
        deci = rnd.randint(300, 600)
        permille = rnd.randint(600, 1000)
        W = W0(lv)
        touches = []
        for j in range(8):
            last = touches[-1] if touches else 0
            nxt = [e[0] for e in run(g, lv, deci, permille, touches) if e[1] == 'bounce' and e[0] > last + 1]
            if not nxt:
                break
            b = nxt[0]
            mode = 0 if j < 2 else rnd.randint(0, 2)
            if mode == 0:
                t = b - rnd.randint(1, 10)                # parfait
            elif mode == 1:
                t = b - W - rnd.randint(1, Gt)           # un peu trop tôt : « bon »
            else:
                t = b + rnd.randint(1, Gt)               # juste après le contact : « bon » tardif
            touches.append(max(last + 1, t))
        ev = run(g, lv, deci, permille, touches)
        out.append(dict(garden=[[m[0], m[1], bool(m[3])] for m in g], levels=lv, angleDeciDeg=deci,
                        powerPermille=permille, touches=touches, events=ev))
    out += special_flights(random.Random(20261218))
    path = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'vols-python.json')
    with open(path, 'w') as f:
        json.dump(out, f)
    print(len(out), 'vols ;', sum(len(v['events']) for v in out), 'événements')


if __name__ == '__main__':
    main()
