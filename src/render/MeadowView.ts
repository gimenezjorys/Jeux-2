import type Phaser from 'phaser';
import { CAVE, hash01, ICE_POND, PAL, THEMES, type Theme, WATER, WIND } from './palette';
import type { SpritePool } from './SpritePool';

/** Rectangle visible du monde, en mètres (y vers le haut : top > 0 au-dessus du sol, bottom < 0 sous le sol). */
export interface ViewRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  ppm: number;
  camX: number;
}

type G = Phaser.GameObjects.Graphics;

const FLOWER_STEP = 1.7;
/** Référence fixe pour la parallaxe, indépendante du zoom (px par mètre). */
const PARALLAX_PPM = 30;

/** Décor du Pré par code (DIRECTION_ARTISTIQUE §4-5) : ciel, collines, sol, fleurs, souche-porte, lance-pierres. */
/** Lance-pierre illustré (M20) : hauteur affichée (m) et écart des bouts de fourche (m). */
const SLING_ART_H = 2.33;
const SLING_ART_TIP = 0.64;
const FLOWERS = ['daisy', 'pinkflower', 'yellowflower'] as const;

export class MeadowView {
  /** accessoires illustrés (M20) au sol, sous les champignons ; nuages dans le ciel */
  props: SpritePool | null = null;
  clouds: SpritePool | null = null;
  /** couleurs du biome en cours */
  theme: Theme = THEMES[1];
  /** mares du biome en cours [début, fin] (m) */
  ponds: ReadonlyArray<readonly [number, number]> = [];
  /** Acte 2 : mares gelées (visuel seulement). */
  frozenPonds = false;

  private inPond(x: number, margin = 0): boolean {
    for (const [a, b] of this.ponds) if (x > a - margin && x < b + margin) return true;
    return false;
  }

  private art(key: string): boolean {
    return !!this.props?.has(`prop-${key}`);
  }

  /** Accessoire posé (origine en bas au centre), hauteur `h` en mètres. */
  private put(key: string, x: number, y: number, h: number, flip = false): Phaser.GameObjects.Image | null {
    const sp = this.props;
    if (!sp) return null;
    const im = sp.get(`prop-${key}`);
    const k = h / im.height;
    return im.setOrigin(0.5, 1).setPosition(x, y).setScale(k).setFlipX(flip);
  }

  /** Nuages illustrés, en parallaxe très lente, dans le haut du ciel (sous le HUD). */
  placeClouds(v: ViewRect): void {
    const sp = this.clouds;
    if (!sp?.has('prop-cloud') || !this.theme.clouds) return;
    const px = 1 / v.ppm;
    const step = 380;
    const off = v.camX * PARALLAX_PPM * 0.05;
    const wPx = (v.right - v.left) * v.ppm;
    const n0 = Math.floor(off / step) - 1;
    for (let n = n0; n * step - off < wPx + step; n++) {
      const sx = n * step - off + hash01(n * 31 + 3) * step * 0.6;
      const sy = 175 + hash01(n * 7 + 1) * 60;
      const w = 64 + hash01(n * 13 + 2) * 36;
      const im = sp.get('prop-cloud');
      im.setOrigin(0.5).setPosition(v.left + sx * px, -(v.top - sy * px));
      im.setScale((w * px) / im.width)
        .setAlpha(0.95)
        .setFlipX(n % 2 !== 0);
    }
  }
  /** Ciel, soleil et collines (derrière tout). */
  drawBack(g: G, v: ViewRect, codeHills = true): void {
    const w = v.right - v.left;
    const h = v.top - v.bottom;
    const T = this.theme;
    g.fillLinearGradient(0, -v.top, 0, 0, [T.skyTop, T.skyBottom]);
    g.fillRect(v.left - 1, -v.top - 1, w + 2, v.top + 2);
    // soleil : fixe à l'écran
    const px = 1 / v.ppm;
    // hors des compteurs du HUD (critique M13) : plus bas en portrait, plus à gauche en paysage
    const portrait = h * v.ppm > w * v.ppm;
    const sx = v.left + w * (portrait ? 0.8 : 0.68);
    const sy = -(v.top - h * (portrait ? 0.3 : 0.2));
    g.fillStyle(T.sun, 0.55).fillCircle(sx, sy, 46 * px);
    g.fillStyle(T.sun).fillCircle(sx, sy, 36 * px);
    // collines en parallaxe (taille constante à l'écran)
    if (!codeHills) return;
    this.hill(g, v, 0.12, T.hillFar, v.top * 0.42, v.top * 0.1, 0.0042, 1.3);
    this.hill(g, v, 0.3, T.hillNear, v.top * 0.24, v.top * 0.08, 0.0068, 4.1);
  }

