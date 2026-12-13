// Maze generation and solving. One job: build a maze that is always
// solvable, with a known par, tide-walls, crystals, oil and (later
// districts) one locked gate whose key sits on a reachable branch.
// Walls are bitmasks per cell: N=1 E=2 S=4 W=8. Tide-walls use the same
// bits in a second mask and open only while the tide is high.

import { DISTRICTS, CRYSTALS_PER_MAZE } from './config.js';
import { createRandom, mazeSeed, shuffle } from './random.js';

export const DIR_N = 0;
export const DIR_E = 1;
export const DIR_S = 2;
export const DIR_W = 3;

export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4 },
  { dx: 1, dy: 0, bit: 2, opp: 8 },
  { dx: 0, dy: 1, bit: 4, opp: 1 },
  { dx: -1, dy: 0, bit: 8, opp: 2 },
];

export const keyOf = (x, y) => `${x},${y}`;

function bfs(maze, passTide) {
  const { w, h } = maze;
  const dist = new Int32Array(w * h).fill(-1);
  const prev = new Int32Array(w * h).fill(-1);
  const queue = [0];
  dist[0] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    const cx = cur % w;
    const cy = Math.floor(cur / w);
    for (const d of DIRS) {
      const nx = cx + d.dx;
      const ny = cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (maze.walls[cur] & d.bit) {
        const isTide = maze.tide[cur] & d.bit;
        if (!isTide || !passTide) continue;
      }
      const ni = ny * w + nx;
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  return { dist, prev };
}

/** Shortest open route (tide-walls closed) from start to exit, as cells. */
export function solveMaze(maze) {
  const { dist, prev } = bfs(maze, false);
  const target = maze.exit.y * maze.w + maze.exit.x;
  if (dist[target] === -1) return null;
  const path = [];
  let cur = target;
  while (cur !== -1) {
    path.push({ x: cur % maze.w, y: Math.floor(cur / maze.w) });
    cur = prev[cur];
  }
  path.reverse();
  return path;
}

/** True when the step from (x,y) in direction d is open in this tide. */
export function passageOpen(maze, x, y, d, tideHigh) {
  const i = y * maze.w + x;
  if (!(maze.walls[i] & d.bit)) return true;
  if (tideHigh && (maze.tide[i] & d.bit)) return true;
  return false;
}

/** Degree of a cell: how many open neighbours it has (tide-walls closed). */
export function openDegree(maze, x, y) {
  let n = 0;
  for (const d of DIRS) if (passageOpen(maze, x, y, d, false)) n += 1;
  return n;
}

export function generateMaze(district, index, campaignSeed) {
  const spec = DISTRICTS[district];
  const w = spec.size;
  const h = spec.size;
  const rng = createRandom(mazeSeed(campaignSeed, district, index));
  const walls = new Uint8Array(w * h).fill(15);
  const tide = new Uint8Array(w * h);

  // Recursive backtracker: carve a perfect maze, then punch loops so a
  // wrong turn is a detour, not always a dead end.
  const seen = new Uint8Array(w * h);
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = shuffle(
      DIRS.filter((d) => {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny * w + nx];
      }),
      rng,
    );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[0];
    const nx = cur.x + d.dx;
    const ny = cur.y + d.dy;
    walls[cur.y * w + cur.x] &= ~d.bit;
    walls[ny * w + nx] &= ~d.opp;
    seen[ny * w + nx] = 1;
    stack.push({ x: nx, y: ny });
  }

  // Loops: open about 6% of the remaining interior walls.
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      for (const d of [DIRS[DIR_E], DIRS[DIR_S]]) {
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (nx >= w || ny >= h) continue;
        const i = y * w + x;
        if ((walls[i] & d.bit) && rng() < 0.06) {
          walls[i] &= ~d.bit;
          walls[ny * w + nx] &= ~d.opp;
        }
      }
    }
  }

  const maze = {
    w, h, walls, tide,
    start: { x: 0, y: 0 },
    exit: { x: w - 1, y: h - 1 },
    crystals: [], oils: [], gate: null, keyCell: null, par: 0,
  };

  // Tide-walls: a share of the walls that remain, marked teal. They only
  // ever open shortcuts: the base maze stays solvable with them closed.
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      for (const d of [DIRS[DIR_E], DIRS[DIR_S]]) {
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (nx >= w || ny >= h) continue;
        if ((walls[i] & d.bit) && rng() < spec.tideWalls) {
          tide[i] |= d.bit;
          tide[ny * w + nx] |= d.opp;
        }
      }
    }
  }

  // Tide floor: every maze carries tide-walls, so the tide mechanic is
  // visible in every district, not only in the larger mazes.
  const tideSegments = () => {
    let n = 0;
    for (let i = 0; i < tide.length; i += 1) {
      if (tide[i] & 2) n += 1;
      if (tide[i] & 4) n += 1;
    }
    return n;
  };
  outer: for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (tideSegments() >= 6) break outer;
      const i = y * w + x;
      for (const d of [DIRS[DIR_E], DIRS[DIR_S]]) {
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (nx >= w || ny >= h) continue;
        if ((walls[i] & d.bit) && !(tide[i] & d.bit) && rng() < 0.5) {
          tide[i] |= d.bit;
          tide[ny * w + nx] |= d.opp;
          if (tideSegments() >= 6) break outer;
        }
      }
    }
  }

  // Exit: the cell farthest from the start, so the way out is worth finding.
  const { dist } = bfs(maze, false);
  let far = 0;
  for (let i = 1; i < dist.length; i += 1) if (dist[i] > dist[far]) far = i;
  maze.exit = { x: far % w, y: Math.floor(far / w) };
  const solution = solveMaze(maze);
  maze.par = solution ? solution.length - 1 : 0;

  // Crystals in far dead ends; oil in nearer ones. Dead ends are the
  // cells a wrong turn costs you: reaching them is rewarded.
  const deadEnds = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (x === 0 && y === 0) continue;
      if (keyOf(x, y) === keyOf(maze.exit.x, maze.exit.y)) continue;
      if (openDegree(maze, x, y) === 1) deadEnds.push({ x, y, d: dist[y * w + x] });
    }
  }
  deadEnds.sort((a, b) => b.d - a.d);
  const taken = new Set();
  for (const cell of deadEnds) {
    if (maze.crystals.length >= CRYSTALS_PER_MAZE) break;
    maze.crystals.push({ x: cell.x, y: cell.y });
    taken.add(keyOf(cell.x, cell.y));
  }
  for (const cell of deadEnds) {
    if (maze.oils.length >= 2) break;
    if (taken.has(keyOf(cell.x, cell.y))) continue;
    maze.oils.push({ x: cell.x, y: cell.y });
    taken.add(keyOf(cell.x, cell.y));
  }
  // Fallback (tiny mazes have few dead ends): crystals on far open cells.
  let guard = 0;
  while (maze.crystals.length < CRYSTALS_PER_MAZE && guard < w * h * 2) {
    guard += 1;
    const x = Math.floor(rng() * w);
    const y = Math.floor(rng() * h);
    if (keyOf(x, y) === keyOf(0, 0) || keyOf(x, y) === keyOf(maze.exit.x, maze.exit.y)) continue;
    if (taken.has(keyOf(x, y))) continue;
    maze.crystals.push({ x, y });
    taken.add(keyOf(x, y));
  }

  // Locked gate (district 4+): one cell on the solution path, past its
  // midpoint, with its key in a dead-end branch before the gate.
  if (district >= 3 && solution && solution.length > 12) {
    const gateAt = solution[Math.floor(solution.length * 0.6)];
    const gateKey = keyOf(gateAt.x, gateAt.y);
    const before = deadEnds.filter((c) => {
      const onPath = solution.findIndex((p) => p.x === c.x && p.y === c.y);
      const gatePos = solution.findIndex((p) => p.x === gateAt.x && p.y === gateAt.y);
      return onPath === -1 || onPath < gatePos;
    });
    if (before.length > 0 && gateKey !== keyOf(maze.exit.x, maze.exit.y)) {
      const keyCell = before[before.length - 1];
      maze.gate = { x: gateAt.x, y: gateAt.y };
      maze.keyCell = { x: keyCell.x, y: keyCell.y };
    }
  }

  return maze;
}

/** Count of tide-wall segments, for the HUD and the dossier outline. */
export function countTideWalls(maze) {
  let n = 0;
  for (let i = 0; i < maze.tide.length; i += 1) {
    if (maze.tide[i] & 2) n += 1;
    if (maze.tide[i] & 4) n += 1;
  }
  return n;
}
