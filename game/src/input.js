// Tumbleyard — keyboard, mouse and touch input, turned into a small queue
// of discrete events the game loop drains once per frame.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.queue = [];
    this.mouse = { x: 0, y: 0, down: false, dragging: false, startX: 0, startY: 0 };
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    window.addEventListener('keydown', this.onKeyDown);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  push(event) {
    this.queue.push(event);
  }

  drain() {
    const events = this.queue;
    this.queue = [];
    return events;
  }

  toGame(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 960,
      y: ((event.clientY - rect.top) / rect.height) * 540,
    };
  }

  onKeyDown(event) {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '9') {
      this.push({ type: 'tool', index: Number(key) - 1 });
      return;
    }
    switch (event.code) {
      case 'Space':
      case 'Enter':
        this.push({ type: 'start' });
        event.preventDefault();
        break;
      case 'KeyC':
        this.push({ type: 'challenge' });
        break;
      case 'KeyG':
        this.push({ type: 'gravity' });
        break;
      case 'KeyP':
        this.push({ type: 'pause' });
        break;
      case 'KeyR':
        this.push({ type: 'restart' });
        break;
      case 'KeyM':
        this.push({ type: 'mute' });
        break;
      case 'Escape':
        this.push({ type: 'title' });
        break;
      default:
        break;
    }
  }

  onPointerDown(event) {
    const pos = this.toGame(event);
    this.mouse.x = pos.x;
    this.mouse.y = pos.y;
    this.mouse.down = true;
    this.mouse.dragging = false;
    this.mouse.startX = pos.x;
    this.mouse.startY = pos.y;
    this.push({ type: 'pointerdown', x: pos.x, y: pos.y });
    event.preventDefault();
  }

  onPointerMove(event) {
    const pos = this.toGame(event);
    this.mouse.x = pos.x;
    this.mouse.y = pos.y;
    if (this.mouse.down) {
      const moved = Math.hypot(pos.x - this.mouse.startX, pos.y - this.mouse.startY);
      if (moved > 6) this.mouse.dragging = true;
      this.push({ type: 'pointermove', x: pos.x, y: pos.y, dragging: this.mouse.dragging });
    }
  }

  onPointerUp(event) {
    const pos = this.toGame(event);
    const wasDragging = this.mouse.dragging;
    this.mouse.down = false;
    this.mouse.dragging = false;
    this.push({ type: 'pointerup', x: pos.x, y: pos.y, dragged: wasDragging, startX: this.mouse.startX, startY: this.mouse.startY });
  }
}
