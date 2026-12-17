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
  'dive',
  'stride',
  'patins',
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
  'map',
  'sunrise',
  'trophy',
  'biome1',
  'biome2',
  'biome3',
  'biome4',
  'biome5',
  'coin',
  'obj_garden',
  'obj_tier',
  'obj_bubbles',
  'obj_lilies',
  'obj_wind',
  'obj_vault',
  'relay',
  'record',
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

/** Flocon (acte 2 Hiver) : 6 branches avec chevrons, contour sombre sous un trait clair. */
export function snowflake(g: G, x: number, y: number, s: number, color = 0xdff4ff): void {
  const R = s * 0.46;
  for (const [w, c] of [
    [Math.max(3, s * 0.2), O],
    [Math.max(1.5, s * 0.1), color],
  ] as const) {
    g.lineStyle(w, c, 1);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      g.lineBetween(x, y, x + ca * R, y + sa * R);
      const bx = x + ca * R * 0.58;
      const by = y + sa * R * 0.58;
      for (const sg of [-1, 1]) {
        const b = a + sg * 0.7;
        g.lineBetween(bx, by, bx + Math.cos(b) * R * 0.32, by + Math.sin(b) * R * 0.32);
      }
    }
  }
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

/** Plongeon (livraison 3) : une grosse flèche vers le bas, la graine en tête, traits de vitesse, un chapeau en dessous. */
function dive(g: G, x: number, y: number, s: number): void {
  mushroom(g, x, y + s * 0.34, s * 0.5, PAL.tiers[0], 1);
  const lw = Math.max(2, s * 0.07);
  g.lineStyle(lw, O, 0.8);
  for (const dx of [-0.26, 0.26]) g.lineBetween(x + dx * s, y - s * 0.5, x + dx * s, y - s * 0.2);
  poly(
    g,
    [
      x - s * 0.1,
      y - s * 0.5,
      x + s * 0.1,
      y - s * 0.5,
      x + s * 0.1,
      y - s * 0.1,
      x + s * 0.24,
      y - s * 0.1,
      x,
      y + s * 0.14,
      x - s * 0.24,
      y - s * 0.1,
      x - s * 0.1,
      y - s * 0.1,
    ],
    PAL.gold,
    lw,
  );
  seed(g, x, y - s * 0.36, s * 0.5);
}

/** Foulée (M59) : la graine lancée vers l'avant, traits de vitesse derrière, flèche dorée devant. */
function stride(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(2, s * 0.07);
  g.lineStyle(lw, O, 0.85);
  for (const [dy, l] of [
    [-0.18, 0.3],
    [0, 0.42],
    [0.18, 0.3],
  ] as const)
    g.lineBetween(x - s * (0.5 - (0.42 - l)), y + dy * s, x - s * 0.12, y + dy * s);
  poly(g, [x + s * 0.18, y - s * 0.16, x + s * 0.5, y, x + s * 0.18, y + s * 0.16], PAL.gold, lw);
  seed(g, x + s * 0.02, y, s * 0.5);
}

export function upgrade(g: G, id: UpgradeId, x: number, y: number, s: number): void {
  if (id === 'flaps') wing(g, x, y, s);
  else if (id === 'stride') stride(g, x, y, s);
  else if (id === 'wideCap') wideCap(g, x, y, s);
  else if (id === 'dive') dive(g, x, y, s);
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

/** Carte : feuille pliée en trois, chemin en pointillés et croix. */
export function map(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(1.5, s * 0.07);
  const w = s * 0.78;
  const h = s * 0.62;
  const x0 = x - w / 2;
  const y0 = y - h / 2;
  const third = w / 3;
  const tones = [0xfff3c4, 0xf2dc9a, 0xfff3c4];
  for (let i = 0; i < 3; i++) {
    const dy = i % 2 === 0 ? 0 : s * 0.05;
    g.fillStyle(tones[i]).fillRect(x0 + i * third, y0 + dy, third, h);
  }
  g.lineStyle(lw, O);
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x0 + third, y0 + s * 0.05);
  g.lineTo(x0 + 2 * third, y0);
  g.lineTo(x0 + w, y0 + s * 0.05);
  g.lineTo(x0 + w, y0 + h + s * 0.05);
  g.lineTo(x0 + 2 * third, y0 + h);
  g.lineTo(x0 + third, y0 + h + s * 0.05);
  g.lineTo(x0, y0 + h);
  g.closePath();
  g.strokePath();
  g.lineStyle(lw * 0.7, O, 0.6)
    .lineBetween(x0 + third, y0 + s * 0.05, x0 + third, y0 + h + s * 0.05)
    .lineBetween(x0 + 2 * third, y0, x0 + 2 * third, y0 + h);
  // chemin en pointillés
  g.fillStyle(PAL.tiers[0]);
  const pts = [
    [-0.28, 0.16],
    [-0.18, 0.04],
    [-0.06, 0.1],
    [0.05, 0.0],
    [0.14, -0.08],
  ];
  for (const [px, py] of pts) g.fillCircle(x + px * s, y + py * s, s * 0.035);
  // croix
  const cx = x + s * 0.24;
  const cy = y - s * 0.14;
  const k = s * 0.07;
  g.lineStyle(lw * 1.2, PAL.tiers[0])
    .lineBetween(cx - k, cy - k, cx + k, cy + k)
    .lineBetween(cx + k, cy - k, cx - k, cy + k);
}

