import { cosDeg, sinDeg } from '../core/detmath';
import { fnv1a32 } from '../core/hash';
import { type BiomeConfig, ceilingAt } from '../data/biomes';
import type { Tuning } from '../data/tuning';
import { bounceOnCaps } from './bounce';
import { DT } from './constants';
import { type GardenView, lowerBound } from './gardenView';
import type { DerivedLoadout } from './loadout';
import { EMPTY_SKY, type Sky } from './sky';
import { bounceOnSpecials, buildSpecialsView, checkDandelion, dandelionPushStep, type SpecialsView } from './specials';

export interface LaunchInput {
  angleDeciDeg: number; // 200..700
  powerPermille: number; // 300..1000
}

export interface FlightContext {
  readonly tuning: Tuning;
  readonly biome: BiomeConfig;
  readonly view: GardenView;
  readonly loadout: DerivedLoadout;
  readonly slingX: number;
  /** arcs de spores et spores dorées de ce lancer (GDD 17.1 point 3) */
  readonly sky: Sky;
  readonly scratch: FlightState;
  readonly scratchEvents: SimEvent[];
  /** champignons spéciaux du biome (vague 4) */
  readonly specials: SpecialsView;
  /** acte 2 Hiver : porte fermée (la graine s'y arrête comme au sol) */
  readonly doorShut: boolean;
  /** acte 2 Hiver : rebond vertical gardé sur la glace (Patins : plus haut) */
  readonly iceRest: number;
}

export type FlightPhase = 'flying' | 'crashed' | 'door';

export type SimEvent =
  | { t: 'flap' }
  | { t: 'perfectArmed' }
  /** « bon » : armé avant le contact (late=false) ou série rendue juste après (late=true) */
  | { t: 'good'; late: boolean; streak: number }
  | { t: 'tapIgnored' }
  | {
      t: 'bounce';
      /** id du champignon ; négatif pour un spécial (specialIndexOfId) */
      mushroomId: number;
      offset: number;
      speedOut: number;
      perfect: boolean;
      streak: number;
      special?: 'daisy' | 'shelf';
      /** livraison 2 : parfait sur un nénuphar de la seconde moitié du Marais, qui fleurit */
      bloom?: boolean;
    }
  /** pissenlit traversé : vitesse fixée pendant la poussée */
  | { t: 'dandelion'; index: number }
  | { t: 'bubble'; index: number }
  /** goutte de rosée gagnée (tous les dewEvery parfaits de suite) */
  | { t: 'dew' }
  /** la goutte sauve la série au lieu de la casser */
  | { t: 'dewSave'; streak: number }
  /** ramassage dans le ciel : bouffée d'un arc (kind 0) ou spore dorée (kind 1) */
  | { t: 'spore'; index: number; kind: 0 | 1; arc: number; step: number; magnet: boolean; x: number; y: number }
  | { t: 'arcLock'; arc: number }
  /** acte 2 Hiver : un parfait a dégelé ce chapeau */
  | { t: 'thaw'; mushroomId: number }
  /** acte 2 Hiver : rebond sur la glace sans parfait (la graine glisse) */
  | { t: 'glide'; mushroomId: number }
  | { t: 'arcDone'; arc: number; bonus: number }
  | { t: 'wind'; index: number; dir: 1 | -1 }
  | { t: 'vault' }
  | { t: 'crystal'; index: number }
  | { t: 'updraft'; index: number }
  | { t: 'dive' }
  | { t: 'crash'; x: number }
  | { t: 'door' };

