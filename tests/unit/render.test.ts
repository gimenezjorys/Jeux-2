import { describe, expect, it } from 'vitest';
import { aimFromDrag } from '../../src/input/aimMath';
import { frameCamera } from '../../src/render/camera';
import { computeViewport } from '../../src/render/viewport';

const SIZES: [number, number][] = [
  [1280, 720],
  [1920, 1080],
  [1024, 768],
  [360, 640],
  [390, 844],
  [320, 568],
];

describe('viewport (D12)', () => {
  for (const [w, h] of SIZES) {
    it(`${w}×${h} : chapeau de palier 1 ≥ 40 px CSS à tout zoom, graine ≥ 24 px`, () => {
      const vp = computeViewport(w, h, 2);
      expect(2.4 * vp.pxPerMeterMin).toBeGreaterThanOrEqual(40 - 1e-9);
      expect(vp.pxPerMeterMin).toBeLessThanOrEqual(vp.pxPerMeterRest);
      expect(w / vp.pxPerMeterMin).toBeLessThanOrEqual(36 + 1e-9);
      if (vp.portrait) expect(w / vp.pxPerMeterRest).toBeGreaterThanOrEqual(18 - 1e-9);
      else expect(w / vp.pxPerMeterRest).toBeLessThanOrEqual(32 + 1e-9);
    });
  }
  it('paysage 1280×720 : 32 m visibles au repos', () => {
    expect(1280 / computeViewport(1280, 720, 1).pxPerMeterRest).toBeCloseTo(32, 9);
  });
});

describe('caméra', () => {
  it('graine et point de chute dans le cadre quand ils tiennent', () => {
    const vp = computeViewport(1280, 720, 1);
    const c = frameCamera(vp, 0, 1.5, 30);
    const half = vp.cssW / c.ppm / 2;
    expect(c.centerX - half).toBeLessThanOrEqual(0);
    expect(c.centerX + half).toBeGreaterThanOrEqual(30);
    expect(c.landOffscreen).toBe(false);
  });
  it('trop loin : la graine reste, le point de chute passe en flèche', () => {
    const vp = computeViewport(360, 640, 3);
    const c = frameCamera(vp, 0, 1.5, 40);
    expect(c.landOffscreen).toBe(true);
    const half = vp.cssW / c.ppm / 2;
    expect(Math.abs(c.centerX)).toBeLessThan(half);
  });
  it('graine très haute : toujours sous le HUD du haut (piste, distance)', () => {
    for (const [w, h] of [
      [1280, 720],
      [355, 770],
    ]) {
      const vp = computeViewport(w, h, 1);
      const seedY = 14;
      const c = frameCamera(vp, 0, seedY, 40);
      // ordonnée écran de la graine (px CSS depuis le haut) : sol à groundY, monde descendu de liftY
      const screenY = vp.groundY - (seedY + 1 - c.liftY) * c.ppm;
      expect(screenY).toBeGreaterThanOrEqual(vp.hudBottom - 0.5);
    }
  });
});

describe('visée', () => {
  it('zone morte, bornes d’angle et de puissance', () => {
    expect(aimFromDrag(10, 10, 24, 200)).toBeNull();
    const a = aimFromDrag(-200, 200, 24, 200);
    expect(a).toEqual({ angleDeciDeg: 450, powerPermille: 1000 });
    const b = aimFromDrag(-100, 0, 24, 200);
    expect(b?.angleDeciDeg).toBe(200);
    const c = aimFromDrag(-10, 300, 24, 200);
    expect(c?.angleDeciDeg).toBe(700);
  });
});
