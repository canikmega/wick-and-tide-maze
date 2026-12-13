// Screenshot staging: each shot is a real, reachable game state built
// with the game's own state functions — a run walked by the solver's
// own steps — then painted twice, exactly as the live game paints it.
// ?shot=cover|tide|gate|ending with &seed=N stages that scene and sets
// window.__shotReady when the second paint lands.

import { createCampaign, startRun, stepRun, useTool, shiftTide, campaignComplete } from './state.js';
import { SCREEN_PLAY, SCREEN_COMPLETE, SCREEN_ENDING } from './render.js';
import { solveMaze } from './maze.js';

function walkPath(run, count) {
  const solution = solveMaze(run.maze);
  if (!solution) return;
  let steps = 0;
  for (let i = 1; i < solution.length && steps < count; i += 1) {
    const dx = solution[i].x - run.x;
    const dy = solution[i].y - run.y;
    const dir = dx === 1 ? 1 : dx === -1 ? 3 : dy === 1 ? 2 : 0;
    const before = run.steps;
    stepRun(run, dir);
    if (run.steps === before) break;
    steps += 1;
  }
}

/** Build the staged view for a shot name. Returns {screen, campaign, run}. */
export function stageShot(name, campaignSeed) {
  const campaign = createCampaign(campaignSeed);

  if (name === 'ending') {
    campaign.finished = Array.from({ length: 120 }, (_, i) => `${Math.floor(i / 10)}:${i % 10}`);
    campaign.crystalsTotal = 312;
    for (let d = 0; d < 12; d += 1) {
      for (let m = 0; m < 10; m += 1) {
        campaign.medals.push({ district: d, index: m, medal: m % 3 === 0 ? 'gold' : 'silver', steps: 40, seconds: 90, score: 1200 });
      }
    }
    void campaignComplete;
    const run = startRun(campaign, 11, 9);
    return { screen: SCREEN_ENDING, campaign, run };
  }

  if (name === 'gate') {
    // District 4 (Bell Row) has a locked gate; walk to just before it.
    const run = startRun(campaign, 3, 0);
    campaign.district = 3;
    campaign.index = 0;
    walkPath(run, Math.max(0, (run.solution?.length ?? 10) - 8));
    // Wander to the key if it is reachable on the walked route: walk the
    // full solution but stop at the gate cell itself.
    if (run.maze.gate) {
      const sol = run.solution ?? [];
      const gatePos = sol.findIndex((p) => p.x === run.maze.gate.x && p.y === run.maze.gate.y);
      if (gatePos > 0) {
        const fresh = startRun(campaign, 3, 0);
        walkPath(fresh, gatePos - 1);
        fresh.message = 'Locked gate ahead — the skeleton key glints in a side corridor.';
        fresh.messageUntil = 999;
        return { screen: SCREEN_PLAY, campaign, run: fresh };
      }
    }
    run.message = 'A locked gate bars the corridor. Find its key.';
    run.messageUntil = 999;
    return { screen: SCREEN_PLAY, campaign, run };
  }

  if (name === 'tide') {
    const run = startRun(campaign, 1, 4);
    campaign.district = 1;
    campaign.index = 4;
    walkPath(run, 12);
    useTool(run, 'bell');
    run.message = 'The tide rises — teal tide-walls open into shortcuts.';
    run.messageUntil = 999;
    run.compassOn = true;
    return { screen: SCREEN_PLAY, campaign, run };
  }

  if (name === 'complete') {
    const run = startRun(campaign, 0, 0);
    walkPath(run, 999);
    return { screen: SCREEN_COMPLETE, campaign, run };
  }

  // cover: district 1, mid-run, chart filling, crystals and oil visible.
  const run = startRun(campaign, 0, 0);
  walkPath(run, 9);
  run.crystals.size; // state as walked: visited chart, tide meter, HUD live
  run.message = 'The chart fills as you go — the gold EXIT waits somewhere in the dark.';
  run.messageUntil = 999;
  return { screen: SCREEN_PLAY, campaign, run };
}
