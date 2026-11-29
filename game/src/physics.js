// Tumbleyard — a small 2D rigid-body engine, written for this game only:
// circles and rotated boxes, gravity, gravity wells, SAT narrowphase and a
// sequential-impulse solver with friction and torque. No library, no network.
import { GRAVITY, SUBSTEPS } from './config.js';

let nextId = 1;

export function makeCircle(x, y, r, material, opts = {}) {
  const density = material.density;
  const mass = opts.static ? 0 : density * Math.PI * r * r * 0.01;
  const inertia = mass > 0 ? 0.5 * mass * r * r : 0;
  return {
    id: nextId++,
    kind: 'circle',
    x, y, r,
    vx: 0, vy: 0,
    angle: 0, va: 0,
    mass, invMass: mass > 0 ? 1 / mass : 0,
    inertia,
    invInertia: inertia > 0 ? 1 / inertia : 0,
    restitution: material.restitution,
    friction: material.friction,
    material: opts.materialName || 'wood',
    static: !!opts.static,
    gravityScale: opts.gravityScale ?? 1,
    dead: false,
    age: 0,
    shatterAt: opts.shatterAt ?? 0,
    fuse: opts.fuse ?? 0,
    color: opts.color || '#c98f4e',
    seed: opts.seed ?? 0,
  };
}

export function makeBox(x, y, w, h, angle, material, opts = {}) {
  const density = material.density;
  const mass = opts.static ? 0 : density * w * h * 0.01;
  const body = {
    id: nextId++,
    kind: 'box',
    x, y, hw: w / 2, hh: h / 2,
    vx: 0, vy: 0,
    angle, va: 0,
    mass, invMass: mass > 0 ? 1 / mass : 0,
    inertia: mass > 0 ? (mass * (w * w + h * h)) / 12 : 0,
    invInertia: 0,
    restitution: material.restitution,
    friction: material.friction,
    material: opts.materialName || 'wood',
    static: !!opts.static,
    gravityScale: opts.gravityScale ?? 1,
    dead: false,
    age: 0,
    shatterAt: opts.shatterAt ?? 0,
    fuse: opts.fuse ?? 0,
    color: opts.color || '#b07a3f',
    seed: opts.seed ?? 0,
  };
  body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  return body;
}

export class Engine {
  constructor() {
    this.bodies = [];
    this.wells = [];
    this.gravity = { x: 0, y: GRAVITY };
    this.onImpact = null;
    this.onShatter = null;
  }

  add(body) {
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    body.dead = true;
  }

  clearDynamic() {
    for (const b of this.bodies) if (!b.static) b.dead = true;
    this.wells.length = 0;
    this.bodies = this.bodies.filter((b) => !b.dead);
  }