/** Médaillon de biome : pastille ronde avec un paysage minuscule (1 Pré, 2 Marais, 3 Crêtes, 4 Grotte, 5 Clairière). */
export function biomeBadge(g: G, id: number, x: number, y: number, s: number, locked: boolean): void {
  const r = s / 2;
  const lw = Math.max(1.5, s * 0.05);
  const sky = [0x8fd8ff, 0x7fd6d0, 0xb8c8ff, 0x4a3c6e, 0xffe6a0][id - 1] ?? 0x8fd8ff;
  const ground = [0x5cc44a, 0x4c9a3a, 0x8f9ac0, 0x3e8a6a, 0x7fd36a][id - 1] ?? 0x5cc44a;
  g.fillStyle(sky).fillCircle(x, y, r);
  // sol : demi-disque bas
  g.fillStyle(ground)
    .slice(x, y + r * 0.15, r * 0.98, 0, Math.PI, false)
    .fillPath();
  g.fillStyle(ground).fillRect(x - r * 0.98, y + r * 0.1, r * 1.96, r * 0.1);
  if (id === 1) {
    // fleur et champignon
    mushroom(g, x - r * 0.25, y + r * 0.05, s * 0.42);
    g.fillStyle(0xffffff).fillCircle(x + r * 0.38, y + r * 0.02, r * 0.12);
    g.fillStyle(PAL.accent).fillCircle(x + r * 0.38, y + r * 0.02, r * 0.05);
  } else if (id === 2) {
    // eau et nénuphar
    g.fillStyle(0x3a9bd0).fillEllipse(x, y + r * 0.35, r * 1.5, r * 0.45);
    g.fillStyle(PAL.lily).fillEllipse(x + r * 0.1, y + r * 0.0, r * 0.9, r * 0.35);
    g.lineStyle(lw * 0.8, O).strokeEllipse(x + r * 0.1, y + r * 0.0, r * 0.9, r * 0.35);
    g.lineStyle(lw * 0.8, 0x6e8a32).lineBetween(x - r * 0.55, y + r * 0.2, x - r * 0.6, y - r * 0.4);
    g.fillStyle(0x7a4a26).fillRoundedRect(x - r * 0.68, y - r * 0.5, r * 0.16, r * 0.3, r * 0.08);
  } else if (id === 3) {
    // crêtes et lignes de vent
    g.fillStyle(0xeef0ff).fillTriangle(x - r * 0.7, y + r * 0.2, x - r * 0.2, y - r * 0.45, x + r * 0.3, y + r * 0.2);
    g.fillStyle(0xd0d6f0).fillTriangle(x - r * 0.1, y + r * 0.2, x + r * 0.35, y - r * 0.25, x + r * 0.8, y + r * 0.2);
    g.lineStyle(lw, 0xffffff).lineBetween(x - r * 0.6, y - r * 0.6, x + r * 0.1, y - r * 0.6);
    g.lineStyle(lw, 0xffffff).lineBetween(x - r * 0.2, y - r * 0.75, x + r * 0.5, y - r * 0.75);
  } else if (id === 4) {
    // voûte et cristaux lumineux
    g.fillStyle(0x2a2048)
      .slice(x, y + r * 0.4, r * 0.75, Math.PI, 0, false)
      .fillPath();
    g.fillStyle(0x9ff0ff).fillTriangle(
      x + r * 0.35,
      y + r * 0.35,
      x + r * 0.45,
      y - r * 0.05,
      x + r * 0.55,
      y + r * 0.35,
    );
    g.fillStyle(0xd2a8ff).fillTriangle(
      x - r * 0.5,
      y + r * 0.35,
      x - r * 0.42,
      y + r * 0.0,
      x - r * 0.34,
      y + r * 0.35,
    );
  } else {
    // clairière : arbre-champignon géant
    g.fillStyle(PAL.stem).fillRect(x - r * 0.12, y - r * 0.1, r * 0.24, r * 0.5);
    g.fillStyle(PAL.tiers[3])
      .slice(x, y - r * 0.05, r * 0.6, Math.PI, 0, false)
      .fillPath();
    g.fillStyle(0xffffff)
      .fillCircle(x - r * 0.2, y - r * 0.3, r * 0.08)
      .fillCircle(x + r * 0.22, y - r * 0.25, r * 0.07);
  }
  g.lineStyle(lw * 1.4, O).strokeCircle(x, y, r);
  if (locked) {
    g.fillStyle(0x2b1b3a, 0.45).fillCircle(x, y, r);
    lock(g, x, y + r * 0.05, s * 0.5);
  }
}

