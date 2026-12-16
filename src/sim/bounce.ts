import { cosDeg, sinDeg } from '../core/detmath';
import type { Tuning } from '../data/tuning';
import type { FlightContext, FlightState, SimEvent } from './flight';
import { lowerBound } from './gardenView';

/**
 * Série au contact (chapeau ou spécial) : parfait (la série monte, goutte gagnée tous les dewEvery), « bon »
 * armé (gardée), `keep` (marguerite : gardée sans toucher), goutte (gardée, la goutte part), sinon cassée.
 * Après une goutte ou une casse, `lastBounceTick` date le contact (toucher en retard, applyTouch).
 */
export function streakAtContact(
  s: FlightState,
  T: Tuning,
  keep: boolean,
): { perfect: boolean; k: number; gotDew: boolean; savedByDew: boolean } {
  const perfect = s.perfectArmed;
  let gotDew = false;
  let savedByDew = false;
  let k = 0;
  if (perfect) {
    s.streak++;
    k = Math.min(s.streak - 1, T.perfectStreakCap);
    s.perfectArmed = false;
    s.goodArmed = false;
    s.perfects++;
    if (s.flapsLeft < s.flapCap) s.flapsLeft++;
    s.lostStreak = 0;
    if (s.streak % T.dewEvery === 0 && s.dew === 0) {
      s.dew = 1;
      gotDew = true;
    }
  } else if (keep) {
    s.goodArmed = false;
    s.lostStreak = 0;
  } else if (s.goodArmed && s.streak > 0) {
    s.goodArmed = false; // « bon » : la série reste, sans monter
  } else if (s.dew > 0 && s.streak > 0) {
    s.dew = 0; // goutte de rosée : la série est gardée, sans monter
    savedByDew = true;
    s.lostStreak = 0;
    s.lastBounceTick = s.tick; // un toucher juste après rend la goutte (applyTouch)
  } else {
    s.goodArmed = false;
    s.lostStreak = s.streak;
    s.streak = 0;
    s.lastBounceTick = s.tick;
  }
  return { perfect, k, gotDew, savedByDew };
}

/** Rebond sur un chapeau (GDD 4.2 point 5). Centre le plus proche si deux contacts au même pas. */
export function bounceOnCaps(s: FlightState, ctx: FlightContext, out: SimEvent[] | null): void {
  if (s.vy >= 0) return;
  const v = ctx.view;
  const n = v.x.length;
  if (n === 0) return;
  const T = ctx.tuning;
  const rg = T.seedR;
  let i = lowerBound(v.x, s.x - v.maxR - rg);
  let hit = -1;
  let hd = Number.POSITIVE_INFINITY;
  for (; i < n && v.x[i] <= s.x + v.maxR + rg; i++) {
    const dy = s.y - v.h[i];
    if (dy < 0) continue;
    const dx = s.x - v.x[i];
    const d2 = dx * dx + dy * dy;
    const R = v.r[i] + rg;
    if (d2 < R * R && d2 < hd) {
      hit = i;
      hd = d2;
    }
  }
  if (hit < 0) return;
  const r = v.r[hit];
  const dx = s.x - v.x[hit];
  const dy = s.y - v.h[hit];
  let sOff = dx / r;
  if (sOff < -1) sOff = -1;
  else if (sOff > 1) sOff = 1;
  const phi = sOff * T.phiMax;
  const sn = sinDeg(phi);
  const cs = cosDeg(phi);
  const vn = s.vx * sn + s.vy * cs;
  let vt = s.vx * cs - s.vy * sn;
  const { perfect, k, gotDew, savedByDew } = streakAtContact(s, T, false);
  const vMin = perfect ? v.vMinPerfect[hit] : v.vMin[hit];
  const bloom = perfect && vMin !== v.vMin[hit];
  let vn2 = Math.max(T.restN * Math.abs(vn), vMin);
  if (perfect) vn2 *= ctx.loadout.perfectGain + T.perfectStreakStep * k;
  if (vn2 > T.vOutCap) vn2 = T.vOutCap;
  // M59 : la Foulée relève le plafond ; chaque cran de la série aussi
  let cap = ctx.loadout.vxMax + ctx.loadout.capPerStreak * Math.min(s.streak, T.perfectStreakCap);
  // acte 2 Hiver : sur la glace on glisse (plus vite, moins haut) ; un parfait dégèle le chapeau
  const ice = v.frozen[hit] === 1 && s.thawed[hit] === 0;
  if (ice && !perfect) {
    vn2 *= ctx.iceRest;
    vt *= T.iceSlide;
    cap = Math.max(cap, ctx.loadout.vxMax * T.iceCapK);
    out?.push({ t: 'glide', mushroomId: v.ids[hit] });
  } else vt *= T.restT;
  if (ice && perfect) {
    s.thawed[hit] = 1;
    out?.push({ t: 'thaw', mushroomId: v.ids[hit] });
    // M62 : iceComboN parfaits sur la glace d'affilée → les gelés tout proches fondent aussi
    if (++s.iceRun >= T.iceComboN) {
      s.iceRun = 0;
      const xh = v.x[hit];
      const reach = r + T.iceComboReach + v.maxR;
      for (let j = lowerBound(v.x, xh - reach); j < n && v.x[j] <= xh + reach; j++) {
        if (j === hit || v.frozen[j] !== 1 || s.thawed[j] === 1) continue;
        if (Math.abs(v.x[j] - xh) - v.r[j] - r > T.iceComboReach) continue;
        s.thawed[j] = 1;
        out?.push({ t: 'thaw', mushroomId: v.ids[j] });
      }
    }
  } else if (!perfect) s.iceRun = 0;
  s.lastCap = hit;
  s.vx = Math.min(cap, Math.max(T.vxMin, vt * cs + vn2 * sn));
  s.vy = -vt * sn + vn2 * cs;
  // un parfait avance aussi : au centre du chapeau, il ne fait plus que monter
  if (perfect && sOff >= T.perfectVxFrom)
    s.vx = Math.min(cap, Math.max(s.vx, T.perfectVxMin + T.perfectVxPerStreak * k));
  const d = Math.sqrt(hd) || 1;
  const R = r + rg;
  s.x = v.x[hit] + (dx / d) * R;
  s.y = v.h[hit] + (dy / d) * R;
  s.bounces++;
  s.contactTick = s.tick;
  // 16/12 : un parfait sur le chapeau de départ d'un arc l'aimante (les prévisions travaillent sur une copie)
  if (perfect) {
    const a = ctx.sky.capArc[hit] ?? -1;
    if (a >= 0 && !(s.arcState[a] & 1)) {
      s.arcState[a] |= 1;
      out?.push({ t: 'arcLock', arc: a });
    }
  }
  s.flapUsedSinceBounce = false;
  s.diveUsedSinceBounce = false;
  out?.push({ t: 'bounce', mushroomId: v.ids[hit], offset: sOff, speedOut: vn2, perfect, streak: s.streak, bloom });
  if (gotDew) out?.push({ t: 'dew' });
  if (savedByDew) out?.push({ t: 'dewSave', streak: s.streak });
}
