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
  flowers: [0xffffff, 0xff9ad5, 0xfff27a, 0xb28cff] as const,
} as const;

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
