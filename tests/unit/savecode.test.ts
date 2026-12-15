import { describe, expect, it } from 'vitest';
import { biomeOf } from '../../src/data/biomes';
import { newRun } from '../../src/sim/run';
import { decodeSave, serialize } from '../../src/state/save';
import { exportCode, importCode } from '../../src/state/savecode';

describe('code de sauvegarde', () => {
  it('aller-retour : même partie, même lancer du jour', () => {
    const r = newRun(biomeOf(1));
    r.spores = 1234;
    r.launches = 17;
    const save = serialize(r);
    const daily = JSON.stringify({ dateKey: 20261215, used: 3, best: 42 });
    const code = exportCode(save, daily);
    expect(code.startsWith('BG1.')).toBe(true);
    expect(/^[A-Za-z0-9._-]+$/.test(code)).toBe(true);
    // espaces et retours à la ligne ajoutés au collage : ignorés
    const back = importCode(` ${code.slice(0, 20)}\n${code.slice(20)} `);
    expect(back?.daily).toBe(daily);
    expect(decodeSave(back?.save ?? '').run?.spores).toBe(1234);
  });

  it('codes refusés : vide, autre préfixe, abîmé, somme fausse', () => {
    const code = exportCode(serialize(newRun(biomeOf(1))), null);
    expect(importCode('')).toBeNull();
    expect(importCode('XX1.abc')).toBeNull();
    expect(importCode(code.slice(0, -6))).toBeNull();
    const tampered = exportCode(serialize(newRun(biomeOf(1))).replace('"sum":', '"sum":1'), null);
    expect(importCode(tampered)).toBeNull();
    expect(importCode(code)?.daily).toBeNull();
  });
});
