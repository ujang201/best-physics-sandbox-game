// Tumbleyard — the game loop: fixed steps, screens, tools and the toolbar.
// Started from index.html; ?shot=start|build|collapse|win&seed=N stages one
// deterministic scene and renders a single frame for the screenshots.
import { STEP, TOOLS, VIEW } from './config.js';
import { Input } from './input.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { World, MODE_CHALLENGE, MODE_OVER, MODE_PLAY, MODE_TITLE, MODE_WIN } from './world.js';
import { isMuted, play, toggleMute, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const toolbar = document.getElementById('toolbar');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const world = new World(seed);
const input = new Input(canvas);
let screen = MODE_TITLE;
let last = performance.now();
let acc = 0;
let dragStart = null;
let fps = 60;
let frames = 0;
let fpsAt = last;

buildToolbar();

if (shotName) {
  // Screenshot staging: run the scene synchronously, draw once, stop.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  world.mode = screen === MODE_TITLE ? MODE_TITLE : world.mode;
  drawWorld(ctx, world, screen, world.time);
  document.title = `Tumbleyard shot ${shotName} ready`;
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  frames++;
  if (now - fpsAt > 1000) {
    fps = frames;
    frames = 0;
    fpsAt = now;
  }
  for (const event of input.drain()) handleEvent(event);
  acc += dt;
  while (acc >= STEP) {
    if (screen !== MODE_TITLE) world.step(STEP, input);
    acc -= STEP;
  }
  drawWorld(ctx, world, screen, world.time);
  // A small frame-rate readout in the corner, useful while tuning the sim.
  ctx.save();
  ctx.fillStyle = 'rgba(20, 30, 45, 0.55)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${fps} fps`, VIEW.width - 10, VIEW.height - 10);
  ctx.restore();
  updateToolbar();
  requestAnimationFrame(frame);
}

function handleEvent(event) {
  switch (event.type) {
    case 'start':
      if (screen === MODE_TITLE) startGame(MODE_PLAY);
      else if (screen === MODE_OVER || screen === MODE_WIN) startGame(MODE_PLAY);
      break;
    case 'challenge':
      if (screen === MODE_TITLE || screen === MODE_OVER || screen === MODE_WIN) startGame(MODE_CHALLENGE);
      break;
    case 'gravity':
      if (screen !== MODE_TITLE) {
        world.cycleGravity();
        play('click');
      }
      break;
    case 'pause':
      if (screen !== MODE_TITLE) {
        world.paused = !world.paused;
        play('click');
      }
      break;
    case 'restart':
      startGame(world.mode === MODE_CHALLENGE ? MODE_CHALLENGE : MODE_PLAY);
      break;
    case 'mute':
      toggleMute();
      break;
    case 'title':
      screen = MODE_TITLE;
      world.mode = MODE_TITLE;
      break;
    case 'tool': {
      const tool = TOOLS[event.index];
      if (tool) {
        world.tool = tool.id;
        play('click');
      }
      break;
    }
    case 'pointerdown':
      unlockAudio();
      if (screen === MODE_TITLE) {
        startGame(MODE_PLAY);
        return;
      }
      if (screen === MODE_OVER || screen === MODE_WIN) {
        startGame(MODE_PLAY);
        return;
      }
      dragStart = { x: event.x, y: event.y };
      if (world.tool === 'erase') world.eraseAt(event.x, event.y);
      else if (world.tool === 'well') world.placeWell(event.x, event.y);
      else if (world.tool === 'bomb') placeBomb(event.x, event.y);
      break;
    case 'pointermove':
      break;
    case 'pointerup': {
      if (!dragStart) break;
      const dx = event.x - dragStart.x;
      const dy = event.y - dragStart.y;
      const dist = Math.hypot(dx, dy);
      if (world.tool === 'plank' && (event.dragged || dist > 6)) {
        const len = Math.max(40, Math.min(170, dist));
        const angle = Math.atan2(dy, dx);
        const cx = dragStart.x + dx / 2;
        const cy = dragStart.y + dy / 2;
        world.spawn('plank', cx, cy, { len, angle });
        play('place');
      } else if (world.tool !== 'erase' && world.tool !== 'well' && world.tool !== 'bomb') {
        world.spawn(world.tool, event.x, event.y);
        play('place');
      }
      dragStart = null;
      break;
    }
    default:
      break;
  }
}

function placeBomb(x, y) {
  if (!world.useBomb()) return;
  world.spawn('bomb', x, y);
  play('place');
}

function startGame(mode) {
  world.start(mode);
  screen = mode;
  world.paused = false;
  play('click');
}

// ---- toolbar: one button per tool, plus the game controls ----

function buildToolbar() {
  if (!toolbar) return;
  toolbar.innerHTML = '';
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tool';
    button.dataset.tool = tool.id;
    button.title = `${tool.label} (${tool.key}) — ${tool.hint}`;
    button.textContent = `${tool.key} ${tool.label}`;
    button.addEventListener('click', () => {
      world.tool = tool.id;
      play('click');
      updateToolbar();
    });
    toolbar.appendChild(button);
  }
  const actions = [
    { id: 'gravity', label: 'Gravity ↓', title: 'Flip gravity (G)', run: () => { world.cycleGravity(); play('click'); } },
    { id: 'pause', label: 'Pause', title: 'Pause (P)', run: () => { world.paused = !world.paused; play('click'); } },
    { id: 'clear', label: 'Clear', title: 'Remove all parts', run: () => { world.clearYard(); } },
    { id: 'free', label: 'Free Play', title: 'Start free play', run: () => startGame(MODE_PLAY) },
    { id: 'challenge', label: 'Challenge', title: 'Start the 3-bomb challenge (C)', run: () => startGame(MODE_CHALLENGE) },
    { id: 'mute', label: 'Sound', title: 'Mute (M)', run: () => { toggleMute(); updateToolbar(); } },
  ];
  for (const action of actions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'action';
    button.dataset.action = action.id;
    button.title = action.title;
    button.textContent = action.label;
    button.addEventListener('click', action.run);
    toolbar.appendChild(button);
  }
  updateToolbar();
}

function updateToolbar() {
  if (!toolbar) return;
  for (const button of toolbar.querySelectorAll('.tool')) {
    button.classList.toggle('active', button.dataset.tool === world.tool);
  }
  const gravity = toolbar.querySelector('[data-action="gravity"]');
  if (gravity) {
    const dirs = ['↓', '→', '↑', '←'];
    gravity.textContent = `Gravity ${dirs[world.gravityIndex]}`;
  }
  const mute = toolbar.querySelector('[data-action="mute"]');
  if (mute) mute.textContent = isMuted() ? 'Muted' : 'Sound';
  const pause = toolbar.querySelector('[data-action="pause"]');
  if (pause) pause.textContent = world.paused ? 'Resume' : 'Pause';
}

// Sound hooks: the world reports impacts through the engine callbacks,
// so the loop only needs the star/win/lose moments it already announces.
const originalShowMessage = world.showMessage.bind(world);
world.showMessage = (text) => {
  originalShowMessage(text);
  if (text.startsWith('Star caught')) play('star');
  else if (text.startsWith('Block down')) play('thud', 0.7);
};

// Expose a little debug surface for the screenshot harness.
window.__tumbleyard = { world, fps: () => fps };
