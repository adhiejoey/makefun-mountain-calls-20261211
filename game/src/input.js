// Keyboard turns: one keypress, one turn. Arrows / WASD / HJKL move,
// F/S/R answer an encounter, . rests, E eats a herb, Enter starts.
export function createInput(onKey) {
  const handler = (ev) => {
    const k = ev.key.toLowerCase();
    const moves = {
      arrowup: [0, -1], w: [0, -1], k: [0, -1],
      arrowdown: [0, 1], j: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0], h: [-1, 0],
      arrowright: [1, 0], d: [1, 0], l: [1, 0],
    };
    if (moves[k]) { ev.preventDefault(); onKey({ type: 'move', dx: moves[k][0], dy: moves[k][1] }); return; }
    if (k === 'f' || k === 's' || k === 'r' || k === 'e' || k === '.') { ev.preventDefault(); onKey({ type: k }); return; }
    if (k === 'enter') onKey({ type: 'enter' });
  };
  window.addEventListener('keydown', handler);
  return { destroy() { window.removeEventListener('keydown', handler); } };
}
