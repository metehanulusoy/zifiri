/** Everything the player can change. Kept in localStorage, never inside a saved game. */
export const ACTIONS = [
  'up',
  'down',
  'left',
  'right',
  'fire',
  'alt',
  'run',
  'crouch',
  'roll',
  'interact',
  'light',
  'reload',
  'turnLeft',
  'turnRight',
  'slot1',
  'slot2',
  'slot3',
  'slot4',
  'slot5',
  'slot6',
  'next',
  'prev',
  'bag',
  'build',
  'map',
  'notebook',
  'pause',
  'horn',
  'bandage',
  'master',
  'switches',
] as const;
export type ActionId = (typeof ACTIONS)[number];

export interface Settings {
  lang: 'tr' | 'en';
  textSize: 0 | 1 | 2;
  /** Plain system font instead of the pixel font in menus. */
  plainFont: boolean;
  volume: { master: number; effects: number; music: number; ui: number };
  shake: boolean;
  flash: boolean;
  vibration: boolean;
  blood: boolean;
  reduceMotion: boolean;
  /** Game speed, 0.7 to 1. */
  speed: number;
  aimAssist: 0 | 1 | 2;
  toggleRun: boolean;
  toggleCrouch: boolean;
  /** Searching and mending go on only while the key is held; otherwise one press is enough. */
  holdWork: boolean;
  leftHanded: boolean;
  /** Play on the whole screen; asked for with every start, because a browser forgets it. */
  fullScreen: boolean;
  /** Sounds in words: none, what is dangerous, or everything. */
  subtitles: 'off' | 'danger' | 'all';
  noiseRing: boolean;
  /** Lamps switch themselves on and off with the waves: always, never, or only on Easy. */
  autoSwitch: 'easy' | 'on' | 'off';
  quality: 'auto' | 'high' | 'medium' | 'low';
  /** Brightens the picture of the night for dim screens, 0 to 3. The rules of light do not change. */
  nightLight: 0 | 1 | 2 | 3;
  touchSize: number;
  /** Keyboard codes (KeyboardEvent.code) and Mouse0..Mouse4, WheelUp, WheelDown. */
  keys: Record<ActionId, string[]>;
  /** Gamepad button numbers of the standard layout. */
  pad: Partial<Record<ActionId, number[]>>;
}

/** `calm`: the device asks for less motion. `small`: a phone, often held in daylight. */
export function defaultSettings(lang: 'tr' | 'en' = 'tr', calm = false, small = false): Settings {
  return {
    lang,
    textSize: 0,
    plainFont: false,
    volume: { master: 0.8, effects: 1, music: 0.7, ui: 0.8 },
    shake: !calm,
    flash: !calm,
    vibration: true,
    blood: true,
    reduceMotion: calm,
    speed: 1,
    aimAssist: 1,
    toggleRun: false,
    toggleCrouch: true,
    holdWork: false,
    leftHanded: false,
    fullScreen: small,
    subtitles: 'danger',
    noiseRing: true,
    autoSwitch: 'easy',
    quality: 'auto',
    nightLight: small ? 1 : 0,
    touchSize: 1,
    keys: {
      up: ['KeyW', 'ArrowUp'],
      down: ['KeyS', 'ArrowDown'],
      left: ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      fire: ['Mouse0'],
      alt: ['Mouse2'],
      run: ['ShiftLeft', 'ShiftRight'],
      crouch: ['KeyC'],
      roll: ['Space'],
      interact: ['KeyE'],
      light: ['KeyF'],
      reload: ['KeyR'],
      turnLeft: ['KeyZ'],
      turnRight: ['KeyX'],
      slot1: ['Digit1'],
      slot2: ['Digit2'],
      slot3: ['Digit3'],
      slot4: ['Digit4'],
      slot5: ['Digit5'],
      slot6: ['Digit6'],
      next: ['WheelDown'],
      prev: ['WheelUp'],
      bag: ['Tab', 'KeyI'],
      build: ['KeyB'],
      map: ['KeyM'],
      notebook: ['KeyJ'],
      pause: ['Escape', 'KeyP'],
      horn: ['KeyH'],
      bandage: ['KeyG'],
      master: ['KeyQ'],
      switches: ['KeyV'],
    },
    pad: {
      roll: [0],
      crouch: [1],
      interact: [2],
      reload: [3],
      turnLeft: [4],
      turnRight: [5],
      alt: [6],
      fire: [7],
      bag: [8],
      pause: [9],
      run: [10],
      bandage: [11],
      light: [12],
      master: [13],
      prev: [14],
      next: [15],
    },
  };
}
