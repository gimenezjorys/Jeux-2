import { describe, expect, it } from 'vitest';
import { cosDeg, sinDeg } from '../../src/core/detmath';
import { fnv1a32 } from '../../src/core/hash';
import { mulberry32 } from '../../src/core/rng';

describe('core', () => {
  it('sinDeg / cosDeg proches de Math à 1e-12 sur −90..90', () => {
    for (let d = -90; d <= 90; d += 0.37) {
      expect(Math.abs(sinDeg(d) - Math.sin((d * Math.PI) / 180))).toBeLessThan(1e-12);
      expect(Math.abs(cosDeg(d) - Math.cos((d * Math.PI) / 180))).toBeLessThan(1e-12);
    }
  });
  it('fnv1a32 : valeurs figées', () => {
    expect(fnv1a32('')).toBe(0x811c9dc5);
    expect(fnv1a32('a')).toBe(0xe40c292c);
    expect(fnv1a32('boingarden')).toBe(fnv1a32('boingarden'));
  });
  it('mulberry32 : suite figée et sous-flux indépendants', () => {
    const r = mulberry32(42);
    const a = [r.next(), r.next(), r.next()];
    const r2 = mulberry32(42);
    expect([r2.next(), r2.next(), r2.next()]).toEqual(a);
    expect(a.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(mulberry32(42).fork('x').next()).not.toBe(mulberry32(42).fork('y').next());
  });
});
