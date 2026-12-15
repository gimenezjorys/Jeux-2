import { describe, expect, it } from 'vitest';
import { hudLayout, TOUCH_MIN, uiScale } from '../../src/scenes/ui/layout';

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
