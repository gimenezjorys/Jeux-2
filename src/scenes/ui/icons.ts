import Phaser from 'phaser';
import type { UpgradeId } from '../../core/types';
import type { ObjectiveType } from '../../data/objectives';
import { PAL } from '../../render/palette';

/** Icônes du HUD dessinées par code (aucun texte). Coordonnées en px du jeu ; `s` = taille de l'icône. */
type G = Phaser.GameObjects.Graphics;

const O = PAL.outline;

/** Icônes illustrées (M16, public/assets/ui) ; à défaut, les icônes dessinées ici. */
export const UI_IMGS = [
  'flaps',
  'wideCap',
  'tempo',
  'spring',
  'spore',
  'seed',
  'pause',
  'shop',
  'daily',
  'star',
  'flag',
  'bounces',
  'play',
  'close',
] as const;
export type UiImg = (typeof UI_IMGS)[number];

function poly(g: G, pts: number[], fill: number, lw: number, alpha = 1): void {
  const p: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < pts.length; i += 2) p.push(new Phaser.Math.Vector2(pts[i], pts[i + 1]));
  g.fillStyle(fill, alpha).fillPoints(p, true);
  if (lw > 0) g.lineStyle(lw, O, alpha).strokePoints(p, true);
}

export function spore(g: G, x: number, y: number, s: number): void {
  const r = s * 0.22;
  const lw = Math.max(1.5, s * 0.07);
  for (const [dx, dy, k] of [
    [-0.18, 0.1, 1],
    [0.2, 0.12, 0.85],
    [0.02, -0.18, 0.95],
  ]) {
    g.fillStyle(PAL.accent).fillCircle(x + dx * s, y + dy * s, r * k);
    g.lineStyle(lw, O).strokeCircle(x + dx * s, y + dy * s, r * k);
  }
}

/** Feuille-aile (battement). `dim` : battement déjà utilisé. */
export function wing(g: G, x: number, y: number, s: number, dim = false): void {
  const lw = Math.max(1.5, s * 0.08);
  const c = dim ? 0xb9c9b0 : PAL.seedLeaf;
  const pts: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (i / 12);
    // feuille inclinée : la pointe remonte vers la droite
    pts.push(x - s * 0.45 + s * 0.9 * (i / 12), y + s * (0.2 - 0.3 * (i / 12)) - Math.sin(a) * s * 0.3);
  }
  for (let i = 12; i >= 0; i--) {
    const a = Math.PI * (i / 12);
    pts.push(x - s * 0.45 + s * 0.9 * (i / 12), y + s * (0.2 - 0.3 * (i / 12)) + Math.sin(a) * s * 0.12);
  }
  poly(g, pts, c, lw, dim ? 0.6 : 1);
  g.lineStyle(lw * 0.7, O, dim ? 0.4 : 0.8).lineBetween(x - s * 0.4, y + s * 0.12, x + s * 0.32, y - s * 0.12);
}

export function flag(g: G, x: number, y: number, s: number, color: number = PAL.tiers[0]): void {
  const lw = Math.max(1.5, s * 0.08);
  g.lineStyle(lw * 1.4, O).lineBetween(x - s * 0.25, y - s * 0.45, x - s * 0.25, y + s * 0.45);
  poly(g, [x - s * 0.22, y - s * 0.45, x + s * 0.38, y - s * 0.25, x - s * 0.22, y - s * 0.03], color, lw);
}

export function mushroom(g: G, x: number, y: number, s: number, color: number = PAL.tiers[0], dots = 1): void {
  const lw = Math.max(1.5, s * 0.08);
  g.fillStyle(PAL.stem).fillRect(x - s * 0.12, y - s * 0.05, s * 0.24, s * 0.45);
  g.lineStyle(lw, O).strokeRect(x - s * 0.12, y - s * 0.05, s * 0.24, s * 0.45);
  g.fillStyle(color)
    .slice(x, y, s * 0.42, Math.PI, 0, false)
    .fillPath();
  g.lineStyle(lw, O)
    .slice(x, y, s * 0.42, Math.PI, 0, false)
    .strokePath();
  for (let i = 0; i < dots; i++) {
    const dx = dots === 1 ? 0 : -0.2 + (0.4 * i) / (dots - 1);
    g.fillStyle(PAL.dot).fillCircle(x + dx * s, y - s * 0.2, s * 0.06);
  }
}

