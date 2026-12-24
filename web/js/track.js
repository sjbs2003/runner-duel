// The track is a pure function of (seed, row number): same seed, same track.
// In multiplayer the server only has to send the seed to both players.
import * as C from './config.js';

// plant: jump over. barrier: slide under. parked, car (oncoming): go around.
// A row has at most one vehicle, so two never arrive side by side.
const SOLID = ['parked', 'car'];

// A small seeded random generator (mulberry32). Math.random() cannot be seeded.
function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const isVehicle = o => SOLID.includes(o.type);
export const isBig = o => o.body === 'bus' || o.body === 'truck';

// Buses and trucks depend on how many cars came before, so rows are built in order and kept.
const tracks = new Map();

function newTrack(seed) {
  const random = randomFrom((seed ^ 0x5F3759DF) >>> 0);
  const countFor = big => {
    const [min, max] = C.CARS_BEFORE[big];
    return min + Math.floor(random() * (max - min + 1));
  };
  return { rows: [], next: 'bus', carsLeft: countFor('bus'), countFor };
}

function addRow(seed, track) {
  const index = track.rows.length;
  const random = randomFrom((seed + Math.imul(index + 1, 0x9E3779B1)) >>> 0);
  const back = n => track.rows[index - n]?.obstacles ?? [];

  // Lanes behind a bus or truck stay empty, so you have room when you come out.
  const behindBig = back(1).filter(isBig).map(o => o.lane);
  // Nothing that stands still may be where an oncoming vehicle has yet to drive through.
  const driven = [1, 2, 3, 4].flatMap(back).filter(o => o.type === 'car').map(o => o.lane);
  const open = [...Array(C.LANES).keys()].filter(lane => !behindBig.includes(lane));
  const clear = open.filter(lane => !driven.includes(lane));
  const pick = lanes => lanes[Math.floor(random() * lanes.length)];

  const obstacles = [];
  if (random() < C.VEHICLE_CHANCE) {
    const oncoming = random() < C.ONCOMING_SHARE || !clear.length;
    obstacles.push({ lane: pick(oncoming ? open : clear), type: oncoming ? 'car' : 'parked' });
  }
  const free = clear.filter(lane => lane !== obstacles[0]?.lane);
  if (free.length && random() < C.EXTRA_CHANCE) {
    obstacles.push({ lane: pick(free), type: random() < 0.6 ? 'plant' : 'barrier' });
  }
  for (const vehicle of obstacles.filter(isVehicle)) {
    if (track.carsLeft > 0) {
      vehicle.body = 'car';
      track.carsLeft--;
    } else {
      vehicle.body = track.next;
      track.next = track.next === 'bus' ? 'truck' : 'bus';
      track.carsLeft = track.countFor(track.next);
    }
  }
  track.rows.push({ index, distance: C.FIRST_ROW_AT + index * C.ROW_GAP, obstacles });
}

export function rowAt(seed, index) {
  if (!tracks.has(seed)) tracks.set(seed, newTrack(seed));
  const track = tracks.get(seed);
  while (track.rows.length <= index) addRow(seed, track);
  return track.rows[index];
}

// Things you have to jump over or slide under, as opposed to cars you have to steer around.
const afterPad = o => o.type === 'plant' || o.type === 'barrier' || (o.type === 'parked' && isBig(o));

/**
 * The pad in the gap after row `index`, or null: { index, lane, kind: 'boost' | 'slow', distance }.
 * Pads use their own random numbers and only look at the next row, so they never change where
 * any obstacle is. Same seed, same pads, for both players.
 *
 * What waits after a pad is random: sometimes a bush, barrier, bus or truck in the pad's lane
 * (jump or slide), sometimes a car coming down the pad's lane (move over, even halfway through
 * the boost), and sometimes nothing in its lane at all.
 */
