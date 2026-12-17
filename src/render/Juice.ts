import type Phaser from 'phaser';
import type { SoundId, SoundParams } from '../audio/sounds';
import type { SimEvent } from '../sim/flight';
import { PAL } from './palette';

type G = Phaser.GameObjects.Graphics;

/** Ce que Juice demande au son (AudioManager ou un faux en test). */
export interface JuiceAudio {
  play(id: SoundId, params?: SoundParams): void;
}

/** Ce que Juice demande aux vues de champignons. */
export interface JuiceMushrooms {
  squash(id: number, now: number, strength: number): void;
  bloom(id: number, now: number): void;
}

/** État de la graine au moment d'un événement (m, y vers le haut). */
export interface SeedAt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
}

const MAX_P = 320;
const MAX_RING = 24;
const MAX_STAR = 8;
/** rebond parfait seulement (GDD 17.1) : court arrêt sur image, éclair doré, coup de caméra vers le bas, vibration */
const FREEZE_PERFECT_MS = 45;
/** coup de caméra du parfait : amplitude (px CSS) et amortissement */
const KICK_PX = 4.5;
const KICK_MS = 110;
const FLASH_MS = 220;
const HAPTIC_MS = 28;
const SHAKE_MS = 150;

/**
 * Juice (GDD 10) : un événement de simulation = un effet visuel + un son.
 * Particules, anneaux et étoiles en réserve de taille fixe : aucune allocation par image.
 * L'arrêt sur image ne touche que l'accumulateur de temps de la scène, jamais la simulation.
 */
export class Juice {
  /** Effets réduits : ni secousse, ni arrêt sur image, ni flash ; moitié moins de particules. */
  reduced = false;

  private readonly px = new Float32Array(MAX_P);
  private readonly py = new Float32Array(MAX_P);
  private readonly vx = new Float32Array(MAX_P);
  private readonly vy = new Float32Array(MAX_P);
  private readonly life = new Float32Array(MAX_P);
  private readonly max = new Float32Array(MAX_P);
  private readonly size = new Float32Array(MAX_P);
  private readonly grav = new Float32Array(MAX_P);
  private readonly drag = new Float32Array(MAX_P);
  private readonly tx = new Float32Array(MAX_P);
  private readonly ty = new Float32Array(MAX_P);
  private readonly suck = new Uint8Array(MAX_P);
  private readonly col = new Uint32Array(MAX_P);
  private pNext = 0;

  private readonly rx = new Float32Array(MAX_RING);
  private readonly ry = new Float32Array(MAX_RING);
  private readonly r0 = new Float32Array(MAX_RING);
  private readonly r1 = new Float32Array(MAX_RING);
  private readonly rLife = new Float32Array(MAX_RING);
  private readonly rMax = new Float32Array(MAX_RING);
  private readonly rW = new Float32Array(MAX_RING);
  private readonly rCol = new Uint32Array(MAX_RING);
  private rNext = 0;

  private readonly sx = new Float32Array(MAX_STAR);
  private readonly sy = new Float32Array(MAX_STAR);
  private readonly sLife = new Float32Array(MAX_STAR);
  private sNext = 0;

  private freezeLeft = 0;
  private flashLeft = 0;
  /** vibration du téléphone, branchée par la scène */
  haptic: ((ms: number) => void) | null = null;
  private shakeLeft = 0;
  private kickLeft = 0;
  private trailAcc = 0;
  private seed = 0x1234567;
  /** Série de rebonds affichée près de la graine. */
  readonly streak = { n: 0, t0: -1e9 };
  /** Feuilles-ailes ouvertes jusqu'à ce temps (ms). */
  wingsUntil = -1e9;
  /** Expression « rebond » jusqu'à ce temps (ms). */
  bounceFaceUntil = -1e9;
  /** Nombre d'effets déclenchés (crochet de test). */
  fired = 0;
  /** bouffées déjà prises par arc pendant ce vol (note de la gamme) */
  private arcTaken = new Map<number, number>();

  constructor(
    private readonly audio: JuiceAudio,
    private readonly mushrooms: JuiceMushrooms,
  ) {}

  private rnd(): number {
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x >>> 0;
    return this.seed / 4294967296;
  }