export class FlightState {
  tick = 0;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  flapsLeft = 0;
  flapCap = 1;
  flapUsedSinceBounce = false;
  /** livraison 3 : plongeon déjà pris dans ce saut (remis à zéro à chaque contact) */
  diveUsedSinceBounce = false;
  dives = 0;
  /** tick du dernier contact (rebond ou spécial) : un toucher de rythme en retard n'est jamais un plongeon */
  contactTick = -1000;
  perfectArmed = false;
  bounces = 0;
  perfects = 0;
  /** rebonds parfaits consécutifs dans ce lancer (0 après un rebond non parfait) */
  streak = 0;
  /** toucher « bon » armé : le prochain rebond garde la série */
  goodArmed = false;
  /** série perdue au dernier rebond, rendable pendant goodTicks */
  lostStreak = 0;
  lastBounceTick = -1000;
  /** goutte de rosée en réserve (0 ou 1), perdue à la fin du lancer */
  dew = 0;
  /** ramassages du ciel (un octet par élément de ctx.sky) ; jamais lu par la physique */
  skyTaken: Uint8Array = new Uint8Array(0);
  /** 16/12 : par arc, 2 × bouffées prises + 1 si aimanté (copié par valeur) */
  arcState: Uint8Array = new Uint8Array(0);
  /** acte 2 Hiver : chapeaux dégelés pendant ce lancer (un octet par indice de la vue, copié par valeur) */
  thawed: Uint8Array = new Uint8Array(0);
  /** indice (vue) du dernier chapeau touché, -1 sinon : la prévision du toucher sait si c'est de la glace */
  lastCap = -1;
  /** acte 2 Hiver : parfaits sur la glace d'affilée (onde de dégel à iceComboN) */
  iceRun = 0;
  puffs = 0;
  golden = 0;
  flapsUsed = 0;
  bubblesMask = 0;
  /** zones de vent arrière traversées en altitude (bit = indice de zone) */
  windMask = 0;
  vaultHits = 0;
  /** pas restants de poussée du pissenlit (0 = physique normale) */
  pushTicks = 0;
  /** pissenlits déjà pris pendant ce lancer (bit = indice du spécial ; livraison 2 : la chaîne du Pré en prend plusieurs) */
  dandelionMask = 0;
  /** plaques de cristal de la Grotte déjà touchées pendant ce lancer (bit = indice) */
  crystalMask = 0;
  /** colonnes de courant ascendant des Crêtes déjà prises pendant ce lancer (bit = indice) */
  updraftMask = 0;
  phase: FlightPhase = 'flying';

  copyFrom(o: FlightState): void {
    this.tick = o.tick;
    this.x = o.x;
    this.y = o.y;
    this.vx = o.vx;
    this.vy = o.vy;
    this.flapsLeft = o.flapsLeft;
    this.flapCap = o.flapCap;
    this.flapUsedSinceBounce = o.flapUsedSinceBounce;
    this.diveUsedSinceBounce = o.diveUsedSinceBounce;
    this.dives = o.dives;
    this.contactTick = o.contactTick;
    this.perfectArmed = o.perfectArmed;
    this.bounces = o.bounces;
    this.perfects = o.perfects;
    this.streak = o.streak;
    this.goodArmed = o.goodArmed;
    this.lostStreak = o.lostStreak;
    this.lastBounceTick = o.lastBounceTick;
    this.dew = o.dew;
    this.skyTaken = o.skyTaken;
    if (this.arcState.length !== o.arcState.length) this.arcState = new Uint8Array(o.arcState.length);
    this.arcState.set(o.arcState);
    if (this.thawed.length !== o.thawed.length) this.thawed = new Uint8Array(o.thawed.length);
    this.thawed.set(o.thawed);
    this.lastCap = o.lastCap;
    this.iceRun = o.iceRun;
    this.puffs = o.puffs;
    this.golden = o.golden;
    this.flapsUsed = o.flapsUsed;
    this.bubblesMask = o.bubblesMask;
    this.windMask = o.windMask;
    this.vaultHits = o.vaultHits;
    this.pushTicks = o.pushTicks;
    this.dandelionMask = o.dandelionMask;
    this.crystalMask = o.crystalMask;
    this.updraftMask = o.updraftMask;
    this.phase = o.phase;
  }
}