  /**
   * Collines illustrées (M17) : images répétées en miroir, en parallaxe comme les collines dessinées.
   * `imgs` : réserve d'images d'une couche ; `f` : facteur de parallaxe ; `hk` : hauteur / haut de la vue.
   */
  placeHills(imgs: Phaser.GameObjects.Image[], v: ViewRect, f: number, hk: number, tint = 0xffffff): void {
    const first = imgs[0];
    if (!first) return;
    const tw = first.width;
    const th = first.height;
    const s = (v.top * hk) / th; // mètres par pixel de l'image
    const P = tw * s;
    const off = (v.camX * PARALLAX_PPM * f) / v.ppm;
    const n0 = Math.floor(off / P);
    const x0 = v.left - (off - n0 * P);
    imgs.forEach((im, i) => {
      const x = x0 + i * P;
      const on = x < v.right;
      im.setVisible(on);
      if (!on) return;
      im.setOrigin(0, 1)
        .setScale(s * 1.002, s)
        .setPosition(x, 0.05)
        .setTint(tint)
        .setFlipX((n0 + i) % 2 !== 0);
    });
  }

  private hill(g: G, v: ViewRect, f: number, color: number, base: number, amp: number, freq: number, ph: number): void {
    const px = 1 / v.ppm;
    const stepPx = 14;
    const n = Math.ceil(((v.right - v.left) * v.ppm) / stepPx) + 1;
    const off = v.camX * PARALLAX_PPM * f;
    g.fillStyle(color);
    g.lineStyle(3 * px, PAL.outline, 0.25);
    g.beginPath();
    g.moveTo(v.left, 0.2);
    for (let i = 0; i <= n; i++) {
      const sPx = i * stepPx;
      const u = sPx + off;
      const y = base + amp * (Math.sin(u * freq + ph) + 0.45 * Math.sin(u * freq * 2.3 + ph * 2));
      g.lineTo(v.left + sPx * px, -y);
    }
    g.lineTo(v.left + n * stepPx * px, 0.2);
    g.closePath();
    g.fillPath();
    g.strokePath();
  }

