import type { BiomeId } from '../core/types';
import { type BiomeConfig, ceilingAt } from './biomes';

/**
 * Vague 5 (GDD 17.1 point 5) : pétales arc-en-ciel et tenues de la graine.
 * Pur et sans Phaser. Les pétales sont ramassés côté jeu (distance graine–pétale pendant le vol) :
 * ils ne touchent ni la physique ni les spores, et ne sont pas dans la simulation.
 */

export interface PetalDef {
  /** 0 à 19 : (biome − 1) × 5 + rang ; 20 à 24 : Friche */
  readonly id: number;
  /** 0 : Friche (placé selon la parcelle, voir frichePetal) */
  readonly biome: BiomeId | 0;
  /** position (m) */
  readonly x: number;
  readonly y: number;
  /** haut : atteignable surtout en série de parfaits */
  readonly high: boolean;
}

export const PETALS_PER_BIOME = 5;
export const PETAL_BIOMES: readonly BiomeId[] = [1, 2, 3, 4];

/** Rayon de ramassage (m) : rayon de la graine (0,35) + demi-pétale, un peu généreux. */
export const PETAL_PICK_R = 0.85;

/**
 * Places fixes. Trois par biome sur des vols ordinaires (3,5 à 9 m, le 3e souvent après le relais) ;
 * deux hauts (17 et 18 m) loin du départ, qu'une série de parfaits atteint (sans série, l'apogée reste
 * vers 14–17 m ; mesuré avec la simulation). Grotte : voûte à 11 m (8 m dans les passages) : pétale du
 * passage à 6,5 m, les deux hauts à 10,2 m, au ras de la voûte hors passage.
 */
const RAW: ReadonlyArray<readonly [BiomeId, number, number, boolean]> = [
  [1, 28, 3.5, false],
  [1, 74, 5, false],
  [1, 130, 8, false],
  [1, 165, 17, true],
  [1, 205, 18, true],
  [2, 40, 4, false],
  [2, 96, 6, false],
  [2, 152, 9, false],
  [2, 206, 17, true],
  [2, 256, 18, true],
  [3, 22, 4, false],
  [3, 64, 6, false],
  [3, 142, 9, false],
  [3, 192, 17, true],
  [3, 270, 18, true],
  [4, 30, 4, false],
  [4, 100, 6, false],
  [4, 131, 6.5, false],
  [4, 168, 10.2, true],
  [4, 228, 10.2, true],
];

export const PETALS: readonly PetalDef[] = RAW.map(([biome, x, y, high], i) => ({ id: i, biome, x, y, high }));

/**
 * Friche (16/12/2026, accord de l'utilisateur) : 5 pétales hauts, un aux parcelles 2, 4, 6, 8 et 10 d'une partie,
 * aux 3/5 de la parcelle, à 17 m (Grotte : 0,9 m sous la voûte). Ramassés une seule fois pour toujours.
 */
export const FRICHE_PETAL_PARCELS: readonly number[] = [2, 4, 6, 8, 10];
export const FRICHE_PETAL_FIRST = PETALS.length;
export const PETAL_COUNT = PETALS.length + FRICHE_PETAL_PARCELS.length;

export function petalsOf(biome: BiomeId): readonly PetalDef[] {
  return PETALS.filter((p) => p.biome === biome);
}

/** Pétale de la parcelle `parcel` de la Friche (null s'il n'y en a pas). */
export function frichePetal(parcel: number, biome: BiomeConfig): PetalDef | null {
  const k = FRICHE_PETAL_PARCELS.indexOf(parcel);
  if (k < 0) return null;
  const x = Math.round(0.6 * biome.length);
  const y = Math.min(17, Math.round((ceilingAt(biome, x) - 0.9) * 10) / 10);
  return { id: FRICHE_PETAL_FIRST + k, biome: 0, x, y, high: true };
}

/** Les 5 emplacements de la rangée Friche de l'Herbier (positions sans objet). */
export const FRICHE_SLOTS: readonly PetalDef[] = FRICHE_PETAL_PARCELS.map((_, k) => ({
  id: FRICHE_PETAL_FIRST + k,
  biome: 0,
  x: 0,
  y: 0,
  high: true,
}));

