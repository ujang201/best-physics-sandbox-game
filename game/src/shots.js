// Tumbleyard — the screenshot scenes behind ?shot=start|build|collapse|win.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a scripted builder, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { MODE_CHALLENGE, MODE_PLAY, MODE_TITLE, MODE_WIN } from './world.js';

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Scenes: start (title over a settled yard), build (a ramp half-built with
 * balls rolling), collapse (a bomb going off under the tower), win (the
 * tower down, blocks scattered, score up).
 */
export function stageShot(name, world) {
  world.reset(1);
  if (name === 'build') return stageBuild(world);
  if (name === 'collapse') return stageCollapse(world);
  if (name === 'win') return stageWin(world);
  return stageStart(world);
}

function settleFor(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) world.step(STEP, null);
}

function stageStart(world) {
  // A settled yard behind the title: tower standing, a few balls at rest.
  world.spawn('ball', 420, 120);
  world.spawn('steel', 560, 90);
  world.spawn('box', 700, 430);
  world.spawn('plank', 640, 470, { len: 120, angle: -0.3 });
  world.spawn('balloon', 300, 300);
  settleFor(world, 3);
  return { screen: MODE_TITLE };
}

function stageBuild(world) {
  // The player mid-build: a ramp of planks rising to the ledge, boxes
  // stacked on it, balls rolling down the ramp toward the tower.
  world.mode = MODE_PLAY;
  world.spawn('plank', 330, 440, { len: 150, angle: -0.5 });
  world.spawn('plank', 430, 380, { len: 140, angle: -0.35 });
  world.spawn('box', 380, 400);
  world.spawn('box', 520, 420);
  world.spawn('ball', 300, 300);
  world.spawn('steel', 380, 200);
  world.spawn('balloon', 760, 320);
  settleFor(world, 2.2);
  return { screen: MODE_PLAY };
}

function stageCollapse(world) {
  // A steel ball smashes the tower from above while a bomb goes off at
  // the ledge base: blocks mid-air, the classic collapse frame.
  world.mode = MODE_CHALLENGE;
  world.bombs = 2;
  world.spawn('steel', 140, 120);
  world.spawn('steel', 180, 60);
  const bomb = world.spawn('bomb', 130, 330);
  settleFor(world, 1.1);
  if (bomb && !bomb.dead) world.detonate(bomb);
  settleFor(world, 0.55);
  return { screen: MODE_PLAY };
}

function stageWin(world) {
  // The challenge, won: the tower is down and scattered, the star was
  // caught, the score is up and the win banner is showing.
  world.mode = MODE_CHALLENGE;
  world.bombs = 2;
  world.spawn('steel', 140, 100);
  const bomb = world.spawn('bomb', 130, 330);
  settleFor(world, 1.0);
  if (bomb && !bomb.dead) world.detonate(bomb);
  settleFor(world, 2.5);
  // Catch the star for the score line.
  const ball = world.spawn('ball', world.star.x, world.star.y + 10);
  settleFor(world, 0.3);
  if (ball) world.engine.remove(ball);
  world.mode = MODE_WIN;
  return { screen: MODE_WIN };
}

export function shotNames() {
  return ['start', 'build', 'collapse', 'win'];
}