export function star(g: G, x: number, y: number, s: number, color: number = PAL.gold): void {
  const pts: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? s * 0.2 : s * 0.46;
    pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  poly(g, pts, color, Math.max(1.5, s * 0.07));
}

/** Rebonds : petite courbe en trois bonds. */
export function bounces(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(2, s * 0.1);
  g.lineStyle(lw, O);
  g.beginPath();
  const x0 = x - s * 0.45;
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    const k = Math.floor(u * 3);
    const f = u * 3 - k;
    const h = [0.75, 0.5, 0.3][Math.min(2, k)];
    const yy = y + s * 0.35 - Math.sin(Math.PI * f) * s * h;
    if (i === 0) g.moveTo(x0, yy);
    else g.lineTo(x0 + u * s * 0.9, yy);
  }
  g.strokePath();
  g.fillStyle(PAL.seed).fillCircle(x + s * 0.42, y + s * 0.3, s * 0.12);
  g.lineStyle(lw * 0.6, O).strokeCircle(x + s * 0.42, y + s * 0.3, s * 0.12);
}

export function bubble(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(1.5, s * 0.07);
  g.fillStyle(PAL.bubble, 0.7).fillCircle(x, y, s * 0.4);
  g.lineStyle(lw, O).strokeCircle(x, y, s * 0.4);
  g.fillStyle(0xffffff, 0.9).fillCircle(x - s * 0.13, y - s * 0.13, s * 0.09);
}

/** Palier : champignon avec une flèche montante. */
export function tierUp(g: G, x: number, y: number, s: number): void {
  mushroom(g, x - s * 0.08, y + s * 0.05, s * 0.85, PAL.tiers[2], 3);
  const lw = Math.max(2, s * 0.1);
  g.lineStyle(lw, O).lineBetween(x + s * 0.38, y + s * 0.35, x + s * 0.38, y - s * 0.4);
  poly(g, [x + s * 0.24, y - s * 0.22, x + s * 0.38, y - s * 0.45, x + s * 0.52, y - s * 0.22], PAL.gold, lw * 0.6);
}

export function objective(g: G, type: ObjectiveType, x: number, y: number, s: number): void {
  switch (type) {
    case 'distance':
      flag(g, x, y, s, PAL.gold);
      break;
    case 'bounces':
      bounces(g, x, y, s);
      break;
    case 'garden':
      mushroom(g, x, y + s * 0.05, s, PAL.tiers[0], 1);
      break;
    case 'perfects':
      star(g, x, y, s);
      break;
    case 'tier':
      tierUp(g, x, y, s);
      break;
    case 'bubbles':
      bubble(g, x, y, s);
      break;
    default:
      // nénuphars, vent, voûte : biomes 2 à 4 (non joués en J1)
      g.fillStyle(PAL.lily).fillCircle(x, y, s * 0.35);
      g.lineStyle(2, O).strokeCircle(x, y, s * 0.35);
  }
}

export function door(g: G, x: number, y: number, s: number, lit = false): void {
  const lw = Math.max(1.5, s * 0.08);
  g.fillStyle(PAL.wood).fillRoundedRect(x - s * 0.4, y - s * 0.45, s * 0.8, s * 0.9, s * 0.08);
  g.lineStyle(lw, O).strokeRoundedRect(x - s * 0.4, y - s * 0.45, s * 0.8, s * 0.9, s * 0.08);
  g.fillStyle(lit ? PAL.accent : O).fillRoundedRect(x - s * 0.17, y - s * 0.05, s * 0.34, s * 0.5, {
    tl: s * 0.15,
    tr: s * 0.15,
    bl: 0,
    br: 0,
  });
}

/** Lance-pierre (relais). */
export function sling(g: G, x: number, y: number, s: number, lit = true): void {
  const lw = Math.max(2.5, s * 0.14);
  const c = lit ? PAL.wood : 0xb8a58f;
  g.lineStyle(lw + 2, O).lineBetween(x, y + s * 0.45, x, y);
  g.lineBetween(x, y, x - s * 0.3, y - s * 0.4);
  g.lineBetween(x, y, x + s * 0.3, y - s * 0.4);
  g.lineStyle(lw - 1, c).lineBetween(x, y + s * 0.45, x, y);
  g.lineBetween(x, y, x - s * 0.3, y - s * 0.4);
  g.lineBetween(x, y, x + s * 0.3, y - s * 0.4);
}

