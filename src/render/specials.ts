import type Phaser from 'phaser';
import { SPECIAL_TUNING as ST } from '../data/specials';
import type { FlightState, SimEvent } from '../sim/flight';
import { type SpecialsView, specialIndexOfId } from '../sim/specials';
import type { ViewRect } from './MeadowView';
import { PAL } from './palette';
import type { SpritePool } from './SpritePool';

/**
 * Rendu des champignons spéciaux (vague 4, GDD 17.1 point 4) : marguerite trampoline, polypore incliné, pissenlit.
 * Images dans leur propre réserve (calque entre accessoires et champignons) ; tiges et aigrettes dans le calque du monde.
 */
const IMGS = {
  daisy: ['sp-daisy', 'assets/props/daisy_tramp.webp'],
  shelf: ['sp-shelf', 'assets/props/shelf.webp'],
  dandelion: ['sp-dandelion', 'assets/fx/dandelion.webp'],
} as const;

export function preloadSpecials(load: Phaser.Loader.LoaderPlugin): void {
  for (const [key, url] of Object.values(IMGS)) load.image(key, url);
}

/** Marguerite : largeur dessinée (m) ; le haut des pétales tombe sur le haut du disque de collision. */
const DAISY_W = 3.2;
/**
 * Polypore sur souche, droit et posé au sol (retour joueur du 16/12) : pied de la souche (fraction de l'image) planté
 * au sol sous le centre du chapeau ; hauteur choisie pour que le haut du chapeau tombe sur le haut du disque de
 * collision (3,1 m) et que le dessus de la souche tombe sur son propre disque (SPECIAL_TUNING.stump*).
 */
const SHELF_FOOT = [295 / 400, 305 / 308] as const;
const SHELF_H = (3.1 / (305 - 34)) * 308;
/** Pissenlit : tête dans l'image (fraction) et diamètre dessiné de la tête (m) */
const DAND_HEAD = [0.49, 0.41] as const;
const DAND_HEAD_D = 2.3;
const SQUASH_MS = 520;
const AIGRETTES = 18;

export class SpecialsRender {
  pool: SpritePool | null = null;
  reduced = false;
  /** son joué quand la graine s'accroche au pissenlit */
  sound: ((id: 'dandelion') => void) | null = null;
  private squashAt = new Map<number, number>();
  private dandAt = -1;
  /** pissenlit pris en dernier (celui qui porte la graine ou vient de la lâcher) */
  private dandIdx = -1;
  private pushEndAt = -1;
  private endPos = { x: 0, y: 0 };

  onSim(e: SimEvent, now: number): void {
    if (e.t === 'bounce' && e.special) this.squashAt.set(specialIndexOfId(e.mushroomId), now);
    else if (e.t === 'dandelion') {
      this.dandAt = now;
      this.dandIdx = e.index;
      this.pushEndAt = -1;
      this.sound?.('dandelion');
    }
  }

  private img(key: string): Phaser.GameObjects.Image | null {
    const p = this.pool;
    if (!p?.has(key)) return null;
    return p.get(key);
  }

  /** Écrasement amorti (ressort) après un rebond : 0 au repos. */
  private squash(i: number, now: number): number {
    const t0 = this.squashAt.get(i);
    if (t0 === undefined) return 0;
    const u = (now - t0) / SQUASH_MS;
    if (u >= 1) return 0;
    if (this.reduced) return 0.12 * (1 - u);
    return 0.32 * Math.exp(-4 * u) * Math.cos(u * Math.PI * 3.2);
  }

