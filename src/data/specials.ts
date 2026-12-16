import type { BiomeId } from '../core/types';
import { BIOMES, tile } from './biomes';

/**
 * Champignons spéciaux (GDD 17.1 point 4, vague 4) : fournis par le jeu à des places FIXES,
 * les mêmes pour tous (le lancer du jour les a aussi). Ils ne fusionnent pas ; rien ne pousse près d'eux.
 * Toute valeur changée ici impose SIM_VERSION + 1 et la même valeur dans tools/sim_equilibrage.py (clés SPEC_).
 */
export type SpecialKind = 'daisy' | 'shelf' | 'dandelion';

export interface SpecialSpec {
  readonly kind: SpecialKind;
  readonly x: number;
}

export const SPECIAL_TUNING = {
  /** marguerite trampoline : disque (centre à h, rayon r) ; sortie fixe (vitesse, angle en degrés) */
  daisyR: 1.1,
  daisyH: 1.4,
  daisyV: 12.5,
  daisyA: 45,
  daisyPerfectV: 14,
  daisyPerfectA: 40,
  /** polypore incliné sur souche : surface penchée de `shelfPhi` vers l'avant */
  shelfR: 1.2,
  shelfH: 1.9,
  shelfPhi: 25,
  /** réflexion × gain ; un parfait × gain × gainPerfect */
  shelfGain: 1.1,
  shelfPerfectGain: 1.1,
  /** sortie bornée entre ces angles (vers le haut, jamais vers l'arrière) */
  shelfAMin: 20,
  shelfAMax: 70,
  shelfVMin: 9,
  /** vitesse horizontale de sortie au plus */
  shelfVxMax: 9,
  /**
   * dessus de la souche du polypore (retour joueur du 16/12 : la graine passait au travers) : disque à `stumpDx` du
   * polypore, centre à `stumpH`, rayon `stumpR` ; même rebond que le polypore, sur une surface plate
   */
  stumpDx: -1.94,
  stumpH: 2.36,
  stumpR: 0.9,
  /** pissenlit : tête (centre à y, rayon r) ; vitesse FIXÉE (v, angle) pendant `dandelionTicks` pas */
  dandelionY: 4.2,
  dandelionR: 1.0,
  dandelionV: 12,
  dandelionA: 15,
  dandelionTicks: 180,
  /** rien ne pousse à moins de `clear` m du bord d'un spécial (bord d'un chapeau de palier 1 compris) */
  clear: 1.5,
  clearCapR: 1.2,
} as const;

/**
 * Places fixes par biome (m). La première marguerite du Pré est tôt, sur la trajectoire la plus courante.
 * Équilibrage (16/12/2026, 120 parties) : chaque spécial de plus raccourcit la partie d'environ 1 min,
 * d'où 1 marguerite + 1 polypore par biome et des sorties plus douces que l'étude (15 → 12,5 m/s, 16 → 12 m/s).
 */
export const SPECIALS: Readonly<Record<BiomeId, ReadonlyArray<SpecialSpec>>> = {
  1: [
    { kind: 'daisy', x: 28 },
    { kind: 'shelf', x: 160 },
    { kind: 'dandelion', x: 200 },
  ],
  2: [
    { kind: 'daisy', x: 26 }, // sur l'herbe avant la 1re mare (27-35 m) : la mare garde ses nénuphars
    { kind: 'shelf', x: 200 },
  ],
  3: [
    { kind: 'daisy', x: 35 },
    { kind: 'shelf', x: 200 },
  ],
  4: [
    { kind: 'daisy', x: 33 },
    { kind: 'shelf', x: 175 },
  ],
};

/**
 * Livraison 2, variante du Pré : dans la seconde moitié, le pissenlit répété (435 m) est remplacé par une chaîne de
 * trois, espacés de la distance d'une poussée suivie de la chute jusqu'à la hauteur de la tête (≈ 26 m), tous après
 * le 3e relais (352,5 m). Ajoutés APRÈS le tuilage : les indices des spéciaux répétés ne bougent pas.
 */
export const DANDELION_CHAIN: Readonly<Record<BiomeId, ReadonlyArray<number>>> = {
  1: [364, 390, 416],
  2: [],
  3: [],
  4: [],
};

/** Livraison 1 : les places d'origine, répétées comme la disposition du biome (biomes.ts, tiled), coupées à L − 10. */
const TILED: Partial<Record<BiomeId, ReadonlyArray<SpecialSpec>>> = {};

export function specialsOf(id: BiomeId): ReadonlyArray<SpecialSpec> {
  const b = BIOMES[id];
  if (!b) return SPECIALS[id] ?? [];
  TILED[id] ??= [
    ...tile(SPECIALS[id], b.gainLength, b.length, (s, dx) => ({ kind: s.kind, x: s.x + dx })).filter(
      (s) => s.x < b.length - 10 && !(s.kind === 'dandelion' && s.x >= b.gainLength),
    ),
    ...(DANDELION_CHAIN[id] ?? []).map((x) => ({ kind: 'dandelion' as const, x })),
  ];
  return TILED[id];
}

export function specialRadius(kind: SpecialKind): number {
  const S = SPECIAL_TUNING;
  return kind === 'daisy' ? S.daisyR : kind === 'shelf' ? S.shelfR : S.dandelionR;
}

/**
 * Zones où rien ne pousse [début, fin] (m), triées ; deux zones qui se chevauchent sont fusionnées (livraison 2 : le
 * pissenlit de 390 m touche celle du polypore de 395 m), sinon un champignon repoussé hors de l'une tomberait dans l'autre.
 */
export function keepOutOf(id: BiomeId): Array<readonly [number, number]> {
  const S = SPECIAL_TUNING;
  const zs = specialsOf(id)
    .map((s) => {
      const k = specialRadius(s.kind) + S.clear + S.clearCapR;
      return [s.x - k, s.x + k] as [number, number];
    })
    .sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const z of zs) {
    const last = out[out.length - 1];
    if (last && z[0] <= last[1]) last[1] = Math.max(last[1], z[1]);
    else out.push([z[0], z[1]]);
  }
  return out;
}
