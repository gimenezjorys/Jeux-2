/**
 * Recettes des sons synthétisés (GDD 10 et 13.2), biome 1. Aucun fichier, donc aucune licence.
 * Chaque recette décrit un son à l'aide d'une petite interface `Synth` (tons et bruits filtrés) :
 * le moteur Web Audio est dans `AudioManager.ts`, ce qui permet de tester les recettes sans AudioContext.
 * Règle anti-agression : pas d'onde carrée ni dent de scie sans passe-bas, attaque ≥ 4 ms (pas de clic),
 * fondamentales ≤ 2 kHz sauf tintements courts, gain de crête ≤ 0,25. La musique est dans `music.ts`.
 */

export type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth';

export interface ToneSpec {
  wave?: Wave;
  /** Points de hauteur [temps relatif en s, fréquence en Hz] ; le premier point fixe la hauteur de départ. */
  freqs: readonly (readonly [number, number])[];
  dur: number;
  gain: number;
  /** Décalage de départ en s. */
  delay?: number;
  attack?: number;
  /** Vibrato (rebond élastique du « boing »). */
  vibrato?: { rate: number; depth: number };
  /** Passe-bas, pour arrondir. */
  lowpass?: number;
  pan?: number;
}

export interface NoiseSpec {
  dur: number;
  gain: number;
  delay?: number;
  attack?: number;
  /** Filtre passe-bande : fréquence centrale de départ et d'arrivée, facteur Q. */
  band: readonly [number, number];
  q?: number;
  pan?: number;
}

export interface Synth {
  tone(spec: ToneSpec): void;
  noise(spec: NoiseSpec): void;
}

export interface SoundParams {
  /** Indice du rebond dans le vol (0 = premier) : choisit la note de la gamme. */
  bounce?: number;
  /** Série atteinte (5, 10, 15…) pour l'accord de série. */
  streak?: number;
  /** Indice du tintement dans une salve de gain de spores (monte à chaque tintement). */
  index?: number;
  /** Puissance de tirage 0..1. */
  power?: number;
  /** Multiplicateur de volume 0..1. */
  volume?: number;
  /** Panoramique −1..1. */
  pan?: number;
}

/** Gamme pentatonique majeure de do, 8 notes (do5 → mi6). */
export const PENTATONIC: readonly number[] = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

/** Note du rebond n (0 = premier) : monte d'une note par rebond, reste sur la plus haute ensuite. */
export function bounceNote(bounce: number): number {
  const i = Math.max(0, Math.min(PENTATONIC.length - 1, Math.floor(bounce)));
  return PENTATONIC[i];
}

/** Note du tintement de parfait pour une série de n (1 = premier) : une note de la gamme par cran, une octave
 * au-dessus de la gamme des rebonds, plafonnée à la 8e note (mi7 ≈ 2,6 kHz). */
export function streakNote(n: number): number {
  return 2 * PENTATONIC[Math.max(0, Math.min(PENTATONIC.length - 1, Math.floor(n) - 1))];
}

const note = (i: number): number => PENTATONIC[((i % 8) + 8) % 8] * 2 ** Math.floor(i / 8);

/** Boing : chute puis remontée de hauteur avec vibrato élastique qui s'éteint. */
function boing(s: Synth, f: number, gain: number, pan = 0): void {
  s.tone({
    wave: 'sine',
    freqs: [
      [0, f * 0.55],
      [0.035, f * 1.06],
      [0.22, f],
    ],
    dur: 0.32,
    gain,
    attack: 0.004,
    vibrato: { rate: 16, depth: f * 0.04 },
    pan,
  });
  s.tone({ wave: 'triangle', freqs: [[0, f * 0.5]], dur: 0.12, gain: gain * 0.35, attack: 0.004, lowpass: 900, pan });
}

function chime(s: Synth, f: number, gain: number, delay = 0, dur = 0.45): void {
  s.tone({ wave: 'sine', freqs: [[0, f]], dur, gain, delay, attack: 0.004 });
  s.tone({ wave: 'sine', freqs: [[0, f * 2.76]], dur: dur * 0.5, gain: gain * 0.25, delay, attack: 0.004 });
}

function arpeggio(
  s: Synth,
  notes: readonly number[],
  step: number,
  gain: number,
  wave: Wave = 'triangle',
  d = 0.3,
): void {
  notes.forEach((n, k) => {
    s.tone({ wave, freqs: [[0, note(n)]], dur: d, gain, delay: k * step, attack: 0.01, lowpass: 3000 });
  });
}

type Recipe = (s: Synth, p: SoundParams) => void;

