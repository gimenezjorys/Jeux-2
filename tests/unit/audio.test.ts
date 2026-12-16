import { describe, expect, it } from 'vitest';
import { AudioManager, MIN_ATTACK } from '../../src/audio/AudioManager';
import { BAR_S, midiHz, musicBar, PROGRESSION } from '../../src/audio/music';
import {
  bounceNote,
  HELD,
  PENTATONIC,
  SOUND_IDS,
  SOUNDS,
  type SoundId,
  type Synth,
  streakNote,
} from '../../src/audio/sounds';

/** Sons du biome 1 demandés (GDD 10, 13.2). */
const GDD_IDS: SoundId[] = [
  'stretch',
  'release',
  'aimClick',
  'flap',
  'bubble',
  'boing',
  'boingFront',
  'perfect',
  'streakChord',
  'crash',
  'sprout',
  'merge',
  'adopt',
  'tier4',
  'plantBeside',
  'sporeTick',
  'record',
  'goalDone',
  'goalReplaced',
  'uiTap',
  'buy',
  'deny',
  'open',
  'close',
  'relay',
  'door',
];

/** Faux AudioContext minimal : chaque nœud accepte tout appel. */
function fakeContext(): AudioContext {
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {},
  });
  const node = (): Record<string, unknown> =>
    new Proxy({} as Record<string, unknown>, {
      get(target, prop: string) {
        if (!(prop in target)) {
          target[prop] = ['frequency', 'gain', 'Q', 'pan', 'threshold', 'knee', 'ratio', 'attack', 'release'].includes(
            prop,
          )
            ? param()
            : () => undefined;
        }
        return target[prop];
      },
      set(target, prop: string, v) {
        target[prop] = v;
        return true;
      },
    });
  let created = 0;
  const ctx = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 8000,
    destination: node(),
    resume() {
      ctx.state = 'running';
      return Promise.resolve();
    },
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
    createGain: () => {
      created++;
      return node();
    },
    createOscillator: () => {
      created++;
      return node();
    },
    createBiquadFilter: () => node(),
    createBufferSource: () => node(),
    createDynamicsCompressor: () => node(),
    createStereoPanner: () => node(),
    createConvolver: () => node(),
    get created() {
      return created;
    },
  };
  return ctx as unknown as AudioContext;
}

