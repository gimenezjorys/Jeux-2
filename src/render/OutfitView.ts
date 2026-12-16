import type Phaser from 'phaser';
import type { BiomeId } from '../core/types';
import { type HatId, PETALS, type TrailId } from '../data/petals';

/**
 * Vague 5 (GDD 17.1 point 5) : pétales du biome, chapeau collé à la graine, traînée en vol,
 * pétale ramassé qui s'envole vers le bouton de la carte. Images seules : rien ne touche la simulation.
 */

/** Images à charger (clé Phaser, chemin). */
export const OUTFIT_IMAGES: ReadonlyArray<readonly [string, string]> = [
  ['petal', 'assets/fx/petal.webp'],
  ...(['leaf', 'acorn', 'mush', 'flowers', 'straw', 'wizard'] as const).map(
    (k) => [`hat-${k}`, `assets/cosm/hat_${k}.webp`] as const,
  ),
  ...(['sparkle', 'leaf', 'rainbow', 'bubble'] as const).map(
    (k) => [`trail-${k}`, `assets/cosm/trail_${k}.webp`] as const,
  ),
];

/** Pose de la graine (comme SeedView). */
export interface OutfitPose {
  x: number;
  y: number;
  r: number;
  expr: string;
  angle: number;
  squash: number;
}

/**
 * Réglage de chaque chapeau : largeur (× diamètre du corps), point d'appui (fraction de la hauteur de l'image,
 * depuis le haut) et hauteur de cet appui sur la tête (× rayon du corps).
 */
const HAT_ART: Record<HatId, { w: number; oy: number; on: number }> = {
  leaf: { w: 1.0, oy: 0.82, on: 0.62 },
  acorn: { w: 0.98, oy: 0.84, on: 0.5 },
  mush: { w: 1.02, oy: 0.86, on: 0.5 },
  flowers: { w: 1.08, oy: 0.78, on: 0.6 },
  straw: { w: 1.22, oy: 0.84, on: 0.45 },
  wizard: { w: 0.98, oy: 0.86, on: 0.52 },
};

/** taille d'un pétale dans le monde (m) et à l'écran au moins (px CSS) */
const PETAL_M = 0.8;
const PETAL_MIN_PX = 26;
const TRAIL_N = 5;
const FLY_MS = 750;

interface Flyer {
  o: Phaser.GameObjects.Image;
  x0: number;
  y0: number;
  at: number;
}

export class OutfitView {
  /** objets du monde (caméra principale) */
  readonly world: Phaser.GameObjects.GameObject[] = [];
  /** objets en px d'écran (caméra de l'interface) */
  readonly screen: Phaser.GameObjects.GameObject[] = [];
  private petals: Phaser.GameObjects.Image[] = [];
  private trail: Phaser.GameObjects.Image[] = [];
  private hat: Phaser.GameObjects.Image;
  private flyers: Flyer[] = [];
  /** positions récentes de la graine en vol (m), la plus récente en premier */
  private hist: Array<{ x: number; y: number; t: number }> = [];

  constructor(
    private scene: Phaser.Scene,
    seed: Phaser.GameObjects.Image,
  ) {
    const img = () => scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    for (let i = 0; i < 5; i++) this.petals.push(img());
    for (let i = 0; i < TRAIL_N; i++) this.trail.push(img());
    this.hat = img();
    // traînée et pétales sous la graine, chapeau au-dessus
    for (const o of [...this.petals, ...this.trail]) scene.children.moveBelow(o, seed);
    scene.children.moveAbove(this.hat, seed);
    this.world.push(...this.petals, ...this.trail, this.hat);
    for (let i = 0; i < 3; i++) {
      const o = img().setDepth(50);
      this.flyers.push({ o, x0: 0, y0: 0, at: -1e9 });
      this.screen.push(o);
    }
  }

  private has(key: string): boolean {
    return this.scene.textures.exists(key);
  }

  /** Pétales du biome pas encore ramassés, qui flottent (immobiles en effets réduits). */
  drawPetals(
    g: Phaser.GameObjects.Graphics,
    biome: BiomeId | null,
    owned: readonly number[],
    ppm: number,
    left: number,
    right: number,
    time: number,
    reduced: boolean,
  ): void {
    let i = 0;
    const px = 1 / ppm;
    if (biome !== null && this.has('petal')) {
      const size = Math.max(PETAL_M, PETAL_MIN_PX * px);
      for (const p of PETALS) {
        if (p.biome !== biome || owned.includes(p.id) || i >= this.petals.length) continue;
        if (p.x < left - 2 || p.x > right + 2) continue;
        const o = this.petals[i++];
        if (o.texture.key !== 'petal') o.setTexture('petal');
        const bob = reduced ? 0 : Math.sin(time / 520 + p.id) * 0.12;
        const rot = reduced ? -0.3 : -0.3 + Math.sin(time / 700 + p.id * 1.7) * 0.25;
        const k = size / o.width;
        // halo arc-en-ciel discret derrière le pétale
        const glow = reduced ? 0.22 : 0.18 + 0.08 * Math.sin(time / 300 + p.id);
        g.fillStyle(0xffffff, glow).fillCircle(p.x, -(p.y + bob), size * 0.75);
        g.lineStyle(2.5 * px, 0xff9ad5, 0.55).strokeCircle(p.x, -(p.y + bob), size * 0.72);
        o.setPosition(p.x, -(p.y + bob))
          .setRotation(rot)
          .setScale(k)
          .setVisible(true);
      }
    }
    for (; i < this.petals.length; i++) this.petals[i].setVisible(false);
  }