  /** Sol, herbe, fleurs, repères de distance (devant les collines, derrière les champignons). */
  drawGround(g: G, v: ViewRect, length: number): void {
    const px = 1 / v.ppm;
    const w = v.right - v.left;
    const T = this.theme;
    g.fillStyle(T.soil).fillRect(v.left - 1, 0, w + 2, -v.bottom + 2);
    // terre en couches : bande plus foncée en profondeur, cailloux clairs (positions fixes)
    g.fillStyle(T.soilDark, 0.55).fillRect(v.left - 1, 60 * px, w + 2, Math.max(0, -v.bottom + 2 - 60 * px));
    const j0 = Math.floor(v.left / 1.7) - 1;
    for (let j = j0; j <= Math.ceil(v.right / 1.7) + 1; j++) {
      const q = hash01(j * 13 + 5);
      if (q > 0.55) continue;
      const cx = j * 1.7 + hash01(j * 17) * 1.7;
      const cy = (26 + 70 * hash01(j * 19)) * px;
      if (cy > -v.bottom) continue;
      const rr = (3 + 4 * q) * px;
      g.fillStyle(T.soilLight).fillEllipse(cx, cy, rr * 2.4, rr * 1.6);
      g.lineStyle(2 * px, PAL.outline, 0.6).strokeEllipse(cx, cy, rr * 2.4, rr * 1.6);
    }
    // repères tous les 10 m, discrets dans la terre
    const k0 = Math.max(0, Math.ceil(v.left / 10));
    for (let k = k0; k * 10 <= Math.min(v.right, length); k++) {
      const big = k % 5 === 0;
      g.fillStyle(T.soilDark).fillRoundedRect(k * 10 - 2 * px, 16 * px, 4 * px, (big ? 16 : 8) * px, 2 * px);
    }
    // fleurs et touffes (positions fixes, tirées d'un hachage)
    const i0 = Math.floor(v.left / FLOWER_STEP) - 1;
    const i1 = Math.ceil(v.right / FLOWER_STEP) + 1;
    for (let i = i0; i <= i1; i++) {
      const r = hash01(i + 7);
      const x = i * FLOWER_STEP + hash01(i * 3 + 1) * FLOWER_STEP;
      if (this.inPond(x, 0.6)) continue;
      if (T.deco === 'crystals') {
        const q = hash01(i * 31 + 5);
        if (q < 0.18) this.crystal(g, x, px, i);
        else if (r < 0.35 && this.art('grass'))
          this.put('grass', x, 0.06, (16 + 6 * hash01(i * 9)) * px, hash01(i * 2) < 0.5);
        continue;
      }
      if (T.deco === 'reeds') {
        const q = hash01(i * 29 + 11);
        if (q < 0.3) this.reeds(g, x, px, i);
        else if (r < 0.5 && this.art('grass'))
          this.put('grass', x, 0.06, (20 + 8 * hash01(i * 9)) * px, hash01(i * 2) < 0.5);
        else if (r < 0.58 && this.art('bush')) this.put('bush', x, 0.1, (26 + 8 * hash01(i * 4)) * px);
        continue;
      }
      if (this.art('daisy') && r < 0.6) {
        if (r < 0.3)
          this.put(FLOWERS[Math.floor(hash01(i * 11) * 3)], x, 0.08, (24 + 10 * hash01(i * 5)) * px, hash01(i) < 0.5);
        else if (r < 0.52) this.put('grass', x, 0.06, (18 + 6 * hash01(i * 9)) * px, hash01(i * 2) < 0.5);
        else this.put('bush', x, 0.1, (30 + 10 * hash01(i * 4)) * px);
        continue;
      }
      if (r < 0.32) {
        const hgt = (10 + 8 * hash01(i * 5)) * px;
        g.lineStyle(2.5 * px, T.grass).lineBetween(x, 0, x, -hgt);
        const c = PAL.flowers[Math.floor(hash01(i * 11) * PAL.flowers.length)];
        g.fillStyle(c).fillCircle(x, -hgt, 4.5 * px);
        g.lineStyle(1.5 * px, PAL.outline).strokeCircle(x, -hgt, 4.5 * px);
        g.fillStyle(PAL.accent).fillCircle(x, -hgt, 1.8 * px);
      } else if (r < 0.6) {
        g.fillStyle(T.grassLight).fillCircle(x, 0, 6 * px);
        g.fillStyle(T.grassLight).fillCircle(x + 6 * px, 0, 4 * px);
      }
    }
    // bande d'herbe et trait du sol
    g.fillStyle(T.grass).fillRect(v.left - 1, 0, w + 2, 16 * px);
    g.fillStyle(T.grassLight).fillRect(v.left - 1, 0, w + 2, 5 * px);
    g.lineStyle(4 * px, PAL.outline).lineBetween(v.left - 1, 0, v.right + 1, 0);
    g.lineStyle(3 * px, PAL.outline).lineBetween(v.left - 1, 16 * px, v.right + 1, 16 * px);
    for (const [a, b] of this.ponds) if (b > v.left - 2 && a < v.right + 2) this.drawPond(g, a, b, px, v);
  }