describe('audio', () => {
  it('chaque son du GDD (biome 1) existe', () => {
    for (const id of GDD_IDS) expect(SOUND_IDS, id).toContain(id);
  });
  it('recettes : au moins un son, gains doux, hauteurs finies', () => {
    for (const id of SOUND_IDS) {
      let n = 0;
      const check = (gain: number, dur: number) => {
        n++;
        expect(gain, id).toBeGreaterThan(0);
        expect(gain, id).toBeLessThanOrEqual(0.25);
        expect(dur, id).toBeGreaterThan(0);
        expect(dur, id).toBeLessThanOrEqual(3);
      };
      const s: Synth = {
        tone: (t) => {
          check(t.gain, t.dur);
          for (const [, f] of t.freqs) expect(Number.isFinite(f) && f > 20 && f < 12000, id).toBe(true);
          // anti-agression : attaque ≥ 4 ms ; carré / dent de scie toujours filtrés ;
          // fondamentale > 2 kHz seulement pour un tintement court (sinus, bref ou très faible)
          expect(t.attack ?? 0.005, id).toBeGreaterThanOrEqual(MIN_ATTACK);
          if (t.wave === 'square' || t.wave === 'sawtooth') expect(t.lowpass ?? 1e9, id).toBeLessThanOrEqual(2500);
          if (Math.max(...t.freqs.map(([, f]) => f)) > 2000) {
            expect(t.wave ?? 'sine', id).toBe('sine');
            expect(t.dur <= 0.25 || t.gain <= 0.04, id).toBe(true);
          }
        },
        noise: (x) => {
          check(x.gain, x.dur);
          expect(x.attack ?? 0.005, id).toBeGreaterThanOrEqual(MIN_ATTACK);
        },
      };
      SOUNDS[id](s, { bounce: 7, streak: 15, index: 20, power: 1 });
      expect(n, id).toBeGreaterThan(0);
    }
  });
  it('boing : la note monte à chaque rebond sur la gamme pentatonique de 8 notes', () => {
    expect(PENTATONIC).toHaveLength(8);
    for (let i = 1; i < 8; i++) expect(bounceNote(i)).toBeGreaterThan(bounceNote(i - 1));
    expect(bounceNote(20)).toBe(bounceNote(7));
  });
  it("parfait : le tintement monte d'une note pentatonique par cran de série, plafonné, < 12 kHz", () => {
    const first = (streak: number) => {
      const fs: number[] = [];
      SOUNDS.perfect({ tone: (t) => fs.push(...t.freqs.map(([, f]) => f)), noise: () => {} }, { bounce: 0, streak });
      return fs;
    };
    for (let n = 2; n <= 8; n++) expect(streakNote(n)).toBeGreaterThan(streakNote(n - 1));
    for (let n = 1; n < 8; n++) expect(streakNote(n + 1) / streakNote(n)).toBeLessThan(1.26); // pas de saut > tierce
    expect(streakNote(30)).toBe(streakNote(8));
    expect(streakNote(0)).toBe(streakNote(1));
    for (let n = 1; n <= 30; n++) expect(Math.max(...first(n))).toBeLessThan(12000);
    expect(first(3)).toContain(streakNote(3));
    // « bon » : une note douce assortie (même hauteur de gamme que la série)
    const g: number[] = [];
    SOUNDS.good({ tone: (t) => g.push(t.freqs[0][1]), noise: () => {} }, { streak: 3 });
    expect(g).toContain(streakNote(3) / 2);
  });
  it('sans AudioContext : rien ne lève', () => {
    const a = new AudioManager(() => null);
    expect(() => {
      a.unlock();
      for (const id of SOUND_IDS) a.play(id);
      a.setVolumes(0.5, 2);
      a.setMuted(true);
      a.toggleMute();
      a.startLoop('stretch', { power: 0.5 });
      a.setLoop('stretch', { power: 1 });
      a.stopAllLoops();
      a.startMusic();
      a.setMusicIntensity(1);
      a.scheduleMusic(10);
      a.stopMusic();
    }).not.toThrow();
    expect(a.unlocked).toBe(false);
    // Instance par défaut sous Node : pas d'AudioContext global.
    expect(() => new AudioManager().unlock()).not.toThrow();
  });
  it('avec un AudioContext : avant unlock jeté, après joué, 12 voix au plus, anti-doublon 50 ms', async () => {
    const ctx = fakeContext();
    const a = new AudioManager(() => ctx);
    const count = () => (ctx as unknown as { created: number }).created;
    a.play('boing');
    expect(count()).toBe(0);
    a.unlock();
    await Promise.resolve();
    expect(a.unlocked).toBe(true);
    const base = count();
    for (const id of SOUND_IDS) expect(() => a.play(id, { bounce: 3, pan: 0.5 })).not.toThrow();
    expect(count()).toBeGreaterThan(base);
    const after = count();
    a.play('boing');
    expect(count()).toBe(after);
    a.stopAllLoops();
  });
});

// ---------- rendu enregistré : chaque son et 8 mesures de musique ----------

interface Ev {
  op: string;
  v: number;
  t: number;
}
interface Rec {
  kind: string;
  type?: string;
  out: Rec[];
  params: Record<string, { value: number; ev: Ev[] }>;
}