export function makeContext(
  tuning: Tuning,
  biome: BiomeConfig,
  view: GardenView,
  loadout: DerivedLoadout,
  slingX: number,
  sky: Sky = EMPTY_SKY,
  doorShut = false,
  iceRest: number = tuning.iceRest,
): FlightContext {
  return {
    tuning,
    biome,
    view,
    loadout,
    slingX,
    sky,
    scratch: new FlightState(),
    scratchEvents: [],
    specials: buildSpecialsView(biome.id),
    doorShut,
    iceRest,
  };
}

export function createFlight(ctx: FlightContext, input: LaunchInput, into = new FlightState()): FlightState {
  const T = ctx.tuning;
  const deg = input.angleDeciDeg / 10;
  const v0 = ctx.loadout.vMax * (input.powerPermille / 1000);
  const s = into;
  s.tick = 0;
  s.x = ctx.slingX;
  s.y = T.startY;
  s.vx = Math.min(v0 * cosDeg(deg), ctx.loadout.vxMax);
  s.vy = v0 * sinDeg(deg);
  s.flapsLeft = ctx.loadout.flapsMax;
  s.flapCap = ctx.loadout.flapsMax + 1;
  s.flapUsedSinceBounce = false;
  s.diveUsedSinceBounce = false;
  s.dives = 0;
  s.contactTick = -1000;
  s.perfectArmed = false;
  s.bounces = 0;
  s.perfects = 0;
  s.streak = 0;
  s.goodArmed = false;
  s.lostStreak = 0;
  s.lastBounceTick = -1000;
  s.dew = 0;
  s.skyTaken = new Uint8Array(ctx.sky.n);
  s.arcState = new Uint8Array(ctx.sky.arcN.length);
  s.thawed = new Uint8Array(ctx.view.x.length);
  s.lastCap = -1;
  s.iceRun = 0;
  s.puffs = 0;
  s.golden = 0;
  s.flapsUsed = 0;
  s.bubblesMask = 0;
  s.windMask = 0;
  s.vaultHits = 0;
  s.pushTicks = 0;
  s.dandelionMask = 0;
  s.crystalMask = 0;
  s.updraftMask = 0;
  s.phase = 'flying';
  return s;
}

