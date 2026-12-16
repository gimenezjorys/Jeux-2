import { cosDeg, sinDeg } from '../core/detmath';
import type { BiomeId } from '../core/types';
import { SPECIAL_TUNING, type SpecialKind, specialsOf } from '../data/specials';
import type { Tuning } from '../data/tuning';
import { streakAtContact } from './bounce';
import type { FlightState, SimEvent } from './flight';

/**
 * Champignons spéciaux en vol (GDD 17.1 point 4). Même règle, même ordre que tools/sim_equilibrage.py :
 * dans un pas, après la voûte : pissenlit, puis marguerite / polypore (s'il y a contact, pas de chapeau ce pas-là).
 */
export interface SpecialsView {
  /** 'stump' : dessus de la souche d'un polypore, ajouté après tous les autres (les indices des autres ne bougent pas) */
  readonly kind: Array<SpecialKind | 'stump'>;
  readonly x: number[];
  /** hauteur du centre (disque, polypore) ou de la tête (pissenlit) */
  readonly y: number[];
  readonly r: number[];
  /** spécial dessiné qui porte ce disque (la souche : son polypore), pour l'écrasement et les événements */
  readonly link: number[];
}

/** Identifiant d'un spécial dans les événements de rebond (les champignons ont des ids > 0). */
export const specialEventId = (index: number): number => -1 - index;
export const specialIndexOfId = (id: number): number => -1 - id;

const ST = SPECIAL_TUNING;
const DAISY = [cosDeg(ST.daisyA) * ST.daisyV, sinDeg(ST.daisyA) * ST.daisyV] as const;
const DAISY_P = [cosDeg(ST.daisyPerfectA) * ST.daisyPerfectV, sinDeg(ST.daisyPerfectA) * ST.daisyPerfectV] as const;
const DAND = [cosDeg(ST.dandelionA) * ST.dandelionV, sinDeg(ST.dandelionA) * ST.dandelionV] as const;
const SH_SN = sinDeg(ST.shelfPhi);
const SH_CS = cosDeg(ST.shelfPhi);
const A_MIN = [cosDeg(ST.shelfAMin), sinDeg(ST.shelfAMin)] as const;
const A_MAX = [cosDeg(ST.shelfAMax), sinDeg(ST.shelfAMax)] as const;

export function buildSpecialsView(id: BiomeId): SpecialsView {
  const v: SpecialsView = { kind: [], x: [], y: [], r: [], link: [] };
  const list = specialsOf(id);
  for (const [i, s] of list.entries()) {
    v.kind.push(s.kind);
    v.x.push(s.x);
    v.y.push(s.kind === 'daisy' ? ST.daisyH : s.kind === 'shelf' ? ST.shelfH : ST.dandelionY);
    v.r.push(s.kind === 'daisy' ? ST.daisyR : s.kind === 'shelf' ? ST.shelfR : ST.dandelionR);
    v.link.push(i);
  }
  for (const [i, s] of list.entries()) {
    if (s.kind !== 'shelf') continue;
    v.kind.push('stump');
    v.x.push(s.x + ST.stumpDx);
    v.y.push(ST.stumpH);
    v.r.push(ST.stumpR);
    v.link.push(i);
  }
  return v;
}

/** Un pas pendant la poussée du pissenlit : vitesse fixée, pas de gravité. */
export function dandelionPushStep(s: FlightState, vxMax: number, dt: number): void {
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.tick++;
  s.pushTicks--;
  if (s.pushTicks === 0 && s.vx > vxMax) s.vx = vxMax;
}

/** Pissenlit traversé (chacun une fois par lancer) : la vitesse est FIXÉE, la série est gardée. */
export function checkDandelion(s: FlightState, v: SpecialsView, T: Tuning, out: SimEvent[] | null): void {
  if (s.pushTicks > 0) return;
  for (let i = 0; i < v.kind.length; i++) {
    if (v.kind[i] !== 'dandelion' || (s.dandelionMask >> i) & 1) continue;
    const dx = s.x - v.x[i];
    const dy = s.y - v.y[i];
    const R = v.r[i] + T.seedR;
    if (dx * dx + dy * dy < R * R) {
      s.dandelionMask |= 1 << i;
      s.pushTicks = ST.dandelionTicks;
      s.vx = DAND[0];
      s.vy = DAND[1];
      out?.push({ t: 'dandelion', index: i });
      return;
    }
  }
}

/** Contact sur une marguerite ou un polypore. Retourne vrai s'il y a eu rebond. */
export function bounceOnSpecials(s: FlightState, v: SpecialsView, T: Tuning, out: SimEvent[] | null): boolean {
  if (s.vy >= 0) return false;
  const rg = T.seedR;
  for (let i = 0; i < v.kind.length; i++) {
    const kind = v.kind[i];
    if (kind === 'dandelion') continue;
    const dy = s.y - v.y[i];
    if (dy < 0) continue;
    const dx = s.x - v.x[i];
    const R = v.r[i] + rg;
    const d2 = dx * dx + dy * dy;
    if (d2 >= R * R) continue;
    // même série qu'un chapeau ; marguerite : la série est gardée sans toucher (« garde »)
    const { perfect, gotDew, savedByDew } = streakAtContact(s, T, kind === 'daisy');
    let speed: number;
    if (kind === 'daisy') {
      const o = perfect ? DAISY_P : DAISY;
      s.vx = o[0];
      s.vy = o[1];
      speed = perfect ? ST.daisyPerfectV : ST.daisyV;
    } else {
      // polypore : réflexion sur la pente (souche : surface plate), + gain, angle borné, jamais vers l'arrière
      let vx = s.vx;
      let vy = s.vy;
      const sn = kind === 'stump' ? 0 : SH_SN;
      const cs = kind === 'stump' ? 1 : SH_CS;
      const vn = vx * sn + vy * cs;
      if (vn < 0) {
        vx -= 2 * vn * sn;
        vy -= 2 * vn * cs;
      }
      const m = Math.sqrt(vx * vx + vy * vy);
      let sp = m * ST.shelfGain;
      if (perfect) sp *= ST.shelfPerfectGain;
      if (sp < ST.shelfVMin) sp = ST.shelfVMin;
      if (sp > T.vOutCap) sp = T.vOutCap;
      if (vx <= 0 || vy * A_MAX[0] > vx * A_MAX[1]) {
        vx = sp * A_MAX[0];
        vy = sp * A_MAX[1];
      } else if (vy * A_MIN[0] < vx * A_MIN[1]) {
        vx = sp * A_MIN[0];
        vy = sp * A_MIN[1];
      } else {
        const f = sp / m;
        vx *= f;
        vy *= f;
      }
      if (vx > ST.shelfVxMax) vx = ST.shelfVxMax;
      s.vx = vx;
      s.vy = vy;
      speed = sp;
    }
    const d = Math.sqrt(d2) || 1;
    s.x = v.x[i] + (dx / d) * R;
    s.y = v.y[i] + (dy / d) * R;
    s.bounces++;
    s.contactTick = s.tick;
    s.flapUsedSinceBounce = false;
    s.diveUsedSinceBounce = false;
    out?.push({
      t: 'bounce',
      mushroomId: specialEventId(v.link[i]),
      offset: kind === 'daisy' ? 0 : 0.6,
      speedOut: speed,
      perfect,
      streak: s.streak,
      special: kind === 'stump' ? 'shelf' : kind,
    });
    if (gotDew) out?.push({ t: 'dew' });
    if (savedByDew) out?.push({ t: 'dewSave', streak: s.streak });
    return true;
  }
  return false;
}
