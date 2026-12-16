"""J0-7 : vols de référence (32 vols tirés au hasard, 8 en série de parfaits, 8 avec le palier « bon »,
8 avec la goutte de rosée) pas à pas, calculés par tools/sim_equilibrage.py.
Sortie : tests/fixtures/vols-python.json. Le test TypeScript rejoue chaque vol et compare
les événements (même tick) et les positions (1e-6 m).
Règle de toucher (GDD 4.2 point 4, celle du jeu) : regard en avant de W pas ; rebond -> rebond
parfait armé ; sinon battement si permis ; sinon rien."""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(__file__))
import sim_equilibrage as S

P = S.P
B1 = S.Layout(P, 0)
PL_G = int(round(0.05 / S.DT))           # livraison 3 : marge du plongeon (TUNING.diveGuard)


def run(g, lv, deci, permille, touches, x0=0.0, B=None):
    P = S.pf(S.P, lv)                 # M59 : la Foulée relève les plafonds de vx
    B = B or B1
    V = S.view(P, g, lv, P['LEN0'][B.kind])
    st = S.new_state(P, lv, x0, deci / 10.0, permille / 1000.0)
    W = int(round((P['PARF_W'] + P['PARF_DW'] * lv['tempo']) / S.DT))
    Gt = int(round(P['BON_W'] / S.DT))
    ev = []
    pend = sorted(touches)
    k = 0
    while True:
        stop = pend[k] if k < len(pend) else S.BIG
        d0 = st[23]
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
            elif not st[20] and S.advance(P, st[:], V, B, st[4] + W + Gt) == S.BOUNCE:
                st[20] = 1
                ev.append([st[4], 'good', 0, st[19]])
            elif st[21] > 0 and st[4] - st[22] <= Gt:
                st[19] = st[21]; st[21] = 0
                ev.append([st[4], 'good', 1, st[19]])
            elif st[19] > 0 and not st[23] and st[21] == 0 and st[4] - st[22] <= Gt:
                st[23] = 1
                ev.append([st[4], 'good', 1, st[19]])
            elif st[5] > 0 and st[4] >= st[11]:
                S.do_flap(P, st)
                ev.append([st[4], 'flap'])
            elif st[33] > 0 and not st[31] and st[4] - st[34] > Gt + PL_G and S.advance(P, st[:], V, B, st[4] + W + Gt + PL_G) != S.BOUNCE:
                S.do_dive(P, st)              # livraison 3 : plus d'aile dans ce saut, pas de contact proche
                ev.append([st[4], 'dive'])
            else:
                ev.append([st[4], 'tapIgnored'])
            continue
        if e == S.BOUNCE:
            ev.append([st[4], 'bounce', st[0], st[1], st[2], st[3], st[19]])
            if st[23] and not d0:
                ev.append([st[4], 'dew'])
            elif d0 and not st[23]:
                ev.append([st[4], 'dewSave'])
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
                  chapeau=rnd.randint(0, 16), tempo=rnd.randint(0, 8), foulee=rnd.randint(0, 6))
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
                  chapeau=rnd.randint(0, 16), tempo=rnd.randint(0, 8), foulee=rnd.randint(0, 6))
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
                  chapeau=rnd.randint(8, 16), tempo=rnd.randint(0, 8), foulee=rnd.randint(0, 6))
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
                  chapeau=rnd.randint(8, 16), tempo=rnd.randint(0, 8), foulee=rnd.randint(0, 6))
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
    # goutte de rosée : 4 à 6 parfaits, un rebond sans toucher (la goutte sauve la série), puis d'autres parfaits
    rnd = random.Random(20261218)
    kept = 0
    while kept < 8:
        g = [[float(x), m, 0, 1] for x, m, k in P['START'][0] if k == 0]
        for k in range(40):
            S.plant(P, g, 6.0 + k * rnd.uniform(3.0, 5.0), 0, False, 6.0)
        lv = dict(puissance=0, battements=rnd.randint(0, 8), ressort=rnd.randint(0, 5),
                  chapeau=rnd.randint(8, 16), tempo=rnd.randint(2, 8))
        deci = rnd.randint(300, 600)
        permille = rnd.randint(600, 1000)
        miss = set(rnd.sample(range(4, 9), 2))
        touches = []
        lastb = 0
        for j in range(11):
            nxt = [e[0] for e in run(g, lv, deci, permille, touches) if e[1] == 'bounce' and e[0] > lastb]
            if not nxt:
                break
            b = nxt[0]
            lastb = b
            if j in miss:
                if rnd.random() < 0.5:        # toucher juste après le contact : « bon » en retard, la goutte est rendue
                    touches.append(max((touches[-1] + 1) if touches else 1, b + rnd.randint(1, 8)))
                continue
            touches.append(max((touches[-1] + 1) if touches else 1, b - rnd.randint(1, 10)))
        ev = run(g, lv, deci, permille, touches)
        if not any(e[1] == 'dewSave' for e in ev):
            continue                      # on ne garde que les vols où la goutte sert
        kept += 1
        out.append(dict(garden=[[m[0], m[1], bool(m[3])] for m in g], levels=lv, angleDeciDeg=deci,
                        powerPermille=permille, touches=touches, events=ev))
    out += special_flights(random.Random(20261218))
    path = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'vols-python.json')
    with open(path, 'w') as f:
        json.dump(out, f)
    print(len(out), 'vols ;', sum(len(v['events']) for v in out), 'événements ;',
          sum(1 for v in out for e in v['events'] if e[1] == 'dewSave'), 'séries sauvées par la rosée')
    ciel()
    variantes()
    plongeons()