  /** Touffe de roseaux à massettes (Marais), dessinée par code. */
  private reeds(g: G, x: number, px: number, i: number): void {
    for (let k = 0; k < 3; k++) {
      const xx = x + (k - 1) * 5 * px;
      const h = (26 + 16 * hash01(i * 7 + k)) * px;
      const lean = (hash01(i * 5 + k) - 0.5) * 8 * px;
      g.lineStyle(3 * px, WATER.reed).lineBetween(xx, 0, xx + lean, -h);
      if (k !== 1) {
        g.fillStyle(WATER.cattail).fillRoundedRect(xx + lean - 3 * px, -h - 2 * px, 6 * px, 13 * px, 3 * px);
        g.lineStyle(1.5 * px, PAL.outline).strokeRoundedRect(xx + lean - 3 * px, -h - 2 * px, 6 * px, 13 * px, 3 * px);
      }
    }
  }

  /** Grappe de cristaux lumineux (Grotte). */
  private crystal(g: G, x: number, px: number, i: number): void {
    const c = hash01(i * 3) < 0.5 ? CAVE.crystal : CAVE.crystal2;
    for (let k = 0; k < 3; k++) {
      const h = (14 + 14 * hash01(i * 7 + k)) * px;
      const w = (6 + 2 * k) * px;
      const xx = x + (k - 1) * 7 * px;
      g.fillStyle(c, 0.25).fillCircle(xx, -h * 0.5, h * 0.7);
      g.fillStyle(c).fillTriangle(xx - w / 2, 0, xx, -h, xx + w / 2, 0);
      g.lineStyle(1.5 * px, PAL.outline).strokeTriangle(xx - w / 2, 0, xx, -h, xx + w / 2, 0);
    }
  }

  /**
   * Vent des Crêtes : voile léger au-dessus de `y0` et traits animés dans le sens du vent,
   * en chevrons (arrière →, face ←) : le sens se lit à la forme, jamais à la couleur seule.
   */
  drawWind(g: G, zones: ReadonlyArray<readonly [number, number, 1 | -1]>, y0: number, v: ViewRect, time: number): void {
    const px = 1 / v.ppm;
    for (const [a, b, dir] of zones) {
      if (b < v.left || a > v.right) continue;
      const top = Math.max(v.top, y0 + 1);
      g.fillStyle(WIND.band, dir > 0 ? 0.2 : 0.12).fillRect(a, -top, b - a, top - y0);
      g.lineStyle(2 * px, WIND.line, 0.55);
      for (let x = a; x < b; x += 1.2) g.lineBetween(x, -y0, Math.min(x + 0.6, b), -y0);
      const span = b - a;
      const speed = 4; // m/s à l'écran
      for (let k = 0; k < 12; k++) {
        const y = y0 + 0.8 + (k % 4) * 1.4 + Math.floor(k / 4) * 0.5 + hash01(k * 7 + a) * 0.5;
        if (y > top) continue;
        const ph = ((((time / 1000) * speed * dir + hash01(k * 13 + b) * span) % span) + span) % span;
        const x = a + ph;
        const len = (40 + 20 * hash01(k)) * px;
        const x2 = x - dir * len;
        if (x2 < a || x2 > b) continue;
        g.lineStyle(4 * px, WIND.line, 0.9).lineBetween(x2, -y, x, -y);
        const hk = 9 * px;
        g.lineBetween(x, -y, x - dir * hk, -y - hk * 0.7).lineBetween(x, -y, x - dir * hk, -y + hk * 0.7);
      }
    }
  }

