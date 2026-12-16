import { describe, expect, it } from 'vitest';
import { hudLayout, PAUSE_BTN, pauseLayout, type Rect, TOUCH_MIN, uiScale } from '../../src/scenes/ui/layout';

describe('échelle de l’interface', () => {
  it('ne change rien sur téléphone, agrandit sur ordinateur en paysage', () => {
    expect(uiScale(355, 770)).toBe(1);
    expect(uiScale(770, 355)).toBe(1);
    expect(uiScale(1280, 720)).toBeCloseTo(1.2);
    expect(uiScale(2560, 1440)).toBe(1.3);
  });
  it('les boutons restent ≥ 48 px CSS une fois agrandis', () => {
    for (const [w, h] of [
      [355, 770],
      [1280, 720],
      [1920, 1080],
    ]) {
      const k = uiScale(w, h);
      const L = hudLayout(w / k, h / k);
      for (const r of [L.shop, L.pause, L.daily]) expect(r.w * k).toBeGreaterThanOrEqual(TOUCH_MIN);
    }
  });
});

const SIZES: Array<[number, number]> = [
  [355, 770],
  [740, 360],
  [1280, 720],
];
/** téléphones en paysage bas (revue : la Pause débordait ou ses libellés devenaient illisibles) */
const LOW: Array<[number, number]> = [
  [568, 320],
  [640, 360],
];

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const within = (a: Rect, b: Rect) =>
  a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w + 1e-6 && a.y + a.h <= b.y + b.h + 1e-6;

describe('mise en page du HUD', () => {
  it('pastilles séparées et dans la zone utile', () => {
    for (const [w, h] of SIZES) {
      const k = uiScale(w, h);
      const L = hudLayout(w / k, h / k);
      const pills = [L.spores, ...L.objectives];
      for (const r of pills) expect(within(r, L.safe), `${w}x${h}`).toBe(true);
      for (let i = 0; i < pills.length; i++)
        for (let j = i + 1; j < pills.length; j++)
          expect(overlap(pills[i], pills[j]), `${w}x${h} ${i}/${j}`).toBe(false);
    }
  });
});

describe('panneau Pause', () => {
  const cases = [
    { codeConfirm: false, eraseConfirm: false, warn: false },
    { codeConfirm: false, eraseConfirm: true, warn: false },
    { codeConfirm: true, eraseConfirm: false, warn: true },
    { codeConfirm: true, eraseConfirm: true, warn: true },
  ];
  it('lignes, alerte et Reprendre tiennent dans le panneau, à l’écran, sans se chevaucher', () => {
    for (const [w, h] of [...SIZES, ...LOW]) {
      const k = uiScale(w, h);
      const cw = w / k;
      const ch = h / k;
      for (const o of cases) {
        const G = pauseLayout(cw, ch, ch > cw, o);
        // le bois du kit déborde de 12 px au-dessus et 8 px dessous : il reste à l'écran
        const screen = { x: 0, y: 12, w: cw, h: ch - 20 };
        expect(within(G.panel, screen), `${w}x${h}`).toBe(true);
        const parts = [...G.rows, G.resume, G.title, ...(G.warn ? [G.warn] : [])];
        for (const r of parts) expect(within(r, G.panel), `${w}x${h} ${JSON.stringify(o)}`).toBe(true);
        for (let i = 0; i < parts.length; i++)
          for (let j = i + 1; j < parts.length; j++)
            expect(overlap(parts[i], parts[j]), `${w}x${h} ${i}/${j} ${JSON.stringify(o)}`).toBe(false);
        // un bouton (48) + son relief (4) + un espace tiennent dans chaque ligne
        for (const r of G.rows) expect(r.h).toBeGreaterThanOrEqual(PAUSE_BTN + 8);
        expect(G.resume.h * k).toBeGreaterThanOrEqual(TOUCH_MIN);
        // libellés lisibles : une colonne garde la place d'un libellé, du curseur et de ses boutons
        for (const r of G.rows) expect(r.w, `${w}x${h}`).toBeGreaterThanOrEqual(240);
        expect(G.title.w, `${w}x${h}`).toBeGreaterThanOrEqual(120);
      }
    }
  });
});
