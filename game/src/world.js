// The mountain: seeded generation of a 9-region pass + every turn rule.
// One adventurer "@", one quest per seed, one true clue, gear that gates
// danger, and a living mountain: backtrack after the objective and the pass
// itself changes (rockfall seals the old way, a new crack opens, your own
// footprints stay behind). Death ends the run and reports its outcome.
import { createRng } from './rng.js';

export const W = 62;
export const H = 30;

export const REGION_NAMES = [
  'Base Camp', 'Pine Hollow', 'Falls of Echoes',
  'Goat Traverse', 'The White Scar', 'Storm Shelf',
  'The Old Shrine', 'Wolf Den', 'The Summit Gate',
];

// Quest per seed: seed % 3 decides which of the three the mountain sets.
export const QUESTS = [
  { id: 'relic', verb: 'RECOVER THE RELIC', item: 'the Sunstone Relic', region: 7,
    brief: 'Recover the Sunstone Relic from the Old Shrine.',
    done: 'The Sunstone Relic is yours. Now get down alive.' },
  { id: 'curse', verb: 'BREAK THE CURSE', item: 'the Bell of Dawn', region: 8,
    brief: 'Break the curse: carry the Bell of Dawn out of Wolf Den.',
    done: 'The Bell of Dawn is yours. Now get down alive.' },
  { id: 'beast', verb: 'DRIVE OUT THE BEAST', item: 'the Great Beast', region: 9,
    brief: 'Drive out the Great Beast lairing at the Summit Gate.',
    done: 'The Great Beast is driven out. Now get down alive.' },
];

export const GEAR = {
  r: { name: 'Rope', use: 'crosses crevasses (=)' },
  c: { name: 'Crampons', use: 'crosses black ice (%)' },
  l: { name: 'Lantern', use: 'keeps wolves at bay' },
  p: { name: 'Pickaxe', use: 'clears rubble (X) · +2 fight' },
  a: { name: 'Amulet', use: '+3 vs the Beast · sneak +25%' },
};

export const STORY = {
  start: 'The mountain does not want you here — and it is learning your name.',
  clue: 'The tablet tells the truth. The mountain hates that you know it.',
  gear: 'Steel and rope. The mountain respects tools, not prayers.',
  objective: 'You hold what you came for. The mountain notices. It shrugs.',
  rockfall: 'THE MOUNTAIN SHRUGS. Stone rains — the old way back is gone.',
  beast: 'Something huge is breathing on the other side of the dark.',
  win: 'The mountain lets you go. It will remember your footprints.',
  death: 'The mountain keeps you. Your footprints fade by morning.',
};

export function regionOf(x, y) {
  const col = Math.min(2, Math.max(0, Math.floor((x - 1) / 20)));
  const row = Math.min(2, Math.max(0, Math.floor((y - 1) / 10)));
  return row * 3 + col + 1;
}

function regionCenter(region) {
  const col = (region - 1) % 3;
  const row = Math.floor((region - 1) / 3);
  return { x: 10 + col * 20, y: 5 + row * 10 };
}

function jitter(rng, n) { return rng.int(n * 2 + 1) - n; }

