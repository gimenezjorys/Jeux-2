import Phaser from 'phaser';
import { audio } from '../audio/AudioManager';
import type { UpgradeId } from '../core/types';
import { maxLevel, UPGRADE_ORDER } from '../data/upgrades';
import { i18n, t } from '../i18n/i18n';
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
const TEXT_POOL = 40;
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

  /** Main fantôme : « tirer en arrière puis lâcher » avant le premier lâcher ; un tapotement au lancer 3. */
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
      return;
    }
    // lancer 3 avec Battements : la main tapote une fois en vol
    const lo = loadoutOf(gs.run);
    if (gs.phase === 'flight' && gs.run.launches === 2 && lo.flapsMax > 0) {
      const tt = time - gs.launchAt - 450;
      if (tt < 0 || tt > 900) return;
      const pressed = tt > 300 && tt < 480;
      const a = tt < 150 ? tt / 150 : tt > 700 ? (900 - tt) / 200 : 1;
      I.hand(g, L.cssW * 0.5 * d, L.cssH * 0.55 * d, 64 * d, pressed, 0.92 * a);
    }
  }

  // ---------- panneaux ----------
  private drawModal(time: number): void {
    const d = this.d;
    const g = this.g;
    const LP = this.L.panel;
    const rows = this.gs.run.levels.flaps === 0 ? 1 : this.L.portrait ? 2 : 1;
    const want =
      this.modal === 'shop' ? 66 + rows * ((this.L.portrait ? 170 : 220) + 12) + 8 : this.modal === 'door' ? 390 : LP.h;
    const h = Math.min(LP.h, want);
    this.panel = { ...LP, y: LP.y + (LP.h - h) / 2, h };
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

  private drawShop(time: number): void {
    const gs = this.gs;
    const r = gs.run;
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    I.spore(g, (P.x + 30) * d, (P.y + 32) * d, 28 * d);
    this.txt(i18n.formatInt(r.spores), P.x + 50, P.y + 32, 24);
    // tant que Battements n'est pas acheté, c'est la seule carte (GDD 6.2)
    const ids: readonly UpgradeId[] = r.levels.flaps === 0 ? ['flaps'] : UPGRADE_ORDER;
    const cols = this.L.portrait ? 2 : 4;
    const gap = 12;
    const top = P.y + 66;
    const cw = Math.min(150, (P.w - 24 - gap * (cols - 1)) / cols);
    const rows = Math.ceil(ids.length / cols);
    const ch = Math.min(this.L.portrait ? 170 : 220, (P.y + P.h - 16 - top - gap * (rows - 1)) / rows);
    const usedCols = Math.min(cols, ids.length);
    const left = P.x + (P.w - (usedCols * cw + (usedCols - 1) * gap)) / 2;
    let tip: { id: UpgradeId; r: Rect } | null = null;
    for (const [i, id] of ids.entries()) {
      const cr = { x: left + (i % cols) * (cw + gap), y: top + Math.floor(i / cols) * (ch + gap), w: cw, h: ch };
      const lv = r.levels[id];
      const max = maxLevel(id);
      const price = nextPrice(r.levels, id);
      const afford = price !== null && price <= r.spores;
      const fx = this.cardFx?.id === id ? time - this.cardFx.at : 1e9;
      const shake = this.cardFx && !this.cardFx.ok && fx < 300 ? Math.sin(fx / 25) * 5 : 0;
      const bump = this.cardFx?.ok && fx < 300 ? 1 + 0.08 * Math.sin((Math.PI * fx) / 300) : 1;
      const rr = { ...cr, x: cr.x + shake };
      const zi = this.zones.length;
      this.zone(`card:${id}`, cr, () => this.buy(id));
      this.button(rr, false, afford ? 0xfff3a0 : 0xffffff, 1, bump);
      if (afford) {
        const a = 0.5 + 0.5 * Math.sin(time / 140);
        g.lineStyle(3 * d, PAL.gold, a).strokeRoundedRect(
          (rr.x - 4) * d,
          (rr.y - 4) * d,
          (rr.w + 8) * d,
          (rr.h + 8) * d,
          16 * d,
        );
      }
      I.upgrade(g, id, (rr.x + rr.w / 2) * d, (rr.y + ch * 0.3) * d, Math.min(56, ch * 0.34) * d);
      // pastilles de niveaux (8 par ligne)
      const per = 8;
      const pr = 4.2;
      const lines = Math.ceil(max / per);
      for (let k = 0; k < max; k++) {
        const row = Math.floor(k / per);
        const inRow = Math.min(per, max - row * per);
        const px = rr.x + rr.w / 2 + ((k % per) - (inRow - 1) / 2) * (pr * 2 + 3);
        const py = rr.y + ch * 0.58 + row * (pr * 2 + 3) - ((lines - 1) * (pr * 2 + 3)) / 2;
        g.fillStyle(k < lv ? PAL.tiers[0] : 0xffffff).fillCircle(px * d, py * d, pr * d);
        g.lineStyle(1.5 * d, PAL.outline).strokeCircle(px * d, py * d, pr * d);
      }
      const py = rr.y + ch * 0.84;
      if (price === null) I.star(g, (rr.x + rr.w / 2) * d, py * d, 24 * d);
      else {
        I.spore(g, (rr.x + rr.w / 2 - 26) * d, py * d, 22 * d);
        this.txt(i18n.formatInt(price), rr.x + rr.w / 2 - 12, py, 24, 0, 0.5, afford ? INK : '#9a5050');
      }
      const hov = this.hover && inside(cr, this.hover.x, this.hover.y);
      if (hov || this.focus === zi || (this.cardFx?.id === id && fx < 1400)) tip = { id, r: cr };
    }
    // nom en info-bulle (survol, focus clavier ou juste après un toucher)
    if (tip) {
      const { id } = tip;
      const name = `${t(`upgrade.${id}.name` as 'upgrade.flaps.name')} — ${t(`upgrade.${id}.tip` as 'upgrade.flaps.tip')}`;
      // sur la ligne du titre, entre le compteur de spores et la croix ; sinon sous le panneau
      let ty = P.y + 32;
      const o = this.txt(name, P.x + P.w / 2, ty, 15, 0.5, 0.5);
      if (o) {
        const w = o.width / d + 16;
        const lo = P.x + 130 + w / 2;
        const hi = P.x + P.w - 64 - w / 2;
        if (lo <= hi) o.setX(Math.min(Math.max(P.x + P.w / 2, lo), hi) * d);
        else {
          ty = P.y + P.h + 22;
          o.setPosition((P.x + P.w / 2) * d, ty * d);
        }
        g.fillStyle(0xffffff, 0.98).fillRoundedRect((o.x / d - w / 2) * d, (ty - 13) * d, w * d, 26 * d, 8 * d);
        g.lineStyle(2 * d, PAL.outline).strokeRoundedRect((o.x / d - w / 2) * d, (ty - 13) * d, w * d, 26 * d, 8 * d);
      }
    }
    this.closeButton();
  }

  private buy(id: UpgradeId): void {
    const o = this.gs.buyUpgrade(id);
    this.cardFx = { id, ok: o.ok, at: this.time.now };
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
