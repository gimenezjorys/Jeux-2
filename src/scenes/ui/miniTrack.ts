/** Mini-piste à fenêtre glissante (GDD 11, D12). PUR. */

/** Largeur de la fenêtre en mètres. */
export function trackSpan(portrait: boolean): number {
  return portrait ? 60 : 120;
}

/**
 * Début de la fenêtre (m). En visée, calée sur le lance-pierre ; en vol (et au résultat), elle suit la graine,
 * qui reste vers le tiers gauche. Bornée au biome (la porte reste visible au bout).
 */
export function trackStart(span: number, slingX: number, seedX: number | null, length: number): number {
  const lead = span * 0.06;
  let x0 = slingX - lead;
  if (seedX !== null) x0 = Math.max(x0, seedX - span * 0.35);
  return Math.max(-lead, Math.min(x0, length + span * 0.04 - span));
}

/** Diamètre du point d'un champignon (px CSS), fixe selon le palier (0 à 3). */
export function dotSize(tier: number): number {
  return [6, 8, 10, 12][Math.max(0, Math.min(3, tier))];
}

/** Position d'un repère : dans la fenêtre (u de 0 à 1) ou rappelé au bord. */
export function placeMark(x: number, x0: number, span: number): { u: number; edge: -1 | 0 | 1 } {
  const u = (x - x0) / span;
  if (u < 0) return { u: 0, edge: -1 };
  if (u > 1) return { u: 1, edge: 1 };
  return { u, edge: 0 };
}
