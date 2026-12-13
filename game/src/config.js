// Wick & Tide — the Marrowgate Maze: every tunable number in one place.
// Districts grow harder for a reason: bigger mazes, faster tides, less oil,
// more tide-walls and (from district 4) a locked gate that needs its key.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const DEFAULT_SEED = 20261212;
export const MAZES_PER_DISTRICT = 10;
export const DISTRICT_COUNT = 12;
export const TOTAL_MAZES = DISTRICT_COUNT * MAZES_PER_DISTRICT;
export const CRYSTALS_PER_MAZE = 3;
export const TOTAL_CRYSTALS = TOTAL_MAZES * CRYSTALS_PER_MAZE;
export const MEDAL_COUNT = TOTAL_MAZES; // one medal per finished maze

export const OIL_MAX = 100;
export const OIL_PER_STEP = 1;
export const OIL_DEAD_END_TOLL = 6;
export const OIL_PICKUP = 25;

// Reveal radius in cells: lantern lit vs lantern out (oil empty).
export const REVEAL_LIT = 3;
export const REVEAL_DIM = 1;

export const DISTRICTS = [
  { name: 'Saltmarket', hue: '#e8b34b', size: 9, tideEvery: 30, tideWalls: 0.06, oilBonus: 30 },
  { name: 'Gull Steps', hue: '#7fd4c1', size: 11, tideEvery: 28, tideWalls: 0.08, oilBonus: 25 },
  { name: 'Ink Quay', hue: '#8fa8ff', size: 11, tideEvery: 26, tideWalls: 0.09, oilBonus: 25 },
  { name: 'Bell Row', hue: '#f2d06b', size: 13, tideEvery: 24, tideWalls: 0.10, oilBonus: 20 },
  { name: 'Moss Gate', hue: '#9ed07a', size: 13, tideEvery: 24, tideWalls: 0.11, oilBonus: 20 },
  { name: 'Cinder Wharf', hue: '#ff9a5c', size: 15, tideEvery: 22, tideWalls: 0.11, oilBonus: 15 },
  { name: 'Wren Hollow', hue: '#d98fb0', size: 15, tideEvery: 22, tideWalls: 0.12, oilBonus: 15 },
  { name: 'Fog Stair', hue: '#a8b8c8', size: 17, tideEvery: 20, tideWalls: 0.12, oilBonus: 10 },
  { name: 'Amber Docks', hue: '#ffb84d', size: 17, tideEvery: 20, tideWalls: 0.13, oilBonus: 10 },
  { name: 'Thorn Chapel', hue: '#c98f6b', size: 19, tideEvery: 18, tideWalls: 0.13, oilBonus: 5 },
  { name: 'Low Lantern', hue: '#ffe27a', size: 21, tideEvery: 18, tideWalls: 0.14, oilBonus: 5 },
  { name: 'Marrowgate Heart', hue: '#ff6b6b', size: 21, tideEvery: 16, tideWalls: 0.15, oilBonus: 0 },
];

// The six route tools. Each changes the route instead of the score alone.
export const TOOLS = [
  { id: 'lantern', name: 'Brass Lantern', key: 'L', blurb: 'Widens the light: +2 reveal for 12 steps.' },
  { id: 'compass', name: 'Compass Rose', key: 'C', blurb: 'Points along the shortest open route to the exit.' },
  { id: 'thread', name: 'Spool Thread', key: 'T', blurb: 'Lays a glowing thread on the path you walked.' },
  { id: 'bell', name: 'Tide Bell', key: 'B', blurb: 'Rings the tide now: tide-walls open or close at once.' },
  { id: 'key', name: 'Skeleton Key', key: 'K', blurb: 'Opens one locked gate. Found in the maze.' },
  { id: 'boots', name: 'Swift Boots', key: 'G', blurb: 'Next 10 steps cost no oil.' },
];

export const TOOL_START = { lantern: 2, compass: 2, thread: 1, bell: 1, key: 0, boots: 1 };

// Ending thresholds on tide crystals gathered across the whole campaign.
export const ENDINGS = [
  { id: 'dim', name: 'The Dim Ending', min: 0, text: 'Pip reaches the Heart with a guttering wick. Marrowgate stays dark — but the way out is known now.' },
  { id: 'bright', name: 'The Bright Ending', min: 180, text: 'Half the tide crystals burn in the Heart lantern. Marrowgate glows street by street.' },
  { id: 'radiant', name: 'The Radiant Ending', min: 300, text: 'Nearly every crystal sings. The tide itself carries light, and no corridor of Marrowgate is dark again.' },
];

export const BEST_KEY = 'wick-and-tide-best-v1';
export const SAVE_KEY = 'wick-and-tide-save-v1';
