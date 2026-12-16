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

/** Cran de visée (retour joueur du 16/12) : marges autour du lancer précédent, en pour-mille et en dixièmes de degré. */
export const SNAP_POWER = 45;
export const SNAP_ANGLE = 30;
/** une fois accroché, il faut s'éloigner de 1,5 fois la marge pour décrocher (pas de tremblement au bord) */
export const SNAP_RELEASE = 1.5;

/**
 * Visée accrochée au lancer précédent quand le tirage passe tout près : l'entrée devient exactement la même,
 * on peut toujours tirer plus ou moins loin au-delà du cran. Retourne la visée et si elle est accrochée.
 */
export function snapToLast(
  a: LaunchInput | null,
  last: LaunchInput | null,
  wasSnapped: boolean,
): { aim: LaunchInput | null; snapped: boolean } {
  if (!a || !last) return { aim: a, snapped: false };
  const d = Math.hypot(
    (a.powerPermille - last.powerPermille) / SNAP_POWER,
    (a.angleDeciDeg - last.angleDeciDeg) / SNAP_ANGLE,
  );
  if (d <= (wasSnapped ? SNAP_RELEASE : 1)) return { aim: { ...last }, snapped: true };
  return { aim: a, snapped: false };
}
