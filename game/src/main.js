// Boot: title screen, then keyboard turns; ?shot=cover|pass|clue|end stages
// a real scene instead of the loop and sets window.__shotReady for capture.
import { createWorld, move, rest, eatHerb, resolveEncounter } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const state = createWorld(seed);
const renderer = createRenderer();
const status = document.getElementById('status');

function announce(msg) { status.textContent = msg; }

function runShot(name) {
  stageShot(name, state);
  renderer.draw(state);
  requestAnimationFrame(() => {
    renderer.draw(state);
    window.__shotReady = true;
  });
}

function runGame() {
  createInput((action) => {
    if (action.type === 'enter') {
      if (state.screen === 'title') { state.screen = 'play'; announce('Playing. One key, one turn.'); }
      else if (state.screen === 'over') { location.reload(); }
      renderer.draw(state);
      return;
    }
    if (state.screen === 'title' || state.screen === 'over') return;
    if (state.encounter) {
      if (action.type === 'f' || action.type === 's' || action.type === 'r') resolveEncounter(state, action.type);
      renderer.draw(state);
      return;
    }
    if (action.type === 'move') move(state, action.dx, action.dy);
    else if (action.type === '.') rest(state);
    else if (action.type === 'e') eatHerb(state);
    renderer.draw(state);
    if (state.screen === 'over') announce(state.outcome === 'win' ? 'Quest complete.' : 'You died. The run ends.');
  });
  announce('When the Mountain Calls. Press Enter to begin the climb.');
  renderer.draw(state);
}

if (shot) runShot(shot);
else runGame();
