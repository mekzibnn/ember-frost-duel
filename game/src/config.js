// Every tuning number, colour and fighter definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };
export const STEP = 1 / 60;
export const ARENA = { left: 90, right: 1190 };
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const SURGE_COST = 100;
export const RAGE_HP = 25;
export const RAGE_MULT = 1.15;
export const COUNTER_MULT = 1.25;
export const CHIP_FRACTION = 0.1;
export const COMBO_WINDOW = 60;
export const INPUT_BUFFER_FRAMES = 8;

/** Default seed for the staged screenshots, so every capture matches. */
export const SHOT_SEED = 42;

export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'Blade of the Dawn',
    height: 330,
    halfWidth: 34,
    walkSpeed: 340,
    jumpVel: 980,
    gravity: 2700,
    spawnX: 460,
    skin: '#f2c184',
    hair: '#2b1a12',
    main: '#e8392a',
    dark: '#7a130d',
    cloth: '#c22418',
    accent: '#ffb03a',
    glow: '#ff7a2a',
    rim: '#ffd28a',
    meter: '#ffcf3d',
  },
  frost: {
    id: 'frost',
    name: 'FROST',
    title: 'Hammer of the Deep Cold',
    height: 382,
    halfWidth: 46,
    walkSpeed: 255,
    jumpVel: 900,
    gravity: 2700,
    spawnX: 820,
    skin: '#bfe6f2',
    hair: '#dceeff',
    main: '#2f7fd0',
    dark: '#123a6b',
    cloth: '#1d5ea8',
    accent: '#7fd4ff',
    glow: '#4fb8ff',
    rim: '#cfeeff',
    meter: '#7fd4ff',
  },
};

export const PALETTE = {
  skyTop: '#2a1040',
  skyMid: '#7a2a5e',
  skyLow: '#e2603a',
  horizon: '#f7a44a',
  sunCore: '#ffe9a3',
  sunEdge: '#ff9a3c',
  mountainFar: '#4a2358',
  mountainNear: '#341641',
  silhouette: '#241031',
  floor: '#6b4a2f',
  floorDark: '#4a2c1c',
  floorLine: '#3d2a1a',
  torchPole: '#3a2415',
  flameCore: '#ffe27a',
  flameEdge: '#ff7a1e',
  hudBg: '#1c0f22',
  hudBorder: '#0d060f',
  text: '#fff3df',
  muted: '#c9a98f',
  gold: '#ffcf3d',
  white: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