function rawPadAt(seed, index) {
  const random = randomFrom(((seed ^ 0x7AD5EED) + Math.imul(index + 1, 0x85EBCA6B)) >>> 0);
  const next = rowAt(seed, index + 1).obstacles;
  const gifts = next.filter(afterPad).map(o => o.lane);
  const cars = next.filter(o => isVehicle(o) && !afterPad(o)).map(o => o.lane);
  if (random() >= (gifts.length ? C.PAD_CHANCE_BEFORE_OBSTACLE : C.PAD_CHANCE)) return null;
  const kind = random() < C.PAD_RED_SHARE ? 'slow' : 'boost';
  const roll = random();
  const giftEdge = C.PAD_VEHICLE_SHARE + C.PAD_OBSTACLE_SHARE * (1 - C.PAD_VEHICLE_SHARE);
  const lanes = [...Array(C.LANES).keys()];
  const away = lanes.filter(lane => !next.some(o => o.lane === lane));
  const choices =
    cars.length && roll < C.PAD_VEHICLE_SHARE ? cars :
    gifts.length && roll >= C.PAD_VEHICLE_SHARE && roll < giftEdge ? gifts :
    away.length ? away : lanes;
  const lane = choices[Math.floor(random() * choices.length)];
  return { index, lane, kind, distance: C.FIRST_ROW_AT + index * C.ROW_GAP + C.ROW_GAP / 2 };
}

// Where a gem can go: by a parked car, a barrier or a bush (never a bus or truck, or a car that drives at you).
const gemSpot = o => o.type === 'plant' || o.type === 'barrier' || (o.type === 'parked' && !isBig(o));

/**
 * The gem for the obstacles in the row after gap `index`: an array holding one { index, k, lane, distance, type },
 * or empty. Like pads, gems depend only on the seed, so both players see the same ones.
 * type is 'car' (in front of a parked car), 'barrier' (under it), 'bush' (above it) or 'sky' (way above one).
 */
function rawGemAt(seed, index) {
  const random = randomFrom(((seed ^ 0x6E3B1D) + Math.imul(index + 1, 0xC2B2AE35)) >>> 0);
  const row = rowAt(seed, index + 1);
  const spots = row.obstacles.filter(gemSpot);
  if (!spots.length) return [];
  random();
  const o = spots[Math.floor(random() * spots.length)];
  const type = random() < C.GEM_SKY_SHARE ? 'sky' : o.type === 'parked' ? 'car' : o.type === 'barrier' ? 'barrier' : 'bush';
  const distance = type === 'car' ? row.distance - halfLength(o) - C.GEM_BEFORE_CAR : row.distance;
  return [{ index, k: 0, lane: o.lane, distance, type }];
}

// Gems are worked out in order, once per seed, because each depends on where the last one was. One comes every
// 400 to 500 metres or so (a different distance each time). Only some rows have something to put a gem by,
// so the gem goes to the row nearest its due spot that does. So never two close together, never a long dry stretch,
// and the first comes sooner (200 to 300 m).
const gemTracks = new Map();
const SPREAD = 3;                                        // rows either side of the due spot that a gem may move to
const waitRows = (seed, index, min, max) => {            // how many rows to wait, picked at random between two
  const random = randomFrom(((seed ^ 0x51F15E) + Math.imul(index + 7, 0x9E3779B1)) >>> 0);
  return min + Math.floor(random() * (Math.max(min, max) - min + 1));
};
const gapRows = (seed, index) =>                         // rows to wait after the gem at `index`
  waitRows(seed, index, Math.ceil(C.GEM_GAP_MIN / C.ROW_GAP), Math.floor(C.GEM_GAP_MAX / C.ROW_GAP));
const firstRows = seed =>                                // rows before the first gem
  waitRows(seed, -1, Math.ceil((C.GEM_FIRST_MIN - C.FIRST_ROW_AT) / C.ROW_GAP) + 2, Math.floor((C.GEM_FIRST_MAX - C.FIRST_ROW_AT) / C.ROW_GAP) - 3);

