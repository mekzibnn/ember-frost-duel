// Ember vs Frost v3 — tuning + palettes. Single source of truth for numbers.
// All drawing and logic reads from here so the game stays consistent.

export const CFG = {
  W: 1280,
  H: 720,
  GROUND: 600,
  GRAVITY: 1.05,
  JUMP_VEL: -18.5,
  ROUND_TIME: 60, // seconds per round
  ROUNDS_TO_WIN: 2,
  MAX_HP: 100,
  MAX_METER: 100,
  BUFFER_FRAMES: 8,
  RAGE_HP: 25, // hp at or below this enters Rage
  RAGE_DMG: 1.1,
  COUNTER_DMG: 1.25,
  CHIP: 0.1, // blocked hits deal 10% as chip damage
  WALK_EMBER: 5.4,
  WALK_FROST: 3.9,
  DASH_SPEED: 11.5,
  DASH_FRAMES: 13,
  HITSTOP_JAB: 3,
  HITSTOP_HEAVY: 6,
  KO_SLOWMO: 150, // frames of slow motion after a KO
  COMBO_WINDOW: 60, // frames to keep a combo alive

  // Fighter bodies (pixels, feet origin at ground)
  EMBER: {
    id: 'ember',
    name: 'EMBER',
    height: 298,
    width: 92,
    speed: 5.4,
    // layered robe palette: [dark, base, light, rim]
    robe: ['#7a0e12', '#c21f26', '#ff5a3c', '#ffb347'],
    robeInner: ['#8f1d10', '#e8481f', '#ff8a4d'],
    sash: '#ffc233',
    skin: ['#e8a06a', '#f6c48d', '#ffe0b0'],
    hair: '#1c1210',
    headband: '#e8321e',
    bandTail: '#ff6a2a',
    steel: ['#5a5f6b', '#c9d2de', '#ffffff'],
    steelEdge: '#fff3c4',
    boot: ['#4a1a12', '#7a2a18'],
    eye: '#ffdf6b',
  },
  FROST: {
    id: 'frost',
    name: 'FROST',
    height: 342,
    width: 128,
    speed: 3.9,
    armor: ['#12283f', '#1f4d7a', '#3f8fd2', '#aee6ff'],
    armorTrim: '#bfe9ff',
    fur: ['#dfe9f2', '#ffffff'],
    skin: ['#9db8cc', '#c4d9e8', '#e8f4ff'],
    helm: ['#16324a', '#2a5d8f', '#6db3e8'],
    eye: '#7fe7ff',
    hammer: ['#3a3f4a', '#8a93a3', '#d7e2ef'],
    hammerRune: '#8ef2ff',
    ice: ['#1d6fb8', '#5fb8f2', '#c8f1ff'],
    boot: ['#10233a', '#1e4066'],
  },

  STAGE: {
    skyTop: '#2b1055',
    skyMid: '#7a2a6d',
    skyLow: '#ff7a3c',
    sunCore: '#fff3b0',
    sunGlow: '#ff9a3c',
    farMountain: '#6b3a7d',
    farSnow: '#dcc8ec',
    nearMountain: '#3d1f5e',
    torii: '#c22a1e',
    pagoda: '#2a1545',
    lantern: '#8a8f98',
    sakura: '#ff9ecf',
    petal: '#ffb3d9',
    floorBase: '#6b4a2f',
    floorDark: '#4a2f1c',
    floorLine: '#3a2413',
    grass: '#4d7a3a',
    rock: '#5a5560',
  },
};
