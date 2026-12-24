// The game rules. No graphics and no browser APIs here, so it is easy to test.
import * as C from './config.js';
import { rowsBetween, gapTo, halfLength, isBig, padsBetween, gemsBetween } from './track.js';

export function createRun(seed) {
  return { seed, distance: 0, lane: 1, x: 1, y: 0, vy: 0, slideLeft: 0, jumpBuffer: 0, alive: true,
    stage: 0, superReady: false, superJumping: false, wasUnder: false,
    effects: [], air: 1, snagged: new Set(), grace: null, padsTaken: new Set(), gems: 0, gemsTaken: new Set(),
    threats: new Set() };
}

export function act(run, action) {
  if (!run.alive) return;
  if (action === 'left') run.lane = Math.max(0, run.lane - 1);
  if (action === 'right') run.lane = Math.min(C.LANES - 1, run.lane + 1);
  if (action === 'jump' && !underBigVehicle(run)) { // no room to stand up under there
    if (run.superReady && needsSuperJump(run)) superJump(run);
    else if (run.y === 0) jump(run);
    else run.jumpBuffer = C.BUFFER_SECONDS;
  }
  if (action === 'super' && run.superReady && !underBigVehicle(run)) superJump(run);
  if (action === 'slide') {
    if (run.y > 0) run.vy = C.FAST_FALL_VELOCITY * run.air; // drop out of a jump
    // A red pad slows you down, so the slide lasts longer: it still covers the same stretch of road.
    run.slideLeft = C.SLIDE_SECONDS / Math.min(1, padFactor(run));
    run.jumpBuffer = 0;
  }
}

function jump(run) {
  // Slowed by a red pad, a jump goes just as high but takes proportionally longer, so it carries you the
  // same distance along the road and still gets you over a bush. (Slower, so a lower launch and gentler gravity.)
  run.air = Math.min(1, padFactor(run));
  run.vy = C.JUMP_VELOCITY * run.air;
  run.slideLeft = 0;
  run.jumpBuffer = 0;
}

function superJump(run) {
  jump(run);
  run.vy = C.SUPER_JUMP_VELOCITY * run.air;
  run.superJumping = true;
  run.superReady = false;
  run.stage = 0; // the bar, and its extra speed, start again
}

// Is the next thing in your lane, close ahead, a car or a barrier? A bush only needs
// a normal jump, and nothing gets you over a bus or truck, so those keep the super jump.
function needsSuperJump(run) {
  const reach = currentSpeed(run) * C.SUPER_REACH_SECONDS;
  let nearest = null, nearestAway = Infinity;
  for (const row of rowsBetween(run.seed, run.distance - 3, run.distance + reach + 4)) {
    for (const o of row.obstacles) {
      if (o.lane !== run.lane) continue;
      const gap = gapTo(row, o.type, run.distance);
      const away = (gap - halfLength(o)) / closingOf(o); // how far you must run to touch it
      if (gap > -halfLength(o) && away < nearestAway) { nearest = o; nearestAway = away; }
    }
  }
  return !!nearest && nearestAway <= reach && !isBig(nearest) && nearest.type !== 'plant';
}

export function speedAt(distance) {
  return Math.min(C.MAX_SPEED, C.START_SPEED + distance * C.SPEED_PER_METRE);
}

// Every pad you run over adds its own effect for a few seconds, and they stack: two green pads
// back to back make you 1.2 x 1.2 = 44% faster. Red pads slow you by 40%. The total is capped
// so it never goes past what the server will accept as a believable speed.
// A red pad holds you at 40% slower, then the effect fades: over its last PAD_RECOVER_SECONDS your
// speed eases back up to normal, so it does not jump. (A green pad just ends.)
const effectFactor = e => {
  if (e.kind === 'tangle') return 1 - C.TANGLE_SLOW * tangleOf(e);
  if (e.kind !== 'slow') return 1 + C.PAD_BOOST;
  const t = Math.min(1, e.left / C.PAD_RECOVER_SECONDS);   // 1 while held, then 1 down to 0
  return 1 - C.PAD_SLOW * t * t * (3 - 2 * t);              // smooth, no sudden change at either end
};
// How tangled you are, 1 down to 0: held while the stumble lasts, then easing off over its last few metres.
const tangleOf = e => {
  const t = Math.min(1, e.left / C.TANGLE_EASE_METRES);
  return t * t * (3 - 2 * t);
};
export const tangleAmount = run => run.effects.reduce((most, e) => (e.kind === 'tangle' ? Math.max(most, tangleOf(e)) : most), 0);
export const padFactor = run => {
  let factor = 1;
  for (const e of run.effects) factor *= effectFactor(e);
  return Math.min(factor, C.PAD_MAX_FACTOR);
};
export const currentSpeed = run =>
  (speedAt(run.distance) + run.stage * C.SPEED_PER_STAGE) * padFactor(run);