  /**
   * Courant ascendant des Crêtes (variante, livraison 2) : colonne pâle du sol jusqu'au vent, flèches qui montent,
   * même dessin que le vent tourné vers le haut ; éteinte (`spent`) une fois prise pendant le lancer.
   */
  drawUpdraft(g: G, a: number, b: number, y0: number, v: ViewRect, time: number, spent: boolean): void {
    if (b < v.left - 1 || a > v.right + 1) return;
    const px = 1 / v.ppm;
    g.fillStyle(WIND.band, spent ? 0.08 : 0.22).fillRect(a, -y0, b - a, y0);
    if (spent) return;
    const speed = 3;
    for (let k = 0; k < 8; k++) {
      const x = a + 0.6 + ((b - a - 1.2) * (k + 0.5)) / 8 + (hash01(k * 5 + a) - 0.5) * 0.4;
      const y = (((time / 1000) * speed + hash01(k * 11 + b) * y0) % y0) + 0.2;
      const len = (30 + 16 * hash01(k)) * px;
      if (y + len > y0) continue;
      g.lineStyle(4 * px, WIND.line, 0.9).lineBetween(x, -y, x, -(y + len));
      const hk = 8 * px;
      g.lineBetween(x, -(y + len), x - hk * 0.7, -(y + len - hk)).lineBetween(
        x,
        -(y + len),
        x + hk * 0.7,
        -(y + len - hk),
      );
    }
  }

  /** Voûte de la Grotte : roche du plafond jusqu'en haut de la vue, stalactites et cristaux. */
  drawVault(g: G, ceil: (x: number) => number, v: ViewRect): void {
    const px = 1 / v.ppm;
    const top = v.top + 1;
    const step = 0.5;
    const x0 = Math.floor(v.left / step) * step - step;
    g.fillStyle(CAVE.rock);
    g.beginPath();
    g.moveTo(x0, -top);
    for (let x = x0; x <= v.right + step; x += step) g.lineTo(x, -ceil(x));
    g.lineTo(v.right + step, -top);
    g.closePath();
    g.fillPath();
    // texture de la roche : galets plus sombres à positions fixes
    for (let j = Math.floor(v.left / 1.9) - 1; j <= Math.ceil(v.right / 1.9) + 1; j++) {
      const x = j * 1.9 + hash01(j * 17) * 1.2;
      const y = ceil(x) + 1 + hash01(j * 23) * Math.max(0, top - ceil(x) - 1);
      const rr = (8 + 14 * hash01(j * 29)) * px;
      g.fillStyle(PAL.outline, 0.18).fillEllipse(x, -y, rr * 2.2, rr * 1.4);
    }
    // bord du plafond
    g.lineStyle(4 * px, PAL.outline);
    g.beginPath();
    g.moveTo(x0, -ceil(x0));
    for (let x = x0; x <= v.right + step; x += step) g.lineTo(x, -ceil(x));
    g.strokePath();
    g.lineStyle(3 * px, CAVE.rockLight, 0.9);
    g.beginPath();
    g.moveTo(x0, -ceil(x0) - 6 * px);
    for (let x = x0; x <= v.right + step; x += step) g.lineTo(x, -ceil(x) - 6 * px);
    g.strokePath();
    // stalactites et cristaux (positions fixes)
    for (let j = Math.floor(v.left / 2.3) - 1; j <= Math.ceil(v.right / 2.3) + 1; j++) {
      const x = j * 2.3 + hash01(j * 5) * 1.5;
      const c = ceil(x);
      const q = hash01(j * 11 + 3);
      if (q < 0.55) {
        const h = (14 + 26 * hash01(j * 3)) * px;
        const w = (8 + 8 * q) * px;
        g.fillStyle(CAVE.rockLight).fillTriangle(x - w / 2, -c - 2 * px, x + w / 2, -c - 2 * px, x, -c + h);
        g.lineStyle(2 * px, PAL.outline).strokeTriangle(x - w / 2, -c - 2 * px, x + w / 2, -c - 2 * px, x, -c + h);
      } else if (q < 0.75) {
        const col = q < 0.65 ? CAVE.crystal : CAVE.crystal2;
        g.fillStyle(col, 0.3).fillCircle(x, -c + 10 * px, 18 * px);
        g.fillStyle(col).fillTriangle(x - 5 * px, -c, x + 5 * px, -c, x, -c + 20 * px);
        g.lineStyle(1.5 * px, PAL.outline).strokeTriangle(x - 5 * px, -c, x + 5 * px, -c, x, -c + 20 * px);
      }
    }
  }

