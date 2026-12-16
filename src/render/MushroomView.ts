import type Phaser from 'phaser';
import { TIERS } from '../data/tiers';
import type { Mushroom } from '../sim/mushroom';
import { tierIndex } from '../sim/mushroom';
import { mix, PAL } from './palette';
import type { SpritePool } from './SpritePool';

type G = Phaser.GameObjects.Graphics;

interface Anim {
  sprout: number;
  squash: number;
  squashK: number;
  merge: number;
  adopt: number;
  collar: number;
  /** pois affichés avant la fusion (le dernier pois apparaît en sautant) */
  dotsBefore: number;
}

const SPROUT_MS = 400;
const SQUASH_MS = 250;
const MERGE_MS = 450;
const ADOPT_MS = 700;
const COLLAR_MS = 500;
const NONE = -1e9;

/** Nombre de pois par palier (GDD 5.2 : 1 à 4) : le palier se lit par la taille ET les pois. */
export function dotsForTier(t: number): number {
  return t + 1;
}

/**
 * Pois dessinés pour une masse : ceux du palier, plus un petit pois quand la masse dépasse le seuil
 * du palier (masse 4 : palier 3 pas encore 4). Ainsi chaque fusion ajoute un pois (GDD 10).
 */
export function dotsForMass(mass: number): { total: number; small: boolean } {
  const ti = tierIndex(mass);
  const small = mass > TIERS[ti].minMass;
  return { total: dotsForTier(ti) + (small ? 1 : 0), small };
}

function easeOutBack(u: number): number {
  const c = 1.9;
  const v = u - 1;
  return 1 + (c + 1) * v * v * v + c * v * v;
}

/**
 * Vue des champignons (GDD 5, 10). Le rayon dessiné est celui qu'on lui passe : en vol et en visée,
 * c'est le rayon de collision du vol (ctx.view.r), pour que le marqueur de chute reste honnête.
 */
/** Champignons illustrés (M18) : px de l'image (tools/decoupe_champignons.py). */
const ART = { capW: 390, stemW: 169, stemOverlap: 30, stemDx: 2 };
/** hauteur visible du chapeau illustré / rayon (le demi-disque de collision vaut 1) */
const ART_CAP_K = 1.1;

export class MushroomViews {
  private readonly anims = new Map<number, Anim>();
  /** images des champignons ; sans elles, dessin par code */
  sprites: SpritePool | null = null;
  /** livraison 2, Marais : à partir de cette abscisse, un nénuphar porte un bouton qui fleurit sur un parfait */
  bloomFrom = Number.POSITIVE_INFINITY;
  private readonly bloomAt = new Map<number, number>();
  /** sommet du chapeau tel que dessiné au dernier drawCore (−1 : rien dessiné, pas encore sorti de terre) */
  private drawnTop = -1;

  bloom(id: number, now: number): void {
    this.bloomAt.set(id, now);
  }

  private get(id: number): Anim {
    let a = this.anims.get(id);
    if (!a) {
      a = { sprout: NONE, squash: NONE, squashK: 1, merge: NONE, adopt: NONE, collar: NONE, dotsBefore: 0 };
      this.anims.set(id, a);
    }
    return a;
  }

  sprout(id: number, now: number): void {
    this.get(id).sprout = now;
  }

  squash(id: number, now: number, strength: number): void {
    const a = this.get(id);
    a.squash = now;
    a.squashK = Math.min(1.6, Math.max(0.5, strength));
  }

  merge(id: number, now: number, dotsBefore: number, tierUpTo4: boolean): void {
    const a = this.get(id);
    a.merge = now;
    a.dotsBefore = dotsBefore;
    if (tierUpTo4) a.collar = now;
  }

  adopt(id: number, now: number): void {
    const a = this.get(id);
    a.adopt = now;
    a.merge = now;
    a.dotsBefore = 0;
  }

