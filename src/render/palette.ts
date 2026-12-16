/** Palette du style B « contours épais » (DIRECTION_ARTISTIQUE.md §4-5), Pré de jour. */
export const PAL = {
  outline: 0x2b1b3a,
  skyTop: 0x4fc3f7,
  skyBottom: 0xd4f4ff,
  hillFar: 0x9be36b,
  hillNear: 0x5cc44a,
  grass: 0x3fae3c,
  grassLight: 0x8fe05a,
  soil: 0x9a5f2e,
  soilDark: 0x6e4422,
  soilLight: 0xb7773d,
  accent: 0xffd23f,
  sun: 0xfff3a0,
  /** paliers 1 à 4 */
  tiers: [0xff4d4d, 0xff9a2e, 0xffd23f, 0xff5fa2] as const,
  wild: 0xf2e6d2,
  stem: 0xfff3dc,
  dot: 0xfffaf0,
  lily: 0x5fc46a,
  seed: 0xf4a742,
  seedLeaf: 0x5fbf4a,
  eye: 0xffffff,
  bubble: 0xfff07a,
  aim: 0xffffff,
  aimHit: 0xffe14d,
  wood: 0x8a5a2e,
  woodLight: 0xb07a45,
  elastic: 0x7a2e2e,
  spore: 0xfff3a0,
  dust: 0xd9b98a,
  air: 0xffffff,
  gold: 0xffd23f,
  puff: 0xf3ece2,
  /** goutte de rosée (GDD 17.1 point 3) */
  dew: 0x7fd3ff,
  dewDeep: 0x2f8fd6,
  flowers: [0xffffff, 0xff9ad5, 0xfff27a, 0xb28cff] as const,
} as const;

/** Couleurs propres à un biome (ciel, sol, teinte des collines illustrées). */
export interface Theme {
  skyTop: number;
  skyBottom: number;
  sun: number;
  hillFar: number;
  hillNear: number;
  /** teinte multipliée sur les collines illustrées (0xffffff = aucune) */
  tintFar: number;
  tintNear: number;
  /** teinte de la couche proche illustrée du biome (la recule derrière le jeu) */
  artNear?: number;
  grass: number;
  grassLight: number;
  soil: number;
  soilDark: number;
  soilLight: number;
  /** décor du sol : fleurs (Pré) ou roseaux (Marais) */
  deco: 'flowers' | 'reeds' | 'crystals';
  /** voile de brume à l'horizon (0 = aucun) */
  mist: number;
  /** nuages dans le ciel */
  clouds: boolean;
}

export const THEMES: Readonly<Record<1 | 2 | 3 | 4, Theme>> = {
  1: {
    skyTop: PAL.skyTop,
    skyBottom: PAL.skyBottom,
    sun: PAL.sun,
    hillFar: PAL.hillFar,
    hillNear: PAL.hillNear,
    tintFar: 0xffffff,
    tintNear: 0xffffff,
    grass: PAL.grass,
    grassLight: PAL.grassLight,
    soil: PAL.soil,
    soilDark: PAL.soilDark,
    soilLight: PAL.soilLight,
    deco: 'flowers',
    mist: 0,
    clouds: true,
  },
  // Marais : ciel turquoise doux, collines bleu-vert, herbe olive, terre de vase
  2: {
    skyTop: 0x3fb7c9,
    skyBottom: 0xd9f7e8,
    sun: 0xfff6c2,
    hillFar: 0x7fcfb0,
    hillNear: 0x3fa88a,
    tintFar: 0x86c4e8,
    tintNear: 0x7fb8a8,
    artNear: 0xc4e4d4,
    grass: 0x4c9a3a,
    grassLight: 0x9ccf5a,
    soil: 0x6e5a3a,
    soilDark: 0x4a3c26,
    soilLight: 0x8c7650,
    deco: 'reeds',
    mist: 0.5,
    clouds: true,
  },
  3: {
    skyTop: 0x6fa8ff,
    skyBottom: 0xf3e6ff,
    sun: 0xfff3a0,
    hillFar: 0xb8b8d8,
    hillNear: 0x8f9ac0,
    tintFar: 0xb8c4f0,
    tintNear: 0xa0b4d8,
    artNear: 0xd4dcf0,
    grass: 0x6aa84a,
    grassLight: 0xb0dc7a,
    soil: 0x8a7a6a,
    soilDark: 0x5e5248,
    soilLight: 0xa89888,
    deco: 'flowers',
    mist: 0.25,
    clouds: true,
  },
  4: {
    skyTop: 0x120c24,
    skyBottom: 0x2e2450,
    sun: 0x2e2450,
    hillFar: 0x3a2e5e,
    hillNear: 0x2e2450,
    tintFar: 0x5a4c90,
    tintNear: 0x6a5aa0,
    artNear: 0x9c90c0,
    grass: 0x3e8a6a,
    grassLight: 0x7ad0a0,
    soil: 0x4e3e5a,
    soilDark: 0x33283e,
    soilLight: 0x6e5c7e,
    deco: 'crystals',
    mist: 0,
    clouds: false,
  },
};

/** Roche et cristaux de la Grotte, vent des Crêtes. */
/** Acte 2 : le Pré d'hiver (ciel pâle, collines bleutées, herbe sous la neige). */
export const WINTER_THEME: Theme = {
  ...THEMES[1],
  skyTop: 0x9fcdf0,
  skyBottom: 0xeaf5ff,
  sun: 0xfff3d6,
  tintFar: 0xcfe2ff,
  tintNear: 0xdcebff,
  grass: 0xe8f3fa,
  grassLight: 0xffffff,
};

/** Hiver des autres biomes : leurs couleurs, refroidies (ciel plus pâle, collines givrées, herbe enneigée). */
export function winterTheme(id: 1 | 2 | 3 | 4): Theme {
  if (id === 1) return WINTER_THEME;
  const T = THEMES[id];
  return {
    ...T,
    skyTop: id === 4 ? T.skyTop : 0xa9cdee,
    skyBottom: id === 4 ? T.skyBottom : 0xe6f2ff,
    tintFar: 0xd6e6ff,
    tintNear: 0xe0ecff,
    artNear: 0xe0ecff,
    grass: 0xe8f3fa,
    grassLight: 0xffffff,
  };
}

export const CAVE = { rock: 0x5e4a86, rockLight: 0x8a74b8, crystal: 0x9ff0ff, crystal2: 0xd2a8ff } as const;
export const WIND = { line: 0xffffff, band: 0xffffff } as const;

/** Eau des mares (Marais). */
export const WATER = { deep: 0x3a9bd0, top: 0x7fd8f0, shine: 0xe8fbff, reed: 0x6e8a32, cattail: 0x7a4a26 } as const;
/** Mare gelée de l'acte 2 : glace claire, fissures blanches, roseaux givrés. */
export const ICE_POND = { deep: 0x9cc8ea, top: 0xe4f3ff, shine: 0xffffff, reed: 0x8aa48a, cattail: 0x8a6a56 } as const;

/** Mélange linéaire de deux couleurs 0xRRGGBB (u de 0 à 1). */
export function mix(a: number, b: number, u: number): number {
  const k = Math.max(0, Math.min(1, u));
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k;
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k;
  const bl = (a & 255) + ((b & 255) - (a & 255)) * k;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

/** Petit bruit déterministe 0..1 pour placer fleurs et touffes. */
export function hash01(n: number): number {
  let h = (n * 374761393) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
