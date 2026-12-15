/**
 * Gestionnaire audio : moteur Web Audio pour les recettes synthétisées de `sounds.ts`.
 * - `unlock()` au premier geste (contrainte des navigateurs) ; les sons demandés avant sont jetés.
 * - Deux bus (musique/ambiance, effets) → maître → compresseur doux (pas d'écrêtage) → sortie.
 * - 12 sons d'effets simultanés au plus ; un même son au plus une fois par fenêtre de 50 ms.
 * - Ne plante jamais : sans AudioContext (Node, navigateur sans Web Audio), tout devient sans effet.
 */
import {
  LOOP_PERIOD,
  type NoiseSpec,
  SOUNDS,
  type SoundId,
  type SoundParams,
  type Synth,
  type ToneSpec,
} from './sounds';

const MAX_VOICES = 12;
const DEDUPE_S = 0.05;
const LOOKAHEAD_S = 0.25;
const TICK_MS = 60;
/** Sons routés sur le bus musique. */
const MUSIC_BUS: ReadonlySet<SoundId> = new Set<SoundId>(['ambienceMeadow']);

export type AudioContextFactory = () => AudioContext | null;

function defaultFactory(): AudioContext | null {
  const g = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

interface Loop {
  params: SoundParams;
  next: number;
  index: number;
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private musicVol = 0.6;
  private sfxVol = 0.8;
  private mutedFlag = false;
  private readonly lastPlayed = new Map<SoundId, number>();
  private voiceEnds: number[] = [];
  private readonly loops = new Map<SoundId, Loop>();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly factory: AudioContextFactory = defaultFactory) {}

  /** Vrai une fois le contexte créé et démarré. */
  get unlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  get muted(): boolean {
    return this.mutedFlag;
  }

  /** À appeler dans le gestionnaire du premier geste (pointerdown, keydown). Sans danger si répété. */
  unlock(): void {
    try {
      if (!this.ctx) this.init();
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
    }
  }

  /** Volumes 0..1. */
  setVolumes(music: number, sfx: number): void {
    this.musicVol = clamp01(music);
    this.sfxVol = clamp01(sfx);
    this.applyGains();
  }

  setMuted(muted: boolean): void {
    this.mutedFlag = muted;
    this.applyGains();
  }

  toggleMute(): boolean {
    this.setMuted(!this.mutedFlag);
    return this.mutedFlag;
  }

  /** Joue un son ponctuel. Sans effet tant que le son n'est pas déverrouillé. */
  play(id: SoundId, params: SoundParams = {}): void {
    const ctx = this.ctx;
    if (ctx?.state !== 'running' || !(id in SOUNDS)) return;
    try {
      const now = ctx.currentTime;
      const last = this.lastPlayed.get(id);
      if (last !== undefined && now - last < DEDUPE_S) return;
      const music = MUSIC_BUS.has(id);
      if (!music) {
        this.voiceEnds = this.voiceEnds.filter((t) => t > now);
        if (this.voiceEnds.length >= MAX_VOICES) return;
      }
      this.lastPlayed.set(id, now);
      const end = this.render(id, params, now + 0.005, music);
      if (!music) this.voiceEnds.push(end);
    } catch {
      // Un son raté ne doit jamais interrompre le jeu.
    }
  }

  /** Démarre un son en boucle (grincement de tirage, souffle de vol, ambiance du pré). */
  startLoop(id: SoundId, params: SoundParams = {}): void {
    if (LOOP_PERIOD[id] === undefined) return;
    const now = this.ctx?.currentTime ?? 0;
    const existing = this.loops.get(id);
    if (existing) {
      existing.params = { ...params };
      return;
    }
    this.loops.set(id, { params: { ...params }, next: now, index: 0 });
    this.ensureTimer();
  }

  /** Change les paramètres d'une boucle en cours (ex. puissance du tirage). */
  setLoop(id: SoundId, params: SoundParams): void {
    const loop = this.loops.get(id);
    if (loop) loop.params = { ...loop.params, ...params };
  }

  stopLoop(id: SoundId): void {
    this.loops.delete(id);
    if (this.loops.size === 0) this.clearTimer();
  }

  stopAllLoops(): void {
    this.loops.clear();
    this.clearTimer();
  }

  // --- interne ---

  private init(): void {
    const ctx = this.factory();
    if (!ctx) return;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;
    comp.connect(ctx.destination);
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    const sfx = ctx.createGain();
    sfx.connect(master);
    const music = ctx.createGain();
    music.connect(master);
    const len = Math.floor(ctx.sampleRate);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Bruit blanc fixe (graine figée : le son ne dépend pas de Math.random).
    let x = 0x9e3779b9;
    for (let i = 0; i < len; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      data[i] = ((x >>> 0) / 0xffffffff) * 2 - 1;
    }
    this.ctx = ctx;
    this.sfxBus = sfx;
    this.musicBus = music;
    this.noiseBuf = buf;
    this.applyGains();
  }

  private applyGains(): void {
    if (!this.ctx || !this.sfxBus || !this.musicBus) return;
    const t = this.ctx.currentTime;
    const m = this.mutedFlag ? 0 : 1;
    this.sfxBus.gain.setTargetAtTime(this.sfxVol * m, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.musicVol * m, t, 0.05);
  }

  /** Exécute la recette à l'instant `at` ; rend l'instant de fin. */
  private render(id: SoundId, params: SoundParams, at: number, music: boolean): number {
    const ctx = this.ctx;
    const bus = music ? this.musicBus : this.sfxBus;
    if (!ctx || !bus) return at;
    let end = at;
    const volume = clamp01(params.volume ?? 1);
    const out = (pan: number | undefined): AudioNode => {
      if (!pan || typeof ctx.createStereoPanner !== 'function') return bus;
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(bus);
      return p;
    };
    const envelope = (start: number, dur: number, gain: number, attack: number, dest: AudioNode): GainNode => {
      const g = ctx.createGain();
      const peak = Math.max(0.0002, gain * volume);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + Math.min(attack, dur * 0.5));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      g.connect(dest);
      return g;
    };
    const synth: Synth = {
      tone: (s: ToneSpec) => {
        const start = at + (s.delay ?? 0);
        const stop = start + s.dur + 0.02;
        end = Math.max(end, stop);
        const osc = ctx.createOscillator();
        osc.type = s.wave ?? 'sine';
        const [first, ...rest] = s.freqs;
        osc.frequency.setValueAtTime(first[1], start);
        for (const [t, f] of rest) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f), start + t);
        let dest: AudioNode = envelope(start, s.dur, s.gain, s.attack ?? 0.005, out(s.pan ?? params.pan));
        if (s.lowpass) {
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = s.lowpass;
          lp.connect(dest);
          dest = lp;
        }
        osc.connect(dest);
        if (s.vibrato) {
          const lfo = ctx.createOscillator();
          lfo.frequency.value = s.vibrato.rate;
          const depth = ctx.createGain();
          depth.gain.setValueAtTime(s.vibrato.depth, start);
          depth.gain.exponentialRampToValueAtTime(0.01, start + s.dur);
          lfo.connect(depth);
          depth.connect(osc.frequency);
          lfo.start(start);
          lfo.stop(stop);
        }
        osc.start(start);
        osc.stop(stop);
      },
      noise: (s: NoiseSpec) => {
        if (!this.noiseBuf) return;
        const start = at + (s.delay ?? 0);
        const stop = start + s.dur + 0.02;
        end = Math.max(end, stop);
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = s.q ?? 1;
        bp.frequency.setValueAtTime(s.band[0], start);
        bp.frequency.exponentialRampToValueAtTime(Math.max(20, s.band[1]), start + s.dur);
        src.connect(bp);
        bp.connect(envelope(start, s.dur, s.gain, s.attack ?? 0.005, out(s.pan ?? params.pan)));
        src.start(start, (start * 0.37) % 0.9);
        src.stop(stop);
      },
    };
    SOUNDS[id](synth, params);
    return end;
  }

  private ensureTimer(): void {
    if (this.timer !== null) return;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  private clearTimer(): void {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  private tick(): void {
    const ctx = this.ctx;
    if (ctx?.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      for (const [id, loop] of this.loops) {
        const period = LOOP_PERIOD[id] ?? 1;
        if (loop.next < now) loop.next = now + 0.01;
        while (loop.next < now + LOOKAHEAD_S) {
          this.render(id, { ...loop.params, index: loop.index }, loop.next, MUSIC_BUS.has(id));
          loop.index++;
          loop.next += period;
        }
      }
    } catch {
      // idem play()
    }
  }
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

/** Instance partagée du jeu. */
export const audio = new AudioManager();
