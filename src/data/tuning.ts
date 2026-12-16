/** Valeurs physiques (GDD 4.1, v1.2b). Toute modification impose SIM_VERSION + 1. */
export const TUNING = {
  g: 16,
  seedR: 0.35,
  startY: 1.5,
  vMax: 18,
  powerMin: 0.3,
  angleMin: 20,
  angleMax: 70,
  vxMax: 9,
  vxMin: 5,
  vxWind: 10,
  vOutCap: 30,
  restN: 0.85,
  restT: 0.97,
  phiMax: 30,
  flapVy: 6.5,
  perfectWindow: 0.1,
  /** vague 4 (16/12/2026) : 0,02 avant ; Ressort 1 et Chapeau large 0,03 avant (équilibrage) */
  perfectWindowPerTempo: 0.01,
  perfectGain: 1.15,
  /** palier « bon » : un toucher manqué de peu (avant la fenêtre, ou juste après le contact) garde la série sans l'augmenter */
  goodWindow: 0.08,
  /** série de parfaits : + gain normal par cran au-delà du 1er parfait, crans comptés au plus */
  perfectStreakStep: 0.05,
  perfectStreakCap: 4,
  /** un parfait pousse aussi vers l'avant : vx de sortie au moins perfectVxMin + perfectVxPerStreak × cran (borné par vxMax) */
  perfectVxMin: 6.5,
  perfectVxPerStreak: 0.25,
  /** la poussée ne vaut qu'au centre et à l'avant du chapeau (décalage ≥ cette valeur) : l'arrière renvoie toujours haut */
  perfectVxFrom: -0.3,
  springPerLevel: 0.5,
  wideCapPerLevel: 0.01,
  mergeReach: 2.0,
  plantMin: 6,
  relayBefore: 3,
  maxMushrooms: 60,
  lilyR: 1.4,
  lilyVmin: -3,
  bubbleR: 1.5,
  windY: 6,
  windA: 2,
  vaultE: 0.3,
  aimAssistLaunches: 3,
  aimAssistMargin: 0.15,
  fusionGuaranteeLaunch: 3,
  doorBonus: 200,
  maxTicks: 120 * 120,
} as const;

export type Tuning = typeof TUNING;
