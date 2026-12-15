import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/en';
import { fr } from '../../src/i18n/fr';
import { detectLang, format, I18n } from '../../src/i18n/i18n';

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  it('mêmes clés en FR et EN, aucune vide, mêmes variables', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
    for (const [k, v] of Object.entries(fr)) {
      const e = en[k as keyof typeof fr];
      expect(v.trim(), k).not.toBe('');
      expect(e.trim(), k).not.toBe('');
      expect(vars(e), k).toEqual(vars(v));
    }
  });
  it('détection : fr sinon en ; option et indice de plateforme prioritaires', () => {
    expect(detectLang('auto', null, ['fr-CA', 'en'])).toBe('fr');
    expect(detectLang('auto', null, ['FR'])).toBe('fr');
    expect(detectLang('auto', null, ['de-DE', 'fr'])).toBe('en');
    expect(detectLang('auto', null, [])).toBe('en');
    expect(detectLang('auto', 'fr', ['en-US'])).toBe('fr');
    expect(detectLang('en', 'fr', ['fr'])).toBe('en');
  });
  it('t() remplace les variables ; changement immédiat avec événement', () => {
    const i = new I18n('fr');
    expect(i.t('unit.m', { n: 12 })).toBe('12 m');
    expect(format('{a}+{b}', { a: 1 })).toBe('1+{b}');
    const seen: string[] = [];
    const off = i.onChange((l) => seen.push(l));
    i.setLang('en');
    expect(i.t('ui.resume')).toBe('Resume');
    i.setLang('en');
    off();
    i.setLang('fr');
    expect(seen).toEqual(['en']);
    expect(i.t('ui.resume')).toBe('Reprendre');
  });
});
