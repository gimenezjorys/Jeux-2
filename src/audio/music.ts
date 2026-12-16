/**
 * Musique générative d'aventure (biome 1), synthétisée : aucun fichier, donc aucune licence.
 * Partition pure et déterministe : `musicBar(n)` rend les notes de la mesure n ; le moteur Web Audio
 * (`AudioManager.ts`) les joue par lookahead. Fa majeur, 88 bpm, croches légèrement swinguées.
 * 32 mesures d'harmonie (4 sections de 8, couleur lydienne : II majeur), mélodie pentatonique
 * en phrases de 4 mesures dont la dernière respire ; la mélodie varie à chaque tour de 32 mesures.
 * Couche 0 (toujours) : nappe, basse, mélodie kalimba. Couche 1 (en vol) : arpège clair + hochet discret.
 */

export const BPM = 88;
export const BEATS_PER_BAR = 4;
export const BEAT_S = 60 / BPM;
export const BAR_S = BEAT_S * BEATS_PER_BAR;
/** Retard des croches de contretemps, en temps (swing léger). */
export const SWING = 0.06;
/** Tonique : fa3 (MIDI 53). */
const KEY = 53;

export type MusicVoice = 'pad' | 'bass' | 'lead' | 'sparkle' | 'shaker';

export interface MusicNote {
  voice: MusicVoice;
  /** 0 : toujours ; 1 : seulement quand l'intensité monte (en vol). */
  layer: 0 | 1;
  /** Début, en temps depuis le début de la mesure (0..4). */
  beat: number;
  /** Durée en temps. */
  dur: number;
  /** Hauteur MIDI (ignorée pour le hochet). */
  midi: number;
  /** Gain de crête relatif à la voix (0..1). */
  vel: number;
}

export function midiHz(m: number): number {
  return 440 * 2 ** ((m - 69) / 12);
}

/** Accords en demi-tons depuis la tonique. */
const CHORDS = {
  I: [0, 4, 7],
  ii: [2, 5, 9],
  II: [2, 6, 9],
  iii: [4, 7, 11],
  IV: [5, 9, 12],
  V: [7, 11, 14],
  vi: [9, 12, 16],
} as const;
type Chord = keyof typeof CHORDS;

/** 4 sections de 8 mesures : I–V–vi–IV, puis vi–IV–I–V avec II lydien, etc. */
export const PROGRESSION: readonly Chord[] = [
  ...(['I', 'V', 'vi', 'IV', 'I', 'V', 'IV', 'I'] as const),
  ...(['vi', 'IV', 'I', 'V', 'vi', 'IV', 'II', 'V'] as const),
  ...(['IV', 'I', 'V', 'vi', 'IV', 'I', 'ii', 'V'] as const),
  ...(['I', 'iii', 'IV', 'I', 'vi', 'IV', 'V', 'I'] as const),
];

/** Pentatonique majeure de fa (fa sol la do ré), de fa4 à ré6. */
const PENTA: readonly number[] = (() => {
  const out: number[] = [];
  for (let o = 12; o <= 36; o += 12) for (const d of [0, 2, 4, 7, 9]) out.push(KEY + o + d);
  return out.filter((m) => m >= KEY + 12 && m <= KEY + 33);
})();

/** Rythmes de mélodie (temps sur la grille de croches) ; le dernier élément de chaque phrase respire. */
const RHYTHMS: readonly (readonly number[])[] = [
  [0, 1, 1.5, 2.5],
  [0, 0.5, 1, 2, 3],
  [0, 1.5, 2, 3],
  [0.5, 1, 2, 2.5, 3],
  [0, 2, 2.5, 3.5],
  [0, 1, 2, 3],
];
const BREATHS: readonly (readonly number[])[] = [[0], [0, 1.5], [0, 1]];

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Place une note d'accord dans [lo, lo+12). */
function wrap(m: number, lo: number): number {
  let x = m;
  while (x < lo) x += 12;
  while (x >= lo + 12) x -= 12;
  return x;
}

function swing(beat: number): number {
  return beat % 1 === 0.5 ? beat + SWING : beat;
}

/** Acte 2 Hiver : même tempo, couleur relative mineure (vi d'abord), mélodie plus rare, boîte à musique. */
export type MusicMood = 'summer' | 'winter';

export const WINTER_PROGRESSION: readonly Chord[] = [
  ...(['vi', 'IV', 'I', 'V', 'vi', 'IV', 'ii', 'iii'] as const),
  ...(['IV', 'vi', 'ii', 'V', 'vi', 'iii', 'IV', 'V'] as const),
  ...(['vi', 'IV', 'I', 'V', 'ii', 'IV', 'V', 'vi'] as const),
  ...(['IV', 'I', 'ii', 'vi', 'IV', 'V', 'iii', 'vi'] as const),
];
const WINTER_RHYTHMS: readonly (readonly number[])[] = [
  [0, 2],
  [0, 1.5, 3],
  [0, 2, 3],
  [0, 3],
];

