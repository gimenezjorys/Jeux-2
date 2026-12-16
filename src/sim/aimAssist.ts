import { createFlight, type FlightContext, FlightState, type LaunchInput, type SimEvent, stepFlight } from './flight';

/**
 * Aide à la visée (GDD 2, D7) : la puissance s'aimante (± marge) pour que le premier contact
 * soit un chapeau, le plus près possible de son centre. Retourne l'entrée corrigée.
 */
export function aimAssist(ctx: FlightContext, input: LaunchInput): LaunchInput {
  return aimAssistPick(ctx, input).input;
}

/** Écart de centrage (décalage sur le chapeau, 0 à 1) qu'un autre chapeau doit gagner pour remplacer le chapeau gardé. */
export const AIM_KEEP_MARGIN = 0.25;

/**
 * Comme aimAssist, et retourne le chapeau visé. `keep` (retour joueur du 16/12 : la trajectoire tremblait entre deux
 * chapeaux) : tant qu'il reste atteignable, ce chapeau est gardé sauf si un autre est nettement mieux centré.
 */
export function aimAssistPick(
  ctx: FlightContext,
  input: LaunchInput,
  keep: number | null = null,
): { input: LaunchInput; cap: number | null } {
  const T = ctx.tuning;
  const minP = Math.round(T.powerMin * 1000);
  type C = { off: number; d: number; p: number; cap: number };
  let best: C | null = null;
  let bestKeep: C | null = null;
  const better = (c: C, b: C | null) => !b || c.off < b.off || (c.off === b.off && c.d < b.d);
  const s = new FlightState();
  const ev: SimEvent[] = [];
  for (let k = -6; k <= 6; k++) {
    const d = (k * T.aimAssistMargin) / 6;
    const p = Math.max(minP, Math.min(1000, Math.round(input.powerPermille * (1 + d))));
    createFlight(ctx, { angleDeciDeg: input.angleDeciDeg, powerPermille: p }, s);
    s.flapsLeft = 0;
    let off: number | null = null;
    let cap = -1;
    while (s.phase === 'flying' && off === null) {
      stepFlight(s, ctx, false, ev);
      // un spécial (marguerite, polypore) n'est pas un chapeau : l'aide ne vise pas les spéciaux
      for (const e of ev)
        if (e.t === 'bounce' && off === null) {
          off = e.special ? -1 : Math.abs(e.offset);
          if (!e.special) cap = e.mushroomId;
        }
      ev.length = 0;
    }
    if (off === null || off < 0) continue;
    const c: C = { off, d: Math.abs(d), p, cap };
    if (better(c, best)) best = c;
    if (cap === keep && better(c, bestKeep)) bestKeep = c;
  }
  const pick = bestKeep && best && best.off >= bestKeep.off - AIM_KEEP_MARGIN ? bestKeep : best;
  return pick
    ? { input: { angleDeciDeg: input.angleDeciDeg, powerPermille: pick.p }, cap: pick.cap }
    : { input, cap: null };
}