  /** Chapeau collé au corps de la graine : suit position, rotation, écrasement et taille de chaque pose. */
  drawHat(hat: HatId | null, p: OutfitPose | null): void {
    const o = this.hat;
    const key = `hat-${hat}`;
    if (!hat || !p || p.r <= 0.02 || !this.has(key)) {
      o.setVisible(false);
      return;
    }
    if (o.texture.key !== key) o.setTexture(key);
    const a = HAT_ART[hat];
    // corps illustré : rayon affiché r × 1,06 (SeedView) ; la pose « tension » est déjà aplatie
    const R = p.r * 1.06;
    const q = p.expr === 'pull' ? 1 : p.squash;
    const h = R * a.on * q;
    const k = (2 * R * a.w) / o.width;
    o.setOrigin(0.5, a.oy)
      .setPosition(p.x - Math.sin(p.angle) * h, -(p.y + Math.cos(p.angle) * h))
      .setRotation(-p.angle)
      .setScale(k / Math.sqrt(q), k * q)
      .setVisible(true);
  }

  /** Traînée : copies de l'image le long du chemin récent, en fondu (moins et sans scintillement en effets réduits). */
  drawTrail(
    trail: TrailId | null,
    flying: boolean,
    x: number,
    y: number,
    r: number,
    time: number,
    reduced: boolean,
  ): void {
    const key = `trail-${trail}`;
    if (!flying || !trail || !this.has(key)) {
      this.hist.length = 0;
      for (const o of this.trail) o.setVisible(false);
      return;
    }
    // chemin récent (points espacés d'au moins 5 cm), indépendant de la cadence d'affichage
    const h = this.hist;
    if (!h.length || Math.hypot(x - h[0].x, y - h[0].y) >= 0.05) {
      h.unshift({ x, y, t: time });
      if (h.length > 120) h.length = 120;
    }
    const n = reduced ? 2 : TRAIL_N;
    const spacing = r * (reduced ? 2.4 : 1.6); // distance (m) entre deux copies, le long du chemin
    let j = 0;
    let walked = 0;
    for (let i = 0; i < this.trail.length; i++) {
      const o = this.trail[i];
      // copie i : point du chemin à (i + 0,5) × spacing derrière la graine, orientée selon le mouvement
      const want = (i + 0.5) * spacing;
      while (j + 1 < h.length && walked < want) {
        walked += Math.hypot(h[j].x - h[j + 1].x, h[j].y - h[j + 1].y);
        j++;
      }
      if (i >= n || walked < want || j + 1 >= h.length) {
        o.setVisible(false);
        continue;
      }
      const s = h[j];
      const prev = h[j + 1];
      const ang = Math.atan2(s.y - prev.y, s.x - prev.x);
      if (o.texture.key !== key) o.setTexture(key);
      const w = r * (3.4 - i * 0.35);
      const k = w / o.width;
      const tw = reduced ? 1 : 0.85 + 0.15 * Math.sin(time / 60 + i * 2);
      o.setOrigin(0.8, 0.5)
        .setPosition(s.x, -s.y)
        .setRotation(-ang)
        .setScale(k, k * tw)
        .setAlpha((reduced ? 0.55 : 0.9) * (1 - i / (n + 0.5)))
        .setVisible(true);
    }
  }

  /** Pétale ramassé : il s'envole de (x, y) vers (tx, ty), en px de jeu. */
  fly(x: number, y: number, time: number): void {
    const f = this.flyers.find((k) => time - k.at > FLY_MS) ?? this.flyers[0];
    f.x0 = x;
    f.y0 = y;
    f.at = time;
    if (this.has('petal') && f.o.texture.key !== 'petal') f.o.setTexture('petal');
  }

  updateFlyers(time: number, tx: number, ty: number, sizePx: number, reduced: boolean): void {
    for (const f of this.flyers) {
      const u = (time - f.at) / FLY_MS;
      if (u < 0 || u >= 1 || !this.has('petal')) {
        f.o.setVisible(false);
        continue;
      }
      const e = u * u * (3 - 2 * u);
      // courbe : d'abord vers le haut, puis vers la cible
      const lift = reduced ? 0 : Math.sin(u * Math.PI) * sizePx * 2.5;
      const s = sizePx * (1.4 - 0.7 * u) * (u < 0.15 ? 0.6 + u / 0.375 : 1);
      f.o
        .setPosition(f.x0 + (tx - f.x0) * e, f.y0 + (ty - f.y0) * e - lift)
        .setRotation(reduced ? 0 : u * 6)
        .setScale(s / f.o.width)
        .setAlpha(u > 0.85 ? (1 - u) / 0.15 : 1)
        .setVisible(true);
    }
  }
}