/** Pas physique sans toucher (étapes 2 à 9 du GDD 4.2). */
function physicsStep(s: FlightState, ctx: FlightContext, out: SimEvent[] | null): void {
  const T = ctx.tuning;
  const g = T.g;
  const push = s.pushTicks > 0;
  // 3. vent (Crêtes) : seulement au-dessus de windY ; vx gardé entre vxMin et vxWind
  const wind = ctx.biome.wind;
  let ax = 0;
  if (!push && wind.length && s.y > T.windY) {
    for (let i = 0; i < wind.length; i++) {
      const z = wind[i];
      if (s.x < z[0] || s.x >= z[1]) continue;
      ax = z[2] * T.windA;
      if (ax > 0) {
        if (!((s.windMask >> i) & 1)) out?.push({ t: 'wind', index: i, dir: 1 });
        s.windMask |= 1 << i;
        if (s.vx >= ctx.loadout.vxWind) ax = 0;
      } else if (s.vx <= T.vxMin) ax = 0;
      break;
    }
  }
  // intégration exacte (pendant la poussée du pissenlit : vitesse fixée, sans gravité)
  if (push) dandelionPushStep(s, ctx.loadout.vxMax, DT);
  else {
    s.x += s.vx * DT + 0.5 * ax * DT * DT;
    s.y += s.vy * DT - 0.5 * g * DT * DT;
    s.vx += ax * DT;
    s.vy -= g * DT;
    s.tick++;
  }
  if (wind.length) {
    if (s.vx > ctx.loadout.vxWind) s.vx = ctx.loadout.vxWind;
    else if (s.vx < T.vxMin) s.vx = T.vxMin;
  }
  // 4 bis. variante des Crêtes : courant ascendant sous le vent (une fois par colonne et par lancer)
  const up = ctx.biome.updrafts;
  if (up && s.y < T.windY) {
    for (let i = 0; i < up.length; i++) {
      if (s.x < up[i][0] || s.x > up[i][1] || (s.updraftMask >> i) & 1) continue;
      s.updraftMask |= 1 << i;
      if (s.vy < T.updraftV) s.vy = T.updraftV;
      out?.push({ t: 'updraft', index: i });
    }
  }
  // 5. bulles
  const bub = ctx.biome.bubbles;
  if (bub.length) {
    const rr = (T.bubbleR + T.seedR) * (T.bubbleR + T.seedR);
    for (let i = 0; i < bub.length; i++) {
      if ((s.bubblesMask >> i) & 1) continue;
      const dx = s.x - bub[i].x;
      if (dx > 2 || dx < -2) continue;
      const dy = s.y - bub[i].y;
      if (dx * dx + dy * dy < rr) {
        s.bubblesMask |= 1 << i;
        if (s.flapsLeft < s.flapCap) s.flapsLeft++;
        out?.push({ t: 'bubble', index: i });
      }
    }
  }
  // 6. voûte (Grotte) : renvoie vers le bas, vx inchangé, jamais de crash
  if (ctx.biome.vault && s.y + T.seedR > ctx.biome.vault.low) {
    const c = ceilingAt(ctx.biome, s.x);
    if (s.y + T.seedR > c) {
      s.y = c - T.seedR;
      s.vy = -T.vaultE * Math.abs(s.vy);
      s.vaultHits++;
      out?.push({ t: 'vault' });
      // variante de la Grotte : une plaque de cristal rend un battement (une fois par plaque et par lancer)
      const cr = ctx.biome.crystals;
      if (cr) {
        for (let i = 0; i < cr.length; i++) {
          if (s.x < cr[i][0] || s.x > cr[i][1] || (s.crystalMask >> i) & 1) continue;
          s.crystalMask |= 1 << i;
          if (s.flapsLeft < s.flapCap) s.flapsLeft++;
          out?.push({ t: 'crystal', index: i });
        }
      }
    }
  }
  // 6 bis. champignons spéciaux : pissenlit, puis marguerite / polypore (avant les chapeaux)
  const sp = ctx.specials;
  let special = false;
  if (sp.kind.length) {
    checkDandelion(s, sp, T, out);
    special = bounceOnSpecials(s, sp, T, out);
  }
  // 7. chapeaux
  if (!special) bounceOnCaps(s, ctx, out);
  // 8. porte
  if (s.x >= ctx.biome.length && ctx.doorShut) {
    s.x = ctx.biome.length;
    s.phase = 'crashed';
    out?.push({ t: 'crash', x: s.x });
    return;
  }
  if (s.x >= ctx.biome.length) {
    s.phase = 'door';
    out?.push({ t: 'door' });
    return;
  }
  // 9. sol
  if (s.y <= T.seedR) {
    s.phase = 'crashed';
    out?.push({ t: 'crash', x: s.x });
    return;
  }
  if (s.tick >= T.maxTicks) {
    s.phase = 'crashed';
    out?.push({ t: 'crash', x: s.x });
  }
}

/** Un rebond sur chapeau a-t-il lieu dans les `n` prochains pas sans toucher ? */
function bounceWithin(s: FlightState, ctx: FlightContext, n: number): boolean {
  const w = ctx.scratch;
  w.copyFrom(s);
  w.lastCap = -1;
  const b0 = w.bounces;
  for (let i = 0; i < n && w.phase === 'flying'; i++) {
    physicsStep(w, ctx, null);
    if (w.bounces > b0) return true;
  }
  return false;
}

/** Le contact trouvé par la dernière prévision (ctx.scratch) est-il un chapeau gelé ? */
function onIce(ctx: FlightContext): boolean {
  const i = ctx.scratch.lastCap;
  return i >= 0 && ctx.view.frozen[i] === 1 && ctx.scratch.thawed[i] === 0;
}

