// Input: WASD/arrows to move, Space/Enter to confirm, P or Esc to pause, R to
// restart the level, M to mute, and an on-screen d-pad plus tap-to-confirm for
// touch. Movement is polled each step; one-shot actions are queued for the caller.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_BACK = 16;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  const touch = { dx: 0, dy: 0, active: false };
  let clickPoint = null;

  function press(code) {
    if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
    else if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE | ACTION_BACK;
    else if (code === 'KeyR') actions |= ACTION_RESTART;
    else if (code === 'KeyM') actions |= ACTION_MUTE;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) press(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const point = canvasPoint(event);
    clickPoint = point;
    actions |= ACTION_CONFIRM;
    // Bottom-left quadrant is the touch d-pad: direction from its centre.
    if (point.x < 0.3 && point.y > 0.55) {
      touch.active = true;
      updateTouch(point);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (touch.active) updateTouch(canvasPoint(event));
  });
  function endTouch() {
    touch.active = false;
    touch.dx = 0;
    touch.dy = 0;
  }
  canvas.addEventListener('pointerup', endTouch);
  canvas.addEventListener('pointercancel', endTouch);

  function updateTouch(point) {
    const dx = point.x - 0.14;
    const dy = point.y - 0.78;
    if (Math.abs(dx) > Math.abs(dy)) {
      touch.dx = dx > 0.02 ? 1 : dx < -0.02 ? -1 : 0;
      touch.dy = 0;
    } else {
      touch.dy = dy > 0.02 ? 1 : dy < -0.02 ? -1 : 0;
      touch.dx = 0;
    }
  }

  return {
    direction() {
      let dx = 0;
      let dy = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
      if (dx === 0 && dy === 0 && touch.active) {
        dx = touch.dx;
        dy = touch.dy;
      }
      if (dx !== 0 && dy !== 0) {
        dx *= Math.SQRT1_2;
        dy *= Math.SQRT1_2;
      }
      return { dx, dy };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const point = clickPoint;
      clickPoint = null;
      return point;
    },
    touchActive() {
      return touch.active;
    },
  };
}
