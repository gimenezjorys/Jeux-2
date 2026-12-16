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
    // trois pastilles égales, séparées (elles se touchaient), calées à droite
    const og = 6;
    const ow = Math.min(84, (safe.w - spores.w - gap - 2 * og) / 3);
    objectives = [0, 1, 2].map((i) => ({
      x: safe.x + safe.w - (3 - i) * ow - (2 - i) * og,
      y: below,
      w: ow,
      h: rowH,
    }));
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

/** Panneau Pause (PUR, px CSS). Lignes : musique, sons, langue, effets, code, effacer. */
export interface PauseLayout {
  panel: Rect;
  /** centre du titre */
  titleY: number;
  /** bande du titre (ruban) */
  title: Rect;
  /** une bande par ligne, dans l'ordre ; une confirmation ajoute une ligne de texte en haut de sa bande */
  rows: Rect[];
  /** ligne d'alerte « le navigateur ne garde rien », ou null */
  warn: Rect | null;
  resume: Rect;
  cols: 1 | 2;
  /** écran bas : Reprendre monte dans l'en-tête, à droite du titre */
  compact: boolean;
  /** ligne « tout reste sur cet appareil » au-dessus de Reprendre, s'il y a la place (sinon null) */
  privacy: Rect | null;
  /** écran bas : bouton 🔒 « Tes données » à gauche du titre (la ligne n'a pas la place) ; sinon null */
  lock: Rect | null;
}

/** Hauteur d'un bouton de ligne (zone tactile) ; son relief déborde de 4 px dessous. */
export const PAUSE_BTN = 48;
/** Ligne de texte d'une confirmation, au-dessus de ses boutons. */
export const PAUSE_NOTE = 22;
/** Marge verticale d'un panneau : le bois du kit déborde de 12 px au-dessus du crème. */
export const PANEL_MV = 14;

/** hauteur de la ligne « tout reste sur cet appareil » de la Pause */
export const PRIVACY_H = 26;

export function pauseLayout(
  cssW: number,
  cssH: number,
  portrait: boolean,
  opts: { codeConfirm: boolean; eraseConfirm: boolean; warn: boolean },
): PauseLayout {
  const m = 10;
  const mv = PANEL_MV;
  const pad = 18;
  const cols: 1 | 2 = portrait ? 1 : 2;
  const w = Math.min(cols === 1 ? 420 : 760, cssW - 2 * m);
  const extra = [0, 0, 0, 0, opts.codeConfirm ? PAUSE_NOTE : 0, opts.eraseConfirm ? PAUSE_NOTE : 0];
  const warnH = opts.warn ? PAUSE_NOTE + 4 : 0;
  // colonne A : musique, sons, langue (+ alerte) ; colonne B : effets, code, effacer
  const colOf = (i: number) => (cols === 1 ? 0 : i < 3 ? 0 : 1);
  const extraOf = (c: number) => extra.reduce((s, e, i) => s + (colOf(i) === c ? e : 0), 0) + (c === 0 ? warnH : 0);
  const perCol = cols === 1 ? 6 : 3;
  const maxExtra = Math.max(extraOf(0), extraOf(1));
  // écran bas (téléphone en paysage) : décidé sur le pire cas (confirmations + alerte) pour que
  // Reprendre ne saute pas d'un endroit à l'autre quand une confirmation s'ouvre
  const worst = cols === 1 ? 3 * PAUSE_NOTE + 4 : 2 * PAUSE_NOTE;
  const compact = 52 + perCol * 56 + worst + 76 > cssH - 2 * mv;
  const head = compact ? 56 : 52;
  const foot = compact ? 8 : 10 + 52 + 14;
  // ligne sur les données (charte : rien ne quitte l'appareil), seulement si elle tient sans serrer le reste
  const noteH = !compact && head + perCol * 56 + worst + foot + PRIVACY_H <= cssH - 2 * mv ? PRIVACY_H : 0;
  // pas des lignes : 60 (bouton + relief + vrai espace), serré jusqu'à 56 si la hauteur manque
  const pitch = Math.max(56, Math.min(60, Math.floor((cssH - 2 * mv - head - foot - noteH - maxExtra) / perCol)));
  const h = head + perCol * pitch + maxExtra + noteH + foot;
  const P = { x: (cssW - w) / 2, y: Math.max(mv, (cssH - h) / 2), w, h: Math.min(h, cssH - 2 * mv) };
  const colW = (w - 2 * pad - (cols - 1) * 24) / cols;
  const yc = [P.y + head, P.y + head];
  const rows: Rect[] = [];
  let warn: Rect | null = null;
  for (let i = 0; i < 6; i++) {
    const c = colOf(i);
    const x = P.x + pad + c * (colW + 24);
    const rh = pitch + extra[i];
    rows.push({ x, y: yc[c], w: colW, h: rh });
    yc[c] += rh;
    // en une colonne, l'alerte va juste avant le code ; en deux, sous la langue
    if (opts.warn && ((cols === 1 && i === 3) || (cols === 2 && i === 2))) {
      warn = { x, y: yc[c], w: colW, h: PAUSE_NOTE };
      yc[c] += warnH;
    }
  }
  let resume: Rect;
  let title: Rect;
  let privacy: Rect | null = null;
  let lock: Rect | null = null;
  if (compact) {
    const rw = Math.min(200, colW);
    resume = { x: P.x + w - pad - rw, y: P.y + 2, w: rw, h: 48 };
    lock = { x: P.x + pad, y: P.y + 2, w: 48, h: 48 };
    title = { x: lock.x + 56, y: P.y, w: resume.x - 12 - (lock.x + 56), h: 50 };
  } else {
    const rw = Math.min(240, w - 2 * pad);
    const bottom = Math.max(yc[0], yc[1]);
    if (noteH) privacy = { x: P.x + pad, y: bottom + 2, w: w - 2 * pad, h: noteH - 4 };
    const ry = Math.min(bottom + noteH + 10, P.y + P.h - 14 - 52);
    resume = { x: P.x + (w - rw) / 2, y: ry, w: rw, h: 52 };
    title = { x: P.x + pad, y: P.y, w: w - 2 * pad, h: 52 };
  }
  return { panel: P, titleY: title.y + title.h / 2, title, rows, warn, resume, cols, compact, privacy, lock };
}