  /** Voile de brume posé sur les collines (Marais, Crêtes). */
  drawMist(g: G, v: ViewRect): void {
    const a = this.theme.mist;
    if (a <= 0) return;
    const w = v.right - v.left;
    const h = v.top * 0.45;
    g.fillGradientStyle(0xffffff, 0xffffff, 0xffffff, 0xffffff, 0, 0, a, a);
    g.fillRect(v.left - 1, -h, w + 2, h);
  }

  /** Mare : eau qui creuse le sol, reflets, roseaux sur les bords (lisible sans texte). */
  private drawPond(g: G, a: number, b: number, px: number, v: ViewRect): void {
    const W = this.frozenPonds ? ICE_POND : WATER;
    const depth = 34 * px;
    const r = 10 * px;
    g.fillStyle(W.deep).fillRoundedRect(a, -2 * px, b - a, depth, { tl: 0, tr: 0, bl: r, br: r });
    g.fillStyle(W.top).fillRect(a, -2 * px, b - a, 9 * px);
    g.lineStyle(4 * px, PAL.outline);
    g.beginPath();
    g.moveTo(a, -2 * px);
    g.lineTo(a, depth - r - 2 * px);
    g.arc(a + r, depth - r - 2 * px, r, Math.PI, Math.PI / 2, true);
    g.lineTo(b - r, depth - 2 * px);
    g.arc(b - r, depth - r - 2 * px, r, Math.PI / 2, 0, true);
    g.lineTo(b, -2 * px);
    g.strokePath();
    // reflets : petits traits clairs à positions fixes
    const n = Math.floor((b - a) / 1.6);
    for (let i = 0; i < n; i++) {
      const x = a + 0.6 + i * 1.6 + hash01(i * 7 + Math.round(a)) * 0.6;
      if (x < v.left - 1 || x > v.right + 1) continue;
      const y = (14 + 12 * hash01(i * 3 + Math.round(b))) * px;
      if (this.frozenPonds) {
        // fissures : petit zigzag blanc
        g.lineStyle(2 * px, W.shine, 0.9);
        g.beginPath();
        g.moveTo(x, y - 6 * px);
        g.lineTo(x + 5 * px, y);
        g.lineTo(x + 2 * px, y + 5 * px);
        g.lineTo(x + 9 * px, y + 10 * px);
        g.strokePath();
      } else g.lineStyle(3 * px, W.shine, 0.75).lineBetween(x, y, x + 10 * px, y);
    }
    // roseaux et massettes aux deux bords
    for (const [x0, dir] of [
      [a, 1],
      [b, -1],
    ] as const) {
      for (let k = 0; k < 3; k++) {
        const x = x0 + dir * (0.15 + k * 0.28);
        const h = (34 + 12 * hash01(k + x0 * 3)) * px;
        const lean = dir * -4 * px;
        g.lineStyle(3 * px, W.reed).lineBetween(x, 0, x + lean, -h);
        if (k !== 1) {
          g.fillStyle(W.cattail).fillRoundedRect(x + lean - 3 * px, -h - 2 * px, 6 * px, 14 * px, 3 * px);
          g.lineStyle(1.5 * px, PAL.outline).strokeRoundedRect(x + lean - 3 * px, -h - 2 * px, 6 * px, 14 * px, 3 * px);
        }
      }
    }
  }

