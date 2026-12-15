import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import { UiScene } from './scenes/UiScene';

const parent = document.getElementById('game') as HTMLElement;
const dpr = () => Math.min(window.devicePixelRatio || 1, 3);
const cssSize = () => ({ w: parent.clientWidth || window.innerWidth, h: parent.clientHeight || window.innerHeight });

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
