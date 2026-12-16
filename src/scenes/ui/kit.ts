/** Kit d'interface M35 (ChatGPT image, même licence que M16) : pièces étirables en 3 ou 9 tranches. */
export type KitKey = 'panel' | 'square' | 'row' | 'pill' | 'rail' | 'btnGreen' | 'btnYellow' | 'btnBlue' | 'ribbon';

/**
 * Tranches en px de texture ; t = b = 0 : 3 tranches, la hauteur suit le rectangle.
 * 9 tranches : `ref` px de texture mesurent `css` px à l'écran (les coins décorés sont plus grands que le bois).
 */
export interface KitSlice {
  l: number;
  r: number;
  t: number;
  b: number;
  css: number;
  ref: number;
}

export const KIT: Readonly<Record<KitKey, KitSlice>> = {
  panel: { l: 230, r: 230, t: 170, b: 170, css: 35, ref: 130 },
  square: { l: 48, r: 48, t: 48, b: 48, css: 18, ref: 48 },
  row: { l: 110, r: 110, t: 0, b: 0, css: 0, ref: 0 },
  pill: { l: 50, r: 50, t: 0, b: 0, css: 0, ref: 0 },
  rail: { l: 100, r: 100, t: 0, b: 0, css: 0, ref: 0 },
  btnGreen: { l: 55, r: 55, t: 0, b: 0, css: 0, ref: 0 },
  btnYellow: { l: 55, r: 55, t: 0, b: 0, css: 0, ref: 0 },
  btnBlue: { l: 55, r: 55, t: 0, b: 0, css: 0, ref: 0 },
  // ruban des titres : queues et feuilles aux bouts, bande centrale étirée
  ribbon: { l: 120, r: 120, t: 0, b: 0, css: 0, ref: 0 },
};

/** Fichiers chargés : pièces étirables + images simples (spore, interrupteurs, bouton du curseur, croix). */
export const KIT_FILES = [
  ...(Object.keys(KIT) as KitKey[]),
  'spore',
  'spores',
  'toggleOn',
  'toggleOff',
  'knob',
  'close',
] as const;
