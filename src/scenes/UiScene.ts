import Phaser from 'phaser';
import { audio } from '../audio/AudioManager';
import type { BiomeId, UpgradeId } from '../core/types';
import { BIOMES, biomeOf, LAST_BIOME } from '../data/biomes';
import type { ObjectiveType } from '../data/objectives';
import { PETAL_COUNT } from '../data/petals';
import { TUNING } from '../data/tuning';
import { maxLevel, UPGRADE_ORDER } from '../data/upgrades';
import { i18n, type StringKey, t } from '../i18n/i18n';
import { mix, PAL } from '../render/palette';
import { ACHIEVEMENTS, type AchievementId } from '../sim/achievements';
import { DT_MS } from '../sim/constants';
import { DAILY_LAUNCHES, dailyRecords, dailyShareKey, dailyShareLines, generateDaily } from '../sim/daily';
import { DIVE_FROM_BIOME, launchGain, nextPrice, offeredUpgrades, scaledGain } from '../sim/economy';
import { COMFORT_STEPS } from '../sim/loadout';
import { doorDone, endStats, loadoutOf, slingX } from '../sim/run';
import { skyGain } from '../sim/sky';
import { SPEED_STEPS } from '../state/save';
import type { GameScene } from './GameScene';
import { drawHerbarium, type HerbUi, petalRow } from './ui/herbarium';
import type { UiImg } from './ui/icons';
import * as I from './ui/icons';
import { KIT, type KitKey } from './ui/kit';
import {
  type HudLayout,
  hudLayout,
  inside,
  PANEL_MV,
  PAUSE_BTN,
  PAUSE_NOTE,
  pauseLayout,
  type Rect,
  uiScale,
} from './ui/layout';

export type Modal =
  | 'shop'
  | 'pause'
  | 'door'
  | 'map'
  | 'end'
  | 'dailyEnd'
  | 'fricheEnd'
  | 'spring'
  | 'records'
  | 'herbarium'
  | 'data'
  | 'comfort'
  | null;

interface Zone {
  id: string;
  /** px CSS */
  r: Rect;
  act: () => void;
  /** curseur : appui et glissé donnent la position x (px CSS) */
  drag?: (x: number) => void;
  /** curseur : flèches gauche / droite au clavier */
  step?: (dir: -1 | 1) => void;
}

interface TextSlot {
  o: Phaser.GameObjects.Text;
  size: number;
  color: string;
  stroke: number;
  used: boolean;
}

const FONT = '"Baloo 2", Fredoka, "Trebuchet MS", system-ui, sans-serif';
const INK = '#2b1b3a';
const TEXT_POOL = 64;
/** crème des cartes « en relief » (maquette M15) */
const CREAM = 0xfff6e2;
/** cadre de sélection : or chaud avec une lueur douce (critique M39, au lieu du rose) */
const FOCUS = 0xf5a623;
/** danger (effacer) : terracotta, texte clair (critique M39) */
const DANGER = 0xc94a38;
const CREAM_EDGE = 0xd8c9a8;
const IMG_POOL = 56;

