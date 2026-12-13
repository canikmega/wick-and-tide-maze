// Boot and the one loop: input every frame, the run clock in real time,
// movement on key press or click, and the renderer paints what is there.
// Screens: title, districts, play, paused, maze complete, campaign
// ending, help. ?seed=N fixes the campaign seed; ?shot= stages a scene
// instead of running the loop, paints it twice and sets __shotReady.

import { DEFAULT_SEED, BEST_KEY, SAVE_KEY, DISTRICTS } from './config.js';
import { createCampaign, startRun, stepRun, useTool, campaignComplete, endingFor } from './state.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_MUTE, ACTION_HELP } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_DISTRICTS, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_COMPLETE, SCREEN_ENDING, SCREEN_HELP, cellAtPoint } from './render.js';
import { setMuted, isMuted, sfx } from './sound.js';
import { stageShot } from './shots.js';
import { DIRS } from './maze.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows: the best score lasts this visit only.
  }
}

function saveCampaign(campaign) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify({
      seed: campaign.seed, district: campaign.district, index: campaign.index,
      crystalsTotal: campaign.crystalsTotal, medals: campaign.medals,
      finished: campaign.finished, best: campaign.best,
    }));
  } catch {
    // Save is a courtesy, never a requirement.
  }
}

function loadCampaign() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data.seed !== seed) return null;
    const c = createCampaign(seed);
    Object.assign(c, data);
    return c;
  } catch {
    return null;
  }
}

if (shot) {
  const staged = stageShot(shot, seed);
  let painted = 0;
  const view = { screen: staged.screen, campaign: staged.campaign, run: staged.run, best: readBest() };
  const paint = () => {
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  runGame();
}

function runGame() {
  let campaign = loadCampaign() ?? createCampaign(seed);
  let screen = SCREEN_TITLE;
  let run = null;
  let best = readBest();
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function beginRun(district, index) {
    campaign.district = district;
    campaign.index = index;
    run = startRun(campaign, district, index);
    screen = SCREEN_PLAY;
    announce(`${DISTRICTS[district].name}, maze ${index + 1}. Reach the gold exit.`);
  }

  function advanceAfterComplete() {
    if (!run) return;
    if (campaignComplete(campaign)) {
      screen = SCREEN_ENDING;
      announce(`${endingFor(campaign.crystalsTotal).name}. All 120 mazes walked.`);
      return;
    }
    if (run.index + 1 < 10) beginRun(run.district, run.index + 1);
    else screen = SCREEN_DISTRICTS;
  }

  const input = createInput(
    canvas,
    (px, py) => {
      if (screen !== SCREEN_PLAY || !run) return null;
      const cell = cellAtPoint(run.maze, px, py);
      if (!cell) return null;
      const dx = cell.x - run.x;
      const dy = cell.y - run.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) return cell;
      return null;
    },
    (px, py) => {
      // Clicks on buttons are handled in the frame loop via takeClickPoint,
      // so the pointer handler only needs the cell walk below.
      void px; void py;
    },
  );

  renderer.onButton((id) => {
    sfx.click();
    if (id === 'play') beginRun(campaign.district, campaign.index);
    else if (id === 'districts') screen = SCREEN_DISTRICTS;
    else if (id === 'help') screen = SCREEN_HELP;
    else if (id === 'back-title') screen = SCREEN_TITLE;
    else if (id === 'quit-title') { saveCampaign(campaign); screen = SCREEN_TITLE; }
    else if (id.startsWith('district:')) {
      const d = Number(id.split(':')[1]);
      beginRun(d, 0);
    } else if (id === 'pause') screen = SCREEN_PAUSED;
    else if (id === 'resume') screen = SCREEN_PLAY;
    else if (id === 'restart' && run) beginRun(run.district, run.index);
    else if (id === 'mute') setMuted(!isMuted());
    else if (id === 'next') advanceAfterComplete();
    else if (id === 'replay' && run) beginRun(run.district, run.index);
    else if (id.startsWith('tool:') && run) {
      const tool = id.split(':')[1];
      const ok = useTool(run, tool);
      if (ok && tool === 'bell') sfx.bell();
      else if (ok) sfx.click();
    }
  });

  function handleCellClick(cell) {
    if (!run || screen !== SCREEN_PLAY) return;
    const dx = cell.x - run.x;
    const dy = cell.y - run.y;
    const dir = DIRS.findIndex((d) => d.dx === dx && d.dy === dy);
    if (dir === -1) return;
    applyStep(dir);
  }

  function applyStep(dir) {
    if (!run) return;
    const before = { x: run.x, y: run.y, steps: run.steps };
    const result = stepRun(run, dir);
    if (result === 'blocked') sfx.blocked();
    else if (result === 'gate') sfx.gate();
    else if (result === 'crystal') sfx.crystal();
    else if (result === 'oil') sfx.oil();
    else if (result === 'key') sfx.key();
    else if (run.x !== before.x || run.y !== before.y) sfx.step();
    if (result === 'exit') {
      sfx.win();
      if (run.score > best) { best = run.score; saveBest(best); }
      saveCampaign(campaign);
      screen = SCREEN_COMPLETE;
      announce(`Maze clear. ${run.medal} medal, score ${run.score}.`);
    } else if (run.steps !== before.steps && run.tideIn === run.tideEvery) {
      sfx.tide();
    }
    void before;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) setMuted(!isMuted());
    if (actions & ACTION_HELP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      screen = screen === SCREEN_HELP ? SCREEN_TITLE : SCREEN_HELP;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_RESTART && run && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      beginRun(run.district, run.index);
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) beginRun(campaign.district, campaign.index);
      else if (screen === SCREEN_COMPLETE) advanceAfterComplete();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }

    for (const item of input.takeQueue()) {
      if (typeof item === 'number') {
        if (screen === SCREEN_PLAY) applyStep(item);
      } else if (typeof item === 'string' && item.startsWith('tool:')) {
        if (screen === SCREEN_PLAY && run) useTool(run, item.split(':')[1]);
      }
    }

    const click = input.takeClickCell();
    if (click) handleCellClick(click);
    const point = input.takeClickPoint();
    if (point) renderer.handleClick(point.x, point.y);

    if (screen === SCREEN_PLAY && run && !run.done) run.seconds += dt;

    renderer.draw({ screen, campaign, run, best });
  }

  announce('Wick and Tide. Press Space or click Play to start.');
  requestAnimationFrame(frame);
}
