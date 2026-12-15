import Phaser from 'phaser';
import { audio } from '../audio/AudioManager';
import { fnv1a32 } from '../core/hash';
import type { UpgradeId } from '../core/types';
import { BIOME_1 } from '../data/biomes';
import { TUNING } from '../data/tuning';
import { detectLang, i18n } from '../i18n/i18n';
import { aimFromDrag } from '../input/aimMath';
import { frameCamera } from '../render/camera';
import { Juice } from '../render/Juice';
import { MeadowView, type ViewRect } from '../render/MeadowView';
import { dotsForMass, MushroomViews } from '../render/MushroomView';
import { PAL } from '../render/palette';
import { type SeedExpr, SeedView } from '../render/SeedView';
import { computeViewport, type Viewport } from '../render/viewport';
import { aimAssist } from '../sim/aimAssist';
import { DT_MS } from '../sim/constants';
import type { BuyOutcome } from '../sim/economy';
import {
  createFlight,
  type FlightContext,
  FlightState,
  type LaunchInput,
  predictPath,
  type SimEvent,
  stepFlight,
} from '../sim/flight';
import { tierIndex } from '../sim/mushroom';
import {
  aimAssistActive,
  buy,
  endLaunch,
  flightContextOf,
  type LaunchResult,
  newRun,
  type RunState,
  slingX,
} from '../sim/run';
import {
  addPendingTouch,
  CORRUPT_KEY,
  clearPendingFlight,
  DEFAULT_OPTIONS,
  decodeSave,
  FLIGHT_KEY,
  type LoadStatus,
  loadGame,
  type Options,
  type PendingFlight,
  parsePendingFlight,
  replayPendingFlight,
  SAVE_KEY,
  saveRun,
  startPendingFlight,
} from '../state/save';
import type { UiScene } from './UiScene';

export type Phase = 'aim' | 'flight' | 'door' | 'result';

const PULL_MAX_M = 0.5;
/** la graine s'enfonce dans la terre avant que le champignon sorte */
const SINK_MS = 320;
/** ralenti à la porte (GDD 7) */
const DOOR_SLOW_MS = 500;
/** survol de la piste après le premier lancer (GDD 2) : aller puis retour */
const TOUR_OUT_MS = 1500;
const TOUR_BACK_MS = 1300;
const TOUR_DELAY_MS = 700;
/** le relais sort de terre */
const RELAY_DELAY_MS = 900;
const RELAY_RISE_MS = 650;

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Empreinte de l'état de partie (hors mesures et options), pour la fumée 8. */
export function stateHash(r: RunState): number {
  return fnv1a32(
    JSON.stringify([
      r.launches,
      r.spores,
      r.best,
      r.relayLit,
      r.doorReached,
      r.firstFusionAt,
      r.levels,
      r.garden.mushrooms.map((m) => [m.id, m.x, m.mass, m.type, m.wild]),
      r.objectives,
      r.records,
    ]),
  );
}

export class GameScene extends Phaser.Scene {
  private vp!: Viewport;
  /** état de la partie (lu par UiScene) */
  run!: RunState;
  phase: Phase = 'aim';
  options: Options = { ...DEFAULT_OPTIONS };
  loadStatus: LoadStatus = 'new';
  private writable = true;
  private ctx!: FlightContext;
  readonly flight = new FlightState();
  private prev = new FlightState();
  private acc = 0;
  private timeScale = 1;
  private simEvents: SimEvent[] = [];
  private touchQueue: number[] = [];
  private touchTicks: number[] = [];
  private scriptedTicks: number[] | null = null;
  private pending: PendingFlight | null = null;
  private aim: LaunchInput | null = null;
  private keyAim: LaunchInput = { angleDeciDeg: 450, powerPermille: 700 };
  private shownAim: LaunchInput | null = null;
  private drag: { x: number; y: number } | null = null;
  private path = new Float32Array(400);
  private pathPts = 0;
  private pathHit = false;
  private landX = 20;
  private landY = 0;
  private landCapId: number | null = null;
  private cam = { x: 10, ppm: 40, lift: 0 };
  private back!: Phaser.GameObjects.Graphics;
  private relayG!: Phaser.GameObjects.Graphics;
  private world!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  private arrow!: Phaser.GameObjects.Text;
  private gauge!: Phaser.GameObjects.Text;
  resultAt = -1e9;
  launchAt = -1e9;
  private doorAt = 0;
  last: LaunchResult | null = null;
  private meadow = new MeadowView();
  private mviews = new MushroomViews();
  private seedView = new SeedView();
  private juice!: Juice;
  private streakText!: Phaser.GameObjects.Text;
  private viewRect: ViewRect = { left: 0, right: 1, top: 1, bottom: -1, ppm: 40, camX: 0 };
  private yc = 0;
  private stretching = false;
  private seenAimCap: number | null = null;
  private lastInputs: { input: LaunchInput; touches: number[] } | null = null;
  private tour: { start: number; fromX: number; farX: number } | null = null;
  private relayRise: number | null = null;
  /** temps de jeu cumulé (ms), hors pause et onglet caché */
  playMs = 0;
  /** mesures de séance (J1-17) */
  private session = { taps: 0, flaps: 0, perfects: 0, lastProgressMs: 0 };
  private ui!: UiScene;

  constructor() {
    super('Game');
  }