  private n(k: number): number {
    return this.reduced ? Math.ceil(k / 2) : k;
  }

  // ---------- réserves ----------
  spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    lifeMs: number,
    sizePx: number,
    color: number,
    grav = 0,
    drag = 0,
  ): number {
    const i = this.pNext;
    this.pNext = (i + 1) % MAX_P;
    this.px[i] = x;
    this.py[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = lifeMs;
    this.max[i] = lifeMs;
    this.size[i] = sizePx;
    this.col[i] = color;
    this.grav[i] = grav;
    this.drag[i] = drag;
    this.suck[i] = 0;
    return i;
  }

  ring(x: number, y: number, r0Px: number, r1Px: number, lifeMs: number, color: number, widthPx: number): void {
    const i = this.rNext;
    this.rNext = (i + 1) % MAX_RING;
    this.rx[i] = x;
    this.ry[i] = y;
    this.r0[i] = r0Px;
    this.r1[i] = r1Px;
    this.rLife[i] = lifeMs;
    this.rMax[i] = lifeMs;
    this.rW[i] = widthPx;
    this.rCol[i] = color;
  }

  private star(x: number, y: number): void {
    const i = this.sNext;
    this.sNext = (i + 1) % MAX_STAR;
    this.sx[i] = x;
    this.sy[i] = y;
    this.sLife[i] = 500;
  }

  private burst(
    x: number,
    y: number,
    count: number,
    speed: number,
    color: number,
    sizePx: number,
    lifeMs: number,
    grav: number,
    dirX = 0,
    dirY = 1,
    spread = Math.PI,
  ): void {
    const base = Math.atan2(dirY, dirX);
    for (let k = 0; k < this.n(count); k++) {
      const a = base + (this.rnd() * 2 - 1) * spread;
      const s = speed * (0.5 + this.rnd() * 0.7);
      this.spawn(
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s,
        lifeMs * (0.7 + this.rnd() * 0.5),
        sizePx * (0.7 + this.rnd() * 0.6),
        color,
        grav,
        1.5,
      );
    }
  }

  // ---------- temps ----------
  /** Retire l'arrêt sur image en cours de `delta` ; rend le temps à donner à l'accumulateur. */
  consumeFreeze(delta: number): number {
    if (this.freezeLeft <= 0) return delta;
    const used = Math.min(this.freezeLeft, delta);
    this.freezeLeft -= used;
    return delta - used;
  }

  /** Opacité de l'éclair doré du rebond parfait (0 = rien). */
  flashAlpha(): number {
    if (this.flashLeft <= 0) return 0;
    const u = this.flashLeft / FLASH_MS;
    return (this.reduced ? 0.08 : 0.28) * u * u;
  }

  get frozen(): boolean {
    return this.freezeLeft > 0;
  }

  /** Décalage de secousse en px CSS. */
  shakeOffset(time: number): { x: number; y: number } {
    if (this.reduced) return { x: 0, y: 0 };
    // parfait : le monde est poussé vers le bas d'un coup, puis revient (amorti, sans aléa)
    const u = this.kickLeft / KICK_MS;
    const kick = u > 0 ? -KICK_PX * u * u : 0;
    if (this.shakeLeft <= 0) return { x: 0, y: kick };
    const k = (this.shakeLeft / SHAKE_MS) * 6;
    return { x: Math.sin(time * 0.11) * k, y: Math.cos(time * 0.137) * k + kick };
  }

  // ---------- événements ----------
  /** Effet d'un événement de simulation. */
  onSim(e: SimEvent, s: SeedAt, now: number): void {
    this.fired++;
    switch (e.t) {
      case 'flap':
        this.wingsUntil = now + 320;
        this.ring(s.x, s.y, 10, 46, 320, PAL.air, 4);
        this.burst(s.x, s.y, 6, 2.5, PAL.air, 4, 300, 0, 0, -1, 0.9);
        this.audio.play('flap');
        break;
      case 'dive':
        // livraison 3 : traînée qui remonte derrière la graine, anneau qui se resserre
        this.burst(s.x, s.y + 0.2, 10, 4, PAL.air, 4, 320, 0, 0, 1, 0.9);
        this.ring(s.x, s.y, 40, 12, 220, PAL.air, 4);
        this.audio.play('windGust');
        break;
      case 'perfectArmed':
        this.ring(s.x, s.y, 30, 14, 180, PAL.gold, 3);
        break;
      case 'bubble':
        this.burst(s.x, s.y, 12, 5, PAL.bubble, 6, 450, 3);
        this.ring(s.x, s.y, 20, 60, 300, PAL.bubble, 4);
        this.audio.play('bubble');
        break;
      case 'wind':
        this.burst(s.x, s.y, 8, 4, PAL.air, 4, 380, 0, 1, 0, 0.8);
        this.audio.play('windGust');
        break;
      case 'updraft':
        this.burst(s.x, s.y, 8, 4, PAL.air, 4, 380, 0, 0, 1, 0.8);
        this.audio.play('windGust');
        break;
      case 'crystal':
        // même retour qu'une bulle : la Grotte rappelle la règle du Pré (un battement rendu)
        this.burst(s.x, s.y + 0.3, 12, 5, PAL.bubble, 6, 450, 3);
        this.ring(s.x, s.y, 20, 60, 300, PAL.bubble, 4);
        this.audio.play('bubble');
        break;
      case 'vault':
        this.burst(s.x, s.y + 0.3, 10, 4, PAL.dust, 5, 420, 12, 0, -1, 1);
        if (!this.reduced) this.shakeLeft = Math.max(this.shakeLeft, 90);
        this.audio.play('vaultHit');
        break;
      case 'bounce': {
        const front = e.offset > 0;
        // chapeau écrasé : plus fort au parfait (jusqu'à 1,6 au lieu de 1,3)
        const sq = Math.min(1.3, e.speedOut / 16);
        this.mushrooms.squash(e.mushroomId, now, e.perfect ? Math.max(1.2, sq * 1.25) : sq);
        if (e.bloom) {
          this.mushrooms.bloom(e.mushroomId, now);
          this.burst(s.x, s.y - 0.2, 14, 6, 0xff9ec7, 6, 520, 9, 0, 1, 1);
        }
        this.bounceFaceUntil = now + 220;
        this.burst(s.x, s.y - 0.2, front ? 12 : 9, 6, PAL.spore, 5, 420, 9, front ? 1 : 0, 1, front ? 0.9 : 1.2);
        this.audio.play(front ? 'boingFront' : 'boing', { bounce: s.bounces - 1 });
        if (e.perfect) {
          this.ring(s.x, s.y - 0.3, 14, 70, 420, PAL.gold, 7);
          this.ring(s.x, s.y - 0.3, 8, 110, 520, PAL.dot, 4);
          this.star(s.x, s.y + 0.9);
          this.burst(s.x, s.y, 18, 9, PAL.gold, 6, 600, 6);
          this.flashLeft = FLASH_MS;
          if (!this.reduced) {
            this.freezeLeft = FREEZE_PERFECT_MS;
            this.kickLeft = KICK_MS;
            this.haptic?.(HAPTIC_MS);
          }
          this.audio.play('perfect', { bounce: s.bounces - 1, streak: e.streak });
        }
        if (s.bounces >= 2) {
          this.streak.n = s.bounces;
          this.streak.t0 = now;
        }
        if (s.bounces > 0 && s.bounces % 5 === 0) this.audio.play('streakChord', { streak: s.bounces });
        break;
      }
      case 'crash':
        this.crash(s.x, now);
        break;
      case 'door':
        this.burst(s.x, s.y, 20, 7, PAL.gold, 6, 700, 4);
        this.audio.play('door');
        break;
      case 'tapIgnored':
        break;
      case 'spore': {
        // ciel habité : bouffée (gamme qui monte dans un même arc) ou spore dorée
        if (e.kind) {
          this.ring(s.x, s.y, 12, 64, 420, PAL.gold, 6);
          this.burst(s.x, s.y, 16, 7, PAL.gold, 6, 560, 4);
          this.star(s.x, s.y + 0.6);
          this.audio.play('skyGold');
        } else {
          const n = this.arcTaken.get(e.arc) ?? 0;
          this.arcTaken.set(e.arc, n + 1);
          if (e.magnet) {
            // arc aimanté : la bouffée file vers la graine
            const i = this.spawn(e.x, e.y, 0, 0, 260, 9, PAL.gold);
            this.tx[i] = s.x + 0.6;
            this.ty[i] = s.y;
            this.suck[i] = 1;
          }
          this.burst(s.x, s.y, 5, 3, PAL.gold, 4, 300, 2);
          this.audio.play('skyPuff', { index: n });
        }
        break;
      }
      case 'thaw':
        // acte 2 Hiver : la glace éclate, le chapeau refleurit
        // M67 : le dégel doit se sentir (arrêt sur image, éclats de glace, double anneau blanc puis vert)
        if (!this.reduced) this.freezeLeft = Math.max(this.freezeLeft, 80);
        this.burst(s.x, s.y, 24, 8, 0xcfeeff, 6, 620, 4);
        this.burst(s.x, s.y, 10, 5, 0xffffff, 4, 420, 3);
        this.burst(s.x, s.y, 8, 4, 0xff9ec7, 5, 600, 2);
        this.ring(s.x, s.y, 10, 60, 300, 0xffffff, 7);
        this.ring(s.x, s.y, 12, 100, 520, 0x8fe07a, 6);
        this.audio.play('arcLock');
        break;
      case 'glide':
        // glace : petite gerbe de givre qui file vers l'avant (on glisse, on ne monte pas)
        this.burst(s.x, s.y, 6, 3, 0xe6f6ff, 4, 360, 2);
        break;
      case 'arcLock':
        // parfait sur le départ d'un arc : l'arc s'allume, son halo de ramassage grandit
        this.ring(s.x, s.y, 10, 70, 420, PAL.gold, 6);
        this.audio.play('arcLock');
        break;
      case 'arcDone':
        this.ring(s.x, s.y, 14, 110, 620, PAL.gold, 8);
        this.burst(s.x, s.y, 22, 8, PAL.gold, 6, 700, 4);
        this.star(s.x, s.y + 0.6);
        this.audio.play('arcDone');
        break;
      case 'dew':
        this.ring(s.x, s.y, 8, 40, 320, PAL.dew, 4);
        this.audio.play('dew');
        break;
      case 'dewSave':
        // la goutte éclate et garde la série
        this.ring(s.x, s.y - 0.2, 10, 80, 480, PAL.dew, 7);
        this.ring(s.x, s.y - 0.2, 6, 50, 360, PAL.air, 4);
        this.burst(s.x, s.y, 16, 7, PAL.dew, 6, 520, 8);
        this.audio.play('dewSave');
        break;
    }
  }

  /** Lâcher : poussière au pied du lance-pierre. */
  release(slingX: number, power: number): void {
    this.fired++;
    this.arcTaken.clear();
    this.burst(slingX, 0.15, 10, 2 + 3 * power, PAL.dust, 7, 450, -1, 0, 1, 1.3);
    this.audio.play('release');
  }

  crash(x: number, _now: number): void {
    this.fired++;
    for (let k = 0; k < this.n(12); k++) {
      const a = Math.PI * (0.1 + 0.8 * this.rnd());
      const s = 1.2 + this.rnd() * 2.2;
      this.spawn(
        x,
        0.3,
        Math.cos(a) * s,
        Math.sin(a) * s * 0.6,
        550 + this.rnd() * 250,
        12 + this.rnd() * 10,
        PAL.puff,
        -0.5,
        2.5,
      );
    }
    if (!this.reduced) this.shakeLeft = SHAKE_MS;
    this.audio.play('crash');
  }

  /** Nuage aspiré vers le champignon qui grossit (fusion ou adoption). */
  suckInto(fromX: number, toX: number, toY: number): void {
    for (let k = 0; k < this.n(10); k++) {
      const i = this.spawn(
        fromX + (this.rnd() - 0.5) * 1.2,
        0.4 + this.rnd() * 0.8,
        0,
        0,
        450,
        9 + this.rnd() * 6,
        PAL.puff,
      );
      this.tx[i] = toX;
      this.ty[i] = toY;
      this.suck[i] = 1;
    }
  }

  /** Spores qui sortent de terre à la plantation. */
  sproutBurst(x: number): void {
    this.burst(x, 0.1, 8, 3.5, PAL.spore, 4, 400, 6, 0, 1, 0.8);
  }

  // ---------- mise à jour ----------
  update(dtMs: number, trail: SeedAt | null): void {
    const dt = dtMs / 1000;
    this.freezeLeft = Math.max(0, this.freezeLeft);
    this.shakeLeft = Math.max(0, this.shakeLeft - dtMs);
    this.kickLeft = Math.max(0, this.kickLeft - dtMs);
    this.flashLeft = Math.max(0, this.flashLeft - dtMs);
    if (trail) {
      this.trailAcc += dtMs;
      const every = this.reduced ? 70 : 35;
      while (this.trailAcc >= every) {
        this.trailAcc -= every;
        this.spawn(
          trail.x - trail.vx * 0.02,
          trail.y - trail.vy * 0.02,
          (this.rnd() - 0.5) * 0.6,
          (this.rnd() - 0.5) * 0.6,
          420,
          3.5 + this.rnd() * 2.5,
          PAL.spore,
          -0.4,
        );
      }
    } else this.trailAcc = 0;
    for (let i = 0; i < MAX_P; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dtMs;
      if (this.suck[i]) {
        const k = 1 - Math.exp(-dt * 9);
        this.px[i] += (this.tx[i] - this.px[i]) * k;
        this.py[i] += (this.ty[i] - this.py[i]) * k;
        continue;
      }
      const d = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= d;
      this.vy[i] = this.vy[i] * d - this.grav[i] * dt;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
    }
    for (let i = 0; i < MAX_RING; i++) if (this.rLife[i] > 0) this.rLife[i] -= dtMs;
    for (let i = 0; i < MAX_STAR; i++) if (this.sLife[i] > 0) this.sLife[i] -= dtMs;
  }

  /** Arrête les effets persistants (changement de phase brutal). */
  clear(): void {
    this.life.fill(0);
    this.rLife.fill(0);
    this.sLife.fill(0);
    this.freezeLeft = 0;
    this.shakeLeft = 0;
    this.kickLeft = 0;
    this.flashLeft = 0;
  }

  draw(g: G, pxm: number): void {
    for (let i = 0; i < MAX_P; i++) {
      const l = this.life[i];
      if (l <= 0) continue;
      const u = l / this.max[i];
      const r = this.size[i] * pxm * (0.4 + 0.6 * u);
      if (this.col[i] === PAL.puff) {
        g.fillStyle(PAL.outline, 0.25 * u).fillCircle(this.px[i], -this.py[i], r + 2 * pxm);
      }
      g.fillStyle(this.col[i], Math.min(1, u * 1.6)).fillCircle(this.px[i], -this.py[i], r);
    }
    for (let i = 0; i < MAX_RING; i++) {
      const l = this.rLife[i];
      if (l <= 0) continue;
      const u = 1 - l / this.rMax[i];
      const r = (this.r0[i] + (this.r1[i] - this.r0[i]) * u) * pxm;
      g.lineStyle(this.rW[i] * pxm * (1 - u * 0.6), this.rCol[i], 1 - u).strokeCircle(this.rx[i], -this.ry[i], r);
    }
    for (let i = 0; i < MAX_STAR; i++) {
      const l = this.sLife[i];
      if (l <= 0) continue;
      const u = 1 - l / 500;
      const R = (14 + 10 * Math.sin(Math.min(1, u * 2) * Math.PI * 0.5)) * pxm;
      const y = -(this.sy[i] + u * 0.8);
      this.drawStar(g, this.sx[i], y, R, u * 2, 1 - u * u, pxm);
    }
  }

  private drawStar(g: G, x: number, y: number, R: number, rot: number, alpha: number, pxm: number): void {
    g.fillStyle(PAL.gold, alpha);
    g.lineStyle(3 * pxm, PAL.outline, alpha);
    g.beginPath();
    for (let k = 0; k <= 10; k++) {
      const a = rot - Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? R * 0.48 : R;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
    g.strokePath();
  }

  /** Nombre d'éléments actifs (crochet de test). */
  activeCount(): number {
    let n = 0;
    for (let i = 0; i < MAX_P; i++) if (this.life[i] > 0) n++;
    return n;
  }
}