export function createWorld(seed) {
  const rng = createRng(seed);
  const quest = QUESTS[seed % 3];
  // Map: '#' border + open pass, region walls with 3-wide gates.
  const map = [];
  for (let y = 0; y < H; y += 1) {
    const row = [];
    for (let x = 0; x < W; x += 1) row.push((x === 0 || y === 0 || x === W - 1 || y === H - 1) ? '#' : '.');
    map.push(row);
  }
  // Region walls: vertical at x=20,40 (y 1..28) and horizontal at y=9,19.
  for (let y = 1; y < H - 1; y += 1) { map[y][20] = '#'; map[y][40] = '#'; }
  for (let x = 1; x < W - 1; x += 1) { map[9][x] = '#'; map[19][x] = '#'; }
  // Gates: 3-wide openings at each wall midpoint.
  const gates = [
    { x: 20, y: 5 }, { x: 20, y: 14 }, { x: 20, y: 24 },
    { x: 40, y: 5 }, { x: 40, y: 14 }, { x: 40, y: 24 },
    { x: 10, y: 9 }, { x: 30, y: 9 }, { x: 50, y: 9 },
    { x: 10, y: 19 }, { x: 30, y: 19 }, { x: 50, y: 19 },
  ];
  for (const g of gates) {
    for (let d = -1; d <= 1; d += 1) {
      if (g.x === 20 || g.x === 40) map[g.y + d][g.x] = '.';
      else map[g.y][g.x + d] = '.';
    }
  }
  // Scatter: peaks, pines, boulders, snowdrifts (never on a gate or centre).
  const blocked = new Set(gates.map((g) => `${g.x},${g.y}`));
  for (let i = 0; i < 46; i += 1) {
    const x = 2 + rng.int(W - 4);
    const y = 2 + rng.int(H - 4);
    if (map[y][x] !== '.' || blocked.has(`${x},${y}`)) continue;
    map[y][x] = rng.pick(['^', '^', 'T', 'T', 'o', '~', '~']);
  }
  // A crevasse sealing the gate between region 5 and 6 (x=40, y=13..15):
  // without a Rope this way is shut. The other gates stay open.
  for (let y = 13; y <= 15; y += 1) map[y][40] = '=';
  // Black ice guarding the summit approach (regions 8-9).
  for (const [x, y] of [[52, 22], [53, 22], [52, 23], [54, 23], [53, 24], [55, 22]]) map[y][x] = '%';

  const state = {
    seed, quest, rng,
    map, turn: 0, hp: 20, hpMax: 20, stamina: 30, staminaMax: 30,
    gear: [], herbs: 0,
    player: { x: 10, y: 5 },
    region: 1, maxRegion: 1, visited: new Set([1]),
    clueRead: false, objectiveDone: false, rockfallDone: false,
    mountainChanged: false, screen: 'title', outcome: null, cause: '',
    encounter: null, log: [], story: STORY.start, staging: false,
    enemies: [], picked: [],
  };
  const put = (region, ch, dx = 0, dy = 0) => {
    const c = regionCenter(region);
    const x = c.x + jitter(rng, 3) + dx;
    const y = c.y + jitter(rng, 2) + dy;
    if (map[y][x] === '.') { map[y][x] = ch; return { x, y }; }
    return null;
  };
  map[5][10] = 'C'; // base camp
  put(3, '?'); // the true clue tablet
  put(2, 'r'); put(3, 'l'); put(4, 'c'); put(5, 'a'); put(6, 'p'); // gear
  put(2, 'h'); put(4, 'h'); // herbs
  const obj = regionCenter(quest.region);
  if (quest.id === 'beast') {
    state.enemies.push({ x: obj.x, y: obj.y, kind: 'B', hp: 24, great: true });
    state.objective = { x: obj.x, y: obj.y, region: quest.region, kind: 'beast' };
  } else {
    map[obj.y][obj.x] = '*';
    state.objective = { x: obj.x, y: obj.y, region: quest.region, kind: 'item' };
  }
  const foe = (region, kind, hp) => {
    const c = regionCenter(region);
    state.enemies.push({ x: c.x + jitter(rng, 4), y: c.y + jitter(rng, 3), kind, hp });
  };
  foe(6, 'B', 10); foe(8, 'B', 10);
  foe(4, 'w', 6); foe(5, 'w', 6); foe(7, 'w', 6);
  foe(2, 'g', 4); foe(3, 'g', 4);
  state.log.push('You stand at Base Camp. Nine regions climb above you.');
  state.log.push(`QUEST: ${quest.brief}`);
  state.log.push('Find the stone tablet — it tells the truth about the way up.');
  return state;
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return state.map[y][x];
}

function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y) || null;
}

function hasGear(state, ch) { return state.gear.includes(ch); }

export function gateBlockReason(state, ch) {
  if (ch === '=') return hasGear(state, 'r') ? null : 'A crevasse yawns across the path — you need a ROPE.';
  if (ch === '%') return hasGear(state, 'c') ? null : 'Black ice slicks the rock — you need CRAMPONS.';
  if (ch === 'X') return hasGear(state, 'p') ? null : 'Fresh rubble blocks the way — you need a PICKAXE.';
  return null;
}

function log(state, msg) {
  state.log.unshift(msg);
  if (state.log.length > 40) state.log.length = 40;
}

function die(state, cause) {
  state.hp = 0;
  state.screen = 'over';
  state.outcome = 'death';
  state.cause = cause;
  state.story = STORY.death;
  log(state, `You die — ${cause}. The run ends.`);
}