def plongeons():
    """Livraison 3 : vols pas à pas avec le plongeon (niveaux 1 à 3), dans les 4 biomes, touchers au hasard
    et touchers juste avant les contacts. Sortie : tests/fixtures/plongeon-python.json."""
    rnd = random.Random(20261221)
    out = []
    for kind in range(4):
        B = S.Layout(P, kind)
        n_dive = n_none = 0
        for _ in range(5000):
            if n_dive >= 8 and n_none >= 2:
                break
            x0 = rnd.choice([0.0, B.L * 0.25, B.L * 0.5, B.L * 0.75])
            g = [[float(x), m, 0, 1] for x, m, k in P['START'][kind] if k == 0]
            for _ in range(rnd.randint(5, 30)):
                xp = rnd.uniform(6, B.L - 15)
                S.plant(P, g, xp, 1 if (kind == 1 and B.in_pond(xp)) else 0, False, 6.0)
            lv = dict(puissance=0, battements=rnd.randint(0, 3), ressort=rnd.randint(0, 5),
                      chapeau=rnd.randint(0, 16), tempo=rnd.randint(0, 8), plongeon=rnd.randint(1, 3), foulee=rnd.randint(0, 6))
            deci = rnd.randint(250, 700)
            permille = rnd.randint(500, 1000)
            bt = [e[0] for e in run(g, lv, deci, permille, [], x0, B) if e[1] == 'bounce']
            touches = set()
            for t in bt[:4]:
                touches.add(max(1, t - rnd.randint(1, 50)))
                if rnd.random() < 0.5:
                    touches.add(t + rnd.randint(1, 24))   # toucher de rythme en retard : jamais un plongeon
            for _ in range(rnd.randint(1, 6)):
                touches.add(rnd.randint(1, 400))
            ev = run(g, lv, deci, permille, sorted(touches), x0, B)
            ok = any(e[1] == 'dive' for e in ev)
            if ok and n_dive >= 8 or not ok and n_none >= 2:
                continue
            n_dive += ok; n_none += not ok
            out.append(dict(biome=kind + 1, sling=x0, garden=[[m[0], m[1], bool(m[3]), m[2]] for m in g], levels=lv,
                            angleDeciDeg=deci, powerPermille=permille, touches=sorted(touches), events=ev,
                            flapsLeft=LAST[5], dives=LAST[32]))
        print('plongeons biome', kind + 1, ':', n_dive, 'vols avec plongeon,', n_none, 'sans')
    path = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'plongeon-python.json')
    with open(path, 'w') as f:
        json.dump(out, f)


# livraison 2 : la variante de chaque biome (seconde moitié) se voit dans l'état final ; on garde des vols où elle sert
VARIANTE = {1: lambda st: st[30] != 0, 0: lambda st: bin(st[41]).count('1') >= 2, 2: lambda st: st[29] != 0, 3: lambda st: st[28] != 0}