export function seed(g: G, x: number, y: number, s: number): void {
  g.fillStyle(PAL.seed).fillCircle(x, y, s * 0.4);
  g.lineStyle(Math.max(1.5, s * 0.1), O).strokeCircle(x, y, s * 0.4);
  g.fillStyle(0xffffff).fillCircle(x + s * 0.12, y - s * 0.08, s * 0.12);
  g.fillStyle(O).fillCircle(x + s * 0.15, y - s * 0.08, s * 0.06);
}

export function lock(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(1.5, s * 0.1);
  g.lineStyle(lw, O).beginPath();
  g.arc(x, y - s * 0.05, s * 0.2, Math.PI, 0, false);
  g.strokePath();
  g.fillStyle(PAL.accent).fillRoundedRect(x - s * 0.3, y - s * 0.05, s * 0.6, s * 0.45, s * 0.06);
  g.lineStyle(lw, O).strokeRoundedRect(x - s * 0.3, y - s * 0.05, s * 0.6, s * 0.45, s * 0.06);
}

/** Lancer du jour : soleil levant, avec cadenas tant qu'il est fermé. */
export function daily(g: G, x: number, y: number, s: number, locked: boolean): void {
  const lw = Math.max(1.5, s * 0.07);
  g.lineStyle(lw, O);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i * Math.PI) / 6;
    g.lineBetween(
      x + Math.cos(a) * s * 0.3,
      y + Math.sin(a) * s * 0.3,
      x + Math.cos(a) * s * 0.44,
      y + Math.sin(a) * s * 0.44,
    );
  }
  g.fillStyle(PAL.sun)
    .slice(x, y, s * 0.24, Math.PI, 0, false)
    .fillPath();
  g.lineStyle(lw, O)
    .slice(x, y, s * 0.24, Math.PI, 0, false)
    .strokePath();
  g.lineStyle(lw * 1.3, O).lineBetween(x - s * 0.45, y, x + s * 0.45, y);
  if (locked) lock(g, x + s * 0.24, y + s * 0.18, s * 0.5);
}

export function pause(g: G, x: number, y: number, s: number): void {
  g.fillStyle(O).fillRoundedRect(x - s * 0.25, y - s * 0.3, s * 0.18, s * 0.6, s * 0.05);
  g.fillRoundedRect(x + s * 0.07, y - s * 0.3, s * 0.18, s * 0.6, s * 0.05);
}

/** Boutique : petit panier de spores. */
export function shop(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(1.5, s * 0.08);
  g.lineStyle(lw, O).beginPath();
  g.arc(x, y - s * 0.05, s * 0.25, Math.PI, 0, false);
  g.strokePath();
  poly(
    g,
    [x - s * 0.42, y - s * 0.05, x + s * 0.42, y - s * 0.05, x + s * 0.3, y + s * 0.4, x - s * 0.3, y + s * 0.4],
    PAL.woodLight,
    lw,
  );
  spore(g, x, y + s * 0.15, s * 0.55);
}

export function close(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(2.5, s * 0.14);
  g.lineStyle(lw, O).lineBetween(x - s * 0.25, y - s * 0.25, x + s * 0.25, y + s * 0.25);
  g.lineBetween(x + s * 0.25, y - s * 0.25, x - s * 0.25, y + s * 0.25);
}

export function play(g: G, x: number, y: number, s: number): void {
  poly(
    g,
    [x - s * 0.22, y - s * 0.32, x + s * 0.32, y, x - s * 0.22, y + s * 0.32],
    PAL.grassLight,
    Math.max(1.5, s * 0.08),
  );
}

/** Ressort en zigzag. */
function spring(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(2, s * 0.09);
  g.lineStyle(lw, O).beginPath();
  g.moveTo(x - s * 0.25, y + s * 0.38);
  for (let i = 0; i < 6; i++) g.lineTo(x + (i % 2 ? -0.25 : 0.25) * s, y + s * (0.26 - i * 0.12));
  g.lineTo(x, y - s * 0.38);
  g.strokePath();
  g.fillStyle(PAL.tiers[0]).fillRoundedRect(x - s * 0.32, y - s * 0.46, s * 0.64, s * 0.12, s * 0.04);
}

