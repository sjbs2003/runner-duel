// A stylised human runner: hoodie, backpack, trousers and sneakers,
// with jointed arms and legs. The runner faces away from the camera (-z).
import { material, box, ball, capsule, cylinder, lathe, group } from './shapes.js';

export const SUITS = { red: 0xd62f3a, blue: 0x2563d9 };

// A tapered limb segment hanging down from its joint.
function segment(mat, top, middle, bottom, length) {
  return lathe([[0, -length - bottom * 0.6], [bottom, -length], [middle, -length * 0.55],
    [top, -length * 0.12], [top * 0.8, top * 0.35], [0, top * 0.6]], mat, 0, 0, 0);
}

// Upper and lower segments joined like a shoulder+elbow or hip+knee.
function limb({ upper, lower, end, widths, length, x, y, joins }) {
  const [a, b, c] = widths;
  const bend = group(segment(lower, b, b * 0.95, c, length), end);
  if (joins) bend.add(ball(b * 1.04, joins.elbow, 0, 0, 0));          // elbow or knee: closes the gap when it bends
  bend.position.y = -length;
  const joint = group(segment(upper, a, a * 0.92, b, length), bend);
  if (joins?.shoulder) joint.add(ball(a * 1.02, joins.shoulder, 0, 0, 0));      // shoulder or hip: the limb grows out of the body

  joint.position.set(x, y, 0);
  return { joint, bend };
}

// A proper trainer: dark outsole, white midsole, coloured upper, white toe cap, laces, side stripe and heel.
function sneaker(accent) {
  const white = material(0xf5f5f5, 0.5), dark = material(0x23252e, 0.8), upperMat = material(accent, 0.6);
  const flat = (r, len, mat, sx, sz, y, z) => {
    const m = capsule(r, len, mat, 0, y, z);
    m.rotation.x = Math.PI / 2;
    m.scale.set(sx, 1, sz);
    return m;
  };
  const upper = ball(0.085, upperMat, 0, -0.445, -0.045);
  upper.scale.set(1, 0.8, 1.3);
  const toe = ball(0.07, white, 0, -0.47, -0.175);
  toe.scale.set(1.02, 0.65, 1);
  const heel = ball(0.047, dark, 0, -0.475, 0.07);
  heel.scale.set(1.1, 0.9, 0.9);
  const collar = cylinder(0.072, 0.04, dark, 0, -0.405, 0);
  const laces = box(0.06, 0.014, 0.12, white, 0, -0.4, -0.1);
  laces.rotation.x = -0.45;
  const stripes = [-0.083, 0.083].map(x => {
    const stripe = box(0.012, 0.035, 0.13, white, x, -0.45, -0.04);
    stripe.rotation.x = 0.25;
    return stripe;
  });
  return group(
    flat(0.088, 0.17, dark, 1.1, 0.28, -0.515, -0.07),    // outsole
    flat(0.088, 0.17, white, 1.08, 0.4, -0.49, -0.07),    // midsole
    upper, toe, heel, collar, laces, ...stripes);
}

// A fist: a wrist coming out of the sleeve, a palm, a row of fingers and a thumb on the inside.
function hand(skin, cuff, side) {
  const wrist = cylinder(0.036, 0.1, skin, 0, -0.35, 0);
  const palm = ball(0.058, skin, 0, -0.4, -0.005);
  palm.scale.set(0.95, 1.05, 1.15);
  const fingers = capsule(0.026, 0.06, skin, 0, -0.43, -0.035);
  fingers.rotation.z = Math.PI / 2;
  fingers.scale.set(1, 1, 0.95);
  const thumb = capsule(0.02, 0.035, skin, side * 0.05, -0.395, -0.03);
  thumb.rotation.x = Math.PI / 2.4;
  const sleeveEnd = cylinder(0.056, 0.05, cuff, 0, -0.32, 0);
  return group(wrist, palm, fingers, thumb, sleeveEnd);
}

