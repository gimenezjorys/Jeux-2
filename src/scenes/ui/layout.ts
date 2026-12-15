/**
 * Mise en page du HUD par ancres (GDD 11, tableau « HUD selon l'orientation »). PUR : px CSS.
 * Rien d'utile dans les 8 % du bord ; zones tactiles ≥ 48 px CSS.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HudLayout {
  portrait: boolean;
  cssW: number;
  cssH: number;
  /** zone utile (8 % de marge) */
  safe: Rect;
  track: Rect;
  spores: Rect;
  /** distance et rebonds en vol (à la place des spores) */
  flight: Rect;
  flaps: Rect;
  objectives: Rect[];
  shop: Rect;
  daily: Rect;
  pause: Rect;
  banner: Rect;
  /** panneau central (boutique, pause, biome terminé) */
  panel: Rect;
  /** taille d'une icône du HUD */
  icon: number;
}

export const TOUCH_MIN = 48;
export const BUTTON = 56;
export const EDGE = 0.08;

/**
 * Agrandissement de l'interface sur grand écran en paysage (ordinateur) : le HUD est pensé pour
 * un téléphone ; à 1280×720 il paraissait minuscule. Jamais en portrait, jamais sous 1.
 */
export function uiScale(cssW: number, cssH: number): number {
  if (cssH >= cssW) return 1;
  return Math.max(1, Math.min(1.3, cssW / 1000, cssH / 600));
}

export function hudLayout(cssW: number, cssH: number): HudLayout {
  const portrait = cssH > cssW;
  const mx = Math.round(cssW * EDGE);
  const my = Math.round(cssH * EDGE);
  const safe = { x: mx, y: my, w: cssW - 2 * mx, h: cssH - 2 * my };
  const gap = 10;
  const icon = 28;
  const track = { x: safe.x, y: safe.y, w: safe.w, h: 34 };
  const below = track.y + track.h + gap;
  const rowH = 44;
  const bottomY = safe.y + safe.h - BUTTON;
  let spores: Rect;
  let flaps: Rect;
  let objectives: Rect[];
  let shop: Rect;
  let daily: Rect;
  let pause: Rect;
  if (!portrait) {
    spores = { x: safe.x, y: below, w: 160, h: rowH };
    objectives = [0, 1, 2].map((i) => ({ x: safe.x + safe.w - 104, y: below + i * (rowH + 4), w: 104, h: rowH }));
    flaps = { x: safe.x, y: bottomY, w: Math.min(260, safe.w / 3), h: BUTTON };
    const right = safe.x + safe.w;
    pause = { x: right - BUTTON, y: bottomY, w: BUTTON, h: BUTTON };
    daily = { x: pause.x - gap - BUTTON, y: bottomY, w: BUTTON, h: BUTTON };
    shop = { x: daily.x - gap - BUTTON, y: bottomY, w: BUTTON, h: BUTTON };
  } else {
    spores = { x: safe.x, y: below, w: Math.min(110, safe.w * 0.3), h: rowH };
    const ow = Math.min(76, (safe.w - spores.w - gap) / 3);
    objectives = [0, 1, 2].map((i) => ({ x: safe.x + safe.w - (3 - i) * ow, y: below, w: ow, h: rowH }));
    shop = { x: safe.x, y: bottomY, w: BUTTON, h: BUTTON };
    pause = { x: safe.x + safe.w - BUTTON, y: bottomY, w: BUTTON, h: BUTTON };
    daily = { x: pause.x - gap - BUTTON, y: bottomY, w: BUTTON, h: BUTTON };
    const fx = shop.x + BUTTON + gap;
    flaps = { x: fx, y: bottomY, w: daily.x - gap - fx, h: BUTTON };
  }
  const flight = { x: safe.x, y: below, w: Math.min(220, safe.w * 0.6), h: rowH };
  const bw = Math.min(460, safe.w);
  const bh = 116;
  const banner = { x: (cssW - bw) / 2, y: portrait ? cssH * 0.3 : cssH * 0.26, w: bw, h: bh };
  const pw = Math.min(portrait ? 400 : 640, safe.w);
  const ph = Math.min(portrait ? 460 : 440, cssH - 2 * Math.max(my, 12));
  const panel = { x: (cssW - pw) / 2, y: (cssH - ph) / 2, w: pw, h: ph };
  return {
    portrait,
    cssW,
    cssH,
    safe,
    track,
    spores,
    flight,
    flaps,
    objectives,
    shop,
    daily,
    pause,
    banner,
    panel,
    icon,
  };
}

export function inside(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
