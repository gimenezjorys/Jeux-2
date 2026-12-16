import { describe, expect, it } from 'vitest';
import { SNAP_ANGLE, SNAP_POWER, SNAP_RELEASE, snapToLast } from '../../src/input/aimMath';

describe('cran de visée sur le lancer précédent', () => {
  const last = { angleDeciDeg: 452, powerPermille: 781 };
  it('tout près : la visée devient exactement le lancer précédent', () => {
    const r = snapToLast({ angleDeciDeg: 460, powerPermille: 760 }, last, false);
    expect(r).toEqual({ aim: last, snapped: true });
    expect(r.aim).not.toBe(last);
  });
  it('loin : la visée reste libre (on peut tirer plus ou moins loin)', () => {
    const far = { angleDeciDeg: 452, powerPermille: 781 + SNAP_POWER + 1 };
    expect(snapToLast(far, last, false)).toEqual({ aim: far, snapped: false });
  });
  it('décroche seulement au-delà de 1,5 fois la marge (pas de tremblement au bord)', () => {
    const edge = { angleDeciDeg: 452, powerPermille: 781 + Math.round(SNAP_POWER * 1.3) };
    expect(snapToLast(edge, last, false).snapped).toBe(false);
    expect(snapToLast(edge, last, true).snapped).toBe(true);
    const out = { angleDeciDeg: 452 + Math.ceil(SNAP_ANGLE * SNAP_RELEASE) + 1, powerPermille: 781 };
    expect(snapToLast(out, last, true).snapped).toBe(false);
  });
  it('sans lancer précédent ou sans visée : rien ne change', () => {
    expect(snapToLast(null, last, true)).toEqual({ aim: null, snapped: false });
    const a = { angleDeciDeg: 300, powerPermille: 500 };
    expect(snapToLast(a, null, false)).toEqual({ aim: a, snapped: false });
  });
});
