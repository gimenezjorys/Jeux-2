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
  /** M59 (16/12) : 6,5 avant */
  flapVy: 8,
  /** livraison 3 : plongeon, vitesse de descente au niveau n = diveV0 + diveVPerLevel × n (10 ; 12,5 ; 15 m/s) */
  diveV0: 7.5,
  diveVPerLevel: 2.5,
  /** pas de plongeon si un contact arrive avant (fenêtre du parfait + « bon ») + cette marge : les touchers de rythme restent des touchers de rythme */
  diveGuard: 0.05,
  perfectWindow: 0.1,
  /** vague 4 (16/12/2026) : 0,02 avant. Ressort et Chapeau large, affaiblis en vague 4, sont revenus à 1 et 0,03
   * (revue : +1 à +3 % de temps gagné seulement, pour 54 % des spores) */
  /** 16/12 (Tempo/Chapeau) : 0,01 avant */
  perfectWindowPerTempo: 0.015,
  /** 16/12 : Tempo renforce aussi chaque parfait : + gain de sortie et + relèvement du plafond par cran, par niveau */
  tempoPerfectGain: 0.05,
  tempoCapPerStreak: 0.5,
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
  /** M59 (16/12) : chaque cran de la série relève le plafond de vx (au plus perfectStreakCap crans) */
  perfectCapPerStreak: 2,
  /** M59 (16/12) : Foulée, + plafond de vx (et de vent) par niveau */
  strideStep: 1.5,
  springPerLevel: 1,
  /** 16/12 (Tempo/Chapeau) : 0,03 avant */
  wideCapPerLevel: 0.06,
  mergeReach: 2.0,
  plantMin: 6,
  relayBefore: 3,
  /** 60 avant la livraison 1 (biomes ×2) */
  maxMushrooms: 100,
  /** livraison 1 : coefficient des gains d'un lancer (distance, rebonds, ciel, objectifs ; pas la porte) */
  gainK: 0.55,
  lilyR: 1.4,
  lilyVmin: -3,
  /** livraison 2, Marais : seconde moitié, un rebond PARFAIT sur un nénuphar le fait fleurir (vMin −3 → +2) */
  lilyBloomV: 5,
  bubbleR: 1.5,
  windY: 6,
  windA: 2,
  /** livraison 2, Crêtes : vitesse verticale donnée par un courant ascendant (13 m/s : de 1,5 m à ~6,8 m, dans le vent) */
  updraftV: 13,
  vaultE: 0.3,
  aimAssistLaunches: 3,
  aimAssistMargin: 0.15,
  fusionGuaranteeLaunch: 3,
  doorBonus: 200,
  /** ciel habité (GDD 17.1 point 3) : arcs de bouffées et spores dorées, ramassés une fois par lancer, sans effet sur la physique */
  skyPuffR: 0.6,
  skyGoldR: 0.6,
  /** 16/12 (retour joueur) : un arc allumé par un parfait n'est plus ramassé d'office ; son rayon de ramassage grandit de tant */
  skyMagnetR: 0.8,
  /** acte 2 Hiver (ETUDE_HIVER.md, M62 R1) : sur un chapeau gelé sans parfait, rebond ×iceRest, glisse ×iceSlide
   * (au lieu de restT), plafond relevé à vxMax × iceCapK ; un parfait (fenêtre × iceWindowK) le dégèle pour de bon */
  iceRest: 0.55,
  /** Patins (M62, gagnés au 1er Printemps) : rebond vertical sur la glace */
  iceRestPatins: 0.7,
  iceSlide: 1.08,
  iceCapK: 1.15,
  iceWindowK: 0.8,
  /** M62 : ce nombre de parfaits sur la glace d'affilée fait fondre aussi les gelés voisins */
  iceComboN: 3,
  /** portée de cette onde de dégel, bord à bord (m) */
  iceComboReach: 1.5,
  skyPuffValue: 1,
  skyGoldValue: 25,
  /** un arc part d'un chapeau à au moins cette distance devant le lance-pierre */
  skyArcFrom: 2,
  skyArcMinDx: 4,
  /** au plus un arc tous les skyArcGap m (départs), pour borner le gain des bouffées */
  skyArcGap: 18,
  /** chance (‰) qu'un chapeau porte un arc vers son voisin */
  skyArcPermille: 500,
  skyArcMin: 6,
  skyArcMax: 10,
  /** 16/12 : bouffées offertes quand un arc est pris en entier (l'arc compte double environ) */
  skyArcBonus: 8,
  skyGoldFirst: 45,
  /** 2 × écart − variation ≥ 100 : jamais 3 dorées dans 100 m */
  skyGoldEvery: 58,
  skyGoldJitter: 15,
  /** goutte de rosée : gagnée tous les N parfaits de suite (1 au plus), sauve la série au prochain raté */
  dewEvery: 4,
  maxTicks: 120 * 120,
} as const;

export type Tuning = typeof TUNING;