  /** Souche-porte au bout du biome (x = length). `glow` de 0 à 1. */
  drawDoor(g: G, x: number, px: number, glow: number): void {
    const w = 2.6;
    const h = 4.2;
    const lw = 4 * px;
    if (this.art('stump')) {
      if (glow > 0 && this.props?.has('glow')) {
        const gl = this.props.get('glow');
        gl.setOrigin(0.5)
          .setPosition(x + w / 2, -h / 2)
          .setDisplaySize(h * 2.4, h * 2.4)
          .setAlpha(0.8 * glow);
      }
      this.put('stump', x + w / 2, 0.15, h * 1.05);
      return;
    }
    if (glow > 0) g.fillStyle(PAL.accent, 0.35 * glow).fillCircle(x + w / 2, -h / 2, h * 0.9);
    g.fillStyle(PAL.wood).fillRoundedRect(x, -h, w, h, 0.3);
    g.lineStyle(lw, PAL.outline).strokeRoundedRect(x, -h, w, h, 0.3);
    g.fillStyle(PAL.woodLight).fillEllipse(x + w / 2, -h, w, 0.7);
    g.lineStyle(lw, PAL.outline).strokeEllipse(x + w / 2, -h, w, 0.7);
    g.lineStyle(2 * px, PAL.wood).strokeEllipse(x + w / 2, -h, w * 0.55, 0.36);
    // porte en arche
    const dw = 1.1;
    const dh = 1.8;
    const dx = x + (w - dw) / 2;
    g.fillStyle(glow > 0 ? PAL.accent : PAL.outline).fillRoundedRect(dx, -dh, dw, dh, {
      tl: 0.5,
      tr: 0.5,
      bl: 0,
      br: 0,
    });
    g.fillStyle(PAL.accent).fillCircle(dx + dw * 0.78, -dh * 0.45, 3.5 * px);
    // petite pousse sur la souche
    g.lineStyle(3 * px, PAL.grass).lineBetween(x + w * 0.3, -h, x + w * 0.3, -h - 0.5);
    g.fillStyle(PAL.seedLeaf).fillEllipse(x + w * 0.3 + 0.18, -h - 0.5, 0.36, 0.18);
  }

  /** Lance-pierre en brindille. `pouch` : position de la graine tenue (élastique tendu), sinon élastique au repos. */
  drawSling(g: G, x: number, px: number, pouch: { x: number; y: number } | null, art = true): void {
    const top = 1.0;
    const tipY = 2.05;
    const illus = art && this.art('sling');
    const dx = illus ? SLING_ART_TIP : 0.55;
    const tl = { x: x - dx, y: tipY };
    const tr = { x: x + dx, y: tipY };
    if (illus) {
      this.put('sling', x, 0.12, SLING_ART_H);
      if (pouch) g.lineStyle(5 * px, PAL.elastic).lineBetween(tr.x, -tr.y, pouch.x, -pouch.y);
      else {
        g.lineStyle(4 * px, PAL.elastic);
        g.beginPath();
        g.moveTo(tl.x, -tl.y);
        g.lineTo(x, -tipY + 0.18);
        g.lineTo(tr.x, -tr.y);
        g.strokePath();
      }
      return;
    }
    // élastique de derrière
    if (pouch) g.lineStyle(5 * px, PAL.elastic).lineBetween(tr.x, -tr.y, pouch.x, -pouch.y);
    const stroke = (x0: number, y0: number, x1: number, y1: number) => {
      g.lineStyle(11 * px, PAL.outline).lineBetween(x0, -y0, x1, -y1);
    };
    stroke(x, 0, x, top);
    stroke(x, top, tl.x, tl.y);
    stroke(x, top, tr.x, tr.y);
    g.lineStyle(6 * px, PAL.wood).lineBetween(x, 0, x, -top);
    g.lineBetween(x, -top, tl.x, -tl.y);
    g.lineBetween(x, -top, tr.x, -tr.y);
    for (const p of [tl, tr]) {
      g.fillStyle(PAL.woodLight).fillCircle(p.x, -p.y, 5 * px);
      g.lineStyle(2.5 * px, PAL.outline).strokeCircle(p.x, -p.y, 5 * px);
    }
    // petite feuille sur la brindille
    g.fillStyle(PAL.seedLeaf).fillEllipse(x + 0.22, -top * 0.55, 0.34, 0.16);
    if (!pouch) {
      g.lineStyle(4 * px, PAL.elastic);
      g.beginPath();
      g.moveTo(tl.x, -tl.y);
      g.lineTo(x, -tipY + 0.18);
      g.lineTo(tr.x, -tr.y);
      g.strokePath();
    }
  }

