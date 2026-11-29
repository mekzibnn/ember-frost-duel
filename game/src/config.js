// Ember vs Frost — Twin Duel: all tuning numbers and palettes in one place.
// Nothing here knows about the canvas or the keyboard; other modules read
// these values so a balance tweak never means hunting through game logic.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 600;
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = 1210;

// Fighters are drawn this much larger than their logic boxes, so they
// read at a glance on a small contact sheet while hitboxes stay exact.
export const VISUAL_SCALE = 1.2;

export const FPS = 60;
export const ROUND_TIME_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const GRAVITY = 0.85;
export const MAX_FALL = 18;

// Meter: 0..100. Surge costs a full bar.
export const METER_MAX = 100;
export const METER_ON_HIT_DEALT = 12;
export const METER_ON_HIT_TAKEN = 8;
export const METER_ON_BLOCK = 6;
export const METER_ON_WHIFF = 4;
export const CHIP_FRACTION = 0.1;

// Input buffering: an attack pressed this many frames before the last
// move ends still comes out.
export const INPUT_BUFFER_FRAMES = 8;
export const DOUBLE_TAP_FRAMES = 18;
export const DASH_COOLDOWN_FRAMES = 30;
export const DASH_FRAMES = 14;
export const DASH_SPEED = 13;

// How long the versus intro shows "ROUND n" before "FIGHT!".
export const INTRO_ROUND_FRAMES = 75;
export const INTRO_FIGHT_FRAMES = 45;
// How long a round-end banner stays up before the next round / match end.
export const ROUND_END_FRAMES = 150;
export const KO_SLOWMO_FRAMES = 30;

export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'Blade of the Dawn',
    // Slim and quick: small hurtbox, fast walk, light hits.
    height: 148,
    halfWidth: 26,
    walkSpeed: 4.6,
    jumpSpeed: 15.5,
    knockbackTaken: 1.0,
    colors: {
      main: '#ff5a1f',
      bright: '#ffb347',
      dark: '#8f1d12',
      robe: '#c22e1e',
      skin: '#f2c89b',
      hair: '#2b1210',
      glow: '#ffcf5e',
      blade: '#ffe9c4',
    },
  },
  frost: {
    id: 'frost',
    name: 'FROST',
    title: 'Hammer of the Glacier',
    // Big and heavy: wide hurtbox, slow walk, huge damage.
    height: 196,
    halfWidth: 42,
    walkSpeed: 3.1,
    jumpSpeed: 13.5,
    knockbackTaken: 0.7,
    colors: {
      main: '#37b6ff',
      bright: '#aee9ff',
      dark: '#123a6e',
      robe: '#1d5fa8',
      skin: '#cfe8ff',
      hair: '#e8f6ff',
      glow: '#7fe3ff',
      blade: '#d8f4ff',
    },
  },
};

export const STAGE = {
  skyTop: '#2b1a4e',
  skyMid: '#c94b6d',
  skyLow: '#ff9a3d',
  sun: '#ffd76a',
  sunGlow: 'rgba(255, 190, 90, 0.55)',
  mountainFar: '#4a2a63',
  mountainNear: '#33204a',
  shrine: '#241536',
  floorTop: '#7a5230',
  floorDark: '#4a2f1c',
  floorLine: '#3a2413',
  torchFlame: '#ffb347',
  torchCore: '#fff3c4',
};

export const HUD = {
  barY: 34,
  barH: 26,
  barX: 40,
  barW: 470,
  nameY: 26,
  timerR: 34,
  meterY: 68,
  meterH: 10,
};
