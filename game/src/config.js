// Tumbleyard — shared constants: one place for every number the physics,
// the world and the renderer agree on.
export const VIEW = { width: 960, height: 540 };
export const GROUND_Y = 500;
export const WALL = 32;
export const STEP = 1 / 60;
export const SUBSTEPS = 3;
export const GRAVITY = 900;
export const MAX_BODIES = 120;
export const MAX_WELLS = 3;

export const LEDGE = { x: 56, y: 372, w: 168, h: 18 };
export const STAR_HOME = { x: 836, y: 92, r: 26 };

export const GRAVITY_DIRS = [
  { name: 'down', x: 0, y: 1, arrow: '↓' },
  { name: 'right', x: 1, y: 0, arrow: '→' },
  { name: 'up', x: 0, y: -1, arrow: '↑' },
  { name: 'left', x: -1, y: 0, arrow: '←' },
];

export const TOOLS = [
  { id: 'ball', key: '1', label: 'Rubber Ball', hint: 'Bouncy, rolls far' },
  { id: 'steel', key: '2', label: 'Steel Ball', hint: 'Heavy, smashes towers' },
  { id: 'box', key: '3', label: 'Wood Box', hint: 'Stacks and tumbles' },
  { id: 'plank', key: '4', label: 'Plank', hint: 'Drag to set angle + length' },
  { id: 'glass', key: '5', label: 'Glass Pane', hint: 'Shatters on hard hits' },
  { id: 'balloon', key: '6', label: 'Balloon', hint: 'Floats up, lifts things' },
  { id: 'bomb', key: '7', label: 'Bomb', hint: 'Boom after a short fuse' },
  { id: 'well', key: '8', label: 'Gravity Well', hint: 'Pulls everything in' },
  { id: 'erase', key: '9', label: 'Eraser', hint: 'Click a part to remove it' },
];

export const MATERIALS = {
  wood: { density: 1.0, restitution: 0.12, friction: 0.55 },
  steel: { density: 3.2, restitution: 0.22, friction: 0.42 },
  rubber: { density: 0.85, restitution: 0.78, friction: 0.72 },
  glass: { density: 0.7, restitution: 0.18, friction: 0.3 },
  balloon: { density: 0.22, restitution: 0.45, friction: 0.2 },
  bomb: { density: 1.4, restitution: 0.2, friction: 0.5 },
};

export const SCORES = {
  blockOffLedge: 100,
  starTouch: 250,
  towerClearBonus: 300,
};