export function createRunner(color) {
  const hoodie = material(color, 0.9), trousers = material(0x2c3348, 0.85);
  const skin = material(0xc68a62, 0.65), hair = material(0x2a1a12, 0.55);
  const trim = material(0x1c1f2b, 0.7);

  const cuff = material(0x1c1f2b, 0.8);
  const legs = [-0.13, 0.13].map(x => limb({
    upper: trousers, lower: trousers, end: sneaker(color), widths: [0.135, 0.095, 0.07], length: 0.42, x, y: 0.93,
    joins: { shoulder: trousers, elbow: trousers } }));
  const arms = [-0.3, 0.3].map(x => limb({
    upper: hoodie, lower: hoodie, end: hand(skin, cuff, -Math.sign(x)), widths: [0.1, 0.07, 0.048], length: 0.31, x, y: 1.49,
    joins: { elbow: hoodie } }));   // the shoulder bar across the torso is the arms' shoulder

  const torso = lathe([[0, 0.88], [0.2, 0.9], [0.215, 1.0], [0.205, 1.12], [0.27, 1.36],
    [0.29, 1.47], [0.21, 1.57], [0.08, 1.62], [0, 1.63]], hoodie, 0, 0, 0);
  torso.scale.z = 0.68;
  const hips = lathe([[0, 0.82], [0.17, 0.86], [0.215, 0.95], [0.21, 1.01], [0, 1.02]], trousers, 0, 0, 0);
  hips.scale.z = 0.72;

  // Shoulders: one rounded bar across the top of the torso, so the arms grow out of its ends
  // instead of being stuck on to the sides like beads.
  const yoke = capsule(0.1, 0.4, hoodie, 0, 1.49, 0.0);
  yoke.rotation.z = Math.PI / 2;
  yoke.scale.set(1, 1, 0.78);
  const neckBase = ball(0.12, hoodie, 0, 1.58, 0.0);
  neckBase.scale.set(1.2, 0.6, 0.85);

  const neck = cylinder(0.075, 0.14, skin, 0, 1.66, 0);
  const head = ball(0.17, skin, 0, 1.83, 0);
  head.scale.set(0.94, 1.08, 0.98);
  const hairCap = ball(0.18, hair, 0, 1.86, 0.02);
  hairCap.scale.set(0.98, 1.0, 1.02);
  const tuft = ball(0.1, hair, 0.02, 2.0, -0.05);
  const ears = [-0.165, 0.165].map(x => ball(0.038, skin, x, 1.81, -0.01));

  const hood = ball(0.15, hoodie, 0, 1.55, 0.14);
  hood.scale.set(1.25, 0.7, 0.7);
  // Backpack: a rounded rucksack with a lid, a front pocket, two side bottles, a handle and shoulder straps.
  const packMat = material(0x2b2f42, 0.75), strapMat = material(0x1c1f2b, 0.8), light = material(0xd9dde6, 0.5, 0.3);
  const packBody = capsule(0.12, 0.17, packMat, 0, 1.25, 0.28);
  packBody.scale.set(1.3, 1, 0.62);
  const lid = ball(0.14, packMat, 0, 1.4, 0.275);
  lid.scale.set(1.15, 0.5, 0.7);
  const pocket = capsule(0.075, 0.07, hoodie, 0, 1.19, 0.35);
  pocket.scale.set(1.45, 0.9, 0.45);
  const zip = box(0.14, 0.012, 0.02, light, 0, 1.23, 0.375);
  const bottles = [-0.185, 0.185].map(x => capsule(0.045, 0.1, strapMat, x, 1.18, 0.28));
  const handle = box(0.08, 0.02, 0.03, strapMat, 0, 1.47, 0.29);
  const straps = [-0.13, 0.13].map(x => {
    const strap = box(0.055, 0.3, 0.03, strapMat, x, 1.4, 0.195);
    strap.rotation.set(-0.2, 0, -Math.sign(x) * 0.12);
    return strap;
  });
  const buckles = [-0.13, 0.13].map(x => box(0.03, 0.035, 0.035, light, x * 0.95, 1.31, 0.225));

  // The head sits on its own pivot at the base of the neck, so it can stay level while the body leans.
  const NECK_Y = 1.62;
  const headParts = [neck, head, hairCap, tuft, ...ears];
  headParts.forEach(part => { part.position.y -= NECK_Y; });
  const headPivot = group(...headParts);
  headPivot.position.y = NECK_Y;
  // Shoulders, arms and pack twist together against the hips, as a real runner's do.
  const upper = group(torso, yoke, neckBase, headPivot, hood, packBody, lid, pocket, zip, ...bottles, handle, ...straps, ...buckles,
    ...arms.map(a => a.joint));
  const body = group(hips, upper, ...legs.map(l => l.joint));
  body.position.y = -0.9;                                // pivot at the hips
  const pivot = group(body);
  const root = group(pivot);

  // A natural run: leaning into it, shoulders twisting against the hips, a bounce at each stride,
  // knees driving up and heels kicking back, elbows bent and swinging, head held level.
  const LEAN = 0.3;
  function pose({ phase, y, sliding, lean, fallen, tangle = 0 }) {
    pivot.position.set(0, 0.95, 0);
    pivot.rotation.set(0, 0, 0);
    upper.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    root.rotation.set(0, -lean * 0.3, -lean * 0.25);

    legs.forEach((leg, i) => {
      const a = phase + i * Math.PI;
      leg.joint.rotation.x = LEAN + 0.1 + Math.sin(a) * 0.8;                        // thigh swings, driving forward harder than it reaches back
      leg.joint.rotation.z = (i ? 1 : -1) * 0.03;
      leg.bend.rotation.x = -(0.25 + Math.max(0, Math.cos(a)) * 1.45);              // knee folds as the leg comes through, heel kicks up
    });
    arms.forEach((arm, i) => {
      const a = phase + i * Math.PI;
      arm.joint.rotation.x = -Math.sin(a) * 0.85 + 0.1;
      arm.joint.rotation.z = (i ? 1 : -1) * 0.1;                                    // elbows out a little, not glued to the sides
      arm.bend.rotation.x = 1.55 + Math.sin(a) * 0.35;                              // elbow closes as the hand comes forward
    });
    pivot.position.y += Math.abs(Math.sin(phase)) * 0.09;                           // up in the air between strides, down on each foot
    pivot.position.x = Math.sin(phase) * 0.012;
    pivot.rotation.x = -LEAN + Math.cos(phase * 2) * 0.02;
    pivot.rotation.z = Math.sin(phase) * 0.035;                                     // hips dip towards the foot on the ground
    upper.rotation.y = Math.sin(phase) * 0.17;                                      // shoulders twist against the hips
    upper.rotation.z = -Math.sin(phase) * 0.03;
    headPivot.rotation.x = LEAN * 0.8;                                              // eyes on the road, not on the ground
    headPivot.rotation.y = -upper.rotation.y * 0.6;

    if (y > 0) {                        // jump: knees up, arms raised, shoulders square
      upper.rotation.set(0, 0, 0);
      headPivot.rotation.y = 0;
      legs.forEach((leg, i) => { leg.joint.rotation.x = 1.3 - i * 0.5; leg.bend.rotation.x = -1.7; });
      arms.forEach(arm => { arm.joint.rotation.x = 2.3; arm.bend.rotation.x = 0.4; });
    }
    if (tangle > 0 && y === 0 && !sliding) {   // caught in a bush: stumbling, arms flailing, legs out of step
      const stagger = Math.sin(phase * 0.8);
      pivot.rotation.x += 0.3 * tangle;
      pivot.rotation.z = stagger * 0.3 * tangle;
      root.rotation.z += Math.sin(phase * 0.8 + 1) * 0.12 * tangle;
      legs.forEach((leg, i) => {
        leg.joint.rotation.x = Math.sin(phase * 0.6 + i * 1.7) * 1.1 * tangle + leg.joint.rotation.x * (1 - tangle);
        leg.bend.rotation.x = -(0.5 + Math.abs(Math.sin(phase * 0.7 + i * 2.2)) * 1.2) * tangle + leg.bend.rotation.x * (1 - tangle);
      });
      arms.forEach((arm, i) => {
        arm.joint.rotation.x = (-1.4 + Math.sin(phase * 1.3 + i * 2.4) * 1.3) * tangle + arm.joint.rotation.x * (1 - tangle);
      });
    }
    if (sliding || fallen > 0) {        // lying back or thrown down: the head follows the body
      upper.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      pivot.position.x = 0;
    }
    if (sliding) {                      // slide: lie back, feet first
      pivot.position.y = 0.3;
      pivot.rotation.x = 1.3;
      legs.forEach((leg, i) => { leg.joint.rotation.x = 0.25 + i * 0.3; leg.bend.rotation.x = -i * 0.9; });
      arms.forEach(arm => { arm.joint.rotation.x = -0.5; arm.bend.rotation.x = 0.3; });
    }
    if (fallen > 0) {                   // crash: thrown onto the back
      pivot.position.y = 0.95 - fallen * 0.7;
      pivot.rotation.x = fallen * 1.55;
      arms.forEach(arm => { arm.joint.rotation.x = 2.6 * fallen; });
      legs.forEach((leg, i) => { leg.joint.rotation.x = 0.3 + i * 0.4; });
    }
    root.position.y = y;
  }

  return { object: root, pose };
}
