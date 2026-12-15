import type { LaunchInput } from '../sim/flight';

/**
 * Tirage → visée (GDD 3). (dx, dy) = tirage en px CSS, de l'appui vers le point courant,
 * y vers le bas. Angle = direction opposée au tirage ; puissance = longueur. null = zone morte.
 */
export function aimFromDrag(dx: number, dy: number, deadZone: number, maxDrag: number): LaunchInput | null {
  const len = Math.hypot(dx, dy);
  if (len < deadZone) return null;
  // direction du lancer = opposé du tirage ; en coordonnées monde (y vers le haut) : (-dx, dy)
  let deg = (Math.atan2(dy, -dx) * 180) / Math.PI;
  if (-dx < 0) deg = dy >= 0 ? 70 : 20; // tirage vers l'avant : bornes
  deg = Math.min(70, Math.max(20, deg));
  const f = Math.min(1, (len - deadZone) / Math.max(1, maxDrag - deadZone));
  return { angleDeciDeg: Math.round(deg * 10), powerPermille: Math.round(300 + 700 * f) };
}