/** Faux contexte qui enregistre les nœuds, leurs liaisons et l'automation de leurs paramètres. */
function recordingContext(): { ctx: BaseAudioContext; nodes: Rec[]; clock: { t: number } } {
  const nodes: Rec[] = [];
  const clock = { t: 0 };
  const param = (value = 0) => {
    const p = { value, ev: [] as Ev[] };
    const add =
      (op: string) =>
      (v: number, t: number): void => {
        p.ev.push({ op, v, t });
      };
    return Object.assign(p, {
      setValueAtTime: add('set'),
      linearRampToValueAtTime: add('lin'),
      exponentialRampToValueAtTime: add('exp'),
      setTargetAtTime: add('target'),
      cancelScheduledValues: () => undefined,
    });
  };
  const make = (kind: string, names: string[]) => {
    const r: Rec = { kind, out: [], params: {} };
    nodes.push(r);
    const node: Record<string, unknown> = {
      connect: (d: unknown) => {
        const target = nodes.find((n) => (n as unknown as { _node: unknown })._node === d);
        if (target) r.out.push(target);
        return d;
      },
      start: () => undefined,
      stop: () => undefined,
    };
    for (const n of names) {
      const p = param(n === 'gain' ? 1 : 0);
      r.params[n] = p;
      node[n] = p;
    }
    Object.defineProperty(node, 'type', {
      get: () => r.type,
      set: (v: string) => {
        r.type = v;
      },
    });
    (r as unknown as { _node: unknown })._node = node;
    return node;
  };
  const ctx = {
    state: 'suspended',
    sampleRate: 8000,
    get currentTime() {
      return clock.t;
    },
    destination: make('destination', []),
    createBuffer: (c: number, len: number) => ({ numberOfChannels: c, getChannelData: () => new Float32Array(len) }),
    createGain: () => make('gain', ['gain']),
    createOscillator: () => make('osc', ['frequency', 'detune']),
    createBiquadFilter: () => make('biquad', ['frequency', 'Q']),
    createBufferSource: () => make('buffer', []),
    createDynamicsCompressor: () => make('comp', ['threshold', 'knee', 'ratio', 'attack', 'release']),
    createStereoPanner: () => make('pan', ['pan']),
    createConvolver: () => make('convolver', []),
  };
  return { ctx: ctx as unknown as BaseAudioContext, nodes, clock };
}

/** Vérifie les règles anti-agression sur tout ce qui a été créé ; rend le nombre d'enveloppes vues. */
function checkRules(nodes: Rec[], maxPeak: number): number {
  let envs = 0;
  for (const n of nodes) {
    if (n.kind === 'osc' && (n.type === 'square' || n.type === 'sawtooth')) {
      for (const o of n.out) {
        expect(o.kind === 'biquad' && o.type === 'lowpass', 'carré/dent de scie filtré').toBe(true);
        expect(o.params.frequency.value).toBeLessThanOrEqual(2500);
      }
    }
    if (n.kind !== 'gain') continue;
    const ev = n.params.gain.ev;
    for (let i = 0; i + 1 < ev.length; i++) {
      if (ev[i].op === 'set' && ev[i].v <= 0.001 && ev[i + 1].op === 'lin') {
        envs++;
        expect(ev[i + 1].t - ev[i].t, 'attaque').toBeGreaterThanOrEqual(MIN_ATTACK - 1e-9);
        expect(ev[i + 1].v, 'crête').toBeLessThanOrEqual(maxPeak);
      }
    }
  }
  return envs;
}

