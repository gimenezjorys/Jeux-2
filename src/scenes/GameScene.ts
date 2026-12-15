import Phaser from 'phaser';
import { BIOME_1 } from '../data/biomes';
import { TIERS } from '../data/tiers';
import { TUNING } from '../data/tuning';
import { aimFromDrag } from '../input/aimMath';
import { frameCamera } from '../render/camera';
import { computeViewport, type Viewport } from '../render/viewport';
import { aimAssist } from '../sim/aimAssist';
import { DT_MS } from '../sim/constants';
import {
  createFlight,
  type FlightContext,
  FlightState,
  type LaunchInput,
  makeContext,
  predictPath,
  type SimEvent,
  stepFlight,
} from '../sim/flight';
import { buildGardenView } from '../sim/gardenView';
import { tierIndex } from '../sim/mushroom';
import { aimAssistActive, endLaunch, type LaunchResult, loadoutOf, newRun, type RunState, slingX } from '../sim/run';
import { loadRun, saveRun } from '../state/save';

type Phase = 'aim' | 'flight' | 'result';

const COL = {
  outline: 0x2b1b3a,
  ground: 0x7cc46a,
  groundDark: 0x5a9a4c,
  wild: 0xeadfcf,
  tiers: [0xff4d4d, 0xff9a2e, 0xffd23f, 0xff5fa2],
  stem: 0xfff3dc,
  seed: 0x9b5a2c,
  dot: 0xfff3dc,
  bubble: 0xfff07a,
  aim: 0xffffff,
  aimHit: 0xffe14d,
  sling: 0x8a5a2b,
};

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export class GameScene extends Phaser.Scene {
  private vp!: Viewport;
  private run!: RunState;
  private phase: Phase = 'aim';
  private ctx!: FlightContext;
  private flight = new FlightState();
  private prev = new FlightState();
  private acc = 0;
  private timeScale = 1;
  private simEvents: SimEvent[] = [];
  private touchQueue: number[] = [];
  private touchTicks: number[] = [];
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
  private world!: Phaser.GameObjects.Graphics;
  private ui!: Phaser.GameObjects.Graphics;
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  private hud!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private flash!: Phaser.GameObjects.Text;
  private arrow!: Phaser.GameObjects.Text;
  private gauge!: Phaser.GameObjects.Text;
  private flashUntil = 0;
  private resultAt = 0;
  private last: LaunchResult | null = null;
  private grow: { id: number; t0: number } | null = null;
  private lastInputs: { input: LaunchInput; touches: number[] } | null = null;

  constructor() {
    super('Game');
  }

  create(): void {
    this.run = loadRun(storage());
    this.world = this.add.graphics();
    this.ui = this.add.graphics();
    const txt = (size: number) =>
      this.add.text(0, 0, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: `${size}px`,
        color: '#2b1b3a',
        fontStyle: 'bold',
        align: 'center',
      });
    this.hud = txt(18).setAlign('left');
    this.banner = txt(26).setOrigin(0.5);
    this.hint = txt(20).setOrigin(0.5);
    this.flash = txt(30).setOrigin(0.5);
    this.arrow = txt(18).setOrigin(1, 0.5);
    this.gauge = txt(15).setOrigin(0.5, 1);
    const uiObjs = [this.ui, this.hud, this.banner, this.hint, this.flash, this.arrow, this.gauge];
    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCam.ignore(this.world);
    this.cameras.main.ignore(uiObjs);
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this),
    );
    this.setupInput();
    this.enterAim(true);
    if (new URLSearchParams(location.search).has('test')) this.exposeTestHook();
  }

  // ---------- mise en page ----------
  private layout(): void {
    const d = this.dpr();
    this.vp = computeViewport(this.scale.width / d, this.scale.height / d, d);
    this.uiCam.setSize(this.scale.width, this.scale.height);
    this.cameras.main.setSize(this.scale.width, this.scale.height);
    for (const t of [this.hud, this.banner, this.hint, this.flash, this.arrow, this.gauge]) t.setScale(d);
    this.hud.setPosition(12 * d, 10 * d);
    this.banner.setPosition(this.scale.width / 2, this.scale.height * 0.22);
    this.hint.setPosition(this.scale.width / 2, this.scale.height * (this.vp.portrait ? 0.85 : 0.92));
    this.flash.setPosition(this.scale.width / 2, this.scale.height * 0.35);
    this.drag = null;
  }

  private dpr(): number {
    return 1 / (this.scale.zoom || 1);
  }

  // ---------- entrées ----------
  private setupInput(): void {
    const IE = Phaser.Input.Events;
    this.input.on(IE.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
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
    });
    this.input.on(IE.POINTER_UP, () => {
      if (this.phase === 'aim' && this.drag && this.aim) this.launch(this.aim);
      this.drag = null;
    });
    const kb = this.input.keyboard;
    if (!kb) return;
    const KE = Phaser.Input.Keyboard.Events;
    kb.addCapture('SPACE,ENTER,UP,DOWN,LEFT,RIGHT');
    kb.on(KE.ANY_KEY_DOWN, (e: KeyboardEvent) => {
      const k = e.code;
      if (this.phase === 'flight' && k === 'Space') this.touchQueue.push(e.timeStamp);
      if (this.phase === 'result' && (k === 'Enter' || k === 'NumpadEnter')) this.enterAim(false);
      else if (this.phase === 'aim') {
        const a = this.keyAim;
        if (k === 'ArrowLeft' || k === 'KeyA') a.powerPermille = Math.max(300, a.powerPermille - 25);
        if (k === 'ArrowRight' || k === 'KeyD') a.powerPermille = Math.min(1000, a.powerPermille + 25);
        if (k === 'ArrowUp' || k === 'KeyW') a.angleDeciDeg = Math.min(700, a.angleDeciDeg + 10);
        if (k === 'ArrowDown' || k === 'KeyS') a.angleDeciDeg = Math.max(200, a.angleDeciDeg - 10);
        if (k.startsWith('Arrow') || ['KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(k)) {
          this.aim = { ...a };
          this.refreshAimPath();
        }
        if ((k === 'Enter' || k === 'NumpadEnter') && !e.repeat) this.launch(this.aim ?? { ...a });
        if (k === 'Escape') this.cancelAim();
      }
    });
  }

  private cancelAim(): void {
    this.drag = null;
    this.aim = null;
    this.refreshAimPath();
  }

  // ---------- phases ----------
  private buildCtx(): void {
    const lo = loadoutOf(this.run);
    this.ctx = makeContext(TUNING, this.run.biome, buildGardenView(this.run.garden, lo), lo, slingX(this.run));
  }

  private enterAim(first: boolean): void {
    this.phase = 'aim';
    this.banner.setText('');
    this.aim = null;
    this.drag = null;
    this.buildCtx();
    createFlight(this.ctx, this.keyAim, this.flight);
    this.prev.copyFrom(this.flight);
    this.refreshAimPath();
    if (first) {
      const f = frameCamera(this.vp, slingX(this.run), 1.5, slingX(this.run) + 22);
      this.cam = { x: f.centerX, ppm: f.ppm, lift: 0 };
    }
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
  }

  private launch(a: LaunchInput): void {
    const input = this.effectiveAim(a);
    createFlight(this.ctx, input, this.flight);
    this.prev.copyFrom(this.flight);
    this.acc = 0;
    this.touchQueue.length = 0;
    this.touchTicks = [];
    this.lastInputs = { input, touches: this.touchTicks };
    this.phase = 'flight';
    this.pathPts = 0;
    this.drag = null;
    this.aim = null;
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
    this.last = endLaunch(this.run, f.x, f.phase === 'door', f.bounces);
    saveRun(storage(), this.run);
    this.phase = 'result';
    this.resultAt = this.time.now;
    const p = this.last.plant;
    if (p) this.grow = { id: p.mushroomId, t0: this.time.now };
    const lines = [`${this.last.x.toFixed(1)} m   +${this.last.gain} spores`];
    if (this.last.door) lines.push('Porte atteinte !');
    else if (p?.kind === 'grew') lines.push(p.adoptedWild ? 'Sauvage adopté : il grossit !' : 'Fusion : il grossit !');
    else lines.push('Un champignon a poussé');
    if (this.last.relayLitNow) lines.push('Relais allumé');
    if (this.last.record) lines.push('Record !');
    this.banner.setText(lines.join('\n'));
  }

  // ---------- boucle ----------
  update(time: number, delta: number): void {
    if (this.phase === 'flight') this.tickFlight(time, delta);
    this.updateCamera(delta);
    this.draw(time);
  }

  private tickFlight(time: number, delta: number): void {
    this.acc += Math.min(delta, 100) * this.timeScale;
    const n = Math.floor(this.acc / DT_MS);
    for (let j = 0; j < n && this.flight.phase === 'flying'; j++) {
      const stepEnd = time - (this.acc - DT_MS) / this.timeScale;
      let touch = false;
      if (this.touchQueue.length && this.touchQueue[0] <= stepEnd) {
        this.touchQueue.shift();
        touch = true;
        this.touchTicks.push(this.flight.tick);
      }
      this.prev.copyFrom(this.flight);
      stepFlight(this.flight, this.ctx, touch, this.simEvents);
      this.acc -= DT_MS;
      let replan = false;
      for (const e of this.simEvents) {
        if (e.t === 'bounce') {
          replan = true;
          if (e.perfect) this.showFlash('Parfait !', time);
        } else if (e.t === 'flap') {
          replan = true;
          this.showFlash('Battement', time);
        } else if (e.t === 'perfectArmed') this.showFlash('…', time);
      }
      this.simEvents.length = 0;
      if (replan && this.flight.phase === 'flying') this.predictLanding();
    }
    if (this.flight.phase !== 'flying') {
      this.prev.copyFrom(this.flight);
      this.endFlight();
    }
  }

  private showFlash(t: string, time: number): void {
    this.flash.setText(t);
    this.flashUntil = time + 600;
  }

  private seedPos(): { x: number; y: number } {
    const a = this.phase === 'flight' ? Math.min(1, this.acc / DT_MS) : 1;
    return {
      x: this.prev.x + (this.flight.x - this.prev.x) * a,
      y: this.prev.y + (this.flight.y - this.prev.y) * a,
    };
  }

  private updateCamera(delta: number): void {
    const s = this.seedPos();
    let tgt: ReturnType<typeof frameCamera>;
    if (this.phase === 'result' && this.time.now - this.resultAt < 700) {
      tgt = frameCamera(this.vp, this.flight.x, 0.35, this.flight.x);
    } else if (this.phase === 'result' || this.phase === 'aim') {
      const sx = slingX(this.run);
      tgt = frameCamera(this.vp, sx, 1.5, this.phase === 'aim' ? Math.max(this.landX, sx + 16) : sx + 22);
    } else {
      tgt = frameCamera(this.vp, s.x, s.y, this.landX);
    }
    const k = 1 - Math.exp(-delta / (this.phase === 'flight' ? 90 : 220));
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
    const showArrow = this.phase === 'flight' && tgt.landOffscreen;
    this.arrow.setText(showArrow ? `${Math.round(this.landX - s.x)} m ➜` : '');
    this.arrow.setPosition(this.scale.width - 10 * this.vp.dpr, this.scale.height * 0.5);
  }

  // ---------- dessin ----------
  private draw(time: number): void {
    const g = this.world;
    const ppm = this.cam.ppm;
    const px = (n: number) => n / ppm; // px CSS → mètres
    const b = this.run.biome;
    g.clear();
    // sol
    g.fillStyle(COL.ground).fillRect(-60, 0, b.length + 120, 40);
    g.fillStyle(COL.groundDark).fillRect(-60, 0, b.length + 120, px(5));
    for (let x = 0; x <= b.length; x += 10)
      g.fillStyle(COL.groundDark).fillRect(x - px(1), 0, px(2), px(x % 50 ? 6 : 14));
    // porte
    g.lineStyle(px(4), COL.outline).strokeRect(b.length, -6, 1.2, 6);
    g.fillStyle(0xb98cf0).fillRect(b.length, -6, 1.2, 6);
    // bulles
    if (this.phase !== 'result') {
      b.bubbles.forEach((bb, i) => {
        if (this.phase === 'flight' && (this.flight.bubblesMask >> i) & 1) return;
        g.fillStyle(COL.bubble, 0.35).fillCircle(bb.x, -bb.y, TUNING.bubbleR);
        g.lineStyle(px(2), COL.outline, 0.6).strokeCircle(bb.x, -bb.y, TUNING.bubbleR);
      });
    }
    // lance-pierres
    this.drawSling(g, 0, px);
    if (this.run.relayLit) this.drawSling(g, b.relayX, px);
    else g.lineStyle(px(3), COL.outline, 0.35).strokeCircle(b.relayX, -0.3, 0.3);
    // champignons (rayons du vol en cours, Chapeau large compris)
    const v = this.ctx.view;
    for (const m of this.run.garden.mushrooms) {
      let i = -1;
      for (let k = 0; k < v.ids.length; k++) if (v.ids[k] === m.id) i = k;
      const t = TIERS[tierIndex(m.mass)];
      let scale = 1;
      if (this.grow && this.grow.id === m.id) {
        const u = (time - this.grow.t0) / 400;
        scale = u >= 1 ? 1 : 0.2 + 0.8 * u;
      }
      const r = (i >= 0 ? v.r[i] : t.r) * scale;
      const h = t.h * scale;
      const fill = m.wild ? COL.wild : COL.tiers[tierIndex(m.mass)];
      g.fillStyle(COL.stem).fillRect(m.x - r * 0.28, -h, r * 0.56, h);
      g.lineStyle(px(3), COL.outline).strokeRect(m.x - r * 0.28, -h, r * 0.56, h);
      g.fillStyle(fill);
      g.beginPath();
      g.arc(m.x, -h, r, Math.PI, Math.PI * 2, false);
      g.closePath();
      g.fillPath();
      const targeted =
        this.phase !== 'result' && this.landCapId === m.id && (this.phase === 'flight' || this.pathPts > 0);
      g.lineStyle(px(targeted ? 7 : 4), targeted ? COL.aimHit : COL.outline);
      g.strokePath();
      if (!m.wild) {
        const dots = tierIndex(m.mass) + 1;
        for (let d = 0; d < dots; d++) {
          const ang = Math.PI * (1 + (d + 1) / (dots + 1));
          g.fillStyle(COL.dot).fillCircle(m.x + Math.cos(ang) * r * 0.6, -h + Math.sin(ang) * r * 0.6, r * 0.13);
        }
      }
    }
    // pointillés de visée
    if (this.phase === 'aim' && this.pathPts) {
      const c = this.pathHit ? COL.aimHit : COL.aim;
      for (let i = 0; i < this.pathPts; i++) {
        g.fillStyle(COL.outline).fillCircle(this.path[i * 2], -this.path[i * 2 + 1], px(5));
        g.fillStyle(c).fillCircle(this.path[i * 2], -this.path[i * 2 + 1], px(3.5));
      }
    }
    // marqueur de chute : sur le chapeau visé (cercle à la place exacte de la graine au contact) ou croix au sol
    if (this.phase !== 'result' && (this.phase === 'flight' || this.pathPts)) {
      if (this.landCapId !== null) {
        g.lineStyle(px(4), COL.outline).strokeCircle(this.landX, -this.landY, TUNING.seedR);
        g.lineStyle(px(2.5), COL.aimHit).strokeCircle(this.landX, -this.landY, TUNING.seedR);
      } else {
        g.fillStyle(COL.outline, 0.35).fillEllipse(this.landX, -px(2), px(26), px(8));
        g.lineStyle(px(3), COL.outline).lineBetween(this.landX - px(7), -px(14), this.landX + px(7), -px(2));
        g.lineBetween(this.landX + px(7), -px(14), this.landX - px(7), -px(2));
      }
    }
    // graine
    const s = this.seedPos();
    const sr = Math.max(TUNING.seedR, px(this.vp.seedMinPx / 2));
    g.fillStyle(COL.seed).fillCircle(s.x, -s.y, sr);
    g.lineStyle(px(3), COL.outline).strokeCircle(s.x, -s.y, sr);
    g.fillStyle(0xffffff).fillCircle(s.x + sr * 0.35, -s.y - sr * 0.25, sr * 0.32);
    g.fillStyle(COL.outline).fillCircle(s.x + sr * 0.45, -s.y - sr * 0.25, sr * 0.15);
    this.drawUi(time);
  }

  private drawSling(g: Phaser.GameObjects.Graphics, x: number, px: (n: number) => number): void {
    g.lineStyle(px(6), COL.sling);
    g.lineBetween(x, 0, x, -0.9);
    g.lineBetween(x, -0.9, x - 0.7, -2.0);
    g.lineBetween(x, -0.9, x + 0.7, -2.0);
  }

  private drawUi(time: number): void {
    const u = this.ui;
    const d = this.vp.dpr;
    u.clear();
    const f = this.flight;
    const flaps = this.phase === 'flight' ? f.flapsLeft : loadoutOf(this.run).flapsMax;
    this.hud.setText(
      `Spores ${this.run.spores}   Lancer ${this.run.launches + (this.phase === 'flight' ? 1 : 0)}   Record ${this.run.best.toFixed(1)} m\n` +
        `Battements ${'●'.repeat(flaps)}${flaps ? '' : '—'}` +
        (this.phase === 'flight' ? `   ${f.x.toFixed(1)} m` : ''),
    );
    this.flash.setAlpha(time < this.flashUntil ? 1 : 0);
    let hint = '';
    if (this.phase === 'aim' && this.run.launches === 0 && !this.aim) hint = 'Appuie, tire en arrière, lâche';
    else if (this.phase === 'aim' && this.drag && !this.aim) hint = 'Tire plus loin pour viser';
    else if (this.phase === 'flight' && this.run.launches < 3) hint = 'Touche juste avant un chapeau !';
    else if (this.phase === 'result' && time - this.resultAt > 400) hint = 'Touche pour relancer';
    this.hint.setText(hint);
    // jauge de tirage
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
    // jauge de visée (souris, doigt ou clavier)
    const shown = this.phase === 'aim' ? (this.shownAim ?? null) : null;
    if (shown) {
      const w = 160 * d;
      const h = 12 * d;
      const x0 = this.scale.width / 2 - w / 2;
      const y0 = this.scale.height * (this.vp.portrait ? 0.78 : 0.86);
      const f = (shown.powerPermille - 300) / 700;
      u.fillStyle(0x2b1b3a, 0.25).fillRect(x0, y0, w, h);
      u.fillStyle(f >= 1 ? 0xff4d4d : 0xffd23f).fillRect(x0, y0, w * f, h);
      u.lineStyle(2 * d, 0x2b1b3a).strokeRect(x0, y0, w, h);
      this.gauge.setText(
        `${Math.round(shown.powerPermille / 10)} %  ${Math.round(shown.angleDeciDeg / 10)}°` +
          (f >= 1 ? '  (max)' : '') +
          (aimAssistActive(this.run) ? '  · aide à la visée' : ''),
      );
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
      last: () => this.last,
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
      tap: () => this.touchQueue.push(performance.now()),
      next: () => {
        if (this.phase === 'result') this.enterAim(false);
      },
      reset: () => {
        this.run = newRun(BIOME_1);
        saveRun(storage(), this.run);
        this.enterAim(true);
      },
    };
    (window as unknown as { __boingarden: typeof hook }).__boingarden = hook;
  }
}