// Run through a gem, close to its lane, and it is yours. Most are low (run, slide or swerve to get them);
// a bush gem needs a jump over the bush, and a sky gem needs a super jump. It does not have to be at the exact
// spot: do the right thing anywhere within GEM_REACH of it (a late jump, a slide that starts a touch early).
function takeGems(run) {
  for (const gem of gemsBetween(run.seed, run.distance - C.GEM_REACH, run.distance + C.GEM_REACH)) {
    const key = `${gem.index}:${gem.k}`;
    if (run.gemsTaken.has(key)) continue;
    const height = gem.type === 'sky' ? run.y > C.GEM_SKY_HEIGHT : gem.type === 'bush' ? run.y > C.GEM_BUSH_HEIGHT :
      gem.type === 'barrier' ? isSliding(run) : run.y < C.GEM_LOW_HEIGHT;
    if (height && Math.abs(run.x - gem.lane) < (gem.type === 'car' ? C.GEM_CATCH_CAR : C.GEM_CATCH)) {
      run.gemsTaken.add(key);
      run.gems++;
    }
  }
}

// Running over a pad in your lane, on the ground, starts its effect.
function takePads(run, before) {
  const lane = Math.round(run.x);
  for (const pad of padsBetween(run.seed, before, run.distance)) {
    if (pad.lane === lane && pad.distance > before && run.y < C.JUMP_CLEARANCE && !run.padsTaken.has(pad.index)) {
      run.padsTaken.add(pad.index);
      run.effects.push({ kind: pad.kind, left: pad.kind === 'slow' ? C.PAD_SECONDS + C.PAD_RECOVER_SECONDS : C.PAD_BOOST_METRES });
    }
  }
}

/** Advances the run by dt seconds. */
export function step(run, dt) {
  if (!run.alive) return;
  const before = run.distance;
  run.distance += currentSpeed(run) * dt;

  const move = C.LANE_CHANGE_SPEED * dt;
  run.x += Math.max(-move, Math.min(move, run.lane - run.x));

  // Never come down on top of a car or barrier you are still passing over.
  const hovering = run.superJumping && run.vy < 0 && run.y < C.SUPER_CLEARANCE + 0.3 &&
    touching(run).some(o => !isBig(o));
  if (hovering) run.vy = 0;
  else if (run.y > 0 || run.vy > 0) {
    run.vy -= C.GRAVITY * run.air * run.air * dt;
    run.y = Math.max(0, run.y + run.vy * dt);
    if (run.y === 0) {
      run.vy = 0;
      run.superJumping = false;
      if (run.jumpBuffer > 0) jump(run);
    }
  }
  run.slideLeft = Math.max(0, run.slideLeft - dt);
  // A slide that got you under a bus or truck lasts until you are out the other side.
  if (isSliding(run) || (run.slideLeft === 0 && run.wasUnder)) {
    run.wasUnder = underBigVehicle(run);
    if (run.wasUnder) run.slideLeft = Math.max(run.slideLeft, dt * 2);
  } else {
    run.wasUnder = false;
  }
  run.jumpBuffer = Math.max(0, run.jumpBuffer - dt);

  for (let i = run.effects.length - 1; i >= 0; i--) {
    // A red pad counts seconds; a green pad counts metres run, so a boost lasts the same stretch of road.
    if ((run.effects[i].left -= run.effects[i].kind === 'slow' ? dt : run.distance - before) <= 0) run.effects.splice(i, 1);
  }
  snagOnBush(run, dt);
  if (hitsSomething(run)) run.alive = false;
  else {
    takePads(run, before);
    takeGems(run);
    noteThreats(run);
    fillBar(run, before);
  }
}

