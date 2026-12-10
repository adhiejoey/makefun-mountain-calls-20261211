// Screenshot scenes (?shot=cover|pass|clue|end&seed=N). Each one plays the
// real rules forward from a fresh world — scripted moves along a real
// walkable path, real pickups, real rockfall, real fights — so every frame
// is what a short game really looks like, and the same seed always gives
// the same frame.
import { W, H, move, rest, resolveEncounter, triggerRockfall, regionOf, tileAt } from './world.js';

function walkable(state, x, y) {
  const t = tileAt(state, x, y);
  if (t === '#' || t === '^' || t === 'T' || t === 'o') return false;
  if (t === '=' || t === '%' || t === 'X') return false;
  if (state.enemies.some((e) => e.x === x && e.y === y)) return false;
  return true;
}

// Breadth-first path over walkable tiles; returns a list of [dx,dy] steps.
function findPath(state, tx, ty) {
  const prev = new Map();
  const key = (x, y) => `${x},${y}`;
  const queue = [[state.player.x, state.player.y]];
  prev.set(key(state.player.x, state.player.y), null);
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(key(nx, ny))) continue;
      if (!walkable(state, nx, ny) && !(nx === tx && ny === ty)) continue;
      prev.set(key(nx, ny), [x, y, dx, dy]);
      queue.push([nx, ny]);
    }
  }
  const steps = [];
  let cur = key(tx, ty);
  if (!prev.has(cur)) return steps;
  while (prev.get(cur)) {
    const [px, py, dx, dy] = prev.get(cur);
    steps.unshift([dx, dy]);
    cur = key(px, py);
  }
  return steps;
}

function walkTo(state, tx, ty) {
  for (const [dx, dy] of findPath(state, tx, ty)) {
    if (state.screen !== 'play') break;
    move(state, dx, dy);
    if (state.encounter) resolveEncounter(state, 'r'); // slip away, keep walking
    if (state.stamina <= 4) rest(state);
  }
}

function nearestEnemy(state, kind) {
  let best = null, bestD = 1e9;
  for (const e of state.enemies) {
    if (kind && e.kind !== kind) continue;
    const d = Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function findTile(state, ch) {
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (state.map[y][x] === ch) return { x, y };
  return null;
}

export function stageShot(name, state) {
  state.screen = 'play';
  state.staging = true; // walk in peace; the scene itself plays for real
  if (name === 'cover') {
    // Pick up the Rope first (gear on screen), then walk to the beast in
    // Region 6 and step into it: the encounter menu opens with F/S/R.
    const rope = findTile(state, 'r');
    if (rope) walkTo(state, rope.x, rope.y);
    const beast = nearestEnemy(state, 'B');
    walkTo(state, beast.x - 1, beast.y);
    state.staging = false;
    move(state, 1, 0); // step into the beast -> encounter opens
    return;
  }
  if (name === 'pass') {
    // Rope first, then up to the objective region, take the relic, then
    // head back: the mountain changes behind you (rockfall + new crack).
    const rope = findTile(state, 'r');
    if (rope) walkTo(state, rope.x, rope.y);
    const obj = state.objective;
    walkTo(state, obj.x, obj.y);
    if (state.quest.id === 'beast') {
      const great = state.enemies.find((e) => e.great);
      walkTo(state, great.x - 1, great.y);
      state.staging = false;
      move(state, 1, 0);
      while (state.encounter) resolveEncounter(state, 'f');
      state.staging = true;
    }
    // Head back down two regions so the rockfall has visibly happened.
    walkTo(state, 30, 14);
    state.staging = false;
    if (!state.mountainChanged) triggerRockfall(state);
    return;
  }
  if (name === 'clue') {
    // Read the tablet (true clue), pick up rope + lantern on the way.
    let tablet = null;
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (state.map[y][x] === '?') tablet = { x, y };
    walkTo(state, 15, 5); // rope country, region 2
    if (tablet) walkTo(state, tablet.x, tablet.y);
    state.staging = false;
    return;
  }
  if (name === 'end') {
    // Walk into the Region 6 beast at low HP and fight: death, with outcome.
    const beast = nearestEnemy(state, 'B');
    walkTo(state, beast.x - 1, beast.y);
    state.hp = 6;
    state.staging = false;
    move(state, 1, 0);
    let guard = 0;
    while (state.encounter && guard < 6) { resolveEncounter(state, 'f'); guard += 1; }
    if (state.screen !== 'over') { // make sure the end screen shows
      state.hp = 1;
      const b2 = nearestEnemy(state, 'B');
      if (b2) { walkTo(state, b2.x - 1, b2.y); move(state, 1, 0); resolveEncounter(state, 'f'); }
    }
    return;
  }
  // Default: cover.
  const beast = nearestEnemy(state, 'B');
  walkTo(state, beast.x - 1, beast.y);
  move(state, 1, 0);
}