  /**
   * `flight` : vol en cours ou dernier vol (null pendant la visée : tout est au repos) ;
   * `seed` : position dessinée de la graine.
   */
  draw(
    g: Phaser.GameObjects.Graphics,
    v: SpecialsView,
    view: ViewRect,
    flight: FlightState | null,
    seed: { x: number; y: number },
    now: number,
    px: number,
  ): void {
    this.pool?.begin();
    for (let i = 0; i < v.kind.length; i++) {
      const x = v.x[i];
      if (x + 4 < view.left || x - 4 > view.right) continue;
      const k = v.kind[i];
      if (k === 'daisy') this.drawDaisy(g, i, x, v, now, px);
      else if (k === 'shelf') this.drawShelf(g, i, x, v, now, px);
    }
    // pissenlits : tous ceux de la vue (livraison 2 : chaîne du Pré), plus celui qui porte la graine où qu'il soit
    for (let i = 0; i < v.kind.length; i++) {
      if (v.kind[i] !== 'dandelion') continue;
      const near = v.x[i] + 4 >= view.left && v.x[i] - 4 <= view.right;
      if (near || i === this.dandIdx) this.drawDandelion(g, i, v, view, flight, seed, now, px);
    }
    this.pool?.end();
  }

  private drawDaisy(g: Phaser.GameObjects.Graphics, i: number, x: number, v: SpecialsView, now: number, px: number) {
    const top = v.y[i] + v.r[i];
    const sq = this.squash(i, now);
    const im = this.img(IMGS.daisy[0]);
    if (!im) {
      g.fillStyle(PAL.grass).fillRect(x - 0.08, -v.y[i], 0.16, v.y[i]);
      g.fillStyle(0xffffff).fillEllipse(x, -top + 0.35, 2.6, 0.8);
      g.fillStyle(PAL.accent).fillEllipse(x, -top + 0.35, 1.0 * (1 + sq), 0.4 * (1 - sq));
      g.lineStyle(3 * px, PAL.outline).strokeEllipse(x, -top + 0.35, 2.6, 0.8);
      return;
    }
    // largeur fixe ; le haut des pétales sur le haut du disque de collision, la tige plantée dans le sol
    const k = DAISY_W / im.width;
    im.setOrigin(0.5, 1)
      .setPosition(x, 0.05)
      .setRotation(0)
      .setScale(k * (1 + sq * 0.6), (top / im.height) * (1 - sq));
  }

  private drawShelf(g: Phaser.GameObjects.Graphics, i: number, x: number, v: SpecialsView, now: number, px: number) {
    const top = v.y[i] + v.r[i];
    const sq = this.squash(i, now) * 0.5;
    const im = this.img(IMGS.shelf[0]);
    if (!im) {
      const a = (ST.shelfPhi * Math.PI) / 180;
      const w = 1.6;
      // souche (dessus sur son disque de collision) puis chapeau
      const sx = x + ST.stumpDx;
      g.fillStyle(PAL.wood).fillRect(sx - ST.stumpR, -(ST.stumpH + ST.stumpR), 2 * ST.stumpR, ST.stumpH + ST.stumpR);
      g.lineStyle(10 * px, PAL.outline).lineBetween(x - w, -(top + w * Math.tan(a)), x + w, -(top - w * Math.tan(a)));
      g.lineStyle(6 * px, PAL.tiers[1]).lineBetween(x - w, -(top + w * Math.tan(a)), x + w, -(top - w * Math.tan(a)));
      return;
    }
    const k = SHELF_H / im.height;
    im.setOrigin(SHELF_FOOT[0], SHELF_FOOT[1])
      .setPosition(x, 0.05)
      .setRotation(0)
      .setScale(k * (1 + sq * 0.3), k * (1 - sq));
  }

