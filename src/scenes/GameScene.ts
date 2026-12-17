import Phaser from 'phaser';
import { audio } from '../audio/AudioManager';
import { fnv1a32 } from '../core/hash';
import type { BiomeId, UpgradeId } from '../core/types';
import { BIOME_1, ceilingAt, LAST_BIOME, passagesCrossed } from '../data/biomes';
import {
  frichePetal,
  type HatId,
  isUnlocked,
  newlyUnlocked,
  PETAL_COUNT,
  type PetalDef,
  petalsHitIn,
  petalsOf,
  type TrailId,
} from '../data/petals';
import { TUNING } from '../data/tuning';
import { detectLang, i18n, t } from '../i18n/i18n';
import { aimFromDrag, snapToLast } from '../input/aimMath';
import { frameCamera, SEED_EDGE } from '../render/camera';
import {
  COMFORT_HINT_MS,
  comfortHintDue,
  emptyTips,
  FLAP_SLOW,
  flapCoachOn,
  missedPerfect,
  missTipOn,
  PERFECT_SLOW,
  perfectCoachOn,
  type RingState,
  timingRing,
} from '../render/coach';
import { Juice } from '../render/Juice';
import { MeadowView, type ViewRect } from '../render/MeadowView';
import { dotsForMass, MushroomViews } from '../render/MushroomView';
import { OUTFIT_IMAGES, OutfitView } from '../render/OutfitView';
import { PAL, THEMES, winterTheme } from '../render/palette';
import { type SeedExpr, SeedView } from '../render/SeedView';
import { SpritePool } from '../render/SpritePool';
import { preloadSpecials, SpecialsRender } from '../render/specials';
import { computeViewport, type Viewport } from '../render/viewport';
import { ACHIEVEMENTS, type AchievementLaunch, checkAchievements } from '../sim/achievements';
import { aimAssistPick } from '../sim/aimAssist';
import { DT_MS } from '../sim/constants';
import {
  DAILY_LAUNCHES,
  type DailyDef,
  type DailyState,
  dailyDaysPlayed,
  dailyReward,
  dailyStreak,
  dailyStreakInfo,
  dateKeyOf,
  emptyDaily,
  generateDaily,
  msToNextDay,
  packGarden,
  parseDaily,
  rollDay,
  unpackGarden,
} from '../sim/daily';
import { type BuyOutcome, scaledGain } from '../sim/economy';
import {
  createFlight,
  type FlightContext,
  FlightState,
  type LaunchInput,
  predictPath,
  type SimEvent,
  stepFlight,
  thawedIds,
} from '../sim/flight';
import {
  betterRecord,
  type FricheLanding,
  type FricheState,
  fricheLanded,
  fricheLaunch,
  fricheRun,
  fricheScore,
  newFriche,
  parseFriche,
} from '../sim/friche';
import { tierIndex } from '../sim/mushroom';
import {
  aimAssistActive,
  buy,
  dailyOpen,
  endLaunch,
  flightContextOf,
  type LaunchResult,
  newRun,
  type RunState,
  slingX,
  switchBiome,
} from '../sim/run';
import {
  hasPatins,
  newWinter,
  nextWinter,
  parseWinter,
  type WinterState,
  winterLanded,
  winterRun,
} from '../sim/winter';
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
  serialize,
  startPendingFlight,
} from '../state/save';
import { exportCode, importCode } from '../state/savecode';
import type { UiScene } from './UiScene';
import * as I from './ui/icons';
import { UI_IMGS } from './ui/icons';
import { KIT_FILES } from './ui/kit';

export type Phase = 'aim' | 'flight' | 'door' | 'result';

/** Clé du lancer du jour (séparée de la partie : une erreur ici ne touche jamais l'aventure). */
export const DAILY_KEY = 'boingarden:jour';
/** partie de Friche en cours (graine, parcelle, réserve, jardin) */
export const FRICHE_KEY = 'boingarden:friche';
/** acte 2 Hiver (src/sim/winter.ts) */
export const WINTER_KEY = 'boingarden:hiver';

/** Ce que l'interface montre du lancer du jour. */
export interface DailyInfo {
  open: boolean;
  active: boolean;
  dateKey: number;
  used: number;
  left: number;
  best: number;
  streak: number;
  /** jours manqués pardonnés dans la série en cours */
  saved: number;
  /** jours joués au total (ne redescend jamais) */
  played: number;
  reward: number;
  rewarded: boolean;
  /** récompense versée par le dernier lancer (bilan) */
  gotReward: number;
  history: Array<{ dateKey: number; best: number }>;
  msLeft: number;
  biome: BiomeId;
}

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
/** durée du contour fantôme après la fermeture de la boutique (Chapeau large) */
const GHOST_MS = 1800;
/** durées des indices et de l'effet « Parfait ! » */
const FLAP_TIP_MS = 2600;
const FLAP_SLOW_MS = 1400;
const MISS_TIP_MS = 1700;
const PERFECT_FX_MS = 1300;
/** fantôme du lancer précédent : un point toutes les 12 pas (0,1 s), pâle, s'efface 3 s après le premier tirage */
const GHOST_EVERY = 12;
/** rayon de l'étoile de série (px CSS) */
const CHAIN_STAR_R = 21;
const GHOST_ALPHA = 0.35;
const GHOST_HOLD_MS = 3000;
const GHOST_FADE_MS = 400;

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
      r.relaysLit,
      r.doorReached,
      r.firstFusionAt,
      r.levels,
      r.garden.mushrooms.map((m) => [m.id, m.x, m.mass, m.type, m.wild]),
      r.objectives,
      r.records,
    ]),
  );
}