/** Une recette par son du biome 1 (GDD 10, 13.2). L'ordre suit le tableau 13.2. */
export const SOUNDS = {
  // Lancer
  stretch: (s, p) => {
    // Version ponctuelle ; pendant la visée, le gestionnaire tient la note de HELD.stretch.
    const f = stretchHz(p.power ?? 0);
    s.tone({ wave: 'sine', freqs: [[0, f]], dur: 0.25, gain: 0.04, attack: 0.06 });
  },
  release: (s) => {
    s.noise({ dur: 0.22, gain: 0.09, band: [500, 1800], q: 1.2, attack: 0.02 });
    s.tone({
      wave: 'triangle',
      freqs: [
        [0, 320],
        [0.05, 140],
      ],
      dur: 0.07,
      gain: 0.16,
      attack: 0.005,
      lowpass: 1600,
    });
  },
  flightLoop: (s) => {
    // Version ponctuelle ; en vol, le gestionnaire tient le souffle de HELD.flightLoop.
    s.noise({ dur: 0.6, gain: 0.02, band: [520, 480], q: 0.7, attack: 0.2 });
  },
  aimClick: (s) => {
    // Petit « tic » de bois doux (la visée accroche un chapeau).
    s.tone({ wave: 'sine', freqs: [[0, 1320]], dur: 0.07, gain: 0.05, attack: 0.004 });
  },
  // Vol
  flap: (s) => {
    s.noise({ dur: 0.12, gain: 0.14, band: [1200, 400], q: 1.5, attack: 0.01 });
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 220],
        [0.1, 160],
      ],
      dur: 0.1,
      gain: 0.08,
      attack: 0.005,
    });
  },
  bubble: (s) => {
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 400],
        [0.05, 1100],
      ],
      dur: 0.08,
      gain: 0.18,
      attack: 0.004,
    });
    s.tone({ wave: 'sine', freqs: [[0, note(4)]], dur: 0.25, gain: 0.12, delay: 0.05, attack: 0.004 });
  },
  // Rebonds
  boing: (s, p) => boing(s, bounceNote(p.bounce ?? 0), 0.24 * (p.volume ?? 1), p.pan ?? 0),
  boingFront: (s, p) => {
    boing(s, Math.min(1880, bounceNote(p.bounce ?? 0) * 1.5), 0.22 * (p.volume ?? 1), p.pan ?? 0);
    s.noise({ dur: 0.2, gain: 0.07, band: [800, 3000], q: 1, attack: 0.03 });
  },
  perfect: (s, p) => {
    const f = bounceNote(p.bounce ?? 0);
    boing(s, f, 0.22 * (p.volume ?? 1), p.pan ?? 0);
    // parfaits d'affilée (GDD 17.1) : le tintement monte d'une note de la gamme pentatonique par cran
    // (do ré mi sol la do' ré' mi'), plafonné à la 8e ; tintements courts (anti-agression : aigu = bref, < 12 kHz)
    const chain = Math.max(1, p.streak ?? 1);
    const top = streakNote(chain);
    chime(s, top, 0.11, 0.04, 0.25);
    chime(s, top * 1.5, 0.06, 0.1, 0.2);
    if (chain >= 2) chime(s, top * 1.25, 0.04, 0.16, 0.2);
  },
  good: (s, p) => {
    // palier « bon » : la série tient sans monter ; la même note que le dernier parfait, douce et ronde
    const f = streakNote(Math.max(1, p.streak ?? 1)) / 2;
    s.tone({ wave: 'triangle', freqs: [[0, f]], dur: 0.22, gain: 0.07, attack: 0.008, lowpass: 2200, pan: p.pan ?? 0 });
    s.tone({ wave: 'sine', freqs: [[0, f * 2]], dur: 0.14, gain: 0.025, delay: 0.02, attack: 0.006 });
  },
  streakChord: (s, p) => {
    // 5 : do-mi-sol ; 10 : une note plus haut ; 15 : encore plus haut.
    const lift = Math.max(0, Math.floor((p.streak ?? 5) / 5) - 1);
    for (const n of [0, 2, 3, 5]) {
      s.tone({ wave: 'triangle', freqs: [[0, note(n + lift)]], dur: 0.6, gain: 0.07, attack: 0.02, lowpass: 2500 });
    }
  },
  // Sol
  crash: (s) => {
    s.noise({ dur: 0.35, gain: 0.22, band: [500, 120], q: 0.9, attack: 0.005 });
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 120],
        [0.25, 55],
      ],
      dur: 0.28,
      gain: 0.22,
      attack: 0.004,
    });
  },
  // Jardin
  sprout: (s) => {
    s.tone({
      wave: 'triangle',
      freqs: [
        [0, 300],
        [0.3, 900],
      ],
      dur: 0.32,
      gain: 0.1,
      attack: 0.03,
      lowpass: 2200,
    });
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 700],
        [0.04, 1400],
      ],
      dur: 0.07,
      gain: 0.18,
      delay: 0.32,
      attack: 0.004,
    });
  },
  merge: (s) => {
    s.noise({ dur: 0.25, gain: 0.1, band: [2500, 400], q: 3, attack: 0.02 });
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 200],
        [0.3, 330],
      ],
      dur: 0.35,
      gain: 0.16,
      delay: 0.18,
      attack: 0.05,
      vibrato: { rate: 7, depth: 8 },
    });
  },
  adopt: (s) => arpeggio(s, [0, 2, 4], 0.08, 0.1),
  tier4: (s) => {
    [4, 5, 7, 9].forEach((n, k) => {
      chime(s, note(n), 0.08, k * 0.09, 0.7);
    });
  },
  plantBeside: (s) => {
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 240],
        [0.08, 160],
      ],
      dur: 0.1,
      gain: 0.2,
      attack: 0.004,
    });
    s.tone({
      wave: 'triangle',
      freqs: [
        [0, 320],
        [0.25, 820],
      ],
      dur: 0.27,
      gain: 0.09,
      delay: 0.12,
      attack: 0.03,
      lowpass: 2200,
    });
  },
  // Récompenses
  sporeTick: (s, p) => {
    const i = Math.min(16, p.index ?? 0);
    s.tone({ wave: 'sine', freqs: [[0, note(8 + Math.floor(i / 2))]], dur: 0.12, gain: 0.07, attack: 0.004 });
  },
  // Ciel habité (GDD 17.1 point 3) : bouffée d'un arc, une note plus haut à chaque bouffée du même arc
  skyPuff: (s, p) => {
    const i = Math.min(12, p.index ?? 0);
    s.tone({ wave: 'sine', freqs: [[0, note(5 + i)]], dur: 0.1, gain: 0.06, attack: 0.004, pan: p.pan });
    s.tone({ wave: 'sine', freqs: [[0, note(5 + i) * 2]], dur: 0.06, gain: 0.015, attack: 0.004, pan: p.pan });
  },
  // spore dorée : clochette double et étincelle
  skyGold: (s) => {
    chime(s, note(8), 0.1, 0, 0.5);
    chime(s, note(10), 0.08, 0.06, 0.5);
    chime(s, note(12), 0.07, 0.12, 0.6);
    s.noise({ dur: 0.3, gain: 0.03, band: [5000, 9000], q: 2, attack: 0.01, delay: 0.05 });
  },
  // 16/12 : arc aimanté (glissé qui monte) et arc complet (arpège)
  arcLock: (s) => {
    s.tone({
      wave: 'triangle',
      freqs: [
        [0, note(5)],
        [0.12, note(12)],
      ],
      dur: 0.16,
      gain: 0.06,
      attack: 0.01,
    });
  },
  arcDone: (s) => {
    chime(s, note(7), 0.09, 0, 0.45);
    chime(s, note(9), 0.08, 0.07, 0.45);
    chime(s, note(11), 0.08, 0.14, 0.45);
    chime(s, note(14), 0.09, 0.21, 0.5);
  },
  // goutte de rosée gagnée : goutte qui tombe (glissé vers le haut, court)
  dew: (s) => {
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 700],
        [0.06, 1500],
      ],
      dur: 0.14,
      gain: 0.09,
      attack: 0.004,
    });
    s.tone({ wave: 'sine', freqs: [[0, 2100]], dur: 0.12, gain: 0.03, delay: 0.07, attack: 0.004 });
  },
  // la goutte sauve la série : éclaboussure claire puis note qui remonte
  dewSave: (s) => {
    s.noise({ dur: 0.18, gain: 0.07, band: [3000, 1200], q: 1.4, attack: 0.004 });
    s.tone({
      wave: 'triangle',
      freqs: [
        [0, 600],
        [0.12, 1300],
      ],
      dur: 0.22,
      gain: 0.09,
      attack: 0.004,
      lowpass: 3000,
    });
    chime(s, note(9), 0.06, 0.1, 0.35);
  },
  record: (s) => {
    // Fanfare de 1 s : arpège montant puis accord tenu.
    arpeggio(s, [0, 2, 3, 5], 0.1, 0.09, 'triangle', 0.25);
    for (const n of [5, 7, 8]) {
      s.tone({
        wave: 'triangle',
        freqs: [[0, note(n)]],
        dur: 0.6,
        gain: 0.07,
        delay: 0.42,
        attack: 0.02,
        lowpass: 3000,
        vibrato: { rate: 5, depth: 3 },
      });
    }
  },
  goalDone: (s) => {
    chime(s, note(5), 0.1);
    chime(s, note(7), 0.08, 0.07);
  },
  // Succès : trois clochettes montantes puis une étincelle, plus court que la fanfare du record
  achievement: (s) => {
    chime(s, note(3), 0.09);
    chime(s, note(5), 0.08, 0.09);
    chime(s, note(8), 0.08, 0.18);
    s.noise({ dur: 0.25, gain: 0.025, band: [6000, 9000], q: 2, attack: 0.01, delay: 0.27 });
  },
  goalReplaced: (s) => {
    s.noise({ dur: 0.3, gain: 0.05, band: [1500, 600], q: 1, attack: 0.08 });
  },
  // Interface
  uiTap: (s) => {
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 900],
        [0.03, 700],
      ],
      dur: 0.05,
      gain: 0.1,
      attack: 0.004,
    });
  },
  buy: (s) => {
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 400],
        [0.03, 700],
      ],
      dur: 0.06,
      gain: 0.14,
      attack: 0.004,
    });
    chime(s, note(7), 0.09, 0.06, 0.4);
    chime(s, note(9), 0.07, 0.11, 0.4);
  },
  deny: (s) => {
    s.tone({
      wave: 'triangle',
      freqs: [
        [0, 220],
        [0.15, 180],
      ],
      dur: 0.16,
      gain: 0.1,
      attack: 0.005,
      lowpass: 1000,
    });
    s.tone({ wave: 'triangle', freqs: [[0, 180]], dur: 0.14, gain: 0.08, delay: 0.1, attack: 0.005, lowpass: 900 });
  },
  open: (s) => {
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 500],
        [0.1, 800],
      ],
      dur: 0.12,
      gain: 0.1,
      attack: 0.01,
    });
  },
  close: (s) => {
    s.tone({
      wave: 'sine',
      freqs: [
        [0, 800],
        [0.1, 500],
      ],
      dur: 0.12,
      gain: 0.1,
      attack: 0.01,
    });
  },
  // Biomes
  /** zone de vent arrière prise : souffle qui monte */
  windGust: (s) => {
    s.noise({ dur: 0.45, gain: 0.05, band: [400, 1400], q: 0.8, attack: 0.12 });
  },
  /** voûte touchée : choc mat et petits cailloux */
  vaultHit: (s) => {
    s.tone({
      wave: 'triangle',
      freqs: [
        [0, 160],
        [0.08, 90],
      ],
      dur: 0.12,
      gain: 0.12,
      attack: 0.005,
      lowpass: 700,
    });
    s.noise({ dur: 0.18, gain: 0.05, band: [900, 2200], q: 1.2, attack: 0.01 });
  },
  relay: (s) => {
    // Jingle de 1,5 s.
    arpeggio(s, [0, 3, 2, 4, 5], 0.16, 0.09, 'triangle', 0.35);
    chime(s, note(7), 0.08, 0.85, 0.6);
  },
  door: (s) => {
    // Jingle de 3 s.
    arpeggio(s, [0, 2, 4, 3, 5, 4, 7], 0.22, 0.08, 'triangle', 0.4);
    for (const n of [7, 9, 11, 14]) {
      s.tone({
        wave: 'triangle',
        freqs: [[0, note(n - 7)]],
        dur: 1.4,
        gain: 0.06,
        delay: 1.6,
        attack: 0.05,
        lowpass: 2600,
        vibrato: { rate: 5, depth: 2 },
      });
    }
  },
} satisfies Record<string, Recipe>;