function winRun(state) {
  state.screen = 'over';
  state.outcome = 'win';
  state.story = STORY.win;
  log(state, 'You stumble into Base Camp alive. THE MOUNTAIN LETS YOU GO.');
}

function enemyTurn(state) {
  if (state.staging) return; // screenshot staging walks in peace
  for (const e of [...state.enemies]) {
    const dx = state.player.x - e.x;
    const dy = state.player.y - e.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    if (e.kind === 'g') { // goats wander, never attack
      const nx = e.x + (state.rng.int(3) - 1);
      const ny = e.y + (state.rng.int(3) - 1);
      if (tileAt(state, nx, ny) === '.' && !enemyAt(state, nx, ny) && !(nx === state.player.x && ny === state.player.y)) { e.x = nx; e.y = ny; }
      continue;
    }
    if (dist === 1) {
      const dmg = e.kind === 'B' ? 4 : 3;
      state.hp -= dmg;
      log(state, `${e.kind === 'B' ? 'The beast' : 'A wolf'} savages you for ${dmg}. HP ${Math.max(0, state.hp)}/${state.hpMax}.`);
      if (state.hp <= 0) { die(state, e.kind === 'B' ? 'torn apart by the mountain beast' : 'brought down by wolves'); return; }
      continue;
    }
    if (dist <= 7) {
      const stepX = dx !== 0 ? Math.sign(dx) : 0;
      const stepY = dy !== 0 ? Math.sign(dy) : 0;
      const tryMove = (nx, ny) => {
        const t = tileAt(state, nx, ny);
        if ((t === '.' || t === ',' || t === '~') && !enemyAt(state, nx, ny) && !(nx === state.player.x && ny === state.player.y)) { e.x = nx; e.y = ny; return true; }
        return false;
      };
      if (Math.abs(dx) >= Math.abs(dy)) { if (!tryMove(e.x + stepX, e.y)) tryMove(e.x, e.y + stepY); }
      else if (!tryMove(e.x, e.y + stepY)) tryMove(e.x + stepX, e.y);
    }
  }
}

// The living mountain: once the objective is done and you head back down,
// rockfall seals the gate you came through and a new crack opens elsewhere.
export function triggerRockfall(state) {
  if (state.rockfallDone) return;
  state.rockfallDone = true;
  state.mountainChanged = true;
  state.story = STORY.rockfall;
  // Seal the x=40 gate at y=14 (the way between regions 5 and 6)...
  for (let y = 13; y <= 15; y += 1) state.map[y][40] = 'X';
  // ...and tear a new crack open in the y=19 wall near x=30.
  for (let x = 29; x <= 31; x += 1) state.map[19][x] = '.';
  log(state, '⛰ ROCKFALL! The old pass is buried under fresh rubble (X).');
  log(state, 'A new crack splits the lower wall — a way through, if you dare.');
}

function pickupTile(state) {
  const { x, y } = state.player;
  const t = tileAt(state, x, y);
  if (t === '?') {
    state.clueRead = true;
    state.story = STORY.clue;
    log(state, `TABLET (true clue): "${state.quest.item} waits in REGION ${state.quest.region} — ${REGION_NAMES[state.quest.region - 1]}."`);
    state.map[y][x] = '.';
    return;
  }
  if (GEAR[t]) {
    state.gear.push(t);
    state.picked.push(GEAR[t].name);
    state.story = STORY.gear;
    log(state, `You take the ${GEAR[t].name} — ${GEAR[t].use}.`);
    state.map[y][x] = '.';
    return;
  }
  if (t === 'h') {
    state.herbs += 1;
    log(state, 'You pocket a mountain herb (+5 HP when eaten, press E).');
    state.map[y][x] = '.';
    return;
  }
  if (t === '*' && state.quest.id !== 'beast') {
    state.objectiveDone = true;
    state.story = STORY.objective;
    log(state, `You lift ${state.quest.item}. The mountain notices. It shrugs.`);
    state.map[y][x] = '.';
  }
}

