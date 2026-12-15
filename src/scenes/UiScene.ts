import Phaser from 'phaser';
import { audio } from '../audio/AudioManager';
import type { UpgradeId } from '../core/types';
import { TUNING } from '../data/tuning';
import { maxLevel, UPGRADE_ORDER } from '../data/upgrades';
import { i18n, type StringKey, t } from '../i18n/i18n';
import { PAL } from '../render/palette';
import { nextPrice, offeredUpgrades } from '../sim/economy';
import { tierIndex } from '../sim/mushroom';
import { loadoutOf, slingX } from '../sim/run';
import type { GameScene } from './GameScene';
import * as I from './ui/icons';
import { type HudLayout, hudLayout, inside, type Rect } from './ui/layout';
import { dotSize, placeMark, trackSpan, trackStart } from './ui/miniTrack';

export type Modal = 'shop' | 'pause' | 'door' | null;

interface Zone {
  id: string;
  /** px CSS */
  r: Rect;
  act: () => void;
}

interface TextSlot {
  o: Phaser.GameObjects.Text;
  size: number;
  color: string;
  used: boolean;
}

const FONT = '"Baloo 2", Fredoka, "Trebuchet MS", system-ui, sans-serif';
const INK = '#2b1b3a';
const TEXT_POOL = 64;
/** hauteur d'une carte de la boutique (px CSS) */
const SHOP_ROW = 112;
const VOL_STEP = 0.1;

/**
 * HUD, bandeau de résultat, panneaux (boutique, pause, biome terminé) et main fantôme (GDD 2, 11).
 * Caméra à part, non zoomée ; tout est dessiné en px du jeu (= px CSS × densité).
 */
export class UiScene extends Phaser.Scene {
  private g!: Phaser.GameObjects.Graphics;
  private texts: TextSlot[] = [];
  private L!: HudLayout;
  private d = 1;
  modal: Modal = null;
  private zones: Zone[] = [];
  private focus = -1;
  private blockUntil = 0;
  private hover: { x: number; y: number } | null = null;
  private trackX0 = 0;
  private erase = 0;
  private erasedAt = -1e9;
  private openedAt = 0;
  private cardFx: { id: UpgradeId; ok: boolean; at: number } | null = null;
  /** carte dont l'aperçu est montré */
  private shopSel: UpgradeId = 'flaps';
  private shopSelAt = 0;
  private dailyShakeAt = -1e9;
  private flapsSeen = -1;
  private flapsPopAt = -1e9;
  /** panneau ouvert, ajusté à son contenu (px CSS) */
  private panel: Rect = { x: 0, y: 0, w: 0, h: 0 };

  constructor() {
    super('Ui');
  }

  private get gs(): GameScene {
    return this.scene.get('Game') as GameScene;
  }

