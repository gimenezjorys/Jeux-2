import { createFlight, type FlightContext, FlightState, type LaunchInput, type SimEvent, stepFlight } from './flight';

/**
 * Aide à la visée (GDD 2, D7) : la puissance s'aimante (± marge) pour que le premier contact
 * soit un chapeau, le plus près possible de son centre. Retourne l'entrée corrigée.
 */
export function aimAssist(ctx: FlightContext, input: LaunchInput): LaunchInput {
  const T = ctx.tuning;
  const minP = Math.round(T.powerMin * 1000);
  let best: { off: number; d: number; p: number } | null = null;
  const s = new FlightState();
  const ev: SimEvent[] = [];
  for (let k = -6; k <= 6; k++) {
    const d = (k * T.aimAssistMargin) / 6;
    const p = Math.max(minP, Math.min(1000, Math.round(input.powerPermille * (1 + d))));
    createFlight(ctx, { angleDeciDeg: input.angleDeciDeg, powerPermille: p }, s);
    s.flapsLeft = 0;
    let off: number | null = null;
    while (s.phase === 'flying' && off === null) {
      stepFlight(s, ctx, false, ev);
      // un spécial (marguerite, polypore) n'est pas un chapeau : l'aide ne vise pas les spéciaux
      for (const e of ev) if (e.t === 'bounce' && off === null) off = e.special ? -1 : Math.abs(e.offset);
      ev.length = 0;
    }
    if (off === null || off < 0) continue;
    const ad = Math.abs(d);
    if (!best || off < best.off || (off === best.off && ad < best.d)) best = { off, d: ad, p };
  }
  return best ? { angleDeciDeg: input.angleDeciDeg, powerPermille: best.p } : input;
}
