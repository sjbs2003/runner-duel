// Entry point: connects input, rules, network and drawing.
import { createRun, act, step, isSliding, speedAt, padFactor } from './run.js';
import { BOOST_STAGES } from './config.js';
import { createView } from './view.js';
import { listen } from './input.js';
import { connect } from './net.js';
import { SUITS } from './models/runner.js';
import { loadQuality, saveQuality, createFrameGovernor } from './quality.js';

const STEP = 1 / 120;      // the rules always advance in equal slices, on any screen
const FALL_SECONDS = 0.45; // crash animation
const SEND_EVERY = 100;    // milliseconds between updates to the rival

const $ = id => document.getElementById(id);
const view = createView();
const segments = Array.from({ length: BOOST_STAGES }, () => $('bar').appendChild(document.createElement('i')));
let chosen = 'red';        // your pick; in a race the server has the final say
const wear = (mine, theirs = mine === 'red' ? 'blue' : 'red') => view.setSuits(SUITS[mine], SUITS[theirs]);
wear(chosen);

let run = createRun(1);
let state = 'ready';       // ready, waiting, countdown, running, crashing, over
let online = false;
let send = null;           // set once connected
let rival = null;          // the latest news about the other player
let result = null;         // the server's verdict
let countdownEnds = 0, last = 0, lastSent = 0, pending = 0, fallen = 0, lastDrawn = 0;
const governor = createFrameGovernor();   // 60 frames a second, or 40 on a phone that cannot keep up
let graphics = loadQuality();
view.setQuality(graphics);

function show({ title, message, menu = false, again = false, leave = false }) {
  $('title').textContent = title;
  $('message').textContent = message;
  $('menu').hidden = !menu;
  $('again').hidden = !again;
  $('leave').hidden = !leave;
  $('panel').hidden = false;
}

function menu(message = 'Swipe to move, jump and slide') {
  state = 'ready';
  online = false;
  rival = result = null;
  wear(chosen);
  show({ title: 'Runner Duel', message, menu: true });
}

function reset(seed) {
  run = createRun(seed);
  rival = result = null;
  pending = 0;
  fallen = 0;
}

function solo() {
  online = false;
  wear(chosen);
  reset(Math.floor(Math.random() * 1e9));
  state = 'running';
  $('panel').hidden = true;
}

const verdicts = { win: 'You win!', lose: 'You lose', draw: 'Draw' };

function showResult() {
  state = 'over';
  const ran = `You ran ${Math.floor(run.distance)} m and collected ${run.gems} ${run.gems === 1 ? 'gem' : 'gems'}`;
  if (!online) return show({ title: 'Crashed!', message: ran, menu: true });
  show({
    title: verdicts[result.outcome],
    message: result.reason === 'left' ? 'Your rival left the race.' : ran,
    again: result.reason !== 'left', leave: true,
  });
}

function onMessage(message) {
  if (message.type === 'waiting') {
    state = 'waiting';
    show(message.code
      ? { title: message.code, message: 'Tell your friend to enter this code and press Join.', leave: true }
      : { title: 'Waiting…', message: 'Waiting for the other player.', leave: true });
  } else if (message.type === 'start') {
    online = true;
    reset(message.seed);
    wear(message.suit, message.rivalSuit);
    state = 'countdown';
    countdownEnds = performance.now() + message.countdownMs;
    $('panel').hidden = true;
  } else if (message.type === 'rival') {
    rival = { ...message, at: performance.now(), shownX: rival?.shownX ?? 1, fallen: rival?.fallen ?? 0 };
  } else if (message.type === 'result') {
    result = message;
    if (state !== 'crashing') showResult();
  } else if (message.type === 'problem') {
    menu(message.text);
  }
}

async function goOnline(type, data) {
  try {
    send ??= await connect(onMessage, () => { send = null; if (online || state === 'waiting') menu('Connection lost.'); });
    send(type, { ...data, suit: chosen });
  } catch {
    menu('Cannot reach the game server.');
  }
}

const myState = () => ({ distance: run.distance, x: run.x, y: run.y, sliding: isSliding(run) });