  /** Élastique de devant (dessiné après la graine). */
  drawSlingFront(g: G, x: number, px: number, pouch: { x: number; y: number }): void {
    const dx = this.art('sling') ? SLING_ART_TIP : 0.55;
    g.lineStyle(5 * px, PAL.elastic).lineBetween(x - dx, -2.05, pouch.x, -pouch.y);
  }

  /** Emplacement du relais encore éteint : petite butte. */
  drawRelaySpot(g: G, x: number, px: number): void {
    g.fillStyle(PAL.soil).fillEllipse(x, 0, 1.4, 0.6);
    g.lineStyle(3 * px, PAL.outline).strokeEllipse(x, 0, 1.4, 0.6);
    g.lineStyle(3 * px, PAL.grass).lineBetween(x, -0.25, x, -0.6);
    g.fillStyle(PAL.seedLeaf).fillEllipse(x + 0.12, -0.6, 0.24, 0.12);
  }

  /**
   * Plaque de cristal de la Grotte (variante, livraison 2) : grappe couleur bulle de pollen sous la voûte, sur toute
   * la largeur où un choc rend un battement ; éteinte (`spent`) une fois prise pendant le lancer.
   */
  drawCrystalPlate(
    g: G,
    a: number,
    e: number,
    ceil: (x: number) => number,
    px: number,
    time: number,
    spent: boolean,
  ): void {
    const glow = spent ? 0.12 : 0.28 + 0.1 * Math.sin(time / 260 + a);
    const n = Math.max(3, Math.round((e - a) / 0.75));
    for (let k = 0; k <= n; k++) {
      const x = a + ((e - a) * k) / n;
      const c = ceil(x);
      const h = (0.55 + 0.35 * hash01(k * 13 + a)) * (k % 2 ? 0.8 : 1.15);
      const w = 0.32;
      g.fillStyle(PAL.bubble, glow).fillCircle(x, -c + h * 0.5, 0.55);
      g.fillStyle(spent ? 0xd9d2b0 : PAL.bubble, spent ? 0.6 : 1).fillTriangle(x - w, -c, x + w, -c, x, -c + h);
      g.lineStyle(2 * px, PAL.outline, spent ? 0.4 : 0.9).strokeTriangle(x - w, -c, x + w, -c, x, -c + h);
      if (!spent) g.fillStyle(0xffffff, 0.75).fillTriangle(x - w * 0.5, -c, x - w * 0.1, -c, x - w * 0.3, -c + h * 0.5);
    }
  }

  /** Bulle de pollen (rayon de collision exact). */
  drawBubble(g: G, x: number, y: number, r: number, px: number, time: number): void {
    const a = 0.3 + 0.08 * Math.sin(time / 300 + x);
    g.fillStyle(PAL.bubble, a).fillCircle(x, -y, r);
    g.lineStyle(2.5 * px, PAL.outline, 0.55).strokeCircle(x, -y, r);
    g.fillStyle(0xffffff, 0.7).fillCircle(x - r * 0.4, -y - r * 0.4, r * 0.16);
  }
}
