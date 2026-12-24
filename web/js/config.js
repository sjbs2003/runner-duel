// All tuning numbers in one place (like a Kotlin `object Config`).
export const LANES = 3;
export const LANE_WIDTH = 2.3;        // metres

export const START_SPEED = 7.7;         // metres per second, a brisk human run
export const MAX_SPEED = 11;
export const SPEED_PER_METRE = 0.00165; // how quickly the run gets faster

// Speed bar: one stage for each vehicle you evade.
export const THREAT_SECONDS = 0.5;    // you must still be in the lane this close to impact to score
export const BOOST_STAGES = 7;
export const SPEED_PER_STAGE = 0.22;
// A full bar earns one super jump. Keep top speed + boost under the server's limit of 28.
export const SUPER_JUMP_VELOCITY = 14;
export const SUPER_CLEARANCE = 1.4;   // above this height a super jump passes over all but buses and trucks
export const SUPER_REACH_SECONDS = 0.65; // swiping up this close to a car or barrier uses the super jump

// Pads: a glowing pad in one lane, halfway between two rows. Green is a burst of speed, red slows you.
export const PAD_CHANCE = 0.064;      // chance that the gap after a plain row holds a pad
export const PAD_CHANCE_BEFORE_OBSTACLE = 0.2; // ...and before a bush, barrier, bus or truck
export const PAD_RED_SHARE = 0.41;   // chance a pad is red, before the rule that holds greens back during a boost thins them out: ends up about 10% more red than green
export const PAD_BOOST = 0.2;         // a green pad: 20% faster...
export const PAD_SLOW = 0.4;          // a red pad: 40% slower...
export const PAD_SECONDS = 3;         // ...for this long. Pads stack, each with its own timer.
export const PAD_PAIR_METRES = 26;    // a second green may come this soon after one (back to back, two stacked), but never a third
export const PAD_BOOST_METRES = 150;  // a green pad lasts this far (not this long), so it stays with you for a good stretch
export const PAD_RECOVER_SECONDS = 1.5; // after a red pad's time is up, speed climbs back to normal over this long, not all at once
export const PAD_MAX_FACTOR = 1.8;    // but never faster than this times normal: (11 + 1.54) * 1.8 = 22.6, under the server's 28
export const PAD_VEHICLE_SHARE = 0.3;  // of pads, this share sit in the lane of a car that is coming, so you must move over
export const PAD_OBSTACLE_SHARE = 0.7; // of the rest, this share sit in front of a bush, barrier, bus or truck, when there is one

// Gems (GameHawk diamonds): rare, and each one sits at an obstacle, so you have to do something to get it:
//   car      just in front of a parked car, so you grab it and swerve away at the last moment
//   barrier  under a barrier: slide to get it
//   bush     above a bush: jump over the bush to get it
//   sky      way up above an obstacle: only a super jump reaches it
export const GEM_GAP_MIN = 400;       // metres between one gem and the next: not less than this...
export const GEM_FIRST_MIN = 200;     // the first gem of a run comes sooner: between these two distances
export const GEM_FIRST_MAX = 300;
export const GEM_GAP_MAX = 500;       // ...and aimed at no more than this (a gem waits for the next obstacle to sit by)
export const GEM_SKY_SHARE = 0.15;    // of gems, this share are the high, super-jump ones
export const GEM_BEFORE_CAR = 2.3;    // metres in front of a parked car's nose (a bit of room to grab it, then swerve)
export const GEM_REACH = 1.3;        // a gem is yours if you do the right thing anywhere within this far of it, not only at the exact spot
export const GEM_BUSH_HEIGHT = 0.45;  // a bush gem needs you off the ground this much (a late jump that clips the bush still counts)
export const GEM_LOW_HEIGHT = 1.6;    // a car gem is for running by, not for jumping high over
export const GEM_CATCH_CAR = 0.75;   // a gem in front of a parked car is grabbed from much wider: you are swerving round it, mid lane change
export const GEM_CATCH = 0.45;        // how far off its lane you can be and still get it (a lane is 1)
export const GEM_SKY_HEIGHT = 2.0;    // a sky gem needs you higher than this (a normal jump peaks near 1.5, a super jump near 3.3)

// How busy the road is, as chances per row.
export const VEHICLE_CHANCE = 0.78;  // a row has a vehicle
export const ONCOMING_SHARE = 0.65;  // ...and it is driving towards you, not parked
export const EXTRA_CHANCE = 0.5;     // a bush or barrier as well

// Cars seen before the next bus or truck, as [fewest, most].
export const CARS_BEFORE = { bus: [4, 7], truck: [7, 11] };

export const LANE_CHANGE_SPEED = 11;  // lanes per second
export const JUMP_VELOCITY = 9.45;
export const GRAVITY = 30;
export const FAST_FALL_VELOCITY = -16;
export const SLIDE_SECONDS = 0.6;
export const BUFFER_SECONDS = 0.15;   // a jump pressed just before landing still counts

export const FIRST_ROW_AT = 30;       // metres of free running at the start
export const ROW_GAP = 13;
export const TRAFFIC_SPEED = 1.7;     // oncoming speed, as a multiple of yours

export const BUSH_GRACE_SECONDS = 0.1; // touch a bush on the ground and you still have this long to jump (a phone's tap is never exact)
export const TANGLE_METRES = 16;      // jump too late (or too early) at a bush and you get tangled in it for this far
export const TANGLE_SLOW = 0.3;       // ...and run 30% slower, stumbling, instead of crashing
export const TANGLE_EASE_METRES = 4;  // the slowdown eases off over the last stretch
export const JUMP_CLEARANCE = 0.8;    // be higher than this to clear a plant
// Half the length of each obstacle: how close (metres) counts as touching.
export const HALF_LENGTH = { plant: 0.75, barrier: 0.4, car: 1.8, bus: 3.5, truck: 3.2 };
