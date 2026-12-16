import type Phaser from 'phaser';
import type { BiomeId } from '../../core/types';
import {
  FRICHE_SLOTS,
  HATS,
  isUnlocked,
  needOf,
  PETAL_BIOMES,
  PETAL_COUNT,
  type PetalDef,
  petalsOf,
  TRAILS,
} from '../../data/petals';
import { t } from '../../i18n/i18n';
import { PAL } from '../../render/palette';
import * as I from './icons';
import type { KitKey } from './kit';
import type { Rect } from './layout';

/**
 * Herbier (vague 5, GDD 17.1 point 5) : les 20 pétales (possédé / manquant, par biome), puis les tenues
 * (débloquées / verrouillées avec le nombre de pétales requis). Toucher une tenue l'équipe, la retoucher l'enlève.
 * Dessiné avec les outils de UiScene (passés en `HerbUi`) pour rester dans un fichier à part.
 */
export interface HerbUi {
  /** panneau (px CSS) */
  P: Rect;
  /** px du jeu par px CSS */
  d: number;
  g: Phaser.GameObjects.Graphics;
  gTop: Phaser.GameObjects.Graphics;
  txt(s: string, x: number, y: number, size: number, ox?: number, oy?: number, color?: string): unknown;
  imgT(tex: string, x: number, y: number, size: number, dim?: boolean): boolean;
  skin(key: KitKey, r: Rect): boolean;
  biomeIc(id: number, x: number, y: number, s: number, locked?: boolean): void;
  zone(id: string, r: Rect, act: () => void): void;
  closeButton(): void;
}

export interface HerbState {
  petals: readonly number[];
  hat: string | null;
  trail: string | null;
  unlocked: BiomeId;
  /** Friche ouverte (aventure finie) : sinon sa rangée est sous cadenas */
  fricheOpen: boolean;
  equip(kind: 'hat' | 'trail', id: string | null): void;
}

const SUB = '#5a4a60';

/** Emplacement de pétale : plein (image) ou vide (creux, chevron s'il est en hauteur). Coordonnées en px CSS. */
export function petalSlot(ui: HerbUi, x: number, y: number, s: number, got: boolean, high: boolean): void {
  const { g, d } = ui;
  g.fillStyle(got ? 0xffe6f4 : 0xe9dcc4, 1).fillCircle(x * d, y * d, (s / 2) * d);
  g.lineStyle(2.5 * d, got ? 0xff9ad5 : 0xc4b291, 1).strokeCircle(x * d, y * d, (s / 2) * d);
  if (got) {
    if (!ui.imgT('petal', x, y, s * 0.86)) I.star(g, x * d, y * d, s * 0.7 * d, 0xff9ad5);
    return;
  }
  if (high) {
    // pétale en hauteur : petit chevron vers le haut
    const k = s * 0.16 * d;
    g.lineStyle(3 * d, 0xb09c78, 1)
      .lineBetween(x * d - k, y * d + k * 0.5, x * d, y * d - k * 0.5)
      .lineBetween(x * d, y * d - k * 0.5, x * d + k, y * d + k * 0.5);
  } else g.fillStyle(0xc4b291, 1).fillCircle(x * d, y * d, s * 0.09 * d);
}

/** Rangée de 5 emplacements d'un biome, centrée en x (px CSS). */
export function petalRow(
  ui: HerbUi,
  biome: BiomeId | 0,
  owned: readonly number[],
  cx: number,
  y: number,
  s: number,
): void {
  const ps: readonly PetalDef[] = biome === 0 ? FRICHE_SLOTS : petalsOf(biome);
  const gap = s * 1.18;
  ps.forEach((p, i) => {
    petalSlot(ui, cx + (i - (ps.length - 1) / 2) * gap, y, s, owned.includes(p.id), p.high);
  });
}

