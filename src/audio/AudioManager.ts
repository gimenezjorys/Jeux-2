/**
 * Gestionnaire audio : moteur Web Audio pour les recettes synthétisées de `sounds.ts` et la musique de `music.ts`.
 * - `unlock()` au premier geste (contrainte des navigateurs) ; les sons demandés avant sont jetés.
 * - Bus effets et bus musique → maître → compresseur doux → limiteur → sortie ; la musique a sa réverbération
 *   (convolveur, réponse impulsionnelle de bruit décroissant, graine figée).
 * - 12 sons d'effets simultanés au plus ; un même son au plus une fois par fenêtre de 50 ms.
 * - Sons tenus (`HELD` : visée, souffle de vol) : une seule voix continue, hauteur et gain lissés.
 * - Musique planifiée par lookahead (minuterie 25 ms + horloge AudioContext) ; contexte suspendu quand l'onglet est
 *   caché, reprise sans rafale de notes en retard.
 * - Ne plante jamais : sans AudioContext (Node, navigateur sans Web Audio), tout devient sans effet.
 */
import { BEAT_S, BEATS_PER_BAR, type MusicMood, type MusicNote, midiHz, musicBar } from './music';
import {
  HELD,
  type HeldSpec,
  type NoiseSpec,
  SOUNDS,
  type SoundId,
  type SoundParams,
  type Synth,
  type ToneSpec,
} from './sounds';

const MAX_VOICES = 12;
const DEDUPE_S = 0.05;
/** Attaque minimale imposée à toute enveloppe (pas de clic). */
export const MIN_ATTACK = 0.004;
const TICK_MS = 25;
const LOOKAHEAD_S = 0.15;
/** Niveau de la musique relatif au volume réglé (mesuré hors ligne : musique ≈ −32 dB RMS, nettement sous les effets). */
export const MUSIC_TRIM = 0.3;
/** Part de réverbération sur la musique. */
const REVERB_WET = 0.32;
/** Constante de fondu entre intensités (s). */
const INTENSITY_TAU = 0.9;
const FADE_IN_S = 4;

/** Gains de crête par voix de musique (avant MUSIC_TRIM et volume). */
export const MUSIC_VOICE_GAIN: Readonly<Record<MusicNote['voice'], number>> = {
  pad: 0.03,
  bass: 0.09,
  lead: 0.09,
  sparkle: 0.045,
  shaker: 0.02,
};

export type AudioContextFactory = () => BaseAudioContext | null;