const closingOf = o => (o.type === 'car' ? 1 + C.TRAFFIC_SPEED : 1);

// Remember the oncoming vehicles heading for you in your lane. Parked ones do not count.
function noteThreats(run) {
  const reach = currentSpeed(run) * C.THREAT_SECONDS;
  for (const row of rowsBetween(run.seed, run.distance - 3, run.distance + reach + 4)) {
    for (const o of row.obstacles) {
      const gap = gapTo(row, o.type, run.distance);
      const away = (gap - halfLength(o)) / closingOf(o);
      if (o.type === 'car' && o.lane === run.lane && gap > 0 && away <= reach) run.threats.add(`${row.index}:${o.lane}`);
    }
  }
}

// One stage for each of those you get past: by changing lane, sliding under or jumping over.
function fillBar(run, before) {
  for (const row of rowsBetween(run.seed, run.distance - 6, run.distance)) {
    for (const o of row.obstacles) {
      const passedAt = row.distance + halfLength(o) / closingOf(o);
      const evaded = before < passedAt && run.distance >= passedAt && run.threats.delete(`${row.index}:${o.lane}`);
      if (evaded && !run.superJumping && run.stage < C.BOOST_STAGES) {
        run.stage++;
        if (run.stage === C.BOOST_STAGES) run.superReady = true;
      }
    }
  }
}

export const isSliding = run => run.slideLeft > 0 && run.y === 0;

// Jump at a bush too late (or come down on it) and you are not clear of it, but you are not crashed either:
// you get tangled, stumble along slower for a while, and carry on. Only not jumping at all is a crash.
function snagOnBush(run, dt) {
  // Run into a barrier without sliding under it and you bump it: no crash, but you stumble and slow down.
  if (!isSliding(run)) {
    for (const o of touching(run)) if (o.type === 'barrier' && !run.snagged.has(o.key)) { run.snagged.add(o.key); tangleUp(run); }
  }
  const bushes = touching(run).filter(o => o.type === 'plant' && !run.snagged.has(o.key));
  if (run.y === 0) {   // still on the ground in a bush: a moment to jump before it counts as a crash
    const o = bushes[0];
    if (!o) run.grace = null;
    else if (run.grace?.key !== o.key) run.grace = { key: o.key, left: C.BUSH_GRACE_SECONDS };
    else run.grace.left -= dt;
    return;
  }
  if (run.y > C.JUMP_CLEARANCE) return;
  for (const o of bushes) {
    run.snagged.add(o.key);
    tangleUp(run);
  }
}

function tangleUp(run) {
  const tangle = run.effects.find(e => e.kind === 'tangle');
  if (tangle) tangle.left = C.TANGLE_METRES;
  else run.effects.push({ kind: 'tangle', left: C.TANGLE_METRES });
}

const clears = {
  plant: (run, o) => run.y > C.JUMP_CLEARANCE || run.snagged.has(o.key) || (run.grace?.key === o.key && run.grace.left > 0),
  barrier: (run, o) => isSliding(run) || run.snagged.has(o.key),
  parked: () => false,
  car: () => false,
};

// Obstacles in your lane that you are level with right now.
function touching(run) {
  const lane = Math.round(run.x);
  return rowsBetween(run.seed, run.distance - 5, run.distance + 5).flatMap(row =>
    row.obstacles
      .filter(o => o.lane === lane && Math.abs(gapTo(row, o.type, run.distance)) < halfLength(o))
      .map(o => ({ ...o, key: `${row.index}:${o.lane}` })));
}

const underBigVehicle = run => run.y === 0 && touching(run).some(isBig);

function hitsSomething(run) {
  const flying = run.superJumping && run.y > C.SUPER_CLEARANCE;
  return touching(run).some(o => isBig(o) ? !isSliding(run) : !flying && !clears[o.type](run, o));
}