  create(): void {
    this.g = this.add.graphics();
    for (let i = 0; i < TEXT_POOL; i++) {
      const o = this.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: INK, fontStyle: 'bold' })
        .setVisible(false);
      this.texts.push({ o, size: 16, color: INK, used: false });
    }
    const IE = Phaser.Input.Events;
    this.input.on(IE.POINTER_DOWN, (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on(IE.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
      this.hover = p.wasTouch ? null : { x: p.x / this.d, y: p.y / this.d };
    });
    this.layout();
  }

  private layout(): void {
    this.d = 1 / (this.scale.zoom || 1);
    this.L = hudLayout(this.scale.width / this.d, this.scale.height / this.d);
    this.cameras.main.setSize(this.scale.width, this.scale.height);
  }

  // ---------- API pour GameScene ----------
  /** Vrai si l'appui revient à l'interface (bouton, panneau ouvert, panneau qui vient de se fermer). */
  blocksPointer(p: Phaser.Input.Pointer): boolean {
    if (this.modal || this.time.now < this.blockUntil) return true;
    return this.zoneAt(p.x / this.d, p.y / this.d) !== null;
  }

  openShop(): void {
    this.shopSel = this.defaultCard();
    this.shopSelAt = this.time.now;
    this.openModal('shop');
  }

  openPause(): void {
    if (this.modal === 'pause') return;
    this.erase = 0;
    this.openModal('pause');
  }

  openDoor(): void {
    this.openModal('door');
  }

  closeModal(): void {
    if (!this.modal) return;
    if (this.modal === 'pause') this.gs.save();
    const wasDoor = this.modal === 'door';
    this.modal = null;
    this.focus = -1;
    this.blockUntil = this.time.now + 150;
    audio.play('close');
    if (wasDoor) this.gs.relaunch();
  }

  private openModal(m: Modal): void {
    this.gs.cancelAim();
    this.modal = m;
    this.focus = -1;
    this.openedAt = this.time.now;
    this.blockUntil = this.time.now + 150;
    audio.play('open');
  }

  /** Clavier quand un panneau est ouvert : Tab / Maj+Tab, Entrée ou Espace, Échap. */
  onKey(e: KeyboardEvent): void {
    const k = e.code;
    const zs = this.zones;
    if (k === 'Tab') {
      if (zs.length) this.focus = (this.focus + (e.shiftKey ? -1 : 1) + zs.length) % zs.length;
      // boutique : la carte qui reçoit le focus montre son aperçu
      const z = zs[this.focus];
      if (this.modal === 'shop' && z?.id.startsWith('card:')) z.act();
      audio.play('uiTap');
      return;
    }
    if ((k === 'Enter' || k === 'NumpadEnter' || k === 'Space') && !e.repeat) {
      const z = zs[this.focus] ?? (this.modal === 'door' ? zs[0] : undefined);
      if (z) z.act();
      return;
    }
    if (k === 'Escape' || (k === 'KeyP' && this.modal === 'pause') || (k === 'KeyB' && this.modal === 'shop')) {
      if (!e.repeat) this.closeModal();
    }
  }

  /** Zones actives en px CSS (crochet de test : cibles ≥ 48 px). */
  zonesCss(): Array<{ id: string } & Rect> {
    return this.zones.map((z) => ({ id: z.id, ...z.r }));
  }

  // ---------- appuis ----------
  private zoneAt(x: number, y: number): Zone | null {
    for (let i = this.zones.length - 1; i >= 0; i--) if (inside(this.zones[i].r, x, y)) return this.zones[i];
    return null;
  }

  private onDown(p: Phaser.Input.Pointer): void {
    const x = p.x / this.d;
    const y = p.y / this.d;
    const z = this.zoneAt(x, y);
    if (z) {
      this.blockUntil = this.time.now + 150;
      this.focus = this.modal ? this.zones.indexOf(z) : -1;
      z.act();
      return;
    }
    if (this.modal && this.time.now - this.openedAt > 200 && !inside(this.panel, x, y)) this.closeModal();
  }

  private zone(id: string, r: Rect, act: () => void): void {
    this.zones.push({ id, r, act });
  }

  // ---------- textes ----------
  private txt(
    s: string,
    x: number,
    y: number,
    size: number,
    ox = 0,
    oy = 0.5,
    color = INK,
  ): Phaser.GameObjects.Text | null {
    const slot = this.texts.find((k) => !k.used);
    if (!slot) return null;
    slot.used = true;
    const o = slot.o;
    const px = Math.round(size * this.d);
    if (slot.size !== px) {
      o.setFontSize(px);
      slot.size = px;
    }
    if (slot.color !== color) {
      o.setColor(color);
      slot.color = color;
    }
    o.setText(s)
      .setScale(1)
      .setOrigin(ox, oy)
      .setPosition(x * this.d, y * this.d)
      .setVisible(true);
    return o;
  }

  // ---------- image ----------
  update(time: number): void {
    this.layout();
    const g = this.g;
    g.clear();
    for (const s of this.texts) s.used = false;
    this.zones = [];
    const gs = this.gs;
    const ph = gs.phase;
    const inFlight = ph === 'flight' || ph === 'door';
    this.drawTrack(time);
    if (inFlight) this.drawFlightStats();
    else {
      this.drawSpores();
      this.drawObjectives();
    }
    this.drawFlaps(time);
    this.drawButtons(time, inFlight);
    if (ph === 'result' && !this.modal && time - gs.resultAt > 350) this.drawBanner(time);
    if (!this.modal) this.drawGhost(time);
    if (this.modal) {
      this.zones = [];
      // les textes du HUD passeraient au-dessus du panneau : seuls ceux du panneau restent
      for (const s of this.texts) s.used = false;
      this.drawModal(time);
    }
    for (const s of this.texts) if (!s.used && s.o.visible) s.o.setVisible(false);
  }

  /** Fond de bouton rond (px CSS). */
  private button(r: Rect, focused: boolean, fill = 0xffffff, alpha = 0.92, scale = 1): void {
    const d = this.d;
    const cx = (r.x + r.w / 2) * d;
    const cy = (r.y + r.h / 2) * d;
    const w = r.w * d * scale;
    const h = r.h * d * scale;
    this.g.fillStyle(fill, alpha).fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 14 * d);
    this.g.lineStyle(3 * d, PAL.outline).strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 14 * d);
    if (focused)
      this.g
        .lineStyle(4 * d, PAL.tiers[3])
        .strokeRoundedRect(cx - w / 2 - 5 * d, cy - h / 2 - 5 * d, w + 10 * d, h + 10 * d, 18 * d);
  }

  // ---------- mini-piste ----------
  private drawTrack(time: number): void {
    const gs = this.gs;
    const r = gs.run;
    const L = this.L;
    const d = this.d;
    const g = this.g;
    const T = L.track;
    const span = trackSpan(L.portrait);
    const sling = slingX(r);
    const inFlight = gs.phase === 'flight' || gs.phase === 'door';
    const seedX = inFlight || gs.phase === 'result' ? gs.flight.x : null;
    const target = trackStart(span, sling, seedX, r.biome.length);
    this.trackX0 += (target - this.trackX0) * (Math.abs(target - this.trackX0) > span ? 1 : 0.2);
    const x0 = this.trackX0;
    const edgeW = 78;
    const ix = T.x + 8;
    const iw = T.w - 16 - edgeW;
    const gy = T.y + T.h * 0.72;
    const toX = (u: number) => (ix + u * iw) * d;
    g.fillStyle(0xffffff, 0.75).fillRoundedRect(T.x * d, T.y * d, T.w * d, T.h * d, 10 * d);
    g.lineStyle(2.5 * d, PAL.outline).strokeRoundedRect(T.x * d, T.y * d, T.w * d, T.h * d, 10 * d);
    g.lineStyle(2 * d, PAL.grass).lineBetween(toX(0), gy * d, toX(1), gy * d);
    for (let m = Math.ceil(x0 / 10) * 10; m <= x0 + span; m += 10) {
      if (m < 0 || m > r.biome.length) continue;
      const u = (m - x0) / span;
      g.lineStyle(1.5 * d, PAL.outline, m % 50 === 0 ? 0.6 : 0.25).lineBetween(
        toX(u),
        gy * d,
        toX(u),
        (gy + (m % 50 === 0 ? 6 : 3)) * d,
      );
    }
    // relais (allumé ou non)
    const rel = placeMark(r.biome.relayX, x0, span);
    if (!rel.edge) I.sling(g, toX(rel.u), (gy - 7) * d, 14 * d, r.relayLit);
    // champignons : point de taille fixe selon le palier, pâle pour un sauvage
    for (const m of r.garden.mushrooms) {
      const pm = placeMark(m.x, x0, span);
      if (pm.edge) continue;
      const s = dotSize(tierIndex(m.mass)) * d;
      g.fillStyle(m.wild ? PAL.wild : PAL.tiers[tierIndex(m.mass)]).fillCircle(toX(pm.u), gy * d - s / 2, s / 2);
      g.lineStyle(1.5 * d, PAL.outline, m.wild ? 0.5 : 1).strokeCircle(toX(pm.u), gy * d - s / 2, s / 2);
    }
    // record
    if (r.best > 0) {
      const pm = placeMark(r.best, x0, span);
      if (!pm.edge) I.flag(g, toX(pm.u) + 4 * d, (gy - 9) * d, 16 * d, PAL.gold);
      else {
        // rappel dans le bandeau, contre le bord : sous la piste il chevauchait spores et objectifs
        const pw = 86;
        const px = pm.edge < 0 ? T.x + 4 : T.x + T.w - edgeW - 4 - pw;
        const cy = T.y + T.h / 2;
        g.fillStyle(0xffffff, 0.95).fillRoundedRect(px * d, (T.y + 4) * d, pw * d, (T.h - 8) * d, 8 * d);
        I.flag(g, (px + 10) * d, cy * d, 14 * d, PAL.gold);
        this.txt(`${Math.round(r.best)} m`, px + 20, cy, 24, 0, 0.5);
      }
    }
    // graine
    const sx = inFlight ? gs.flight.x : sling;
    const ps = placeMark(sx, x0, span);
    I.seed(g, toX(ps.u), (gy - 9) * d, 13 * d);
    // porte : dans la fenêtre, ou rappelée au bord droit avec sa distance
    const pd = placeMark(r.biome.length, x0, span);
    if (!pd.edge) I.door(g, toX(pd.u), (gy - 9) * d, 16 * d, r.doorReached);
    const ex = T.x + T.w - edgeW;
    g.lineStyle(1.5 * d, PAL.outline, 0.4).lineBetween(ex * d, (T.y + 5) * d, ex * d, (T.y + T.h - 5) * d);
    I.door(g, (ex + 13) * d, (T.y + T.h / 2) * d, 18 * d, r.doorReached);
    this.txt(`${Math.round(r.biome.length)}`, ex + 24, T.y + T.h / 2, 24, 0, 0.5);
    void time;
  }

  // ---------- HUD ----------
  private drawSpores(): void {
    const S = this.L.spores;
    const d = this.d;
    I.spore(this.g, (S.x + 16) * d, (S.y + S.h / 2) * d, 28 * d);
    this.txt(i18n.formatInt(this.gs.run.spores), S.x + 36, S.y + S.h / 2, 24);
  }

  private drawFlightStats(): void {
    const F = this.L.flight;
    const d = this.d;
    const f = this.gs.flight;
    this.txt(`${Math.min(f.x, this.gs.run.biome.length).toFixed(1)} m`, F.x, F.y + F.h / 2, 26);
    I.bounces(this.g, (F.x + 140) * d, (F.y + F.h / 2) * d, 26 * d);
    this.txt(String(f.bounces), F.x + 160, F.y + F.h / 2, 24);
  }

  private drawObjectives(): void {
    const d = this.d;
    // un emplacement vide (objectif retiré, remplacé au lancer suivant) ne laisse pas de trou
    const act = this.gs.run.objectives.active.filter((o) => !!o);
    this.L.objectives.forEach((R, i) => {
      const o = act[i];
      if (!o) return;
      this.g.fillStyle(0xffffff, 0.75).fillRoundedRect(R.x * d, (R.y + 2) * d, R.w * d, (R.h - 4) * d, 10 * d);
      this.g
        .lineStyle(2 * d, PAL.outline, 0.7)
        .strokeRoundedRect(R.x * d, (R.y + 2) * d, R.w * d, (R.h - 4) * d, 10 * d);
      const narrow = R.w < 80;
      I.objective(this.g, o.type, (R.x + (narrow ? 13 : 20)) * d, (R.y + R.h / 2) * d, (narrow ? 20 : 26) * d);
      const n = o.type === 'distance' ? `${o.target}` : String(o.target);
      this.txt(n, R.x + (narrow ? 24 : 38), R.y + R.h / 2, 24);
    });
  }

  private drawFlaps(time: number): void {
    const gs = this.gs;
    const lo = loadoutOf(gs.run);
    const inFlight = gs.phase === 'flight' || gs.phase === 'door';
    const full = inFlight ? gs.flight.flapsLeft : lo.flapsMax;
    const dim = inFlight ? Math.max(0, lo.flapsMax - gs.flight.flapsLeft) : 0;
    if (lo.flapsMax !== this.flapsSeen) {
      if (this.flapsSeen >= 0 && lo.flapsMax > this.flapsSeen) this.flapsPopAt = time;
      this.flapsSeen = lo.flapsMax;
    }
    const n = full + dim;
    if (n === 0) return;
    const F = this.L.flaps;
    const d = this.d;
    // lancer 3 avec Battements : l'aile pulse en vol (GDD 2)
    const hint = inFlight && gs.run.launches === 2 && lo.flapsMax > 0;
    const pulse = hint ? 1 + 0.18 * Math.abs(Math.sin((time - gs.launchAt) / 160)) : 1;
    const pop = time - this.flapsPopAt < 500 ? 1 + 0.6 * (1 - (time - this.flapsPopAt) / 500) : 1;
    const s = 30;
    const step = 34;
    const fits = Math.floor(F.w / step);
    const cy = F.y + F.h / 2;
    if (n > fits) {
      const cx = this.L.portrait ? F.x + F.w / 2 - 20 : F.x + s / 2 + 4;
      I.wing(this.g, cx * d, cy * d, s * d * pulse * pop, full === 0);
      this.txt(`×${full}`, cx + 22, cy, 24);
      return;
    }
    const x0 = this.L.portrait ? F.x + (F.w - n * step) / 2 + step / 2 : F.x + s / 2 + 4;
    for (let i = 0; i < n; i++) {
      const k = i === n - 1 ? pop : 1;
      I.wing(this.g, (x0 + i * step) * d, cy * d, s * d * pulse * k, i >= full);
    }
  }

  private drawButtons(time: number, inFlight: boolean): void {
    const L = this.L;
    const d = this.d;
    const g = this.g;
    // en vol, seule la pause reste active (GDD 11)
    this.button(L.pause, false, 0xffffff, inFlight ? 0.6 : 0.92);
    I.pause(g, (L.pause.x + L.pause.w / 2) * d, (L.pause.y + L.pause.h / 2) * d, 30 * d);
    this.zone('pause', L.pause, () => this.openPause());
    if (inFlight) return;
    const r = this.gs.run;
    const canBuy = offeredUpgrades(r.levels).some((id) => (nextPrice(r.levels, id) ?? Infinity) <= r.spores);
    const pulse = canBuy ? 1 + 0.08 * Math.sin(time / 140) : 1;
    this.button(L.shop, false, canBuy ? 0xfff3a0 : 0xffffff, 0.95, pulse);
    if (canBuy) {
      const a = 0.5 + 0.5 * Math.sin(time / 140);
      g.lineStyle(4 * d, PAL.gold, a).strokeRoundedRect(
        (L.shop.x - 6) * d,
        (L.shop.y - 6) * d,
        (L.shop.w + 12) * d,
        (L.shop.h + 12) * d,
        18 * d,
      );
    }
    I.shop(g, (L.shop.x + L.shop.w / 2) * d, (L.shop.y + L.shop.h / 2) * d, 36 * d * pulse);
    this.zone('shop', L.shop, () => this.openShop());
    // lancer du jour : visible et cadenassé dès le début (GDD 2, 8.2)
    const sh = time - this.dailyShakeAt < 300 ? Math.sin((time - this.dailyShakeAt) / 25) * 4 : 0;
    this.button({ ...L.daily, x: L.daily.x + sh }, false, 0xeeeeee, 0.85);
    I.daily(g, (L.daily.x + sh + L.daily.w / 2) * d, (L.daily.y + L.daily.h / 2 + 4) * d, 38 * d, true);
    this.zone('daily', L.daily, () => {
      this.dailyShakeAt = this.time.now;
      audio.play('deny');
    });
  }

  /** Bandeau de résultat : distance, rebonds, spores gagnées ; un toucher relance. */
  private drawBanner(time: number): void {
    const res = this.gs.last;
    if (!res) return;
    const B = this.L.banner;
    const d = this.d;
    const g = this.g;
    const age = time - this.gs.resultAt - 350;
    const k = Math.min(1, age / 200);
    const y = B.y - (1 - k) * 20;
    g.fillStyle(0xffffff, 0.9 * k).fillRoundedRect(B.x * d, y * d, B.w * d, B.h * d, 18 * d);
    g.lineStyle(3 * d, PAL.outline, k).strokeRoundedRect(B.x * d, y * d, B.w * d, B.h * d, 18 * d);
    const row = y + 40;
    // colonnes : la distance (« 123.4 m ») est le nombre le plus large
    const c2 = B.w * 0.4;
    const c3 = B.w * 0.68;
    I.flag(g, (B.x + 22) * d, row * d, 26 * d, res.record ? PAL.gold : PAL.tiers[0]);
    this.txt(`${res.x.toFixed(1)} m`, B.x + 38, row, 24);
    if (res.record) I.star(g, (B.x + 14) * d, (row - 22) * d, 18 * d);
    I.bounces(g, (B.x + c2 + 16) * d, row * d, 26 * d);
    this.txt(String(this.gs.flight.bounces), B.x + c2 + 34, row, 24);
    I.spore(g, (B.x + c3 + 14) * d, row * d, 26 * d);
    this.txt(`+${i18n.formatInt(res.gain)}`, B.x + c3 + 30, row, 24);
    // objectifs remplis : icône + récompense
    const row2 = y + 84;
    res.completed.forEach((c, i) => {
      const x = B.x + 24 + i * 96;
      I.objective(g, c.type, x * d, row2 * d, 22 * d);
      this.txt(`+${c.reward}`, x + 16, row2, 24);
    });
    // relancer : petit triangle qui palpite
    const p = 1 + 0.12 * Math.sin(time / 180);
    I.play(g, (B.x + B.w - 28) * d, row2 * d, 30 * d * p);
  }

  /** Main fantôme : « tirer en arrière puis lâcher » avant le premier lâcher. */
  private drawGhost(time: number): void {
    const gs = this.gs;
    const d = this.d;
    const g = this.g;
    const L = this.L;
    if (gs.phase === 'aim' && gs.run.launches === 0 && !gs.aiming) {
      const cyc = (time % 2600) / 2600;
      const x0 = L.cssW * (L.portrait ? 0.62 : 0.58);
      const y0 = L.cssH * (L.portrait ? 0.4 : 0.38);
      const pull = Math.min(L.cssW, L.cssH) * 0.3 * 0.75;
      let u = 0;
      let pressed = false;
      let alpha = 0.92;
      if (cyc < 0.12) alpha = 0.92 * (cyc / 0.12);
      else if (cyc < 0.2) pressed = true;
      else if (cyc < 0.55) {
        pressed = true;
        u = (cyc - 0.2) / 0.35;
        u = 0.5 - 0.5 * Math.cos(Math.PI * u);
      } else if (cyc < 0.65) {
        pressed = true;
        u = 1;
      } else {
        u = 1;
        alpha = 0.92 * Math.max(0, 1 - (cyc - 0.65) / 0.25);
      }
      const hx = x0 - u * pull * 0.7;
      const hy = y0 + u * pull * 0.7;
      if (pressed && u > 0) {
        g.lineStyle(5 * d, PAL.outline, 0.45).lineBetween(x0 * d, y0 * d, hx * d, hy * d);
        g.fillStyle(0xffffff, 0.8).fillCircle(x0 * d, y0 * d, 6 * d);
      }
      if (alpha > 0.02) I.hand(g, hx * d, hy * d, 64 * d, pressed, alpha);
    }
    // le battement est enseigné en vol, au bon moment, par GameScene (indice et main près de la graine)
  }

  // ---------- panneaux ----------
  private drawModal(time: number): void {
    const d = this.d;
    const g = this.g;
    const LP = this.L.panel;
    const h = Math.min(LP.h, this.modal === 'door' ? 390 : LP.h);
    this.panel = this.modal === 'shop' ? this.shopGeom().P : { ...LP, y: LP.y + (LP.h - h) / 2, h };
    const P = this.panel;
    g.fillStyle(PAL.outline, 0.35).fillRect(0, 0, this.scale.width, this.scale.height);
    g.fillStyle(0xfffaf0, 0.97).fillRoundedRect(P.x * d, P.y * d, P.w * d, P.h * d, 22 * d);
    g.lineStyle(4 * d, PAL.outline).strokeRoundedRect(P.x * d, P.y * d, P.w * d, P.h * d, 22 * d);
    if (this.modal === 'shop') this.drawShop(time);
    else if (this.modal === 'pause') this.drawPause(time);
    else if (this.modal === 'door') this.drawDoorPanel(time);
    if (this.focus >= this.zones.length) this.focus = -1;
    const f = this.zones[this.focus];
    if (f)
      g.lineStyle(4 * d, PAL.tiers[3]).strokeRoundedRect(
        (f.r.x - 4) * d,
        (f.r.y - 4) * d,
        (f.r.w + 8) * d,
        (f.r.h + 8) * d,
        14 * d,
      );
  }

  private closeButton(): void {
    const P = this.panel;
    const r = { x: P.x + P.w - 56, y: P.y + 8, w: 48, h: 48 };
    this.zone('close', r, () => this.closeModal());
    I.close(this.g, (r.x + 24) * this.d, (r.y + 24) * this.d, 30 * this.d);
  }

  /** Panneau de la boutique : liste des cartes et aperçu (à droite en paysage, au-dessus en portrait). */
  private shopGeom(): { P: Rect; rows: Rect[]; prev: Rect } {
    const L = this.L;
    const port = L.portrait;
    const avail = L.cssH - 2 * Math.max(Math.round(L.cssH * 0.08), 12);
    const head = 58;
    const gap = 8;
    const prevH = port ? 150 : 0;
    const fixed = head + (port ? prevH + 10 : 0) + 3 * gap + 14;
    const rowH = Math.max(84, Math.min(SHOP_ROW, (avail - fixed) / 4));
    const w = Math.min(port ? 420 : 860, L.safe.w);
    const h = Math.min(avail, fixed + 4 * rowH);
    const P = { x: (L.cssW - w) / 2, y: (L.cssH - h) / 2, w, h };
    const prevW = port ? P.w - 24 : Math.min(300, P.w * 0.36);
    const top = P.y + head + (port ? prevH + 10 : 0);
    const rw = port ? P.w - 24 : P.w - 36 - prevW;
    const rows = UPGRADE_ORDER.map((_, i) => ({ x: P.x + 12, y: top + i * (rowH + gap), w: rw, h: rowH }));
    const prev = port
      ? { x: P.x + 12, y: P.y + head, w: prevW, h: prevH }
      : { x: P.x + 24 + rw, y: top, w: prevW, h: 4 * rowH + 3 * gap };
    return { P, rows, prev };
  }

  /** Texte réduit si besoin pour tenir dans `maxW` (px CSS). */
  private fit(o: Phaser.GameObjects.Text | null, maxW: number): void {
    if (o && o.width > maxW * this.d) o.setScale((maxW * this.d) / o.width);
  }

  private upName(id: UpgradeId): string {
    return t(`upgrade.${id}.name` as StringKey);
  }

  /** Valeur de jeu au niveau `lv` (nombre affiché, déjà formaté). */
  private upValue(id: UpgradeId, lv: number): string {
    const loc = i18n.lang === 'fr' ? 'fr-FR' : 'en-US';
    if (id === 'flaps') return String(lv);
    if (id === 'tempo')
      return (TUNING.perfectWindow + TUNING.perfectWindowPerTempo * lv).toLocaleString(loc, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    if (id === 'spring') return i18n.formatInt(TUNING.springPerLevel * lv);
    return i18n.formatInt(Math.round(TUNING.wideCapPerLevel * lv * 100));
  }

  /** « 1 → 2 », ou la seule valeur au niveau maximal. */
  private upEffect(id: UpgradeId, lv: number): string {
    if (lv >= maxLevel(id)) return t(`shop.${id}.one` as StringKey, { a: this.upValue(id, lv) });
    return t(`shop.${id}.value` as StringKey, { a: this.upValue(id, lv), b: this.upValue(id, lv + 1) });
  }

  private drawShop(time: number): void {
    const gs = this.gs;
    const r = gs.run;
    const d = this.d;
    const g = this.g;
    const { P, rows, prev } = this.shopGeom();
    I.spore(g, (P.x + 30) * d, (P.y + 30) * d, 28 * d);
    this.txt(i18n.formatInt(r.spores), P.x + 50, P.y + 30, 26);
    // tant que les Ailes ne sont pas achetées, seule leur carte est proposée (GDD 6.2) : les autres
    // restent visibles, verrouillées, pour montrer la suite
    const locked0 = r.levels.flaps === 0;
    if (locked0 || !UPGRADE_ORDER.includes(this.shopSel)) this.shopSel = 'flaps';
    for (const [i, id] of UPGRADE_ORDER.entries()) {
      const rr = rows[i];
      const lv = r.levels[id];
      const locked = locked0 && id !== 'flaps';
      const price = nextPrice(r.levels, id);
      const afford = !locked && price !== null && price <= r.spores;
      const sel = !locked && this.shopSel === id;
      const fx = this.cardFx?.id === id ? time - this.cardFx.at : 1e9;
      const shake = this.cardFx && !this.cardFx.ok && fx < 300 ? Math.sin(fx / 25) * 5 : 0;
      const bump = this.cardFx?.ok && fx < 300 ? 1 + 0.04 * Math.sin((Math.PI * fx) / 300) : 1;
      const cr = { ...rr, x: rr.x + shake };
      if (!locked) this.zone(`card:${id}`, rr, () => this.selectCard(id));
      // à la souris, survoler une carte montre son aperçu
      if (!locked && this.hover && inside(rr, this.hover.x, this.hover.y) && this.shopSel !== id) {
        this.shopSel = id;
        this.shopSelAt = time;
      }
      this.button(cr, false, locked ? 0xece6dc : sel ? 0xfff6d0 : 0xffffff, 1, bump);
      if (sel)
        g.lineStyle(4 * d, PAL.gold).strokeRoundedRect(
          (cr.x - 3) * d,
          (cr.y - 3) * d,
          (cr.w + 6) * d,
          (cr.h + 6) * d,
          16 * d,
        );
      const ix = cr.x + 30;
      const iy = cr.y + Math.min(34, cr.h * 0.36);
      I.upgrade(g, id, ix * d, iy * d, 44 * d);
      if (locked) {
        g.fillStyle(0xece6dc, 0.55).fillCircle(ix * d, iy * d, 26 * d);
        I.lock(g, (ix + 12) * d, (iy + 12) * d, 24 * d);
      }
      const tx = cr.x + 60;
      // bouton d'achat : prix bien visible, ou « Max »
      const bw = this.L.portrait ? 122 : 150;
      const b = { x: cr.x + cr.w - 8 - bw, y: cr.y + 6, w: bw, h: 52 };
      const ink = locked ? '#8a8078' : INK;
      const nameO = this.txt(this.upName(id), tx, cr.y + 24, 19, 0, 0.5, ink);
      this.fit(nameO, b.x - 8 - tx);
      const line2 = cr.y + cr.h - 38;
      const line3 = cr.y + cr.h - 14;
      if (locked) {
        const o = this.txt(t('shop.locked'), tx, line2 + 4, 17, 0, 0.5, '#7a6a5a');
        this.fit(o, cr.x + cr.w - 10 - tx);
        continue;
      }
      if (price === null) {
        this.button(b, false, 0xd8f5c8, 1);
        I.star(g, (b.x + 26) * d, (b.y + b.h / 2) * d, 26 * d);
        this.txt(t('shop.max'), b.x + 46, b.y + b.h / 2, 24);
      } else {
        this.zone(`buy:${id}`, b, () => this.buy(id));
        const pulse = afford ? 1 + 0.03 * Math.sin(time / 160) : 1;
        this.button(b, false, afford ? 0xffe27a : 0xe4e0da, 1, pulse);
        I.spore(g, (b.x + 24) * d, (b.y + b.h / 2) * d, 26 * d);
        const po = this.txt(i18n.formatInt(price), b.x + 42, b.y + b.h / 2, 26, 0, 0.5, afford ? INK : '#8a8078');
        this.fit(po, b.w - 48);
      }
      // effet chiffré : niveau actuel → suivant
      const missW = !afford && price !== null ? 96 : 0;
      const vo = this.txt(this.upEffect(id, lv), tx, line2, 24);
      this.fit(vo, cr.x + cr.w - 10 - missW - tx);
      if (missW && price !== null) {
        const mo = this.txt(
          t('shop.missing', { n: i18n.formatInt(price - r.spores) }),
          cr.x + cr.w - 10,
          line2,
          24,
          1,
          0.5,
          '#b03a3a',
        );
        this.fit(mo, missW);
      }
      const unknown = id === 'tempo' && !gs.perfectKnown;
      let ux = tx;
      if (unknown) {
        // Tempo ne sert qu'au rebond parfait : on le signale tant qu'il n'a jamais été réussi
        g.fillStyle(PAL.gold).fillCircle((tx + 8) * d, line3 * d, 8 * d);
        g.lineStyle(2 * d, PAL.outline).strokeCircle((tx + 8) * d, line3 * d, 8 * d);
        ux += 22;
      }
      const uo = this.txt(
        t(unknown ? 'shop.tempo.unitNew' : (`shop.${id}.unit` as StringKey)),
        ux,
        line3,
        15,
        0,
        0.5,
        '#5a4a68',
      );
      this.fit(uo, cr.x + cr.w - 10 - ux);
    }
    this.drawPreview(prev, this.shopSel, time);
    this.closeButton();
  }

  private selectCard(id: UpgradeId): void {
    if (this.shopSel !== id) audio.play('uiTap');
    this.shopSel = id;
    this.shopSelAt = this.time.now;
  }

  /** Carte choisie à l'ouverture : la première qu'on peut payer, sinon la première proposée. */
  private defaultCard(): UpgradeId {
    const r = this.gs.run;
    const offered = offeredUpgrades(r.levels);
    return offered.find((id) => (nextPrice(r.levels, id) ?? Infinity) <= r.spores) ?? offered[0] ?? 'flaps';
  }

  /** Aperçu animé avant / après de la carte choisie (exagéré : le chiffre donne l'échelle réelle). */
  private drawPreview(R: Rect, id: UpgradeId, time: number): void {
    const d = this.d;
    const g = this.g;
    const gs = this.gs;
    const lv = gs.run.levels[id];
    const max = maxLevel(id);
    g.fillStyle(0xe9f6ff, 1).fillRoundedRect(R.x * d, R.y * d, R.w * d, R.h * d, 14 * d);
    g.lineStyle(2.5 * d, PAL.outline, 0.6).strokeRoundedRect(R.x * d, R.y * d, R.w * d, R.h * d, 14 * d);
    const port = this.L.portrait;
    const nameH = port ? 0 : 34;
    if (!port) {
      const o = this.txt(this.upName(id), R.x + R.w / 2, R.y + 20, 20, 0.5, 0.5);
      this.fit(o, R.w - 16);
    }
    const capH = 34;
    const area = { x: R.x + 8, y: R.y + nameH + 24, w: R.w - 16, h: R.h - nameH - 24 - capH };
    const unknown = id === 'tempo' && !gs.perfectKnown;
    const cap = this.txt(
      t(unknown ? 'shop.perfectHow' : (`upgrade.${id}.tip` as StringKey)),
      R.x + R.w / 2,
      R.y + R.h - capH / 2 - 2,
      15,
      0.5,
      0.5,
      '#3a2a4a',
    );
    this.fit(cap, R.w - 16);
    const cyc = ((time - this.shopSelAt) % 1800) / 1800;
    if (lv >= max) {
      this.txt(t('shop.max'), R.x + 12, R.y + nameH + 12, 16, 0, 0.5, '#3a7a3a');
      this.drawScene(id, lv, lv, area, cyc, false);
      return;
    }
    const dark = '#5a4a68';
    const green = '#2f7a2f';
    if (port) {
      // avant | après, côte à côte
      const hw = (area.w - 20) / 2;
      const left = { x: area.x, y: area.y, w: hw, h: area.h };
      const right = { x: area.x + hw + 20, y: area.y, w: hw, h: area.h };
      this.txt(t('shop.before'), left.x + hw / 2, area.y - 10, 15, 0.5, 0.5, dark);
      this.txt(t('shop.after'), right.x + hw / 2, area.y - 10, 15, 0.5, 0.5, green);
      const ax = area.x + hw + 10;
      const ay = area.y + area.h / 2;
      g.fillStyle(PAL.outline).fillTriangle(
        (ax - 6) * d,
        (ay - 8) * d,
        (ax - 6) * d,
        (ay + 8) * d,
        (ax + 6) * d,
        ay * d,
      );
      this.drawScene(id, lv, lv, left, cyc, false);
      this.drawScene(id, lv + 1, lv, right, cyc, true);
      return;
    }
    // paysage : avant au-dessus, après en dessous
    const hh = (area.h - 24) / 2;
    const top = { x: area.x, y: area.y + 4, w: area.w, h: hh - 4 };
    const bot = { x: area.x, y: area.y + hh + 28, w: area.w, h: hh - 4 };
    this.txt(t('shop.before'), area.x + 4, area.y - 6, 16, 0, 0.5, dark);
    this.txt(t('shop.after'), area.x + 4, bot.y - 10, 16, 0, 0.5, green);
    const ax = area.x + area.w / 2;
    const ay = area.y + hh + 12;
    g.fillStyle(PAL.outline).fillTriangle((ax - 8) * d, (ay - 6) * d, (ax + 8) * d, (ay - 6) * d, ax * d, (ay + 6) * d);
    this.drawScene(id, lv, lv, top, cyc, false);
    this.drawScene(id, lv + 1, lv, bot, cyc, true);
  }

  /** Petite scène dessinée par code pour un niveau `lv` (`from` : niveau d'avant, pour les fantômes). */
  private drawScene(id: UpgradeId, lv: number, from: number, A: Rect, u: number, after: boolean): void {
    const d = this.d;
    const g = this.g;
    const cx = A.x + A.w / 2;
    const ground = A.y + A.h - 4;
    // échelle de la scène : l'aperçu est plus grand en paysage
    const k = Math.max(0.8, Math.min(1.8, Math.min(A.w / 130, A.h / 90)));
    g.lineStyle(2 * d, PAL.grass).lineBetween((A.x + 6) * d, ground * d, (A.x + A.w - 6) * d, ground * d);
    const ease = (k: number) => 1 - (1 - k) * (1 - k);
    if (id === 'flaps') {
      // la graine et ses ailes ; l'aile ajoutée arrive en sautant
      const sy = A.y + A.h * 0.42 - Math.abs(Math.sin(u * Math.PI * 2)) * 6 * k;
      I.seed(g, cx * d, sy * d, 30 * k * d);
      const n = Math.max(lv, 0);
      const s = Math.min(22 * k, (A.w - 8) / Math.max(n, 1));
      for (let j = 0; j < n; j++) {
        const isNew = after && j === n - 1;
        const pop = isNew ? Math.min(1, Math.max(0, (u - 0.15) / 0.3)) : 1;
        if (pop <= 0) continue;
        const wx = cx + (j - (n - 1) / 2) * s;
        const wy = sy + 30 * k;
        if (isNew) g.fillStyle(PAL.gold, 0.5 * pop).fillCircle(wx * d, wy * d, s * 0.6 * d);
        I.wing(g, wx * d, wy * d, s * 0.95 * pop * d);
      }
      return;
    }
    if (id === 'spring') {
      // la graine rebondit : plus haut après (hauteur exagérée) ; repère pointillé de l'ancienne hauteur
      const my = ground - 16 * k;
      const capY = my - 17 * k;
      I.mushroom(g, cx * d, my * d, 40 * k * d, PAL.tiers[0], 1);
      const span = capY - 10 * k - (A.y + 8);
      const hOf = (l: number) => Math.min(1, 0.3 + 0.14 * l) * span;
      const hgt = hOf(lv);
      const q = Math.abs(Math.sin(u * Math.PI * 2));
      const sy = capY - 10 * k - hgt * (1 - (1 - q) * (1 - q));
      I.seed(g, cx * d, sy * d, 22 * k * d);
      const mark = (y: number, color: number, dashed: boolean) => {
        const x0 = cx - 34 * k;
        const x1 = cx + 34 * k;
        const n = dashed ? 8 : 1;
        for (let j = 0; j < n; j += dashed ? 2 : 1) {
          const a = x0 + ((x1 - x0) * j) / n;
          const b = x0 + ((x1 - x0) * (j + 1)) / n;
          g.lineStyle(3 * d, color, 0.85).lineBetween(a * d, y * d, b * d, y * d);
        }
      };
      if (after) mark(capY - 10 * k - hOf(from), PAL.outline, true);
      mark(capY - 10 * k - hgt, after ? 0x2f9a2f : PAL.outline, false);
      return;
    }
    if (id === 'wideCap') {
      // chapeau élargi (exagéré ×4) et contour fantôme de l'ancien
      const base = Math.min(A.w * 0.22, A.h * 0.45);
      const rad = (l: number) => Math.min(A.w * 0.48, base * (1 + TUNING.wideCapPerLevel * 4 * l));
      const r1 = after ? rad(from) + (rad(lv) - rad(from)) * ease(Math.min(1, u * 2.5)) : rad(lv);
      const y0 = ground - 16 * k;
      g.fillStyle(PAL.stem).fillRect((cx - 5 * k) * d, y0 * d, 10 * k * d, 16 * k * d);
      g.fillStyle(PAL.tiers[0])
        .slice(cx * d, y0 * d, r1 * d, Math.PI, 0, false)
        .fillPath();
      g.lineStyle(3 * d, PAL.outline)
        .beginPath()
        .arc(cx * d, y0 * d, r1 * d, Math.PI, 0, false)
        .closePath();
      g.strokePath();
      if (after) {
        const r0 = rad(from);
        for (let k = 0; k < 14; k += 2) {
          const t0 = Math.PI * (1 + k / 14);
          const t1 = Math.PI * (1 + (k + 1) / 14);
          g.lineStyle(3 * d, 0xffffff).lineBetween(
            (cx + Math.cos(t0) * r0) * d,
            (y0 + Math.sin(t0) * r0) * d,
            (cx + Math.cos(t1) * r0) * d,
            (y0 + Math.sin(t1) * r0) * d,
          );
        }
      }
      return;
    }
    // tempo : un anneau se resserre sur le chapeau ; la bande dorée (fenêtre du rebond parfait) s'élargit
    const py = A.y + A.h * 0.5;
    const ring = Math.min(A.h * 0.42, A.w * 0.4);
    const bandOf = (l: number) => Math.min(ring * 0.8, (3 + 5 * l) * k);
    const band = bandOf(lv);
    const mid = ring * 0.55;
    g.fillStyle(PAL.gold, 0.55).fillCircle(cx * d, py * d, (mid + band / 2) * d);
    g.fillStyle(0xe9f6ff, 1).fillCircle(cx * d, py * d, Math.max(0, mid - band / 2) * d);
    g.lineStyle(2 * d, PAL.outline, 0.5).strokeCircle(cx * d, py * d, (mid + band / 2) * d);
    g.strokeCircle(cx * d, py * d, Math.max(0, mid - band / 2) * d);
    const rr = ring * (1 - u);
    const hit = Math.abs(rr - mid) <= band / 2;
    g.lineStyle(3 * d, hit ? 0x2f9a2f : PAL.outline).strokeCircle(cx * d, py * d, Math.max(1, rr) * d);
    I.mushroom(g, cx * d, (py + 6 * k) * d, 26 * k * d, PAL.tiers[0], 1);
    if (hit) I.star(g, (cx + mid * 0.8) * d, (py - mid * 0.8) * d, 16 * k * d);
    if (after) {
      // ancienne bande : bords en blanc
      const b0 = bandOf(from);
      g.lineStyle(2 * d, 0xffffff).strokeCircle(cx * d, py * d, (mid + b0 / 2) * d);
      g.strokeCircle(cx * d, py * d, Math.max(0, mid - b0 / 2) * d);
    }
  }

  private buy(id: UpgradeId): void {
    const o = this.gs.buyUpgrade(id);
    this.cardFx = { id, ok: o.ok, at: this.time.now };
    this.shopSel = id;
  }

  private drawPause(time: number): void {
    const gs = this.gs;
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    const o = gs.options;
    this.txt(t('ui.pause'), P.x + P.w / 2, P.y + 32, 26, 0.5, 0.5);
    const rowH = 56;
    let y = P.y + 66;
    const lx = P.x + 20;
    const rx = P.x + P.w - 20;
    const small = (s: string, r: Rect, act: () => void, id: string, on = false) => {
      this.zone(id, r, act);
      this.button(r, false, on ? 0xfff3a0 : 0xffffff, 1);
      this.txt(s, r.x + r.w / 2, r.y + r.h / 2, 18, 0.5, 0.5);
    };
    const vol = (key: 'music' | 'sfx', label: string) => {
      I.speaker(g, (lx + 14) * d, (y + rowH / 2) * d, 26 * d, key === 'music');
      this.txt(label, lx + 34, y + rowH / 2, this.L.portrait ? 15 : 17);
      const v = o[key];
      small(
        '−',
        { x: rx - 166, y: y + 4, w: 48, h: 48 },
        () => gs.setOption({ [key]: Math.max(0, Math.round((v - VOL_STEP) * 10) / 10) }),
        `${key}-`,
      );
      this.txt(`${Math.round(v * 100)} %`, rx - 83, y + rowH / 2, 24, 0.5, 0.5);
      small(
        '+',
        { x: rx - 48, y: y + 4, w: 48, h: 48 },
        () => {
          gs.setOption({ [key]: Math.min(1, Math.round((v + VOL_STEP) * 10) / 10) });
          audio.play('uiTap');
        },
        `${key}+`,
      );
      y += rowH;
    };
    vol('music', t('options.musicVolume'));
    vol('sfx', t('options.sfxVolume'));
    // langue : changement immédiat
    this.txt(t('options.language'), lx, y + rowH / 2, 17);
    small(
      'FR',
      { x: rx - 120, y: y + 4, w: 56, h: 48 },
      () => gs.setOption({ lang: 'fr' }),
      'lang-fr',
      i18n.lang === 'fr',
    );
    small(
      'EN',
      { x: rx - 56, y: y + 4, w: 56, h: 48 },
      () => gs.setOption({ lang: 'en' }),
      'lang-en',
      i18n.lang === 'en',
    );
    y += rowH;
    this.txt(t('options.reducedMotion'), lx, y + rowH / 2, 17);
    const red = gs.reducedFx;
    small(
      t(red ? 'ui.on' : 'ui.off'),
      { x: rx - 130, y: y + 4, w: 130, h: 48 },
      () => gs.setOption({ reducedFx: !red }),
      'reduced',
      red,
    );
    y += rowH;
    // effacer : double confirmation
    if (this.erase === 0) {
      const msg = time - this.erasedAt < 2000 ? t('options.erased') : t('options.eraseSave');
      small(
        msg,
        { x: lx, y: y + 4, w: P.w - 40, h: 48 },
        () => {
          this.erase = 1;
        },
        'erase',
      );
    } else {
      this.txt(
        t(this.erase === 1 ? 'options.eraseConfirm1' : 'options.eraseConfirm2'),
        P.x + P.w / 2,
        y + 12,
        15,
        0.5,
        0.5,
        '#9a2b2b',
      );
      y += 26;
      small(
        t('ui.no'),
        { x: P.x + P.w / 2 - 110, y: y + 4, w: 100, h: 48 },
        () => {
          this.erase = 0;
        },
        'erase-no',
      );
      small(
        t('ui.yes'),
        { x: P.x + P.w / 2 + 10, y: y + 4, w: 100, h: 48 },
        () => {
          if (this.erase === 1) this.erase = 2;
          else {
            this.erase = 0;
            this.erasedAt = this.time.now;
            gs.eraseSave();
          }
        },
        'erase-yes',
      );
    }
    y += rowH;
    const rr = { x: P.x + P.w / 2 - 100, y: Math.min(y + 8, P.y + P.h - 60), w: 200, h: 52 };
    this.zone('resume', rr, () => this.closeModal());
    this.button(rr, false, 0xd8f5c8, 1);
    I.play(g, (rr.x + 30) * d, (rr.y + rr.h / 2) * d, 28 * d);
    this.txt(t('ui.resume'), rr.x + 52, rr.y + rr.h / 2, 20);
  }

  /** Biome terminé : icônes et nombres ; continuer à jouer le Pré. */
  private drawDoorPanel(time: number): void {
    const gs = this.gs;
    const res = gs.last;
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    const cx = P.x + P.w / 2;
    const pulse = 1 + 0.06 * Math.sin(time / 200);
    g.fillStyle(PAL.accent, 0.35).fillCircle(cx * d, (P.y + 90) * d, 64 * d * pulse);
    I.door(g, cx * d, (P.y + 90) * d, 90 * d, true);
    const rows: Array<[(x: number, y: number) => void, string]> = [
      [(x, y) => I.spore(g, x * d, y * d, 30 * d), `+${i18n.formatInt(res?.doorGain ?? 0)}`],
      [(x, y) => I.flag(g, x * d, y * d, 30 * d, PAL.gold), `${Math.round(gs.run.biome.length)} m`],
      [(x, y) => I.seed(g, x * d, y * d, 30 * d), String(gs.run.launches)],
    ];
    let y = P.y + 170;
    for (const [icon, s] of rows) {
      icon(cx - 50, y);
      this.txt(s, cx - 26, y, 24);
      y += 46;
    }
    const rr = { x: cx - 60, y: Math.min(y + 4, P.y + P.h - 64), w: 120, h: 56 };
    this.zone('continue', rr, () => this.closeModal());
    this.button(rr, false, 0xd8f5c8, 1, pulse);
    I.play(g, (rr.x + rr.w / 2) * d, (rr.y + rr.h / 2) * d, 34 * d);
  }
}