def variantes():
    """Vols pas à pas partant des relais de la seconde moitié, dans les 4 biomes (livraison 2).
    Sortie : tests/fixtures/variantes-python.json."""
    rnd = random.Random(20261220)
    out = []
    for kind in range(4):
        B = S.Layout(P, kind)
        L0 = P['LEN0'][kind]
        hit = miss = 0
        for _ in range(20000):
            if hit >= 8 and miss >= 2:
                break
            x0 = rnd.choice([L0, B.L * 0.75, B.L * 0.75 - rnd.uniform(0, 40)])
            g = [[float(x), m, 0, 1] for x, m, k in P['START'][kind] if k == 0]
            for _ in range(rnd.randint(5, 30)):
                xp = rnd.uniform(L0 * 0.9, B.L - 15)
                S.plant(P, g, xp, 1 if (kind == 1 and B.in_pond(xp)) else 0, False, 6.0)
            lv = dict(puissance=0, battements=rnd.randint(0, 8), ressort=rnd.randint(0, 5),
                      chapeau=rnd.randint(0, 16), tempo=rnd.randint(0, 8), foulee=rnd.randint(0, 6))
            deci = rnd.randint(250, 700)
            permille = rnd.randint(500, 1000)
            bt = [e[0] for e in run(g, lv, deci, permille, [], x0, B) if e[1] == 'bounce']
            touches = set()
            for t in bt[:4]:
                touches.add(max(1, t - rnd.randint(1, 12 if rnd.random() < 0.6 else 40)))
            for _ in range(rnd.randint(0, 4)):
                touches.add(rnd.randint(1, 600))
            ev = run(g, lv, deci, permille, sorted(touches), x0, B)
            ok = VARIANTE.get(kind, lambda st: False)(LAST)
            if ok and hit >= 8 or not ok and miss >= 2:
                continue
            hit += ok; miss += not ok
            out.append(dict(biome=kind + 1, sling=x0, garden=[[m[0], m[1], bool(m[3]), m[2]] for m in g], levels=lv,
                            angleDeciDeg=deci, powerPermille=permille, touches=sorted(touches), events=ev,
                            flapsLeft=LAST[5]))
        print('variantes biome', kind + 1, ':', hit, 'vols où elle sert,', miss, 'sans')
    path = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'variantes-python.json')
    with open(path, 'w') as f:
        json.dump(out, f)


def ciel():
    """Ciel habité (GDD 17.1 point 3) : placement des arcs et des spores dorées, et ramassages d'un vol sans toucher,
    pour des jardins tirés au hasard dans les 4 biomes. Sortie : tests/fixtures/ciel-python.json."""
    rnd = random.Random(20261219)
    out = []
    for n in range(24):
        kind = n % 4
        B = S.Layout(P, kind)
        g = [[float(x), m, 0, 1] for x, m, k in P['START'][kind] if k == 0]
        for _ in range(rnd.randint(5, 30)):
            xp = rnd.uniform(6, B.L - 20)
            S.plant(P, g, xp, 1 if (kind == 1 and B.in_pond(xp)) else 0, False, 6.0)
        lv = dict(puissance=0, battements=rnd.randint(0, 8), ressort=rnd.randint(0, 5),
                  chapeau=rnd.randint(0, 16), tempo=rnd.randint(0, 8), foulee=rnd.randint(0, 6))
        x0 = 0.0 if n < 16 else B.L * 0.5
        V = S.view(P, g, lv)
        sky = S.build_sky(P, V, B, x0, S.sky_seed(kind))
        flights = []
        for _ in range(60):               # jusqu'à 3 vols qui ramassent quelque chose, et 1 qui ne ramasse rien
            deci = rnd.randint(250, 650)
            permille = rnd.randint(500, 1000)
            PF = S.pf(P, lv)
            st = S.new_state(PF, lv, x0, deci / 10.0, permille / 1000.0, sky)
            while S.advance(PF, st, V, B, S.BIG) == S.BOUNCE:
                pass
            got = st[26] + st[27] > 0
            if sum(1 for f in flights if (f[2] + f[3] > 0) == got) < (3 if got else 1):
                flights.append([deci, permille, st[26], st[27], st[0], st[4]])
            if len(flights) >= 4:
                break
        out.append(dict(biome=kind + 1, x0=x0, garden=[[m[0], m[1], bool(m[3]), m[2]] for m in g], levels=lv,
                        sky=[list(sky[k]) for k in range(6)], flights=flights))
    path = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'ciel-python.json')
    with open(path, 'w') as f:
        json.dump(out, f)
    print(len(out), 'ciels ;', sum(len(c['sky'][0]) for c in out), 'éléments ;',
          sum(f[2] for c in out for f in c['flights']), 'bouffées et', sum(f[3] for c in out for f in c['flights']),
          'dorées ramassées')


if __name__ == '__main__':
    main()