export function move(state, dx, dy) {
  if (state.screen !== 'play' || state.encounter) return;
  if (state.stamina <= 0) { log(state, 'You are exhausted — press . to rest and catch your breath.'); return; }
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  const foe = enemyAt(state, nx, ny);
  if (foe) {
    state.encounter = { enemy: foe, fromX: state.player.x, fromY: state.player.y };
    state.story = foe.great ? STORY.beast : 'Teeth in the dark. Choose — and choose fast.';
    log(state, `${foe.great ? 'THE GREAT BEAST' : foe.kind === 'B' ? 'A mountain beast' : 'A wolf'} blocks your path! [F]ight · [S]neak · [R]etreat`);
    return;
  }
  const t = tileAt(state, nx, ny);
  if (t === '#' || t === '^' || t === 'T' || t === 'o') { log(state, 'Solid rock. No way through there.'); return; }
  const blocked = gateBlockReason(state, t);
  if (blocked) { log(state, blocked); return; }
  // Step: leave a footprint on the tile you leave.
  const old = state.map[state.player.y][state.player.x];
  if (old === '.') state.map[state.player.y][state.player.x] = ',';
  state.player.x = nx; state.player.y = ny;
  state.stamina -= (t === '~' ? 2 : 1);
  state.turn += 1;
  const region = regionOf(nx, ny);
  if (region !== state.region) {
    state.region = region;
    state.visited.add(region);
    state.maxRegion = Math.max(state.maxRegion, region);
    log(state, `REGION ${region}/9 — ${REGION_NAMES[region - 1]}.`);
    if (state.objectiveDone && region < state.maxRegion) triggerRockfall(state);
  }
  pickupTile(state);
  if (state.screen === 'play' && t === 'C' && state.objectiveDone) { winRun(state); return; }
  if (state.screen === 'play') enemyTurn(state);
}

export function rest(state) {
  if (state.screen !== 'play' || state.encounter) return;
  state.stamina = Math.min(state.staminaMax, state.stamina + 8);
  state.turn += 1;
  log(state, 'You rest, breathing hard. Stamina +8.');
  enemyTurn(state);
}

export function eatHerb(state) {
  if (state.screen !== 'play' || state.encounter) return;
  if (state.herbs <= 0) { log(state, 'No herbs. Find green sprigs (h) on the pass.'); return; }
  state.herbs -= 1;
  state.hp = Math.min(state.hpMax, state.hp + 5);
  state.turn += 1;
  log(state, `You chew a herb. HP +5 (now ${state.hp}/${state.hpMax}).`);
  enemyTurn(state);
}

export function resolveEncounter(state, key) {
  const enc = state.encounter;
  if (!enc) return;
  const e = enc.enemy;
  if (key === 'f') {
    let dmg = 4 + (hasGear(state, 'p') ? 2 : 0) + (e.great && hasGear(state, 'a') ? 3 : 0);
    e.hp -= dmg;
    state.turn += 1;
    log(state, `You strike for ${dmg}. ${e.great ? 'The Great Beast' : 'The beast'} has ${Math.max(0, e.hp)} HP left.`);
    if (e.hp <= 0) {
      state.enemies.splice(state.enemies.indexOf(e), 1);
      state.encounter = null;
      if (e.great) {
        state.objectiveDone = true;
        state.story = STORY.objective;
        log(state, 'THE GREAT BEAST is driven out! Now get down alive.');
      } else log(state, 'It falls. The pass is quiet again — for now.');
      return;
    }
    const back = e.kind === 'B' ? 4 : 3;
    state.hp -= back;
    log(state, `It savages you back for ${back}. HP ${Math.max(0, state.hp)}/${state.hpMax}.`);
    state.encounter = null;
    if (state.hp <= 0) die(state, 'torn apart in the fight');
    return;
  }
  if (key === 's') {
    const chance = 0.6 + (hasGear(state, 'a') ? 0.25 : 0);
    state.turn += 1;
    if (state.rng.next() < chance) {
      state.enemies.splice(state.enemies.indexOf(e), 1);
      state.encounter = null;
      state.stamina = Math.max(0, state.stamina - 4);
      log(state, 'You slip past in silence, heart hammering. Stamina -4.');
    } else {
      state.hp -= 4;
      state.encounter = null;
      log(state, 'It smells you! It lunges — you take 4 damage and stagger back.');
      if (state.hp <= 0) die(state, 'caught sneaking past the beast');
    }
    return;
  }
  if (key === 'r') {
    state.encounter = null;
    state.turn += 1;
    state.stamina = Math.max(0, state.stamina - 5);
    state.player.x = enc.fromX; state.player.y = enc.fromY;
    log(state, 'You retreat, giving ground. Stamina -5. The beast watches you go.');
  }
}