  step(dt) {
    const sub = dt / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS; i++) this.substep(sub);
    // Sweep the dead out after the step so contacts never read a corpse.
    if (this.bodies.some((b) => b.dead)) this.bodies = this.bodies.filter((b) => !b.dead);
  }

  substep(dt) {
    for (const b of this.bodies) {
      if (b.static || b.dead) continue;
      b.age += dt;
      // Gravity, scaled per body (balloons rise), plus every gravity well.
      let ax = this.gravity.x * b.gravityScale;
      let ay = this.gravity.y * b.gravityScale;
      for (const w of this.wells) {
        const dx = w.x - b.x;
        const dy = w.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 4) continue;
        const d = Math.sqrt(d2);
        const pull = Math.min(w.strength / d2, 1400);
        ax += (dx / d) * pull;
        ay += (dy / d) * pull;
      }
      b.vx += ax * dt;
      b.vy += ay * dt;
      // Light air drag keeps fast bodies from running away forever.
      b.vx *= 0.9995;
      b.vy *= 0.9995;
      b.va *= 0.995;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.va * dt;
      if (b.fuse > 0) b.fuse -= dt;
    }
    // Three passes so a resting stack's weight propagates up the pile in one
    // substep instead of creeping: one pass leaves the top boxes sinking a
    // little each step and slowly spreading the tower apart. The passes run
    // in alternating order so the sequential solver's left-to-right bias
    // cancels instead of drifting the tower sideways over time.
    for (let pass = 0; pass < 3; pass++) this.collide(pass % 2 === 1);
  }

  collide(reverse = false) {
    const list = this.bodies;
    const pairs = [];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) pairs.push([list[i], list[j]]);
    }
    if (reverse) pairs.reverse();
    for (const [a, b] of pairs) {
      if (a.dead || b.dead) continue;
      if (a.static && b.static) continue;
      for (const hit of this.narrow(a, b)) this.solve(a, b, hit);
    }
  }

  // Every branch returns an array of contacts (empty when apart): a box-box
  // pair gets two contacts, one at each end of the overlapping face, so a
  // resting stack gets no net torque and stands still.
  narrow(a, b) {
    if (a.kind === 'circle' && b.kind === 'circle') {
      const hit = circleCircle(a, b);
      return hit ? [hit] : [];
    }
    // circleBox returns its normal from the box toward the circle, so the
    // (circle, box) order flips it and the (box, circle) order keeps it.
    if (a.kind === 'circle' && b.kind === 'box') {
      const hit = circleBox(a, b);
      if (!hit) return [];
      hit.nx = -hit.nx;
      hit.ny = -hit.ny;
      return [hit];
    }
    if (a.kind === 'box' && b.kind === 'circle') {
      const hit = circleBox(b, a);
      return hit ? [hit] : [];
    }
    return boxBox(a, b);
  }

  solve(a, b, hit) {
    const { nx, ny, pen, px, py } = hit;
    // Positional correction first: push the pair apart along the normal,
    // weighted by inverse mass, with a small slop so resting stacks settle.
    const totalInv = a.invMass + b.invMass;
    if (totalInv > 0) {
      const push = Math.max(pen - 0.4, 0) * 0.8 / totalInv;
      a.x -= nx * push * a.invMass;
      a.y -= ny * push * a.invMass;
      b.x += nx * push * b.invMass;
      b.y += ny * push * b.invMass;
    }
    // Relative velocity at the contact point, with spin included.
    const rax = px - a.x;
    const ray = py - a.y;
    const rbx = px - b.x;
    const rby = py - b.y;
    const vax = a.vx - a.va * ray;
    const vay = a.vy + a.va * rax;
    const vbx = b.vx - b.va * rby;
    const vby = b.vy + b.va * rbx;
    const rvx = vbx - vax;
    const rvy = vby - vay;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return;
    const raCross = rax * ny - ray * nx;
    const rbCross = rbx * ny - rby * nx;
    const eff = totalInv + raCross * raCross * a.invInertia + rbCross * rbCross * b.invInertia;
    if (eff === 0) return;
    const restitution = vn < -24 ? Math.max(a.restitution, b.restitution) : 0;
    const jn = (-(1 + restitution) * vn) / eff;
    const ix = nx * jn;
    const iy = ny * jn;
    a.vx -= ix * a.invMass;
    a.vy -= iy * a.invMass;
    a.va -= a.invInertia * (rax * iy - ray * ix);
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;
    b.va += b.invInertia * (rbx * iy - rby * ix);
    // Friction: a tangent impulse clamped by the pair's friction.
    const tx = -ny;
    const ty = nx;
    const vt = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = -vt / eff;
    const maxFriction = mu * jn;
    jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
    const fx = tx * jt;
    const fy = ty * jt;
    a.vx -= fx * a.invMass;
    a.vy -= fy * a.invMass;
    a.va -= a.invInertia * (rax * fy - ray * fx);
    b.vx += fx * b.invMass;
    b.vy += fy * b.invMass;
    b.va += b.invInertia * (rbx * fy - rby * fx);
    // Report hard hits so the world can play a thud and shatter glass.
    const impact = -vn;
    if (impact > 60 && this.onImpact) this.onImpact(a, b, impact, px, py);
    if (impact > 60 && this.onShatter) {
      if (a.shatterAt > 0 && impact > a.shatterAt) this.onShatter(a, px, py);
      if (b.shatterAt > 0 && impact > b.shatterAt) this.onShatter(b, px, py);
    }
  }
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return null;
  const d = Math.sqrt(d2);
  return { nx: dx / d, ny: dy / d, pen: rr - d, px: a.x + (dx / d) * a.r, py: a.y + (dy / d) * a.r };
}

function boxAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { ux: c, uy: s, vx: -s, vy: c };
}

function boxCorners(body) {
  const { ux, uy, vx, vy } = boxAxes(body);
  const pts = [];
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    pts.push({
      x: body.x + ux * sx * body.hw + vx * sy * body.hh,
      y: body.y + uy * sx * body.hw + vy * sy * body.hh,
    });
  }
  return pts;
}