export function applyTouch(s: FlightState, ctx: FlightContext, out: SimEvent[]): void {
  if (s.perfectArmed) {
    out.push({ t: 'tapIgnored' });
    return;
  }
  if (s.pushTicks > 0) {
    // accroché au pissenlit : rien ne se passe (pas de battement perdu)
    out.push({ t: 'tapIgnored' });
    return;
  }
  // acte 2 Hiver : sur la glace, la fenêtre du parfait est plus courte (iceWindowK)
  if (
    bounceWithin(s, ctx, ctx.loadout.perfectWindowTicks) &&
    (!onIce(ctx) || bounceWithin(s, ctx, Math.round(ctx.loadout.perfectWindowTicks * ctx.tuning.iceWindowK)))
  ) {
    s.perfectArmed = true;
    out.push({ t: 'perfectArmed' });
    return;
  }
  const L = ctx.loadout;
  // un peu trop tôt (fenêtre du parfait + goodTicks, ≥ 150 ms) : « bon », jamais un battement perdu,
  // même sans série (décision 4 des études M43/M48)
  if (!s.goodArmed && bounceWithin(s, ctx, L.perfectWindowTicks + L.goodTicks)) {
    s.goodArmed = true;
    out.push({ t: 'good', late: false, streak: s.streak });
    return;
  }
  if (s.lostStreak > 0 && s.tick - s.lastBounceTick <= L.goodTicks) {
    s.streak = s.lostStreak;
    s.lostStreak = 0;
    out.push({ t: 'good', late: true, streak: s.streak });
    return;
  }
  // juste après un contact sauvé par la goutte : « bon » en retard, la goutte est rendue (jamais une aile perdue)
  if (s.streak > 0 && s.dew === 0 && s.lostStreak === 0 && s.tick - s.lastBounceTick <= L.goodTicks) {
    s.dew = 1;
    out.push({ t: 'good', late: true, streak: s.streak });
    return;
  }
  if (s.flapsLeft > 0 && !s.flapUsedSinceBounce) {
    s.vy = Math.max(s.vy, 0) + ctx.tuning.flapVy;
    s.flapsLeft--;
    s.flapsUsed++;
    s.flapUsedSinceBounce = true;
    out.push({ t: 'flap' });
    return;
  }
  // livraison 3 : aile déjà prise (ou plus d'aile) = plongeon, une fois par saut, jamais juste avant un contact
  if (
    L.diveV > 0 &&
    !s.diveUsedSinceBounce &&
    s.tick - s.contactTick > L.goodTicks + L.diveGuardTicks &&
    !bounceWithin(s, ctx, L.perfectWindowTicks + L.goodTicks + L.diveGuardTicks)
  ) {
    s.vy = Math.min(s.vy, -L.diveV);
    s.diveUsedSinceBounce = true;
    s.dives++;
    out.push({ t: 'dive' });
    return;
  }
  out.push({ t: 'tapIgnored' });
}

export function stepFlight(s: FlightState, ctx: FlightContext, touch: boolean, out: SimEvent[]): void {
  if (s.phase !== 'flying') return;
  if (touch) applyTouch(s, ctx, out);
  physicsStep(s, ctx, out);
  collectSky(s, ctx, out);
}

/** Ramassages du ciel à la position de fin de pas (une fois par lancer). Ne touche pas à la physique. */
export function collectSky(s: FlightState, ctx: FlightContext, out: SimEvent[] | null): void {
  const k = ctx.sky;
  if (k.n === 0) return;
  const M = ctx.tuning.skyMagnetR;
  const reach = k.maxR + M;
  for (let i = lowerBound(k.x, s.x - reach); i < k.n && k.x[i] <= s.x + reach; i++) {
    if (s.skyTaken[i]) continue;
    const a = k.arc[i];
    // arc allumé (parfait sur son départ) : rayon de ramassage agrandi, il faut toujours passer tout près
    const lit = a >= 0 && (s.arcState[a] & 1) === 1;
    const dx = s.x - k.x[i];
    const dy = s.y - k.y[i];
    const d2 = dx * dx + dy * dy;
    let magnet = false;
    if (d2 >= k.r2[i]) {
      if (!lit) continue;
      const R = Math.sqrt(k.r2[i]) + M;
      if (d2 >= R * R) continue;
      magnet = true;
    }
    s.skyTaken[i] = 1;
    const kind = k.kind[i] as 0 | 1;
    if (kind) s.golden++;
    else s.puffs++;
    out?.push({ t: 'spore', index: i, kind, arc: a, step: k.step[i], magnet, x: k.x[i], y: k.y[i] });
    if (a >= 0) {
      s.arcState[a] += 2;
      if (s.arcState[a] >> 1 === k.arcN[a]) {
        const bonus = ctx.tuning.skyArcBonus;
        s.puffs += bonus;
        out?.push({ t: 'arcDone', arc: a, bonus });
      }
    }
  }
}