interface ImgSlot {
  o: Phaser.GameObjects.Image;
  used: boolean;
}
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
  private imgs: ImgSlot[] = [];
  /** dessiné au-dessus des icônes illustrées (cadenas) */
  private gTop!: Phaser.GameObjects.Graphics;
  /** voile des panneaux, sous les pièces du kit */
  private gBack!: Phaser.GameObjects.Graphics;
  /** pièces du kit, sous `g` ; une réserve par pièce, ordre de dessin par profondeur */
  private skins = new Map<KitKey, { o: Phaser.GameObjects.NineSlice; used: boolean }[]>();
  private skinSeq = 0;
  /** texte hors pool, seulement pour mesurer (textW) */
  private measure!: Phaser.GameObjects.Text;
  /** curseur en cours de glissé (id de zone) */
  private dragId: string | null = null;
  private L!: HudLayout;
  private d = 1;
  /** agrandissement de l'interface (paysage sur grand écran) */
  private k = 1;
  modal: Modal = null;
  private zones: Zone[] = [];
  private focus = -1;
  private blockUntil = 0;
  private erase = 0;
  private erasedAt = -1e9;
  /** code de sauvegarde collé, en attente de confirmation */
  private pendingCode: string | null = null;
  private codeMsg: 'copied' | 'bad' | 'noStorage' | 'shown' = 'copied';
  private codeMsgAt = -1e9;
  private openedAt = 0;
  private cardFx: { id: UpgradeId; ok: boolean; at: number } | null = null;
  /** carte dont l'aperçu est montré */
  private shopSel: UpgradeId = 'flaps';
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
    this.gBack = this.add.graphics().setDepth(-3);
    this.g = this.add.graphics();
    for (let i = 0; i < IMG_POOL; i++)
      this.imgs.push({ o: this.add.image(0, 0, '__DEFAULT').setVisible(false), used: false });
    this.gTop = this.add.graphics();
    for (let i = 0; i < TEXT_POOL; i++) {
      const o = this.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: INK, fontStyle: 'bold' })
        .setVisible(false);
      this.texts.push({ o, size: 16, color: INK, stroke: 0, used: false });
    }
    this.measure = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: INK, fontStyle: 'bold' })
      .setVisible(false);
    const IE = Phaser.Input.Events;
    this.input.on(IE.POINTER_DOWN, (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on(IE.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
      if (!this.dragId || !p.isDown) return;
      this.zones.find((z) => z.id === this.dragId)?.drag?.(p.x / this.d);
    });
    // relâché hors du canevas : Phaser émet POINTER_UP_OUTSIDE, pas POINTER_UP (sinon le curseur reste « collé »)
    const release = () => {
      this.dragId = null;
    };
    this.input.on(IE.POINTER_UP, release);
    this.input.on(IE.POINTER_UP_OUTSIDE, release);
    this.layout();
  }

  private layout(): void {
    const dpr = 1 / (this.scale.zoom || 1);
    const cw = this.scale.width / dpr;
    const ch = this.scale.height / dpr;
    this.k = uiScale(cw, ch);
    this.d = dpr * this.k;
    this.L = hudLayout(cw / this.k, ch / this.k);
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

  openMap(): void {
    this.openModal('map');
  }

  /** Fin du jeu (GDD 8.1) : la Clairière, le bilan, partager. */
  openEnd(): void {
    this.copiedAt = -1e9;
    this.openModal('end');
    audio.play('door');
  }
  private copiedAt = -1e9;

  /** Titre du biome à l'arrivée (porte franchie ou carte). */
  private arrival: { id: BiomeId; at: number; daily: boolean; friche: number; winter: boolean } | null = null;
  /** `side` : jardin du jour (true) ou Friche ('friche', `refill` graines rendues par la porte). */
  showArrival(id: BiomeId, side: boolean | 'friche' | 'winter' = false, refill = 0): void {
    this.arrival = {
      id,
      at: this.time.now,
      daily: side === true,
      friche: side === 'friche' ? refill + 1 : 0,
      winter: side === 'winter',
    };
  }

  /** Acte 2 : porte du Pré d'hiver franchie, le Printemps. */
  openSpring(): void {
    this.openModal('spring');
    audio.play('record');
  }

  /** Succès obtenus : bandeaux l'un après l'autre (2,4 s chacun). */
  private achQueue: Array<{ id: AchievementId; at: number }> = [];
  showAchievements(ids: AchievementId[]): void {
    for (const id of ids) this.achQueue.push({ id, at: -1 });
  }
  private recSel: AchievementId | null = null;
  /** moment où la suggestion « Rythme & confort » est apparue */
  private hintAt = -1e9;
  private lastTime = 0;

  /** Bilan du lancer du jour (5 essais faits). */
  openDailyEnd(): void {
    this.copiedAt = -1e9;
    this.openModal('dailyEnd');
    audio.play('record');
  }

  /** Bilan de la Friche (plus de graines). */
  openFricheEnd(): void {
    this.copiedAt = -1e9;
    this.openModal('fricheEnd');
    audio.play('record');
  }

  /** Friche depuis la carte ou l'écran de fin. */
  private goFriche(): void {
    this.modal = null;
    this.focus = -1;
    this.blockUntil = this.time.now + 250;
    this.gs.enterFriche();
  }

  /** Record de Friche en une ligne : « 6 portes + 41 m ». */
  private fricheTxt(r: { parcels: number; meters: number }): string {
    return t('friche.score', { p: r.parcels, m: r.meters });
  }

  /** Lancer du jour depuis la carte. */
  private goDaily(): void {
    this.modal = null;
    this.focus = -1;
    this.blockUntil = this.time.now + 250;
    this.gs.enterDaily();
  }

  /** Voyage depuis la carte ou l'écran de porte : ferme le panneau sans relancer. */
  private travel(id: BiomeId): void {
    this.modal = null;
    this.focus = -1;
    this.blockUntil = this.time.now + 250;
    this.gs.travel(id);
  }

  closeModal(): void {
    if (!this.modal) return;
    if (this.modal === 'pause') this.gs.save();
    const wasDoor = this.modal === 'door' || this.modal === 'end' || this.modal === 'spring';
    const wasDaily = this.modal === 'dailyEnd' || this.modal === 'fricheEnd';
    this.modal = null;
    this.focus = -1;
    this.blockUntil = this.time.now + 150;
    audio.play('close');
    if (wasDoor) this.gs.relaunch();
    if (wasDaily) this.gs.exitDaily();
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
    const fz = zs[this.focus];
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && fz?.step) {
      fz.step(k === 'ArrowLeft' ? -1 : 1);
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

  /** Bas de la piste et de la ligne de vol en px CSS (GameScene place ses indices dessous). */
  hudBottoms(): { track: number; flight: number } {
    const L = this.L;
    return { track: (L.track.y + L.track.h) * this.k, flight: (L.flight.y + L.flight.h) * this.k };
  }

  /** Zones actives en px CSS (crochet de test : cibles ≥ 48 px). */
  zonesCss(): Array<{ id: string } & Rect> {
    const k = this.k;
    return this.zones.map((z) => ({ id: z.id, x: z.r.x * k, y: z.r.y * k, w: z.r.w * k, h: z.r.h * k }));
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
    this.dragId = null;
    if (z) {
      this.blockUntil = this.time.now + 150;
      this.focus = this.modal ? this.zones.indexOf(z) : -1;
      if (z.drag) {
        this.dragId = z.id;
        z.drag(x);
      } else z.act();
      return;
    }
    if (this.modal && this.time.now - this.openedAt > 200 && !inside(this.panel, x, y)) this.closeModal();
  }

  private zone(id: string, r: Rect, act: () => void, more?: Pick<Zone, 'drag' | 'step'>): void {
    this.zones.push({ id, r, act, ...more });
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
    stroke = 0,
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
    // épaisseur gardée en px du jeu : d change avec l'échelle de l'interface
    const spx = stroke * this.d;
    if (slot.stroke !== spx) {
      o.setStroke(INK, spx);
      slot.stroke = spx;
    }
    o.setText(s)
      .setScale(1)
      .setAlpha(1)
      .setOrigin(ox, oy)
      .setPosition(x * this.d, y * this.d)
      .setVisible(true);
    return o;
  }

  /** Icône illustrée centrée en (x, y), côté `size` (px CSS). Faux si l'image manque. */
  private img(key: UiImg, x: number, y: number, size: number, dim = false): boolean {
    return this.imgT(`ui-${key}`, x, y, size, dim);
  }

  /** Image de texture `tex` centrée en (x, y), plus grand côté `size` (px CSS), proportions gardées. */
  private imgT(tex: string, x: number, y: number, size: number, dim = false): boolean {
    if (!this.textures.exists(tex)) return false;
    const slot = this.imgs.find((k) => !k.used);
    if (!slot) return false;
    slot.used = true;
    const d = this.d;
    const o = slot.o;
    if (o.texture.key !== tex) o.setTexture(tex);
    const k = (size * d) / Math.max(o.width, o.height);
    o.setPosition(x * d, y * d)
      .setDisplaySize(o.width * k, o.height * k)
      .setAlpha(dim ? 0.75 : 1)
      .setVisible(true);
    if (dim) o.setTint(0xb8b0a8);
    else o.clearTint();
    return true;
  }

  /** Icône illustrée (px CSS), sinon dessin par code `fb` (px du jeu). */
  private ic(key: UiImg, x: number, y: number, s: number, fb: () => void): void {
    if (!this.img(key, x, y, s)) fb();
  }

  /** Médaillon de biome (M25), sinon badge dessiné. Coordonnées en px CSS. */
  /** Pré d'hiver : médaillon du Pré, flocon par-dessus. */
  /** Cœur du souvenir (acte 2). */
  private heartIc(x: number, y: number, s: number): void {
    const g = this.g;
    const d = this.d;
    const k = (s / 2) * d;
    g.fillStyle(0xff6f9e, 1);
    g.fillCircle(x * d - k * 0.5, y * d - k * 0.25, k * 0.55);
    g.fillCircle(x * d + k * 0.5, y * d - k * 0.25, k * 0.55);
    g.fillTriangle(x * d - k * 1.02, y * d - k * 0.05, x * d + k * 1.02, y * d - k * 0.05, x * d, y * d + k * 1.05);
  }

  private winterIc(x: number, y: number, s: number, locked = false, id = 1): void {
    this.biomeIc(id, x, y, s, locked);
    I.snowflake(this.gTop, (x - s * 0.28) * this.d, (y - s * 0.28) * this.d, s * 0.5 * this.d);
  }

  private biomeIc(id: number, x: number, y: number, s: number, locked = false): void {
    if (this.img(`biome${id}` as UiImg, x, y, s * 1.08, locked)) {
      if (locked) I.lock(this.gTop, (x + s * 0.3) * this.d, (y + s * 0.3) * this.d, s * 0.42 * this.d);
      return;
    }
    I.biomeBadge(this.g, id, x * this.d, y * this.d, s * this.d, locked);
  }

  /** Soleil levant du lancer du jour (M25), sinon dessin. `dy` : décalage du dessin de secours. */
  private sunIc(x: number, y: number, s: number, locked = false, dy = 0): void {
    if (!this.img('sunrise', x, y, s * 1.15, locked)) {
      I.daily(this.g, x * this.d, (y + dy) * this.d, s * this.d, locked);
      return;
    }
    if (locked) I.lock(this.gTop, (x + s * 0.3) * this.d, (y + s * 0.3) * this.d, s * 0.42 * this.d);
  }

  /** Icône d'objectif illustrée (M21, M57), sinon dessinée. */
  private objIcon(type: ObjectiveType, x: number, y: number, s: number): void {
    const key: UiImg =
      type === 'distance' ? 'flag' : type === 'bounces' ? 'bounces' : type === 'perfects' ? 'star' : `obj_${type}`;
    if (!this.img(key, x, y, s * 1.1)) I.objective(this.g, type, x * this.d, y * this.d, s * this.d);
  }

  /** Spore : image si chargée, sinon dessin (px CSS). */
  private spore(x: number, y: number, s: number): void {
    if (!this.img('coin', x, y, s * 1.12) && !this.imgT('kit-spore', x, y, s * 1.15))
      I.spore(this.g, x * this.d, y * this.d, s * this.d);
  }

  // ---------- image ----------
  update(time: number): void {
    this.layout();
    const g = this.g;
    g.clear();
    this.gTop.clear();
    this.gBack.clear();
    this.skinSeq = 0;
    for (const l of this.skins.values()) for (const s of l) s.used = false;
    for (const s of this.texts) s.used = false;
    for (const s of this.imgs) s.used = false;
    this.zones = [];
    const gs = this.gs;
    const ph = gs.phase;
    const inFlight = ph === 'flight' || ph === 'door';
    // un panneau ouvert masque tout le HUD derrière son voile (il chevauchait piste et pastilles)
    if (!this.modal) {
      this.drawTrack(time);
      if (inFlight) this.drawFlightStats();
      else {
        this.drawSpores();
        this.drawObjectives();
      }
      this.drawFlaps(time);
      this.drawButtons(time, inFlight);
      if (ph === 'result' && time - gs.resultAt > 350) this.drawBanner(time);
      this.drawGhost(time);
      this.drawArrival(time);
    }
    if (!this.modal && !this.arrival) this.drawAchToast(time);
    else {
      // bandeau de succès caché derrière un panneau : son temps ne court pas
      const a = this.achQueue[0];
      if (a && a.at >= 0) a.at += time - this.lastTime;
    }
    this.lastTime = time;
    if (this.modal) this.drawModal(time);
    for (const s of this.texts) if (!s.used && s.o.visible) s.o.setVisible(false);
    for (const s of this.imgs) if (!s.used && s.o.visible) s.o.setVisible(false);
    for (const l of this.skins.values()) for (const s of l) if (!s.used && s.o.visible) s.o.setVisible(false);
  }

  /** Pièce du kit étirée sur `r` (px CSS), sous les dessins de `g`. Faux si la texture manque. */
  private skin(key: KitKey, r: Rect, tint = 0xffffff, alpha = 1): boolean {
    const tex = `kit-${key}`;
    if (!this.textures.exists(tex)) return false;
    let list = this.skins.get(key);
    if (!list) {
      list = [];
      this.skins.set(key, list);
    }
    let slot = list.find((k) => !k.used);
    if (!slot) {
      const S = KIT[key];
      const o = this.add.nineslice(0, 0, tex, undefined, 256, 128, S.l, S.r, S.t, S.b).setVisible(false);
      slot = { o, used: false };
      list.push(slot);
    }
    slot.used = true;
    const S = KIT[key];
    const d = this.d;
    const fr = this.textures.getFrame(tex);
    // 3 tranches : la hauteur de la texture suit le rectangle ; 9 tranches : le bord mesure `css` px
    let f = S.t === 0 ? (r.h * d) / fr.height : (S.css * d) / S.ref;
    if ((r.w * d) / f < S.l + S.r) f = (r.w * d) / (S.l + S.r);
    const o = slot.o;
    o.setSize(Math.max(S.l + S.r, (r.w * d) / f), S.t === 0 ? fr.height : Math.max(S.t + S.b, (r.h * d) / f))
      .setScale(f)
      .setPosition((r.x + r.w / 2) * d, (r.y + r.h / 2) * d)
      .setDepth(-2 + 0.001 * this.skinSeq++)
      .setAlpha(alpha)
      .setVisible(true);
    if (o.tint !== tint) o.setTint(tint);
    return true;
  }

  /** Pièce du kit qui remplace un bouton « en relief » de cette couleur, ou null (dessin par code). */
  private kitFor(face: number, h: number): { key: KitKey; tint: number } | null {
    const k = (key: KitKey, tint = 0xffffff) => ({ key, tint });
    if (face === 0x7fd36a) return k('btnGreen');
    if (face === 0xffd84a) return k('btnYellow');
    if (face === CREAM || face === 0xffffff) return k(h > 64 ? 'square' : 'pill');
    // panneaux : plus rien au vieux style dessiné (le HUD garde ses couleurs)
    if (!this.modal) return null;
    if (face === 0x9fe0ff) return k('btnBlue');
    if (face === 0xfff3a0 || face === PAL.gold) return k('btnYellow');
    if (face === 0xff9a4a) return k('btnYellow', 0xffb060);
    // danger (effacer) : pastille du kit teintée terracotta
    if (face === DANGER) return k('pill', DANGER);
    // carte verrouillée de la boutique : grisée
    if (face === 0xe6dfd4) return k(h > 64 ? 'square' : 'pill', 0xd8d2ca);
    return null;
  }

  /** Fond de bouton rond (px CSS). */
  private button(r: Rect, focused: boolean, fill = 0xffffff, alpha = 0.92, scale = 1): void {
    const d = this.d;
    const cx = (r.x + r.w / 2) * d;
    const cy = (r.y + r.h / 2) * d;
    const w = r.w * d * scale;
    const h = r.h * d * scale;
    // style « en relief » de la boutique (M15) : le blanc devient crème
    const face = fill === 0xffffff ? CREAM : fill;
    if (alpha < 0.8) {
      this.g.fillStyle(face, alpha).fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 14 * d);
      this.g.lineStyle(3 * d, PAL.outline, 0.7).strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 14 * d);
    } else this.chunky(r, face, mix(face, PAL.outline, 0.22), scale, 16);
    if (focused)
      this.focusRing({ x: cx / d - w / d / 2 - 5, y: cy / d - h / d / 2 - 5, w: w / d + 10, h: h / d + 10 }, 18);
  }

  /** Bouton « en relief » (maquette M15) : tranche plus foncée dessous, face, contour épais. */
  private chunky(r: Rect, face: number, edge: number, scale = 1, rad = 14, gloss = true, kit = true): void {
    const d = this.d;
    const w = r.w * scale;
    const h = r.h * scale;
    const kf = kit ? this.kitFor(face, h) : null;
    if (kf && this.skin(kf.key, { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h: h + 4 }, kf.tint)) return;
    const x = (r.x + (r.w - w) / 2) * d;
    const y = (r.y + (r.h - h) / 2) * d;
    const g = this.g;
    const R = Math.min(rad, h / 2 - 1) * d;
    // ombre portée douce, tranche, face, reflet, contour épais
    g.fillStyle(0x000000, 0.18).fillRoundedRect(x + 2 * d, y + 8 * d, w * d, h * d, R);
    g.fillStyle(edge, 1).fillRoundedRect(x, y + 4 * d, w * d, h * d, R);
    g.fillStyle(face, 1).fillRoundedRect(x, y, w * d, (h - 2) * d, R);
    if (gloss)
      g.fillStyle(0xffffff, 0.32).fillRoundedRect(
        x + 6 * d,
        y + 4 * d,
        (w - 12) * d,
        Math.max(4, h * 0.34) * d,
        Math.max(2, R - 6 * d),
      );
    g.lineStyle(3.5 * d, PAL.outline).strokeRoundedRect(x, y, w * d, (h + 4) * d, R);
  }

  // ---------- mini-piste ----------
  /**
   * Barre de progression du biome (retour du 16/12 : l'ancienne mini-carte à points était illisible).
   * Rainure en bois, remplie jusqu'au record ; graine à sa place, drapeau au record, encoche au relais ;
   * au bout, le médaillon du biome suivant et la longueur du biome.
   */
  private drawTrack(time: number): void {
    const gs = this.gs;
    const r = gs.run;
    const T = this.L.track;
    const d = this.d;
    const g = this.g;
    const L = r.biome.length;
    const inFlight = gs.phase === 'flight' || gs.phase === 'door';
    // cadre en bois à feuilles du kit ; ses feuilles débordent sur les côtés
    if (!this.skin('rail', { x: T.x - 14, y: T.y - 5, w: T.w + 28, h: T.h + 10 }))
      this.chunky(T, CREAM, CREAM_EDGE, 1, 12, false);
    const dist = `${Math.round(L)} m`;
    const medal = 26;
    const edgeW = Math.min(132, medal + 6 + this.textW(dist, 20) + 26);
    const cy = T.y + T.h / 2;
    const ix = T.x + 16;
    const iw = T.w - 16 - edgeW - 12;
    const gh = 12;
    const toX = (m: number) => ix + (Math.max(0, Math.min(L, m)) / L) * iw;
    // rainure : fond sombre, ombre intérieure
    g.fillStyle(0x6b4524, 1).fillRoundedRect(ix * d, (cy - gh / 2) * d, iw * d, gh * d, (gh / 2) * d);
    g.fillStyle(0x4a2e16, 0.55).fillRoundedRect(ix * d, (cy - gh / 2) * d, iw * d, gh * 0.45 * d, {
      tl: (gh / 2) * d,
      tr: (gh / 2) * d,
      bl: 0,
      br: 0,
    });
    // remplissage jusqu'au record (vert prairie), puis jusqu'à la graine en vol (or, par-dessus)
    const fill = (to: number, col: number, hi: number) => {
      const w = toX(to) - ix;
      if (w < gh * 0.6) return;
      g.fillStyle(col, 1).fillRoundedRect(ix * d, (cy - gh / 2) * d, w * d, gh * d, (gh / 2) * d);
      g.fillStyle(hi, 0.6).fillRoundedRect((ix + 3) * d, (cy - gh / 2 + 2) * d, (w - 6) * d, 3 * d, 1.5 * d);
    };
    fill(r.best, 0x5cc246, 0xc8f5a0);
    const sx = inFlight || gs.phase === 'result' ? Math.min(gs.flight.x, L) : slingX(r);
    if (inFlight && sx > r.best) fill(sx, PAL.gold, 0xfff4c0);
    g.lineStyle(2.5 * d, PAL.outline, 1).strokeRoundedRect(ix * d, (cy - gh / 2) * d, iw * d, gh * d, (gh / 2) * d);
    // relais : petit lance-pierre (M57), grisé tant qu'il n'est pas allumé
    r.biome.relays.forEach((at, i) => {
      const rx = toX(at);
      const lit = i < r.relaysLit;
      if (!this.img('relay', rx, cy - 4, 22, !lit)) {
        g.fillStyle(lit ? PAL.gold : 0xf3e6cc, 1).fillCircle(rx * d, cy * d, 5 * d);
        g.lineStyle(2 * d, PAL.outline, 1).strokeCircle(rx * d, cy * d, 5 * d);
      }
    });
    // record : fanion à étoile planté sur la rainure (masqué quand la graine est dessus)
    const fx = toX(r.best);
    if (r.best > 0 && Math.abs(fx - toX(sx)) > 10)
      this.ic('record', fx + 5, cy - 9, 24, () => I.flag(g, (fx + 4) * d, (cy - 9) * d, 16 * d, PAL.gold));
    // graine
    const gx = toX(sx);
    this.ic('seed', gx, cy - 1, 26, () => I.seed(g, gx * d, (cy - 1) * d, 13 * d));
    // bout : médaillon du biome suivant (la porte y mène) et longueur du biome
    const ex = T.x + T.w - edgeW;
    g.lineStyle(1.5 * d, PAL.outline, 0.35).lineBetween(ex * d, (T.y + 6) * d, ex * d, (T.y + T.h - 6) * d);
    const next = gs.inWinter ? 5 : Math.min(5, r.biome.id + 1);
    this.iconText(
      ex + edgeW / 2,
      cy - 1,
      edgeW - 10,
      medal,
      (x, y) => this.biomeIc(next, x, y, medal, !gs.inSide && next > r.unlocked),
      dist,
      20,
    );
    void time;
  }

  // ---------- HUD ----------
  /** Pastille crème dont le relief tient dans `R` (px CSS) ; renvoie le centre vertical de sa face. */
  private pill(R: Rect, face = CREAM, edge = CREAM_EDGE, rad = 14): number {
    this.chunky({ ...R, h: R.h - 4 }, face, edge, 1, rad, false);
    return R.y + (R.h - 6) / 2;
  }

  /**
   * Icône puis texte, le groupe centré en (cx, cy) dans `maxW` (px CSS) ; le texte se réduit s'il ne tient pas.
   * Renvoie la largeur du groupe.
   */
  private iconText(
    cx: number,
    cy: number,
    maxW: number,
    iconS: number,
    icon: (x: number, y: number) => void,
    s: string,
    size: number,
    color = INK,
    unit = '',
  ): number {
    const gap = 4;
    const o = this.txt(s, cx, cy, size, 0, 0.5, color);
    // unité plus petite, posée sur la ligne de base du nombre (« 30 m » tient dans une pastille étroite)
    const us = Math.round(size * 0.66);
    const u = unit ? this.txt(unit, cx, cy + size * 0.12, us, 0, 0.5, color) : null;
    const uw = u ? u.width / this.d + 2 : 0;
    const room = maxW - iconS - gap;
    const k = o ? Math.min(1, room / (o.width / this.d + uw)) : 1;
    o?.setScale(k);
    u?.setScale(k);
    const tw = ((o ? o.width / this.d : 0) + uw) * k;
    const x0 = cx - (iconS + gap + tw) / 2;
    icon(x0 + iconS / 2, cy);
    o?.setX((x0 + iconS + gap) * this.d);
    u?.setX((x0 + iconS + gap + tw - (uw - 2) * k) * this.d);
    return iconS + gap + tw;
  }

  /** Largeur (px CSS) qu'aurait `s` à la taille `size`, sans rien afficher. */
  private textW(s: string, size: number): number {
    // objet dédié : reprendre une place du pool pouvait recycler un texte déjà affiché
    const o = this.measure;
    o.setFontSize(Math.round(size * this.d)).setText(s);
    return o.width / this.d;
  }

  /**
   * Titre sur ruban du kit, centré en (cx, cy), au plus `maxW` de large (px CSS).
   * Sans la place ou sans l'image : texte seul. Renvoie le texte.
   */
  private ribbon(
    s: string,
    cx: number,
    cy: number,
    maxW: number,
    size = 24,
    left = false,
  ): Phaser.GameObjects.Text | null {
    // place étroite (Carte en portrait) : ruban plus petit, jusqu'à 18 px, avant de renoncer au ruban
    const fits = (sz: number) => {
      const hh = Math.round(sz * 2.1);
      const tl = hh * 0.78;
      const t = this.textW(s, sz);
      const ww = Math.min(maxW, t + 2 * tl + 10);
      return ww - 2 * tl >= Math.min(60, t + 10);
    };
    while (size > 18 && !fits(size)) size--;
    const h = Math.round(size * 2.1);
    // queues du ruban : ~ 0.78 h de chaque côté ; le texte tient sur la bande centrale
    const tail = h * 0.78;
    const tw = this.textW(s, size);
    const w = Math.min(maxW, tw + 2 * tail + 10);
    const room = w - 2 * tail;
    // `left` : cx est le bord gauche
    if (left) cx += w / 2;
    if (room >= Math.min(60, tw + 10) && this.skin('ribbon', { x: cx - w / 2, y: cy - h / 2, w, h })) {
      const o = this.txt(s, cx, cy - h * 0.06, size, 0.5, 0.5, '#5a2e0a');
      this.fit(o, room);
      return o;
    }
    // sans ruban : texte seul, dans le crème (le bois occupe les ~6 px du bord)
    const o = this.txt(s, left ? cx - w / 2 + 8 : cx, cy, size, left ? 0 : 0.5, 0.5);
    this.fit(o, maxW - 8);
    return o;
  }

  private drawSpores(): void {
    const S = this.L.spores;
    const s = i18n.formatInt(this.gs.adv.spores);
    // largeur selon le nombre, bornée par son emplacement ; groupe icône + nombre centré
    const w = Math.min(S.w, 26 + 4 + this.textW(s, 24) + 24);
    const R = { x: S.x, y: S.y + 2, w, h: S.h - 4 };
    const cy = this.pill(R, CREAM, CREAM_EDGE, 18);
    this.iconText(R.x + w / 2, cy, w - 16, 26, (x, y) => this.spore(x, y, 26), s, 24);
  }

  private drawFlightStats(): void {
    const F = this.L.flight;
    const d = this.d;
    const f = this.gs.flight;
    // gain du lancer en direct (distance + rebonds, cf. launchGain) ; aucun au lancer du jour
    const b = this.gs.run.biome;
    const gain = this.gs.inSide
      ? 0
      : launchGain(Math.min(f.x, b.length), f.bounces, b) +
        scaledGain(skyGain(TUNING, f.puffs, f.golden, b.multiplier));
    // aligné sur la piste (il dépassait à gauche) ; contenu centré sur la face, largeur bornée à la zone utile
    const R = { x: F.x, y: F.y + 2, w: Math.min(this.L.safe.w, gain > 0 ? 284 : 194), h: F.h - 4 };
    const cy = this.pill(R, CREAM, CREAM_EDGE, 18);
    this.fit(this.txt(`${Math.min(f.x, b.length).toFixed(1)} m`, R.x + 14, cy, 26), 100);
    this.ic('bounces', R.x + 130, cy, 30, () => I.bounces(this.g, (R.x + 130) * d, cy * d, 26 * d));
    this.fit(this.txt(String(f.bounces), R.x + 150, cy, 24), 34);
    if (gain > 0) {
      this.spore(R.x + 204, cy, 24);
      this.fit(this.txt(`+${i18n.formatInt(gain)}`, R.x + 220, cy, 22, 0, 0.5, '#2f7a2a'), R.w - 220 - 12);
    }
  }

  private drawObjectives(): void {
    if (this.gs.inDaily) {
      this.drawDailyChip();
      return;
    }
    if (this.gs.inFriche) {
      this.drawFricheChip();
      return;
    }
    if (this.gs.inWinter) {
      this.drawWinterChip();
      return;
    }
    // un emplacement vide (objectif retiré, remplacé au lancer suivant) ne laisse pas de trou
    const act = this.gs.run.objectives.active.filter((o) => !!o);
    const R0 = this.L.objectives[0];
    if (act.length && R0 && !this.L.portrait && this.gs.run.launches >= 2)
      this.txt(t('hud.objectives'), R0.x - 8, R0.y + R0.h / 2 - 3, 15, 1, 0.5, '#3a2c48');
    this.L.objectives.forEach((R, i) => {
      const o = act[i];
      if (!o) return;
      const P = { x: R.x, y: R.y + 2, w: R.w, h: R.h - 4 };
      const cy = this.pill(P, CREAM, CREAM_EDGE, 12);
      const narrow = R.w < 80;
      const is = narrow ? 20 : 26;
      this.iconText(
        P.x + P.w / 2,
        cy,
        P.w - (narrow ? 8 : 16),
        is,
        (x, y) => this.objIcon(o.type, x, y, is),
        String(o.target),
        narrow ? 22 : 24,
        INK,
        o.type === 'distance' ? 'm' : '',
      );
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
    const pc = { x: L.pause.x + L.pause.w / 2, y: L.pause.y + L.pause.h / 2 };
    this.ic('pause', pc.x, pc.y - 2, 30, () => I.pause(g, pc.x * d, pc.y * d, 30 * d));
    this.zone('pause', L.pause, () => this.openPause());
    if (inFlight) {
      // pétale ramassé en vol : le bouton de la carte (Herbier) apparaît le temps que le pétale y vole
      if (time - this.gs.petalAt < 1300) {
        const k = Math.min(1, (1300 - (time - this.gs.petalAt)) / 300);
        this.button(L.daily, false, 0xffffff, 0.75 * k);
        const dc = { x: L.daily.x + L.daily.w / 2, y: L.daily.y + L.daily.h / 2 };
        this.ic('map', dc.x, dc.y, 46, () => I.map(g, dc.x * d, dc.y * d, 44 * d));
      }
      return;
    }
    this.comfortHint(time);
    const r = this.gs.adv;
    const di = this.gs.dailyInfo();
    this.drawMapButton(
      time,
      r.unlocked > 1 && !doorDone(r, 2) && r.biome.id === 1 && !this.gs.inSide,
      di.open && di.used === 0,
    );
    this.btnLabels(this.gs.inSide);
    // jardin du jour et Friche : équipement imposé, pas de boutique
    if (this.gs.inSide) return;
    const canBuy = offeredUpgrades(r.levels, r.unlocked).some(
      (id) => (nextPrice(r.levels, id) ?? Infinity) <= r.spores,
    );
    const pulse = canBuy ? 1 + 0.08 * Math.sin(time / 140) : 1;
    this.button(L.shop, false, canBuy ? 0xffd84a : 0xffffff, 0.95, pulse);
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
    const sc = { x: L.shop.x + L.shop.w / 2, y: L.shop.y + L.shop.h / 2 };
    this.ic('shop', sc.x, sc.y - 2, 42 * pulse, () => I.shop(g, sc.x * d, sc.y * d, 36 * d * pulse));
    this.zone('shop', L.shop, () => this.openShop());
  }

  /** Noms sous les boutons du bas, une fois la première minute passée (GDD : pas de mots avant). */
  private btnLabels(daily: boolean): void {
    if (this.gs.playMs < 60_000 || this.modal) return;
    const L = this.L;
    const lab = (r: Rect, k: StringKey) =>
      this.fit(this.txt(t(k), r.x + r.w / 2, r.y + r.h + 11, 13, 0.5, 0.5, '#ffffff', 3), r.w + 20);
    if (!daily) lab(L.shop, 'hud.shop');
    lab(L.daily, 'hud.map');
    lab(L.pause, 'hud.pause');
  }

  /** Carte (GDD 11) : bleue quand le Marais vient d'ouvrir ; pastille soleil quand le lancer du jour attend. */
  private drawMapButton(time: number, fresh: boolean, dailyWaiting: boolean): void {
    const L = this.L;
    const d = this.d;
    const g = this.g;
    const mp = fresh ? 1 + 0.08 * Math.sin(time / 140) : 1;
    this.button(L.daily, false, fresh ? 0x9fe0ff : 0xffffff, 0.95, mp);
    const dc = { x: L.daily.x + L.daily.w / 2, y: L.daily.y + L.daily.h / 2 };
    this.ic('map', dc.x, dc.y, 46 * mp, () => I.map(g, dc.x * d, dc.y * d, 44 * d * mp));
    if (dailyWaiting) {
      const bx = L.daily.x + L.daily.w - 6;
      const by = L.daily.y + 6;
      const p = 1 + 0.1 * Math.sin(time / 200);
      g.fillStyle(0xff8a3d, 1).fillCircle(bx * d, by * d, 13 * d * p);
      g.lineStyle(2.5 * d, PAL.outline).strokeCircle(bx * d, by * d, 13 * d * p);
      this.sunIc(bx, by, 22, false, 3);
    }
    this.zone('map', L.daily, () => this.openMap());
  }

  /** HUD du jour (à la place des objectifs) : essais faits et meilleure distance. */
  private drawDailyChip(): void {
    const O = this.L.objectives;
    const a = O[0];
    const b = O[O.length - 1];
    if (!a || !b) return;
    const di = this.gs.dailyInfo();
    const g = this.g;
    const d = this.d;
    const row = b.x > a.x;
    const R = row ? { x: a.x, y: a.y + 2, w: b.x + b.w - a.x, h: a.h - 4 } : { x: a.x, y: a.y + 2, w: a.w, h: 2 * a.h };
    this.pill(R, 0xffe7a8, mix(0xffe7a8, PAL.outline, 0.25), 12);
    // deux cellules (côte à côte en portrait, l'une sous l'autre en paysage), contenu centré dans chacune
    const fh = R.h - 6;
    const c1 = row ? { x: R.x + R.w / 4, y: R.y + fh / 2 } : { x: R.x + R.w / 2, y: R.y + fh / 4 + 2 };
    const c2 = row ? { x: R.x + (R.w * 3) / 4, y: c1.y } : { x: c1.x, y: R.y + (fh * 3) / 4 - 2 };
    const cw = (row ? R.w / 2 : R.w) - 10;
    this.iconText(c1.x, c1.y, cw, 28, (x, y) => this.sunIc(x, y, 28, false, 4), `${di.used}/${DAILY_LAUNCHES}`, 22);
    this.iconText(
      c2.x,
      c2.y,
      cw,
      22,
      (x, y) => this.ic('flag', x, y, 24, () => I.flag(g, x * d, y * d, 22 * d, PAL.gold)),
      `${Math.round(di.best)} m`,
      20,
    );
  }

  /** HUD de la Friche (à la place des objectifs) : graines qui restent, dessinées une à une. */
  /** Pré d'hiver : flocon, dégels faits / demandés pour le prochain relais ; porte ouverte ensuite. */
  private drawWinterChip(): void {
    const O = this.L.objectives;
    const a = O[0];
    const b = O[O.length - 1];
    if (!a || !b) return;
    const wi = this.gs.winterInfo();
    const g = this.g;
    const d = this.d;
    const row = b.x > a.x;
    // en portrait, la pastille prend la largeur de son contenu (flocon, compte, relais), pas toute la rangée
    const want = !wi.next ? 220 : wi.next.need > 0 ? 150 : 120;
    const R = row
      ? { x: a.x, y: a.y + 2, w: Math.min(want, b.x + b.w - a.x), h: a.h - 4 }
      : { x: a.x, y: a.y + 2, w: a.w, h: a.h };
    const cy = this.pill(R, 0xe2f3ff, mix(0xe2f3ff, PAL.outline, 0.25), 12);
    const s = Math.min(26, R.h - 10);
    if (wi.next) {
      I.snowflake(g, (R.x + 8 + s / 2) * d, cy * d, s * d, 0x9fd8ff);
      const label = wi.next.need > 0 ? `${wi.next.have}/${wi.next.need}` : '→'; // aucun dégel demandé : il suffit d'atteindre le relais
      this.fit(this.txt(label, R.x + 14 + s, cy, wi.next.need > 0 ? 22 : 28), R.w - s - 52);
      this.img('relay', R.x + R.w - 22, cy - 2, 26);
    } else {
      I.door(g, (R.x + 8 + s / 2) * d, cy * d, s * d, true);
      this.fit(this.txt(t('winter.door'), R.x + 14 + s, cy, 18), R.w - s - 20);
    }
  }

  private drawFricheChip(): void {
    const O = this.L.objectives;
    const a = O[0];
    const b = O[O.length - 1];
    if (!a || !b) return;
    const fi = this.gs.fricheInfo();
    const g = this.g;
    const d = this.d;
    const row = b.x > a.x;
    const R = row ? { x: a.x, y: a.y + 2, w: b.x + b.w - a.x, h: a.h - 4 } : { x: a.x, y: a.y + 2, w: a.w, h: 2 * a.h };
    this.pill(R, 0xd9f2c4, mix(0xd9f2c4, PAL.outline, 0.25), 12);
    const fh = R.h - 6;
    // une rangée (portrait) ou deux (paysage) ; la graine en vol est déjà débitée
    const rows = row ? 1 : 2;
    const n = Math.max(1, fi.reserve);
    const per = Math.ceil(n / rows);
    const pitch = Math.min(22, (R.w - 20) / per);
    const s = Math.min(20, pitch * 1.05, fh / rows - 4);
    for (let i = 0; i < fi.reserve; i++) {
      const ri = Math.floor(i / per);
      const ci = i % per;
      const inRow = Math.min(per, fi.reserve - ri * per);
      const x = R.x + R.w / 2 + (ci - (inRow - 1) / 2) * pitch;
      const y = R.y + (fh * (ri + 0.5)) / rows;
      if (!this.img('seed', x, y, s + 4)) I.seed(g, x * d, y * d, s * d);
    }
    if (fi.reserve === 0) this.txt('0', R.x + R.w / 2, R.y + fh / 2, 20, 0.5, 0.5, '#7a6a80');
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
    this.chunky({ x: B.x, y, w: B.w, h: B.h - 4 }, CREAM, CREAM_EDGE, 0.9 + 0.1 * k, 22, false);
    const row = y + 40;
    // colonnes : la distance (« 123.4 m ») est le nombre le plus large
    const c2 = B.w * 0.4;
    const c3 = B.w * 0.68;
    this.ic('flag', B.x + 22, row, 30, () =>
      I.flag(g, (B.x + 22) * d, row * d, 26 * d, res.record ? PAL.gold : PAL.tiers[0]),
    );
    this.fit(this.txt(`${res.x.toFixed(1)} m`, B.x + 38, row, 24), c2 - 46);
    if (res.record) this.ic('star', B.x + 10, row - 24, 22, () => I.star(g, (B.x + 14) * d, (row - 22) * d, 18 * d));
    this.ic('bounces', B.x + c2 + 16, row, 30, () => I.bounces(g, (B.x + c2 + 16) * d, row * d, 26 * d));
    this.txt(String(this.gs.flight.bounces), B.x + c2 + 34, row, 24);
    const daily = this.gs.inDaily ? this.gs.dailyInfo() : null;
    if (daily) {
      // essais du jour : soleils pleins (joués) et vides (restants)
      for (let i = 0; i < DAILY_LAUNCHES; i++) {
        const x = B.x + c3 + 8 + i * 15;
        g.fillStyle(i < daily.used ? PAL.sun : 0xffffff, 1).fillCircle(x * d, row * d, 6 * d);
        g.lineStyle(2 * d, PAL.outline).strokeCircle(x * d, row * d, 6 * d);
      }
    } else if (this.gs.inWinter) {
      // Hiver : chapeaux dégelés par ce lancer (pas de spores)
      I.snowflake(g, (B.x + c3 + 14) * d, row * d, 26 * d, 0x9fd8ff);
      this.txt(`×${this.gs.lastThaws}`, B.x + c3 + 30, row, 24);
    } else if (this.gs.inFriche) {
      // Friche : graines qui restent (pas de spores)
      if (!this.img('seed', B.x + c3 + 14, row, 28)) I.seed(g, (B.x + c3 + 14) * d, row * d, 24 * d);
      this.txt(`×${this.gs.fricheInfo().reserve}`, B.x + c3 + 30, row, 24);
    } else {
      this.spore(B.x + c3 + 14, row, 26);
      this.txt(`+${i18n.formatInt(res.gain)}`, B.x + c3 + 30, row, 24);
    }
    // objectifs remplis : icône + récompense
    const row2 = y + 84;
    const bw = 124;
    if (daily) {
      this.fit(
        this.txt(t('daily.sub', { n: daily.left, d: Math.round(daily.best) }), B.x + 20, row2, 18),
        B.w - bw - 40,
      );
      if (daily.left <= 0) return;
    } else if (this.gs.inWinter && (this.gs.lastThaws > 0 || this.gs.iceGlides > 0)) {
      // apprendre la règle là où elle se voit : on a glissé sans dégeler → le geste ; on a dégelé → bravo
      const key = this.gs.lastThaws > 0 ? 'winter.thawed' : 'winter.tip';
      // bandeau étroit (téléphone) : deux lignes plutôt qu'un texte rétréci
      const tip = B.w < 420 ? t(key).replace(/! /, '!\n') : t(key);
      this.fit(this.txt(tip, B.x + 20, row2, 18), B.w - bw - 40);
    } else if (this.gs.inFriche && this.gs.fricheInfo().over) {
      this.fit(this.txt(t('friche.over'), B.x + 20, row2, 20), B.w - bw - 40);
    } else if (res.completed.length && !this.gs.inSide) {
      const fitN = Math.max(0, Math.floor((B.w - bw - 30) / 96));
      // récompense en spores (critique M28 : « +20 » seul ne disait pas ce qu'on gagne) ;
      // colonnes à la largeur réelle pour que « +160 » et sa spore ne touchent pas l'objectif suivant
      let x = B.x + 24;
      const xMax = B.x + B.w - bw - 24;
      for (const c of res.completed.slice(0, fitN)) {
        if (x + 70 > xMax) break;
        this.objIcon(c.type, x, row2, 22);
        const o = this.txt(`+${c.reward}`, x + 16, row2, 24);
        const sx = x + 16 + (o ? o.width / d : 36) + 10;
        this.spore(sx, row2, 16);
        x = sx + 26;
      }
    } else if (!res.door) this.drawNearMiss(B.x + 20, row2, B.w - bw - 44, res.x, res.record);
    // relancer : vrai bouton (critique M13) ; toucher le bandeau relance aussi
    const p = 1 + 0.03 * Math.sin(time / 180);
    const rb = { x: B.x + B.w - bw - 12, y: row2 - 22, w: bw, h: 44 };
    this.chunky(rb, 0x7fd36a, 0x3f9a3a, p);
    this.ic('play', rb.x + 20, rb.y + rb.h / 2 - 1, 24, () =>
      I.play(g, (rb.x + 20) * d, (rb.y + rb.h / 2) * d, 20 * d),
    );
    if (this.gs.run.launches >= 2) {
      const ro = this.txt(t('shop.relaunch'), rb.x + 34, rb.y + rb.h / 2, 18);
      this.fit(ro, rb.w - 40);
    }
  }

  /**
   * « Presque » (audit rétention n°1, gradient d'objectif) : écart réel au record et barre du biome
   * avec relais, record, ce lancer et porte. Rien d'inventé : seulement les distances vraies. Chiffres seulement.
   */
  private drawNearMiss(x: number, y: number, w: number, xLaunch: number, record: boolean): void {
    const r = this.gs.run;
    const L = r.biome.length;
    const g = this.g;
    const d = this.d;
    const by = y + 10;
    const u = (m: number) => x + (Math.max(0, Math.min(L, m)) / L) * w;
    g.lineStyle(6 * d, 0xe8dcc8).lineBetween(x * d, by * d, (x + w) * d, by * d);
    g.lineStyle(6 * d, PAL.grass).lineBetween(x * d, by * d, u(xLaunch) * d, by * d);
    r.biome.relays.forEach((at, i) => {
      I.sling(g, u(at) * d, (by - 1) * d, 12 * d, i < r.relaysLit);
    });
    I.door(g, (x + w) * d, (by - 2) * d, 14 * d, r.doorReached);
    g.fillStyle(PAL.seed).fillCircle(u(xLaunch) * d, by * d, 5 * d);
    g.lineStyle(2 * d, PAL.outline).strokeCircle(u(xLaunch) * d, by * d, 5 * d);
    if (record) return;
    I.flag(g, (u(r.best) + 4) * d, (by - 8) * d, 14 * d, PAL.gold);
    const gap = r.best - xLaunch;
    if (gap > 0.05) {
      this.ic('flag', x + 8, y - 12, 20, () => I.flag(g, (x + 8) * d, (y - 12) * d, 18 * d, PAL.gold));
      this.txt(`−${gap.toFixed(1)} m`, x + 22, y - 12, 18, 0, 0.5, '#7a4a20');
    }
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
    const LP = this.L.panel;
    const h = Math.min(LP.h, this.modal === 'door' ? 500 : this.modal === 'map' ? 480 : LP.h);
    // écran bas en paysage : panneaux plus larges, à toute la hauteur (le bois reste à l'écran)
    const low = !this.L.portrait && this.L.cssH < 480;
    const fullH = this.L.cssH - 2 * PANEL_MV;
    if (this.modal === 'end' || this.modal === 'dailyEnd' || this.modal === 'fricheEnd' || this.modal === 'spring') {
      const ew = Math.min(this.L.cssW - 20, this.modal === 'end' ? (low ? 640 : 460) : 420);
      const eh = Math.min(fullH, this.modal === 'end' ? 520 : this.modal === 'spring' ? 400 : 480);
      this.panel = { x: (this.L.cssW - ew) / 2, y: (this.L.cssH - eh) / 2, w: ew, h: eh };
    } else if (this.modal === 'data' || this.modal === 'comfort') {
      // 4 phrases : un panneau étroit, lisible d'un coup d'œil
      const dw = Math.min(this.L.cssW - 20, 520);
      const dh = Math.min(fullH, this.L.portrait ? 520 : 470);
      this.panel = { x: (this.L.cssW - dw) / 2, y: (this.L.cssH - dh) / 2, w: dw, h: dh };
    } else if (this.modal === 'shop') this.panel = this.shopGeom().P;
    else if (this.modal === 'pause') this.panel = this.pauseGeom().panel;
    else if (low) {
      const w = Math.min(this.modal === 'door' ? 560 : 720, this.L.cssW - 20);
      this.panel = { x: (this.L.cssW - w) / 2, y: PANEL_MV, w, h: fullH };
    } else this.panel = { ...LP, y: LP.y + (LP.h - h) / 2, h };
    const P = this.panel;
    this.gBack
      .fillStyle(PAL.outline, this.modal === 'shop' ? 0.45 : 0.35)
      .fillRect(0, 0, this.scale.width, this.scale.height);
    // le bois déborde un peu du panneau : le crème commence à ~12 px du bord, comme l'ancien fond
    if (this.modal !== 'shop' && !this.skin('panel', { x: P.x - 6, y: P.y - 12, w: P.w + 12, h: P.h + 20 }))
      this.chunky({ ...P, h: P.h - 4 }, CREAM, CREAM_EDGE, 1, 24, false);
    if (this.modal === 'shop') this.drawShop(time);
    else if (this.modal === 'pause') this.drawPause(time);
    else if (this.modal === 'door') this.drawDoorPanel(time);
    else if (this.modal === 'map') this.drawMap(time);
    else if (this.modal === 'end') this.drawEnd(time);
    else if (this.modal === 'dailyEnd') this.drawDailyEnd(time);
    else if (this.modal === 'fricheEnd') this.drawFricheEnd(time);
    else if (this.modal === 'spring') this.drawSpring(time);
    else if (this.modal === 'records') this.drawRecords(time);
    else if (this.modal === 'herbarium') this.drawHerb();
    else if (this.modal === 'data') this.drawData();
    else if (this.modal === 'comfort') this.drawComfort();
    if (this.focus >= this.zones.length) this.focus = -1;
    const f = this.zones[this.focus];
    if (f) this.focusRing({ x: f.r.x - 4, y: f.r.y - 4, w: f.r.w + 8, h: f.r.h + 8 }, 14);
  }

  /** Cadre de sélection : lueur dorée large et pâle, puis trait or de 3 px. */
  private focusRing(r: Rect, rad: number): void {
    const d = this.d;
    const g = this.g;
    g.lineStyle(9 * d, FOCUS, 0.28).strokeRoundedRect(r.x * d, r.y * d, r.w * d, r.h * d, rad * d);
    g.lineStyle(3 * d, FOCUS, 1).strokeRoundedRect(r.x * d, r.y * d, r.w * d, r.h * d, rad * d);
  }

  private closeButton(): void {
    const P = this.panel;
    const r = { x: P.x + P.w - 56, y: P.y + 8, w: 48, h: 48 };
    this.zone('close', r, () => this.closeModal());
    if (this.img('close', r.x + 24, r.y + 24, 48)) return;
    this.g.fillStyle(0xf06a5a, 1).fillCircle((r.x + 24) * this.d, (r.y + 24) * this.d, 22 * this.d);
    this.g.lineStyle(3 * this.d, PAL.outline).strokeCircle((r.x + 24) * this.d, (r.y + 24) * this.d, 22 * this.d);
    const cx = (r.x + 24) * this.d;
    const cy = (r.y + 24) * this.d;
    const k = 7 * this.d;
    this.g
      .lineStyle(9 * this.d, PAL.outline)
      .lineBetween(cx - k, cy - k, cx + k, cy + k)
      .lineBetween(cx + k, cy - k, cx - k, cy + k);
    this.g
      .lineStyle(5 * this.d, 0xffffff)
      .lineBetween(cx - k, cy - k, cx + k, cy + k)
      .lineBetween(cx + k, cy - k, cx - k, cy + k);
  }

  /**
   * Boutique (étude 15/12/2026, M11 + M12 + 2 recherches internes) : une ligne par amélioration, en 3 zones fixes
   * qui ne se chevauchent jamais (icône | nom, niveau, effet | bouton prix), gros bouton Relancer en bas.
   * 1 colonne en portrait, 2 en paysage large.
   */
  private shopGeom(): { P: Rect; rows: Rect[]; launch: Rect } {
    const L = this.L;
    const m = 10;
    // 2 colonnes dès que l'écran est en paysage assez large : en 1 colonne, 740×360 débordait en bas
    const cols = L.portrait || L.cssW < 600 ? 1 : 2;
    const w = Math.min(cols === 1 ? 440 : 880, L.cssW - 2 * m);
    // en-tête (spores + croix) : son relief ne touche plus la première carte
    const head = 64;
    const gap = 10;
    const launchH = 60;
    // livraison 3 : 5 cartes ; en 2 colonnes, le bouton Relancer prend la 6e case
    const nRows = Math.ceil((UPGRADE_ORDER.length + (cols - 1)) / cols);
    const below = cols === 1 ? 12 + launchH : 0;
    const avail = L.cssH - 2 * m;
    const rowH = Math.max(76, Math.min(SHOP_ROW, (avail - head - below - 24 - (nRows - 1) * gap) / nRows));
    const h = head + nRows * rowH + (nRows - 1) * gap + below + 12;
    const P = { x: (L.cssW - w) / 2, y: Math.max(m, (L.cssH - h) / 2), w, h };
    const rw = (w - 24 - (cols - 1) * 12) / cols;
    const rows = UPGRADE_ORDER.map((_, i) => ({
      x: P.x + 12 + (i % cols) * (rw + 12),
      y: P.y + head + Math.floor(i / cols) * (rowH + gap),
      w: rw,
      h: rowH,
    }));
    const lw = Math.min(320, cols === 1 ? w - 24 : rw);
    const last = { x: P.x + 12 + (rw + 12), y: P.y + head + (nRows - 1) * (rowH + gap) };
    const launch =
      cols === 1
        ? { x: P.x + (w - lw) / 2, y: P.y + h - 12 - launchH, w: lw, h: launchH }
        : { x: last.x + (rw - lw) / 2, y: last.y + (rowH - launchH) / 2, w: lw, h: launchH };
    return { P, rows, launch };
  }

  /** Texte réduit si besoin pour tenir dans `maxW` (px CSS). */
  private fit(o: Phaser.GameObjects.Text | null, maxW: number): void {
    if (o && o.width > maxW * this.d) o.setScale((maxW * this.d) / o.width);
  }

  /** Comme fit, sans descendre sous l'échelle `min` (texte toujours lisible). */
  private fitMin(o: Phaser.GameObjects.Text | null, maxW: number, min: number): void {
    if (o && o.width > maxW * this.d) o.setScale(Math.max(min, (maxW * this.d) / o.width));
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
    if (id === 'spring') return (TUNING.springPerLevel * lv).toLocaleString(loc, { maximumFractionDigits: 1 }); // m/s (décimale gardée si le réglage change)
    if (id === 'dive')
      return (TUNING.diveV0 + TUNING.diveVPerLevel * Math.max(1, lv)).toLocaleString(loc, { maximumFractionDigits: 1 });
    if (id === 'stride')
      return (TUNING.vxMax + TUNING.strideStep * lv).toLocaleString(loc, { maximumFractionDigits: 1 });
    return i18n.formatInt(Math.round(TUNING.wideCapPerLevel * lv * 100));
  }

  /** « 1 → 2 », ou la seule valeur au niveau maximal. */
  private upEffect(id: UpgradeId, lv: number): string {
    if (lv >= maxLevel(id)) return t(`shop.${id}.one` as StringKey, { a: this.upValue(id, lv) });
    if (id === 'dive' && lv === 0) return t('shop.dive.one', { a: this.upValue(id, 1) });
    return t(`shop.${id}.value` as StringKey, { a: this.upValue(id, lv), b: this.upValue(id, lv + 1) });
  }

  private drawShop(time: number): void {
    const gs = this.gs;
    const r = gs.run;
    const d = this.d;
    const g = this.g;
    const { P, rows, launch } = this.shopGeom();
    // pastille des spores à la largeur du nombre, icône + nombre centrés (comme dans le HUD)
    const ss = i18n.formatInt(r.spores);
    const pill = { x: P.x + 12, y: P.y + 6, w: Math.min(220, P.w - 90, 30 + 6 + this.textW(ss, 28) + 36), h: 44 };
    this.chunky(pill, 0xfff6e2, 0xd8c9a8, 1, 22);
    this.iconText(pill.x + pill.w / 2, pill.y + 21, pill.w - 24, 30, (x, y) => this.spore(x, y, 30), ss, 28);
    // tant que les Ailes ne sont pas achetées, seule leur ligne s'achète (GDD 6.2) ; les autres restent visibles
    const locked0 = r.levels.flaps === 0;
    for (const [i, id] of UPGRADE_ORDER.entries()) {
      const rr = rows[i];
      const lv = r.levels[id];
      const max = maxLevel(id);
      const diveLocked = id === 'dive' && r.unlocked < DIVE_FROM_BIOME;
      const locked = (locked0 && id !== 'flaps') || diveLocked;
      const price = nextPrice(r.levels, id);
      const afford = !locked && price !== null && price <= r.spores;
      const fx = this.cardFx?.id === id ? time - this.cardFx.at : 1e9;
      const shake = this.cardFx && !this.cardFx.ok && fx < 300 ? Math.sin(fx / 25) * 5 : 0;
      const bump = this.cardFx?.ok && fx < 300 ? 1 + 0.04 * Math.sin((Math.PI * fx) / 300) : 1;
      const cr = { ...rr, x: rr.x + shake };
      if (!locked) this.zone(`card:${id}`, rr, () => this.selectCard(id));
      this.chunky(cr, locked ? 0xe6dfd4 : 0xfff6e2, locked ? 0xbdb3a4 : 0xd8c9a8, bump, 24, false);
      // zone 1 : icône
      // l'icône reste dans le cadre de la carte (elle dépassait à gauche : retour du 16/12)
      const ix = cr.x + 41;
      const iy = cr.y + cr.h / 2;
      if (!this.imgT(`ui-${id}`, ix, iy, 58, locked)) {
        g.fillStyle(locked ? 0xbdb3a4 : 0x4fae3c, 1).fillCircle(ix * d, iy * d, 28 * d);
        g.fillStyle(locked ? 0xd8d2c8 : 0x9be36b, 1).fillCircle((ix - 2) * d, (iy - 3) * d, 23 * d);
        g.fillStyle(0xffffff, 0.35).fillCircle((ix - 9) * d, (iy - 11) * d, 7 * d);
        g.lineStyle(3.5 * d, PAL.outline).strokeCircle(ix * d, iy * d, 28 * d);
        I.upgrade(g, id, ix * d, iy * d, 40 * d);
        if (locked) g.fillStyle(0xece6dc, 0.55).fillCircle(ix * d, iy * d, 27 * d);
      }
      if (locked) I.lock(this.gTop, (ix + 15) * d, (iy + 15) * d, 24 * d);
      // zone 3 : bouton prix, toujours au même endroit
      const bw = 104;
      const b = { x: cr.x + cr.w - 10 - bw, y: cr.y + (cr.h - 62) / 2, w: bw, h: 62 };
      // zone 2 : textes, bornés par l'icône et le bouton
      const tx = cr.x + 76;
      const tw = b.x - 10 - tx;
      const ink = locked ? '#8a8078' : INK;
      const top = cr.y + cr.h * 0.22;
      const nameO = this.txt(this.upName(id), tx, top, 21, 0, 0.5, ink);
      const lvO = this.txt(t('shop.level', { a: lv, b: max }), tx + tw, top, 15, 1, 0.5, '#5a4a68');
      this.fit(nameO, tw - (lvO ? lvO.width / d : 40) - 6);
      // niveau : pastilles jaunes (≤ 8 niveaux) ou barre de progression continue (Chapeau large, 16 : M39)
      const by = cr.y + cr.h * 0.42;
      const segW = Math.min(tw / max, 30);
      if (max > 8) {
        g.fillStyle(0xe8e1d6, 1).fillRoundedRect(tx * d, (by - 5) * d, tw * d, 10 * d, 5 * d);
        if (lv > 0)
          g.fillStyle(PAL.gold, 1).fillRoundedRect(
            tx * d,
            (by - 5) * d,
            Math.max(10, (tw * lv) / max) * d,
            10 * d,
            5 * d,
          );
        g.lineStyle(2 * d, PAL.outline, 0.6).strokeRoundedRect(tx * d, (by - 5) * d, tw * d, 10 * d, 5 * d);
      } else
        for (let k = 0; k < max; k++) {
          const on = k < lv;
          const rad = Math.min(8.5, segW / 2 - 1.5);
          const cx = tx + k * segW + rad + 1;
          g.fillStyle(on ? PAL.gold : 0xe8e1d6, 1).fillCircle(cx * d, by * d, rad * d);
          g.lineStyle(2 * d, PAL.outline, on ? 1 : 0.35).strokeCircle(cx * d, by * d, rad * d);
          if (on) g.fillStyle(0xffffff, 0.5).fillCircle((cx - rad * 0.3) * d, (by - rad * 0.3) * d, rad * 0.3 * d);
        }
      if (locked) {
        const o = this.txt(
          t(diveLocked && !locked0 ? 'shop.diveLocked' : 'shop.locked'),
          tx,
          cr.y + cr.h * 0.7,
          15,
          0,
          0.5,
          '#7a6a5a',
        );
        this.fit(o, tw + bw + 6);
        continue;
      }
      const eo = this.txt(this.upEffect(id, lv), tx, cr.y + cr.h * 0.64, 22);
      this.fit(eo, tw);
      const unknown = id === 'tempo' && !gs.perfectKnown;
      const uo = this.txt(
        t(unknown ? 'shop.tempo.unitNew' : (`shop.${id}.unit` as StringKey)),
        tx,
        cr.y + cr.h * 0.85,
        14,
        0,
        0.5,
        '#5a4a68',
      );
      this.fit(uo, tw);
      if (price === null) {
        this.chunky(b, 0xffd84a, 0xd9a520);
        this.iconText(
          b.x + b.w / 2,
          b.y + (b.h - 2) / 2,
          b.w - 14,
          26,
          (x, y) => this.ic('star', x, y, 28, () => I.star(g, x * d, y * d, 24 * d)),
          t('shop.max'),
          22,
        );
        continue;
      }
      this.zone(`buy:${id}`, b, () => this.buy(id));
      const pulse = afford ? 1 + 0.03 * Math.sin(time / 160) : 1;
      if (afford) this.chunky(b, 0xffd84a, 0xd9a520, pulse);
      else this.chunky(b, 0xd9d4cc, 0x9e978c);
      const py = afford ? b.y + (b.h - 2) / 2 : b.y + 22;
      this.iconText(
        b.x + b.w / 2,
        py,
        b.w - 14,
        22,
        (x, y) => this.spore(x, y, 22),
        i18n.formatInt(price),
        24,
        afford ? INK : '#5e564e',
      );
      if (!afford) {
        // progression vers le prix (maquette M15) : la barre se remplit à mesure qu'on gagne des spores
        const k = Math.max(0, Math.min(1, r.spores / price));
        const bar = { x: b.x + 10, y: b.y + 42, w: b.w - 20, h: 10 };
        g.fillStyle(0x4a3f52, 1).fillRoundedRect(bar.x * d, bar.y * d, bar.w * d, bar.h * d, 5 * d);
        if (k > 0)
          g.fillStyle(PAL.gold, 1).fillRoundedRect(
            bar.x * d,
            bar.y * d,
            Math.max(bar.h, bar.w * k) * d,
            bar.h * d,
            5 * d,
          );
      }
    }
    // relancer : toujours là, même sans achat
    this.zone('launch', launch, () => this.closeModal());
    this.chunky(launch, 0x7fd36a, 0x3f9a3a);
    const lo = this.txt(
      t('shop.relaunch'),
      launch.x + launch.w / 2,
      launch.y + launch.h / 2,
      30,
      0.5,
      0.5,
      '#ffffff',
      6,
    );
    this.fit(lo, launch.w - 20);
    this.closeButton();
  }

  private selectCard(id: UpgradeId): void {
    if (this.shopSel !== id) audio.play('uiTap');
    this.shopSel = id;
  }

  /** Carte choisie à l'ouverture : la première qu'on peut payer, sinon la première proposée. */
  private defaultCard(): UpgradeId {
    const r = this.gs.run;
    const offered = offeredUpgrades(r.levels, r.unlocked);
    return offered.find((id) => (nextPrice(r.levels, id) ?? Infinity) <= r.spores) ?? offered[0] ?? 'flaps';
  }

  private buy(id: UpgradeId): void {
    const o = this.gs.buyUpgrade(id);
    this.cardFx = { id, ok: o.ok, at: this.time.now };
    this.shopSel = id;
  }

  private pauseGeom(): ReturnType<typeof pauseLayout> {
    const L = this.L;
    return pauseLayout(L.cssW, L.cssH, L.portrait, {
      codeConfirm: this.pendingCode !== null,
      eraseConfirm: this.erase !== 0,
      warn: !this.gs.storageOk,
    });
  }

  /**
   * Pause : 6 lignes (musique, sons, langue, effets, code, effacer), 1 colonne en portrait, 2 en paysage.
   * Chaque bouton fait la hauteur de sa ligne (48 + relief), avec un vrai espace entre deux lignes ;
   * les libellés sont bornés par leurs boutons.
   */
  private drawPause(time: number): void {
    const gs = this.gs;
    const G = this.pauseGeom();
    const d = this.d;
    const g = this.g;
    const o = gs.options;
    const T = G.title;
    this.ribbon(t('ui.pause'), T.x + T.w / 2, G.titleY, Math.min(300, T.w), 26);
    const bh = PAUSE_BTN;
    // bande de boutons : le bas de la ligne (une confirmation met son texte au-dessus)
    const band = (R: Rect) => {
      const y = R.y + R.h - bh - 8;
      return { y, cy: y + (bh - 2) / 2 };
    };
    const small = (s: string, r: Rect, act: () => void, id: string, on = false, danger = false) => {
      this.zone(id, r, act);
      this.button(r, false, danger ? DANGER : on ? 0xfff3a0 : 0xffffff, 1);
      const so = this.txt(s, r.x + r.w / 2, r.y + (r.h - 2) / 2, danger ? 17 : 18, 0.5, 0.5, danger ? '#fff6e2' : INK);
      this.fit(so, r.w - 12);
    };
    const label = (s: string, x: number, cy: number, maxW: number) =>
      this.fit(this.txt(s, x, cy, this.L.portrait ? 16 : 17), maxW);
    const note = (s: string, R: Rect) =>
      this.fit(this.txt(s, R.x + R.w / 2, R.y + PAUSE_NOTE / 2, 15, 0.5, 0.5, '#9a2b2b'), R.w);
    // curseur du kit : barre crème, partie vide brune, bouton champignon ; pas de 10 %
    const vol = (R: Rect, key: 'music' | 'sfx', text: string) => {
      const { y, cy } = band(R);
      const sw = Math.max(120, Math.min(230, R.w * 0.55));
      const S = { x: R.x + R.w - sw, y, w: sw, h: bh };
      I.speaker(g, (R.x + 13) * d, cy * d, 26 * d, key === 'music');
      label(text, R.x + 32, cy, S.x - 10 - (R.x + 32));
      const v = o[key];
      const x0 = S.x + 20;
      const x1 = S.x + S.w - 20;
      const set = (nv: number) => {
        const q = Math.round(Math.max(0, Math.min(1, nv)) * 10) / 10;
        if (q === gs.options[key]) return;
        gs.setOption({ [key]: q });
        audio.play('uiTap');
      };
      // Entrée : un cran plus bas, et repart du haut après 0 ; flèches : un cran
      this.zone(`${key}`, S, () => set(v <= 0 ? 1 : v - VOL_STEP), {
        drag: (x) => set((x - x0) / (x1 - x0)),
        step: (dir) => set(v + dir * VOL_STEP),
      });
      const bar = { x: S.x + 4, y: cy - 12, w: S.w - 8, h: 24 };
      const kx = x0 + (x1 - x0) * v;
      if (!this.skin('pill', bar)) {
        g.fillStyle(CREAM, 1).fillRoundedRect(bar.x * d, bar.y * d, bar.w * d, bar.h * d, 12 * d);
        g.lineStyle(3 * d, PAL.outline).strokeRoundedRect(bar.x * d, bar.y * d, bar.w * d, bar.h * d, 12 * d);
      }
      // partie vide, à droite du bouton
      const ex = Math.min(kx, bar.x + bar.w - 14);
      if (bar.x + bar.w - 7 - ex > 2)
        g.fillStyle(0x7a5a3c, 0.9).fillRoundedRect(ex * d, (cy - 6) * d, (bar.x + bar.w - 7 - ex) * d, 12 * d, 6 * d);
      if (!this.imgT('kit-knob', kx, cy - 3, 40)) {
        g.fillStyle(0xe8503a, 1).fillCircle(kx * d, cy * d, 15 * d);
        g.lineStyle(3 * d, PAL.outline).strokeCircle(kx * d, cy * d, 15 * d);
      }
    };
    const [rMusic, rSfx, rLang, rFx, rCode, rErase] = G.rows;
    vol(rMusic, 'music', t('options.musicVolume'));
    vol(rSfx, 'sfx', t('options.sfxVolume'));
    // langue : changement immédiat
    {
      const { y, cy } = band(rLang);
      const rx = rLang.x + rLang.w;
      label(t('options.language'), rLang.x, cy, rLang.w - 128 - 10);
      small('FR', { x: rx - 120, y, w: 56, h: bh }, () => gs.setOption({ lang: 'fr' }), 'lang-fr', i18n.lang === 'fr');
      small('EN', { x: rx - 56, y, w: 56, h: bh }, () => gs.setOption({ lang: 'en' }), 'lang-en', i18n.lang === 'en');
    }
    {
      // « Rythme & confort » (M48) : tolérance du parfait, vitesse, effets réduits, dans un panneau à part
      const { y } = band(rFx);
      small(t('options.comfort'), { x: rFx.x, y, w: rFx.w, h: bh }, () => this.openModal('comfort'), 'comfort');
    }
    if (G.warn) note(t('save.warn'), G.warn);
    // code de sauvegarde : changer d'appareil, ou seule sauvegarde si le navigateur ne garde rien
    const msgOn = time - this.codeMsgAt < 2400;
    const yesNo = (R: Rect, idp: string, no: () => void, yes: () => void) => {
      const { y } = band(R);
      const cx = R.x + R.w / 2;
      small(t('ui.no'), { x: cx - 106, y, w: 100, h: bh }, no, `${idp}-no`);
      small(t('ui.yes'), { x: cx + 6, y, w: 100, h: bh }, yes, `${idp}-yes`);
    };
    if (this.pendingCode === null) {
      const { y } = band(rCode);
      const half = (rCode.w - 12) / 2;
      small(
        t(msgOn && this.codeMsg === 'copied' ? 'save.copied' : 'save.export'),
        { x: rCode.x, y, w: half, h: bh },
        () => this.copySaveCode(),
        'save-export',
        msgOn && this.codeMsg === 'copied',
      );
      small(
        t(
          msgOn && this.codeMsg === 'bad'
            ? 'save.bad'
            : msgOn && this.codeMsg === 'noStorage'
              ? 'save.noStorage'
              : 'save.import',
        ),
        { x: rCode.x + half + 12, y, w: half, h: bh },
        () => void this.askSaveCode(),
        'save-import',
      );
    } else {
      note(t('save.confirm'), rCode);
      yesNo(
        rCode,
        'save',
        () => {
          this.pendingCode = null;
        },
        () => {
          const code = this.pendingCode ?? '';
          this.pendingCode = null;
          const r = gs.applySaveCode(code);
          if (r !== 'ok') {
            this.codeMsg = r;
            this.codeMsgAt = this.time.now;
          }
        },
      );
    }
    // effacer : double confirmation
    if (this.erase === 0) {
      const msg = time - this.erasedAt < 2000 ? t('options.erased') : t('options.eraseSave');
      small(
        msg,
        { x: rErase.x, y: band(rErase).y, w: rErase.w, h: bh },
        () => {
          this.erase = 1;
        },
        'erase',
        false,
        true,
      );
    } else {
      note(t(this.erase === 1 ? 'options.eraseConfirm1' : 'options.eraseConfirm2'), rErase);
      yesNo(
        rErase,
        'erase',
        () => {
          this.erase = 0;
        },
        () => {
          if (this.erase === 1) this.erase = 2;
          else {
            this.erase = 0;
            this.erasedAt = this.time.now;
            gs.eraseSave();
          }
        },
      );
    }
    // charte : rien ne quitte l'appareil (M47) ; la ligne disparaît sur les écrans trop bas
    if (G.privacy) {
      const pr = G.privacy;
      this.zone('privacy', pr, () => this.openModal('data'));
      this.fit(this.txt(t('options.privacy'), pr.x + pr.w / 2, pr.y + pr.h / 2, 15, 0.5, 0.5, '#5a4a60'), pr.w);
    }
    // écran bas : la ligne n'a pas la place, un bouton cadenas dans l'en-tête y mène
    if (G.lock) {
      const lk = G.lock;
      this.zone('privacy', lk, () => this.openModal('data'));
      this.button(lk, false, 0xffffff, 1);
      I.lock(this.gTop, (lk.x + lk.w / 2) * d, (lk.y + lk.h / 2 - 1) * d, 26 * d);
    }
    const rr = G.resume;
    this.zone('resume', rr, () => this.closeModal());
    this.button(rr, false, 0x7fd36a, 1);
    const rcy = rr.y + (rr.h - 2) / 2;
    this.iconText(
      rr.x + rr.w / 2,
      rcy,
      rr.w - 24,
      30,
      (x, y) => this.ic('play', x, y, 30, () => I.play(g, x * d, y * d, 28 * d)),
      t('ui.resume'),
      20,
    );
  }

  private copySaveCode(): void {
    audio.play('uiTap');
    const code = this.gs.saveCode();
    const shown = () => {
      // presse-papiers refusé : le code est montré pour une copie à la main
      try {
        window.prompt(t('save.copyHere'), code);
      } catch {
        /* boîtes de dialogue refusées */
      }
    };
    try {
      const p = navigator.clipboard?.writeText(code);
      if (!p) {
        shown();
        return;
      }
      void p
        .then(() => {
          this.codeMsg = 'copied';
          this.codeMsgAt = this.time.now;
        })
        .catch(shown);
    } catch {
      shown();
    }
  }

  /** Lit un code : presse-papiers d'abord (un seul geste), sinon boîte de saisie. Demande confirmation ensuite. */
  private async askSaveCode(): Promise<void> {
    audio.play('uiTap');
    let text: string | null = null;
    try {
      text = (await navigator.clipboard?.readText()) ?? null;
    } catch {
      text = null;
    }
    if (!text || !this.gs.checkSaveCode(text)) {
      try {
        text = window.prompt(t('save.prompt'));
      } catch {
        text = null;
      }
    }
    if (!text) return;
    if (!this.gs.checkSaveCode(text)) {
      this.codeMsg = 'bad';
      this.codeMsgAt = this.time.now;
      return;
    }
    this.pendingCode = text;
  }

  /** Biome terminé : gain, distance, lancers ; gros bouton vers le biome suivant, petit bouton pour rester. */
  private drawDoorPanel(time: number): void {
    const gs = this.gs;
    const res = gs.last;
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    // panneau bas et assez large (paysage) : porte et gains à gauche, boutons à droite ;
    // en une colonne, le contenu demande ~480 px de haut (sinon « Rester » mord le cadre)
    const low = !this.L.portrait && P.h < 480;
    // titre sur ruban, après la première minute seulement (aucun mot avant)
    const title = gs.playMs >= 60_000 && (low || P.h >= 430);
    if (title) this.ribbon(t('door.title'), P.x + P.w / 2, P.y + 28, Math.min(320, P.w - 40), 24);
    const top = title && !low ? 44 : 0;
    const lx = low ? P.x + P.w * 0.28 : P.x + P.w / 2;
    const dy = low ? P.y + Math.max(80, P.h * 0.4) : P.y + 80 + top;
    const pulse = 1 + 0.06 * Math.sin(time / 200);
    g.fillStyle(PAL.accent, 0.35).fillCircle(lx * d, dy * d, (low ? 52 : 60) * d * pulse);
    I.door(g, lx * d, dy * d, (low ? 72 : 84) * d, true);
    const rows: Array<[(x: number, y: number) => void, string]> = [
      [(x, y) => this.spore(x, y, 30), `+${i18n.formatInt(res?.doorGain ?? 0)}`],
      [(x, y) => void (this.img('seed', x, y, 36) || I.seed(g, x * d, y * d, 30 * d)), String(gs.run.biomeLaunches)],
    ];
    let y = low ? dy + 70 : P.y + 150 + top;
    for (const [icon, s] of rows) {
      icon(lx - 50, y);
      this.txt(s, lx - 26, y, 24);
      y += low ? 40 : 44;
    }
    // pétales du biome (vague 5) : 5 emplacements pleins ou vides, sous les gains (colonne de gauche en paysage bas)
    petalRow(this.herbUi(), gs.run.biome.id, gs.petals, lx, y + 4, low ? 28 : 34);
    if (!low) y += 48;
    const cx = low ? P.x + P.w * 0.68 : lx;
    if (low) y = P.y + Math.max(76, P.h * 0.3);
    const cur = gs.run.biome.id;
    const next = (cur + 1) as BiomeId;
    const canGo = next <= gs.run.unlocked && !!BIOMES[next];
    const bw = Math.min(300, low ? P.w * 0.56 - 24 : P.w - 40);
    if (canGo) {
      const rr = { x: cx - bw / 2, y: y + 4, w: bw, h: 66 };
      this.zone('next', rr, () => this.travel(next));
      this.button(rr, false, 0x7fd36a, 1, pulse);
      this.biomeIc(next, rr.x + 38, rr.y + rr.h / 2, 50);
      this.fit(this.txt(t(`biome.${next}` as StringKey), rr.x + 70, rr.y + rr.h / 2 - 2, 24), rr.w - 120);
      this.ic('play', rr.x + rr.w - 30, rr.y + rr.h / 2, 32, () =>
        I.play(g, (rr.x + rr.w - 30) * d, (rr.y + rr.h / 2) * d, 30 * d),
      );
      const sr = { x: cx - 80, y: rr.y + rr.h + 14, w: 160, h: 50 };
      this.zone('continue', sr, () => this.closeModal());
      this.button(sr, false, 0xffffff, 1);
      this.txt(t('door.stay'), sr.x + sr.w / 2, sr.y + sr.h / 2, 18, 0.5, 0.5);
    } else {
      this.fit(this.txt(t('door.soon'), cx, y, 18, 0.5, 0.5), low ? bw : P.w - 40);
      const rr = { x: cx - 60, y: y + 26, w: 120, h: 56 };
      this.zone('continue', rr, () => this.closeModal());
      this.button(rr, false, 0x7fd36a, 1, pulse);
      this.ic('play', rr.x + rr.w / 2, rr.y + rr.h / 2, 36, () =>
        I.play(g, (rr.x + rr.w / 2) * d, (rr.y + rr.h / 2) * d, 34 * d),
      );
    }
  }

  /** Carte (GDD 11) : les biomes en frise verticale, cadenas, record et porte ; toucher un biome ouvert = y aller. */
  private drawMap(_time: number): void {
    const gs = this.gs;
    const r = gs.adv;
    const di = gs.dailyInfo();
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    this.closeButton();
    // Records et succès : coupe à côté de la croix
    const tr = { x: P.x + P.w - 112, y: P.y + 8, w: 48, h: 48 };
    this.ribbon(t('map.title'), P.x + 10, P.y + 32, Math.min(260, tr.x - 56 - (P.x + 10)), 24, true);
    this.button(tr, false, 0xfff3a0, 1);
    this.ic('trophy', tr.x + 24, tr.y + 24, 38, () => I.trophy(g, (tr.x + 24) * d, (tr.y + 24) * d, 38 * d));
    const nAch = ACHIEVEMENTS.filter((id) => r.achievements[id] !== undefined).length;
    // compteur en pastille sous la coupe (la place à gauche va à l'Herbier, vague 5)
    this.countBadge(`${nAch}/${ACHIEVEMENTS.length}`, tr.x + 24, tr.y + 48);
    this.zone('records', tr, () => {
      this.recSel = null;
      this.openModal('records');
    });
    // Herbier (vague 5) : pétale à gauche de la coupe, compteur en pastille dessous
    const hb = { x: tr.x - 56, y: tr.y, w: 48, h: 48 };
    this.button(hb, false, 0xffe6f4, 1);
    if (!this.imgT('petal', hb.x + 24, hb.y + 24, 34)) I.star(g, (hb.x + 24) * d, (hb.y + 24) * d, 30 * d, 0xff9ad5);
    this.countBadge(`${gs.petals.length}/${PETAL_COUNT}`, hb.x + 24, hb.y + 48);
    this.zone('herbarium', hb, () => this.openModal('herbarium'));
    // 6 : acte 2, le Pré d'hiver (après la Clairière)
    const ids = [1, 2, 3, 4, 5, 6];
    const top = P.y + 66;
    // une colonne si les lignes gardent 52 px ; sinon deux (téléphone en paysage), lues de haut en bas
    const cols = (P.h - 66 - 16) / (ids.length + 1) >= 52 ? 1 : 2;
    const perCol = Math.ceil((ids.length + 1) / cols);
    const rowH = Math.min(68, (P.h - 66 - 16) / perCol);
    const cw = (P.w - 28 - (cols - 1) * 12) / cols;
    const slot = (i: number) => ({
      x: P.x + 14 + Math.floor(i / perCol) * (cw + 12),
      y: top + (i % perCol) * rowH,
      w: cw,
      h: rowH - 8,
    });
    this.drawDailyRow({ ...slot(ids.length), y: slot(ids.length).y + 4 }, di);
    ids.forEach((id, i) => {
      const R = slot(i);
      if (id === 6) {
        this.drawWinterRow(R);
        return;
      }
      const exists = id <= LAST_BIOME || id === 5;
      const open = id === 5 ? !!r.finished : exists && id <= r.unlocked;
      const here = id === r.biome.id && !gs.inSide;
      const cy = R.y + R.h / 2;
      this.mapRow(R, here ? 'here' : open ? 'open' : 'locked');
      const bs = Math.min(50, R.h - 6);
      this.biomeIc(id, R.x + 8 + bs / 2, cy, bs, !open);
      const tx = R.x + 16 + bs;
      const name = t(`biome.${id}` as StringKey);
      const color = open ? INK : '#7a6a80';
      this.fit(this.txt(name, tx, cy - (open ? 10 : 9), 19, 0, 0.5, color), R.w - bs - 130);
      let sub: string;
      if (!exists) sub = t('map.soon');
      else if (!open) sub = t('map.locked', { b: t(`biome.${id - 1}` as StringKey) });
      else if (id === 5) sub = r.friche ? t('friche.best', { r: this.fricheTxt(r.friche) }) : t('end.phrase');
      else if (here) sub = t('map.here');
      else {
        const best = id === r.biome.id ? r.best : (r.others[id as BiomeId]?.best ?? 0);
        sub = `${Math.round(best)} / ${biomeOf(id as BiomeId).length} m`;
      }
      // Clairière : deux boutons à droite (fin, Friche)
      this.fit(this.txt(sub, tx, cy + 12, 14, 0, 0.5, open ? '#5a4a60' : '#8a7a90'), R.w - bs - 90);
      if (open && id === 5) {
        // la ligne rouvre la fin ; son bouton (graine) mène à la Friche
        this.zone('end', R, () => this.openEnd());
        const fr = { x: R.x + R.w - 52, y: cy - 22, w: 44, h: 44 };
        this.button(fr, false, gs.inFriche ? 0xffffff : 0x7fd36a, 1);
        if (!this.img('seed', fr.x + 22, fr.y + 22, 30)) I.seed(g, (fr.x + 22) * d, (fr.y + 22) * d, 24 * d);
        this.zone('friche', fr, () => this.goFriche());
        return;
      }
      if (open) {
        // porte franchie : étoile ; sinon multiplicateur de spores
        if (doorDone(r, id as BiomeId))
          this.ic('star', R.x + R.w - 74, cy, 26, () => I.star(g, (R.x + R.w - 74) * d, cy * d, 22 * d));
        else {
          // multiplicateur des spores de ce biome : pastille spore + ×N
          this.spore(R.x + R.w - 92, cy, 16);
          this.txt(`×${biomeOf(id as BiomeId).multiplier}`, R.x + R.w - 82, cy, 16, 0, 0.5, '#5a4a60');
        }
      }
      if (open && !here) {
        const br = { x: R.x + R.w - 52, y: cy - 22, w: 44, h: 44 };
        this.button(br, false, 0x7fd36a, 1);
        this.ic('play', br.x + 22, br.y + 22, 26, () => I.play(g, (br.x + 22) * d, (br.y + 22) * d, 24 * d));
        this.zone(`go:${id}`, R, () => this.travel(id as BiomeId));
      }
    });
  }

  /** Ligne du Pré d'hiver sur la carte : ouverte après la Clairière ; relais rallumés ou Printemps. */
  private drawWinterRow(R: Rect): void {
    const gs = this.gs;
    const wi = gs.winterInfo();
    const g = this.g;
    const d = this.d;
    const open = wi.open;
    const here = wi.active;
    const cy = R.y + R.h / 2;
    this.mapRow(R, here ? 'here' : open ? 'open' : 'locked');
    const bs = Math.min(50, R.h - 6);
    this.winterIc(R.x + 8 + bs / 2, cy, bs, !open, wi.biome);
    const tx = R.x + 16 + bs;
    this.fit(
      this.txt(t(`winter.name.${wi.biome}` as StringKey), tx, cy - 10, 19, 0, 0.5, open ? INK : '#7a6a80'),
      R.w - bs - 130,
    );
    const sub = !open
      ? t('map.locked', { b: t('biome.4') })
      : here
        ? t('map.here')
        : wi.done
          ? t('winter.allSpring')
          : wi.spring
            ? t('winter.spring')
            : t('winter.progress', { n: wi.relaysLit, m: wi.relays });
    this.fit(this.txt(sub, tx, cy + 12, 14, 0, 0.5, open ? '#5a4a60' : '#8a7a90'), R.w - bs - 90);
    if (!open) return;
    if (wi.done) this.ic('star', R.x + R.w - 74, cy, 26, () => I.star(g, (R.x + R.w - 74) * d, cy * d, 22 * d));
    if (here) return;
    const br = { x: R.x + R.w - 52, y: cy - 22, w: 44, h: 44 };
    this.button(br, false, 0x9fd8ff, 1);
    this.ic('play', br.x + 22, br.y + 22, 26, () => I.play(g, (br.x + 22) * d, (br.y + 22) * d, 24 * d));
    this.zone('go:winter', R, () => {
      this.modal = null;
      this.focus = -1;
      this.blockUntil = this.time.now + 250;
      gs.enterWinter();
    });
  }

  /** Fin : arbre-champignon qui pousse, bilan en icônes et nombres, partager, continuer. */
  private drawEnd(time: number): void {
    const gs = this.gs;
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    const age = time - this.openedAt;
    // écran bas (paysage) : l'arbre à gauche, titre, bilan et boutons à droite
    // deux colonnes seulement en paysage (en portrait court, le panneau est trop étroit : revue interface)
    const low = !this.L.portrait && P.h < 480;
    // une colonne : le ciel rétrécit si le panneau est court (titre, 3 lignes et boutons demandent ~300 px)
    const sky = low
      ? { x: P.x + 6, y: P.y + 6, w: P.w * 0.42, h: P.h - 12 }
      : { x: P.x + 6, y: P.y + 6, w: P.w - 12, h: Math.max(110, Math.min(210, P.h - 300)) };
    const R = low ? { x: sky.x + sky.w + 6, w: P.x + P.w - 6 - (sky.x + sky.w + 6) } : { x: P.x, w: P.w };
    const cx = R.x + R.w / 2;
    // ciel doré de la Clairière, dans le crème (le bois commence au bord du panneau)
    g.fillGradientStyle(0xffe9a8, 0xffe9a8, 0xbff0c8, 0xbff0c8, 1).fillRoundedRect(
      sky.x * d,
      sky.y * d,
      sky.w * d,
      sky.h * d,
      18 * d,
    );
    const k = Math.min(1, age / 1400);
    const ts = Math.min(240, sky.h * 1.05, sky.w * 1.1);
    const tx = sky.x + sky.w / 2;
    const tb = sky.y + sky.h - 8;
    I.bigTree(g, tx * d, tb * d, ts * d, k, time);
    // spores qui montent
    for (let i = 0; i < 14; i++) {
      const u = (((time / 2600 + i / 14) % 1) + 1) % 1;
      const x = sky.x + 24 + ((i * 97) % (sky.w - 48));
      const y = tb - 2 - u * (sky.h - 30);
      g.fillStyle(PAL.spore, 0.9 * (1 - u) * k).fillCircle(x * d, y * d, (3 + (i % 3)) * d);
    }
    const ty = low ? P.y + 32 : sky.y + sky.h + 20;
    this.ribbon(t('biome.5'), cx, ty, Math.min(320, R.w - 16), 26);
    this.fit(this.txt(t('end.phrase'), cx, ty + 32, 17, 0.5, 0.5, '#5a4a60'), R.w - 30);
    const st = endStats(gs.run);
    const cells: Array<[(x: number, y: number) => void, string]> = [
      [(x, y) => void (this.img('seed', x, y, 32) || I.seed(g, x * d, y * d, 28 * d)), i18n.formatInt(st.launches)],
      [(x, y) => I.clock(g, x * d, y * d, 30 * d), t('unit.min', { n: Math.max(1, Math.round(st.ms / 60000)) })],
      [(x, y) => I.mushroom(g, x * d, y * d, 30 * d, PAL.tiers[0], 2), i18n.formatInt(st.planted)],
      [(x, y) => this.ic('bounces', x, y, 30, () => I.bounces(g, x * d, y * d, 26 * d)), String(st.bounces)],
      [(x, y) => this.ic('star', x, y, 28, () => I.star(g, x * d, y * d, 24 * d)), String(st.perfects)],
      [(x, y) => I.mushroom(g, x * d, y * d, 30 * d, PAL.tiers[3], 4), `×${st.biggest}`],
    ];
    const colW = (R.w - 40) / 2;
    const cy0 = ty + (low ? 64 : 68);
    const pitch = low ? 38 : 42;
    cells.forEach(([icon, v], i) => {
      const x = R.x + 20 + (i % 2) * colW + 26;
      const y = cy0 + Math.floor(i / 2) * pitch;
      icon(x, y);
      this.fit(this.txt(v, x + 24, y, 22), colW - 52);
    });
    if (age < 1500) return;
    const by = Math.min(P.y + P.h - 70, cy0 + 3 * pitch + 8);
    // Friche ouverte : bouton au milieu, entre partager et continuer
    const bw = Math.min(150, (R.w - 36) / 3);
    const share = { x: cx - bw * 1.5 - 8, y: by, w: bw, h: 56 };
    const fr = { x: cx - bw / 2, y: by, w: bw, h: 56 };
    const cont = { x: cx + bw / 2 + 8, y: by, w: bw, h: 56 };
    this.zone('friche', fr, () => this.goFriche());
    this.button(fr, false, 0xc8efa8, 1);
    if (!this.img('seed', fr.x + 22, fr.y + fr.h / 2, 28)) I.seed(g, (fr.x + 22) * d, (fr.y + fr.h / 2) * d, 22 * d);
    this.fit(this.txt(t('friche.title'), fr.x + 40, fr.y + fr.h / 2, 18, 0, 0.5), bw - 46);
    this.zone('share', share, () => this.share());
    this.button(share, false, 0x9fe0ff, 1);
    const copied = time - this.copiedAt < 1800;
    this.fit(
      this.txt(copied ? t('end.copied') : t('end.share'), share.x + share.w / 2, share.y + share.h / 2, 19, 0.5, 0.5),
      bw - 16,
    );
    this.zone('continue', cont, () => this.closeModal());
    this.button(cont, false, 0x7fd36a, 1, 1 + 0.05 * Math.sin(time / 200));
    this.ic('play', cont.x + cont.w / 2, cont.y + cont.h / 2, 34, () =>
      I.play(g, (cont.x + cont.w / 2) * d, (cont.y + cont.h / 2) * d, 32 * d),
    );
  }

  /** Icône d'un succès (px CSS) ; grisé avec cadenas tant qu'il n'est pas obtenu. */
  private achIcon(id: AchievementId, x: number, y: number, s: number, got: boolean): void {
    const g = this.g;
    const d = this.d;
    const X = x * d;
    const Y = y * d;
    const S = s * d;
    g.fillStyle(got ? 0xfff3a0 : 0xe8e0d8, 1).fillCircle(X, Y, S * 0.5);
    g.lineStyle(3 * d, got ? PAL.gold : CREAM_EDGE).strokeCircle(X, Y, S * 0.5);
    const k = S * 0.62;
    if (this.imgT(`ach-${id}`, x, y, s * 1.04, !got)) {
      if (!got) {
        this.gTop.fillStyle(0xf4efe8, 0.5).fillCircle(X, Y, S * 0.5);
        I.lock(this.gTop, X + S * 0.3, Y - S * 0.3, S * 0.34);
      }
      return;
    }
    const badge = (n: string) => this.txt(n, x + s * 0.3, y + s * 0.32, Math.max(12, s * 0.26), 0.5, 0.5, '#ffffff', 4);
    switch (id) {
      case 'firstMush':
        I.mushroom(g, X, Y, k, PAL.tiers[0], 1);
        break;
      case 'firstFusion':
        I.tierUp(g, X, Y, k);
        break;
      case 'firstPerfect':
        I.star(g, X, Y, k);
        break;
      case 'tier4':
        I.mushroom(g, X, Y, k, PAL.tiers[3], 4);
        break;
      case 'door1':
      case 'door2':
      case 'door3':
      case 'door4':
        I.biomeBadge(g, Number(id.slice(4)), X, Y, k * 1.2, false);
        I.door(g, X + S * 0.24, Y + S * 0.22, k * 0.5, true);
        break;
      case 'finish':
        I.biomeBadge(g, 5, X, Y, k * 1.2, false);
        break;
      case 'finishLaunches':
        I.seed(g, X, Y, k * 0.9);
        badge('110');
        break;
      case 'finishTime':
        I.clock(g, X, Y, k);
        badge('35');
        break;
      case 'bounces15':
        I.bounces(g, X, Y, k);
        badge('15');
        break;
      case 'perfects10':
        I.star(g, X, Y, k, PAL.tiers[3]);
        badge('10');
        break;
      case 'flight25':
        I.wing(g, X, Y, k);
        badge('25');
        break;
      case 'planted80':
        I.mushroom(g, X, Y, k, PAL.tiers[1], 2);
        badge('80');
        break;
      case 'tier3x3':
        for (const dx of [-0.22, 0, 0.22])
          I.mushroom(g, X + dx * S, Y + (dx === 0 ? -0.06 : 0.06) * S, k * 0.55, PAL.tiers[2], 3);
        break;
      case 'noFlapDoor':
        I.door(g, X, Y, k, true);
        g.lineStyle(4 * d, 0xe0453a).lineBetween(X - S * 0.32, Y + S * 0.32, X + S * 0.32, Y - S * 0.32);
        break;
      case 'allUpgrades':
        I.shop(g, X, Y, k);
        break;
      case 'dailyStreak7':
        I.daily(g, X, Y + S * 0.08, k, false);
        badge('7');
        break;
      case 'dailyDoor':
        I.daily(g, X - S * 0.08, Y + S * 0.04, k * 0.9, false);
        I.door(g, X + S * 0.22, Y + S * 0.16, k * 0.5, true);
        break;
    }
    if (!got) {
      g.fillStyle(0xf4efe8, 0.62).fillCircle(X, Y, S * 0.5);
      I.lock(g, X + S * 0.3, Y - S * 0.3, S * 0.34);
    }
  }

  /** Bandeau « Succès ! » en haut de l'écran. */
  private drawAchToast(time: number): void {
    const a = this.achQueue[0];
    if (!a) return;
    if (a.at < 0) {
      a.at = time;
      audio.play('achievement');
    }
    const age = time - a.at;
    if (age > 2400) {
      this.achQueue.shift();
      return;
    }
    const k = Math.min(1, age / 250) * Math.min(1, (2400 - age) / 400);
    const L = this.L;
    const cx = L.cssW / 2;
    // glisse depuis le haut, textes compris (voir drawArrival)
    const y = this.toastY() - (1 - k) * (this.toastY() + 60);
    const quiet = this.gs.playMs < 60_000;
    const w = quiet ? 140 : Math.min(360, L.cssW - 24);
    // cadre du kit teinté d'or (succès) ; sans l'image, l'ancien dessin
    const box = { x: cx - w / 2, y: y - 36, w, h: 80 };
    if (!this.skin('square', box, 0xfff0a0))
      this.chunky({ ...box, h: 76 }, 0xfff3a0, mix(0xfff3a0, PAL.outline, 0.25), 1, 20, false);
    this.achIcon(a.id, cx - w / 2 + 40, y, 52, true);
    // première minute : aucun mot (GDD 2), l'icône et une étoile suffisent
    if (quiet) {
      I.star(this.g, (cx + 30) * this.d, y * this.d, 40 * this.d);
      return;
    }
    this.txt(t('rec.got'), cx - w / 2 + 76, y - 12, 15, 0, 0.5, '#8a5a10');
    const t2 = this.txt(t(`ach.${a.id}` as StringKey), cx - w / 2 + 76, y + 12, 22);
    this.fit(t2, w - 92);
  }

  /** Records (GDD 9.2) : chiffres en haut, grille des 20 succès en bas ; toucher un succès montre son titre. */
  private drawRecords(_time: number): void {
    const gs = this.gs;
    const r = gs.adv;
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    this.ribbon(t('rec.title'), P.x + 10, P.y + 32, Math.min(280, P.w - 80), 24, true);
    this.closeButton();
    // chiffres : 4 biomes, rebonds, parfaits, plus long vol, lancer du jour
    let bounces = 0;
    let perfects = 0;
    let ticks = 0;
    for (const k of [1, 2, 3, 4] as BiomeId[]) {
      bounces = Math.max(bounces, r.records[k].bounces);
      perfects = Math.max(perfects, r.records[k].perfects);
      ticks = Math.max(ticks, r.records[k].flightTicks);
    }
    const dr = dailyRecords(gs.dailyState);
    const bestOf = (id: BiomeId) => (id === r.biome.id ? r.best : (r.others[id]?.best ?? 0));
    const cells: Array<[(x: number, y: number) => void, string]> = [
      ...([1, 2, 3, 4] as BiomeId[]).map(
        (id) =>
          [
            (x: number, y: number) => this.biomeIc(id, x, y, 30, id > r.unlocked),
            id > r.unlocked ? t('rec.none') : `${Math.round(bestOf(id))} m`,
          ] as [(x: number, y: number) => void, string],
      ),
      [(x, y) => this.ic('bounces', x, y, 30, () => I.bounces(g, x * d, y * d, 26 * d)), String(bounces)],
      [(x, y) => this.ic('star', x, y, 28, () => I.star(g, x * d, y * d, 24 * d)), String(perfects)],
      [(x, y) => I.wing(g, x * d, y * d, 28 * d), t('unit.s', { n: ((ticks * DT_MS) / 1000).toFixed(1) })],
      [(x, y) => this.sunIc(x, y, 30, false, 4), dr.best ? `${Math.round(dr.best)} m` : t('rec.none')],
      // jours joués et série du jour (décision 2) : case à part, sans icône, pour rester lisible
      [() => {}, `🌱${dr.played} · 🔥${dr.streak}`],
    ];
    // écran bas : chiffres sur 4 colonnes et lignes serrées, fin atteinte sur la ligne « Succès »
    const low = P.h < 400;
    const f = r.finished;
    const finTxt = f
      ? `${f.launch} · ${t('unit.min', { n: Math.max(1, Math.round(f.ms / 60000)) })}` +
        (r.friche ? ` · ${t('friche.title')} ${this.fricheTxt(r.friche)}` : '')
      : '';
    const cols = low || P.w > 540 ? 4 : 3;
    const colW = (P.w - 28) / cols;
    const rowH = low ? 34 : 38;
    cells.forEach(([icon, v], i) => {
      const x = P.x + 14 + (i % cols) * colW + 22;
      const y = P.y + (low ? 76 : 80) + Math.floor(i / cols) * rowH;
      icon(x, y);
      // jamais sous 13 px (critique M39, revue interface) : au pire le texte déborde un peu sur la marge
      const last = i === cells.length - 1;
      this.fitMin(this.txt(v, last ? x - 14 : x + 24, y, 19), last ? colW - 14 : colW - 52, 13 / 19);
    });
    let y = P.y + (low ? 76 : 80) + Math.ceil(cells.length / cols) * rowH;
    // bord droit libre de la ligne « Succès » (la fin atteinte s'y place sur écran bas)
    let right = P.x + P.w - 20;
    if (f && low) {
      const fo = this.txt(finTxt, P.x + P.w - 24, y + 6, 19, 1, 0.5);
      this.fitMin(fo, P.w / 2 - 60, 13 / 19);
      right = P.x + P.w - 24 - (fo ? fo.displayWidth / d : 80) - 20;
      this.biomeIc(5, right, y + 6, 28);
      right -= 24;
    }
    if (f && !low) {
      this.biomeIc(5, P.x + 36, y, 30);
      this.fit(this.txt(finTxt, P.x + 60, y, 19), P.w - 80);
      y += rowH;
    }
    // succès
    const n = ACHIEVEMENTS.filter((id) => r.achievements[id] !== undefined).length;
    const ho = this.txt(`${t('rec.ach')} ${n}/${ACHIEVEMENTS.length}`, P.x + 24, y + 6, 20, 0, 0.5);
    const gcols = Math.max(4, Math.min(10, Math.floor((P.w - 28) / 50)));
    const rows = Math.ceil(ACHIEVEMENTS.length / gcols);
    const gy = y + 24;
    const cell = Math.min(64, (P.w - 28) / gcols, (P.y + P.h - gy - (low ? 10 : 62)) / rows);
    const gx = P.x + (P.w - gcols * cell) / 2;
    ACHIEVEMENTS.forEach((id, i) => {
      const cx = gx + (i % gcols) * cell + cell / 2;
      const cy = gy + Math.floor(i / gcols) * cell + cell / 2;
      const got = r.achievements[id] !== undefined;
      if (this.recSel === id) g.lineStyle(4 * d, FOCUS).strokeCircle(cx * d, cy * d, (cell * 0.46 + 3) * d);
      this.achIcon(id, cx, cy, cell * 0.86, got);
      this.zone(`ach:${id}`, { x: cx - cell / 2, y: cy - cell / 2, w: cell, h: cell }, () => {
        this.recSel = id;
        audio.play('uiTap');
      });
    });
    const sel = this.recSel;
    const ty = gy + Math.ceil(ACHIEVEMENTS.length / gcols) * cell + 16;
    if (sel && low) {
      const hx = P.x + 24 + (ho ? ho.width / d : 120) + 16;
      this.fit(
        this.txt(
          f ? t(`ach.${sel}` as StringKey) : `${t(`ach.${sel}` as StringKey)} · ${t(`achd.${sel}` as StringKey)}`,
          hx,
          y + 6,
          15,
          0,
          0.5,
          '#5a4a60',
        ),
        right - hx,
      );
    } else if (sel && ty < P.y + P.h - 20) {
      this.fit(this.txt(t(`ach.${sel}` as StringKey), P.x + P.w / 2, ty, 20, 0.5, 0.5), P.w - 30);
      this.fit(this.txt(t(`achd.${sel}` as StringKey), P.x + P.w / 2, ty + 24, 15, 0.5, 0.5, '#5a4a60'), P.w - 30);
    }
  }

  /**
   * Fond d'une ligne de la carte : pièce « row » du kit ; ici = teintée de jaune, jour = orangée,
   * verrouillée = pâle. Sans l'image, l'ancien dessin.
   */
  private mapRow(R: Rect, kind: 'here' | 'open' | 'warm' | 'locked'): void {
    const tint = kind === 'here' ? 0xfff07a : kind === 'warm' ? 0xffd49a : kind === 'locked' ? 0xd8d0c8 : 0xffffff;
    if (this.skin('row', { ...R, y: R.y - 3, h: R.h + 6 }, tint, kind === 'locked' ? 0.5 : 1)) {
      if (kind === 'here')
        this.g
          .lineStyle(3 * this.d, PAL.gold)
          .strokeRoundedRect(
            (R.x + 4) * this.d,
            (R.y - 1) * this.d,
            (R.w - 8) * this.d,
            (R.h + 2) * this.d,
            16 * this.d,
          );
      return;
    }
    if (kind === 'locked') return;
    const face = kind === 'here' ? 0xfff3a0 : kind === 'warm' ? 0xffe7a8 : 0xffffff;
    this.chunky(R, face, kind === 'open' ? CREAM_EDGE : mix(face, PAL.outline, 0.22), 1, 14, false);
  }

  // ---------- Herbier (vague 5) ----------
  /** Outils de dessin passés au module de l'Herbier (src/scenes/ui/herbarium.ts). */
  private herbUi(): HerbUi {
    return {
      P: this.panel,
      d: this.d,
      g: this.g,
      gTop: this.gTop,
      txt: (s, x, y, size, ox, oy, color) => this.txt(s, x, y, size, ox, oy, color),
      imgT: (tex, x, y, size, dim) => this.imgT(tex, x, y, size, dim),
      skin: (key, r) => this.skin(key, r),
      biomeIc: (id, x, y, s, locked) => this.biomeIc(id, x, y, s, locked),
      zone: (id, r, act) => this.zone(id, r, act),
      closeButton: () => this.closeButton(),
    };
  }

  /** « Tes données » (M47, décision 3) : ce que le jeu garde, rien d'envoyé ; Retour ramène à la Pause. */
  private drawData(): void {
    const P = this.panel;
    const pad = 22;
    const w = P.w - 2 * pad;
    this.ribbon(t('data.title'), P.x + P.w / 2, P.y + 28, Math.min(320, P.w - 40), 24);
    const back = { x: P.x + (P.w - 200) / 2, y: P.y + P.h - 74, w: 200, h: 52 };
    const keys = ['data.keep', 'data.receive', 'data.site', 'data.erase'] as const;
    // taille qui tient dans la hauteur libre (17 px, puis moins sur les écrans bas, jamais sous 13)
    const top = P.y + 66;
    const room = back.y - 12 - top;
    let size = 17;
    let blocks = keys.map((k) => this.wrap(t(k), size, w));
    const need = () => blocks.reduce((a, b) => a + b.length * size * 1.3, 0) + (keys.length - 1) * 10;
    while (size > 13 && need() > room) {
      size--;
      blocks = keys.map((k) => this.wrap(t(k), size, w));
    }
    let y = top + size * 0.65;
    for (const [i, b] of blocks.entries()) {
      for (const line of b) {
        this.txt(line, P.x + pad, y, size, 0, 0.5, i === 1 ? '#2f6b2a' : INK);
        y += size * 1.3;
      }
      y += 10;
    }
    this.zone('data-back', back, () => this.backToPause());
    this.button(back, false, 0xffffff, 1);
    this.fit(this.txt(t('data.back'), back.x + back.w / 2, back.y + (back.h - 2) / 2, 20, 0.5, 0.5), back.w - 16);
  }

  /**
   * Suggestion « Rythme & confort » (M48) : une bulle discrète au-dessus de Pause, 8 s, une seule fois ;
   * jamais pendant la première minute (aucun mot). La toucher ouvre le panneau, l'ignorer ne change rien.
   */
  private comfortHint(time: number): void {
    const gs = this.gs;
    if (gs.comfortHintPending && gs.playMs >= 60_000) {
      gs.comfortHintPending = false;
      this.hintAt = time;
    }
    if (time - this.hintAt > 8000) return;
    const L = this.L;
    const d = this.d;
    const s = t('comfort.hint');
    const w = Math.min(L.cssW - 20, this.textW(s, 16) + 28);
    const r = { x: Math.max(10, L.pause.x + L.pause.w - w), y: L.pause.y - 56, w, h: 40 };
    const fade = Math.min(1, (8000 - (time - this.hintAt)) / 500);
    this.zone('comfort-hint', r, () => {
      this.hintAt = -1e9;
      this.openPause();
      this.openModal('comfort');
    });
    this.gTop.fillStyle(CREAM, fade).fillRoundedRect(r.x * d, r.y * d, r.w * d, r.h * d, 20 * d);
    this.gTop.lineStyle(3 * d, FOCUS, fade).strokeRoundedRect(r.x * d, r.y * d, r.w * d, r.h * d, 20 * d);
    const o = this.txt(s, r.x + r.w / 2, r.y + r.h / 2, 16, 0.5, 0.5);
    o?.setAlpha(fade);
    this.fit(o, r.w - 16);
  }

  /** Retour à la Pause depuis un sous-panneau (Tes données, Rythme & confort). */
  private backToPause(): void {
    this.modal = 'pause';
    this.focus = -1;
    this.blockUntil = this.time.now + 150;
    audio.play('uiTap');
  }

  /**
   * « Rythme & confort » (M48, décision 5) : réglages choisis par le joueur, jamais ajustés en douce.
   * Tolérance du parfait ×1 / ×1,5 / ×2 (plafond 0,25 s), vitesse du jeu 100 / 80 / 60 %, effets réduits.
   */
  private drawComfort(): void {
    const gs = this.gs;
    const P = this.panel;
    const pad = 22;
    const w = P.w - 2 * pad;
    const short = P.h < 400;
    this.ribbon(t('comfort.title'), P.x + P.w / 2, P.y + 28, Math.min(340, P.w - 40), 24);
    let y = P.y + (short ? 62 : 70);
    for (const line of this.wrap(t('comfort.phrase'), 16, w)) {
      this.txt(line, P.x + P.w / 2, y, 16, 0.5, 0.5, '#2f6b2a');
      y += 21;
    }
    y += short ? 4 : 12;
    const bh = PAUSE_BTN;
    const pitch = short ? 54 : 62;
    // une ligne : libellé à gauche, choix à droite (le choix en cours en jaune)
    const choices = (
      label: string,
      id: string,
      steps: readonly number[],
      cur: number,
      text: (v: number) => string,
      set: (v: number) => void,
    ) => {
      const bw = Math.min(76, (w * 0.56 - 12) / steps.length);
      const x0 = P.x + P.w - pad - steps.length * bw - (steps.length - 1) * 6;
      this.fit(this.txt(label, P.x + pad, y + bh / 2, 17), x0 - 10 - (P.x + pad));
      steps.forEach((v, i) => {
        const r = { x: x0 + i * (bw + 6), y, w: bw, h: bh };
        this.zone(`${id}-${v}`, r, () => {
          set(v);
          audio.play('uiTap');
        });
        this.button(r, false, v === cur ? 0xfff3a0 : 0xffffff, 1);
        this.fit(this.txt(text(v), r.x + r.w / 2, r.y + (r.h - 2) / 2, 17, 0.5, 0.5), r.w - 8);
      });
      y += pitch;
    };
    const fr = i18n.lang === 'fr';
    choices(
      t('comfort.window'),
      'comfort',
      COMFORT_STEPS,
      gs.comfort,
      (v) => `×${fr ? String(v).replace('.', ',') : v}`,
      (v) => gs.setOption({ comfort: v === 1 ? undefined : v }),
    );
    choices(
      t('comfort.speed'),
      'speed',
      SPEED_STEPS,
      gs.options.speed ?? 1,
      (v) => `${Math.round(v * 100)} %`,
      (v) => gs.setOption({ speed: v === 1 ? undefined : v }),
    );
    // effets réduits (déplacés de la Pause) : interrupteur du kit
    {
      const red = gs.reducedFx;
      const r = { x: P.x + P.w - pad - 104, y, w: 104, h: bh };
      this.fit(this.txt(t('options.reducedMotion'), P.x + pad, y + bh / 2, 17), r.x - 10 - (P.x + pad));
      this.zone('reduced', r, () => gs.setOption({ reducedFx: !red }));
      if (!this.imgT(red ? 'kit-toggleOn' : 'kit-toggleOff', r.x + r.w / 2, y + bh / 2, 96)) {
        this.button(r, false, red ? 0xfff3a0 : 0xffffff, 1);
        this.txt(t(red ? 'ui.on' : 'ui.off'), r.x + r.w / 2, r.y + (r.h - 2) / 2, 18, 0.5, 0.5);
      }
    }
    const back = { x: P.x + (P.w - 200) / 2, y: P.y + P.h - (short ? 62 : 74), w: 200, h: 52 };
    this.zone('comfort-back', back, () => this.backToPause());
    this.button(back, false, 0xffffff, 1);
    this.fit(this.txt(t('data.back'), back.x + back.w / 2, back.y + (back.h - 2) / 2, 20, 0.5, 0.5), back.w - 16);
  }

  /** Coupe un texte en lignes de largeur ≤ maxW (px CSS) à la taille donnée. */
  private wrap(s: string, size: number, maxW: number): string[] {
    const out: string[] = [];
    let cur = '';
    for (const word of s.split(' ')) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && this.textW(next, size) > maxW) {
        out.push(cur);
        cur = word;
      } else cur = next;
    }
    if (cur) out.push(cur);
    return out;
  }

  private drawHerb(): void {
    const gs = this.gs;
    drawHerbarium(
      this.herbUi(),
      {
        petals: gs.petals,
        hat: gs.outfitHat,
        trail: gs.outfitTrail,
        unlocked: gs.adv.unlocked,
        fricheOpen: gs.fricheOpen,
        equip: (kind, id) => gs.equip(kind, id),
      },
      (ok) => audio.play(ok ? 'uiTap' : 'deny'),
    );
  }

  /** Petite pastille crème avec un compteur, centrée en (x, y) (px CSS), au-dessus des boutons. */
  private countBadge(s: string, x: number, y: number): void {
    const d = this.d;
    const w = 10 + s.length * 8;
    this.gTop.fillStyle(CREAM, 1).fillRoundedRect((x - w / 2) * d, (y - 9) * d, w * d, 18 * d, 9 * d);
    this.gTop.lineStyle(2 * d, CREAM_EDGE, 1).strokeRoundedRect((x - w / 2) * d, (y - 9) * d, w * d, 18 * d, 9 * d);
    this.txt(s, x, y, 13, 0.5, 0.5, '#5a4a60');
  }

  /** Centre du bouton de la carte (px du jeu) : le pétale ramassé s'y envole. */
  mapButtonPx(): { x: number; y: number } {
    const r = this.L.daily;
    return { x: (r.x + r.w / 2) * this.d, y: (r.y + r.h / 2) * this.d };
  }

  /** Ligne « Lancer du jour » de la carte : fermée avant la porte du Pré, sinon essais restants et meilleur. */
  private drawDailyRow(R: Rect, di: ReturnType<GameScene['dailyInfo']>): void {
    const d = this.d;
    const g = this.g;
    const cy = R.y + R.h / 2;
    const done = di.left <= 0;
    this.mapRow(R, di.active ? 'here' : di.open ? 'warm' : 'locked');
    const bs = Math.min(50, R.h - 6);
    this.sunIc(R.x + 8 + bs / 2, cy, bs, !di.open, 6);
    const tx = R.x + 16 + bs;
    this.fit(this.txt(t('daily.title'), tx, cy - 10, 19, 0, 0.5, di.open ? INK : '#7a6a80'), R.w - bs - 90);
    const sub = !di.open
      ? t('daily.locked')
      : di.active
        ? t('map.here')
        : done
          ? t('daily.done')
          : t('daily.sub', { n: di.left, d: Math.round(di.best) });
    this.fit(this.txt(sub, tx, cy + 12, 14, 0, 0.5, di.open ? '#5a4a60' : '#8a7a90'), R.w - bs - 90);
    if (!di.open || di.active) return;
    if (di.streak > 0) this.txt(`🔥${di.streak}`, R.x + R.w - 74, cy, 16, 0.5, 0.5, '#5a4a60');
    const br = { x: R.x + R.w - 52, y: cy - 22, w: 44, h: 44 };
    this.button(br, false, done ? PAL.gold : 0xff9a4a, 1);
    if (done) this.ic('star', br.x + 22, br.y + 22, 28, () => I.star(g, (br.x + 22) * d, (br.y + 22) * d, 24 * d));
    else this.ic('play', br.x + 22, br.y + 22, 26, () => I.play(g, (br.x + 22) * d, (br.y + 22) * d, 24 * d));
    this.zone('daily', R, () => this.goDaily());
  }

  /** Bilan du jour : meilleure distance, récompense, série, 7 derniers jours, compte à rebours, partager. */
  private drawDailyEnd(time: number): void {
    const di = this.gs.dailyInfo();
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    const age = time - this.openedAt;
    const cx = P.x + P.w / 2;
    // écran bas (téléphone en paysage) : en-tête resserré, pas d'historique, tout tient dans le panneau
    const short = P.h < 440;
    g.fillGradientStyle(0xffd27a, 0xffd27a, 0xfff3c8, 0xfff3c8, 1).fillRoundedRect(
      (P.x + 6) * d,
      (P.y + 6) * d,
      (P.w - 12) * d,
      // le ruban du titre (pièce du kit, sous ce dessin) commence sous le ciel
      (short ? 118 : 72) * d,
      18 * d,
    );
    const k = Math.min(1, age / 600);
    this.sunIc(cx, P.y + (short ? 38 : 52), (short ? 50 : 70) * (0.6 + 0.4 * k));
    if (short) this.txt(t('daily.title'), cx, P.y + 74, 24, 0.5, 0.5);
    else this.ribbon(t('daily.title'), cx, P.y + 98, Math.min(320, P.w - 40), 22);
    const dk = di.dateKey;
    this.txt(
      new Date(Math.floor(dk / 10000), (Math.floor(dk / 100) % 100) - 1, dk % 100).toLocaleDateString(i18n.lang, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
      cx,
      P.y + (short ? 98 : 130),
      16,
      0.5,
      0.5,
      '#5a4a60',
    );
    this.closeButton();
    // meilleure distance du jour, en grand
    const by = P.y + (short ? 136 : 184);
    this.ic('flag', cx - 70, by, 40, () => I.flag(g, (cx - 70) * d, by * d, 36 * d, PAL.gold));
    this.txt(`${(di.best * Math.min(1, age / 700)).toFixed(1)} m`, cx - 42, by, 38, 0, 0.5);
    // récompense et série
    const ry = by + (short ? 40 : 52);
    if (di.gotReward > 0) {
      this.spore(cx - 80, ry, 30);
      this.txt(`+${i18n.formatInt(di.gotReward)}`, cx - 60, ry, 24);
    }
    // jours joués (ne redescend jamais) puis série : rien ne se perd en faisant une pause (charte, M47)
    this.fit(
      this.txt(
        `🌱 ${t('daily.played', { n: di.played })} · 🔥 ${t('daily.streak', { n: di.streak })}`,
        di.gotReward > 0 ? cx + 20 : cx,
        ry,
        20,
        di.gotReward > 0 ? 0 : 0.5,
        0.5,
      ),
      di.gotReward > 0 ? P.x + P.w - 16 - (cx + 20) : P.w - 32,
    );
    // derniers jours : barres
    const hist = short ? [] : di.history.slice(-7);
    const hy = short ? ry - 16 : ry + 92;
    const max = Math.max(1, ...hist.map((h) => h.best));
    const bw = Math.min(36, (P.w - 60) / 7);
    const x0 = cx - (hist.length * (bw + 6)) / 2;
    hist.forEach((h, i) => {
      const hh = 8 + 52 * (h.best / max);
      const x = x0 + i * (bw + 6);
      const today = h.dateKey === di.dateKey;
      g.fillStyle(today ? PAL.sun : 0x9fd88a, 1).fillRoundedRect(x * d, (hy - hh) * d, bw * d, hh * d, 5 * d);
      g.lineStyle(2 * d, PAL.outline).strokeRoundedRect(x * d, (hy - hh) * d, bw * d, hh * d, 5 * d);
      this.txt(String(h.dateKey % 100), x + bw / 2, hy + 12, 13, 0.5, 0.5, '#5a4a60');
      this.txt(String(Math.round(h.best)), x + bw / 2, hy - hh - 10, 13, 0.5, 0.5, '#5a4a60');
    });
    if (!short) this.txt(t('daily.history'), cx, hy + 28, 13, 0.5, 0.5, '#8a7a90');
    const ms = di.msLeft;
    this.fit(
      this.txt(
        t('daily.next', { h: Math.floor(ms / 3_600_000), m: Math.floor(ms / 60_000) % 60 }),
        cx,
        hy + 50,
        16,
        0.5,
        0.5,
        '#5a4a60',
      ),
      P.w - 30,
    );
    const btY = Math.min(P.y + P.h - 66, hy + 70);
    const w2 = Math.min(170, (P.w - 50) / 2);
    const share = { x: cx - w2 - 6, y: btY, w: w2, h: 56 };
    const cont = { x: cx + 6, y: btY, w: w2, h: 56 };
    this.zone('share', share, () => {
      const st = this.gs.dailyState;
      const len = generateDaily(st.dateKey).biome.length;
      this.shareText(`${t('daily.shareText', { k: dailyShareKey(st) })}\n${dailyShareLines(st, len)}`);
    });
    this.button(share, false, 0x9fe0ff, 1);
    const copied = time - this.copiedAt < 1800;
    this.fit(
      this.txt(copied ? t('end.copied') : t('end.share'), share.x + share.w / 2, share.y + share.h / 2, 19, 0.5, 0.5),
      w2 - 16,
    );
    this.zone('continue', cont, () => this.closeModal());
    this.button(cont, false, 0x7fd36a, 1, 1 + 0.05 * Math.sin(time / 200));
    this.ic('play', cont.x + 26, cont.y + cont.h / 2, 28, () =>
      I.play(g, (cont.x + 26) * d, (cont.y + cont.h / 2) * d, 26 * d),
    );
    this.fit(this.txt(t('daily.back'), cont.x + 46, cont.y + cont.h / 2, 19, 0, 0.5), w2 - 54);
  }

  /** Bilan de la Friche : portes franchies et mètres, record, partager, rejouer, retour. */
  /** Acte 2 : le Printemps. Le Pré refleurit ; continuer à jouer, ou la carte. */
  private drawSpring(time: number): void {
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    const age = time - this.openedAt;
    const cx = P.x + P.w / 2;
    g.fillGradientStyle(0xdff4ff, 0xdff4ff, 0xd9f7c4, 0xd9f7c4, 1).fillRoundedRect(
      (P.x + 6) * d,
      (P.y + 6) * d,
      (P.w - 12) * d,
      120 * d,
      18 * d,
    );
    const k = Math.min(1, age / 700);
    // le flocon fond, le Pré apparaît
    const wi = this.gs.winterInfo();
    this.biomeIc(wi.biome, cx, P.y + 66, 84 * (0.7 + 0.3 * k));
    if (k < 1) I.snowflake(this.gTop, cx * d, (P.y + 66) * d, 70 * (1 - k) * d);
    this.ribbon(t('spring.title'), cx, P.y + 146, Math.min(320, P.w - 40), 24);
    this.closeButton();
    this.fit(this.txt(t(`spring.sub.${wi.biome}` as StringKey), cx, P.y + 196, 20, 0.5, 0.5), P.w - 40);
    // 1er Printemps : les Patins (M62), dits une fois avec leur icône
    if (wi.patinsNow) {
      if (!this.img('patins', P.x + 34, P.y + 232, 34))
        I.snowflake(g, (P.x + 34) * d, (P.y + 232) * d, 26 * d, 0x9fd8ff);
      this.fit(this.txt(t('spring.patins'), P.x + 54, P.y + 232, 16, 0, 0.5, '#3a5a80'), P.w - 74);
    }
    // souvenir (M62) : le tout premier champignon de ce biome a refleuri lui aussi
    const sy = P.y + (wi.patinsNow ? 262 : 232);
    if (wi.souvenir >= 0) {
      this.heartIc(P.x + 34, sy, 24);
      this.fit(
        this.txt(t('spring.souvenir', { m: Math.round(wi.souvenir) }), P.x + 54, sy, 16, 0, 0.5, '#8a3a5a'),
        P.w - 74,
      );
    }
    if (age < 600) return;
    const btY = Math.min(P.y + P.h - 76, sy + (wi.souvenir >= 0 ? 34 : 18));
    const w2 = Math.min(160, (P.w - 52) / 2);
    const map = { x: cx - w2 - 8, y: btY, w: w2, h: 60 };
    const go = { x: cx + 8, y: btY, w: w2, h: 60 };
    this.zone('map', map, () => this.openModal('map'));
    this.button(map, false, 0xffffff, 1);
    this.ic('map', map.x + map.w / 2, map.y + map.h / 2, 40, () =>
      I.map(g, (map.x + map.w / 2) * d, (map.y + map.h / 2) * d, 38 * d),
    );
    // continuer : le biome d'hiver suivant (après la Grotte, on reste dans son Printemps)
    this.zone('continue', go, () => {
      this.closeModal();
      this.gs.winterNext();
    });
    this.button(go, false, 0x7fd36a, 1, 1 + 0.05 * Math.sin(time / 200));
    this.ic('play', go.x + go.w / 2, go.y + go.h / 2, 36, () =>
      I.play(g, (go.x + go.w / 2) * d, (go.y + go.h / 2) * d, 34 * d),
    );
  }

  private drawFricheEnd(time: number): void {
    const fi = this.gs.fricheInfo();
    const P = this.panel;
    const d = this.d;
    const g = this.g;
    const age = time - this.openedAt;
    const cx = P.x + P.w / 2;
    g.fillGradientStyle(0xc8efa8, 0xc8efa8, 0xf3fbe8, 0xf3fbe8, 1).fillRoundedRect(
      (P.x + 6) * d,
      (P.y + 6) * d,
      (P.w - 12) * d,
      72 * d,
      18 * d,
    );
    const k = Math.min(1, age / 600);
    const ss = 56 * (0.6 + 0.4 * k);
    if (!this.img('seed', cx, P.y + 44, ss)) I.seed(g, cx * d, (P.y + 44) * d, ss * 0.85 * d);
    this.ribbon(t('friche.title'), cx, P.y + 98, Math.min(320, P.w - 40), 22);
    this.closeButton();
    const sc = fi.score ?? { parcels: 0, meters: 0 };
    // score en grand : portes franchies, puis mètres dans la dernière parcelle
    const by = P.y + 160;
    this.fit(this.txt(this.fricheTxt(sc), cx, by, 36, 0.5, 0.5), P.w - 40);
    const ry = by + 50;
    if (fi.newRecord) {
      this.ic('star', cx - 90, ry, 28, () => I.star(g, (cx - 90) * d, ry * d, 24 * d));
      this.txt(t('friche.record'), cx - 68, ry, 22, 0, 0.5, '#2f7a2a');
    } else if (fi.best)
      this.fit(this.txt(t('friche.best', { r: this.fricheTxt(fi.best) }), cx, ry, 19, 0.5, 0.5, '#5a4a60'), P.w - 30);
    this.fit(this.txt(t('friche.over'), cx, ry + 40, 17, 0.5, 0.5, '#5a4a60'), P.w - 30);
    if (age < 600) return;
    const btY = Math.min(P.y + P.h - 66, ry + 80);
    const w3 = Math.min(140, (P.w - 44) / 3);
    const share = { x: cx - w3 * 1.5 - 8, y: btY, w: w3, h: 56 };
    const again = { x: cx - w3 / 2, y: btY, w: w3, h: 56 };
    const back = { x: cx + w3 / 2 + 8, y: btY, w: w3, h: 56 };
    this.zone('share', share, () => this.shareText(t('friche.shareText', { r: this.fricheTxt(sc) })));
    this.button(share, false, 0x9fe0ff, 1);
    const copied = time - this.copiedAt < 1800;
    this.fit(
      this.txt(copied ? t('end.copied') : t('end.share'), share.x + share.w / 2, share.y + share.h / 2, 18, 0.5, 0.5),
      w3 - 12,
    );
    this.zone('again', again, () => {
      this.modal = null;
      this.focus = -1;
      this.blockUntil = this.time.now + 250;
      this.gs.fricheRestart();
    });
    this.button(again, false, 0x7fd36a, 1, 1 + 0.05 * Math.sin(time / 200));
    this.fit(this.txt(t('friche.again'), again.x + again.w / 2, again.y + again.h / 2, 18, 0.5, 0.5), w3 - 12);
    this.zone('continue', back, () => this.closeModal());
    this.button(back, false, 0xfff3a0, 1);
    this.fit(this.txt(t('daily.back'), back.x + back.w / 2, back.y + back.h / 2, 18, 0.5, 0.5), w3 - 12);
  }

  /** Texte court copié dans le presse-papiers (GDD 8.1). « Copié ! » seulement si la copie a réussi. */
  private share(): void {
    const st = endStats(this.gs.run);
    this.shareText(t('end.shareText', { n: st.launches, t: Math.max(1, Math.round(st.ms / 60000)) }));
  }

  private shareText(text: string): void {
    audio.play('uiTap');
    try {
      void navigator.clipboard
        ?.writeText(text)
        .then(() => {
          this.copiedAt = this.time.now;
        })
        .catch(() => undefined);
    } catch {
      /* presse-papiers refusé (iframe) : rien n'est affiché comme copié */
    }
  }

  /** Hauteur des bandeaux d'annonce : sous le bandeau de résultat quand il est affiché, sinon sous la piste. */
  private toastY(): number {
    const L = this.L;
    const top = L.track.y + L.track.h + (L.portrait ? 120 : 70);
    if (this.gs.phase !== 'result') return top;
    const B = L.banner;
    return top + 40 > B.y ? B.y + B.h + 48 : top;
  }

  /** Arrivée dans un biome : nom et multiplicateur de spores, 2,6 s en haut de l'écran. */
  private drawArrival(time: number): void {
    const a = this.arrival;
    if (!a) return;
    const age = time - a.at;
    if (age > 2600) {
      this.arrival = null;
      return;
    }
    // entrée et sortie par glissement vers le haut : boîte, icône et textes bougent ensemble
    // (avant, les textes s'effaçaient seuls et laissaient une boîte vide un instant)
    const k = Math.min(1, age / 250) * Math.min(1, (2600 - age) / 400);
    const L = this.L;
    const cx = L.cssW / 2;
    const y = this.toastY() - (1 - k) * (this.toastY() + 60);
    const w = Math.min(380, L.cssW - 24);
    this.chunky({ x: cx - w / 2, y: y - 36, w, h: 76 }, CREAM, CREAM_EDGE, 1, 20, false);
    if (a.daily) this.sunIc(cx - w / 2 + 40, y, 52, false, 8);
    else if (a.winter) this.winterIc(cx - w / 2 + 40, y, 52, false, a.id);
    else this.biomeIc(a.id, cx - w / 2 + 40, y, 52);
    const fi = a.friche ? this.gs.fricheInfo() : null;
    const title = a.winter
      ? t(`winter.name.${a.id}` as StringKey)
      : a.daily
        ? `${t('daily.title')} · ${t(`biome.${a.id}` as StringKey)}`
        : fi
          ? `${t('friche.title')} · ${t('friche.parcel', { n: fi.parcel })}`
          : t(`biome.${a.id}` as StringKey);
    const name = this.txt(title, cx - w / 2 + 76, y - 10, 24);
    this.fit(name, w - 96);
    const b = this.txt(
      a.winter
        ? t('winter.rules')
        : fi
          ? a.friche > 1
            ? t('friche.refill', { n: a.friche - 1 })
            : t('friche.rules')
          : a.daily
            ? // biome pas encore ouvert : sa règle d'abord ; jamais le multiplicateur (le jour ne paie pas de spores)
              a.id > this.gs.adv.unlocked
              ? `${t(`biome.rule.${a.id}` as StringKey)} · ${t('daily.rules')}`
              : t('daily.rules')
            : `${t(`biome.rule.${a.id}` as StringKey)} · ${t('biome.bonus', { k: biomeOf(a.id).multiplier })}`,
      cx - w / 2 + 76,
      y + 16,
      14,
      0,
      0.5,
      '#5a4a60',
    );
    this.fit(b, w - 92);
    b?.setAlpha(k);
  }
}
