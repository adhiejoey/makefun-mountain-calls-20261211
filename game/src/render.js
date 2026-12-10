// Renders the whole game into the DOM: ASCII map as coloured glyphs, the
// side panels (seed / region / quest / clue / gear / vitals / region map),
// the story line, the log, the encounter choices and the end screen.
// Everything on screen is readable when the screenshot is shrunk to 300px.
import { W, H, REGION_NAMES, GEAR, regionOf } from './world.js';

const TILE_CLASS = {
  '#': 'wall', '.': 'floor', ',': 'print', '^': 'peak', 'T': 'pine',
  'o': 'rock', '~': 'snow', '=': 'crev', '%': 'ice', 'X': 'rubble',
  'C': 'camp', '*': 'relic', '?': 'tablet', 'h': 'herb',
  r: 'gear', c: 'gear', l: 'gear', p: 'gear', a: 'gear',
};

function bar(value, max) {
  const filled = Math.round((value / max) * 12);
  return '█'.repeat(Math.max(0, filled)) + '░'.repeat(Math.max(0, 12 - filled));
}

function regionMap(state) {
  let out = '';
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const r = row * 3 + col + 1;
      const here = r === state.region;
      const seen = state.visited.has(r);
      const obj = r === state.quest.region ? '?' : ' ';
      out += here ? '[@]' : seen ? `[${obj === '?' ? '?' : '·'}]` : '[ ]';
    }
    out += '\n';
  }
  return out;
}

export function createRenderer() {
  const el = (id) => document.getElementById(id);
  const mapEl = el('map');
  const rows = [];
  for (let y = 0; y < H; y += 1) {
    const div = document.createElement('div');
    div.className = 'mrow';
    mapEl.appendChild(div);
    rows.push(div);
  }

  function drawMap(state) {
    for (let y = 0; y < H; y += 1) {
      let html = '';
      for (let x = 0; x < W; x += 1) {
        const foe = state.enemies.find((e) => e.x === x && e.y === y);
        if (x === state.player.x && y === state.player.y) { html += '<span class="you">@</span>'; continue; }
        if (foe) {
          const cls = foe.great ? 'great' : foe.kind === 'B' ? 'beast' : foe.kind === 'w' ? 'wolf' : 'goat';
          html += `<span class="${cls}">${foe.kind}</span>`;
          continue;
        }
        const ch = state.map[y][x];
        const cls = TILE_CLASS[ch] || 'floor';
        html += `<span class="${cls}">${ch === ' ' ? '&nbsp;' : ch}</span>`;
      }
      rows[y].innerHTML = html;
    }
  }

  function draw(state) {
    drawMap(state);
    el('seed').textContent = `SEED ${state.seed}`;
    el('turn').textContent = `TURN ${state.turn}`;
    el('region').textContent = `REGION ${state.region}/9 — ${REGION_NAMES[state.region - 1].toUpperCase()}`;
    el('quest').textContent = state.quest.brief;
    el('quest-kind').textContent = `QUEST · ${state.quest.verb}`;
    el('clue').textContent = state.clueRead
      ? `TRUE CLUE ✓ — ${state.quest.item} waits in REGION ${state.quest.region} (${REGION_NAMES[state.quest.region - 1]}).`
      : 'TRUE CLUE — unread. Find the stone tablet (?) in Region 3.';
    el('gear').textContent = state.gear.length
      ? state.gear.map((g) => `${GEAR[g].name} — ${GEAR[g].use}`).join('  ·  ')
      : 'GEAR — none yet. Rope (r) · Lantern (l) · Crampons (c) · Amulet (a) · Pickaxe (p).';
    el('hp').textContent = `HP ${Math.max(0, state.hp)}/${state.hpMax} ${bar(Math.max(0, state.hp), state.hpMax)}`;
    el('st').textContent = `STAMINA ${state.stamina}/${state.staminaMax} ${bar(state.stamina, state.staminaMax)}`;
    el('inv').textContent = `HERBS ${state.herbs} (E to eat) · OBJECTIVE ${state.objectiveDone ? '✓ DONE — return to Base Camp!' : '… not yet'}`;
    el('regmap').textContent = regionMap(state);
    el('story').textContent = `“${state.story}”`;
    el('log').innerHTML = state.log.slice(0, 4).map((m) => `<div>${m.replace(/</g, '&lt;')}</div>`).join('');
    const enc = state.encounter;
    const encEl = el('encounter');
    if (enc) {
      const e = enc.enemy;
      const name = e.great ? 'THE GREAT BEAST' : e.kind === 'B' ? 'MOUNTAIN BEAST' : e.kind === 'w' ? 'WOLF' : 'GOAT';
      encEl.style.display = 'block';
      encEl.innerHTML = `<b>⚔ ENCOUNTER — ${name} (HP ${e.hp}) blocks your path!</b><br>` +
        `<span class="choice">[F] FIGHT</span> — your attack ${4 + (state.gear.includes('p') ? 2 : 0) + (e.great && state.gear.includes('a') ? 3 : 0)} dmg, it hits back ${e.kind === 'B' ? 4 : 3} &nbsp;` +
        `<span class="choice">[S] SNEAK</span> — ${Math.round((0.6 + (state.gear.includes('a') ? 0.25 : 0)) * 100)}% silent, fail = 4 dmg &nbsp;` +
        `<span class="choice">[R] RETREAT</span> — give ground, Stamina -5`;
    } else encEl.style.display = 'none';
    const over = el('over');
    if (state.screen === 'over') {
      over.style.display = 'flex';
      el('over-title').textContent = state.outcome === 'win' ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU';
      el('over-title').className = state.outcome === 'win' ? 'win' : 'dead';
      el('over-outcome').textContent = state.outcome === 'win'
        ? `QUEST COMPLETE — ${state.quest.verb} done in ${state.turn} turns. You reached Base Camp alive with ${state.quest.item}.`
        : `QUEST FAILED — ${state.quest.verb} undone. You died: ${state.cause}, on turn ${state.turn}, in Region ${state.region} (${REGION_NAMES[state.region - 1]}).`;
      el('over-stats').textContent = `Seed ${state.seed} · Quest: ${state.quest.brief} · Regions visited ${state.visited.size}/9 · Gear found: ${state.picked.join(', ') || 'none'} · ${state.mountainChanged ? 'The pass changed behind you (rockfall).' : 'The pass never got the chance to change.'}`;
    } else over.style.display = 'none';
    el('title').style.display = state.screen === 'title' ? 'flex' : 'none';
    el('changed').textContent = state.mountainChanged
      ? '⚠ THE PASS HAS CHANGED — rockfall sealed the old way (X); a new crack opened below. Your footprints (,) mark where you have been.'
      : 'The pass is as you left it… for now. Bring the quest home and watch it change.';
  }

  return { draw };
}
