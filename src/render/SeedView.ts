import type Phaser from 'phaser';
import { PAL } from './palette';

type G = Phaser.GameObjects.Graphics;

/** Expressions de substitution (DA §3 : 6 expressions). */
export type SeedExpr = 'idle' | 'pull' | 'fly' | 'flap' | 'bounce' | 'crash';

export interface SeedPose {
  x: number;
  y: number;
  /** rayon dessiné (m) */
  r: number;
  expr: SeedExpr;
  /** inclinaison (radians, sens trigonométrique, y vers le haut) */
  angle: number;
  /** écrasement : 1 = rond ; < 1 aplatit dans l'axe de `angle` */
  squash: number;
  /** ouverture des feuilles-ailes 0..1 */
  wings: number;
  /** direction du regard (vecteur, y vers le haut) */
  lookX: number;
  lookY: number;
}

/** Poses illustrées (M19) : centre du corps et largeur du corps, en fraction de l'image (tools/decoupe_graine.py). */
const ART: Record<string, { cx: number; cy: number; d: number }> = {
  idle: { cx: 0.498, cy: 0.613, d: 0.809 },
  pull: { cx: 0.502, cy: 0.629, d: 0.949 },
  flap: { cx: 0.539, cy: 0.568, d: 0.656 },
  bounce: { cx: 0.498, cy: 0.604, d: 0.809 },
  crash: { cx: 0.498, cy: 0.586, d: 0.895 },
};
const ART_OF: Record<SeedExpr, string> = {
  idle: 'idle',
  pull: 'pull',
  fly: 'idle',
  flap: 'flap',
  bounce: 'bounce',
  crash: 'crash',
};

/** Graine ronde à gros yeux. Dessin pur sur Graphics, sans allocation ; image illustrée si fournie. */
export class SeedView {
  /** image de la graine (au-dessus du monde) ; sans elle, dessin par code */
  sprite: Phaser.GameObjects.Image | null = null;

  private ca = 1;
  private sa = 0;
  private cx = 0;
  private cy = 0;
  private sx = 1;
  private sy = 1;

  /** Point local (u le long de l'axe, v perpendiculaire ; y vers le haut) → monde Phaser (y vers le bas). */
  private X(u: number, v: number): number {
    return this.cx + (u * this.sx * this.ca - v * this.sy * this.sa);
  }
  private Y(u: number, v: number): number {
    return -(this.cy + (u * this.sx * this.sa + v * this.sy * this.ca));
  }

  draw(g: G, p: SeedPose, px: number, time: number): void {
    if (this.sprite && this.drawArt(this.sprite, p)) return;
    const r = p.r;
    this.cx = p.x;
    this.cy = p.y;
    this.ca = Math.cos(p.angle);
    this.sa = Math.sin(p.angle);
    this.sx = 1 / Math.sqrt(p.squash);
    this.sy = p.squash;
    const lw = 3.5 * px;
    // feuilles-ailes (derrière le corps)
    if (p.wings > 0.02) {
      const open = p.wings;
      const flutter = Math.sin(time / 45) * 0.25 * open;
      for (const side of [-1, 1]) {
        const ang = 0.25 + 0.65 * open + flutter;
        const len = r * (0.8 + 0.5 * open);
        const bu = side * r * 0.45;
        const bv = r * 0.65;
        const eu = bu + side * Math.cos(ang) * len;
        const ev = bv + Math.sin(ang) * len;
        const bx = this.X(bu, bv);
        const by = this.Y(bu, bv);
        const ex = this.X(eu, ev);
        const ey = this.Y(eu, ev);
        g.lineStyle(r * 0.5 + 5 * px, PAL.outline).lineBetween(bx, by, ex, ey);
        g.lineStyle(r * 0.5, PAL.seedLeaf).lineBetween(bx, by, ex, ey);
        g.fillStyle(PAL.seedLeaf).fillCircle(ex, ey, r * 0.3);
        g.lineStyle(2.5 * px, PAL.outline).strokeCircle(ex, ey, r * 0.3);
        g.fillStyle(PAL.seedLeaf).fillCircle(ex, ey, r * 0.3 - 1.2 * px);
      }
    }
    // corps
    g.fillStyle(PAL.seed);
    g.beginPath();
    const N = 18;
    for (let k = 0; k <= N; k++) {
      const t = (k / N) * Math.PI * 2;
      const u = Math.cos(t) * r;
      const v = Math.sin(t) * r * (t > Math.PI * 0.25 && t < Math.PI * 0.75 ? 1.05 : 1);
      if (k === 0) g.moveTo(this.X(u, v), this.Y(u, v));
      else g.lineTo(this.X(u, v), this.Y(u, v));
    }
    g.closePath();
    g.fillPath();
    g.lineStyle(lw, PAL.outline);
    g.strokePath();
    // reflet
    g.fillStyle(0xffffff, 0.45).fillCircle(this.X(-r * 0.35, r * 0.45), this.Y(-r * 0.35, r * 0.45), r * 0.16);
    // petite pousse au sommet
    const topX = this.X(0, r * 0.95);
    const topY = this.Y(0, r * 0.95);
    g.fillStyle(PAL.seedLeaf).fillEllipse(topX + r * 0.18, topY - r * 0.12, r * 0.5, r * 0.26);
    this.face(g, p, px);
  }