/** Distance du point (px, py) au segment [(x0, y0), (x1, y1)] inférieure à r. */
export function segmentHits(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  px: number,
  py: number,
  r: number,
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l2 = dx * dx + dy * dy;
  const u = l2 > 0 ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2)) : 0;
  const ex = x0 + u * dx - px;
  const ey = y0 + u * dy - py;
  return ex * ex + ey * ey < r * r;
}

/** Pétales du biome pas encore ramassés que la graine touche entre deux positions. */
export function petalsHit(
  biome: BiomeId,
  owned: readonly number[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number[] {
  return petalsHitIn(petalsOf(biome), owned, x0, y0, x1, y1);
}

/** Pétales de la liste `list` (ceux d'ici) pas encore ramassés que la graine touche entre deux positions. */
export function petalsHitIn(
  list: readonly PetalDef[],
  owned: readonly number[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number[] {
  const out: number[] = [];
  for (const p of list) {
    if (owned.includes(p.id)) continue;
    if (segmentHits(x0, y0, x1, y1, p.x, p.y, PETAL_PICK_R)) out.push(p.id);
  }
  return out;
}

// ---------------------------------------------------------------- tenues

export const HATS = ['leaf', 'acorn', 'mush', 'flowers', 'straw', 'wizard'] as const;
export const TRAILS = ['sparkle', 'leaf', 'bubble', 'rainbow', 'wild'] as const;
export type HatId = (typeof HATS)[number];
export type TrailId = (typeof TRAILS)[number];

export type Outfit = { readonly kind: 'hat'; readonly id: HatId } | { readonly kind: 'trail'; readonly id: TrailId };

/** Ordre connu de déblocage : nombre de pétales requis (croissant). Les tenues ne changent jamais la physique. */
export const OUTFITS: ReadonlyArray<Outfit & { readonly need: number }> = [
  { kind: 'hat', id: 'leaf', need: 1 },
  { kind: 'hat', id: 'acorn', need: 3 },
  { kind: 'trail', id: 'sparkle', need: 5 },
  { kind: 'hat', id: 'mush', need: 7 },
  { kind: 'trail', id: 'leaf', need: 9 },
  { kind: 'hat', id: 'flowers', need: 11 },
  { kind: 'trail', id: 'bubble', need: 13 },
  { kind: 'hat', id: 'straw', need: 15 },
  { kind: 'trail', id: 'rainbow', need: 17 },
  { kind: 'hat', id: 'wizard', need: 20 },
  // Friche : la traînée des herbes folles demande les 5 pétales de la Friche en plus des 20
  { kind: 'trail', id: 'wild', need: 25 },
];

export function needOf(kind: 'hat' | 'trail', id: string): number {
  return OUTFITS.find((o) => o.kind === kind && o.id === id)?.need ?? Number.POSITIVE_INFINITY;
}

export function isUnlocked(kind: 'hat' | 'trail', id: string, petals: number): boolean {
  return petals >= needOf(kind, id);
}

/** Tenues débloquées en passant de `before` à `after` pétales (pour fêter le déblocage). */
export function newlyUnlocked(before: number, after: number): Outfit[] {
  return OUTFITS.filter((o) => o.need > before && o.need <= after).map((o) => ({ kind: o.kind, id: o.id }) as Outfit);
}

// ---------------------------------------------------------------- sauvegarde (dans les options)

export interface Collection {
  /** ids des pétales ramassés, triés, sans doublon */
  petals: number[];
  hat: HatId | null;
  trail: TrailId | null;
}

/**
 * Lecture tolérante des champs facultatifs `petals`, `hat`, `trail` des options (absents des anciennes
 * sauvegardes : migration douce). Un id inconnu est retiré ; une tenue verrouillée est déséquipée.
 */
export function parseCollection(o: Record<string, unknown>): Collection {
  const petals = Array.isArray(o.petals)
    ? [
        ...new Set(
          o.petals.filter(
            (v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < PETAL_COUNT,
          ),
        ),
      ].sort((a, b) => a - b)
    : [];
  const n = petals.length;
  const hat =
    (HATS as readonly unknown[]).includes(o.hat) && isUnlocked('hat', o.hat as string, n) ? (o.hat as HatId) : null;
  const trail =
    (TRAILS as readonly unknown[]).includes(o.trail) && isUnlocked('trail', o.trail as string, n)
      ? (o.trail as TrailId)
      : null;
  return { petals, hat, trail };
}