export type SoundId = keyof typeof SOUNDS;
export const SOUND_IDS = Object.keys(SOUNDS) as SoundId[];

/** Hauteur de la note de visée : sol3, monte d'une quinte avec la puissance (0..1). */
export function stretchHz(power: number): number {
  return 196 * 2 ** ((7 * Math.max(0, Math.min(1, power))) / 12);
}

/**
 * Sons tenus (une seule voix continue, jamais de rafale) : la hauteur et le gain suivent les paramètres
 * en douceur (`setTargetAtTime`, constante `glide`). Ton : sinus + triangle à l'octave, passés dans un passe-bas.
 */
export interface HeldSpec {
  kind: 'tone' | 'noise';
  /** Fréquence du ton, ou centre de la bande du bruit, en Hz. */
  freq: (p: SoundParams) => number;
  gain: (p: SoundParams) => number;
  lowpass: number;
  attack: number;
  release: number;
  glide: number;
  q?: number;
}

export const HELD: Partial<Record<SoundId, HeldSpec>> = {
  // Note tenue feutrée qui monte doucement avec la puissance (remplace le grincement répété).
  stretch: {
    kind: 'tone',
    freq: (p) => stretchHz(p.power ?? 0),
    gain: (p) => 0.014 + 0.01 * Math.max(0, Math.min(1, p.power ?? 0)),
    lowpass: 900,
    attack: 0.12,
    release: 0.12,
    glide: 0.08,
  },
  // Souffle de vol continu, grave et lointain.
  flightLoop: {
    kind: 'noise',
    freq: () => 520,
    gain: () => 0.02,
    lowpass: 900,
    attack: 0.4,
    release: 0.35,
    glide: 0.2,
    q: 0.7,
  },
};
