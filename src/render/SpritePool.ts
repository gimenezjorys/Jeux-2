import type Phaser from 'phaser';

/** Réserve d'images réutilisées d'une image à l'autre, rangées dans un calque (ordre d'affichage fixe). */
export class SpritePool {
  private items: Phaser.GameObjects.Image[] = [];
  private used = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layer: Phaser.GameObjects.Layer,
  ) {}

  has(key: string): boolean {
    return this.scene.textures.exists(key);
  }

  begin(): void {
    this.used = 0;
  }

  get(key: string): Phaser.GameObjects.Image {
    let im = this.items[this.used];
    if (!im) {
      im = this.scene.add.image(0, 0, key);
      this.layer.add(im);
      this.items.push(im);
    } else if (im.texture.key !== key) im.setTexture(key);
    this.used++;
    return im.setVisible(true).setAlpha(1).setFlipX(false);
  }

  end(): void {
    for (let i = this.used; i < this.items.length; i++) if (this.items[i].visible) this.items[i].setVisible(false);
  }
}
