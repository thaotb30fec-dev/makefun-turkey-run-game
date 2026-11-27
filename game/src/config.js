// Every tuning number and colour for Turkey Run in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of world scrolled per metre of distance. */
export const PX_PER_METER = 10;

/** How far the turkey must run to reach the forest gate and escape. */
export const GOAL_DISTANCE = 1000;

export const TURKEY = {
  /** Screen x of the turkey; the world scrolls past it. */
  x: 300,
  width: 64,
  height: 56,
  duckHeight: 34,
  jumpVelocity: 1150,
  gravity: 3000,
  /** Holding Right sprints: faster scroll, faster score, tighter dodging. */
  sprintBonus: 1.3,
};

export const FARMER = {
  /** Gap in metres when a run starts; he tires and falls back while you run clean. */
  gapStart: 120,
  gapMax: 150,
  gapRegen: 3,
  gapHitObstacle: 30,
  gapHitKnife: 20,
  gapHitPuddle: 12,
  gapCaughtReset: 90,
  /** Screen pixels per metre of gap, for drawing him behind the turkey. */
  pxPerMeter: 4,
  /** Below this gap the screen edge pulses red: he is right behind you. */
  warnGap: 30,
};

export const LIVES = 3;

/** Speed and spawn rates grow with level; level is 1 + distance / 200, capped. */
export const LEVEL = { meters: 200, max: 8 };
export const SPEED = { base: 300, perLevel: 28, max: 520 };
export const SPAWN = {
  obstacleInterval: 1.15,
  obstacleScale: 0.92,
  obstacleMin: 0.55,
  knifeInterval: 4.2,
  knifeScale: 0.9,
  knifeMin: 2.4,
  pickupInterval: 1.9,
};

export const POINTS = { corn: 10, feather: 25, meter: 1 };

/** Pool sizes; the world allocates them once at boot and never again. */
export const POOL = { obstacles: 48, knives: 8, pickups: 32, particles: 140, decor: 48 };

export const PALETTE = {
  backdrop: '#2b1d16',
  skyTop: '#ff9d5c',
  skyMid: '#ffc98a',
  skyLow: '#ffe9b8',
  sun: '#fff3c4',
  sunGlow: 'rgba(255, 214, 130, 0.55)',
  hillFar: '#c98a5a',
  hillNear: '#a86b3f',
  barn: '#a63d2f',
  barnRoof: '#7c2d22',
  barnTrim: '#f3e6c8',
  grass: '#7da23f',
  grassDark: '#5d7f2e',
  dirt: '#b98a4e',
  dirtDark: '#9a6f38',
  fence: '#8a5a2b',
  fenceDark: '#6e4520',
  tree: '#4d7a2e',
  treeDark: '#3a5e22',
  bush: '#5d8a33',
  turkeyBody: '#8a5230',
  turkeyBelly: '#b07a45',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c96a2e', '#8a4a1e'],
  turkeyHead: '#e8e2d4',
  turkeyWattle: '#e5534b',
  turkeyBeak: '#f2a541',
  turkeyLeg: '#e8a33c',
  farmerShirt: '#c0392b',
  farmerOveralls: '#2e5fa3',
  farmerSkin: '#e8b88a',
  farmerHat: '#e8d28a',
  farmerBeard: '#d8d0c0',
  farmerBoot: '#4a2f1d',
  oven: '#2b2b30',
  ovenDoor: '#17171a',
  fire: ['#ffdd55', '#ff9d2e', '#ff5a1f', '#ff3d00'],
  knife: '#dfe5ec',
  knifeEdge: '#f7fafc',
  knifeHandle: '#7a4a26',
  corn: '#f2c94c',
  cornHusk: '#4d8a2e',
  feather: '#ffd94d',
  pie: '#c98a4a',
  pieCrust: '#e8b878',
  panel: 'rgba(38, 26, 18, 0.92)',
  panelEdge: '#e8a33c',
  text: '#fff6e0',
  muted: '#d8c49a',
  danger: '#ff5a3c',
  gold: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