// Smooths the rival between updates.
function rivalNow(now, elapsed) {
  if (!online || !rival) return null;
  if (rival.alive) {
    rival.shownDistance = rival.distance + speedAt(rival.distance) * Math.min((now - rival.at) / 1000, 0.3);
  } else {
    rival.shownDistance = rival.distance;
    rival.fallen = Math.min(1, rival.fallen + elapsed / FALL_SECONDS);
  }
  rival.shownX += (rival.x - rival.shownX) * Math.min(1, elapsed * 15);
  return { distance: rival.shownDistance, x: rival.shownX, y: rival.y, sliding: rival.sliding, fallen: rival.fallen };
}

function drawStats() {
  const racing = state === 'running';
  const change = Math.round((padFactor(run) - 1) * 100);
  const effect = change > 0 ? ` ⚡ +${change}%` : change < 0 ? ` 🐌 ${change}%` : '';
  $('score').textContent = `${Math.floor(run.distance)} m${effect}`;
  $('gem-count').textContent = run.gems;
  segments.forEach((segment, i) => segment.classList.toggle('on', i < run.stage));
  $('power').textContent = run.superReady ? 'Ready!' : `${run.stage}/${BOOST_STAGES}`;
  $('super').hidden = !(racing && run.superReady);
}

// Called before every screen refresh (like Android's Choreographer).
function frame(now) {
  const elapsed = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (state === 'countdown' && now >= countdownEnds) state = 'running';
  if (state === 'running') {
    pending += elapsed;
    while (pending >= STEP) { step(run, STEP); pending -= STEP; }
    if (!run.alive) {
      state = 'crashing';
      if (online) send?.('crash', myState());
    } else if (online && now - lastSent > SEND_EVERY) {
      lastSent = now;
      send?.('state', myState());
    }
    // The race can be decided while you are still running.
    if (online && result && run.alive) showResult();
  } else if (state === 'crashing') {
    fallen = Math.min(1, fallen + elapsed / FALL_SECONDS);
    if (fallen === 1) {
      if (!online || result) showResult();
      else { state = 'over'; show({ title: 'Crashed!', message: 'Waiting for your rival to finish…', leave: true }); }
    }
  }

  $('count').textContent = state === 'countdown' ? Math.ceil((countdownEnds - now) / 1000) : '';
  const other = rivalNow(now, elapsed);
  drawStats();
  $('rival').textContent = other ? `Rival ${Math.floor(other.distance)} m` : '';
  if (governor.shouldDraw(now, graphics)) {   // the rules ran above either way; only the picture is skipped
    governor.note(now - lastDrawn);
    lastDrawn = now;
    $('fps-note').hidden = !governor.slow;
    view.draw(run, fallen, other);
  }
  requestAnimationFrame(frame);
}

for (const button of document.querySelectorAll('[data-suit]')) {
  button.addEventListener('click', () => {
    chosen = button.dataset.suit;
    wear(chosen);
    document.querySelectorAll('[data-suit]').forEach(b => b.classList.toggle('chosen', b === button));
    button.blur();
  });
}
const showGraphics = () => {
  document.querySelectorAll('[data-quality]').forEach(b => b.classList.toggle('chosen', b.dataset.quality === graphics));
};
for (const button of document.querySelectorAll('[data-quality]')) {
  button.addEventListener('click', () => {
    graphics = button.dataset.quality;
    saveQuality(graphics);
    view.setQuality(graphics);
    showGraphics();
    button.blur();
  });
}
showGraphics();
$('solo').addEventListener('click', solo);
$('create').addEventListener('click', () => goOnline('create'));
$('join').addEventListener('click', () => goOnline('join', { code: $('code-input').value.trim() }));
$('quick').addEventListener('click', () => goOnline('quick'));
$('again').addEventListener('click', () => { $('again').hidden = true; goOnline('rematch'); });
$('leave').addEventListener('click', () => { send?.('leave'); menu(); });
const perform = action => { if (state === 'running') act(run, action); };
listen(perform);
$('super').addEventListener('pointerdown', () => perform('super'));
menu();
requestAnimationFrame(frame);