function project(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

function circleBox(circle, box) {
  const { ux, uy, vx, vy } = boxAxes(box);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * ux + dy * uy;
  const ly = dx * vx + dy * vy;
  const cx = Math.max(-box.hw, Math.min(box.hw, lx));
  const cy = Math.max(-box.hh, Math.min(box.hh, ly));
  const ox = lx - cx;
  const oy = ly - cy;
  const d2 = ox * ox + oy * oy;
  if (d2 > circle.r * circle.r) return null;
  // The circle's centre is inside the box: push out along the shallow axis.
  if (d2 < 0.0001) {
    const px = box.hw - Math.abs(lx);
    const py = box.hh - Math.abs(ly);
    if (px < py) {
      const s = lx >= 0 ? 1 : -1;
      return { nx: ux * s, ny: uy * s, pen: px + circle.r, px: circle.x, py: circle.y };
    }
    const s = ly >= 0 ? 1 : -1;
    return { nx: vx * s, ny: vy * s, pen: py + circle.r, px: circle.x, py: circle.y };
  }
  const d = Math.sqrt(d2);
  const nx = (ux * ox + vx * oy) / d;
  const ny = (uy * ox + vy * oy) / d;
  return {
    nx, ny,
    pen: circle.r - d,
    px: box.x + ux * cx + vx * cy,
    py: box.y + uy * cx + vy * cy,
  };
}

function boxBox(a, b) {
  const axesA = boxAxes(a);
  const axesB = boxAxes(b);
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = [
    [axesA.ux, axesA.uy],
    [axesA.vx, axesA.vy],
    [axesB.ux, axesB.uy],
    [axesB.vx, axesB.vy],
  ];
  let bestPen = Infinity;
  let bestAxis = null;
  for (const [ax, ay] of axes) {
    const pa = project(cornersA, ax, ay);
    const pb = project(cornersB, ax, ay);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return [];
    if (overlap < bestPen) {
      bestPen = overlap;
      bestAxis = [ax, ay];
    }
  }
  // The normal points from A to B.
  let [nx, ny] = bestAxis;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Two contacts, one at each end of the overlapping face segment, so the
  // pair's torques cancel and a resting stack stands still. A single contact
  // — a corner, or even the centres' midpoint — spins every resting box a
  // little each step and topples the tower on its own.
  // The tangent axis runs along the contact face; each box's face is the
  // segment of its corners nearest the other box along the normal.
  const tx = -ny;
  const ty = nx;
  const face = (body, sign) => {
    // The two corners of the face whose outward normal is sign * n.
    const corners = boxCorners(body);
    let best = -Infinity;
    for (const p of corners) {
      const v = (p.x - body.x) * nx * sign + (p.y - body.y) * ny * sign;
      if (v > best) best = v;
    }
    const faceCorners = corners.filter((p) => {
      const v = (p.x - body.x) * nx * sign + (p.y - body.y) * ny * sign;
      return v > best - 0.01;
    });
    return faceCorners;
  };
  const faceA = face(a, 1);
  const faceB = face(b, -1);
  const along = (p) => p.x * tx + p.y * ty;
  const minA = Math.min(...faceA.map(along));
  const maxA = Math.max(...faceA.map(along));
  const minB = Math.min(...faceB.map(along));
  const maxB = Math.max(...faceB.map(along));
  const lo = Math.max(minA, minB);
  const hi = Math.min(maxA, maxB);
  // The contact line sits halfway between the two faces along the normal.
  const mid = (t) => {
    // Point on the segment between the centres, at tangent coordinate t.
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const ct = cx * tx + cy * ty;
    return { x: cx + tx * (t - ct), y: cy + ty * (t - ct) };
  };
  if (hi - lo < 1) {
    const p = mid((lo + hi) / 2);
    return [{ nx, ny, pen: bestPen, px: p.x, py: p.y }];
  }
  // Inset the endpoints slightly so the contacts sit inside the face.
  const inset = Math.min(2, (hi - lo) * 0.1);
  const p1 = mid(lo + inset);
  const p2 = mid(hi - inset);
  return [
    { nx, ny, pen: bestPen, px: p1.x, py: p1.y },
    { nx, ny, pen: bestPen, px: p2.x, py: p2.y },
  ];
}

// Keep very slow bodies still so towers settle instead of jittering forever.
export function settle(body) {
  const speed2 = body.vx * body.vx + body.vy * body.vy;
  if (!body.static && speed2 < 4 && Math.abs(body.va) < 0.05) {
    body.vx = 0;
    body.vy = 0;
    body.va = 0;
  }
}
