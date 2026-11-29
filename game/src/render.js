// Tumbleyard — everything the player sees: code-drawn art, no images.
// The sky, the yard, every material with its own look, the star, the wells,
// the particles and the screens. The toolbar itself is HTML, above the canvas.
import { GRAVITY_DIRS, GROUND_Y, LEDGE, VIEW } from './config.js';
import { MODE_CHALLENGE, MODE_OVER, MODE_TITLE, MODE_WIN } from './world.js';

const SKY_TOP = '#7ec8f7';
const SKY_BOTTOM = '#e8f6ff';

export function drawWorld(ctx, world, screen, time) {
  const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, time);
  drawGround(ctx);
  drawLedge(ctx);
  drawStar(ctx, world, time);
  drawWells(ctx, world, time);
  for (const b of world.engine.bodies) {
    if (b.dead) continue;
    drawBody(ctx, b, time);
  }
  drawParticles(ctx, world);
  drawFlashes(ctx, world);
  ctx.restore();
  drawHud(ctx, world, screen);
  if (screen === MODE_TITLE) drawTitle(ctx, world);
  else if (screen === MODE_OVER) drawEnd(ctx, world, 'Out of bombs!', 'The tower still stands. Press R to try again.');
  else if (screen === MODE_WIN) drawEnd(ctx, world, 'Tower toppled!', `Challenge clear! Score ${world.score}. Press R to play again.`);
  if (world.paused && screen !== MODE_TITLE) drawPaused(ctx);
}

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, SKY_TOP);
  g.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun with a soft halo.
  ctx.save();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(880, 64, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
  ctx.beginPath();
  ctx.arc(880, 64, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 260 + time * (6 + i * 2)) % 1100) - 70;
    const cy = 52 + i * 34;
    cloud(ctx, cx, cy, 1 - i * 0.12);
  }
  // Distant hills.
  ctx.fillStyle = '#a8d18a';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, 420, 480, GROUND_Y);
  ctx.quadraticCurveTo(720, 440, 960, GROUND_Y);
  ctx.lineTo(960, VIEW.height);
  ctx.lineTo(0, VIEW.height);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 20 * s, 0, Math.PI * 2);
  ctx.arc(x + 22 * s, y - 8 * s, 16 * s, 0, Math.PI * 2);
  ctx.arc(x + 44 * s, y, 18 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx) {
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = '#7ec850';
  ctx.fillRect(0, GROUND_Y, VIEW.width, 10);
  ctx.fillStyle = '#6ab544';
  for (let x = 8; x < VIEW.width; x += 26) {
    ctx.fillRect(x, GROUND_Y + 10, 3, 7);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, GROUND_Y + 26, VIEW.width, 3);
}

function drawLedge(ctx) {
  ctx.fillStyle = '#8a5a35';
  ctx.fillRect(LEDGE.x, LEDGE.y, LEDGE.w, LEDGE.h);
  ctx.fillStyle = '#a06a3e';
  ctx.fillRect(LEDGE.x, LEDGE.y, LEDGE.w, 4);
  ctx.fillStyle = '#5d3d20';
  ctx.fillRect(LEDGE.x, LEDGE.y + LEDGE.h - 3, LEDGE.w, 3);
}

function drawStar(ctx, world, time) {
  if (!world.star.active) return;
  const s = world.star;
  const pulse = 1 + Math.sin(time * 4) * 0.08;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(255, 217, 74, 0.3)';
  ctx.beginPath();
  ctx.arc(0, 0, s.r + 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  ctx.strokeStyle = '#d9a400';
  ctx.lineWidth = 2;
  starPath(ctx, 0, 0, 5, s.r, s.r * 0.45);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#7a5b00';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STAR +250', s.x, s.y + s.r + 20);
}

export function starPath(ctx, cx, cy, points, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawWells(ctx, world, time) {
  for (const w of world.engine.wells) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.strokeStyle = 'rgba(160, 110, 232, 0.8)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const r = 12 + i * 10 + Math.sin(time * 3 + i) * 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, time * 2 + i, time * 2 + i + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.fillStyle = '#a06ee8';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBody(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.kind === 'circle') {
    if (b.material === 'balloon') drawBalloon(ctx, b, time);
    else if (b.isBomb) drawBomb(ctx, b, time);
    else drawBall(ctx, b);
  } else {
    ctx.rotate(b.angle);
    if (b.material === 'glass') drawGlass(ctx, b);
    else drawWoodBox(ctx, b);
  }
  ctx.restore();
}

function drawBall(ctx, b) {
  const g = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
  g.addColorStop(0, lighten(b.color, 70));
  g.addColorStop(1, b.color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawBalloon(ctx, b, time) {
  const wobble = Math.sin(time * 3 + b.seed) * 0.06;
  ctx.rotate(wobble);
  const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, b.r + 4);
  g.addColorStop(0, '#f7a8cf');
  g.addColorStop(1, b.color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, b.r, b.r + 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#7a7a7a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, b.r + 3);
  ctx.quadraticCurveTo(6, b.r + 16, 0, b.r + 26);
  ctx.stroke();
}

function drawBomb(ctx, b, time) {
  ctx.fillStyle = '#22242a';
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(-5, -5, 4, 0, Math.PI * 2);
  ctx.fill();
  // Sparking fuse.
  const spark = 2 + Math.sin(time * 30) * 1.5;
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -b.r);
  ctx.quadraticCurveTo(6, -b.r - 8, 10, -b.r - 10);
  ctx.stroke();
  ctx.fillStyle = '#ffcf3c';
  ctx.beginPath();
  ctx.arc(10, -b.r - 10, Math.max(1, spark), 0, Math.PI * 2);
  ctx.fill();
  if (b.fuse > 0 && b.fuse < 0.35) {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, 4);
  }
}

function drawGlass(ctx, b) {
  ctx.fillStyle = 'rgba(159, 216, 239, 0.55)';
  ctx.strokeStyle = '#6fb8d8';
  ctx.lineWidth = 2;
  ctx.fillRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
  ctx.strokeRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-b.hw + 6, b.hh - 6);
  ctx.lineTo(b.hw - 8, -b.hh + 6);
  ctx.stroke();
}

