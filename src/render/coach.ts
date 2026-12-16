/**
 * Indices contextuels du rebond parfait et du battement (retour du premier test joueur, 15/12/2026). PUR.
 * Chaque indice s'arrête après 3 réussites, ou après 3 affichages s'il a déjà été réussi une fois (8 sinon) ;
 * le toucher manqué est signalé jusqu'à 3 fois.
 */
import type { TipsSeen } from '../state/save';

export const TIP_LIMIT = 3;
/** sans réussite, l'aide reste jusqu'à ce nombre d'affichages (retour joueur : il ne faut pas lâcher celui qui n'a pas compris) */
export const TIP_SEEN_MAX = 8;
/** l'indice « toucher manqué » peut revenir jusqu'à ce nombre de fois */
export const MISS_TIP_MAX = 3;
/** l'anneau de timing apparaît 0,5 s avant la fenêtre du rebond parfait */
export const RING_LEAD_TICKS = 60;
/** toucher « trop tôt » : jusqu'à 0,4 s avant la fenêtre ; « trop tard » : jusqu'à 0,25 s après un rebond */
export const EARLY_TICKS = 48;
export const LATE_TICKS = 30;
/** ralentis d'apprentissage (échelle de temps de la boucle, jamais de la simulation) */
export const PERFECT_SLOW = 0.4;
export const FLAP_SLOW = 0.45;

export function emptyTips(): TipsSeen {
  return { perfectSeen: 0, perfectOk: 0, flapSeen: 0, flapOk: 0, missSeen: 0, comfortHint: 0 };
}

/** Suggestion « Rythme & confort » (M48) : regardée sur les 3 premières minutes de jeu. */
export const COMFORT_HINT_MS = 180_000;

/**
 * M48 : une seule suggestion discrète si le joueur rate au moins 8 parfaits sur ses 10 derniers essais.
 * `log` : essais de parfait (vrai = réussi), du plus ancien au plus récent.
 */
export function comfortHintDue(log: readonly boolean[]): boolean {
  if (log.length < 10) return false;
  return log.slice(-10).filter((ok) => !ok).length >= 8;
}

/** Le rebond parfait est enseigné à partir du 2e lancer : le premier reste sans mot (GDD 2). */
export function perfectCoachOn(t: TipsSeen, launchesDone: number): boolean {
  return launchesDone >= 1 && t.perfectOk < TIP_LIMIT && t.perfectSeen < (t.perfectOk > 0 ? TIP_LIMIT : TIP_SEEN_MAX);
}

/** Le battement est enseigné dès qu'il a été acheté. */
export function flapCoachOn(t: TipsSeen, flapsLevel: number): boolean {
  return flapsLevel > 0 && t.flapOk < TIP_LIMIT && t.flapSeen < (t.flapOk > 0 ? TIP_LIMIT : TIP_SEEN_MAX);
}

export function missTipOn(t: TipsSeen, launchesDone: number): boolean {
  return launchesDone >= 1 && t.missSeen < MISS_TIP_MAX && t.perfectOk < TIP_LIMIT;
}

export interface RingState {
  visible: boolean;
  /** un toucher maintenant arme le rebond parfait */
  gold: boolean;
  /** 1 au début de l'approche, 0 à l'ouverture de la fenêtre */
  k: number;
}

/**
 * Anneau de timing sur le point de contact prévu.
 * Un toucher pris au pas `tick` arme le rebond parfait si le contact a lieu au plus `windowTicks` pas plus tard
 * (flight.ts, bounceWithin) : fenêtre = [contactTick − W, contactTick − 1].
 * `frac` (0 à 1) : avancement de l'affichage entre le pas précédent et `tick`, pour un resserrement fluide.
 */
export function timingRing(
  contactTick: number | null,
  tick: number,
  frac: number,
  windowTicks: number,
  lead = RING_LEAD_TICKS,
): RingState {
  if (contactTick === null || contactTick <= tick) return { visible: false, gold: false, k: 0 };
  const left = contactTick - tick;
  if (left > windowTicks + lead) return { visible: false, gold: false, k: 1 };
  const gold = left <= windowTicks;
  const cont = left + 1 - frac - windowTicks;
  return { visible: true, gold, k: gold ? 0 : Math.min(1, Math.max(0, cont / lead)) };
}

/** Toucher devenu battement (ou ignoré) alors qu'il visait sans doute le rebond parfait. */
export function missedPerfect(
  capTicksAhead: number | null,
  ticksSinceBounce: number | null,
  windowTicks: number,
): boolean {
  const early = capTicksAhead !== null && capTicksAhead > windowTicks && capTicksAhead <= windowTicks + EARLY_TICKS;
  const late = ticksSinceBounce !== null && ticksSinceBounce <= LATE_TICKS;
  return early || late;
}