/** Tempo : métronome. */
function tempo(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(1.5, s * 0.08);
  poly(
    g,
    [x - s * 0.18, y - s * 0.42, x + s * 0.18, y - s * 0.42, x + s * 0.34, y + s * 0.42, x - s * 0.34, y + s * 0.42],
    PAL.woodLight,
    lw,
  );
  g.lineStyle(lw * 1.2, O).lineBetween(x, y + s * 0.3, x + s * 0.22, y - s * 0.35);
  g.fillStyle(PAL.gold).fillCircle(x + s * 0.13, y - s * 0.08, s * 0.08);
}

/** Chapeau large : un chapeau et deux flèches vers l'extérieur. */
function wideCap(g: G, x: number, y: number, s: number): void {
  mushroom(g, x, y + s * 0.1, s * 1.05, PAL.tiers[1], 2);
  const lw = Math.max(2, s * 0.08);
  g.lineStyle(lw, O).lineBetween(x - s * 0.5, y - s * 0.3, x - s * 0.25, y - s * 0.3);
  g.lineBetween(x + s * 0.25, y - s * 0.3, x + s * 0.5, y - s * 0.3);
  poly(g, [x - s * 0.5, y - s * 0.3, x - s * 0.4, y - s * 0.38, x - s * 0.4, y - s * 0.22], O, 0);
  poly(g, [x + s * 0.5, y - s * 0.3, x + s * 0.4, y - s * 0.38, x + s * 0.4, y - s * 0.22], O, 0);
}

export function upgrade(g: G, id: UpgradeId, x: number, y: number, s: number): void {
  if (id === 'flaps') wing(g, x, y, s);
  else if (id === 'wideCap') wideCap(g, x, y, s);
  else if (id === 'tempo') tempo(g, x, y, s);
  else spring(g, x, y, s);
}

/** Main fantôme : paume et index (pressé : plus petite, plus foncée). */
export function hand(g: G, x: number, y: number, s: number, pressed: boolean, alpha = 0.92): void {
  const k = pressed ? 0.9 : 1;
  const lw = Math.max(2, s * 0.06);
  const c = pressed ? 0xf2e6da : 0xffffff;
  // index : pointe en (x, y)
  g.fillStyle(c, alpha).fillRoundedRect(x - s * 0.09 * k, y - s * 0.04, s * 0.18 * k, s * 0.5 * k, s * 0.09 * k);
  g.lineStyle(lw, O, alpha).strokeRoundedRect(x - s * 0.09 * k, y - s * 0.04, s * 0.18 * k, s * 0.5 * k, s * 0.09 * k);
  g.fillStyle(c, alpha).fillRoundedRect(x - s * 0.12 * k, y + s * 0.3 * k, s * 0.5 * k, s * 0.45 * k, s * 0.16 * k);
  g.lineStyle(lw, O, alpha).strokeRoundedRect(
    x - s * 0.12 * k,
    y + s * 0.3 * k,
    s * 0.5 * k,
    s * 0.45 * k,
    s * 0.16 * k,
  );
  if (pressed) g.lineStyle(lw, O, alpha * 0.6).strokeCircle(x, y, s * 0.22);
}

/** Haut-parleur (volumes). `music` : note de musique au lieu des ondes. */
export function speaker(g: G, x: number, y: number, s: number, music: boolean): void {
  const lw = Math.max(1.5, s * 0.08);
  if (music) {
    g.fillStyle(O).fillCircle(x - s * 0.15, y + s * 0.25, s * 0.13);
    g.lineStyle(lw * 1.2, O).lineBetween(x - s * 0.03, y + s * 0.25, x - s * 0.03, y - s * 0.35);
    g.lineBetween(x - s * 0.03, y - s * 0.35, x + s * 0.3, y - s * 0.2);
    return;
  }
  poly(
    g,
    [
      x - s * 0.4,
      y - s * 0.12,
      x - s * 0.2,
      y - s * 0.12,
      x,
      y - s * 0.35,
      x,
      y + s * 0.35,
      x - s * 0.2,
      y + s * 0.12,
      x - s * 0.4,
      y + s * 0.12,
    ],
    O,
    0,
  );
  g.lineStyle(lw, O).beginPath();
  g.arc(x + s * 0.05, y, s * 0.2, -0.8, 0.8, false);
  g.strokePath();
  g.beginPath();
  g.arc(x + s * 0.05, y, s * 0.34, -0.8, 0.8, false);
  g.strokePath();
}