/** Horloge (temps de jeu). */
export function clock(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(1.5, s * 0.08);
  g.fillStyle(0xffffff).fillCircle(x, y, s * 0.4);
  g.lineStyle(lw, O).strokeCircle(x, y, s * 0.4);
  g.lineStyle(lw, O)
    .lineBetween(x, y, x, y - s * 0.26)
    .lineBetween(x, y, x + s * 0.18, y + s * 0.08);
  g.fillStyle(O).fillCircle(x, y, s * 0.05);
}

/** Arbre-champignon géant de la Clairière (`k` de 0 à 1 : croissance). */
export function bigTree(g: G, x: number, y: number, s: number, k: number, time: number): void {
  const e = 1 - (1 - k) ** 3;
  // rayons dorés qui tournent lentement
  const rays = 12;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + time / 4000;
    const r0 = s * 0.25;
    const r1 = s * (0.42 + 0.04 * Math.sin(time / 300 + i));
    g.fillStyle(PAL.gold, 0.18 * e).fillTriangle(
      x + Math.cos(a - 0.08) * r0,
      y - s * 0.3 + Math.sin(a - 0.08) * r0,
      x + Math.cos(a + 0.08) * r0,
      y - s * 0.3 + Math.sin(a + 0.08) * r0,
      x + Math.cos(a) * r1,
      y - s * 0.3 + Math.sin(a) * r1,
    );
  }
  const h = s * 0.42 * e;
  const sw = s * 0.16;
  g.fillStyle(PAL.stem).fillRoundedRect(x - sw / 2, y - h, sw, h, sw * 0.3);
  g.lineStyle(Math.max(2, s * 0.012), O).strokeRoundedRect(x - sw / 2, y - h, sw, h, sw * 0.3);
  const cw = s * 0.62 * e;
  const ch = s * 0.3 * e;
  const cy = y - h + ch * 0.15;
  g.fillStyle(PAL.tiers[3])
    .slice(x, cy, cw / 2, Math.PI, 0, false)
    .fillPath();
  g.fillStyle(PAL.tiers[3]).fillEllipse(x, cy, cw, ch * 0.35);
  g.lineStyle(Math.max(2, s * 0.014), O)
    .slice(x, cy, cw / 2, Math.PI, 0, false)
    .strokePath();
  g.fillStyle(0xffffff, 0.35).fillEllipse(x - cw * 0.18, cy - cw * 0.3, cw * 0.22, cw * 0.1);
  const dots = [
    [-0.28, -0.12],
    [0.0, -0.32],
    [0.27, -0.14],
    [-0.1, -0.2],
    [0.14, -0.3],
  ];
  for (const [dx, dy] of dots) g.fillStyle(PAL.dot).fillCircle(x + dx * cw, cy + dy * cw, cw * 0.045);
  // herbe au pied
  g.fillStyle(PAL.grass).fillEllipse(x, y, s * 0.7, s * 0.08);
}

/** Coupe (écran Records). */
export function trophy(g: G, x: number, y: number, s: number): void {
  const lw = Math.max(1.5, s * 0.07);
  const gold = PAL.gold;
  // anses
  g.lineStyle(lw * 1.6, O).strokeCircle(x - s * 0.26, y - s * 0.12, s * 0.12);
  g.lineStyle(lw * 1.6, O).strokeCircle(x + s * 0.26, y - s * 0.12, s * 0.12);
  g.lineStyle(lw * 0.8, gold).strokeCircle(x - s * 0.26, y - s * 0.12, s * 0.12);
  g.lineStyle(lw * 0.8, gold).strokeCircle(x + s * 0.26, y - s * 0.12, s * 0.12);
  // coupe
  g.fillStyle(gold).beginPath();
  g.moveTo(x - s * 0.28, y - s * 0.34);
  g.lineTo(x + s * 0.28, y - s * 0.34);
  g.lineTo(x + s * 0.2, y + s * 0.02);
  g.lineTo(x + s * 0.06, y + s * 0.1);
  g.lineTo(x - s * 0.06, y + s * 0.1);
  g.lineTo(x - s * 0.2, y + s * 0.02);
  g.closePath();
  g.fillPath();
  g.lineStyle(lw, O).strokePath();
  // pied
  g.fillStyle(gold).fillRect(x - s * 0.05, y + s * 0.1, s * 0.1, s * 0.14);
  g.lineStyle(lw, O).strokeRect(x - s * 0.05, y + s * 0.1, s * 0.1, s * 0.14);
  g.fillStyle(gold).fillRoundedRect(x - s * 0.2, y + s * 0.24, s * 0.4, s * 0.12, s * 0.03);
  g.lineStyle(lw, O).strokeRoundedRect(x - s * 0.2, y + s * 0.24, s * 0.4, s * 0.12, s * 0.03);
  g.fillStyle(0xffffff, 0.6).fillEllipse(x - s * 0.1, y - s * 0.22, s * 0.08, s * 0.16);
}