  private drawArt(im: Phaser.GameObjects.Image, p: SeedPose): boolean {
    const key = p.wings > 0.3 ? 'flap' : ART_OF[p.expr];
    const tex = `seed-${key}`;
    if (!im.scene.textures.exists(tex)) return false;
    if (im.texture.key !== tex) im.setTexture(tex);
    const a = ART[key];
    const base = (2 * p.r * 1.06) / (a.d * im.width);
    // la pose « tension » est déjà aplatie : pas d'écrasement en plus
    const q = key === 'pull' ? 1 : p.squash;
    im.setOrigin(a.cx, a.cy)
      .setPosition(p.x, -p.y)
      .setRotation(-p.angle)
      .setScale(base / Math.sqrt(q), base * q)
      .setVisible(true);
    return true;
  }

  private face(g: G, p: SeedPose, px: number): void {
    const r = p.r;
    const er = r * 0.3;
    const lx = p.lookX;
    const ly = p.lookY;
    const ln = Math.hypot(lx, ly) || 1;
    // regard exprimé dans le repère local
    const lu = (lx * this.ca + ly * this.sa) / ln;
    const lv = (-lx * this.sa + ly * this.ca) / ln;
    for (const side of [-1, 1]) {
      const eu = r * 0.18 + side * r * 0.3;
      const ev = r * 0.18;
      const x = this.X(eu, ev);
      const y = this.Y(eu, ev);
      switch (p.expr) {
        case 'pull': {
          // yeux plissés « > < »
          const d = er * 0.8;
          g.lineStyle(3 * px, PAL.outline);
          g.beginPath();
          g.moveTo(x - d * side, y - d * 0.6);
          g.lineTo(x + d * 0.4 * side, y);
          g.lineTo(x - d * side, y + d * 0.6);
          g.strokePath();
          break;
        }
        case 'flap': {
          // yeux fermés heureux « ^ ^ »
          g.lineStyle(3 * px, PAL.outline);
          g.beginPath();
          g.arc(x, y + er * 0.3, er * 0.7, Math.PI * 1.15, Math.PI * 1.85, false);
          g.strokePath();
          break;
        }
        case 'crash': {
          // spirale
          g.fillStyle(PAL.eye).fillCircle(x, y, er);
          g.lineStyle(1.8 * px, PAL.outline);
          g.beginPath();
          for (let k = 0; k <= 16; k++) {
            const t = k * 0.75;
            const rr = (er * 0.85 * k) / 16;
            const sx = x + Math.cos(t) * rr;
            const sy = y + Math.sin(t) * rr;
            if (k === 0) g.moveTo(sx, sy);
            else g.lineTo(sx, sy);
          }
          g.strokePath();
          g.lineStyle(2 * px, PAL.outline).strokeCircle(x, y, er);
          break;
        }
        default: {
          const big = p.expr === 'bounce' ? 1.15 : 1;
          g.fillStyle(PAL.eye).fillCircle(x, y, er * big);
          g.lineStyle(2 * px, PAL.outline).strokeCircle(x, y, er * big);
          const k = er * 0.4;
          const pu = this.X(eu + lu * k, ev + lv * k);
          const pv = this.Y(eu + lu * k, ev + lv * k);
          g.fillStyle(PAL.outline).fillCircle(pu, pv, er * (p.expr === 'bounce' ? 0.38 : 0.5));
          g.fillStyle(0xffffff).fillCircle(pu - er * 0.15, pv - er * 0.18, er * 0.14);
        }
      }
    }
    // bouche
    const mx = this.X(r * 0.18, -r * 0.32);
    const my = this.Y(r * 0.18, -r * 0.32);
    g.lineStyle(2.5 * px, PAL.outline);
    if (p.expr === 'bounce' || p.expr === 'crash') {
      g.fillStyle(PAL.outline).fillEllipse(mx, my, r * 0.24, r * 0.3);
    } else if (p.expr === 'pull') {
      g.lineBetween(mx - r * 0.14, my, mx + r * 0.14, my);
    } else {
      g.beginPath();
      g.arc(mx, my - r * 0.12, r * 0.18, Math.PI * 0.2, Math.PI * 0.8, false);
      g.strokePath();
    }
  }
}