/** The row nearest `due` (looking a few rows either side first, then further on) that can hold a gem. */
function gemRowNear(seed, due, from) {
  for (const offset of [0, 1, -1, 2, -2, 3, -3]) {
    if (due + offset >= from && rawGemAt(seed, due + offset).length) return due + offset;
  }
  let i = due + SPREAD + 1;
  while (!rawGemAt(seed, i).length) i++;
  return i;
}

export function gemsAt(seed, index) {
  if (!gemTracks.has(seed)) gemTracks.set(seed, { gems: [], last: 0, due: firstRows(seed), pick: null });
  const track = gemTracks.get(seed);
  while (track.gems.length <= index) {
    const i = track.gems.length;
    if (track.pick === null && i >= track.last + track.due - SPREAD) track.pick = gemRowNear(seed, track.last + track.due, i);
    let gems = [];
    if (i === track.pick) {
      gems = rawGemAt(seed, i);
      track.last = i;
      track.due = gapRows(seed, i);
      track.pick = null;
    }
    track.gems.push(gems);
  }
  return track.gems[index];
}

/** Gems whose distance lies between two distances. */
export function gemsBetween(seed, from, to) {
  const first = Math.max(0, Math.floor((from - C.FIRST_ROW_AT - C.ROW_GAP) / C.ROW_GAP));
  const gems = [];
  for (let i = first; C.FIRST_ROW_AT + i * C.ROW_GAP + C.ROW_GAP - 8 <= to; i++) {   // margin: a gem can sit well in front of its row
    for (const gem of gemsAt(seed, i)) if (gem.distance >= from && gem.distance <= to) gems.push(gem);
  }
  return gems;
}

// Pads are worked out in order, once per seed, because a green pad depends on the ones before it: two greens
// may come back to back (and stack), but after that no other green until their boosts have run out.
const padTracks = new Map();

/** The pad in gap `index` (see rawPadAt for what a pad is), with that rule about green boosts applied. */
export function padAt(seed, index) {
  if (!padTracks.has(seed)) padTracks.set(seed, { pads: [], greens: [] });
  const track = padTracks.get(seed);
  while (track.pads.length <= index) {
    const raw = rawPadAt(seed, track.pads.length);
    if (raw?.kind === 'boost') {
      const running = track.greens.filter(d => raw.distance - d < C.PAD_BOOST_METRES);   // boosts still going
      const backToBack = running.length === 1 && raw.distance - running[0] <= C.PAD_PAIR_METRES;
      if (running.length && !backToBack) { track.pads.push(null); continue; }            // wait for the boost to end
      track.greens = [...running, raw.distance];
    }
    track.pads.push(raw);
  }
  return track.pads[index];
}

/** Pads whose distance lies between two distances. */
export function padsBetween(seed, from, to) {
  const first = Math.max(0, Math.floor((from - C.FIRST_ROW_AT - C.ROW_GAP / 2) / C.ROW_GAP));
  const pads = [];
  for (let i = first; C.FIRST_ROW_AT + i * C.ROW_GAP + C.ROW_GAP / 2 <= to; i++) {
    const pad = padAt(seed, i);
    if (pad && pad.distance >= from) pads.push(pad);
  }
  return pads;
}

/** How much room an obstacle takes: vehicles go by their body, others by type. */
export const halfLength = o => C.HALF_LENGTH[o.body ?? o.type];

/** Rows between two distances. */
export function rowsBetween(seed, from, to) {
  const first = Math.max(0, Math.ceil((from - C.FIRST_ROW_AT) / C.ROW_GAP));
  const rows = [];
  for (let i = first; C.FIRST_ROW_AT + i * C.ROW_GAP <= to; i++) rows.push(rowAt(seed, i));
  return rows;
}

/**
 * Metres between the runner and an obstacle. An oncoming car closes the gap
 * faster, and still depends only on how far you have run, so it stays fair.
 */
export function gapTo(row, type, distance) {
  const closing = type === 'car' ? 1 + C.TRAFFIC_SPEED : 1;
  return (row.distance - distance) * closing;
}
