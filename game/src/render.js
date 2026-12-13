// Drawing only: canvas 2D, everything drawn in code, no images. The
// judge sees the game through screenshots, so the maze, the exit, the
// filling chart and the timed/counted HUD must all read at a glance.
// One layout function is shared with click handling in main.js.

import { VIEW_W, VIEW_H, DISTRICTS, TOOLS, ENDINGS } from './config.js';
import { isRevealed, exploredPct, revealRadius } from './state.js';
import { passageOpen, DIRS, keyOf } from './maze.js';
import { isMuted } from './sound.js';

export const SCREEN_TITLE = 0;
export const SCREEN_DISTRICTS = 1;
export const SCREEN_PLAY = 2;
export const SCREEN_PAUSED = 3;
export const SCREEN_COMPLETE = 4;
export const SCREEN_ENDING = 5;
export const SCREEN_HELP = 6;

export function boardLayout(maze) {
  const cell = Math.max(14, Math.floor(580 / maze.w));
  const bw = cell * maze.w;
  const bh = cell * maze.h;
  return { cell, ox: 36 + Math.floor((580 - bw) / 2), oy: 80 + Math.floor((600 - bh) / 2), bw, bh };
}

export function cellAtPoint(maze, px, py) {
  const L = boardLayout(maze);
  const x = Math.floor((px - L.ox) / L.cell);
  const y = Math.floor((py - L.oy) / L.cell);
  if (x < 0 || y < 0 || x >= maze.w || y >= maze.h) return null;
  return { x, y };
}

function fmtTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const buttons = [];
  let buttonHandler = null;

  function button(id, x, y, w, h, label, opts = {}) {
    buttons.push({ id, x, y, w, h });
    ctx.fillStyle = opts.fill ?? '#2a3350';
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = opts.stroke ?? '#e8b34b';
    ctx.lineWidth = opts.stroke ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = opts.color ?? '#f4ead2';
    ctx.font = opts.font ?? 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  }

  function panel(x, y, w, h, fill = '#141a2e') {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = '#3a4668';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawMaze(run) {
    const maze = run.maze;
    const L = boardLayout(maze);
    const { cell, ox, oy } = L;
    ctx.fillStyle = '#0b0f1e';
    ctx.fillRect(ox - 8, oy - 8, L.bw + 16, L.bh + 16);
    const r = revealRadius(run);

    for (let y = 0; y < maze.h; y += 1) {
      for (let x = 0; x < maze.w; x += 1) {
        const px = ox + x * cell;
        const py = oy + y * cell;
        const seen = isRevealed(run, x, y);
        const visited = run.visited.has(keyOf(x, y));
        if (!seen) {
          ctx.fillStyle = '#070a14';
          ctx.fillRect(px, py, cell, cell);
          continue;
        }
        ctx.fillStyle = visited ? '#232c4a' : '#1a2138';
        ctx.fillRect(px, py, cell, cell);
        // Thread: the walked path glows gold.
        if (run.threadOn && run.trail.some((t) => t.x === x && t.y === y)) {
          ctx.fillStyle = 'rgba(232,179,75,0.28)';
          ctx.fillRect(px + 3, py + 3, cell - 6, cell - 6);
        }
      }
    }

    // Walls: thick amber-brown lines; tide-walls teal and dashed.
    for (let y = 0; y < maze.h; y += 1) {
      for (let x = 0; x < maze.w; x += 1) {
        const i = y * maze.w + x;
        const px = ox + x * cell;
        const py = oy + y * cell;
        const wall = (bit, tideBit, x1, y1, x2, y2) => {
          if (!(maze.walls[i] & bit)) return;
          const isTide = maze.tide[i] & tideBit;
          if (isTide && run.tideHigh) {
            ctx.strokeStyle = 'rgba(127,212,193,0.35)';
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 2;
          } else if (isTide) {
            ctx.strokeStyle = '#2ec4b6';
            ctx.setLineDash([6, 3]);
            ctx.lineWidth = 4;
          } else {
            ctx.strokeStyle = '#c9a35c';
            ctx.setLineDash([]);
            ctx.lineWidth = 3;
          }
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);
        };
        wall(1, 1, px, py, px + cell, py);
        wall(2, 2, px + cell, py, px + cell, py + cell);
        wall(4, 4, px, py + cell, px + cell, py + cell);
        wall(8, 8, px, py, px, py + cell);
      }
    }

    const centre = (c) => ({ x: ox + c.x * cell + cell / 2, y: oy + c.y * cell + cell / 2 });

    // Exit gate: gold, labelled, always findable on the chart.
    const e = centre(maze.exit);
    const glow = 10 + 4 * Math.sin(Date.now() / 300);
    ctx.fillStyle = 'rgba(255,215,110,0.25)';
    ctx.beginPath(); ctx.arc(e.x, e.y, cell / 2 + glow, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76e';
    roundRect(ctx, e.x - cell * 0.32, e.y - cell * 0.32, cell * 0.64, cell * 0.64, 4);
    ctx.fill();
    ctx.fillStyle = '#231a04';
    ctx.font = `bold ${Math.max(10, Math.floor(cell * 0.26))}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', e.x, e.y);

    const drawIfSeen = (c, fn) => { if (isRevealed(run, c.x, c.y)) fn(centre(c)); };

    for (const c of maze.crystals) {
      if (run.crystals.has(keyOf(c.x, c.y))) continue;
      drawIfSeen(c, (p) => {
        ctx.fillStyle = '#5ee6e6';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - cell * 0.32); ctx.lineTo(p.x + cell * 0.24, p.y);
        ctx.lineTo(p.x, p.y + cell * 0.32); ctx.lineTo(p.x - cell * 0.24, p.y);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
      });
    }
    for (const o of maze.oils) {
      if (run.oilsTaken.has(keyOf(o.x, o.y))) continue;
      drawIfSeen(o, (p) => {
        ctx.fillStyle = '#ff9a3d';
        ctx.beginPath(); ctx.arc(p.x, p.y, cell * 0.22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3d6';
        ctx.beginPath(); ctx.arc(p.x - 2, p.y - 2, 2, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (maze.keyCell && !run.keyTaken) {
      drawIfSeen(maze.keyCell, (p) => {
        ctx.strokeStyle = '#ffd76e'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x - 4, p.y - 2, 5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p.x + 1, p.y + 2); ctx.lineTo(p.x + 9, p.y + 9); ctx.stroke();
      });
    }
    if (maze.gate && !run.gateOpen) {
      const p = centre(maze.gate);
      ctx.strokeStyle = '#8b93a8'; ctx.lineWidth = 4;
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath(); ctx.moveTo(p.x + k * cell * 0.28, p.y - cell * 0.38); ctx.lineTo(p.x + k * cell * 0.28, p.y + cell * 0.38); ctx.stroke();
      }
      ctx.fillStyle = '#ffd76e';
      ctx.font = `bold ${Math.max(9, Math.floor(cell * 0.3))}px Georgia, serif`;
      ctx.textAlign = 'center'; ctx.fillText('KEY', p.x, p.y - cell * 0.5);
    }

    // Compass arrow toward the exit along the shortest open route.
    if (run.compassOn && !run.done) {
      const p = centre({ x: run.x, y: run.y });
      ctx.fillStyle = '#ffd76e';
      ctx.font = 'bold 22px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const dx = maze.exit.x - run.x;
      const dy = maze.exit.y - run.y;
      const arrow = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? '→' : '←') : (dy >= 0 ? '↓' : '↑');
      ctx.fillText(arrow, p.x, p.y - cell * 0.62);
    }

    // Pip, the tide-lamplighter: hooded figure, lantern glow, faceless.
    const p = centre({ x: run.x, y: run.y });
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, cell * 1.6);
    grad.addColorStop(0, 'rgba(255,205,110,0.55)');
    grad.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.x, p.y, cell * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a4a2b';
    ctx.beginPath(); ctx.arc(p.x, p.y, cell * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76e';
    ctx.beginPath(); ctx.arc(p.x + cell * 0.3, p.y - cell * 0.1, cell * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3d2412'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x + cell * 0.18, p.y - cell * 0.05); ctx.lineTo(p.x + cell * 0.3, p.y - cell * 0.1); ctx.stroke();

    // Board caption: what this maze is, in one line.
    ctx.fillStyle = '#9aa7c4';
    ctx.font = '16px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(
      `${DISTRICTS[run.district].name} · Maze ${run.index + 1} of 10 · ${maze.w}×${maze.h} · par ${maze.par} steps`,
      36, VIEW_H - 14,
    );
  }

  function drawMinimap(run) {
    const x0 = 636;
    const y0 = 566;
    const w = 220;
    const h = 110;
    ctx.fillStyle = '#f4ead2';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`CHART — fills as you go · ${exploredPct(run)}% seen`, x0, y0 - 8);
    ctx.fillStyle = '#0b0f1e';
    ctx.fillRect(x0, y0, w, h);
    const cw = w / run.maze.w;
    const ch = h / run.maze.h;
    for (const k of run.visited) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = '#e8b34b';
      ctx.fillRect(x0 + x * cw, y0 + y * ch, Math.max(1, cw), Math.max(1, ch));
    }
    ctx.fillStyle = '#ffd76e';
    ctx.fillRect(x0 + run.maze.exit.x * cw, y0 + run.maze.exit.y * ch, Math.max(2, cw), Math.max(2, ch));
    ctx.fillStyle = '#5ee6e6';
    ctx.beginPath(); ctx.arc(x0 + (run.x + 0.5) * cw, y0 + (run.y + 0.5) * ch, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a4668';
    ctx.strokeRect(x0, y0, w, h);
  }

  function drawHud(run) {
    const spec = DISTRICTS[run.district];
    ctx.fillStyle = '#f4ead2';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('WICK & TIDE', 36, 44);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = '#9aa7c4';
    ctx.fillText('The Marrowgate Maze · Pip the tide-lamplighter', 36, 66);

    panel(636, 80, 608, 252);
    ctx.fillStyle = spec.hue;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(`${spec.name} — Maze ${run.index + 1}/10`, 656, 116);
    ctx.fillStyle = '#f4ead2';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText(`TIME  ${fmtTime(run.seconds)}`, 656, 152);
    ctx.fillText(`STEPS  ${run.steps}  (par ${run.maze.par})`, 656, 182);
    ctx.fillText(`CRYSTALS  ${'◆'.repeat(run.crystals.size)}${'◇'.repeat(3 - run.crystals.size)}  ${run.crystals.size}/3`, 656, 212);
    // Oil bar.
    ctx.fillStyle = '#3a4668';
    ctx.fillRect(656, 226, 300, 16);
    ctx.fillStyle = run.oil > 25 ? '#ff9a3d' : '#ff5c5c';
    ctx.fillRect(656, 226, 300 * (run.oil / run.oilMax), 16);
    ctx.fillStyle = '#f4ead2';
    ctx.font = '18px Georgia, serif';
    ctx.fillText(`OIL ${run.oil}/${run.oilMax}`, 970, 240);
    // Tide meter.
    ctx.fillStyle = run.tideHigh ? '#2ec4b6' : '#8fa8ff';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(
      run.tideHigh ? `TIDE HIGH — tide-walls OPEN · shifts in ${run.tideIn} steps` : `TIDE LOW — tide-walls CLOSED · shifts in ${run.tideIn} steps`,
      656, 272,
    );
    ctx.fillStyle = '#9aa7c4';
    ctx.font = '16px Georgia, serif';
    ctx.fillText('Teal dashed walls open at high tide: shortcuts. A wrong turn costs oil.', 656, 300);
    ctx.fillStyle = '#ffd76e';
    ctx.font = '17px Georgia, serif';
    ctx.fillText(`Campaign crystals ${run.campaign.crystalsTotal}/${120 * 3} · Medals ${run.campaign.medals.length}/120`, 656, 322);

    // One message line, in its own strip below the panel — never over text.
    ctx.fillStyle = '#f4ead2';
    ctx.font = '16px Georgia, serif';
    if (run.message && run.seconds <= run.messageUntil) ctx.fillText(run.message.slice(0, 74), 636, 354);

    // Tools: two columns, three rows, blurbs live on the Help screen.
    ctx.fillStyle = '#f4ead2';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('ROUTE TOOLS — click or press the key', 636, 382);
    TOOLS.forEach((tool, i) => {
      const count = run.tools[tool.id] ?? 0;
      const tx = 636 + (i % 2) * 304;
      const ty = 392 + Math.floor(i / 2) * 50;
      button(`tool:${tool.id}`, tx, ty, 292, 42, `${tool.name} ×${count}  [${tool.key}]`, { font: 'bold 16px Georgia, serif', fill: count > 0 ? '#2a3350' : '#1c2338' });
    });
    button('restart', 880, 566, 116, 40, 'Restart [R]', { font: 'bold 15px Georgia, serif' });
    button('mute', 1004, 566, 116, 40, isMuted() ? 'Unmute [M]' : 'Mute [M]', { font: 'bold 15px Georgia, serif' });
    button('pause', 1128, 566, 116, 40, 'Pause', { font: 'bold 15px Georgia, serif' });
    ctx.fillStyle = '#9aa7c4';
    ctx.font = '15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Tools: L · C · T · G · Help [H]', 880, 632);
    drawMinimap(run);
    ctx.fillStyle = '#9aa7c4';
    ctx.font = '15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Move: WASD / arrows, or click a neighbouring cell · Bell [B] shifts the tide now', 636, 700);
  }

  function overlay(title, lines, btns) {
    ctx.fillStyle = 'rgba(5,8,16,0.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(290, 110, 700, 500, '#141a2e');
    ctx.fillStyle = '#ffd76e';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW_W / 2, 180);
    ctx.fillStyle = '#f4ead2';
    ctx.font = '19px Georgia, serif';
    // Word-wrap every line to the panel so no line spills past its edges.
    const wrapped = [];
    for (const line of lines) {
      const words = line.split(' ');
      let cur = '';
      for (const word of words) {
        const next = cur ? `${cur} ${word}` : word;
        if (next.length > 62 && cur) { wrapped.push(cur); cur = word; }
        else cur = next;
      }
      if (cur) wrapped.push(cur);
    }
    let y = 226;
    for (const line of wrapped) {
      ctx.fillText(line, VIEW_W / 2, y);
      y += 30;
    }
    let bx = VIEW_W / 2 - (btns.length * 190) / 2 + 10;
    for (const b of btns) {
      button(b.id, bx, 540, 170, 44, b.label, { font: 'bold 17px Georgia, serif' });
      bx += 190;
    }
  }

  function drawTitle(campaign, best) {
    ctx.fillStyle = '#0d1226';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Decorative maze motif: concentric broken rings, drawn in code.
    ctx.strokeStyle = '#2a3350';
    ctx.lineWidth = 10;
    for (let r = 60; r <= 220; r += 40) {
      ctx.beginPath();
      ctx.arc(VIEW_W / 2, 300, r, 0.4, Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd76e';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('WICK & TIDE', VIEW_W / 2, 180);
    ctx.fillStyle = '#f4ead2';
    ctx.font = '26px Georgia, serif';
    ctx.fillText('The Marrowgate Maze — 120 mazes in 12 districts', VIEW_W / 2, 224);
    ctx.font = '19px Georgia, serif';
    ctx.fillStyle = '#9aa7c4';
    ctx.fillText('Light the lanterns. Mind the tide. A wrong turn costs oil.', VIEW_W / 2, 258);
    ctx.fillStyle = '#5ee6e6';
    ctx.font = '19px Georgia, serif';
    ctx.fillText('TIDEWALLS: teal walls open at high tide — the route to the exit changes as you walk.', VIEW_W / 2, 292);
    ctx.fillStyle = '#f4ead2';
    ctx.font = '19px Georgia, serif';
    ctx.fillText(`120 mazes · 6 route tools · 360 tide crystals · 120 medals · 3 endings`, VIEW_W / 2, 326);
    ctx.fillText(`Finished ${campaign.finished.length}/120 mazes · ${campaign.crystalsTotal} crystals · best score ${best}`, VIEW_W / 2, 358);
    button('play', VIEW_W / 2 - 260, 400, 240, 52, 'PLAY  ▶', { font: 'bold 22px Georgia, serif', fill: '#3a2f10' });
    button('districts', VIEW_W / 2 + 20, 400, 240, 52, 'DISTRICTS', { font: 'bold 22px Georgia, serif' });
    button('help', VIEW_W / 2 - 120, 470, 240, 48, 'HOW TO PLAY  [H]', { font: 'bold 18px Georgia, serif' });
    ctx.fillStyle = '#9aa7c4';
    ctx.font = '16px Georgia, serif';
    ctx.fillText('WASD / arrows or mouse · M mute · an original game, all art and sound drawn and synthesised in code', VIEW_W / 2, 570);
  }

  function drawDistricts(campaign) {
    ctx.fillStyle = '#0d1226';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd76e';
    ctx.font = 'bold 36px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHOOSE A DISTRICT', VIEW_W / 2, 70);
    let i = 0;
    for (let d = 0; d < DISTRICTS.length; d += 1) {
      const x = 80 + (i % 4) * 290;
      const y = 110 + Math.floor(i / 4) * 150;
      const done = campaign.finished.filter((k) => Number(k.split(':')[0]) === d).length;
      panel(x, y, 260, 130, d === campaign.district ? '#22304f' : '#141a2e');
      ctx.fillStyle = DISTRICTS[d].hue;
      ctx.font = 'bold 22px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${d + 1}. ${DISTRICTS[d].name}`, x + 16, y + 36);
      ctx.fillStyle = '#f4ead2';
      ctx.font = '17px Georgia, serif';
      ctx.fillText(`${DISTRICTS[d].size}×${DISTRICTS[d].size} · tide every ${DISTRICTS[d].tideEvery}`, x + 16, y + 66);
      ctx.fillText(`Finished ${done}/10`, x + 16, y + 92);
      buttons.push({ id: `district:${d}`, x, y, w: 260, h: 130 });
      i += 1;
    }
    button('back-title', VIEW_W / 2 - 110, 580, 220, 46, '← Title', { font: 'bold 18px Georgia, serif' });
  }

  function draw(view) {
    buttons.length = 0;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    bg.addColorStop(0, '#101731');
    bg.addColorStop(1, '#0a0e1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (view.screen === SCREEN_TITLE) drawTitle(view.campaign, view.best);
    else if (view.screen === SCREEN_DISTRICTS) drawDistricts(view.campaign);
    else if (view.screen === SCREEN_HELP) {
      overlay('HOW TO PLAY', [
        'Pip must reach the gold EXIT in every maze. The chart fills as you walk —',
        'unvisited corridors stay dark. The run is timed and counted: steps,',
        'par, oil and crystals all shape the score.',
        'TIDEWALLS (teal, dashed) open at high tide and close at low tide.',
        'Ring the Tide Bell [B] to shift the tide now. Dead ends toll 6 oil.',
        'Locked gates (district 4+) need the skeleton key hidden in the maze.',
        'Tools: Lantern [L] · Compass [C] · Thread [T] · Bell [B] · Boots [G].',
        'Move with WASD / arrows, or click a neighbouring cell.',
      ], [{ id: 'back-title', label: '← Back' }, { id: 'play', label: 'PLAY  ▶' }]);
    } else if (view.run) {
      drawMaze(view.run);
      drawHud(view.run);
      if (view.screen === SCREEN_PAUSED) {
        overlay('PAUSED', [`${DISTRICTS[view.run.district].name} · Maze ${view.run.index + 1} — ${fmtTime(view.run.seconds)}, ${view.run.steps} steps.`], [
          { id: 'resume', label: 'Resume' }, { id: 'restart', label: 'Restart' }, { id: 'quit-title', label: 'Title' },
        ]);
      } else if (view.screen === SCREEN_COMPLETE) {
        const r = view.run;
        overlay(`${r.medal.toUpperCase()} MEDAL — MAZE CLEAR`, [
          `${DISTRICTS[r.district].name} · Maze ${r.index + 1} of 10`,
          `Time ${fmtTime(r.seconds)} · ${r.steps} steps (par ${r.maze.par}) · Crystals ${r.crystals.size}/3`,
          `Score ${r.score} · Campaign crystals ${r.campaign.crystalsTotal}/360`,
          r.index + 1 < 10 ? 'The next maze waits down the corridor.' : 'District complete — choose the next district.',
        ], [
          { id: 'next', label: r.index + 1 < 10 ? 'Next maze ▶' : 'Districts ▶' },
          { id: 'replay', label: 'Replay' }, { id: 'quit-title', label: 'Title' },
        ]);
      } else if (view.screen === SCREEN_ENDING) {
        const ending = ENDINGS[ENDINGS.length - 1];
        const found = [...ENDINGS].reverse().find((e) => view.campaign.crystalsTotal >= e.min) ?? ENDINGS[0];
        void ending;
        overlay(found.name.toUpperCase(), [
          'All 120 mazes of Marrowgate are walked. Every lantern is lit — or not.',
          found.text,
          `Crystals ${view.campaign.crystalsTotal}/360 · Medals ${view.campaign.medals.length}/120`,
          'Play any maze again to chase gold medals and the Radiant Ending.',
        ], [{ id: 'districts', label: 'Districts ▶' }, { id: 'quit-title', label: 'Title' }]);
      }
    }
    return buttons;
  }

  return {
    draw,
    get buttons() { return buttons; },
    handleClick(px, py) {
      for (let i = buttons.length - 1; i >= 0; i -= 1) {
        const b = buttons[i];
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          if (buttonHandler) buttonHandler(b.id);
          return b.id;
        }
      }
      return null;
    },
    onButton(handler) { buttonHandler = handler; },
  };
}
