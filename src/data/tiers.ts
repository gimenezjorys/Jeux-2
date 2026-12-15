/** 4 paliers (GDD 5.2). */
export const TIERS = [
  { tier: 1, minMass: 1, r: 1.2, h: 1.0, vMin: 13 },
  { tier: 2, minMass: 2, r: 1.6, h: 1.4, vMin: 14.5 },
  { tier: 3, minMass: 3, r: 2.0, h: 1.8, vMin: 16 },
  { tier: 4, minMass: 5, r: 2.5, h: 2.2, vMin: 17.5 },
] as const;
export const MAX_MASS = 5;