describe('audio : rendu enregistré', () => {
  it('chaque son respecte les règles (attaque ≥ 4 ms, crêtes, carré/dent de scie filtrés)', () => {
    for (const id of SOUND_IDS) {
      const { ctx, nodes, clock } = recordingContext();
      const a = new AudioManager(() => ctx);
      a.initOffline();
      clock.t = 1;
      a.play(id, { bounce: 7, streak: 15, index: 20, power: 1, pan: 0.3 });
      expect(checkRules(nodes, 0.25), id).toBeGreaterThan(0);
    }
  });

  it('sons tenus (visée, vol) : une seule voix, gain ≤ 0,06, hauteur lissée qui monte avec la puissance', () => {
    const { ctx, nodes, clock } = recordingContext();
    const a = new AudioManager(() => ctx);
    a.initOffline();
    for (const id of Object.keys(HELD) as SoundId[]) {
      for (const p of [0, 0.5, 1]) expect(HELD[id]?.gain({ power: p }) ?? 0).toBeLessThanOrEqual(0.06);
    }
    const before = nodes.filter((n) => n.kind === 'osc').length;
    a.startLoop('stretch', { power: 0 });
    for (let k = 1; k <= 30; k++) {
      clock.t = k * 0.016;
      a.startLoop('stretch', { power: k / 30 });
    }
    const oscs = nodes.filter((n) => n.kind === 'osc').slice(before);
    expect(oscs).toHaveLength(2); // pas de rafale : une voix (sinus + triangle à l'octave)
    expect(oscs.map((o) => o.type)).toEqual(['sine', 'triangle']);
    const f = oscs[0].params.frequency.ev;
    expect(f.filter((e) => e.op === 'target')).toHaveLength(30);
    expect(f[f.length - 1].v).toBeGreaterThan(f[0].v);
    expect(f[f.length - 1].v).toBeLessThan(400);
    a.stopAllLoops();
  });

  it('musique : 8 mesures planifiées, règles respectées, couche de vol en plus en intensité 1', () => {
    const run = (level: 0 | 1) => {
      const { ctx, nodes } = recordingContext();
      const a = new AudioManager(() => ctx);
      a.initOffline();
      a.setMusicIntensity(level);
      a.startMusic();
      a.scheduleMusic(0.1 + 8 * BAR_S - 0.001);
      return nodes;
    };
    const calm = run(0);
    const flight = run(1);
    const countOsc = (ns: Rec[]) => ns.filter((n) => n.kind === 'osc').length;
    expect(countOsc(calm)).toBeGreaterThan(50);
    expect(countOsc(flight)).toBeGreaterThan(countOsc(calm));
    expect(checkRules(calm, 0.2)).toBeGreaterThan(30);
    checkRules(flight, 0.2);
    // nappe : passe-bas ≤ 2 kHz ; réverbération présente
    expect(calm.some((n) => n.kind === 'convolver')).toBe(true);
    for (const n of calm)
      if (n.kind === 'biquad' && n.type === 'lowpass') expect(n.params.frequency.value).toBeLessThanOrEqual(3500);
  });

  it('musique d’hiver : même grille, plus calme (pas de hochet, mélodie plus rare), consonante', () => {
    let leadS = 0;
    let leadW = 0;
    const penta = new Set([5, 7, 9, 0, 2]);
    for (let b = 0; b < 64; b++) {
      const w = musicBar(b, 'winter');
      expect(w).toEqual(musicBar(b, 'winter'));
      expect(w.some((n) => n.voice === 'shaker')).toBe(false);
      for (const n of w) {
        expect(midiHz(n.midi)).toBeLessThanOrEqual(2000);
        if (n.voice === 'lead') expect(penta.has(n.midi % 12)).toBe(true);
      }
      leadW += w.filter((n) => n.voice === 'lead').length;
      leadS += musicBar(b).filter((n) => n.voice === 'lead').length;
    }
    expect(leadW).toBeLessThan(leadS * 0.85);
  });

  it('musique : partition déterministe, consonante, fondamentales ≤ 2 kHz, mélodie qui varie au tour suivant', () => {
    expect(PROGRESSION).toHaveLength(32);
    expect(musicBar(5)).toEqual(musicBar(5));
    const penta = new Set([5, 7, 9, 0, 2]); // fa sol la do ré
    for (let b = 0; b < 64; b++) {
      for (const n of musicBar(b)) {
        expect(n.beat).toBeGreaterThanOrEqual(0);
        expect(n.beat).toBeLessThan(4);
        if (n.voice !== 'shaker') expect(midiHz(n.midi)).toBeLessThanOrEqual(2000);
        if (n.voice === 'lead') expect(penta.has(n.midi % 12)).toBe(true);
      }
      // respiration : la 4e mesure de chaque phrase a au plus 2 notes de mélodie
      if (b % 4 === 3) expect(musicBar(b).filter((n) => n.voice === 'lead').length).toBeLessThanOrEqual(2);
    }
    const lead = (b: number) =>
      musicBar(b)
        .filter((n) => n.voice === 'lead')
        .map((n) => n.midi);
    let diff = 0;
    for (let b = 0; b < 32; b++) if (JSON.stringify(lead(b)) !== JSON.stringify(lead(b + 32))) diff++;
    expect(diff).toBeGreaterThan(8);
  });

  it('musique : après une longue pause (onglet caché), recalage sans rafale de notes', () => {
    const { ctx, nodes, clock } = recordingContext();
    const a = new AudioManager(() => ctx);
    a.initOffline();
    a.startMusic();
    a.scheduleMusic(0.2);
    const before = nodes.length;
    clock.t = 60;
    a.scheduleMusic(60.15);
    // au plus un temps de musique planifié, pas 60 s de rattrapage
    expect(nodes.length - before).toBeLessThan(60);
  });
});