  /**
   * Fait sortir tout de suite les champignons dont la pousse est encore programmée : ils sont déjà
   * dans la collision, ils doivent donc être visibles avant que le joueur vise (marqueur honnête).
   */
  flushSprouts(now: number): void {
    for (const a of this.anims.values()) if (a.sprout > now - SPROUT_MS) a.sprout = Math.min(a.sprout, now - SPROUT_MS);
  }

  /** Oublie les animations des champignons disparus. */
  prune(alive: ReadonlySet<number>): void {
    for (const id of this.anims.keys()) if (!alive.has(id)) this.anims.delete(id);
  }

  /** Animation de fusion ou d'adoption en cours (pour le nuage aspiré). */
  busy(now: number): boolean {
    for (const a of this.anims.values()) if (now - a.merge < MERGE_MS || now - a.sprout < SPROUT_MS) return true;
    return false;
  }

  draw(g: G, m: Mushroom, r: number, h: number, now: number, px: number, targeted: boolean): void {
    this.drawnTop = -1;
    this.drawCore(g, m, r, h, now, px, targeted);
    if (this.drawnTop >= 0 && m.type === 'lily' && m.x >= this.bloomFrom) this.drawBud(g, m, now, px);
  }

  /**
   * Bouton rose au sommet d'un nénuphar de la seconde moitié du Marais ; un parfait l'ouvre en fleur (900 ms),
   * le même retour que le parfait, sans texte : « ici, viser juste fait fleurir ».
   */
  private drawBud(g: G, m: Mushroom, now: number, px: number): void {
    const x = m.x;
    const y = -this.drawnTop;
    const t = (now - (this.bloomAt.get(m.id) ?? NONE)) / 900;
    const open = t >= 0 && t < 1 ? Math.sin(Math.PI * Math.min(1, t * 1.6)) * (1 - Math.max(0, t - 0.6) / 0.4) : 0;
    const pr = Math.max(0.22, 10 * px) * (1 + 1.4 * open);
    if (open > 0.05) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + t;
        const ex = x + Math.cos(a) * pr * 0.9;
        const ey = y + Math.sin(a) * pr * 0.9;
        g.fillStyle(0xff9ec7).fillCircle(ex, ey, pr * 0.62);
        g.lineStyle(2 * px, PAL.outline, 0.6).strokeCircle(ex, ey, pr * 0.62);
      }
      g.fillStyle(PAL.bubble).fillCircle(x, y, pr * 0.45);
      return;
    }
    g.fillStyle(0xff9ec7).fillEllipse(x, y, pr * 1.3, pr * 1.8);
    g.lineStyle(2.5 * px, PAL.outline, 0.85).strokeEllipse(x, y, pr * 1.3, pr * 1.8);
    g.lineStyle(2 * px, 0xffffff, 0.6).lineBetween(x - pr * 0.2, y - pr * 0.5, x - pr * 0.2, y + pr * 0.2);
  }

  private drawCore(g: G, m: Mushroom, r: number, h: number, now: number, px: number, targeted: boolean): void {
    const a = this.anims.get(m.id);
    const ti = tierIndex(m.mass);
    let s = 1;
    let sy = 1;
    const dm = dotsForMass(m.mass);
    let dotsShown = dm.total;
    let lastDotScale = 1;
    let colorU = 1;
    let collarU = 1;
    if (a) {
      const us = (now - a.sprout) / SPROUT_MS;
      if (us < 0)
        s = 0; // pousse programmée : encore sous terre
      else if (us < 1) s = Math.max(0.02, easeOutBack(us));
      const uq = (now - a.squash) / SQUASH_MS;
      if (uq >= 0 && uq < 1) sy = 1 - 0.32 * a.squashK * (1 - uq) * Math.cos(uq * Math.PI * 2.5);
      const um = (now - a.merge) / MERGE_MS;
      if (um >= 0 && um < 1) {
        s *= 1 + 0.16 * Math.sin(um * Math.PI);
      }
      const ua = (now - a.adopt) / ADOPT_MS;
      if (ua >= 0 && ua < 1) {
        colorU = Math.min(1, ua * 2.5);
        dotsShown = Math.min(dotsShown, Math.floor(ua * (dotsShown + 1)));
      } else if (um >= 0 && um < 1 && a.dotsBefore < dotsShown) {
        // le pois en plus arrive en sautant à mi-gonflement
        lastDotScale = um < 0.5 ? 0 : easeOutBack((um - 0.5) * 2);
      }
      const uc = (now - a.collar) / COLLAR_MS;
      if (uc >= 0 && uc < 1) collarU = easeOutBack(uc);
    }
    if (s <= 0) return;
    const R = r * s;
    // hauteur = rayon : la zone de contact du vol est un demi-disque (bounce.ts)
    const capH = R * sy;
    const H = h * s;
    // le bouton du nénuphar (drawBud) suit la pousse et l'écrasement
    this.drawnTop = H + capH * 0.95;
    const lw = 4 * px;
    const isLily = m.type === 'lily';
    const fill = isLily ? PAL.lily : m.wild ? PAL.wild : mix(PAL.wild, PAL.tiers[ti], colorU);
    const sp = this.sprites;
    const key = isLily ? 'lily' : m.wild ? 'wild' : `t${ti}`;
    if (sp?.has(`mush-${key}-cap`)) {
      this.drawArt(sp, m, key, R, H, capH, colorU, isLily);
      this.drawMarks(g, m, R, H, capH * ART_CAP_K, px, targeted, dm, dotsShown, lastDotScale, isLily);
      return;
    }
    // pied
    const sw = Math.max(R * 0.42, 6 * px);
    g.fillStyle(PAL.stem).fillRoundedRect(m.x - sw / 2, -H, sw, H, Math.min(sw / 2, 0.25));
    g.lineStyle(lw, PAL.outline).strokeRoundedRect(m.x - sw / 2, -H, sw, H, Math.min(sw / 2, 0.25));
    // collerette du palier 4
    if (ti === 3 && !m.wild && collarU > 0) {
      const cw = sw * 1.9 * collarU;
      const cy = -H * 0.55;
      g.fillStyle(PAL.stem).fillEllipse(m.x, cy, cw, Math.max(0.22 * s, 7 * px));
      g.lineStyle(3 * px, PAL.outline).strokeEllipse(m.x, cy, cw, Math.max(0.22 * s, 7 * px));
    }
    // chapeau : demi-disque de rayon = rayon de collision (écrasé seulement pendant l'animation de rebond)
    const capPath = () => {
      g.beginPath();
      g.moveTo(m.x - R, -H);
      for (let k = 1; k <= 20; k++) {
        const t = Math.PI * (1 - k / 20);
        g.lineTo(m.x + Math.cos(t) * R, -H - Math.sin(t) * capH);
      }
      g.closePath();
    };
    g.fillStyle(fill);
    capPath();
    g.fillPath();
    // relief (maquette M15) : ombre en bas du chapeau, reflet brillant en haut à gauche
    g.fillStyle(mix(fill, PAL.outline, 0.16)).fillEllipse(m.x, -H - capH * 0.08, R * 1.9, capH * 0.32);
    g.fillStyle(0xffffff, 0.42).fillEllipse(m.x - R * 0.38, -H - capH * 0.66, R * 0.52, capH * 0.24);
    g.fillStyle(0xffffff, 0.55).fillCircle(m.x - R * 0.62, -H - capH * 0.4, Math.max(R * 0.07, 1.5 * px));
    // dessous du chapeau
    g.fillStyle(mix(fill, PAL.outline, 0.22)).fillRect(m.x - R * 0.92, -H - 3 * px, R * 1.84, 3 * px);
    if (targeted) {
      // chapeau visé : bord jaune épais cerclé du trait sombre
      g.lineStyle(9 * px, PAL.outline);
      capPath();
      g.strokePath();
      g.lineStyle(4 * px, PAL.aimHit);
      capPath();
      g.strokePath();
    } else {
      g.lineStyle(lw, PAL.outline);
      capPath();
      g.strokePath();
    }
    // pois (joueur seulement) : un par palier, plus un petit pois entre deux paliers
    if (!m.wild && !isLily && dotsShown > 0) {
      const total = dm.total;
      const dr = Math.max(R * 0.11, 2.5 * px);
      for (let d = 0; d < dotsShown; d++) {
        const ang = Math.PI * (0.16 + (0.68 * (d + 0.5)) / total);
        const ring = d % 2 ? 0.42 : 0.66;
        const x = m.x + Math.cos(ang) * R * ring;
        const y = -H - Math.sin(ang) * capH * ring;
        const k = (d === dotsShown - 1 ? lastDotScale : 1) * (dm.small && d === total - 1 ? 0.6 : 1);
        if (k > 0) g.fillStyle(PAL.dot).fillCircle(x, y, dr * k);
      }
    }
    if (isLily) {
      g.lineStyle(2.5 * px, PAL.outline).lineBetween(m.x, -H - capH * 0.2, m.x + R * 0.5, -H - capH * 0.75);
    }
  }

  /** Pied étiré à la hauteur H, chapeau calé sur le rayon de collision (bas du chapeau en -H). */
  private drawArt(
    sp: SpritePool,
    m: Mushroom,
    key: string,
    R: number,
    H: number,
    capH: number,
    colorU: number,
    lily: boolean,
  ): void {
    const k = (2 * R * 1.04) / ART.capW; // m par px de l'image (le contour déborde un peu)
    const st = sp.get(`mush-${key}-stem`);
    st.setOrigin(0.5, 1)
      .setPosition(m.x + ART.stemDx * k, 0.12)
      .setDisplaySize(ART.stemW * k, H + 0.12 + ART.stemOverlap * k);
    const capVis = capH * ART_CAP_K;
    const put = (kk: string, a: number) =>
      sp
        .get(`mush-${kk}-cap`)
        .setOrigin(0.5, 1)
        .setPosition(m.x, -H + 0.02 * R)
        .setDisplaySize(2 * R * 1.04, capVis)
        .setAlpha(a);
    // adoption d'un sauvage : la couleur du palier apparaît en fondu
    if (!lily && !m.wild && colorU < 1) {
      put('wild', 1);
      if (colorU > 0) put(key, colorU);
    } else put(key, 1);
  }

  /** Repères dessinés par-dessus l'image : chapeau visé, pois de palier, nervure du nénuphar. */
  private drawMarks(
    g: G,
    m: Mushroom,
    R: number,
    H: number,
    capH: number,
    px: number,
    targeted: boolean,
    dm: { total: number; small: boolean },
    dotsShown: number,
    lastDotScale: number,
    isLily: boolean,
  ): void {
    if (targeted) {
      const path = () => {
        g.beginPath();
        g.moveTo(m.x - R, -H);
        for (let k = 1; k <= 20; k++) {
          const t = Math.PI * (1 - k / 20);
          g.lineTo(m.x + Math.cos(t) * R, -H - Math.sin(t) * capH);
        }
        g.closePath();
      };
      g.lineStyle(9 * px, PAL.outline);
      path();
      g.strokePath();
      g.lineStyle(4 * px, PAL.aimHit);
      path();
      g.strokePath();
    }
    if (!m.wild && !isLily && dotsShown > 0) {
      const total = dm.total;
      const dr = Math.max(R * 0.11, 2.5 * px);
      for (let d = 0; d < dotsShown; d++) {
        const ang = Math.PI * (0.16 + (0.68 * (d + 0.5)) / total);
        const ring = d % 2 ? 0.42 : 0.62;
        const x = m.x + Math.cos(ang) * R * ring;
        const y = -H - Math.sin(ang) * capH * ring - capH * 0.06;
        const k = (d === dotsShown - 1 ? lastDotScale : 1) * (dm.small && d === total - 1 ? 0.6 : 1);
        if (k > 0) {
          g.fillStyle(PAL.dot).fillCircle(x, y, dr * k);
          g.lineStyle(1.5 * px, PAL.outline, 0.35).strokeCircle(x, y, dr * k);
        }
      }
    }
  }
}