export interface FlightOutcome {
  phase: 'crashed' | 'door';
  x: number;
  ticks: number;
  bounces: number;
  perfects: number;
  flapsUsed: number;
  bubbles: number;
  /** zones de vent arrière prises en altitude */
  wind: number;
  /** bouffées des arcs et spores dorées ramassées */
  puffs: number;
  golden: number;
  /** acte 2 Hiver : ids des champignons dégelés pendant le vol */
  thawed: number[];
  stateHash: number;
}

export function popcount(n: number): number {
  let c = 0;
  for (let v = n >>> 0; v; v &= v - 1) c++;
  return c;
}

/** Ids des chapeaux dégelés pendant le vol (acte 2 Hiver). */
export function thawedIds(s: FlightState, ctx: FlightContext): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.thawed.length; i++) if (s.thawed[i]) out.push(ctx.view.ids[i]);
  return out;
}

export function simulateFlight(ctx: FlightContext, input: LaunchInput, touchTicks: readonly number[]): FlightOutcome {
  const s = createFlight(ctx, input);
  const ev: SimEvent[] = [];
  let k = 0;
  while (s.phase === 'flying') {
    let touch = false;
    while (k < touchTicks.length && touchTicks[k] < s.tick) k++;
    if (k < touchTicks.length && touchTicks[k] === s.tick) {
      touch = true;
      k++;
    }
    stepFlight(s, ctx, touch, ev);
    ev.length = 0;
  }
  return {
    phase: s.phase === 'door' ? 'door' : 'crashed',
    x: s.x,
    ticks: s.tick,
    bounces: s.bounces,
    perfects: s.perfects,
    flapsUsed: s.flapsUsed,
    bubbles: popcount(s.bubblesMask),
    wind: popcount(s.windMask),
    puffs: s.puffs,
    golden: s.golden,
    thawed: thawedIds(s, ctx),
    stateHash: fnv1a32(`${s.tick}|${s.x.toFixed(6)}|${s.y.toFixed(6)}|${s.bounces}|${s.phase}`),
  };
}

export interface PathResult {
  points: number;
  hitMushroomId: number | null;
  landX: number;
  /** hauteur du centre de la graine au contact (chapeau) ou au sol */
  landY: number;
  landTick: number;
  hitBubble: boolean;
}

/** Prévision : avance une copie sans toucher ; écrit (x, y) tous les `everyTicks`. */
export function predictPath(
  ctx: FlightContext,
  from: FlightState,
  stopAfterContacts: number,
  everyTicks: number,
  out: Float32Array,
): PathResult {
  const w = new FlightState();
  w.copyFrom(from);
  const maxPts = out.length >> 1;
  let pts = 0;
  let hit: number | null = null;
  let hitBubble = false;
  const ev: SimEvent[] = [];
  const b0 = w.bounces;
  while (w.phase === 'flying') {
    physicsStep(w, ctx, ev);
    for (const e of ev) {
      if (e.t === 'bounce' && hit === null) hit = e.mushroomId;
      if (e.t === 'bubble') hitBubble = true;
    }
    ev.length = 0;
    if (w.tick % everyTicks === 0 && pts < maxPts) {
      out[pts * 2] = w.x;
      out[pts * 2 + 1] = w.y;
      pts++;
    }
    if (w.bounces - b0 >= stopAfterContacts) break;
  }
  return { points: pts, hitMushroomId: hit, landX: w.x, landY: w.y, landTick: w.tick, hitBubble };
}