  create(): void {
    const loaded = loadGame(storage());
    this.run = loaded.run;
    this.options = loaded.options;
    this.loadStatus = loaded.status;
    this.writable = loaded.writable;
    this.playMs = this.run.metrics.lastMs;
    this.session.lastProgressMs = this.playMs;
    this.juice = new Juice(audio, this.mviews);
    this.applyOptions();
    this.back = this.add.graphics();
    this.relayG = this.add.graphics();
    this.world = this.add.graphics();
    this.overlay = this.add.graphics();
    const txt = (size: number) =>
      this.add.text(0, 0, '', {
        fontFamily: '"Baloo 2", Fredoka, "Trebuchet MS", system-ui, sans-serif',
        fontSize: `${size}px`,
        color: '#2b1b3a',
        fontStyle: 'bold',
        align: 'center',
      });
    this.arrow = txt(24).setOrigin(1, 0.5);
    this.gauge = txt(24).setOrigin(0.5, 1);
    this.streakText = txt(26).setOrigin(0.5).setStroke('#ffffff', 6);
    const uiObjs = [this.overlay, this.arrow, this.gauge, this.streakText];
    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCam.ignore([this.back, this.relayG, this.world]);
    this.cameras.main.ignore(uiObjs);
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    const onVis = () => this.onVisibility();
    document.addEventListener('visibilitychange', onVis);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      document.removeEventListener('visibilitychange', onVis);
    });
    this.ui = this.scene.get('Ui') as UiScene;
    if (!this.scene.isActive('Ui')) this.scene.launch('Ui');
    this.setupInput();
    this.enterAim(true);
    if (loaded.replayed) this.showReplayed(loaded.replayed);
    if (new URLSearchParams(location.search).has('test')) this.exposeTestHook();
  }

  // ---------- options, sauvegarde ----------
  private applyOptions(): void {
    const o = this.options;
    i18n.setLang(o.lang ?? detectLang());
    audio.setVolumes(o.music, o.sfx);
    this.juice.reduced = o.reducedFx ?? prefersReducedMotion();
  }

  /** Change une option (effet immédiat) ; écrite à la fermeture du panneau. */
  setOption(patch: Partial<Options>): void {
    this.options = { ...this.options, ...patch };
    this.applyOptions();
  }

  get reducedFx(): boolean {
    return this.juice.reduced;
  }

  save(): void {
    if (this.writable) saveRun(storage(), this.run, this.options);
  }

  /** Effacer la sauvegarde (après double confirmation) : partie neuve, options gardées en mémoire. */
  eraseSave(): void {
    const st = storage();
    for (const k of [SAVE_KEY, FLIGHT_KEY, CORRUPT_KEY]) {
      try {
        st?.removeItem(k);
      } catch {
        /* rien */
      }
    }
    this.run = newRun(BIOME_1);
    this.writable = true;
    this.loadStatus = 'new';
    this.last = null;
    this.pending = null;
    this.tour = null;
    this.relayRise = null;
    this.mviews.prune(new Set());
    this.juice.clear();
    this.playMs = 0;
    this.enterAim(true);
  }

  private onVisibility(): void {
    if (document.visibilityState !== 'hidden') return;
    this.ui.openPause();
    if (this.phase !== 'flight' && this.phase !== 'door') this.save();
  }

  /** Achat d'un niveau : effet visible aussitôt, sauvegarde. */
  buyUpgrade(id: UpgradeId): BuyOutcome {
    const before = new Map<number, number>();
    const v = this.ctx.view;
    for (let i = 0; i < v.ids.length; i++) before.set(v.ids[i], v.r[i]);
    const o = buy(this.run, id, this.playMs);
    if (!o.ok) {
      audio.play('deny');
      return o;
    }
    audio.play('buy');
    this.session.lastProgressMs = this.playMs;
    this.save();
    this.buildCtx();
    if (this.phase === 'aim') {
      createFlight(this.ctx, this.keyAim, this.flight);
      this.prev.copyFrom(this.flight);
      this.refreshAimPath();
    }
    const now = this.time.now;
    const nv = this.ctx.view;
    for (let i = 0; i < nv.ids.length; i++) {
      const grew = nv.r[i] > (before.get(nv.ids[i]) ?? nv.r[i]) + 1e-9;
      if (id === 'spring' || grew) this.mviews.squash(nv.ids[i], now + i * 25, id === 'spring' ? 1.2 : 0.9);
    }
    return o;
  }

  // ---------- mise en page ----------
  private layout(): void {
    const d = this.dpr();
    this.vp = computeViewport(this.scale.width / d, this.scale.height / d, d);
    this.uiCam.setSize(this.scale.width, this.scale.height);
    this.cameras.main.setSize(this.scale.width, this.scale.height);
    for (const o of [this.arrow, this.gauge]) o.setScale(d);
    this.drag = null;
  }

  dpr(): number {
    return 1 / (this.scale.zoom || 1);
  }

  get aiming(): boolean {
    return this.phase === 'aim' && (!!this.drag || !!this.aim);
  }

  get dragging(): boolean {
    return !!this.drag;
  }

  // ---------- entrées ----------
  private setupInput(): void {
    const IE = Phaser.Input.Events;
    this.input.on(IE.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      this.unlockAudio();
      if (this.ui.blocksPointer(p)) return;
      if (p.rightButtonDown()) {
        this.cancelAim();
        return;
      }
      if (this.phase === 'aim') {
        const d = this.dpr();
        this.drag = { x: p.x / d, y: p.y / d };
      } else if (this.phase === 'flight') {
        this.touchQueue.push(p.event?.timeStamp ?? performance.now());
      } else if (this.phase === 'result' && this.time.now - this.resultAt > 250) {
        this.enterAim(false);
      }
    });
    this.input.on(IE.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
      if (!this.drag || this.phase !== 'aim') return;
      const d = this.dpr();
      this.aim = aimFromDrag(p.x / d - this.drag.x, p.y / d - this.drag.y, this.vp.deadZone, this.vp.maxDrag);
      this.refreshAimPath();
      this.updateStretch();
    });
    this.input.on(IE.POINTER_UP, () => {
      if (this.phase === 'aim' && this.drag && this.aim && !this.ui.modal) this.launch(this.aim);
      this.drag = null;
      this.updateStretch();
    });
    const kb = this.input.keyboard;
    if (!kb) return;
    const KE = Phaser.Input.Keyboard.Events;
    kb.addCapture('SPACE,ENTER,UP,DOWN,LEFT,RIGHT,TAB');
    kb.on(KE.ANY_KEY_DOWN, (e: KeyboardEvent) => this.onKey(e));
  }

  private onKey(e: KeyboardEvent): void {
    this.unlockAudio();
    const k = e.code;
    if (this.ui.modal) {
      this.ui.onKey(e);
      return;
    }
    const enter = k === 'Enter' || k === 'NumpadEnter';
    if (k === 'KeyP' || (k === 'Escape' && !this.aiming)) {
      if (!e.repeat) this.ui.openPause();
      return;
    }
    if (k === 'KeyB' && (this.phase === 'aim' || this.phase === 'result') && !e.repeat) {
      this.cancelAim();
      this.ui.openShop();
      return;
    }
    if (this.phase === 'flight' && k === 'Space') this.touchQueue.push(e.timeStamp);
    if (this.phase === 'result' && enter && !e.repeat) {
      this.enterAim(false);
      return;
    }
    if (this.phase !== 'aim') return;
    const a = this.keyAim;
    if (k === 'ArrowLeft' || k === 'KeyA') a.powerPermille = Math.max(300, a.powerPermille - 25);
    if (k === 'ArrowRight' || k === 'KeyD') a.powerPermille = Math.min(1000, a.powerPermille + 25);
    if (k === 'ArrowUp' || k === 'KeyW') a.angleDeciDeg = Math.min(700, a.angleDeciDeg + 10);
    if (k === 'ArrowDown' || k === 'KeyS') a.angleDeciDeg = Math.max(200, a.angleDeciDeg - 10);
    if (k.startsWith('Arrow') || ['KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(k)) {
      this.aim = { ...a };
      this.refreshAimPath();
    }
    // Entrée lance, jamais Espace (GDD 3)
    if (enter && !e.repeat) this.launch(this.aim ?? { ...a });
    if (k === 'Escape') this.cancelAim();
  }

  cancelAim(): void {
    this.drag = null;
    this.aim = null;
    this.refreshAimPath();
    this.updateStretch();
  }

  private unlockAudio(): void {
    if (audio.unlocked) return;
    audio.unlock();
    audio.startLoop('ambienceMeadow');
  }

  /** Grincement de l'élastique pendant le tirage au pointeur ; la hauteur suit la puissance. */
  private updateStretch(): void {
    const on = this.phase === 'aim' && !!this.drag && !!this.aim;
    const power = this.aim ? (this.aim.powerPermille - 300) / 700 : 0;
    if (on && !this.stretching) audio.startLoop('stretch', { power });
    else if (on) audio.setLoop('stretch', { power });
    else if (this.stretching) audio.stopLoop('stretch');
    this.stretching = on;
  }

  // ---------- phases ----------
  private buildCtx(): void {
    this.ctx = flightContextOf(this.run);
  }

  /** Relance depuis le bandeau de résultat ou l'écran de fin de biome. */
  relaunch(): void {
    if (this.phase === 'result') this.enterAim(false);
  }

  private enterAim(first: boolean): void {
    this.phase = 'aim';
    this.aim = null;
    this.drag = null;
    this.buildCtx();
    // tout champignon déjà dans la collision doit être visible avant de viser
    this.mviews.flushSprouts(this.time.now);
    createFlight(this.ctx, this.keyAim, this.flight);
    this.prev.copyFrom(this.flight);
    this.refreshAimPath();
    if (first) {
      const f = frameCamera(this.vp, slingX(this.run), 1.5, slingX(this.run) + 22);
      this.cam = { x: f.centerX, ppm: f.ppm, lift: 0 };
    }
  }

  /** Vol interrompu rejoué au chargement : le joueur retrouve le bandeau de résultat (ARCH 7.4). */
  private showReplayed(res: LaunchResult): void {
    this.last = res;
    this.flight.x = res.x;
    this.flight.y = 0;
    this.flight.phase = res.door ? 'door' : 'crashed';
    this.prev.copyFrom(this.flight);
    this.phase = 'result';
    this.resultAt = this.time.now - 2000;
  }

  private effectiveAim(a: LaunchInput): LaunchInput {
    return aimAssistActive(this.run) ? aimAssist(this.ctx, a) : a;
  }

  private refreshAimPath(): void {
    if (this.phase !== 'aim') return;
    if (!this.aim) {
      this.pathPts = 0;
      this.shownAim = null;
      this.landX = slingX(this.run) + 20;
      this.landCapId = null;
      return;
    }
    this.shownAim = this.effectiveAim(this.aim);
    const s = createFlight(this.ctx, this.shownAim);
    const r = predictPath(this.ctx, s, 1, 10, this.path);
    this.pathPts = r.points;
    this.pathHit = r.hitMushroomId !== null;
    this.landX = r.landX;
    this.landY = r.landY;
    this.landCapId = r.hitMushroomId;
    if (aimAssistActive(this.run) && r.hitMushroomId !== null && r.hitMushroomId !== this.seenAimCap)
      audio.play('aimClick');
    this.seenAimCap = r.hitMushroomId;
  }

  /** Lâcher : l'essai est consommé (clé `boingarden:vol` écrite avant le premier pas). */
  private launch(a: LaunchInput, raw = false): void {
    const input = raw ? a : this.effectiveAim(a);
    createFlight(this.ctx, input, this.flight);
    this.prev.copyFrom(this.flight);
    this.pending = this.writable ? startPendingFlight(storage(), this.run, input) : null;
    this.acc = 0;
    this.touchQueue.length = 0;
    this.touchTicks = [];
    this.lastInputs = { input, touches: this.touchTicks };
    this.phase = 'flight';
    this.launchAt = this.time.now;
    this.tour = null;
    this.pathPts = 0;
    this.drag = null;
    this.aim = null;
    this.updateStretch();
    this.juice.release(this.ctx.slingX, (input.powerPermille - 300) / 700);
    audio.startLoop('flightLoop');
    this.predictLanding();
  }

  private predictLanding(): void {
    const r = predictPath(this.ctx, this.flight, 1, 1000, this.path);
    this.landX = r.landX;
    this.landY = r.landY;
    this.landCapId = r.hitMushroomId;
  }

  private endFlight(): void {
    const f = this.flight;
    const now = this.time.now;
    audio.stopLoop('flightLoop');
    const before = new Map(this.run.garden.mushrooms.map((m) => [m.id, m.mass] as const));
    const firstLaunch = this.run.launches === 0;
    this.last = endLaunch(this.run, f.x, f.phase === 'door', f.bounces, {
      perfects: f.perfects,
      bubbles: popcount(f.bubblesMask),
      ticks: f.tick,
      nowMs: this.playMs,
    });
    this.save();
    this.pending = null;
    if (this.last.record || this.last.completed.length) this.session.lastProgressMs = this.playMs;
    this.buildCtx();
    if (this.last.relayLitNow) this.relayRise = now + RELAY_DELAY_MS;
    if (firstLaunch && !this.last.door) {
      const farX = Math.max(...this.run.biome.wilds.map((w) => w.x)) + 10;
      this.tour = { start: now + TOUR_DELAY_MS, fromX: f.x, farX };
    }
    this.planteJuice(before, now);
    if (this.last.completed.length) this.time.delayedCall(500, () => audio.play('goalDone'));
    if (this.last.door) {
      this.phase = 'door';
      this.doorAt = now;
      audio.play('door');
    } else this.enterResult(now);
  }

  private enterResult(now: number): void {
    this.phase = 'result';
    this.resultAt = now;
    if (this.last?.door && this.last.doorGain > 0) this.ui.openDoor();
  }

  /** Moment où une graine apparaît, pour qu'un sauvage pousse quand la caméra passe au-dessus. */
  private sproutTime(x: number, wild: boolean, now: number, i: number): number {
    const res = this.last;
    if (wild && this.tour && x > this.tour.fromX) {
      const u = (x - this.tour.fromX) / (this.tour.farX - this.tour.fromX);
      return this.tour.start + u * TOUR_OUT_MS + 120;
    }
    if (wild && res?.relayLitNow && this.relayRise !== null && x > this.run.biome.relayX)
      return this.relayRise + RELAY_RISE_MS + i * 180;
    return now + SINK_MS + i * 90;
  }

  /** Effets de fin de lancer : plantation, fusion, adoption, sauvages, relais, record, gain. */
  private planteJuice(before: ReadonlyMap<number, number>, now: number): void {
    const res = this.last;
    if (!res) return;
    const p = res.plant;
    const alive = new Set<number>();
    let sprouted = 0;
    for (const m of this.run.garden.mushrooms) {
      alive.add(m.id);
      if (!before.has(m.id)) {
        const at = this.sproutTime(m.x, m.wild, now, sprouted);
        this.mviews.sprout(m.id, at);
        if (at - now < 600) this.juice.sproutBurst(m.x);
        else this.time.delayedCall(at - now, () => this.juice.sproutBurst(m.x));
        sprouted++;
      }
    }
    this.mviews.prune(alive);
    if (p?.kind === 'grew') {
      const m = this.run.garden.mushrooms.find((k) => k.id === p.mushroomId);
      if (m) {
        const ti = tierIndex(m.mass);
        const h = this.capTop(m.id);
        // le nuage de spores glisse jusqu'au champignon qui grossit (fusion garantie comprise)
        this.juice.suckInto(this.flight.x, m.x, h);
        if (p.adoptedWild) {
          this.mviews.adopt(m.id, now);
          audio.play('adopt');
        } else {
          const prevMass = before.get(m.id) ?? m.mass;
          this.mviews.merge(m.id, now, dotsForMass(prevMass).total, p.tierUp && ti === 3);
          audio.play('merge');
        }
      }
    } else if (p?.kind === 'planted') audio.play(p.besideFull ? 'plantBeside' : 'sprout');
    if (res.relayLitNow) this.time.delayedCall(RELAY_DELAY_MS, () => audio.play('relay'));
    const ticks = Math.min(6, Math.max(1, Math.round(res.gain / 15)));
    for (let i = 0; i < ticks; i++) this.time.delayedCall(250 + i * 70, () => audio.play('sporeTick', { index: i }));
    if (res.record) this.time.delayedCall(350 + ticks * 70, () => audio.play('record'));
  }

  private capTop(id: number): number {
    const v = this.ctx.view;
    for (let k = 0; k < v.ids.length; k++) if (v.ids[k] === id) return v.h[k] + v.r[k];
    return 1;
  }

  // ---------- boucle ----------
  update(time: number, delta: number): void {
    const paused = this.ui.modal === 'pause';
    if (!paused && document.visibilityState !== 'hidden') this.playMs += Math.min(delta, 250);
    if (this.phase === 'flight' && !paused) this.tickFlight(time, delta);
    if (this.phase === 'door' && time - this.doorAt >= DOOR_SLOW_MS) this.enterResult(time);
    const fl = this.phase === 'flight' && this.flight.phase === 'flying';
    const s = fl ? this.seedPos() : null;
    if (!paused)
      this.juice.update(delta, s ? { x: s.x, y: s.y, vx: this.flight.vx, vy: this.flight.vy, bounces: 0 } : null);
    this.updateCamera(delta);
    this.draw(time);
  }

  private tickFlight(time: number, delta: number): void {
    // l'arrêt sur image ne retient que le temps donné à l'accumulateur : la simulation n'est jamais touchée
    this.acc += this.juice.consumeFreeze(Math.min(delta, 100)) * this.timeScale;
    while (this.acc >= DT_MS && this.flight.phase === 'flying' && !this.juice.frozen) {
      const stepEnd = time - (this.acc - DT_MS) / this.timeScale;
      let touch = false;
      if (this.scriptedTicks) touch = this.scriptedTicks.includes(this.flight.tick);
      else if (this.touchQueue.length && this.touchQueue[0] <= stepEnd) {
        this.touchQueue.shift();
        touch = true;
      }
      if (touch) {
        this.touchTicks.push(this.flight.tick);
        if (this.pending) addPendingTouch(storage(), this.pending, this.flight.tick);
        this.session.taps++;
      }
      this.prev.copyFrom(this.flight);
      stepFlight(this.flight, this.ctx, touch, this.simEvents);
      this.acc -= DT_MS;
      let replan = false;
      const f = this.flight;
      for (const e of this.simEvents) {
        this.juice.onSim(e, { x: f.x, y: f.y, vx: f.vx, vy: f.vy, bounces: f.bounces }, time);
        if (e.t === 'bounce') {
          replan = true;
          if (e.perfect) this.session.perfects++;
        } else if (e.t === 'flap') {
          replan = true;
          this.session.flaps++;
        }
      }
      this.simEvents.length = 0;
      if (replan && this.flight.phase === 'flying') this.predictLanding();
    }
    if (this.flight.phase !== 'flying') {
      this.prev.copyFrom(this.flight);
      this.scriptedTicks = null;
      this.endFlight();
    }
  }

  private seedPos(): { x: number; y: number } {
    if (this.phase === 'door') {
      // ralenti : la graine file doucement dans la porte
      const k = Math.min(1, (this.time.now - this.doorAt) / DOOR_SLOW_MS);
      return { x: this.flight.x + 1.6 * k, y: this.flight.y + (1 - this.flight.y) * k * 0.5 };
    }
    const a = this.phase === 'flight' ? Math.min(1, this.acc / DT_MS) : 1;
    return {
      x: this.prev.x + (this.flight.x - this.prev.x) * a,
      y: this.prev.y + (this.flight.y - this.prev.y) * a,
    };
  }

  private updateCamera(delta: number): void {
    const s = this.seedPos();
    const now = this.time.now;
    let tgt: { centerX: number; ppm: number; liftY: number; landOffscreen: boolean };
    let tau = this.phase === 'flight' || this.phase === 'door' ? 90 : 220;
    const tour = this.phase === 'result' ? this.tour : null;
    const tt = tour ? now - tour.start : -1;
    if (this.phase === 'result' && now - this.resultAt < TOUR_DELAY_MS) {
      tgt = frameCamera(this.vp, this.flight.x, 0.35, this.flight.x);
    } else if (tour && tt >= 0 && tt < TOUR_OUT_MS + TOUR_BACK_MS) {
      // survol de la piste pendant que les sauvages poussent, puis retour au lance-pierre
      const half = this.vp.cssW / this.vp.pxPerMeterMin / 2;
      const home = slingX(this.run) + half * 0.8;
      const far = Math.max(tour.farX - half * 0.6, home);
      const u = tt < TOUR_OUT_MS ? tt / TOUR_OUT_MS : 1 - (tt - TOUR_OUT_MS) / TOUR_BACK_MS;
      const from = tt < TOUR_OUT_MS ? Math.min(tour.fromX, far) : home;
      const e = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, u));
      const cx = tt < TOUR_OUT_MS ? from + (far - from) * e : home + (far - home) * e;
      tgt = { centerX: cx, ppm: this.vp.pxPerMeterMin, liftY: 0, landOffscreen: false };
      tau = 70;
    } else if (this.phase === 'result' || this.phase === 'aim') {
      const sx = slingX(this.run);
      tgt = frameCamera(this.vp, sx, 1.5, this.phase === 'aim' ? Math.max(this.landX, sx + 16) : sx + 22);
      if (this.relayRise !== null && now < this.relayRise + RELAY_RISE_MS + 900) tau = 420;
    } else {
      tgt = frameCamera(this.vp, s.x, s.y, this.landX);
    }
    const k = 1 - Math.exp(-delta / tau);
    this.cam.x += (tgt.centerX - this.cam.x) * k;
    this.cam.ppm += (tgt.ppm - this.cam.ppm) * k;
    this.cam.lift += (tgt.liftY - this.cam.lift) * k;
    // en vol, la graine ne sort jamais du cadre horizontalement
    if (this.phase === 'flight') {
      const half = this.vp.cssW / this.cam.ppm / 2;
      this.cam.x = Math.min(Math.max(this.cam.x, s.x - half * 0.9), s.x + half * 0.9);
    }
    const cm = this.cameras.main;
    cm.setZoom(this.cam.ppm * this.vp.dpr);
    const yc = (this.vp.groundY - this.vp.cssH / 2) / this.cam.ppm + this.cam.lift;
    cm.centerOn(this.cam.x, -yc);
    const sh = this.juice.shakeOffset(now);
    cm.scrollX += sh.x / this.cam.ppm;
    cm.scrollY += sh.y / this.cam.ppm;
    this.yc = yc;
    const hw = this.vp.cssW / this.cam.ppm / 2 + 0.5;
    const hh = this.vp.cssH / this.cam.ppm / 2 + 0.5;
    this.viewRect = {
      left: this.cam.x - hw,
      right: this.cam.x + hw,
      top: yc + hh,
      bottom: yc - hh,
      ppm: this.cam.ppm,
      camX: this.cam.x,
    };
    // flèche de bord : en vol, et en visée quand le point de chute sort du cadre (portrait, tir long)
    const showArrow =
      (this.phase === 'flight' || (this.phase === 'aim' && this.pathPts > 0)) &&
      (tgt.landOffscreen || this.landX > this.cam.x + this.vp.cssW / this.cam.ppm / 2);
    this.arrow.setText(showArrow ? `${Math.round(this.landX - s.x)} m ➜` : '');
    this.arrow.setPosition(this.scale.width - 10 * this.vp.dpr, this.scale.height * 0.5);
  }

  // ---------- dessin ----------
  private draw(time: number): void {
    const g = this.world;
    const ppm = this.cam.ppm;
    const px = 1 / ppm; // 1 px CSS en mètres
    const b = this.run.biome;
    const v = this.viewRect;
    this.back.clear();
    this.relayG.clear();
    g.clear();
    this.meadow.drawBack(this.back, v);
    this.meadow.drawGround(g, v, b.length);
    const doorGlow = (this.phase === 'result' || this.phase === 'door') && this.last?.door ? 1 : 0;
    this.meadow.drawDoor(g, b.length, px, doorGlow);
    // bulles de pollen (rayon de collision exact)
    if (this.phase !== 'result') {
      b.bubbles.forEach((bb, i) => {
        if (this.phase !== 'aim' && (this.flight.bubblesMask >> i) & 1) return;
        if (bb.x < v.left - 3 || bb.x > v.right + 3) return;
        this.meadow.drawBubble(g, bb.x, bb.y, TUNING.bubbleR, px, time);
      });
    }
    // lance-pierres : élastique tendu vers la graine pendant la visée
    const pose = this.seedPose(time);
    const pouch = this.phase === 'aim' ? { x: pose.x, y: pose.y } : null;
    const sx = slingX(this.run);
    this.meadow.drawSling(g, 0, px, sx === 0 ? pouch : null);
    const rise = this.relayRise === null ? 1 : Math.min(1, Math.max(0, (time - this.relayRise) / RELAY_RISE_MS));
    if (this.run.relayLit && rise >= 1) this.meadow.drawSling(g, b.relayX, px, sx === b.relayX ? pouch : null);
    else if (this.run.relayLit) {
      // le second lance-pierre sort de terre (dessiné derrière le sol, qui le cache en partie)
      this.relayG.y = 2.4 * (1 - rise) * (1 - rise);
      this.meadow.drawSling(this.relayG, b.relayX, px, null);
      this.meadow.drawRelaySpot(g, b.relayX, px);
    } else this.meadow.drawRelaySpot(g, b.relayX, px);
    // En vol, la graine passe DERRIÈRE les chapeaux : un chapeau ne renvoie qu'une graine qui descend
    // et dont le centre est au-dessus de sa base (bounce.ts). Une graine qui monte, passe sous le bord
    // ou frôle un chapeau sans rebondir semble ainsi passer derrière, et non le toucher.
    const seedBehind = this.phase === 'flight' && pose.r > 0;
    if (seedBehind) this.seedView.draw(g, pose, px, time);
    // champignons : rayon de collision du vol en cours (Chapeau large compris)
    const cv = this.ctx.view;
    const showTarget = this.phase === 'flight' || (this.phase === 'aim' && this.pathPts > 0);
    for (let i = 0; i < cv.ids.length; i++) {
      const x = cv.x[i];
      if (x + cv.r[i] < v.left || x - cv.r[i] > v.right) continue;
      const m = this.run.garden.mushrooms.find((k) => k.id === cv.ids[i]);
      if (!m) continue;
      this.mviews.draw(g, m, cv.r[i], cv.h[i], time, px, showTarget && this.landCapId === m.id);
    }
    // pointillés de visée
    if (this.phase === 'aim' && this.pathPts) {
      const c = this.pathHit ? PAL.aimHit : PAL.aim;
      for (let i = 0; i < this.pathPts; i++) {
        g.fillStyle(PAL.outline).fillCircle(this.path[i * 2], -this.path[i * 2 + 1], 5 * px);
        g.fillStyle(c).fillCircle(this.path[i * 2], -this.path[i * 2 + 1], 3.5 * px);
      }
    }
    // marqueur de chute : sur le chapeau visé (cercle à la place exacte de la graine au contact) ou croix au sol
    if (showTarget) {
      if (this.landCapId !== null) {
        g.lineStyle(4 * px, PAL.outline).strokeCircle(this.landX, -this.landY, TUNING.seedR);
        g.lineStyle(2.5 * px, PAL.aimHit).strokeCircle(this.landX, -this.landY, TUNING.seedR);
      } else {
        g.fillStyle(PAL.outline, 0.35).fillEllipse(this.landX, -2 * px, 26 * px, 8 * px);
        g.lineStyle(3.5 * px, PAL.outline).lineBetween(this.landX - 7 * px, -16 * px, this.landX + 7 * px, -2 * px);
        g.lineBetween(this.landX + 7 * px, -16 * px, this.landX - 7 * px, -2 * px);
      }
    }
    this.juice.draw(g, px);
    // graine
    if (pose.r > 0 && !seedBehind) this.seedView.draw(g, pose, px, time);
    if (seedBehind && pose.r > TUNING.seedR * 1.15) {
      // graine grossie (petit écran) : sa zone de contact réelle reste lisible
      g.lineStyle(2.5 * px, PAL.outline, 0.7).strokeCircle(pose.x, -pose.y, TUNING.seedR);
    }
    if (pouch) this.meadow.drawSlingFront(g, sx, px, pouch);
    this.drawOverlay();
    this.drawStreak(time, pose.x, pose.y + pose.r);
  }

  /** Pose de la graine : position, expression, inclinaison. Son rayon reste celui de la zone de contact. */
  private seedPose(time: number): {
    x: number;
    y: number;
    r: number;
    expr: SeedExpr;
    angle: number;
    squash: number;
    wings: number;
    lookX: number;
    lookY: number;
  } {
    const s = this.seedPos();
    const r = Math.max(TUNING.seedR, this.vp.seedMinPx / 2 / this.cam.ppm);
    const pose = { x: s.x, y: s.y, r, expr: 'idle' as SeedExpr, angle: 0, squash: 1, wings: 0, lookX: 1, lookY: 0 };
    if (this.phase === 'aim') {
      const a = this.shownAim;
      if (a && this.drag) {
        const k = (a.powerPermille - 300) / 700;
        const ang = (a.angleDeciDeg / 10) * (Math.PI / 180);
        const back = PULL_MAX_M * (0.3 + 0.7 * k);
        pose.x -= Math.cos(ang) * back;
        pose.y -= Math.sin(ang) * back;
        pose.expr = 'pull';
        pose.angle = ang;
        pose.squash = 1 - 0.22 * k;
      } else if (a) {
        pose.lookX = Math.cos((a.angleDeciDeg / 10) * (Math.PI / 180));
        pose.lookY = Math.sin((a.angleDeciDeg / 10) * (Math.PI / 180));
      } else pose.y += Math.abs(Math.sin(time / 380)) * 0.08;
      return pose;
    }
    if (this.phase === 'door') {
      pose.expr = 'flap';
      pose.wings = 1;
      pose.r *= 1 - 0.6 * Math.min(1, (time - this.doorAt) / DOOR_SLOW_MS);
      return pose;
    }
    if (this.phase === 'result') {
      const door = !!this.last?.door;
      if (door) {
        pose.r = 0;
        return pose;
      }
      pose.expr = 'crash';
      pose.y = Math.max(s.y, r);
      pose.squash = 0.85;
      pose.r *= Math.max(0, 1 - (time - this.resultAt - 120) / (SINK_MS - 120));
      return pose;
    }
    const f = this.flight;
    pose.angle = Math.atan2(f.vy, f.vx) * 0.45;
    pose.lookX = this.landX - s.x;
    pose.lookY = this.landY - s.y;
    const wingsLeft = this.juice.wingsUntil - time;
    if (wingsLeft > 0) {
      pose.expr = 'flap';
      pose.wings = Math.min(1, wingsLeft / 120);
    } else if (time < this.juice.bounceFaceUntil) {
      pose.expr = 'bounce';
      pose.squash = 0.82 + 0.18 * (1 - (this.juice.bounceFaceUntil - time) / 220);
    } else pose.expr = 'fly';
    return pose;
  }

  /** Nombre de rebonds de la série, qui grossit près de la graine. */
  private drawStreak(time: number, wx: number, wy: number): void {
    const st = this.juice.streak;
    const age = time - st.t0;
    if (this.phase === 'aim' || age > 900) {
      this.streakText.setVisible(false);
      return;
    }
    const d = this.vp.dpr;
    const pop = age < 160 ? 1 + 0.5 * (1 - age / 160) : 1;
    const grow = 1 + Math.min(st.n, 15) * 0.06;
    this.streakText.setVisible(true).setText(String(st.n));
    this.streakText.setScale(d * pop * grow).setAlpha(age > 600 ? 1 - (age - 600) / 300 : 1);
    const sxp = this.scale.width / 2 + (wx - this.cam.x) * this.cam.ppm * d;
    const syp = this.scale.height / 2 + (this.yc - wy) * this.cam.ppm * d - 26 * d;
    this.streakText.setColor(st.n >= 5 ? '#ff5fa2' : '#2b1b3a').setPosition(sxp, syp);
  }

  /** Jauges de tirage et de visée (nombres seulement). */
  private drawOverlay(): void {
    const u = this.overlay;
    const d = this.vp.dpr;
    u.clear();
    if (this.phase === 'aim' && this.drag && this.aim) {
      const p = this.input.activePointer;
      const sx = this.drag.x * d;
      const sy = this.drag.y * d;
      const len = Math.hypot(p.x - sx, p.y - sy);
      const max = this.vp.maxDrag * d;
      const k = len > max ? max / len : 1;
      const ex = sx + (p.x - sx) * k;
      const ey = sy + (p.y - sy) * k;
      const full = this.aim.powerPermille >= 1000;
      u.lineStyle(5 * d, full ? 0xff4d4d : 0x2b1b3a, 0.75).lineBetween(sx, sy, ex, ey);
      u.fillStyle(0xffffff).fillCircle(sx, sy, 6 * d);
      u.fillStyle(full ? 0xff4d4d : 0x2b1b3a).fillCircle(ex, ey, 7 * d);
    }
    const shown = this.phase === 'aim' ? (this.shownAim ?? null) : null;
    if (shown) {
      const w = 160 * d;
      const h = 12 * d;
      const x0 = this.scale.width / 2 - w / 2;
      const y0 = this.scale.height * (this.vp.portrait ? 0.76 : 0.78);
      const f = (shown.powerPermille - 300) / 700;
      u.fillStyle(0x2b1b3a, 0.25).fillRect(x0, y0, w, h);
      u.fillStyle(f >= 1 ? 0xff4d4d : 0xffd23f).fillRect(x0, y0, w * f, h);
      u.lineStyle(2 * d, 0x2b1b3a).strokeRect(x0, y0, w, h);
      this.gauge.setText(`${Math.round(shown.powerPermille / 10)} %  ${Math.round(shown.angleDeciDeg / 10)}°`);
      this.gauge.setPosition(this.scale.width / 2, y0 - 4 * d);
    } else this.gauge.setText('');
  }

  // ---------- crochet de test (?test=1) ----------
  private exposeTestHook(): void {
    const hook = {
      phase: () => this.phase,
      run: () => ({
        launches: this.run.launches,
        spores: this.run.spores,
        best: this.run.best,
        mushrooms: this.run.garden.mushrooms.map((m) => ({ ...m })),
      }),
      state: () => ({
        phase: this.phase,
        status: this.loadStatus,
        modal: this.ui.modal,
        lang: i18n.lang,
        options: { ...this.options },
        launches: this.run.launches,
        spores: this.run.spores,
        best: this.run.best,
        levels: { ...this.run.levels },
        relayLit: this.run.relayLit,
        doorReached: this.run.doorReached,
        objectives: this.run.objectives.active.map((a) => (a ? { ...a } : null)),
        mushrooms: this.run.garden.mushrooms.map((m) => ({ ...m })),
        pending: parsePendingFlight(storage()?.getItem(FLIGHT_KEY) ?? null),
        stateHash: stateHash(this.run),
      }),
      /** empreinte de référence : la sauvegarde `pre` plus un vol complet avec ces touchers (fumée 8) */
      referenceHash: (pre: string, pendingText: string) => {
        const r = decodeSave(pre).run;
        const p = parsePendingFlight(pendingText);
        if (!r || !p) return null;
        replayPendingFlight(r, p);
        return stateHash(r);
      },
      buy: (id: UpgradeId) => this.buyUpgrade(id),
      measures: () => {
        const m = this.run.metrics;
        return {
          playMs: Math.round(this.playMs),
          firstFlightTicks: m.firstFlightTicks,
          firstCrash: m.firstCrash,
          firstMushroom: m.firstMushroom,
          firstPurchase: m.firstPurchase,
          firstFusion: m.firstFusion,
          relay: m.relay,
          door: m.door,
          msSinceRecordOrPurchase: Math.round(this.playMs - this.session.lastProgressMs),
          perfectTried: this.session.taps - this.session.flaps,
          perfectHit: this.session.perfects,
        };
      },
      /** objets affichés par les deux scènes (fumée 7) */
      objects: () => this.children.length + this.ui.children.length,
      /** textes visibles (aucun mot pendant la première minute) */
      texts: () =>
        [...this.children.list, ...this.ui.children.list]
          .filter((o): o is Phaser.GameObjects.Text => o instanceof Phaser.GameObjects.Text && o.visible)
          .map((o) => o.text)
          .filter((s) => s !== ''),
      zones: () => this.ui.zonesCss(),
      lastInputs: () => this.lastInputs,
      viewport: () => ({
        ...this.vp,
        seedCssPx: Math.max(1.2 * this.cam.ppm, this.vp.seedMinPx),
        cap1CssPx: 2.4 * this.cam.ppm,
        camPpm: this.cam.ppm,
      }),
      setTimeScale: (k: number) => {
        this.timeScale = k;
      },
      launch: (angleDeciDeg: number, powerPermille: number) => {
        if (this.phase === 'result') this.enterAim(false);
        if (this.phase === 'aim') this.launch({ angleDeciDeg, powerPermille });
      },
      /** vol avec touchers aux pas donnés, entrée prise telle quelle (sans aide à la visée) */
      launchScripted: (angleDeciDeg: number, powerPermille: number, ticks: number[]) => {
        if (this.phase === 'result') this.enterAim(false);
        if (this.phase !== 'aim') return;
        this.launch({ angleDeciDeg, powerPermille }, true);
        this.scriptedTicks = [...ticks];
      },
      /** termine le prochain lancer à x (relais, porte) sans le jouer */
      finishAt: (x: number, door: boolean) => {
        if (this.phase === 'result') this.enterAim(false);
        if (this.phase !== 'aim') return;
        this.launch({ angleDeciDeg: 450, powerPermille: 700 }, true);
        this.flight.x = x;
        this.flight.y = 0;
        this.flight.phase = door ? 'door' : 'crashed';
      },
      tap: () => this.touchQueue.push(performance.now()),
      next: () => {
        if (this.phase === 'result') this.enterAim(false);
      },
      reset: () => {
        clearPendingFlight(storage());
        this.ui.closeModal();
        this.run = newRun(BIOME_1);
        this.writable = true;
        this.last = null;
        this.tour = null;
        this.relayRise = null;
        this.save();
        this.enterAim(true);
      },
      /** donne des spores (tests de boutique) */
      give: (n: number) => {
        this.run.spores += n;
      },
      fx: () => ({ fired: this.juice.fired, particles: this.juice.activeCount(), reduced: this.juice.reduced }),
      setReducedFx: (on: boolean) => {
        this.juice.reduced = on;
      },
      /** Vitrine pour capture : les 4 paliers et un sauvage côte à côte (non sauvegardée). */
      showcase: () => {
        this.run = newRun(BIOME_1);
        const gd = this.run.garden;
        gd.mushrooms = [
          [7.5, 1, false],
          [12, 2, false],
          [17, 3, false],
          [23, 5, false],
          [28.5, 1, true],
        ].map(([x, mass, wild]) => ({
          id: gd.nextId++,
          x: x as number,
          mass: mass as number,
          type: 'common' as const,
          wild: wild as boolean,
        }));
        this.enterAim(true);
      },
    };
    (window as unknown as { __boingarden: typeof hook }).__boingarden = hook;
  }
}

function popcount(n: number): number {
  let c = 0;
  for (let v = n >>> 0; v; v &= v - 1) c++;
  return c;
}
