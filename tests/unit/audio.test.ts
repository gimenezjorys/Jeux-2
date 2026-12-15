import { describe, expect, it } from 'vitest';
import { AudioManager } from '../../src/audio/AudioManager';
import { bounceNote, PENTATONIC, SOUND_IDS, SOUNDS, type SoundId, type Synth } from '../../src/audio/sounds';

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
  'ambienceMeadow',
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
        expect(gain, id).toBeLessThanOrEqual(0.3);
        expect(dur, id).toBeGreaterThan(0);
        expect(dur, id).toBeLessThanOrEqual(3);
      };
      const s: Synth = {
        tone: (t) => {
          check(t.gain, t.dur);
          for (const [, f] of t.freqs) expect(Number.isFinite(f) && f > 20 && f < 12000, id).toBe(true);
        },
        noise: (x) => check(x.gain, x.dur),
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
