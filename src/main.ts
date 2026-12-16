import '@fontsource/baloo-2/latin-700.css';
import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import { UiScene } from './scenes/UiScene';

const parent = document.getElementById('game') as HTMLElement;
// densité plafonnée à 2 : au-delà, 2,25× plus de pixels à remplir pour un gain à peine visible (audit M45)
const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
const cssSize = () => ({ w: parent.clientWidth || window.innerWidth, h: parent.clientHeight || window.innerHeight });

// police ronde (OFL, ASSETS.md) chargée avant le premier texte ; repli système après 1,5 s
await Promise.race([
  document.fonts.load('700 24px "Baloo 2"').catch(() => undefined),
  new Promise((r) => setTimeout(r, 1500)),
]);

const { w, h } = cssSize();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  width: Math.round(w * dpr()),
  height: Math.round(h * dpr()),
  backgroundColor: '#bfe3f2',
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr() },
  input: { activePointers: 1 },
  disableContextMenu: true,
  scene: [GameScene, UiScene],
});

// Montage haute densité : taille du jeu = taille CSS × densité, affichée à la taille CSS.
function fit(): void {
  const { w, h } = cssSize();
  const d = dpr();
  game.scale.resize(Math.round(w * d), Math.round(h * d));
  game.scale.setZoom(1 / d);
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', fit);

// Perte du contexte WebGL (fréquente après une veille sur Android) : la partie est déjà
// sauvegardée à chaque changement d'état, on recharge proprement quand le GPU revient (audit M45).
game.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
game.canvas.addEventListener('webglcontextrestored', () => location.reload());
