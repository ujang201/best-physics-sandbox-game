// Tumbleyard — the world: what the player builds, the tower challenge, the
// star hunt, bombs, gravity wells and the score. The physics engine owns
// the bodies; this file owns what they mean.
import { Engine, makeBox, makeCircle, settle } from './physics.js';
import { play } from './audio.js';
import { GRAVITY_DIRS, GROUND_Y, LEDGE, MATERIALS, MAX_BODIES, MAX_WELLS, SCORES, STAR_HOME, VIEW, WALL } from './config.js';
import { makeRng, range } from './random.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_CHALLENGE = 'challenge';
export const MODE_OVER = 'over';
export const MODE_WIN = 'win';

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.engine = new Engine();
    this.rng = makeRng(seed);
    this.mode = MODE_TITLE;
    this.paused = false;
    this.tool = 'ball';
    this.gravityIndex = 0;
    this.score = 0;
    this.bombs = Infinity;
    this.time = 0;
    this.star = { ...STAR_HOME, active: true, taken: 0 };
    this.towerIds = [];
    this.scoredBlocks = new Set();
    this.particles = [];
    this.flashes = [];
    this.message = '';
    this.messageAt = 0;
    this.overAt = 0;
    this.shake = 0;
    this.placedCount = 0;
    this.engine.onImpact = (a, b, impact, x, y) => this.onImpact(a, b, impact, x, y);
    this.engine.onShatter = (body, x, y) => this.shatter(body, x, y);
    this.buildStatic();
    this.buildTower();
  }

  reset(seed = 1) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.engine = new Engine();
    this.engine.onImpact = (a, b, impact, x, y) => this.onImpact(a, b, impact, x, y);
    this.engine.onShatter = (body, x, y) => this.shatter(body, x, y);
    this.mode = MODE_TITLE;
    this.paused = false;
    this.score = 0;
    this.bombs = Infinity;
    this.time = 0;
    this.star = { ...STAR_HOME, active: true, taken: 0 };
    this.towerIds = [];
    this.scoredBlocks = new Set();
    this.particles = [];
    this.flashes = [];
    this.message = '';
    this.shake = 0;
    this.placedCount = 0;
    this.gravityIndex = 0;
    this.engine.gravity = { x: 0, y: 900 };
    this.buildStatic();
    this.buildTower();
  }

  buildStatic() {
    const wall = MATERIALS.wood;
    // Floor, ceiling and side walls keep every part inside the yard.
    this.engine.add(makeBox(VIEW.width / 2, GROUND_Y + 40, VIEW.width + 80, 80, 0, wall, { static: true, color: '#6b4a2b' }));
    this.engine.add(makeBox(VIEW.width / 2, -40, VIEW.width + 80, 80, 0, wall, { static: true, color: '#6b4a2b' }));
    this.engine.add(makeBox(-WALL / 2, VIEW.height / 2, WALL, VIEW.height + 80, 0, wall, { static: true, color: '#6b4a2b' }));
    this.engine.add(makeBox(VIEW.width + WALL / 2, VIEW.height / 2, WALL, VIEW.height + 80, 0, wall, { static: true, color: '#6b4a2b' }));
    // The ledge the tower stands on.
    this.engine.add(makeBox(LEDGE.x + LEDGE.w / 2, LEDGE.y + LEDGE.h / 2, LEDGE.w, LEDGE.h, 0, wall, { static: true, color: '#8a5a35' }));
    this.engine.add(makeBox(LEDGE.x + 14, LEDGE.y + 34, 12, 44, 0, wall, { static: true, color: '#7a4e2e' }));
    this.engine.add(makeBox(LEDGE.x + LEDGE.w - 14, LEDGE.y + 34, 12, 44, 0, wall, { static: true, color: '#7a4e2e' }));
  }

  buildTower() {
    // A pyramid of wood boxes on the ledge, the challenge's target.
    const baseY = LEDGE.y - 21;
    const rows = [
      [3, 0],
      [2, 42],
      [1, 84],
    ];
    for (const [count, dy] of rows) {
      for (let i = 0; i < count; i++) {
        const x = LEDGE.x + LEDGE.w / 2 + (i - (count - 1) / 2) * 44;
        const body = makeBox(x, baseY - dy, 42, 42, 0, MATERIALS.wood, { materialName: 'wood', color: '#b07a3f' });
        body.tower = true;
        this.engine.add(body);
        this.towerIds.push(body.id);
      }
    }
    // A steel block crowns the tower: a ball would roll off the flat top
    // at the slightest tilt, a block sits still until something hits it.
    const crown = makeBox(LEDGE.x + LEDGE.w / 2, baseY - 126 - 17, 34, 34, 0, MATERIALS.steel, { materialName: 'steel', color: '#5a6b7d' });
    crown.tower = true;
    this.engine.add(crown);
    this.towerIds.push(crown.id);
  }

  start(mode) {
    this.reset(this.seed);
    this.mode = mode;
    this.bombs = mode === MODE_CHALLENGE ? 3 : Infinity;
    this.showMessage(mode === MODE_CHALLENGE ? 'Topple the tower — 3 bombs!' : 'Free play — build anything!');
  }

  showMessage(text) {
    this.message = text;
    this.messageAt = this.time;
  }

  // Clear every dynamic part and rebuild a fresh tower.
  clearYard() {
    this.engine.clearDynamic();
    this.towerIds = [];
    this.scoredBlocks.clear();
    this.buildTower();
    this.showMessage('Yard cleared!');
  }

  countBodies() {
    return this.engine.bodies.filter((b) => !b.static).length;
  }

  spawn(tool, x, y, extra = {}) {
    if (this.countBodies() >= MAX_BODIES) {
      this.showMessage('Yard is full — erase something first!');
      return null;
    }
    const seed = Math.floor(this.rng() * 1e9);
    let body = null;
    if (tool === 'ball') body = makeCircle(x, y, 18, MATERIALS.rubber, { materialName: 'rubber', color: '#d84a4a', seed });
    else if (tool === 'steel') body = makeCircle(x, y, 20, MATERIALS.steel, { materialName: 'steel', color: '#5a6b7d', seed });
    else if (tool === 'box') body = makeBox(x, y, 44, 44, 0, MATERIALS.wood, { materialName: 'wood', color: '#b07a3f', seed });
    else if (tool === 'glass') body = makeBox(x, y, 46, 46, 0, MATERIALS.glass, { materialName: 'glass', color: '#9fd8ef', shatterAt: 170, seed });
    else if (tool === 'balloon') body = makeCircle(x, y, 17, MATERIALS.balloon, { materialName: 'balloon', color: '#e86aa8', gravityScale: -0.55, seed });
    else if (tool === 'bomb') {
      body = makeCircle(x, y, 15, MATERIALS.bomb, { materialName: 'bomb', color: '#22242a', fuse: 0.7, seed });
      body.isBomb = true;
    } else if (tool === 'plank') {
      const len = Math.max(40, Math.min(170, extra.len ?? 110));
      const angle = extra.angle ?? 0;
      body = makeBox(x, y, len, 12, angle, MATERIALS.wood, { materialName: 'wood', color: '#c99a5b', seed });
    }
    if (body) {
      this.engine.add(body);
      this.placedCount++;
    }
    return body;
  }

  placeWell(x, y) {
    if (this.engine.wells.length >= MAX_WELLS) {
      this.showMessage('Only 3 gravity wells at once!');
      return;
    }
    this.engine.wells.push({ x, y, strength: 260000, age: 0 });
    this.placedCount++;
    this.burst(x, y, '#a06ee8', 10, 60);
  }

  eraseAt(x, y) {
    let best = null;
    let bestD = 60;
    for (const b of this.engine.bodies) {
      if (b.static || b.dead) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const reach = b.kind === 'circle' ? b.r + 14 : Math.max(b.hw, b.hh) + 10;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < reach && d < bestD) {
        best = b;
        bestD = d;
      }
    }
    if (best) {
      this.burst(best.x, best.y, '#cccccc', 8, 50);
      this.engine.remove(best);
      return true;
    }
    return false;
  }

  cycleGravity() {
    // The challenge is a bomb puzzle: flipping gravity would slide the
    // whole tower off the ledge for free, so gravity stays down there.
    if (this.mode === MODE_CHALLENGE) {
      this.showMessage('Gravity is locked during the Challenge!');
      return;
    }
    this.gravityIndex = (this.gravityIndex + 1) % GRAVITY_DIRS.length;
    const dir = GRAVITY_DIRS[this.gravityIndex];
    this.engine.gravity = { x: dir.x * 900, y: dir.y * 900 };
    this.showMessage(`Gravity: ${dir.name} ${dir.arrow}`);
  }

  detonate(bomb) {
    if (bomb.dead) return;
    const x = bomb.x;
    const y = bomb.y;
    this.engine.remove(bomb);
    this.flashes.push({ x, y, age: 0, life: 0.22, r: 130 });
    this.burst(x, y, '#ff9a3c', 26, 260);
    this.burst(x, y, '#5a5a5a', 14, 140);
    this.shake = 9;
    for (const b of this.engine.bodies) {
      if (b.static || b.dead || b === bomb) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 260 || d < 1) continue;
      const force = (1 - d / 260) * 950;
      b.vx += (dx / d) * force;
      b.vy += (dy / d) * force - 120;
      b.va += (this.rng() - 0.5) * 6;
    }
    if (this.mode === MODE_CHALLENGE) this.checkChallengeEnd();
  }

  shatter(body, x, y) {
    if (body.dead || body.material !== 'glass') return;
    this.engine.remove(body);
    this.burst(x, y, '#bfe9ff', 12, 130);
    // Three small shards keep flying where the pane was.
    for (let i = 0; i < 3; i++) {
      const shard = makeCircle(x + range(this.rng, -8, 8), y + range(this.rng, -8, 8), 6, MATERIALS.glass, { materialName: 'glass', color: '#bfe9ff' });
      shard.vx = range(this.rng, -90, 90);
      shard.vy = range(this.rng, -140, -20);
      this.engine.add(shard);
    }
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const v = range(this.rng, speed * 0.3, speed);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, age: 0, life: range(this.rng, 0.35, 0.8), color, r: range(this.rng, 2, 5) });
    }
  }

  onImpact(a, b, impact, x, y) {
    if (impact < 90) return;
    const n = Math.min(14, Math.floor(impact / 40));
    this.burst(x, y, '#d8c9a8', n, 70);
    // Thud, but at most a few a second so a settling tower stays quiet.
    if (this.time - (this.lastThudAt ?? -1) > 0.12) {
      this.lastThudAt = this.time;
      play('thud', Math.min(1, impact / 350));
    }
  }

  step(dt, input) {
    this.time += dt;
    if (this.paused) return;
    // Bombs tick down and blow on their own fuse.
    for (const b of [...this.engine.bodies]) {
      if (b.isBomb && !b.dead && b.fuse <= 0 && b.age > 0.05) this.detonate(b);
    }
    this.engine.step(dt);
    for (const b of this.engine.bodies) settle(b);
    // Wells age out after 20 seconds so the yard never clogs.
    for (const w of this.engine.wells) w.age += dt;
    this.engine.wells = this.engine.wells.filter((w) => w.age < 20);
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < f.life);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    this.checkStar();
    this.checkTowerBlocks();
    if (this.mode === MODE_CHALLENGE) this.checkChallengeEnd();
  }

  checkStar() {
    if (!this.star.active) return;
    for (const b of this.engine.bodies) {
      if (b.static || b.dead) continue;
      const dx = b.x - this.star.x;
      const dy = b.y - this.star.y;
      const reach = this.star.r + (b.kind === 'circle' ? b.r : 18);
      if (dx * dx + dy * dy < reach * reach) {
        this.score += SCORES.starTouch;
        this.star.taken++;
        this.star.active = false;
        this.burst(this.star.x, this.star.y, '#ffd94a', 24, 200);
        this.showMessage(`Star caught! +${SCORES.starTouch}`);
        // A fresh star appears somewhere new after a short wait.
        this.star.respawnAt = this.time + 2.5;
        break;
      }
    }
    if (!this.star.active && this.star.respawnAt && this.time >= this.star.respawnAt) {
      this.star.x = range(this.rng, 620, 900);
      this.star.y = range(this.rng, 70, 200);
      this.star.active = true;
      this.star.respawnAt = 0;
    }
  }

  checkTowerBlocks() {
    for (const id of this.towerIds) {
      if (this.scoredBlocks.has(id)) continue;
      const b = this.engine.bodies.find((x) => x.id === id);
      if (!b || b.dead) {
        this.scoredBlocks.add(id);
        this.score += SCORES.blockOffLedge;
        this.showMessage(`Block down! +${SCORES.blockOffLedge}`);
        continue;
      }
      // A tower block counts as down once it leaves the ledge and rests low.
      const offLedge = b.x < LEDGE.x - 10 || b.x > LEDGE.x + LEDGE.w + 10;
      if (offLedge && b.y > LEDGE.y + 60) {
        this.scoredBlocks.add(id);
        this.score += SCORES.blockOffLedge;
        this.showMessage(`Block down! +${SCORES.blockOffLedge}`);
      }
    }
  }

  checkChallengeEnd() {
    if (this.mode !== MODE_CHALLENGE) return;
    const remaining = this.towerIds.length - this.scoredBlocks.size;
    if (remaining === 0) {
      this.mode = MODE_WIN;
      this.score += SCORES.towerClearBonus;
      this.overAt = this.time;
      return;
    }
    const liveBombs = this.engine.bodies.some((b) => b.isBomb && !b.dead);
    if (this.bombs <= 0 && !liveBombs) {
      // Give the last blast a moment to settle before calling it.
      if (!this.loseAt) this.loseAt = this.time;
      if (this.time - this.loseAt > 2.5) {
        this.mode = MODE_OVER;
        this.overAt = this.time;
      }
    } else {
      this.loseAt = 0;
    }
  }

  useBomb() {
    if (this.bombs === Infinity) return true;
    if (this.bombs <= 0) {
      this.showMessage('Out of bombs!');
      return false;
    }
    this.bombs--;
    return true;
  }
}