function defaultFactory(): AudioContext | null {
  const g = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

interface HeldVoice {
  spec: HeldSpec;
  params: SoundParams;
  env: GainNode;
  pitched: { frequency: AudioParam }[];
  sources: AudioScheduledSourceNode[];
}

export class AudioManager {
  private ctx: BaseAudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private layers: GainNode[] = [];
  private noiseBuf: AudioBuffer | null = null;
  private musicVol = 0.6;
  private sfxVol = 0.8;
  private mutedFlag = false;
  private readonly lastPlayed = new Map<SoundId, number>();
  private voiceEnds: number[] = [];
  private readonly held = new Map<SoundId, HeldVoice>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private music: { beat: number; at: number } | null = null;
  private intensity: 0 | 1 = 0;
  /** Jusqu'à quand la couche de vol reste audible après être redescendue (on continue de la jouer pendant le fondu). */
  private layerTail = 0;
  /** Vrai pour un rendu hors ligne (OfflineAudioContext, tests) : on planifie même contexte suspendu. */
  private offline = false;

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
      const ctx = this.ctx as AudioContext | null;
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function')
        void ctx.resume().catch(() => undefined);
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
    if (!ctx || !this.live() || !(id in SOUNDS)) return;
    try {
      const now = ctx.currentTime;
      const last = this.lastPlayed.get(id);
      if (last !== undefined && now - last < DEDUPE_S) return;
      this.voiceEnds = this.voiceEnds.filter((t) => t > now);
      if (this.voiceEnds.length >= MAX_VOICES) return;
      this.lastPlayed.set(id, now);
      this.voiceEnds.push(this.render(id, params, now + 0.005));
    } catch {
      // Un son raté ne doit jamais interrompre le jeu.
    }
  }

  /** Démarre un son tenu (visée, souffle de vol) ; s'il joue déjà, met ses paramètres à jour. */
  startLoop(id: SoundId, params: SoundParams = {}): void {
    if (this.held.has(id)) {
      this.setLoop(id, params);
      return;
    }
    const spec = HELD[id];
    const ctx = this.ctx;
    if (!spec || !ctx || !this.live() || !this.sfxBus || !this.noiseBuf) return;
    try {
      const t = ctx.currentTime;
      const p = { ...params };
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.setTargetAtTime(spec.gain(p), t, spec.attack / 3);
      env.connect(this.sfxBus);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = spec.lowpass;
      lp.Q.value = 0.5;
      lp.connect(env);
      const voice: HeldVoice = { spec, params: p, env, pitched: [], sources: [] };
      const f = spec.freq(p);
      if (spec.kind === 'tone') {
        for (const [type, mul, g] of [
          ['sine', 1, 1],
          ['triangle', 2, 0.18],
        ] as const) {
          const o = ctx.createOscillator();
          o.type = type;
          o.frequency.setValueAtTime(f * mul, t);
          const og = ctx.createGain();
          og.gain.value = g;
          o.connect(og);
          og.connect(lp);
          o.start(t);
          voice.pitched.push({ frequency: o.frequency });
          voice.sources.push(o);
        }
      } else {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = spec.q ?? 1;
        bp.frequency.setValueAtTime(f, t);
        src.connect(bp);
        bp.connect(lp);
        src.start(t);
        voice.pitched.push({ frequency: bp.frequency });
        voice.sources.push(src);
      }
      this.held.set(id, voice);
    } catch {
      // idem play()
    }
  }

  /** Change les paramètres d'un son tenu (ex. puissance du tirage) : hauteur et gain glissent en douceur. */
  setLoop(id: SoundId, params: SoundParams): void {
    const v = this.held.get(id);
    const ctx = this.ctx;
    if (!v || !ctx) return;
    v.params = { ...v.params, ...params };
    const t = ctx.currentTime;
    const f = v.spec.freq(v.params);
    v.pitched.forEach((p, k) => {
      const mul = v.spec.kind === 'tone' ? (k === 0 ? 1 : 2) : 1;
      p.frequency.setTargetAtTime(f * mul, t, v.spec.glide);
    });
    v.env.gain.setTargetAtTime(v.spec.gain(v.params), t, v.spec.glide);
  }

  stopLoop(id: SoundId): void {
    const v = this.held.get(id);
    this.held.delete(id);
    const ctx = this.ctx;
    if (!v || !ctx) return;
    try {
      const t = ctx.currentTime;
      v.env.gain.cancelScheduledValues(t);
      v.env.gain.setTargetAtTime(0, t, v.spec.release / 3);
      for (const s of v.sources) s.stop(t + v.spec.release * 3);
    } catch {
      // idem play()
    }
  }

  stopAllLoops(): void {
    for (const id of [...this.held.keys()]) this.stopLoop(id);
  }

  /** Lance la musique d'aventure (fondu d'entrée). Sans danger si répété. */
  startMusic(): void {
    if (!this.ctx) return;
    if (!this.music) {
      const t = this.ctx.currentTime + 0.1;
      this.music = { beat: 0, at: t };
      const fade = this.layers[0];
      if (fade) {
        fade.gain.setValueAtTime(0.0001, t);
        fade.gain.exponentialRampToValueAtTime(1, t + FADE_IN_S);
      }
    }
    this.ensureTimer();
  }

  stopMusic(): void {
    this.music = null;
    this.clearTimer();
  }

  /** Humeur de la musique (acte 2 : hiver) ; prise à la mesure suivante. */
  private mood: MusicMood = 'summer';
  setMusicMood(m: MusicMood): void {
    this.mood = m;
  }

  /** 0 : visée (nappe, basse, mélodie) ; 1 : vol (arpège clair et hochet en plus). Fondu doux. */
  setMusicIntensity(level: 0 | 1): void {
    const ctx = this.ctx;
    if (this.intensity === 1 && level === 0 && ctx) this.layerTail = ctx.currentTime + 3 * INTENSITY_TAU;
    this.intensity = level;
    const layer = this.layers[1];
    if (ctx && layer) layer.gain.setTargetAtTime(level ? 1 : 0.0001, ctx.currentTime, INTENSITY_TAU);
  }

  /** Planifie la musique jusqu'à l'instant `until` (horloge du contexte). Utilisé par la minuterie et en hors ligne. */
  scheduleMusic(until: number): void {
    const ctx = this.ctx;
    const m = this.music;
    if (!ctx || !m) return;
    // En retard (onglet caché, minuterie bridée) : on se recale au lieu de jouer une rafale de notes.
    if (m.at < ctx.currentTime) {
      const skip = Math.ceil((ctx.currentTime - m.at) / BEAT_S);
      m.beat += skip;
      m.at += skip * BEAT_S;
    }
    const audible = !this.mutedFlag && this.musicVol > 0;
    while (m.at < until) {
      const bar = Math.floor(m.beat / BEATS_PER_BAR);
      const beatInBar = m.beat % BEATS_PER_BAR;
      const barStart = m.at - beatInBar * BEAT_S;
      if (audible) {
        for (const n of musicBar(bar, this.mood)) {
          if (Math.floor(n.beat) !== beatInBar) continue;
          if (n.layer === 1 && this.intensity === 0 && m.at > this.layerTail) continue;
          this.renderNote(n, barStart + n.beat * BEAT_S);
        }
      }
      m.beat++;
      m.at += BEAT_S;
    }
  }

  /**
   * Pour les tests et mesures : prépare ce gestionnaire sur un contexte hors ligne (aucune minuterie).
   * La musique et les sons se planifient alors à la main (`scheduleMusic`, `play`).
   */
  initOffline(): void {
    this.offline = true;
    this.init();
  }

  // --- interne ---

  private live(): boolean {
    return this.offline || this.ctx?.state === 'running';
  }

  private init(): void {
    const ctx = this.factory();
    if (!ctx) return;
    // Limiteur final (crêtes) après un compresseur doux.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;
    limiter.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;
    comp.connect(limiter);
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    const sfx = ctx.createGain();
    sfx.connect(master);
    const music = ctx.createGain();
    music.connect(master);
    // Réverbération de la musique.
    const verb = ctx.createConvolver();
    verb.buffer = impulse(ctx, 2.4);
    const verbLp = ctx.createBiquadFilter();
    verbLp.type = 'lowpass';
    verbLp.frequency.value = 3500;
    const wet = ctx.createGain();
    wet.gain.value = REVERB_WET;
    music.connect(verb);
    verb.connect(verbLp);
    verbLp.connect(wet);
    wet.connect(master);
    // Couches : 0 = fondu d'entrée de toute la musique ; 1 = couche de vol, dans la couche 0.
    const base = ctx.createGain();
    base.connect(music);
    const flight = ctx.createGain();
    flight.gain.value = 0.0001;
    flight.connect(base);
    this.ctx = ctx;
    this.sfxBus = sfx;
    this.musicBus = music;
    this.layers = [base, flight];
    this.noiseBuf = noise(ctx);
    this.applyGains();
    const doc = (globalThis as { document?: Document }).document;
    if (!this.offline && doc && typeof doc.addEventListener === 'function') {
      doc.addEventListener('visibilitychange', () => this.onVisibility(doc));
    }
  }

  private onVisibility(doc: Document): void {
    const ctx = this.ctx as AudioContext | null;
    if (!ctx || typeof ctx.suspend !== 'function') return;
    try {
      if (doc.visibilityState === 'hidden') {
        if (ctx.state === 'running') void ctx.suspend().catch(() => undefined);
      } else if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    } catch {
      // rien
    }
  }

  private applyGains(): void {
    if (!this.ctx || !this.sfxBus || !this.musicBus) return;
    const t = this.ctx.currentTime;
    const m = this.mutedFlag ? 0 : 1;
    this.sfxBus.gain.setTargetAtTime(this.sfxVol * m, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.musicVol * MUSIC_TRIM * m, t, 0.05);
  }

  /** Enveloppe attaque linéaire → tenue → déclin exponentiel. */
  private env(start: number, attack: number, hold: number, release: number, peak: number, dest: AudioNode): GainNode {
    const ctx = this.ctx as BaseAudioContext;
    const g = ctx.createGain();
    const a = Math.max(MIN_ATTACK, attack);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), start + a);
    if (hold > a) g.gain.setValueAtTime(Math.max(0.0002, peak), start + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(hold, a) + release);
    g.connect(dest);
    return g;
  }

  private osc(
    type: OscillatorType,
    freq: number,
    start: number,
    stop: number,
    dest: AudioNode,
    detune = 0,
  ): OscillatorNode {
    const ctx = this.ctx as BaseAudioContext;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (detune) o.detune.setValueAtTime(detune, start);
    o.connect(dest);
    o.start(start);
    o.stop(stop);
    return o;
  }

  private lowpass(freq: number, dest: AudioNode): BiquadFilterNode {
    const ctx = this.ctx as BaseAudioContext;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    f.Q.value = 0.5;
    f.connect(dest);
    return f;
  }

  /** Une note de musique. */
  private renderNote(n: MusicNote, at: number): void {
    const ctx = this.ctx;
    const dest = this.layers[n.layer];
    if (!ctx || !dest) return;
    const f = midiHz(n.midi);
    const peak = MUSIC_VOICE_GAIN[n.voice] * n.vel;
    const dur = n.dur * BEAT_S;
    switch (n.voice) {
      case 'pad': {
        // Deux triangles désaccordés (±7 cents) + sinus à l'octave basse, passe-bas 1,2 kHz, attaque lente.
        const release = 1.4;
        const e = this.env(at, 0.9, dur, release, peak, dest);
        const lp = this.lowpass(1200, e);
        const stop = at + dur + release + 0.05;
        this.osc('triangle', f, at, stop, lp, -7);
        this.osc('triangle', f, at, stop, lp, 7);
        const sub = ctx.createGain();
        sub.gain.value = 0.5;
        sub.connect(lp);
        this.osc('sine', f / 2, at, stop, sub);
        break;
      }
      case 'bass': {
        // Sinus rond + triangle filtré à 500 Hz.
        const e = this.env(at, 0.015, dur * 0.6, dur * 0.6 + 0.15, peak, dest);
        const stop = at + dur * 1.2 + 0.25;
        this.osc('sine', f, at, stop, e);
        const tg = ctx.createGain();
        tg.gain.value = 0.35;
        tg.connect(this.lowpass(500, e));
        this.osc('triangle', f, at, stop, tg);
        break;
      }
      case 'lead': {
        // Kalimba : sinus en FM légère (rapport 3, indice qui retombe en 120 ms), attaque 8 ms, déclin ~0,9 s.
        const decay = Math.min(1.6, Math.max(0.7, dur + 0.4));
        const e = this.env(at, 0.008, 0, decay, peak, dest);
        const stop = at + decay + 0.05;
        const car = this.osc('sine', f, at, stop, e);
        const idx = ctx.createGain();
        idx.gain.setValueAtTime(f * 0.9, at);
        idx.gain.exponentialRampToValueAtTime(f * 0.02, at + 0.12);
        idx.connect(car.frequency);
        this.osc('sine', f * 3, at, stop, idx);
        break;
      }
      case 'sparkle': {
        // Petite cloche douce : sinus + octave discrète, attaque 8 ms, déclin court.
        const e = this.env(at, 0.008, 0, 0.45, peak, dest);
        this.osc('sine', f, at, at + 0.5, e);
        const og = ctx.createGain();
        og.gain.value = 0.15;
        og.connect(e);
        this.osc('sine', f * 2, at, at + 0.5, og);
        break;
      }
      case 'shaker': {
        if (!this.noiseBuf) return;
        const e = this.env(at, 0.006, 0, 0.06, peak, dest);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 5200;
        bp.Q.value = 0.9;
        bp.connect(e);
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.connect(bp);
        src.start(at, (at * 0.37) % 0.9);
        src.stop(at + 0.1);
        break;
      }
    }
  }

  /** Exécute la recette à l'instant `at` ; rend l'instant de fin. */
  private render(id: SoundId, params: SoundParams, at: number): number {
    const ctx = this.ctx;
    const bus = this.sfxBus;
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
        const attack = Math.min(Math.max(MIN_ATTACK, s.attack ?? 0.005), s.dur * 0.5);
        let dest: AudioNode = this.env(start, attack, 0, s.dur - attack, s.gain * volume, out(s.pan ?? params.pan));
        // Onde carrée ou dent de scie : toujours un passe-bas (2,5 kHz au plus).
        const harsh = osc.type === 'square' || osc.type === 'sawtooth';
        const lpHz = harsh ? Math.min(s.lowpass ?? 1800, 2500) : (s.lowpass ?? 0);
        if (lpHz) dest = this.lowpass(lpHz, dest);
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
        const attack = Math.min(Math.max(MIN_ATTACK, s.attack ?? 0.005), s.dur * 0.5);
        bp.connect(this.env(start, attack, 0, s.dur - attack, s.gain * volume, out(s.pan ?? params.pan)));
        src.start(start, (start * 0.37) % 0.9);
        src.stop(stop);
      },
    };
    SOUNDS[id](synth, params);
    return end;
  }

  private ensureTimer(): void {
    if (this.timer !== null || this.offline) return;
    const loop = () => {
      this.timer = setTimeout(loop, TICK_MS);
      if (this.ctx?.state !== 'running') return;
      try {
        this.scheduleMusic(this.ctx.currentTime + LOOKAHEAD_S);
      } catch {
        // idem play()
      }
    };
    this.timer = setTimeout(loop, 0);
  }

  private clearTimer(): void {
    if (this.timer === null) return;
    clearTimeout(this.timer);
    this.timer = null;
  }
}

/** Bruit blanc fixe (graine figée : le son ne dépend pas de Math.random). */
function noise(ctx: BaseAudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let x = 0x9e3779b9;
  for (let i = 0; i < len; i++) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    data[i] = ((x >>> 0) / 0xffffffff) * 2 - 1;
  }
  return buf;
}

/** Réponse impulsionnelle stéréo : bruit qui décroît en (1 − t/T)³, graine figée. */
function impulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  let x = 0x2545f491;
  for (let c = 0; c < 2; c++) {
    const data = buf.getChannelData(c);
    for (let i = 0; i < len; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      const env = (1 - i / len) ** 3;
      data[i] = (((x >>> 0) / 0xffffffff) * 2 - 1) * env * 0.5;
    }
  }
  return buf;
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

/** Instance partagée du jeu. */
export const audio = new AudioManager();
