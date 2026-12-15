import type { StringKey } from './i18n';

/** English strings. Typed against fr.ts: a missing key breaks the build. */
export const en: Record<StringKey, string> = {
  'game.title': 'Boingarden',
  'game.tagline': 'Every fail grows your path.',

  'unit.m': '{n} m',

  'upgrade.flaps.name': 'Flaps',
  'upgrade.flaps.tip': '+1 flap per launch',
  'upgrade.wideCap.name': 'Wide Cap',
  'upgrade.wideCap.tip': 'All caps a little wider',
  'upgrade.tempo.name': 'Tempo',
  'upgrade.tempo.tip': 'Perfect bounces are easier to hit',
  'upgrade.spring.name': 'Spring',
  'upgrade.spring.tip': 'All mushrooms bounce harder',

  'biome.meadow': 'The Meadow',

  'ui.pause': 'Pause',
  'ui.resume': 'Resume',
  'ui.shop': 'Shop',
  'ui.close': 'Close',
  'ui.options': 'Options',
  'ui.yes': 'Yes',
  'ui.no': 'No',
  'ui.on': 'On',
  'ui.off': 'Off',

  'options.musicVolume': 'Music',
  'options.sfxVolume': 'Sound effects',
  'options.mute': 'Mute',
  'options.language': 'Language',
  'options.lang.fr': 'Français',
  'options.lang.en': 'English',
  'options.reducedMotion': 'Reduced effects',
  'options.slowFlight': 'Slow flight',
  'options.tapAim': 'Tap aiming',
  'options.eraseSave': 'Erase save',
  'options.eraseConfirm1': 'Erase all progress?',
  'options.eraseConfirm2': 'Really? This cannot be undone.',
  'options.erased': 'Save erased',

  'event.doorReached': 'Gate reached!',
  'event.relayLit': 'Relay lit',
  'event.record': 'New record!',
  'event.perfect': 'Perfect!',
  'event.flap': 'Flap',

  'test.result': '{distance} m   +{gain} spores',
  'test.sprouted': 'A mushroom sprouted',
  'test.merged': 'Merged: it grows!',
  'test.adopted': 'Wild one adopted: it grows!',
  'test.hud': 'Spores {spores}   Launch {launch}   Best {best} m',
  'test.flaps': 'Flaps',
  'test.hintFirst': 'Press, pull back, let go',
  'test.hintPullMore': 'Pull further to aim',
  'test.hintTap': 'Tap just before a cap!',
  'test.hintRetry': 'Tap to launch again',
};