export function chordAt(bar: number, mood: MusicMood = 'summer'): Chord {
  if (mood === 'winter') return WINTER_PROGRESSION[((bar % 32) + 32) % 32];
  return PROGRESSION[((bar % PROGRESSION.length) + PROGRESSION.length) % PROGRESSION.length];
}

/** Indice pentatonique de départ de la mélodie au début d'une phrase (continuité entre mesures). */
function leadStart(bar: number): number {
  const r = rng(0x51ed + Math.floor(bar / 4) * 977);
  return 3 + Math.floor(r() * 5);
}

/** Notes de la mesure `bar` (≥ 0), triées par début. Déterministe. */
export function musicBar(bar: number, mood: MusicMood = 'summer'): MusicNote[] {
  const b = Math.max(0, Math.floor(bar));
  const winter = mood === 'winter';
  const cycle = Math.floor(b / PROGRESSION.length);
  const inPhrase = b % 4;
  const section = Math.floor((b % PROGRESSION.length) / 8);
  const chord = CHORDS[chordAt(b, mood)];
  const r = rng(0x1234 + b * 7919 + cycle * 104729);
  const notes: MusicNote[] = [];

  // Nappe : accord tenu sur la mesure, voix rapprochées autour de la3–la4.
  for (const d of chord) notes.push({ voice: 'pad', layer: 0, beat: 0, dur: 4, midi: wrap(KEY + d, 57), vel: 1 });
  // Basse ronde : fondamentale, puis quinte ou fondamentale selon la section.
  const root = wrap(KEY + chord[0], 36);
  const fifth = wrap(KEY + chord[2], 36);
  notes.push({ voice: 'bass', layer: 0, beat: 0, dur: 1.5, midi: root, vel: 1 });
  if (section % 2 === 0) notes.push({ voice: 'bass', layer: 0, beat: 2, dur: 1.5, midi: fifth, vel: 0.75 });
  else {
    notes.push({ voice: 'bass', layer: 0, beat: 1.5, dur: 0.5, midi: root, vel: 0.6 });
    notes.push({ voice: 'bass', layer: 0, beat: 2.5, dur: 1.2, midi: fifth, vel: 0.75 });
  }

  // Mélodie kalimba : marche dans la pentatonique, notes d'accord sur les temps forts.
  const rhythms = winter ? WINTER_RHYTHMS : RHYTHMS;
  const pattern =
    inPhrase === 3 ? BREATHS[Math.floor(r() * BREATHS.length)] : rhythms[Math.floor(r() * rhythms.length)];
  let idx = leadStart(b);
  for (let k = 0; k < inPhrase; k++) idx += k % 2 === 0 ? 1 : -1;
  const chordPcs = chord.map((d) => (KEY + d) % 12);
  pattern.forEach((beat, k) => {
    const steps = [-2, -1, -1, 1, 1, 2, 0];
    idx = Math.max(0, Math.min(PENTA.length - 1, idx + steps[Math.floor(r() * steps.length)]));
    let m = PENTA[idx];
    if (beat % 2 === 0) {
      // temps fort : la note d'accord pentatonique la plus proche
      let best = -1;
      for (const p of PENTA) {
        if (chordPcs.includes(p % 12) && (best < 0 || Math.abs(p - m) < Math.abs(best - m))) best = p;
      }
      if (best >= 0) {
        m = best;
        idx = PENTA.indexOf(m);
      }
    }
    const next = pattern[k + 1] ?? 4;
    const long = inPhrase === 3 && k === pattern.length - 1;
    notes.push({
      voice: 'lead',
      layer: 0,
      beat: swing(beat),
      dur: long ? 4 - beat : Math.min(1.5, next - beat),
      midi: m,
      vel: (beat === 0 ? 1 : 0.8) * (winter ? 0.8 : 1),
    });
  });

  // Hiver : boîte à musique douce sur les temps 1 et 3 (toujours), aigu de l'accord
  if (winter)
    for (const beat of inPhrase === 3 ? [0] : [0, 2])
      notes.push({
        voice: 'sparkle',
        layer: 0,
        beat,
        dur: 1,
        midi: wrap(KEY + chord[(b + beat) % 3], 81),
        vel: 0.45,
      });

  // Couche 1 : arpège clair en croches (accord, une octave au-dessus de la nappe), et hochet léger.
  const arp = [0, 1, 2, 1, 0, 2, 1, 2];
  for (let k = 0; k < 8; k++) {
    if (inPhrase === 3 && k >= 6) break;
    const d = chord[arp[(k + section) % arp.length]];
    notes.push({
      voice: 'sparkle',
      layer: 1,
      beat: swing(k / 2),
      dur: 0.5,
      midi: wrap(KEY + d, 77),
      vel: k % 2 ? 0.7 : 1,
    });
  }
  for (const beat of winter ? [] : [0.5, 1.5, 2.5, 3.5])
    notes.push({
      voice: 'shaker',
      layer: 1,
      beat: swing(beat),
      dur: 0.1,
      midi: 0,
      vel: beat === 1.5 || beat === 3.5 ? 1 : 0.6,
    });

  return notes.sort((a, z) => a.beat - z.beat);
}