/** Biomes qui ont des collines d'hiver dessinées (public/assets/bg/w{id}_*.webp). */
const WINTER_ART = [1, 2, 3, 4];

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
  /** vitesse du jeu choisie dans « Rythme & confort » (horloge seulement, la simulation ne change pas) */
  private gameSpeed = 1;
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
  /** pas du contact prévu (sans toucher à venir) */
  private landTick = 0;
  /** crochet de test : rebonds parfaits automatiques */
  private autoPerfect = false;
  /** marqueur de chute qui glisse vers sa nouvelle place après un battement */
  private markerFrom: { x: number; y: number; at: number } | null = null;
  /** indices du vol en cours (rebond parfait, battement, toucher manqué) */
  private coach = {
    perfect: false,
    perfectCounted: false,
    flapTipAt: -1e9,
    flapTipDone: false,
    flapSlow: false,
    missAt: -1e9,
    lastBounceTick: -1,
    perfectAt: -1e9,
    perfectX: 0,
    perfectY: 0,
    perfectWing: false,
    perfectWords: true,
    /** gain du dernier parfait (grandit avec la série) */
    perfectK: 1,
  };
  private ring: RingState = { visible: false, gold: false, k: 0 };
  private coachSlow = 1;
  private wasPaused = false;
  private cam = { x: 10, ppm: 40, lift: 0 };
  private back!: Phaser.GameObjects.Graphics;
  /** collines illustrées (M17), vides si les images manquent */
  private hillsFar: Phaser.GameObjects.Image[] = [];
  /** brume entre les collines et le sol */
  private mistG!: Phaser.GameObjects.Graphics;
  private hillsNear: Phaser.GameObjects.Image[] = [];
  private mushPool!: SpritePool;
  private propPool!: SpritePool;
  /** ciel habité : halos (graphismes) puis spores (images du kit) */
  private skyG!: Phaser.GameObjects.Graphics;
  private skyPool!: SpritePool;
  /** ciel du vol en cours, pris au lâcher : après le vol, buildCtx recalcule le ciel mais skyTaken indexe celui-ci */
  private flightSky: FlightContext['sky'] | null = null;
  private cloudPool!: SpritePool;
  private seedImg!: Phaser.GameObjects.Image;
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
  /** vague 4 : marguerite, polypore, pissenlit (src/render/specials.ts) */
  private specials = new SpecialsRender();
  private juice!: Juice;
  private streakText!: Phaser.GameObjects.Text;
  /** « ×N » des rebonds parfaits d'affilée (à partir de 2), à côté de la graine */
  private chainText!: Phaser.GameObjects.Text;
  private chain = { n: 0, at: -1e9 };
  /**
   * Fantôme du lancer précédent (GDD 17.1 point 6) : un tracé par biome (ou par jour, au lancer du jour),
   * en mémoire seulement. Points (x, y) pris toutes les 0,1 s de vol, puis le point de chute.
   */
  private ghosts = new Map<string, { pts: number[]; endX: number; endY: number; input?: LaunchInput }>();
  /** visée accrochée au lancer précédent (cran, retour joueur du 16/12) */
  private aimSnapped = false;
  private ghostRec: number[] = [];
  /** début de la visée (premier tirage) : le fantôme s'efface 3 s après ; −1 = pas encore tiré */
  private ghostAimAt = -1;
  private tipText!: Phaser.GameObjects.Text;
  private perfectText!: Phaser.GameObjects.Text;
  private gainText!: Phaser.GameObjects.Text;
  /** « +N » de spores au point de chaque rebond (2 × multiplicateur, cf. launchGain) */
  private popTexts: Phaser.GameObjects.Text[] = [];
  private pops: Array<{ x: number; y: number; at: number; n: number }> = [];
  private lastTickAt = -1e9;
  private viewRect: ViewRect = { left: 0, right: 1, top: 1, bottom: -1, ppm: 40, camX: 0 };
  private yc = 0;
  private stretching = false;
  private seenAimCap: number | null = null;
  /** chapeau gardé par l'aide à la visée (elle ne saute plus d'un chapeau à l'autre : retour joueur du 16/12) */
  private aimKeepCap: number | null = null;
  private lastInputs: { input: LaunchInput; touches: number[] } | null = null;
  private tour: { start: number; fromX: number; farX: number } | null = null;
  private relayRise: number | null = null;
  /** temps de jeu cumulé (ms), hors pause et onglet caché */
  playMs = 0;
  /** mesures de séance (J1-17) */
  private session = { taps: 0, flaps: 0, perfects: 0, lastProgressMs: 0 };
  /** essais de parfait récents (vrai = réussi), pour la suggestion « Rythme & confort » (M48) */
  private comfortLog: boolean[] = [];
  /** suggestion à montrer dès que l'interface le peut (hors vol, après la 1re minute) */
  comfortHintPending = false;
  private ui!: UiScene;
  /** anciens rayons des chapeaux après un achat de Chapeau large (contour fantôme) */
  private capGhost: { r: Map<number, number>; at: number; shown: boolean } | null = null;

  constructor() {
    super('Game');
  }

  /** Halo doré doux (porte allumée) : dégradé radial dessiné une fois dans une texture. */
  private makeGlow(): void {
    if (this.textures.exists('glow')) return;
    const c = this.textures.createCanvas('glow', 128, 128);
    if (!c) return;
    const ctx = c.getContext();
    const gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,224,90,0.85)');
    gr.addColorStop(0.5, 'rgba(255,214,70,0.35)');
    gr.addColorStop(1, 'rgba(255,210,60,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 128, 128);
    c.refresh();
  }

  /** Icônes illustrées de l'interface, chargées avant les deux scènes (UiScene démarre après). */
  preload(): void {
    for (const k of UI_IMGS) this.load.image(`ui-${k}`, `assets/ui/${k}.webp`);
    for (const k of KIT_FILES) this.load.image(`kit-${k}`, `assets/kit/${k}.webp`);
    this.load.image('bg-far', 'assets/bg/hills_far.webp');
    this.load.image('bg-near', 'assets/bg/hills_near.webp');
    for (const id of [2, 3, 4]) {
      this.load.image(`bg-far-${id}`, `assets/bg/b${id}_far.webp`);
      this.load.image(`bg-near-${id}`, `assets/bg/b${id}_near.webp`);
    }
    // acte 2 : collines enneigées (M64 Pré ; M65 ajoutera 2, 3, 4)
    for (const id of WINTER_ART) {
      this.load.image(`bg-far-w${id}`, `assets/bg/w${id}_far.webp`);
      this.load.image(`bg-near-w${id}`, `assets/bg/w${id}_near.webp`);
    }
    for (const id of ACHIEVEMENTS) this.load.image(`ach-${id}`, `assets/ach/${id}.webp`);
    for (const k of ['t0', 't1', 't2', 't3', 'wild', 'lily'])
      for (const part of ['cap', 'stem']) this.load.image(`mush-${k}-${part}`, `assets/mush/${k}_${part}.webp`);
    for (const k of ['idle', 'pull', 'flap', 'bounce', 'crash']) this.load.image(`seed-${k}`, `assets/seed/${k}.webp`);
    for (const k of ['sling', 'stump', 'cloud', 'daisy', 'pinkflower', 'yellowflower', 'grass', 'bush'])
      this.load.image(`prop-${k}`, `assets/props/${k}.webp`);
    for (const [k, f] of OUTFIT_IMAGES) this.load.image(k, f);
    preloadSpecials(this.load); // vague 4 : champignons spéciaux
  }

  create(): void {
    const loaded = loadGame(storage());
    this.run = loaded.run;
    this.options = loaded.options;
    this.options.tips ??= emptyTips();
    this.loadStatus = loaded.status;
    this.writable = loaded.writable;
    this.playMs = this.run.metrics.lastMs;
    this.session.lastProgressMs = this.playMs;
    this.loadDaily();
    this.juice = new Juice(audio, this.mviews);
    this.juice.haptic = (ms) => {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
    };
    this.applyOptions();
    this.back = this.add.graphics();
    this.makeGlow();
    const cloudLayer = this.add.layer();
    this.cloudPool = new SpritePool(this, cloudLayer);
    this.meadow.clouds = this.cloudPool;
    const layer = (key: string) =>
      this.textures.exists(key) ? Array.from({ length: 5 }, () => this.add.image(0, 0, key)) : [];
    this.hillsFar = layer('bg-far');
    this.hillsNear = layer('bg-near');
    this.mistG = this.add.graphics();
    const propLayer = this.add.layer();
    this.propPool = new SpritePool(this, propLayer);
    this.meadow.props = this.propPool;
    this.skyG = this.add.graphics();
    this.skyPool = new SpritePool(this, this.add.layer());
    // vague 4 : champignons spéciaux, entre les accessoires et les champignons
    this.specials.pool = new SpritePool(this, this.add.layer());
    this.specials.sound = () => audio.play('windGust');
    const mushLayer = this.add.layer();
    this.mushPool = new SpritePool(this, mushLayer);
    this.mviews.sprites = this.mushPool;
    this.relayG = this.add.graphics();
    this.world = this.add.graphics();
    this.seedImg = this.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.seedView.sprite = this.seedImg;
    this.outfit = new OutfitView(this, this.seedImg);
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
    // sous les indices et « Parfait ! », qui passent devant quand la graine les traverse
    this.chainText = txt(22).setOrigin(0.5).setStroke('#c2410c', 6).setColor('#ffffff').setVisible(false);
    this.tipText = txt(24).setOrigin(0.5, 1).setStroke('#ffffff', 7);
    this.perfectText = txt(40).setOrigin(0.5).setStroke('#2b1b3a', 8).setColor('#ffd23f');
    this.gainText = txt(26).setOrigin(0, 0.5).setStroke('#ffffff', 6);
    for (let i = 0; i < 4; i++)
      this.popTexts.push(txt(24).setOrigin(0.5).setStroke('#2b1b3a', 6).setColor('#ffd23f').setVisible(false));
    const uiObjs = [
      this.overlay,
      this.arrow,
      this.gauge,
      this.streakText,
      this.chainText,
      this.tipText,
      this.perfectText,
      this.gainText,
    ];
    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCam.ignore([
      this.back,
      cloudLayer,
      ...this.hillsFar,
      ...this.hillsNear,
      this.mistG,
      propLayer,
      mushLayer,
      this.relayG,
      this.world,
      this.seedImg,
    ]);
    this.cameras.main.ignore(uiObjs);
    this.uiCam.ignore(this.outfit.world);
    this.cameras.main.ignore(this.outfit.screen);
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
    this.gameSpeed = o.speed ?? 1;
  }

  /** Tolérance du parfait choisie par le joueur (×1 par défaut). */
  get comfort(): number {
    return this.options.comfort ?? 1;
  }

  /** Change une option (effet immédiat) ; écrite à la fermeture du panneau. */
  setOption(patch: Partial<Options>): void {
    this.options = { ...this.options, ...patch };
    this.applyOptions();
    // nouvelle tolérance : le contexte de visée est refait tout de suite (anneau et lancer suivant)
    if (patch.comfort !== undefined && this.phase === 'aim') this.enterAim(false);
  }

  get reducedFx(): boolean {
    return this.juice.reduced;
  }

  /** Le joueur a déjà réussi un rebond parfait (la boutique explique Tempo sinon). */
  get perfectKnown(): boolean {
    return this.tips.perfectOk > 0;
  }

  /** Compteurs des indices, enregistrés avec les options. */
  private get tips() {
    this.options.tips ??= emptyTips();
    return this.options.tips;
  }

  save(): void {
    if (!this.writable) return;
    // le temps passé dans le jardin du jour compte pour l'aventure (bilan de fin)
    if (this.adventure) this.adventure.metrics.lastMs = Math.max(this.adventure.metrics.lastMs, this.playMs);
    saveRun(storage(), this.adventure ?? this.run, this.options);
    this.saveDaily();
  }

  /** Code de sauvegarde de l'aventure et du lancer du jour (même si le navigateur ne garde rien). */
  saveCode(): string {
    this.save();
    return exportCode(serialize(this.adv, this.options), this.daily.dateKey ? JSON.stringify(this.daily) : null);
  }

  /** Vérifie un code collé : vrai s'il est lisible (rien n'est encore remplacé). */
  checkSaveCode(code: string): boolean {
    return importCode(code) !== null;
  }

  /**
   * Remplace la partie par celle du code puis recharge la page.
   * 'bad' : code illisible ; 'noStorage' : le navigateur refuse d'écrire (rien n'est changé).
   */
  applySaveCode(code: string): 'ok' | 'bad' | 'noStorage' {
    const c = importCode(code);
    if (!c) return 'bad';
    const st = storage();
    try {
      if (!st) return 'noStorage';
      st.setItem(SAVE_KEY, c.save);
      if (st.getItem(SAVE_KEY) !== c.save) return 'noStorage';
      if (c.daily) st.setItem(DAILY_KEY, c.daily);
      else st.removeItem(DAILY_KEY);
      st.removeItem(FLIGHT_KEY);
      st.removeItem(FRICHE_KEY);
      st.removeItem(WINTER_KEY);
    } catch {
      return 'noStorage';
    }
    this.writable = false; // plus aucune écriture de l'ancienne partie avant le rechargement
    window.location.reload();
    return 'ok';
  }

  /** Le navigateur garde-t-il la partie ? (sinon le code est la seule sauvegarde) */
  get storageOk(): boolean {
    return this.writable && storage() !== null;
  }

  // ---------- lancer du jour (GDD 8.2) ----------
  private daily: DailyState = emptyDaily();
  private dailyDef: DailyDef | null = null;
  /** la partie d'aventure, mise de côté pendant le lancer du jour (`run` est alors le jardin du jour) */
  private adventure: RunState | null = null;
  private dailyGot = 0;
  /** mode à côté de l'aventure : jardin du jour ou Friche (`adventure` garde alors la campagne) */
  private side: 'daily' | 'friche' | 'winter' | null = null;
  private friche: FricheState | null = null;
  /** acte 2 Hiver : Pré d'hiver en cours (null tant qu'il n'est pas ouvert) */
  private winter: WinterState | null = null;
  /** issue du dernier lancer de Friche (porte, fin de partie) */
  private fricheStep: FricheLanding | null = null;
  /** la partie de Friche qui vient de finir bat le record */
  private fricheRecordNow = false;
  /** horloge figée par le crochet de test */
  private clockMs: number | null = null;

  private now(): number {
    return this.clockMs ?? Date.now();
  }

  /** Partie d'aventure (spores, biomes ouverts), même pendant le lancer du jour. */
  get adv(): RunState {
    return this.adventure ?? this.run;
  }

  get dailyState(): DailyState {
    return this.daily;
  }

  /** Jardin du jour ou Friche : l'aventure est mise de côté. */
  get inSide(): boolean {
    return this.adventure !== null;
  }

  get inDaily(): boolean {
    return this.side === 'daily';
  }

  get inFriche(): boolean {
    return this.side === 'friche';
  }

  /** rebonds sur la glace sans parfait pendant ce lancer (le bandeau d'hiver s'en sert pour apprendre le dégel) */
  iceGlides = 0;
  /** chapeaux dégelés pendant le dernier lancer */
  lastThaws = 0;

  /** le dernier lancer d'hiver vient d'amener le Printemps (bilan à ouvrir) */
  private springNow = false;
  /** ce Printemps a donné les Patins */
  private patinsNow = false;

  get inWinter(): boolean {
    return this.side === 'winter';
  }

  // ---------- Hiver (acte 2, src/sim/winter.ts) ----------
  /** Ouvert après la Clairière, comme la Friche. */
  get winterOpen(): boolean {
    return this.adv.finished !== null;
  }

  /** État de l'hiver pour l'interface. */
  winterInfo() {
    const st = this.winter ?? this.loadWinter();
    const r = this.inWinter ? this.run : null;
    const lit = r ? r.relaysLit : (st?.relaysLit ?? 0);
    const need = st?.need ?? [];
    const since = r?.winter?.thawSince ?? st?.thawSince ?? 0;
    return {
      open: this.winterOpen,
      active: this.inWinter,
      started: !!st,
      /** biome d'hiver en cours (1 : Pré) ; Printemps obtenus ; Patins ; acte 2 fini */
      biome: (st?.biome ?? 1) as BiomeId,
      springs: st?.springs ?? 0,
      patins: st ? hasPatins(st) : false,
      done: (st?.springs ?? 0) >= LAST_BIOME,
      spring: st?.spring ?? false,
      relaysLit: lit,
      relays: st ? need.length : BIOME_1.relays.length,
      /** ce Printemps vient de donner les Patins (bilan) */
      patinsNow: this.patinsNow,
      /** x du premier champignon de ce biome (-1 : aucun) */
      souvenir: st?.souvenir ?? -1,
      /** dégels faits et demandés pour le prochain relais ; null quand tous les relais sont allumés */
      next: lit < need.length ? { have: Math.min(since, need[lit]), need: need[lit] } : null,
      best: st?.best ?? 0,
    };
  }

  private loadWinter(): WinterState | null {
    try {
      return parseWinter(storage()?.getItem(WINTER_KEY) ?? null);
    } catch {
      return null;
    }
  }

  private saveWinter(): void {
    if (!this.writable || !this.winter) return;
    try {
      storage()?.setItem(WINTER_KEY, JSON.stringify(this.winter));
    } catch {
      /* quota : l'hiver n'est pas gardé */
    }
  }

  /** Entre dans le Pré d'hiver : reprend l'hiver en cours, sinon gèle une copie du jardin du Pré. */
  enterWinter(): boolean {
    if (this.phase === 'flight' || this.phase === 'door' || !this.winterOpen) return false;
    if (this.inWinter) return true;
    if (this.inSide) this.exitSide();
    let st = this.winter ?? this.loadWinter() ?? newWinter(this.run);
    // Printemps obtenu : on repart dans le biome d'hiver suivant
    st = nextWinter(st, this.run) ?? st;
    this.winter = st;
    this.saveWinter();
    this.adventure = this.run;
    this.side = 'winter';
    this.run = winterRun(st, this.adventure);
    this.resetTransient();
    audio.play('relay');
    this.enterAim(true);
    this.ui.showArrival(st.biome, 'winter');
    return true;
  }

  /** Bilan du Printemps → biome d'hiver suivant (rien après la Grotte). */
  winterNext(): boolean {
    const st = this.winter;
    const adv = this.adventure;
    if (!this.inWinter || !st || !adv || this.phase === 'flight' || this.phase === 'door') return false;
    const nx = nextWinter(st, adv);
    if (!nx) return false;
    this.winter = nx;
    this.saveWinter();
    this.run = winterRun(nx, adv);
    this.resetTransient();
    audio.play('relay');
    this.enterAim(true);
    this.ui.showArrival(nx.biome, 'winter');
    return true;
  }

  /** Fin d'un lancer d'hiver : jardin, relais et dégels gardés ; pas de spores (comme la Friche). */
  private winterLandedNow(): void {
    const st = this.winter;
    const adv = this.adventure;
    if (!st || !adv || !this.last) return;
    this.run.spores = adv.spores;
    const was = st.spring;
    const hadPatins = hasPatins(st);
    winterLanded(st, this.run, this.last.door);
    this.springNow = !was && st.spring;
    this.patinsNow = this.springNow && !hadPatins && hasPatins(st);
    this.saveWinter();
  }

  private loadDaily(): void {
    let text: string | null = null;
    try {
      text = storage()?.getItem(DAILY_KEY) ?? null;
    } catch {
      /* stockage refusé */
    }
    this.daily = parseDaily(text);
    rollDay(this.daily, dateKeyOf(this.now()));
  }

  private saveDaily(): void {
    if (!this.writable || this.daily.dateKey === 0) return;
    try {
      storage()?.setItem(DAILY_KEY, JSON.stringify(this.daily));
    } catch {
      /* quota : le jour n'est pas gardé, l'aventure si */
    }
  }

  dailyInfo(): DailyInfo {
    // pendant un lancer du jour, le jour reste celui où il a commencé (minuit UTC passé en jouant)
    if (!this.inDaily) rollDay(this.daily, dateKeyOf(this.now()));
    const d = this.daily;
    return {
      open: dailyOpen(this.adv),
      active: this.inDaily,
      dateKey: d.dateKey,
      used: d.used,
      left: DAILY_LAUNCHES - d.used,
      best: d.best,
      streak: dailyStreakInfo(d).n,
      saved: dailyStreakInfo(d).saved,
      played: dailyDaysPlayed(d),
      reward: dailyReward(this.adv.unlocked),
      rewarded: d.rewarded,
      gotReward: this.dailyGot,
      history: d.history.slice(-6).concat(d.used > 0 ? [{ dateKey: d.dateKey, best: d.best }] : []),
      msLeft: msToNextDay(this.now()),
      biome: (this.dailyDef ?? generateDaily(d.dateKey)).biome.id,
    };
  }

  /** Entre dans le jardin du jour ; si les 5 essais sont faits, montre le bilan. */
  enterDaily(): boolean {
    if (this.phase === 'flight' || this.phase === 'door' || !dailyOpen(this.adv)) return false;
    if (this.inFriche || this.inWinter) this.exitSide();
    rollDay(this.daily, dateKeyOf(this.now()));
    this.dailyGot = 0;
    if (this.daily.used >= DAILY_LAUNCHES) {
      // 5e essai interrompu (onglet fermé en vol) : la récompense est versée quand même
      if (!this.daily.rewarded) {
        this.daily.rewarded = true;
        this.dailyGot = dailyReward(this.adv.unlocked);
        this.adv.spores += this.dailyGot;
        this.save();
      }
      this.ui.openDailyEnd();
      return true;
    }
    if (this.inDaily) return true;
    const def = generateDaily(this.daily.dateKey);
    this.dailyDef = def;
    this.adventure = this.run;
    this.side = 'daily';
    const r = newRun(def.biome);
    r.levels = { ...def.levels };
    // ni aide à la visée, ni fusion forcée, ni visite guidée : le jour est une épreuve d'adresse
    r.launches = 1000;
    r.firstFusionAt = 0;
    r.spores = this.adventure.spores;
    r.best = this.daily.best;
    if (this.daily.garden.length) r.garden = unpackGarden(def.biome.id, this.daily.garden);
    this.run = r;
    this.resetTransient();
    audio.play('relay');
    this.enterAim(true);
    this.ui.showArrival(def.biome.id, true);
    return true;
  }

  /** Retour à l'aventure, là où le joueur l'avait laissée (la Friche en cours reste enregistrée). */
  exitSide(): void {
    if (!this.adventure || this.phase === 'flight' || this.phase === 'door') return;
    this.run = this.adventure;
    this.adventure = null;
    this.side = null;
    this.dailyDef = null;
    this.fricheStep = null;
    this.resetTransient();
    this.save();
    this.enterAim(true);
    this.ui.showArrival(this.run.biome.id);
  }

  exitDaily(): void {
    this.exitSide();
  }

  // ---------- Friche (mode sans fin, GDD 8.3) ----------
  get fricheOpen(): boolean {
    return this.adv.finished !== null;
  }

  /** Partie de Friche (en cours ou finie) et record, pour l'interface. */
  fricheInfo() {
    const st = this.friche ?? this.loadFriche();
    return {
      open: this.fricheOpen,
      active: this.inFriche,
      parcel: st && !st.over ? st.parcel : 0,
      reserve: st?.reserve ?? 0,
      over: st?.over ?? false,
      score: st ? fricheScore(st) : null,
      best: this.adv.friche ?? null,
      newRecord: this.fricheRecordNow,
    };
  }

  private loadFriche(): FricheState | null {
    try {
      return parseFriche(storage()?.getItem(FRICHE_KEY) ?? null);
    } catch {
      return null;
    }
  }

  private saveFriche(): void {
    if (!this.writable || !this.friche) return;
    try {
      storage()?.setItem(FRICHE_KEY, JSON.stringify(this.friche));
    } catch {
      /* quota : la partie de Friche n'est pas gardée */
    }
  }

  /** Entre dans la Friche : reprend la partie en cours, sinon en commence une. */
  enterFriche(): boolean {
    if (this.phase === 'flight' || this.phase === 'door' || !this.fricheOpen) return false;
    if (this.inFriche) return true;
    if (this.inSide) this.exitSide();
    let st = this.friche ?? this.loadFriche();
    if (!st || st.over) st = newFriche(fnv1a32(`boingarden|friche|${this.now()}|${this.adv.launches}`));
    this.friche = st;
    this.saveFriche();
    this.fricheStep = null;
    this.fricheRecordNow = false;
    this.adventure = this.run;
    this.side = 'friche';
    this.run = fricheRun(st, this.adventure);
    this.resetTransient();
    audio.play('relay');
    this.enterAim(true);
    this.ui.showArrival(this.run.biome.id, 'friche');
    return true;
  }

  /** Nouvelle partie de Friche après le bilan. */
  fricheRestart(): void {
    if (!this.inFriche || this.phase === 'flight' || this.phase === 'door') return;
    this.exitSide();
    this.friche = null;
    try {
      storage()?.removeItem(FRICHE_KEY);
    } catch {
      /* rien */
    }
    this.enterFriche();
  }

  /** Porte de parcelle franchie : la suivante, même équipement, réserve rechargée. */
  private fricheNext(): void {
    const st = this.friche;
    const adv = this.adventure;
    if (!st || !adv) return;
    const refill = this.fricheStep?.refill ?? 0;
    this.fricheStep = null;
    this.run = fricheRun(st, adv);
    this.resetTransient();
    audio.play('relay');
    this.enterAim(true);
    this.ui.showArrival(this.run.biome.id, 'friche', refill);
  }

  /** Fin d'un lancer de Friche : jardin gardé, porte, fin de partie et record. */
  private fricheLanded(): void {
    const st = this.friche;
    const adv = this.adventure;
    if (!st || !adv || !this.last) return;
    // pas de spores dans la Friche : le record est la seule récompense
    this.run.spores = adv.spores;
    st.garden = packGarden(this.run.garden);
    this.fricheStep = fricheLanded(st, this.last.x, this.last.door);
    if (this.fricheStep.over) {
      const sc = fricheScore(st);
      this.fricheRecordNow = betterRecord(sc, adv.friche ?? null);
      if (this.fricheRecordNow) adv.friche = sc;
    }
    this.saveFriche();
  }

  private resetTransient(): void {
    this.last = null;
    this.tour = null;
    this.relayRise = null;
    this.capGhost = null;
    this.mviews.prune(new Set());
    this.juice.clear();
  }

  /** Effacer la sauvegarde (après double confirmation) : partie neuve, options gardées en mémoire. */
  eraseSave(): void {
    const st = storage();
    this.adventure = null;
    this.side = null;
    this.friche = null;
    this.fricheStep = null;
    this.winter = null;
    this.dailyDef = null;
    this.daily = emptyDaily();
    rollDay(this.daily, dateKeyOf(this.now()));
    for (const k of [SAVE_KEY, FLIGHT_KEY, CORRUPT_KEY, DAILY_KEY, FRICHE_KEY, WINTER_KEY]) {
      try {
        st?.removeItem(k);
      } catch {
        /* rien */
      }
    }
    this.ghosts.clear();
    this.run = newRun(BIOME_1);
    this.writable = true;
    this.loadStatus = 'new';
    this.last = null;
    this.pending = null;
    this.tour = null;
    this.relayRise = null;
    this.capGhost = null;
    this.mviews.prune(new Set());
    this.juice.clear();
    this.playMs = 0;
    // pétales et tenues font partie de la progression : effacés aussi
    this.options = { ...this.options, petals: [], hat: null, trail: null };
    this.enterAim(true);
  }

  /** Voyage vers un biome ouvert (porte franchie ou carte) : jardin du biome, lance-pierre, objectifs. */
  travel(id: BiomeId): boolean {
    if (this.phase === 'flight' || this.phase === 'door') return false;
    if (this.inSide) {
      this.exitSide();
      if (id === this.run.biome.id) return true;
    }
    if (!switchBiome(this.run, id)) return false;
    this.resetTransient();
    audio.play('relay');
    this.save();
    this.enterAim(true);
    this.ui.showArrival(id);
    return true;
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
    // jardin du jour et Friche : pas d'achat en cours de partie
    if (this.inSide) {
      audio.play('deny');
      return { ok: false, id, reason: 'locked' };
    }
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
    // Chapeau large : l'ancien contour reste dessiné, puis s'efface après la fermeture de la boutique
    if (id === 'wideCap') {
      const old = this.capGhost?.r ?? before;
      this.capGhost = { r: old, at: now, shown: false };
    }
    this.checkAch();
    return o;
  }

  /** Contour pointillé des chapeaux avant l'achat de Chapeau large : la différence se voit. */
  /** Acte 2 : neige sur le sol (bourrelets fixes) et flocons qui tombent (positions tirées du temps, sans état). */
  private drawSnow(g: Phaser.GameObjects.Graphics, v: ViewRect, px: number, time: number, flakes = true): void {
    const w = v.right - v.left;
    g.fillStyle(0xf7fbff).fillRect(v.left - 1, -4 * px, w + 2, 12 * px);
    const s0 = Math.floor(v.left / 1.3) - 1;
    for (let j = s0; j <= Math.ceil(v.right / 1.3) + 1; j++) {
      const q = Math.abs(Math.sin(j * 12.9898) * 43758.5453) % 1;
      g.fillStyle(0xffffff).fillEllipse(j * 1.3, -4 * px, 1.1 + q * 0.8, (10 + 8 * q) * px);
    }
    g.lineStyle(2 * px, 0x9cc7e6, 0.8).lineBetween(v.left - 1, 8 * px, v.right + 1, 8 * px);
    if (this.juice.reduced || !flakes) return;
    // flocons : 40 par écran, chute lente et balancement
    const H = v.top;
    for (let i = 0; i < 40; i++) {
      const fx = (i * 0.6180339 * w + time / (2600 + i * 37)) % w;
      const fall = ((time / (5200 + (i % 7) * 400) + i * 0.37) % 1) * H;
      const x = v.left + fx + 0.4 * Math.sin(time / 900 + i);
      const y = -H + fall;
      g.fillStyle(0xffffff, 0.85).fillCircle(x, y, (2 + (i % 3)) * px);
    }
  }

  /** Cœur du souvenir (acte 2) : flotte doucement au-dessus du premier champignon. */
  private drawHeart(g: Phaser.GameObjects.Graphics, x: number, h: number, px: number, time: number): void {
    const bob = this.juice.reduced ? 0 : 0.12 * Math.sin(time / 420);
    const y = -(h + bob);
    const s = 16 * px;
    g.fillStyle(0xff6f9e, 1);
    g.fillCircle(x - s * 0.5, y - s * 0.25, s * 0.55);
    g.fillCircle(x + s * 0.5, y - s * 0.25, s * 0.55);
    g.fillTriangle(x - s * 1.02, y - s * 0.05, x + s * 1.02, y - s * 0.05, x, y + s * 1.05);
    g.fillStyle(0xffffff, 0.7).fillCircle(x - s * 0.62, y - s * 0.42, s * 0.18);
  }

  /** Glace d'un chapeau gelé (acte 2) : couche bleutée translucide, reflet, givre au bord et petites stalactites. */
  private drawIce(g: Phaser.GameObjects.Graphics, x: number, h: number, r: number, px: number, time: number): void {
    const y0 = -h;
    const path = () => {
      g.beginPath();
      g.moveTo(x - r * 1.02, y0);
      for (let k = 1; k <= 18; k++) {
        const a = Math.PI * (1 - k / 18);
        g.lineTo(x + Math.cos(a) * r * 1.02, y0 - Math.sin(a) * r * 1.02);
      }
      g.closePath();
    };
    // M67 : la glace doit se voir de loin et en niveaux de gris : coque cyan franche, contour foncé, reflets, grosses stalactites
    g.fillStyle(0x7fd8ff, 0.58);
    path();
    g.fillPath();
    g.lineStyle(4.5 * px, 0x2a7fc8, 1);
    path();
    g.strokePath();
    g.lineStyle(2 * px, 0xffffff, 0.8);
    g.beginPath();
    for (let k = 3; k <= 9; k++) {
      const a = Math.PI * (1 - k / 18);
      const px2 = x + Math.cos(a) * r * 0.86;
      const py2 = y0 - Math.sin(a) * r * 0.86;
      if (k === 3) g.moveTo(px2, py2);
      else g.lineTo(px2, py2);
    }
    g.strokePath();
    // reflets en diagonale qui brillent lentement
    const sh = this.juice.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time / 600 + x);
    g.fillStyle(0xffffff, 0.45 + 0.4 * sh);
    const d = r * 0.12;
    g.fillTriangle(x - r * 0.5, y0 - r * 0.2, x - r * 0.5 + d, y0 - r * 0.2, x - r * 0.1 + d, y0 - r * 0.78);
    g.fillTriangle(x - r * 0.5, y0 - r * 0.2, x - r * 0.1, y0 - r * 0.78, x - r * 0.1 + d, y0 - r * 0.78);
    g.fillStyle(0xffffff, 0.3 + 0.3 * sh).fillCircle(x + r * 0.05, y0 - r * 0.72, r * 0.06);
    // stalactites sous le bord, avec un contour
    for (const f of [-0.72, -0.36, 0, 0.36, 0.72]) {
      const ix = x + f * r;
      const len = r * (0.32 + 0.14 * Math.abs(Math.sin(f * 7 + 1)));
      const w = r * 0.09;
      g.fillStyle(0xe6f6ff, 1).fillTriangle(ix - w, y0, ix + w, y0, ix, y0 + len);
      g.lineStyle(1.5 * px, 0x2a7fc8, 0.9).strokeTriangle(ix - w, y0, ix + w, y0, ix, y0 + len);
    }
    // scintillement : une petite étoile qui passe d'un bord à l'autre
    if (!this.juice.reduced) {
      const ph = (time / 1400 + x * 0.37) % 1;
      if (ph < 0.25) {
        const a = Math.PI * (0.85 - ph * 2.8);
        const sx = x + Math.cos(a) * r * 0.95;
        const sy = y0 - Math.sin(a) * r * 0.95;
        const k = Math.sin((ph / 0.25) * Math.PI) * r * 0.16;
        g.fillStyle(0xffffff, 1);
        g.fillTriangle(sx - k, sy, sx + k, sy, sx, sy - k * 0.25);
        g.fillTriangle(sx, sy - k, sx, sy + k, sx + k * 0.25, sy);
        g.fillTriangle(sx - k, sy, sx + k, sy, sx, sy + k * 0.25);
        g.fillTriangle(sx, sy - k, sx, sy + k, sx - k * 0.25, sy);
      }
    }
  }

  private drawCapGhost(g: Phaser.GameObjects.Graphics, time: number, px: number, left: number, right: number): void {
    const cg = this.capGhost;
    if (!cg) return;
    const cv = this.ctx.view;
    if (this.ui.modal === 'shop') cg.at = time;
    else if (!cg.shown) {
      // boutique fermée : on rejoue l'élargissement pour qu'il se voie sans le panneau
      cg.shown = true;
      for (let i = 0; i < cv.ids.length; i++)
        if (cv.r[i] > (cg.r.get(cv.ids[i]) ?? cv.r[i]) + 1e-9) this.mviews.squash(cv.ids[i], time + i * 25, 0.9);
    }
    const a = 1 - (time - cg.at) / GHOST_MS;
    if (a <= 0) {
      this.capGhost = null;
      return;
    }
    for (let i = 0; i < cv.ids.length; i++) {
      const r0 = cg.r.get(cv.ids[i]);
      if (r0 === undefined || r0 >= cv.r[i] - 1e-9) continue;
      const x = cv.x[i];
      if (x + cv.r[i] < left || x - cv.r[i] > right) continue;
      const y0 = -cv.h[i];
      // demi-cercle en tirets : ancien bord du chapeau
      const n = 18;
      for (let k = 0; k < n; k += 2) {
        const t0 = Math.PI * (1 - k / n);
        const t1 = Math.PI * (1 - (k + 1) / n);
        const ax = x + Math.cos(t0) * r0;
        const ay = y0 - Math.sin(t0) * r0;
        const bx = x + Math.cos(t1) * r0;
        const by = y0 - Math.sin(t1) * r0;
        g.lineStyle(6 * px, PAL.outline, 0.5 * a).lineBetween(ax, ay, bx, by);
        g.lineStyle(3 * px, 0xffffff, 0.95 * a).lineBetween(ax, ay, bx, by);
      }
    }
  }

  // ---------- mise en page ----------
  private layout(): void {
    const d = this.dpr();
    this.vp = computeViewport(this.scale.width / d, this.scale.height / d, d);
    this.uiCam.setSize(this.scale.width, this.scale.height);
    this.cameras.main.setSize(this.scale.width, this.scale.height);
    for (const o of [this.arrow, this.gauge, this.tipText, this.perfectText, this.gainText]) o.setScale(d);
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
        this.relaunch();
      }
    });
    this.input.on(IE.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
      if (!this.drag || this.phase !== 'aim') return;
      const d = this.dpr();
      this.aim = this.snapAim(
        aimFromDrag(p.x / d - this.drag.x, p.y / d - this.drag.y, this.vp.deadZone, this.vp.maxDrag),
      );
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
      this.relaunch();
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

  /**
   * Cran : un tirage tout près du lancer précédent (même lance-pierre) reprend exactement la même entrée.
   * Pas au lancer du jour (épreuve d'adresse) ni pendant l'aide des premiers lancers.
   */
  private snapAim(a: LaunchInput | null): LaunchInput | null {
    const last = this.inDaily || aimAssistActive(this.run) ? null : (this.ghosts.get(this.ghostKey())?.input ?? null);
    const was = this.aimSnapped;
    const r = snapToLast(a, last, was);
    this.aimSnapped = r.snapped;
    if (r.snapped && !was) {
      audio.play('aimClick');
      try {
        navigator.vibrate?.(8);
      } catch {
        /* pas de vibreur */
      }
    }
    return r.aim;
  }

  get aimLocked(): boolean {
    return this.aimSnapped && this.phase === 'aim';
  }

  cancelAim(): void {
    this.drag = null;
    this.aim = null;
    this.aimSnapped = false;
    this.refreshAimPath();
    this.updateStretch();
  }

  private unlockAudio(): void {
    if (audio.unlocked) return;
    audio.unlock();
    audio.startMusic();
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
    this.ctx = flightContextOf(this.run, this.comfort);
  }

  /** Relance depuis le bandeau de résultat ou l'écran de fin de biome. */
  relaunch(): void {
    if (this.inDaily && this.daily.used >= DAILY_LAUNCHES) {
      // 5 essais faits : toucher ouvre le bilan au lieu d'un 6e essai
      if (this.phase === 'result' && !this.ui.modal) this.ui.openDailyEnd();
      return;
    }
    if (this.inFriche && this.friche?.over) {
      if (this.phase === 'result' && !this.ui.modal) this.ui.openFricheEnd();
      return;
    }
    if (this.phase === 'result') this.enterAim(false);
  }

  private enterAim(first: boolean): void {
    this.phase = 'aim';
    // acte 2 : musique d'hiver jusqu'au Printemps du biome
    audio.setMusicMood(this.run.winter && !this.run.doorReached ? 'winter' : 'summer');
    this.aimSnapped = false;
    this.ghostAimAt = -1;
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
    if (!aimAssistActive(this.run)) return a;
    const r = aimAssistPick(this.ctx, a, this.aimKeepCap);
    this.aimKeepCap = r.cap;
    return r.input;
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
    if (this.ghostAimAt < 0) this.ghostAimAt = this.time.now;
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
    // jardin du jour : jamais de 6e essai (le bilan s'ouvre 0,7 s après le 5e)
    if (this.inDaily && this.daily.used >= DAILY_LAUNCHES) return;
    if (this.inFriche && !this.friche?.reserve) return;
    const input = raw ? a : this.effectiveAim(a);
    createFlight(this.ctx, input, this.flight);
    this.prev.copyFrom(this.flight);
    this.iceGlides = 0;
    if (this.inDaily) {
      // l'essai du jour est consommé au lâcher (recharger ne le rend pas)
      this.pending = null;
      this.daily.used++;
      this.saveDaily();
    } else if (this.inFriche && this.friche) {
      // la graine de Friche est débitée au lâcher (recharger ne la rend pas)
      this.pending = null;
      fricheLaunch(this.friche);
      this.saveFriche();
    } else if (this.inWinter) {
      // hiver : un vol interrompu est simplement perdu (rien n'est débité)
      this.pending = null;
    } else this.pending = this.writable ? startPendingFlight(storage(), this.run, input, this.comfort) : null;
    this.acc = 0;
    this.touchQueue.length = 0;
    this.touchTicks = [];
    this.lastInputs = { input, touches: this.touchTicks };
    this.ghostRec = [this.flight.x, this.flight.y];
    this.flightFlaps = 0;
    this.phase = 'flight';
    this.flightSky = this.ctx.sky;
    this.launchAt = this.time.now;
    this.tour = null;
    this.pathPts = 0;
    this.drag = null;
    this.aim = null;
    this.updateStretch();
    this.juice.release(this.ctx.slingX, (input.powerPermille - 300) / 700);
    audio.startLoop('flightLoop');
    audio.setMusicIntensity(1);
    this.markerFrom = null;
    const c = this.coach;
    c.perfect = perfectCoachOn(this.tips, this.run.launches);
    c.perfectCounted = false;
    c.flapTipAt = -1e9;
    c.flapTipDone = false;
    c.flapSlow = false;
    c.missAt = -1e9;
    c.lastBounceTick = -1;
    c.perfectAt = -1e9;
    this.chain.n = 0;
    this.predictLanding();
  }

  private predictLanding(): void {
    const r = predictPath(this.ctx, this.flight, 1, 1000, this.path);
    this.landX = r.landX;
    this.landY = r.landY;
    this.landCapId = r.hitMushroomId;
    this.landTick = r.landTick;
  }

  private endFlight(): void {
    const f = this.flight;
    const now = this.time.now;
    audio.stopLoop('flightLoop');
    audio.setMusicIntensity(0);
    const before = new Map(this.run.garden.mushrooms.map((m) => [m.id, m.mass] as const));
    const firstLaunch = this.run.launches === 0;
    this.ghostRec.push(f.x, f.y);
    this.ghosts.set(this.ghostKey(), { pts: this.ghostRec, endX: f.x, endY: f.y, input: this.lastInputs?.input });
    this.ghostRec = [];
    const from = slingX(this.run);
    this.last = endLaunch(this.run, f.x, f.phase === 'door', f.bounces, {
      perfects: f.perfects,
      bubbles: popcount(f.bubblesMask),
      wind: popcount(f.windMask),
      vault: passagesCrossed(this.run.biome, from, Math.min(f.x, this.run.biome.length)),
      ticks: f.tick,
      puffs: f.puffs,
      golden: f.golden,
      nowMs: this.playMs,
      thawed: thawedIds(f, this.ctx),
    });
    this.lastThaws = thawedIds(f, this.ctx).length;
    if (this.inDaily) this.dailyLanded();
    else if (this.inFriche) this.fricheLanded();
    else if (this.inWinter) this.winterLandedNow();
    if (!this.inFriche && !this.inWinter)
      this.checkAch({
        bounces: f.bounces,
        perfects: f.perfects,
        ticks: f.tick,
        flaps: this.flightFlaps,
        door: f.phase === 'door',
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
    if (this.last.completed.length && !this.inSide) this.time.delayedCall(500, () => audio.play('goalDone'));
    if (this.last.door) {
      this.phase = 'door';
      this.doorAt = now;
      audio.play('door');
    } else this.enterResult(now);
  }

  /** Fin d'un essai du jour : meilleur, jardin, récompense unique au dernier essai. */
  private dailyLanded(): void {
    const d = this.daily;
    const adv = this.adventure;
    if (!adv || !this.last) return;
    d.best = Math.max(d.best, this.last.x);
    d.garden = packGarden(this.run.garden);
    // les spores du jardin du jour ne comptent pas : seule la récompense du 5e essai va à l'aventure
    this.run.spores = adv.spores;
    if (d.used >= DAILY_LAUNCHES && !d.rewarded) {
      d.rewarded = true;
      this.dailyGot = dailyReward(adv.unlocked);
      adv.spores += this.dailyGot;
      this.run.spores = adv.spores;
    }
  }

  /** Succès (GDD 9.2) : vérifiés sur la partie d'aventure après chaque lancer et chaque achat. */
  private flightFlaps = 0;
  private checkAch(l: Partial<AchievementLaunch> = {}): void {
    const got = checkAchievements(this.adv, {
      bounces: 0,
      perfects: 0,
      ticks: 0,
      flaps: 1,
      door: false,
      daily: this.inDaily,
      dailyStreak: dailyStreak(this.daily),
      garden: this.run.garden,
      ...l,
    });
    if (got.length) this.ui.showAchievements(got);
  }

  private enterResult(now: number): void {
    this.phase = 'result';
    this.resultAt = now;
    if (this.inDaily) {
      if (this.daily.used >= DAILY_LAUNCHES)
        this.time.delayedCall(700, () => {
          if (!this.ui.modal && this.inDaily) this.ui.openDailyEnd();
        });
      return;
    }
    if (this.inFriche) {
      // la Friche passe avant fin de jeu et porte : une porte de parcelle mène à la suivante
      if (this.fricheStep?.next) this.fricheNext();
      else if (this.fricheStep?.over)
        this.time.delayedCall(700, () => {
          if (!this.ui.modal && this.inFriche) this.ui.openFricheEnd();
        });
      return;
    }
    if (this.inWinter) {
      // acte 2 : la porte du Pré d'hiver, c'est le Printemps
      if (this.springNow) this.ui.openSpring();
      this.springNow = false;
      return;
    }
    if (this.last?.finishedNow) this.ui.openEnd();
    else if (this.last?.door && this.last.doorGain > 0) this.ui.openDoor();
  }

  /** Moment où une graine apparaît, pour qu'un sauvage pousse quand la caméra passe au-dessus. */
  private sproutTime(x: number, wild: boolean, now: number, i: number): number {
    const res = this.last;
    if (wild && this.tour && x > this.tour.fromX) {
      const u = (x - this.tour.fromX) / (this.tour.farX - this.tour.fromX);
      return this.tour.start + u * TOUR_OUT_MS + 120;
    }
    if (wild && res?.relayLitNow && this.relayRise !== null && x > slingX(this.run) - 1)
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
    if (paused !== this.wasPaused) {
      this.wasPaused = paused;
      if (this.phase === 'flight') {
        if (paused) {
          audio.stopLoop('flightLoop');
          audio.setMusicIntensity(0);
        } else {
          audio.startLoop('flightLoop');
          audio.setMusicIntensity(1);
        }
      }
    }
    if (!paused && document.visibilityState !== 'hidden') this.playMs += Math.min(delta, 250);
    if (this.phase === 'flight' && !paused) this.tickFlight(time, delta);
    this.updateCoach(time, delta);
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
    // ralenti d'apprentissage : seule l'horloge de la boucle ralentit, les touchers restent datés au bon pas
    const scale = this.timeScale * this.gameSpeed * this.coachSlow;
    this.acc += this.juice.consumeFreeze(Math.min(delta, 100)) * scale;
    while (this.acc >= DT_MS && this.flight.phase === 'flying' && !this.juice.frozen) {
      const stepEnd = time - (this.acc - DT_MS) / scale;
      let touch = false;
      if (this.scriptedTicks) touch = this.scriptedTicks.includes(this.flight.tick);
      // crochet de test (captures de la page itch.io) : toucher juste avant chaque contact prévu
      else if (this.autoPerfect) {
        const f0 = this.flight;
        if (this.landCapId !== null) touch = this.landTick - f0.tick === 3;
        else touch = f0.vy < 0 && f0.y < 1.6 && f0.flapsLeft > 0 && f0.tick % 6 === 0;
      } else if (this.touchQueue.length && this.touchQueue[0] <= stepEnd) {
        this.touchQueue.shift();
        touch = true;
      }
      if (touch) {
        this.touchTicks.push(this.flight.tick);
        if (this.pending) addPendingTouch(storage(), this.pending, this.flight.tick);
        this.session.taps++;
      }
      // pour l'indice « toucher manqué » : contact prévu et dernier rebond, avant ce pas
      const capAhead = this.landCapId !== null ? this.landTick - this.flight.tick : null;
      const sinceBounce = this.coach.lastBounceTick >= 0 ? this.flight.tick - this.coach.lastBounceTick : null;
      this.prev.copyFrom(this.flight);
      stepFlight(this.flight, this.ctx, touch, this.simEvents);
      this.acc -= DT_MS;
      this.checkPetals(this.prev, this.flight, time);
      if (this.flight.tick % GHOST_EVERY === 0) this.ghostRec.push(this.flight.x, this.flight.y);
      let replan = false;
      let flapped = false;
      const f = this.flight;
      for (const e of this.simEvents) {
        this.juice.onSim(e, { x: f.x, y: f.y, vx: f.vx, vy: f.vy, bounces: f.bounces }, time);
        this.specials.onSim(e, time);
        if (e.t === 'glide') this.iceGlides++;
        if (e.t === 'bounce') {
          replan = true;
          this.onBounce(e.perfect, e.streak, time);
        } else if (e.t === 'flap') {
          replan = true;
          flapped = true;
          this.session.flaps++;
          this.flightFlaps++;
          this.onFlap(capAhead, sinceBounce, time);
        } else if (e.t === 'dive') {
          replan = true;
        } else if (e.t === 'perfectArmed') {
          // l'anneau éclate en or sur le point de contact
          this.juice.ring(this.landX, this.landY, 18, 46, 260, PAL.gold, 7);
          this.juice.ring(this.landX, this.landY, 8, 30, 200, PAL.air, 4);
        } else if (e.t === 'good') {
          // « bon » : la série tient, en plus discret que le parfait (anneau clair, note douce)
          const gx = e.late ? f.x : this.landX;
          const gy = e.late ? f.y : this.landY;
          this.juice.ring(gx, gy, 10, 30, 220, PAL.air, 4);
          audio.play('good', { streak: e.streak });
          this.comfortTry(false); // parfait manqué de peu
          if (e.late) {
            this.chain.n = e.streak;
            this.chain.at = time;
          }
        } else if (e.t === 'dewSave') {
          // la goutte de rosée a gardé la série
          this.chain.n = e.streak;
          this.chain.at = time;
        } else if (e.t === 'spore' && e.kind === 1 && !this.inSide) {
          this.pops.push({ x: f.x, y: f.y, at: time, n: scaledGain(TUNING.skyGoldValue * this.run.biome.multiplier) });
          if (this.pops.length > this.popTexts.length) this.pops.shift();
        } else if (e.t === 'arcDone' && !this.inSide) {
          this.pops.push({
            x: f.x,
            y: f.y,
            at: time,
            n: scaledGain(e.bonus * TUNING.skyPuffValue * this.run.biome.multiplier),
          });
          if (this.pops.length > this.popTexts.length) this.pops.shift();
        } else if (e.t === 'tapIgnored' && !this.prev.perfectArmed) this.onMiss(capAhead, sinceBounce, time);
      }
      this.simEvents.length = 0;
      if (replan && this.flight.phase === 'flying') {
        const from = { x: this.landX, y: this.landY, at: time };
        this.predictLanding();
        if (flapped) {
          // le marqueur de chute glisse vers sa nouvelle place
          this.markerFrom = from;
          this.juice.ring(this.landX, this.landY, 8, 40, 320, PAL.air, 4);
        }
      }
    }
    if (this.flight.phase !== 'flying') {
      this.prev.copyFrom(this.flight);
      this.scriptedTicks = null;
      this.endFlight();
    }
  }

  private onBounce(perfect: boolean, streak: number, time: number): void {
    const c = this.coach;
    c.lastBounceTick = this.flight.tick;
    // chaque rebond rapporte 2 × M spores : on le montre là où il a lieu (pas au lancer du jour, sans spores)
    const n = Math.max(1, Math.round(2 * this.run.biome.multiplier * TUNING.gainK));
    if (!this.inSide) this.pops.push({ x: this.flight.x, y: this.flight.y, at: time, n });
    if (this.pops.length > this.popTexts.length) this.pops.shift();
    if (!this.inSide && time - this.lastTickAt > 80) {
      this.lastTickAt = time;
      // une octave au plus (5 notes de la gamme), comme le décompte de fin de lancer
      audio.play('sporeTick', { index: 2 * Math.min(this.flight.bounces - 1, 5) });
    }
    this.chain.n = streak;
    this.chain.at = time;
    if (!perfect) return;
    this.comfortTry(true);
    this.session.perfects++;
    this.tips.perfectOk++;
    c.perfectAt = time;
    c.perfectX = this.flight.x;
    c.perfectY = this.flight.y;
    c.perfectWing = this.flight.flapsLeft > this.prev.flapsLeft;
    c.perfectK =
      TUNING.perfectGain +
      TUNING.tempoPerfectGain * this.run.levels.tempo +
      TUNING.perfectStreakStep * Math.min(streak - 1, TUNING.perfectStreakCap);
    // premier lancer : aucun mot (GDD 2), seuls les gains chiffrés s'affichent
    c.perfectWords = this.run.launches > 0;
  }

  private onFlap(capAhead: number | null, sinceBounce: number | null, time: number): void {
    const c = this.coach;
    if (flapCoachOn(this.tips, this.run.levels.flaps)) this.tips.flapOk++;
    if (c.flapTipAt > 0) c.flapTipDone = true;
    c.flapSlow = false;
    if (missedPerfect(capAhead, sinceBounce, this.ctx.loadout.perfectWindowTicks)) this.comfortTry(false);
    this.onMiss(capAhead, sinceBounce, time);
  }

  /** M48 : 8 parfaits ratés sur 10 dans les 3 premières minutes → une seule suggestion discrète, jamais d'aide imposée. */
  private comfortTry(ok: boolean): void {
    const t = this.tips;
    if (t.comfortHint > 0 || this.comfort > 1 || this.inSide || this.playMs > COMFORT_HINT_MS) return;
    this.comfortLog.push(ok);
    if (this.comfortLog.length > 10) this.comfortLog.shift();
    if (!comfortHintDue(this.comfortLog)) return;
    t.comfortHint = 1;
    this.comfortHintPending = true;
  }

  /** Toucher trop tôt ou trop tard pour le rebond parfait : petit indice, une seule fois. */
  private onMiss(capAhead: number | null, sinceBounce: number | null, time: number): void {
    if (!missTipOn(this.tips, this.run.launches)) return;
    if (!missedPerfect(capAhead, sinceBounce, this.ctx.loadout.perfectWindowTicks)) return;
    this.tips.missSeen++;
    this.coach.missAt = time;
  }

  /** Indices et ralenti d'apprentissage, une fois par image. */
  /**
   * Anneau décalé du retard d'entrée : un toucher fait pendant cette image est daté au pas qui suit l'affichage
   * (reste de l'accumulateur + environ une demi-image). L'or annonce donc le pas où le toucher sera vraiment pris.
   */
  private ringWithLag(tick: number, frac: number, delta: number): RingState {
    if (this.landCapId === null) return { visible: false, gold: false, k: 0 };
    const perFrame = (Math.min(delta, 100) * this.timeScale * this.gameSpeed * this.coachSlow) / DT_MS;
    const lag = Math.max(0, Math.round(this.acc / DT_MS + 0.5 * perFrame));
    const r = timingRing(this.landTick, tick + lag, frac, this.ctx.loadout.perfectWindowTicks);
    if (!r.visible && this.landTick > tick) return { visible: true, gold: false, k: 0 };
    return r;
  }

  private updateCoach(time: number, delta: number): void {
    const f = this.flight;
    const c = this.coach;
    const flying = this.phase === 'flight' && f.phase === 'flying';
    const a = flying ? Math.min(1, this.acc / DT_MS) : 1;
    this.ring = flying
      ? f.perfectArmed
        ? { visible: this.landCapId !== null, gold: true, k: 0 }
        : this.ringWithLag(f.tick, a, delta)
      : { visible: false, gold: false, k: 0 };
    if (c.perfect && this.tips.perfectOk >= 3) c.perfect = false;
    if (flying && c.perfect && this.ring.visible && !c.perfectCounted) {
      c.perfectCounted = true;
      this.tips.perfectSeen++;
    }
    // battement : quand la graine redescend vers le sol alors qu'il reste un battement
    if (
      flying &&
      c.flapTipAt < 0 &&
      flapCoachOn(this.tips, this.run.levels.flaps) &&
      f.flapsLeft > 0 &&
      !f.flapUsedSinceBounce &&
      !f.perfectArmed &&
      f.vy <= 0 &&
      this.landCapId === null
    ) {
      c.flapSlow = this.tips.flapSeen === 0;
      this.tips.flapSeen++;
      c.flapTipAt = time;
    }
    let target = 1;
    if (flying && !this.juice.reduced) {
      if (c.perfect && this.ring.visible) target = PERFECT_SLOW;
      if (c.flapSlow && time - c.flapTipAt < FLAP_SLOW_MS) target = Math.min(target, FLAP_SLOW);
    }
    this.coachSlow += (target - this.coachSlow) * (1 - Math.exp(-delta / 70));
    if (Math.abs(this.coachSlow - target) < 0.01) this.coachSlow = target;
  }

  /** Indice affiché maintenant, s'il y en a un. */
  private activeTip(time: number): 'perfect' | 'flap' | 'miss' | null {
    if (this.phase !== 'flight') return null;
    const c = this.coach;
    if (c.perfect && this.ring.visible && !this.flight.perfectArmed) return 'perfect';
    if (c.flapTipAt > 0 && !c.flapTipDone && time - c.flapTipAt < FLAP_TIP_MS && !this.flight.flapUsedSinceBounce)
      return 'flap';
    if (time - c.missAt < MISS_TIP_MS) return 'miss';
    return null;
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
      const lim = half * (1 - 2 * SEED_EDGE);
      this.cam.x = Math.min(Math.max(this.cam.x, s.x - lim), s.x + lim);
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
    this.seedImg.setVisible(false);
    this.relayG.clear();
    g.clear();
    this.cloudPool.begin();
    this.propPool.begin();
    const winter = !!this.run.winter && !this.run.doorReached; // après le Printemps, le Pré reprend ses couleurs
    const theme = winter ? winterTheme(b.id) : THEMES[b.id];
    this.meadow.theme = theme;
    this.meadow.placeClouds(v);
    this.cloudPool.end();
    this.meadow.ponds = b.ponds;
    this.meadow.frozenPonds = winter;
    const illustrated = this.hillsFar.length > 0 && this.hillsNear.length > 0;
    this.meadow.drawBack(this.back, v, !illustrated);
    if (illustrated) {
      // collines illustrées propres au biome (M22-M24), sinon celles du Pré teintées
      const wKey = `w${b.id}`;
      const wArt = winter && this.textures.exists(`bg-far-${wKey}`) && this.textures.exists(`bg-near-${wKey}`);
      const key = wArt ? wKey : String(b.id);
      const own = this.textures.exists(`bg-far-${key}`) && this.textures.exists(`bg-near-${key}`);
      const skin = (imgs: Phaser.GameObjects.Image[], tex: string) => {
        for (const im of imgs) if (im.texture.key !== tex) im.setTexture(tex);
      };
      skin(this.hillsFar, own ? `bg-far-${key}` : 'bg-far');
      skin(this.hillsNear, own ? `bg-near-${key}` : 'bg-near');
      // hauteur à l'écran : Pré d'hiver réglé à la main (M64) ; Marais, Crêtes, Grotte d'hiver (M65) gardent
      // l'échelle des collines d'été du biome (même largeur de motif)
      const hOf = (k: string) => this.textures.get(k).getSourceImage().height;
      const wK = (layer: 'far' | 'near', base: number, pre: number) =>
        b.id === 1 ? pre : Math.min(base, (base * hOf(`bg-${layer}-${wKey}`)) / hOf(`bg-${layer}-${b.id}`));
      this.meadow.placeHills(
        this.hillsFar,
        v,
        0.12,
        own ? (wArt ? wK('far', 0.5, 0.36) : 0.5) : 0.6,
        own && !winter ? 0xffffff : wArt ? 0xffffff : theme.tintFar,
      );
      this.meadow.placeHills(
        this.hillsNear,
        v,
        0.3,
        own ? (wArt ? wK('near', 0.3, 0.26) : 0.3) : 0.34,
        own ? (wArt ? 0xffffff : (theme.artNear ?? 0xffffff)) : theme.tintNear,
      );
    }
    this.mistG.clear();
    this.meadow.drawMist(this.mistG, v);
    if (winter && !this.textures.exists(`bg-far-w${b.id}`)) {
      // voile de givre sur les collines sans image d'hiver dédiée (Marais, Crêtes, Grotte)
      const top = -v.top - 1;
      this.mistG.fillGradientStyle(0xeef7ff, 0xeef7ff, 0xf4faff, 0xf4faff, 0.25, 0.25, 0.6, 0.6);
      this.mistG.fillRect(v.left - 1, top, v.right - v.left + 2, v.top + 1);
    }
    this.meadow.drawGround(g, v, b.length);
    if (winter) this.drawSnow(g, v, px, time, !b.vault);
    if (b.wind.length) this.meadow.drawWind(g, b.wind, TUNING.windY, v, time);
    b.updrafts?.forEach(([a, e], i) => {
      const spent = this.phase !== 'aim' && ((this.flight.updraftMask >> i) & 1) === 1;
      this.meadow.drawUpdraft(g, a, e, TUNING.windY, v, time, spent);
    });
    if (b.vault) {
      const ceil = (x: number) => ceilingAt(b, x);
      this.meadow.drawVault(g, ceil, v);
      b.crystals?.forEach(([a, e], i) => {
        if (e < v.left - 2 || a > v.right + 2) return;
        const spent = this.phase !== 'aim' && ((this.flight.crystalMask >> i) & 1) === 1;
        this.meadow.drawCrystalPlate(g, a, e, ceil, px, time, spent);
      });
    }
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
    this.drawSky(time, px);
    // lance-pierres : élastique tendu vers la graine pendant la visée
    const pose = this.seedPose(time);
    this.drawOutfit(g, pose, time);
    const pouch = this.phase === 'aim' ? { x: pose.x, y: pose.y } : null;
    const sx = slingX(this.run);
    this.meadow.drawSling(g, 0, px, sx === 0 ? pouch : null);
    const rise = this.relayRise === null ? 1 : Math.min(1, Math.max(0, (time - this.relayRise) / RELAY_RISE_MS));
    // relais (aucun au jardin du jour) : lance-pierre debout s'il est allumé, sinon son emplacement
    const lit = this.run.relaysLit;
    b.relays.forEach((rx, i) => {
      if (i >= lit) this.meadow.drawRelaySpot(g, rx, px);
      else if (i < lit - 1 || rise >= 1) this.meadow.drawSling(g, rx, px, sx === rx ? pouch : null);
      else {
        // le dernier allumé sort de terre (dessiné derrière le sol, qui le cache en partie)
        this.relayG.y = 2.4 * (1 - rise) * (1 - rise);
        this.meadow.drawSling(this.relayG, rx, px, null, false);
        this.meadow.drawRelaySpot(g, rx, px);
      }
    });
    // En vol, la graine passe DERRIÈRE les chapeaux : un chapeau ne renvoie qu'une graine qui descend
    // et dont le centre est au-dessus de sa base (bounce.ts). Une graine qui monte, passe sous le bord
    // ou frôle un chapeau sans rebondir semble ainsi passer derrière, et non le toucher.
    this.propPool.end();
    // vague 4 : champignons spéciaux (le pissenlit suit la graine pendant sa poussée)
    this.specials.reduced = this.juice.reduced;
    this.specials.draw(g, this.ctx.specials, v, this.phase === 'aim' ? null : this.flight, pose, time, px);
    const seedBehind = this.phase === 'flight' && pose.r > 0;
    if (seedBehind) this.seedView.draw(g, pose, px, time);
    // champignons : rayon de collision du vol en cours (Chapeau large compris)
    const cv = this.ctx.view;
    this.mviews.bloomFrom = b.gainLength;
    const showTarget = this.phase === 'flight' || (this.phase === 'aim' && this.pathPts > 0);
    this.mushPool.begin();
    for (let i = 0; i < cv.ids.length; i++) {
      const x = cv.x[i];
      if (x + cv.r[i] < v.left || x - cv.r[i] > v.right) continue;
      const m = this.run.garden.mushrooms.find((k) => k.id === cv.ids[i]);
      if (!m) continue;
      this.mviews.draw(g, m, cv.r[i], cv.h[i], time, px, showTarget && this.landCapId === m.id);
      // acte 2 Hiver : glace sur le chapeau tant qu'il n'est pas dégelé (dans ce vol ou avant)
      if (cv.frozen[i] && !((this.phase === 'flight' || this.phase === 'door') && this.flight.thawed[i]))
        this.drawIce(g, x, cv.h[i], cv.r[i], px, time);
    }
    this.mushPool.end();
    // acte 2 : au Printemps, ton tout premier champignon de ce biome est marqué d'un cœur (M62, souvenir)
    const souvX = this.inWinter && this.run.doorReached ? (this.winter?.souvenir ?? -1) : -1;
    if (souvX >= 0 && souvX > v.left - 2 && souvX < v.right + 2) {
      let best = -1;
      for (let i = 0; i < cv.ids.length; i++)
        if (best < 0 || Math.abs(cv.x[i] - souvX) < Math.abs(cv.x[best] - souvX)) best = i;
      if (best >= 0 && Math.abs(cv.x[best] - souvX) < 0.5)
        this.drawHeart(g, cv.x[best], cv.h[best] + cv.r[best] * 0.9 + 0.9, px, time);
    }
    this.drawCapGhost(g, time, px, v.left, v.right);
    this.drawGhost(g, time, px);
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
      // après un battement, le marqueur glisse de l'ancienne place à la nouvelle
      let lx = this.landX;
      let ly = this.landY;
      const mf = this.phase === 'flight' ? this.markerFrom : null;
      if (mf && time - mf.at < 320) {
        const u = (time - mf.at) / 320;
        const e = 1 - (1 - u) * (1 - u);
        lx = mf.x + (lx - mf.x) * e;
        ly = mf.y + (ly - mf.y) * e;
      }
      if (this.landCapId !== null) {
        g.lineStyle(4 * px, PAL.outline).strokeCircle(lx, -ly, TUNING.seedR);
        g.lineStyle(2.5 * px, PAL.aimHit).strokeCircle(lx, -ly, TUNING.seedR);
      } else {
        g.fillStyle(PAL.outline, 0.35).fillEllipse(lx, -2 * px, 26 * px, 8 * px);
        g.lineStyle(3.5 * px, PAL.outline).lineBetween(lx - 7 * px, -16 * px, lx + 7 * px, -2 * px);
        g.lineBetween(lx + 7 * px, -16 * px, lx - 7 * px, -2 * px);
      }
      if (this.phase === 'flight') this.drawTimingRing(g, px, time);
    }
    this.juice.draw(g, px);
    // graine
    if (pose.r > 0 && !seedBehind) this.seedView.draw(g, pose, px, time);
    this.drawDew(g, time, px, pose.x, pose.y, pose.r);
    if (seedBehind && pose.r > TUNING.seedR * 1.15) {
      // graine grossie (petit écran) : sa zone de contact réelle reste lisible
      g.lineStyle(2.5 * px, PAL.outline, 0.7).strokeCircle(pose.x, -pose.y, TUNING.seedR);
    }
    if (pouch) this.meadow.drawSlingFront(g, sx, px, pouch);
    this.drawOverlay();
    this.drawStreak(time, pose.x, pose.y + pose.r);
    this.drawChain(time, pose.x, pose.y, pose.r);
    this.drawCoach(time, pose.x, pose.y, pose.r);
  }

  /**
   * Anneau de timing du rebond parfait sur le point de contact : il se resserre pendant l'approche
   * et devient doré pile pendant la fenêtre où un toucher arme le rebond parfait.
   */
  private drawTimingRing(g: Phaser.GameObjects.Graphics, px: number, time: number): void {
    const rg = this.ring;
    if (!rg.visible) return;
    const base = Math.max(TUNING.seedR, this.vp.seedMinPx / 2 / this.cam.ppm) + 3 * px;
    const x = this.landX;
    const y = -this.landY;
    if (rg.gold) {
      const armed = this.flight.perfectArmed;
      const pulse = armed ? 1 : 1 + 0.08 * Math.sin(time / 30);
      const R = base * 1.25 * pulse;
      g.fillStyle(PAL.gold, armed ? 0.45 : 0.3).fillCircle(x, y, R);
      g.lineStyle(9 * px, PAL.outline).strokeCircle(x, y, R);
      g.lineStyle(6 * px, PAL.gold).strokeCircle(x, y, R);
      return;
    }
    const R = base * (1.25 + 2.6 * rg.k);
    const a = 0.55 + 0.45 * (1 - rg.k);
    g.lineStyle(6 * px, PAL.outline, a * 0.7).strokeCircle(x, y, R);
    g.lineStyle(3.5 * px, PAL.air, a).strokeCircle(x, y, R);
    // repère fixe : la taille que l'anneau aura dans la fenêtre
    g.lineStyle(2 * px, PAL.gold, 0.8).strokeCircle(x, y, base * 1.25);
  }

  /**
   * Ciel habité (GDD 17.1 point 3) : bouffées dorées des arcs (petites) et spores dorées (grosses, brillantes).
   * Une spore prise pendant ce vol disparaît jusqu'au lancer suivant.
   */
  private drawSky(time: number, px: number): void {
    const sg = this.skyG;
    sg.clear();
    this.skyPool.begin();
    // revue vague 3 : pendant le résultat et la porte, garder le ciel du vol (le nouveau est rangé autrement)
    const k = this.phase === 'aim' ? this.ctx.sky : (this.flightSky ?? this.ctx.sky);
    const v = this.viewRect;
    const taken = this.phase === 'aim' ? null : this.flight.skyTaken;
    const img = this.textures.exists('kit-spore');
    const still = this.juice.reduced;
    for (let i = 0; i < k.n; i++) {
      const x = k.x[i];
      if (x < v.left - 2 || x > v.right + 2) continue;
      if (taken && i < taken.length && taken[i]) continue;
      const gold = k.kind[i] === 1;
      // 16/12 : arc allumé par un parfait sur son départ : il brille et palpite ; le halo montre la vraie zone de
      // ramassage agrandie (retour joueur : plus de ramassage d'office, il faut toucher le halo)
      const lock = taken !== null && !gold && (this.flight.arcState[k.arc[i]] ?? 0) & 1;
      const bob = still ? 0 : (gold ? 0.12 : 0.06) * Math.sin(time / 320 + i * 0.9);
      const y = -(k.y[i] + bob);
      const w = gold ? Math.max(1.3, 34 * px) : Math.max(0.75, 18 * px);
      if (gold) {
        const pulse = still ? 1 : 1 + 0.12 * Math.sin(time / 180 + i);
        sg.fillStyle(PAL.gold, 0.22).fillCircle(x, y, 0.95 * w * pulse);
        sg.fillStyle(0xfff6c8, 0.35).fillCircle(x, y, 0.62 * w * pulse);
        sg.lineStyle(3 * px, PAL.gold, 0.8).strokeCircle(x, y, 0.95 * w * pulse);
      } else if (lock) {
        const pulse = still ? 1 : 1 + 0.06 * Math.sin(time / 90 + i);
        const R = (TUNING.skyPuffR + TUNING.skyMagnetR) * pulse;
        sg.fillStyle(0xfff6c8, 0.28).fillCircle(x, y, R);
        sg.lineStyle(2.5 * px, PAL.gold, 0.9).strokeCircle(x, y, R);
      } else sg.fillStyle(PAL.gold, 0.2).fillCircle(x, y, 0.62 * w);
      if (img) {
        const im = this.skyPool.get('kit-spore');
        const sw = im.width || 1;
        im.setPosition(x, y)
          .setScale(w / sw)
          .setAngle(still ? 0 : 8 * Math.sin(time / 400 + i))
          .setTint(gold ? 0xffe066 : 0xffffff);
      } else {
        sg.fillStyle(PAL.outline).fillCircle(x, y, 0.5 * w);
        sg.fillStyle(PAL.gold).fillCircle(x, y, 0.4 * w);
      }
    }
    this.skyPool.end();
  }

  /** Goutte de rosée : bleue, elle tourne autour de la graine tant qu'elle est gardée. */
  private drawDew(g: Phaser.GameObjects.Graphics, time: number, px: number, sx: number, sy: number, sr: number): void {
    if (this.phase !== 'flight' || this.flight.dew <= 0) return;
    const a = this.juice.reduced ? -0.6 : time / 300;
    const R = sr + Math.max(0.3, 12 * px);
    const x = sx + Math.cos(a) * R;
    const y = -(sy + Math.sin(a) * R);
    const r = Math.max(0.16, 7 * px);
    // goutte : rond + pointe vers le haut, contour sombre, reflet blanc
    g.fillStyle(PAL.outline).fillCircle(x, y, r + 2.5 * px);
    g.fillTriangle(x - r - 2 * px, y - 0.2 * r, x + r + 2 * px, y - 0.2 * r, x, y - 2.2 * r - 3 * px);
    g.fillStyle(PAL.dew).fillCircle(x, y, r);
    g.fillTriangle(x - r, y - 0.2 * r, x + r, y - 0.2 * r, x, y - 2.1 * r);
    g.fillStyle(PAL.dewDeep, 0.6).fillCircle(x + 0.25 * r, y + 0.25 * r, 0.55 * r);
    g.fillStyle(0xffffff, 0.9).fillCircle(x - 0.35 * r, y - 0.3 * r, 0.28 * r);
  }

  /** Monde (m) vers écran (px du jeu). */
  private toScreen(wx: number, wy: number): { x: number; y: number } {
    const d = this.vp.dpr;
    return {
      x: this.scale.width / 2 + (wx - this.cam.x) * this.cam.ppm * d,
      y: this.scale.height / 2 + (this.yc - wy) * this.cam.ppm * d,
    };
  }

  /** Ailes près de la graine, main fantôme, indice court et effet « Parfait ! ». */
  private drawCoach(time: number, sx: number, sy: number, sr: number): void {
    const u = this.overlay;
    const d = this.vp.dpr;
    const W = this.scale.width;
    const f = this.flight;
    // éclair doré du rebond parfait
    const fa = this.juice.flashAlpha();
    if (fa > 0) u.fillStyle(0xffe066, fa).fillRect(0, 0, W, this.scale.height);
    const flying = this.phase === 'flight' && f.phase === 'flying';
    const seed = this.toScreen(sx, sy);
    const rPx = sr * this.cam.ppm * d;
    // stock de battements sous la graine : une petite aile par battement, éteinte une fois utilisée
    const maxW = Math.max(this.ctx.loadout.flapsMax, f.flapsLeft);
    if (flying && maxW > 0) {
      const n = Math.min(maxW, 9);
      const step = 17 * d;
      const x0 = seed.x - ((n - 1) * step) / 2;
      const y0 = seed.y + rPx + 14 * d;
      for (let i = 0; i < n; i++) I.wing(u, x0 + i * step, y0, 18 * d, i >= f.flapsLeft);
    }
    const tip = this.activeTip(time);
    let tipPos: { x: number; y: number } | null = null;
    let label = '';
    if (tip === 'perfect') {
      // main qui tapote sur le point de contact, au rythme de l'anneau
      const c = this.toScreen(this.landX, this.landY);
      const pressed = this.ring.gold;
      I.hand(u, c.x + 18 * d, c.y + 26 * d, 56 * d, pressed, 0.92);
      tipPos = { x: c.x, y: c.y - 46 * d };
      label = t('tip.tapOnContact');
    } else if (tip === 'flap') {
      const pressed = (time - this.coach.flapTipAt) % 700 > 420;
      I.hand(u, seed.x + 40 * d, seed.y + 40 * d, 56 * d, pressed, 0.92);
      tipPos = { x: seed.x, y: seed.y - rPx - 34 * d };
      label = t('tip.flap');
    } else if (tip === 'miss') {
      tipPos = { x: seed.x, y: seed.y - rPx - 34 * d };
      label = t('tip.waitGold');
    }
    if (tipPos) {
      const half = (this.tipText.width * this.tipText.scaleX) / 2 + 8 * d;
      const x = Math.min(Math.max(tipPos.x, half), W - half);
      // trop haut, l'indice chevaucherait le HUD : il passe sous la graine (et sous la main)
      const y = tipPos.y < (this.ui.hudBottoms().flight + 30) * d ? tipPos.y + rPx * 2 + 150 * d : tipPos.y;
      this.tipText.setVisible(true).setText(label).setPosition(x, y);
    } else this.tipText.setVisible(false);
    // rebond parfait réussi : « Parfait ! » et les gains (×1,15 de rebond, +1 battement)
    const age = time - this.coach.perfectAt;
    if (age >= 0 && age < PERFECT_FX_MS && this.phase === 'flight') {
      const p = this.toScreen(this.coach.perfectX, this.coach.perfectY);
      const rise = Math.min(1, age / PERFECT_FX_MS) * 40 * d;
      const pop = age < 180 ? 1 + 0.6 * (1 - age / 180) : 1;
      const alpha = age > PERFECT_FX_MS - 300 ? (PERFECT_FX_MS - age) / 300 : 1;
      this.perfectText
        .setVisible(this.coach.perfectWords)
        .setText(t('event.perfect'))
        .setScale(d * pop)
        .setAlpha(alpha);
      // jamais coupé par le bord de l'écran
      const half = (this.perfectText.width * d * pop) / 2 + 10 * d;
      const cx = Math.min(Math.max(p.x, half), W - half);
      const ty = Math.max(p.y - 90 * d - rise, (this.ui.hudBottoms().track + 18) * d);
      this.perfectText.setPosition(cx, ty);
      const k = this.coach.perfectK.toLocaleString(i18n.lang === 'fr' ? 'fr-FR' : 'en-US', {
        maximumFractionDigits: 2,
      });
      const gain = `${t('tip.perfectBoost', { k })}${this.coach.perfectWing ? '   +1' : ''}`;
      this.gainText.setVisible(true).setText(gain).setAlpha(alpha);
      const gw = this.gainText.width * this.gainText.scaleX + (this.coach.perfectWing ? 22 * d : 0);
      const gy = ty + 38 * d;
      this.gainText.setPosition(cx - gw / 2, gy);
      if (this.coach.perfectWing) I.wing(u, cx + gw / 2 - 8 * d, gy, 24 * d);
    } else {
      this.perfectText.setVisible(false);
      this.gainText.setVisible(false);
    }
    this.drawPops(time);
  }

  private drawPops(time: number): void {
    const d = this.dpr();
    const POP_MS = 750;
    this.pops = this.pops.filter((p) => time - p.at < POP_MS && this.phase === 'flight');
    this.popTexts.forEach((o, i) => {
      const p = this.pops[i];
      if (!p) {
        o.setVisible(false);
        return;
      }
      const age = (time - p.at) / POP_MS;
      const s = this.toScreen(p.x, p.y);
      const pop = age < 0.2 ? 1 + 0.5 * (1 - age / 0.2) : 1;
      o.setVisible(true)
        .setText(`+${p.n}`)
        .setScale(d * pop)
        .setAlpha(age > 0.6 ? (1 - age) / 0.4 : 1)
        .setPosition(s.x + 26 * d, s.y - 30 * d - age * 46 * d);
    });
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

  /** Clé du fantôme : le biome et la place du lance-pierre (un relais allumé le déplace), ou le jour en cours. */
  private ghostKey(): string {
    if (this.inFriche) return `f${this.friche?.seed ?? 0}:${this.friche?.parcel ?? 0}`;
    if (this.inWinter) return `w@${slingX(this.run)}`;
    return this.inDaily ? `d${this.dailyDef?.dateKey ?? 0}` : `b${this.run.biome.id}@${slingX(this.run)}`;
  }

  /** Opacité du fantôme (0..1) : pleine en visée, fondu 3 s après le premier tirage, nulle hors visée. */
  private ghostAlpha(time: number): number {
    // pas au lancer du jour (ni aide à la visée) ; à partir du 3e lancer, pour qu'il arrive seul (GDD 17.3)
    if (this.aimLocked) return 1;
    if (this.phase !== 'aim' || this.inSide || this.run.launches < 2 || !this.ghosts.has(this.ghostKey())) return 0;
    if (this.ghostAimAt < 0) return 1;
    const age = time - this.ghostAimAt - GHOST_HOLD_MS;
    return age <= 0 ? 1 : Math.max(0, 1 - age / GHOST_FADE_MS);
  }

  /** Pointillés pâles du lancer précédent et petite croix à sa chute, sous la visée et la graine. */
  private drawGhost(g: Phaser.GameObjects.Graphics, time: number, px: number): void {
    const k = this.ghostAlpha(time);
    const gh = k > 0 ? this.ghosts.get(this.ghostKey()) : undefined;
    if (!gh) return;
    // accroché : le fantôme passe en or, plein
    const lock = this.aimLocked;
    const a = lock ? 0.95 : GHOST_ALPHA * k;
    const p = gh.pts;
    for (let i = 2; i + 3 < p.length; i += 2) {
      g.fillStyle(PAL.outline, a * 0.5).fillCircle(p[i], -p[i + 1], (lock ? 4.5 : 3.5) * px);
      g.fillStyle(lock ? PAL.gold : 0xffffff, a).fillCircle(p[i], -p[i + 1], (lock ? 3.2 : 2.5) * px);
    }
    const x = gh.endX;
    const y = -gh.endY;
    const r = 6 * px;
    g.lineStyle(4.5 * px, PAL.outline, a * 0.6).lineBetween(x - r, y - r, x + r, y + r);
    g.lineBetween(x + r, y - r, x - r, y + r);
    g.lineStyle(2.5 * px, 0xffffff, a).lineBetween(x - r, y - r, x + r, y + r);
    g.lineBetween(x + r, y - r, x - r, y + r);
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

  /**
   * Série de parfaits : un chiffre blanc sur une étoile orangée, à droite de la graine (les « +N » partent au-dessus,
   * les ailes restent dessous). Sans « × » pour ne pas se confondre avec le compteur d'ailes ni le « ×1,25 » du
   * parfait ; grossit avec la série (chiffres seulement, GDD 2).
   */
  private drawChain(time: number, wx: number, wy: number, wr: number): void {
    const n = this.chain.n;
    if (this.phase !== 'flight' || n < 2) {
      this.chainText.setVisible(false);
      return;
    }
    const d = this.vp.dpr;
    const age = time - this.chain.at;
    const pop = !this.juice.reduced && age < 220 ? 1 + 0.7 * (1 - age / 220) : 1;
    const grow = 1 + Math.min(n - 2, 6) * 0.1;
    const ppm = this.cam.ppm * d;
    const sxp = this.scale.width / 2 + (wx - this.cam.x) * ppm;
    const syp = this.scale.height / 2 + (this.yc - wy) * ppm;
    const R = CHAIN_STAR_R * d * grow * pop;
    const cx = Math.min(sxp + wr * ppm + 4 * d + R, this.scale.width - R - 8 * d);
    // étoile à cinq branches, légèrement penchée, qui tourne un peu à chaque nouveau cran
    const u = this.overlay;
    const rot = -Math.PI / 2 + (this.juice.reduced ? 0 : 0.12 * Math.sin(age / 90) * Math.max(0, 1 - age / 400));
    u.fillStyle(0xffb020).lineStyle(3 * d, 0xc2410c);
    u.beginPath();
    for (let k = 0; k < 10; k++) {
      const rr = k % 2 ? R * 0.52 : R;
      const a = rot + (k * Math.PI) / 5;
      if (k === 0) u.moveTo(cx + Math.cos(a) * rr, syp + Math.sin(a) * rr);
      else u.lineTo(cx + Math.cos(a) * rr, syp + Math.sin(a) * rr);
    }
    u.closePath();
    u.fillPath();
    u.strokePath();
    this.chainText
      .setVisible(true)
      .setText(String(n))
      .setScale(d * pop * grow * (n >= 10 ? 0.78 : 1)) // deux chiffres : tiennent dans le cœur de l'étoile
      .setPosition(cx, syp + 1 * d);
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
      // accroché au lancer précédent : élastique doré
      const lc = full ? 0xff4d4d : this.aimLocked ? PAL.gold : 0x2b1b3a;
      u.lineStyle((this.aimLocked ? 7 : 5) * d, lc, this.aimLocked ? 1 : 0.75).lineBetween(sx, sy, ex, ey);
      u.fillStyle(0xffffff).fillCircle(sx, sy, 6 * d);
      u.fillStyle(full ? 0xff4d4d : 0x2b1b3a).fillCircle(ex, ey, 7 * d);
    }
    const shown = this.phase === 'aim' ? (this.shownAim ?? null) : null;
    if (shown) {
      const w = 160 * d;
      const h = 12 * d;
      const x0 = this.scale.width / 2 - w / 2;
      // dans la terre, sous le sol, sur une pastille claire (critique M13 : lisible, hors des champignons)
      const y0 = this.scale.height * (this.vp.portrait ? 0.84 : 0.93);
      const f = (shown.powerPermille - 300) / 700;
      // pastille dorée quand la visée est accrochée au lancer précédent
      u.fillStyle(this.aimLocked ? 0xfff0a0 : 0xfffaf0, 0.95).fillRoundedRect(
        x0 - 14 * d,
        y0 - 38 * d,
        w + 28 * d,
        58 * d,
        14 * d,
      );
      u.lineStyle((this.aimLocked ? 4 : 3) * d, this.aimLocked ? 0xc98a00 : 0x2b1b3a).strokeRoundedRect(
        x0 - 14 * d,
        y0 - 38 * d,
        w + 28 * d,
        58 * d,
        14 * d,
      );
      u.fillStyle(0x2b1b3a, 0.25).fillRect(x0, y0, w, h);
      u.fillStyle(f >= 1 ? 0xff4d4d : 0xffd23f).fillRect(x0, y0, w * f, h);
      u.lineStyle(2 * d, 0x2b1b3a).strokeRect(x0, y0, w, h);
      this.gauge.setText(`${Math.round(shown.powerPermille / 10)} %  ${Math.round(shown.angleDeciDeg / 10)}°`);
      this.gauge.setPosition(this.scale.width / 2, y0 - 4 * d);
    } else this.gauge.setText('');
  }

  // ---------- crochet de test (?test=1) ----------
  // ---------- pétales arc-en-ciel et tenues (vague 5, GDD 17.1 point 5) ----------
  private outfit!: OutfitView;
  /** dernière position contrôlée de la graine (m), pour le ramassage entre deux images */

  /** Pétales ramassés (ids triés), gardés avec les options : jamais la simulation. */
  get petals(): readonly number[] {
    return this.options.petals ?? [];
  }

  get outfitHat(): HatId | null {
    return this.options.hat ?? null;
  }

  get outfitTrail(): TrailId | null {
    return this.options.trail ?? null;
  }

  /** Équipe un chapeau ou une traînée débloqués (null : aucun). Faux si verrouillé. */
  equip(kind: 'hat' | 'trail', id: string | null): boolean {
    if (id !== null && !isUnlocked(kind, id, this.petals.length)) return false;
    this.options =
      kind === 'hat' ? { ...this.options, hat: id as HatId | null } : { ...this.options, trail: id as TrailId | null };
    this.save();
    return true;
  }

  /** Ramassage : segment parcouru pendant un pas de simulation (exact, quelle que soit la cadence d'images). */
  private checkPetals(a: FlightState, b: FlightState, time: number): void {
    const hits = petalsHitIn(this.petalsHere(), this.petals, a.x, a.y, b.x, b.y);
    for (const id of hits) this.pickPetal(id, time);
  }

  /** Pétales posés ici : ceux du biome, celui de la parcelle de la Friche, aucun au lancer du jour. */
  petalsHere(): readonly PetalDef[] {
    if (this.inDaily || this.inWinter) return [];
    if (this.inFriche) {
      const p = this.friche ? frichePetal(this.friche.parcel, this.run.biome) : null;
      return p ? [p] : [];
    }
    return petalsOf(this.run.biome.id);
  }

  /** instant du dernier pétale ramassé (le bouton de la carte apparaît en vol pour l'accueillir) */
  petalAt = -1e9;

  private pickPetal(id: number, time: number): void {
    this.petalAt = time;
    const before = this.petals.length;
    const p = this.petalsHere().find((q) => q.id === id) ?? { x: this.flight.x, y: this.flight.y };
    this.options = { ...this.options, petals: [...this.petals, id].sort((a, b) => a - b) };
    // éclat arc-en-ciel, carillon, puis le pétale s'envole vers le bouton de la carte (Herbier)
    this.juice.ring(p.x, p.y, 8, 70, 480, 0xff9ad5, 7);
    this.juice.ring(p.x, p.y, 6, 52, 380, PAL.gold, 6);
    this.juice.ring(p.x, p.y, 4, 36, 300, 0x8fd3ff, 5);
    audio.play('achievement');
    const s = this.toScreen(p.x, p.y);
    this.outfit.fly(s.x, s.y, time);
    // une tenue débloquée est portée tout de suite (changeable dans l'Herbier)
    for (const o of newlyUnlocked(before, before + 1)) {
      if (o.kind === 'hat') this.options.hat = o.id;
      else this.options.trail = o.id;
    }
    this.save();
  }

  private drawOutfit(g: Phaser.GameObjects.Graphics, pose: ReturnType<GameScene['seedPose']>, time: number): void {
    const reduced = this.juice.reduced;
    const v = this.viewRect;
    this.outfit.drawPetals(g, this.petalsHere(), this.petals, this.cam.ppm, v.left, v.right, time, reduced);
    const flying = (this.phase === 'flight' && this.flight.phase === 'flying') || this.phase === 'door';
    this.outfit.drawTrail(this.outfitTrail, flying, pose.x, pose.y, pose.r, time, reduced);
    this.outfit.drawHat(this.outfitHat, pose.r > 0 ? pose : null);
    const m = this.ui.mapButtonPx();
    this.outfit.updateFlyers(time, m.x, m.y, 40 * this.vp.dpr, reduced);
  }

  private exposeTestHook(): void {
    const hook = {
      /** pétales ramassés, tenue portée ; `givePetals(ids)` les ajoute (tests) */
      petals: () => ({ owned: [...this.petals], hat: this.outfitHat, trail: this.outfitTrail }),
      /** pétales posés ici (biome, parcelle de la Friche) */
      petalsHere: () => this.petalsHere().map((p) => ({ id: p.id, x: p.x, y: p.y })),
      givePetals: (ids: number[]) => {
        for (const id of ids)
          if (!this.petals.includes(id) && id >= 0 && id < PETAL_COUNT) this.pickPetal(id, this.time.now);
      },
      equip: (kind: 'hat' | 'trail', id: string | null) => this.equip(kind, id),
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
        relayLit: this.run.relaysLit > 0,
        relays: this.run.relaysLit,
        doorReached: this.run.doorReached,
        biome: this.run.biome.id,
        unlocked: this.run.unlocked,
        achievements: Object.keys(this.adv.achievements),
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
      daily: () => this.dailyInfo(),
      enterDaily: () => this.enterDaily(),
      exitDaily: () => this.exitDaily(),
      friche: () => ({ ...this.fricheInfo(), state: this.friche ? { ...this.friche } : null }),
      enterFriche: () => this.enterFriche(),
      fricheRestart: () => this.fricheRestart(),
      exitSide: () => this.exitSide(),
      winter: () => ({ ...this.winterInfo(), frozen: this.run.garden.mushrooms.filter((m) => m.frozen).length }),
      enterWinter: () => this.enterWinter(),
      /** allume tous les relais d'hiver (e2e : atteindre le Printemps sans jouer les dégels) */
      winterLightAll: () => {
        if (this.inWinter) this.run.relaysLit = this.winterInfo().relays;
      },
      /** fige l'horloge du lancer du jour (ms depuis 1970) */
      setClock: (ms: number) => {
        this.clockMs = ms;
      },
      /** fantôme du lancer précédent : points gardés et opacité affichée */
      ghost: () => {
        const gh = this.ghosts.get(this.ghostKey());
        return {
          points: gh ? gh.pts.length / 2 : 0,
          endX: gh?.endX ?? null,
          alpha: this.ghostAlpha(this.time.now),
          snapped: this.aimLocked,
          input: gh?.input ?? null,
          aim: this.aim,
        };
      },
      /** anneau de timing, indice affiché, ralenti d'apprentissage et compteurs d'indices */
      coach: () => ({
        ring: this.ring.visible,
        gold: this.ring.visible && this.ring.gold,
        armed: this.flight.perfectArmed,
        tip: this.activeTip(this.time.now),
        slow: this.coachSlow,
        perfects: this.session.perfects,
        chain: this.chain.n,
        flaps: this.session.flaps,
        flapsLeft: this.flight.flapsLeft,
        landX: this.landX,
        tick: this.flight.tick,
        landTick: this.landTick,
        tips: { ...this.tips },
      }),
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
      /** captures seulement : donne la goutte de rosée au vol en cours (le vol ne se rejoue plus à l'identique) */
      forceDew: () => {
        if (this.phase === 'flight') this.flight.dew = 1;
      },
      /** ciel habité : éléments du lancer, ramassages et goutte de rosée du vol en cours */
      sky: () => {
        const k = this.ctx.sky;
        let gold = 0;
        for (let i = 0; i < k.n; i++) gold += k.kind[i];
        return {
          n: k.n,
          gold,
          puffs: this.flight.puffs,
          golden: this.flight.golden,
          dew: this.flight.dew,
          x: this.flight.x,
          y: this.flight.y,
          items: Array.from(k.x, (x, i) => ({ x, y: k.y[i], kind: k.kind[i] })),
        };
      },
      /** temps de jeu simulé (libellés après la première minute) */
      setPlayMs: (ms: number) => {
        this.playMs = ms;
      },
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
      autoPerfect: (on: boolean) => {
        this.autoPerfect = on;
      },
      next: () => {
        if (this.phase === 'result') this.enterAim(false);
      },
      reset: () => {
        clearPendingFlight(storage());
        this.ui.closeModal();
        this.ghosts.clear();
        this.adventure = null;
        this.side = null;
        this.dailyDef = null;
        this.friche = null;
        storage()?.removeItem(FRICHE_KEY);
        this.run = newRun(BIOME_1);
        this.writable = true;
        this.last = null;
        this.tour = null;
        this.relayRise = null;
        this.save();
        this.enterAim(true);
      },
      /** ouvre les biomes jusqu'à `id` puis y voyage (tests du Marais) */
      travel: (id: BiomeId) => {
        if (this.run.unlocked < id) this.run.unlocked = id;
        return this.travel(id);
      },
      openMap: () => this.ui.openMap(),
      openEnd: () => this.ui.openEnd(),
      saveCode: () => this.saveCode(),
      applySaveCode: (code: string) => this.applySaveCode(code),
      /** fait apparaître la suggestion « Rythme & confort » (captures, e2e) */
      comfortHint: () => {
        this.comfortHintPending = true;
      },
      /** donne des spores (tests de boutique) */
      give: (n: number) => {
        this.run.spores += n;
      },
      fx: () => ({ fired: this.juice.fired, particles: this.juice.activeCount(), reduced: this.juice.reduced }),
      setReducedFx: (on: boolean) => {
        this.juice.reduced = on;
      },
      /** vague 4 : place la graine en vol (captures des champignons spéciaux) */
      teleport: (x: number, y: number, vx: number, vy: number) => {
        if (this.phase !== 'flight') return;
        Object.assign(this.flight, { x, y, vx, vy });
        this.predictLanding();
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
