import type { Viewport } from './viewport';

export interface CameraTarget {
  /** abscisse monde (m) au centre de l'écran */
  centerX: number;
  /** px CSS par mètre */
  ppm: number;
  /** décalage vertical (m) : de combien le monde est descendu pour garder la graine visible */
  liftY: number;
  /** le point de chute sort du cadre : flèche au bord */
  landOffscreen: boolean;
}

const MARGIN = 0.05;
/** point de chute hors cadre : la graine reste à 18 % du bord (sous la marge, elle passait sous les puces du HUD) */
export const SEED_EDGE = 0.18;

/**
 * Cadre la graine et le point de chute prévu (GDD 4) avec 5 % de marge, entre le zoom de repos
 * et le dézoom maximal. Priorité à la graine. PUR.
 */
export function frameCamera(vp: Viewport, seedX: number, seedY: number, landX: number): CameraTarget {
  const usable = vp.cssW * (1 - 2 * MARGIN);
  const lo = Math.min(seedX, landX);
  const hi = Math.max(seedX, landX);
  const span = Math.max(hi - lo, 0.001);
  let ppm = Math.min(vp.pxPerMeterRest, usable / span);
  ppm = Math.max(ppm, vp.pxPerMeterMin);
  const visibleW = vp.cssW / ppm;
  let centerX: number;
  let landOffscreen = false;
  if (span <= visibleW * (1 - 2 * MARGIN)) {
    centerX = (lo + hi) / 2;
    // au repos, la graine reste à gauche pour montrer la piste devant elle
    const leftMost = seedX - visibleW * MARGIN;
    if (centerX - visibleW / 2 > leftMost) centerX = leftMost + visibleW / 2;
    const minCenter = lo - visibleW * MARGIN + visibleW / 2;
    if (centerX < minCenter) centerX = Math.min(minCenter, seedX + visibleW * (0.5 - MARGIN));
  } else {
    landOffscreen = true;
    const dir = landX >= seedX ? 1 : -1;
    centerX = seedX + dir * visibleW * (0.5 - SEED_EDGE);
  }
  // hauteur : la graine reste sous le HUD du haut (piste et distance), sinon elle passe dessous et disparaît
  const top = Math.max(vp.cssH * MARGIN, vp.hudBottom ?? 0);
  const topRoomM = (vp.groundY - top) / ppm;
  const liftY = Math.max(0, seedY + 1 - topRoomM);
  return { centerX, ppm, liftY, landOffscreen };
}