function drawWoodBox(ctx, b) {
  const w = b.hw * 2;
  const h = b.hh * 2;
  const g = ctx.createLinearGradient(0, -b.hh, 0, b.hh);
  g.addColorStop(0, lighten(b.color, 30));
  g.addColorStop(1, b.color);
  ctx.fillStyle = g;
  ctx.fillRect(-b.hw, -b.hh, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-b.hw, -b.hh, w, h);
  // Wood grain.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-b.hw + 4, -b.hh / 3);
  ctx.lineTo(b.hw - 4, -b.hh / 3);
  ctx.moveTo(-b.hw + 4, b.hh / 3);
  ctx.lineTo(b.hw - 4, b.hh / 3);
  ctx.stroke();
  if (b.tower) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, 1);
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const fade = 1 - p.age / p.life;
    ctx.globalAlpha = fade;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * fade + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFlashes(ctx, world) {
  for (const f of world.flashes) {
    const t = f.age / f.life;
    ctx.fillStyle = `rgba(255, 200, 90, ${0.75 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * (0.4 + t), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 255, 220, ${0.9 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * 0.25 * (1 - t * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, world, screen) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 30, 45, 0.55)';
  roundRect(ctx, 10, 10, 250, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`Score ${world.score}`, 22, 34);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#d8ecff';
  const dir = GRAVITY_DIRS[world.gravityIndex];
  const bombs = world.bombs === Infinity ? '∞' : `${world.bombs}`;
  ctx.fillText(`Parts ${world.countBodies()}   Bombs ${bombs}   Gravity ${dir.arrow} ${dir.name}`, 22, 56);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  // Top centre, clear of the sun (top right) and the score box (top left).
  const modeLabel = world.mode === MODE_CHALLENGE || world.mode === MODE_WIN || world.mode === MODE_OVER ? 'CHALLENGE' : world.mode === MODE_TITLE ? '' : 'FREE PLAY';
  if (modeLabel) ctx.fillText(modeLabel, VIEW.width / 2, 30);
  if (world.message && world.time - world.messageAt < 3.5) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(20, 30, 45, 0.7)';
    const w = ctx.measureText(world.message).width + 28;
    roundRect(ctx, VIEW.width / 2 - w / 2, 84, w, 32, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(world.message, VIEW.width / 2, 106);
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 25, 40, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('TUMBLEYARD', VIEW.width / 2, 150);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('A physics sandbox — build it, break it, topple it', VIEW.width / 2, 190);
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Place balls, planks, balloons and bombs. Flip gravity. Catch the star.', VIEW.width / 2, 232);
  ctx.fillText('Knock every tower block off the ledge to win the challenge.', VIEW.width / 2, 258);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Click or press Enter — Free Play', VIEW.width / 2, 330);
  ctx.fillText('Press C — Challenge (3 bombs)', VIEW.width / 2, 362);
  ctx.fillStyle = '#bcd8ef';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Tools 1–9 · G flips gravity · P pauses · R restarts · M mutes', VIEW.width / 2, 410);
  ctx.restore();
}

function drawEnd(ctx, world, title, sub) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 25, 40, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(sub, VIEW.width / 2, 262);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`Score ${world.score}`, VIEW.width / 2, 310);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 25, 40, 0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused — press P to resume', VIEW.width / 2, VIEW.height / 2);
  ctx.restore();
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

function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + amount);
  const g = Math.min(255, ((n >> 8) & 255) + amount);
  const b = Math.min(255, (n & 255) + amount);
  return `rgb(${r},${g},${b})`;
}