/** `tap(ok)` : son du toucher (ok = false : tenue verrouillée, son de refus) */
export function drawHerbarium(ui: HerbUi, st: HerbState, tap: (ok: boolean) => void): void {
  const { P, d, g } = ui;
  ui.txt(t('herb.title'), P.x + 24, P.y + 32, 26, 0, 0.5);
  ui.closeButton();
  const n = st.petals.length;
  // compteur à gauche de la croix : pétale + n/20
  ui.imgT('petal', P.x + P.w - 118, P.y + 32, 24);
  ui.txt(`${n}/${PETAL_COUNT}`, P.x + P.w - 104, P.y + 32, 17, 0, 0.5, SUB);

  // deux colonnes aussi en paysage (téléphone couché : la hauteur manque pour empiler)
  const wide = P.w >= 620 || (P.w > P.h && P.w >= 480);
  const colW = wide ? (P.w - 42) / 2 : P.w - 28;
  const top = P.y + 66;
  const avail = P.y + P.h - 16 - top;
  // tenues : 3 ou 4 par rangée selon la place (chapeaux 4 + 2, traînées 4 en portrait)
  const perRow = Math.max(3, Math.min(6, Math.floor(colW / 62)));
  const outfitRows = Math.ceil(HATS.length / perRow) + Math.ceil(TRAILS.length / perRow);
  // pétales : 5 rangées (médaillon + 5 emplacements) : 4 biomes et la Friche (graine)
  const rows = PETAL_BIOMES.length + 1;
  const rowH = wide ? Math.min(62, avail / rows) : Math.max(36, Math.min(50, (avail - outfitRows * 64) / rows));
  const ps = Math.min(rowH - 8, (colW - 60) / 6.2, 44);
  PETAL_BIOMES.forEach((b, i) => {
    const y = top + i * rowH + rowH / 2;
    const x0 = P.x + 14;
    ui.biomeIc(b, x0 + 20, y, 34, b > st.unlocked);
    petalRow(ui, b, st.petals, x0 + 44 + (colW - 44) / 2, y, ps);
  });
  {
    const y = top + PETAL_BIOMES.length * rowH + rowH / 2;
    const x0 = P.x + 14;
    if (!ui.imgT('ui-seed', x0 + 20, y, 30, !st.fricheOpen)) I.seed(g, (x0 + 20) * d, y * d, 26 * d);
    if (!st.fricheOpen) I.lock(ui.gTop, (x0 + 30) * d, (y + 10) * d, 14 * d);
    petalRow(ui, 0, st.petals, x0 + 44 + (colW - 44) / 2, y, ps);
  }

  // tenues : chapeaux puis traînées ; carré du kit ; portée = cadre doré + coche ;
  // verrouillée = grisée + cadenas + pétales requis
  const ox = wide ? P.x + 28 + colW : P.x + 14;
  let oy = wide ? top : top + rows * rowH + 8;
  const rowsH = P.y + P.h - 14 - oy;
  const step = colW / perRow;
  const cell = Math.max(48, Math.min(84, step - 12, rowsH / outfitRows - 12));
  const groups: Array<['hat' | 'trail', readonly string[], string | null]> = [
    ['hat', HATS, st.hat],
    ['trail', TRAILS, st.trail],
  ];
  for (const [kind, ids, worn] of groups) {
    ids.forEach((id, i) => {
      const cx = ox + step * ((i % perRow) + 0.5);
      const cy = oy + Math.floor(i / perRow) * (cell + 12) + cell / 2;
      const R = { x: cx - cell / 2, y: cy - cell / 2, w: cell, h: cell };
      const open = isUnlocked(kind, id, n);
      const on = worn === id;
      // portée : cadre doré autour du carré (dessiné à l'extérieur : le carré du kit est dessous)
      if (on)
        g.lineStyle(5 * d, PAL.gold, 1).strokeRoundedRect(
          (R.x - 5) * d,
          (R.y - 5) * d,
          (R.w + 10) * d,
          (R.h + 10) * d,
          16 * d,
        );
      if (!ui.skin('square', R)) g.fillStyle(0xfff6e2, 1).fillRoundedRect(R.x * d, R.y * d, R.w * d, R.h * d, 12 * d);
      ui.imgT(`${kind}-${id}`, cx, cy - (open ? 0 : cell * 0.1), cell * 0.74, !open);
      if (on) {
        // coche verte dans le coin
        const bx = (R.x + R.w - 6) * d;
        const by = (R.y + R.h - 6) * d;
        const k = 7 * d;
        ui.gTop.fillStyle(0x7fd36a, 1).fillCircle(bx, by, 11 * d);
        ui.gTop.lineStyle(2.5 * d, PAL.outline, 1).strokeCircle(bx, by, 11 * d);
        ui.gTop
          .lineStyle(3 * d, PAL.outline, 1)
          .lineBetween(bx - k * 0.6, by, bx - k * 0.1, by + k * 0.5)
          .lineBetween(bx - k * 0.1, by + k * 0.5, bx + k * 0.65, by - k * 0.45);
      }
      if (!open) {
        I.lock(ui.gTop, (cx + cell * 0.28) * d, (cy - cell * 0.24) * d, cell * 0.28 * d);
        ui.imgT('petal', cx - 10, cy + cell * 0.3, 14);
        ui.txt(String(needOf(kind, id)), cx + 1, cy + cell * 0.3, 14, 0, 0.5, SUB);
      }
      ui.zone(`${kind}:${id}`, R, () => {
        tap(open);
        if (!open) return;
        st.equip(kind, on ? null : id);
      });
    });
    oy += Math.ceil(ids.length / perRow) * (cell + 12);
  }
}