  private drawDandelion(
    g: Phaser.GameObjects.Graphics,
    i: number,
    v: SpecialsView,
    view: ViewRect,
    flight: FlightState | null,
    seed: { x: number; y: number },
    now: number,
    px: number,
  ): void {
    const x = v.x[i];
    const hy = v.y[i];
    const mask = flight?.dandelionMask ?? 0;
    const used = ((mask >> i) & 1) === 1;
    if (mask === 0) {
      this.dandAt = -1;
      this.dandIdx = -1;
      this.pushEndAt = -1;
    }
    const pushing = used && flight !== null && flight.pushTicks > 0;
    if (used && !pushing && this.pushEndAt < 0) {
      this.pushEndAt = now;
      this.endPos = { x: seed.x, y: seed.y };
    }
    // tige plantée (reste, nue, une fois la tête partie)
    if (x + 3 > view.left && x - 3 < view.right) {
      const sx = x - 0.25;
      g.lineStyle(9 * px, PAL.outline).lineBetween(sx, 0, sx + 0.1, -(hy - 0.7));
      g.lineStyle(5 * px, PAL.seedLeaf).lineBetween(sx, 0, sx + 0.1, -(hy - 0.7));
      if (used) {
        g.fillStyle(PAL.outline).fillCircle(sx + 0.1, -(hy - 0.7), 0.16);
        g.fillStyle(PAL.woodLight).fillCircle(sx + 0.1, -(hy - 0.7), 0.11);
      } else this.head(g, x, hy, 1, 1, px);
    }
    if (!used || i !== this.dandIdx) return;
    // tête accrochée à la graine : elle la porte et perd ses aigrettes
    const T = ST.dandelionTicks;
    const left = pushing && flight ? flight.pushTicks / T : 0;
    const u = 1 - left;
    if (pushing) this.head(g, seed.x - 0.15, seed.y + 0.95, 1 - 0.45 * u, 1, px);
    else {
      const f = (now - this.pushEndAt) / 450;
      if (f < 1) this.head(g, this.endPos.x - 0.15 - f * 0.5, this.endPos.y + 0.95 - f * 0.8, 0.55, 1 - f, px);
    }
    // aigrettes : nées le long du trajet (vitesse fixe pendant la poussée), elles dérivent vers l'arrière
    if (this.dandAt < 0) return;
    const n = this.reduced ? 6 : AIGRETTES;
    const pushMs = (T / 120) * 1000;
    const vx = Math.cos((ST.dandelionA * Math.PI) / 180) * ST.dandelionV;
    const vy = Math.sin((ST.dandelionA * Math.PI) / 180) * ST.dandelionV;
    const elapsed = now - this.dandAt;
    for (let j = 0; j < n; j++) {
      const born = (j / n) * pushMs;
      const age = (elapsed - born) / 1000;
      if (age < 0 || age > 1.1) continue;
      // position de la tête à la naissance, retrouvée depuis la graine (vitesse fixe)
      const back = pushing ? (elapsed - born) / 1000 : (this.pushEndAt - this.dandAt - born) / 1000;
      const ox = (pushing ? seed.x : this.endPos.x) - vx * Math.max(0, back) - 0.15;
      const oy = (pushing ? seed.y : this.endPos.y) - vy * Math.max(0, back) + 0.95;
      const jit = Math.sin(j * 12.9898) * 0.5;
      const ax = ox - 0.7 * age + jit * 0.4;
      const ay = oy + 0.6 * age + Math.sin(age * 6 + j) * 0.12 + jit * 0.3;
      const a = 1 - age / 1.1;
      g.lineStyle(2 * px, 0xffffff, a).lineBetween(ax, -ay, ax + 0.18, -(ay - 0.18));
      g.fillStyle(0xffffff, a).fillCircle(ax, -ay, 0.09);
    }
  }

  /** Tête du pissenlit (image ou boule d'aigrettes), centrée en (x, y). */
  private head(g: Phaser.GameObjects.Graphics, x: number, y: number, scale: number, alpha: number, px: number): void {
    const im = this.img(IMGS.dandelion[0]);
    if (!im) {
      g.fillStyle(0xffffff, alpha).fillCircle(x, -y, (DAND_HEAD_D / 2) * scale);
      g.lineStyle(3 * px, PAL.outline, alpha).strokeCircle(x, -y, (DAND_HEAD_D / 2) * scale);
      return;
    }
    const k = (DAND_HEAD_D / (im.width * 0.92)) * scale;
    im.setOrigin(DAND_HEAD[0], DAND_HEAD[1]).setPosition(x, -y).setRotation(0).setScale(k).setAlpha(alpha);
  }
}
