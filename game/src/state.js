// Run and campaign state: no drawing, no browser in here. A run is one
// maze; the campaign is all 120. The map fills as the player walks:
// visited cells are revealed, the rest stay dark on the chart.

import {
  DISTRICTS, MAZES_PER_DISTRICT, OIL_MAX, OIL_PER_STEP, OIL_DEAD_END_TOLL,
  OIL_PICKUP, TOOL_START, ENDINGS, REVEAL_LIT, REVEAL_DIM,
} from './config.js';
import { generateMaze, solveMaze, passageOpen, openDegree, keyOf, DIRS } from './maze.js';

export function createCampaign(seed) {
  return {
    seed,
    district: 0,
    index: 0,
    crystalsTotal: 0,
    medals: [], // {district, index, medal, steps, seconds, score}
    finished: [], // "district:index" keys of completed mazes
    best: {}, // key -> best score
  };
}

export function medalFor(steps, par) {
  if (steps <= par) return 'gold';
  if (steps <= Math.ceil(par * 1.4)) return 'silver';
  return 'bronze';
}

export function endingFor(crystalsTotal) {
  let found = ENDINGS[0];
  for (const e of ENDINGS) if (crystalsTotal >= e.min) found = e;
  return found;
}

export function startRun(campaign, district, index) {
  const spec = DISTRICTS[district];
  const maze = generateMaze(district, index, campaign.seed);
  const run = {
    campaign,
    district,
    index,
    maze,
    x: maze.start.x,
    y: maze.start.y,
    steps: 0,
    seconds: 0,
    oil: OIL_MAX + spec.oilBonus,
    oilMax: OIL_MAX + spec.oilBonus,
    tideHigh: false,
    tideIn: spec.tideEvery,
    tideEvery: spec.tideEvery,
    visited: new Set([keyOf(0, 0)]),
    trail: [{ x: 0, y: 0 }],
    crystals: new Set(),
    oilsTaken: new Set(),
    gateOpen: false,
    keyTaken: false,
    tools: { ...TOOL_START },
    lanternBoost: 0,
    bootsLeft: 0,
    compassOn: false,
    threadOn: false,
    message: '',
    messageUntil: 0,
    done: false,
    won: false,
    score: 0,
    medal: null,
    deadEndsTolled: new Set(),
    solution: solveMaze(maze),
  };
  return run;
}

export function revealRadius(run) {
  let r = run.oil > 0 ? REVEAL_LIT : REVEAL_DIM;
  if (run.lanternBoost > 0) r += 2;
  return r;
}

export function isRevealed(run, x, y) {
  const r = revealRadius(run);
  for (const k of run.visited) {
    const [vx, vy] = k.split(',').map(Number);
    if (Math.abs(vx - x) + Math.abs(vy - y) <= r) return true;
  }
  return false;
}

export function exploredPct(run) {
  return Math.round((run.visited.size / (run.maze.w * run.maze.h)) * 100);
}

function tollDeadEnd(run) {
  const k = keyOf(run.x, run.y);
  if (run.deadEndsTolled.has(k)) return;
  if (openDegree(run.maze, run.x, run.y) === 1 && !(run.x === run.maze.start.x && run.y === run.maze.start.y)) {
    run.deadEndsTolled.add(k);
    run.oil = Math.max(0, run.oil - OIL_DEAD_END_TOLL);
    run.message = 'Dead end — the tide tolls 6 oil.';
    run.messageUntil = run.seconds + 2;
  }
}

function collectHere(run) {
  const k = keyOf(run.x, run.y);
  for (const c of run.maze.crystals) {
    if (keyOf(c.x, c.y) === k && !run.crystals.has(k)) {
      run.crystals.add(k);
      run.message = `Tide crystal ${run.crystals.size} of 3 — it sings when the tide turns.`;
      run.messageUntil = run.seconds + 2;
      return 'crystal';
    }
  }
  for (const o of run.maze.oils) {
    if (keyOf(o.x, o.y) === k && !run.oilsTaken.has(k)) {
      run.oilsTaken.add(k);
      run.oil = Math.min(run.oilMax, run.oil + OIL_PICKUP);
      run.message = `Lantern oil +${OIL_PICKUP}.`;
      run.messageUntil = run.seconds + 2;
      return 'oil';
    }
  }
  if (run.maze.keyCell && keyOf(run.maze.keyCell.x, run.maze.keyCell.y) === k && !run.keyTaken) {
    run.keyTaken = true;
    run.tools.key += 1;
    run.message = 'Skeleton key found — one locked gate will open.';
    run.messageUntil = run.seconds + 2;
    return 'key';
  }
  return null;
}

/** Try one step. Returns 'moved' | 'blocked' | 'gate' | 'exit' | event. */
export function stepRun(run, dirIndex) {
  if (run.done) return 'blocked';
  const d = DIRS[dirIndex];
  if (!passageOpen(run.maze, run.x, run.y, d, run.tideHigh)) return 'blocked';
  const nx = run.x + d.dx;
  const ny = run.y + d.dy;
  if (run.maze.gate && nx === run.maze.gate.x && ny === run.maze.gate.y && !run.gateOpen) {
    if (run.tools.key > 0) {
      run.tools.key -= 1;
      run.gateOpen = true;
      run.message = 'The skeleton key turns — the gate swings open.';
      run.messageUntil = run.seconds + 2;
    } else {
      run.message = 'Locked gate. Find its skeleton key first.';
      run.messageUntil = run.seconds + 2;
      return 'gate';
    }
  }
  run.x = nx;
  run.y = ny;
  run.steps += 1;
  if (run.bootsLeft > 0) run.bootsLeft -= 1;
  else run.oil = Math.max(0, run.oil - OIL_PER_STEP);
  if (run.lanternBoost > 0) run.lanternBoost -= 1;
  run.tideIn -= 1;
  if (run.tideIn <= 0) shiftTide(run);
  run.visited.add(keyOf(nx, ny));
  run.trail.push({ x: nx, y: ny });
  tollDeadEnd(run);
  const event = collectHere(run);
  if (nx === run.maze.exit.x && ny === run.maze.exit.y) {
    finishRun(run);
    return 'exit';
  }
  return event || 'moved';
}

export function shiftTide(run) {
  run.tideHigh = !run.tideHigh;
  run.tideIn = run.tideEvery;
  run.message = run.tideHigh
    ? 'The tide rises — teal tide-walls open into shortcuts.'
    : 'The tide falls — tide-walls close again. Re-chart your route.';
  run.messageUntil = run.seconds + 3;
}

export function useTool(run, id) {
  if (run.done) return false;
  if (id === 'key') {
    run.message = 'Keys work by walking into a locked gate.';
    run.messageUntil = run.seconds + 2;
    return false;
  }
  if ((run.tools[id] ?? 0) <= 0) {
    run.message = 'None left. Find more in the maze — or finish and move on.';
    run.messageUntil = run.seconds + 2;
    return false;
  }
  run.tools[id] -= 1;
  if (id === 'lantern') {
    run.lanternBoost = 12;
    run.message = 'Brass lantern raised — the light reaches further.';
  } else if (id === 'compass') {
    run.compassOn = true;
    run.message = 'Compass rose spins — follow the gold arrow to the exit.';
  } else if (id === 'thread') {
    run.threadOn = !run.threadOn;
    run.tools.thread += run.threadOn ? 0 : 0;
    run.message = run.threadOn ? 'Thread laid — your walked path glows gold.' : 'Thread gathered in.';
    if (!run.threadOn) run.tools.thread += 1; // toggling off refunds the spool
  } else if (id === 'bell') {
    shiftTide(run);
  } else if (id === 'boots') {
    run.bootsLeft = 10;
    run.message = 'Swift boots — the next 10 steps cost no oil.';
  }
  run.messageUntil = run.seconds + 2;
  return true;
}

/** Next step of the shortest open route, for the compass arrow. */
export function compassStep(run) {
  const sol = solveMaze(run.maze);
  if (!sol) return null;
  const at = sol.findIndex((p) => p.x === run.x && p.y === run.y);
  if (at === -1 || at + 1 >= sol.length) return null;
  const next = sol[at + 1];
  return { dx: next.x - run.x, dy: next.y - run.y };
}

function finishRun(run) {
  run.done = true;
  run.won = true;
  run.medal = medalFor(run.steps, run.maze.par);
  const over = Math.max(0, run.steps - run.maze.par);
  run.score = Math.max(
    0,
    1000 + run.crystals.size * 250 + (run.medal === 'gold' ? 300 : run.medal === 'silver' ? 150 : 0)
      - over * 5 - Math.floor(run.seconds) * 2,
  );
  run.campaign.crystalsTotal += run.crystals.size;
  const key = `${run.district}:${run.index}`;
  if (!run.campaign.finished.includes(key)) run.campaign.finished.push(key);
  run.campaign.medals.push({
    district: run.district, index: run.index, medal: run.medal,
    steps: run.steps, seconds: Math.round(run.seconds), score: run.score,
  });
  const prev = run.campaign.best[key] ?? 0;
  if (run.score > prev) run.campaign.best[key] = run.score;
}

export function campaignComplete(campaign) {
  return campaign.finished.length >= 120;
}
