// Cars, spiky plants and road barriers. Each is built around its own centre.
import * as THREE from 'three';
import { material, mesh, glow, box, ball, cone, cylinder, group } from './shapes.js';

const PAINT = [0xf4f4f4, 0xffb703, 0x2a9d8f, 0x8d5fd3, 0x9aa5b1, 0xf77f00];

// A car's side view, stretched sideways into a solid with rounded edges.
function profile(points, width, bevel = 0.07) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: bevel > 0.1 ? 5 : 3,
  });
  geometry.translate(0, 0, -width / 2);
  geometry.rotateY(-Math.PI / 2);       // length now runs along z, the nose towards +z
  return geometry;
}

const bodyShape = profile([[-1.65, 0.35], [1.65, 0.35], [1.7, 0.75], [1.05, 0.92], [-1.55, 0.95], [-1.7, 0.75]], 1.5);
const cabinShape = profile([[-1.15, 0.92], [0.75, 0.92], [0.3, 1.45], [-0.85, 1.45]], 1.28);
const glassShape = profile([[-1.0, 1.0], [0.55, 1.0], [0.24, 1.33], [-0.77, 1.33]], 1.4);

const solid = (geometry, color, roughness, metalness) => mesh(geometry, material(color, roughness, metalness));

function car(variant) {
  const paint = PAINT[variant % PAINT.length];
  const g = group(
    solid(bodyShape, paint, 0.22, 0.45), solid(cabinShape, paint, 0.22, 0.45),
    solid(glassShape, 0x1b2a3f, 0.05, 0.9),
    box(1.62, 0.22, 0.16, material(0x23262e, 0.6), 0, 0.45, 1.72),    // bumpers
    box(1.62, 0.22, 0.16, material(0x23262e, 0.6), 0, 0.45, -1.72),
    box(0.55, 0.16, 0.04, material(0x14161b, 0.4, 0.6), 0, 0.68, 1.76),  // grille
    box(0.2, 0.14, 0.1, material(paint, 0.22, 0.45), -0.82, 1.05, 0.55), // mirrors
    box(0.2, 0.14, 0.1, material(paint, 0.22, 0.45), 0.82, 1.05, 0.55),
  );
  for (const x of [-0.78, 0.78]) {
    for (const z of [-1.1, 1.1]) {
      const tyre = cylinder(0.36, 0.26, material(0x15171c, 0.95), x, 0.36, z);
      const hub = cylinder(0.17, 0.28, material(0xc9ced6, 0.25, 0.9), x, 0.36, z);
      tyre.rotation.z = hub.rotation.z = Math.PI / 2;
      g.add(tyre, hub);
    }
  }
  for (const x of [-0.5, 0.5]) {
    g.add(box(0.32, 0.14, 0.06, glow(0xfff6c2), x, 0.68, 1.75));   // headlights
    g.add(box(0.32, 0.14, 0.06, glow(0xff2d2d), x, 0.72, -1.75));  // tail lights
  }
  return g;
}

function plant() {
  const leaf = material(0x3f8f3f), spike = material(0xfff1b8);
  const g = group(box(1.7, 0.18, 0.9, material(0x8a5a3b), 0, 0.09, 0));
  for (const [x, y, r] of [[-0.45, 0.38, 0.32], [0.45, 0.38, 0.32], [0, 0.45, 0.4]]) {
    g.add(ball(r, leaf, x, y, 0));
    for (let i = 0; i < 9; i++) {      // spikes spread over the top half of each clump
      const around = i * 2.4, tilt = (i % 3) * 0.45 + 0.15;
      const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(around), Math.cos(tilt), Math.sin(tilt) * Math.sin(around));
      const thorn = cone(0.08, 0.42, spike, x + dir.x * r, y + dir.y * r, dir.z * r);
      thorn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.add(thorn);
    }
  }
  return g;
}

function barrier() {
  const g = group(box(2.0, 0.65, 0.18, material(0xf4f4f4), 0, 1.5, 0));
  for (const x of [-0.98, 0.98]) g.add(box(0.12, 1.9, 0.12, material(0x8b93a1), x, 0.95, 0));
  for (let x = -0.75; x <= 0.8; x += 0.5) {
    const stripe = box(0.18, 0.62, 0.02, material(0xe85d04), x, 1.5, 0.1);
    stripe.rotation.z = -0.5;
    g.add(stripe);
  }
  return g;
}

function wheels(g, zs, halfWidth, radius) {
  for (const x of [-halfWidth, halfWidth]) {
    for (const z of zs) {
      const tyre = cylinder(radius, 0.3, material(0x15171c, 0.95), x, radius, z);
      const hub = cylinder(radius * 0.45, 0.32, material(0xc9ced6, 0.25, 0.9), x, radius, z);
      tyre.rotation.z = hub.rotation.z = Math.PI / 2;
      g.add(tyre, hub);
    }
  }
}

// Mudguards over the wheels, so the tyres sit under the body instead of hanging off the side of it.
function mudguards(g, zs, halfWidth, radius, length = 1.15) {
  const mat = material(0x23262e, 0.7);
  for (const x of [-halfWidth, halfWidth]) {
    for (const z of zs) g.add(box(0.4, 0.1, length, mat, x, radius * 2 + 0.03, z));
  }
}

// Lifts a big vehicle's body so there is room to slide underneath, between the wheels.
const LIFT = 0.45;
const TRUCK_LIFT = 0.25;
const BIG_WHEEL = 0.4;   // bus and truck tyres: sized to look right against the body, not oversized
function lift(g, amount = LIFT) {
  for (const part of g.children) part.position.y += amount;
  return g;
}

function lights(g, halfLength, x, y) {
  for (const side of [-x, x]) {
    g.add(box(0.32, 0.16, 0.06, glow(0xfff6c2), side, y, halfLength));
    g.add(box(0.32, 0.16, 0.06, glow(0xff2d2d), side, y, -halfLength));
  }
}

// A city bus, in real proportions: a long low box with rounded corners, a continuous band of windows with
// pillars, a big flat windscreen under a destination board, doors, wheel arches and a roof air unit.
// The underside is 0.7 m off the road so you can still slide under it.
const BUS_FLOOR = 0.7, BUS_TOP = 2.55;
const busShape = profile([[-3.4, BUS_FLOOR], [3.4, BUS_FLOOR], [3.45, 1.6], [3.4, 2.3], [3.1, BUS_TOP - 0.12], [-3.1, BUS_TOP - 0.12],
  [-3.45, 2.3], [-3.45, 1.6]], 1.76, 0.12);

function bus(variant) {
  const paint = PAINT[variant % PAINT.length];
  const glass = material(0x1b2a3f, 0.05, 0.9), dark = material(0x23262e, 0.6), light = material(0xdfe3ea, 0.5);
  const body = paintOf => material(paintOf, 0.4, 0.2);
  const g = group(solid(busShape, paint, 0.25, 0.4));

  // Window band along both sides, split into panes by thin pillars in the body colour.
  g.add(box(2.03, 0.66, 5.9, glass, 0, 1.85, -0.1));
  for (let z = -2.75; z <= 2.6; z += 0.95) g.add(box(2.06, 0.68, 0.09, body(paint), 0, 1.85, z));
  g.add(box(2.06, 0.1, 5.95, body(paint), 0, 1.5, -0.1));                                  // sill under the windows
  // Doors: glass panels with a frame, front and middle.
  for (const z of [2.4, -0.3]) {
    g.add(box(2.06, 1.3, 0.95, dark, 0, 1.4, z));
    g.add(box(2.08, 1.15, 0.8, glass, 0, 1.42, z));
    g.add(box(2.09, 1.17, 0.03, body(paint), 0, 1.42, z));                                 // where the two door leaves meet
  }
  g.add(box(2.04, 0.1, 6.7, light, 0, 0.98, 0));                                           // light stripe along the lower side

  // Front: windscreen, destination board, grille, bumper. Rear: window and bumper.
  g.add(box(1.72, 0.95, 0.06, glass, 0, 1.78, 3.58));
  g.add(box(1.2, 0.18, 0.06, glow(0xffa31a), 0, 2.33, 3.58));
  g.add(box(1.1, 0.26, 0.06, dark, 0, 1.05, 3.58));
  g.add(box(1.96, 0.18, 0.16, dark, 0, 0.82, 3.52));
  g.add(box(1.5, 0.62, 0.06, glass, 0, 1.85, -3.58));
  g.add(box(1.96, 0.18, 0.16, dark, 0, 0.82, -3.52));
  g.add(box(1.1, 0.16, 2.0, light, 0, 2.55, -0.7));                                        // roof air unit
  lights(g, 3.6, 0.7, 1.0);

  // Wheels well tucked in under dark arches, so only a little of each tyre shows.
  for (const x of [-1, 1]) {
    for (const z of [-2.2, 2.2]) {
      g.add(box(0.06, 0.5, 1.2, dark, x * 0.99, 0.72, z));   // arch above the tyre, not below the road
    }
  }
  wheels(g, [-2.2, 2.2], 0.82, BIG_WHEEL);
  return g;
}

const cabShape = profile([[1.2, 0.55], [3.1, 0.55], [3.15, 1.35], [2.75, 2.05], [1.2, 2.05]], 1.75, 0.12);
const cargoShape = profile([[-2.1, 0], [2.1, 0], [2.1, 1.7], [-2.1, 1.7]], 1.86, 0.16);

function truck(variant) {
  const paint = PAINT[variant % PAINT.length];
  const glass = material(0x1b2a3f, 0.05, 0.9), dark = material(0x23262e, 0.6);
  const cargo = solid(cargoShape, 0xe9e6df, 0.6, 0.05);
  cargo.position.set(0, 0.7, -1.1);
  const windscreen = box(1.5, 0.65, 0.05, glass, 0, 1.72, 3.05);
  windscreen.rotation.x = -0.5;                                                           // follows the slope of the cab front
  const g = group(
    solid(cabShape, paint, 0.25, 0.4), cargo,
    box(1.9, 0.26, 4.22, material(paint, 0.4, 0.2), 0, 1.25, -1.1),     // band on the cargo
    box(2.06, 0.42, 0.8, glass, 0, 1.68, 2.25),                           // cab side windows
    windscreen,
    box(1.2, 0.28, 6.6, dark, 0, 0.5, 0),                               // chassis between the wheels
    box(1.9, 0.25, 0.16, dark, 0, 0.65, 3.2),                           // front bumper
    box(1.9, 0.2, 0.16, dark, 0, 0.68, -3.2),                           // rear bumper
    box(0.04, 1.5, 0.03, dark, 0, 1.45, -3.22),                          // seam between the rear doors
  );
  lights(g, 3.26, 0.62, 0.95);
  lift(g, TRUCK_LIFT);   // sits lower than a bus: still room to slide under, but not a huge gap
  wheels(g, [-2.5, -1.4, 2.3], 0.82, BIG_WHEEL);
  mudguards(g, [-2.5, -1.4, 2.3], 0.82, BIG_WHEEL, 0.95);
  return g;
}

export function createObstacle(type, variant, body) {
  if (type === 'plant') {
    const bush = plant();
    bush.scale.set(1.1, 1.3, 1.25); // wider, taller and deeper
    return bush;
  }
  if (type === 'barrier') return barrier();
  const model = body === 'bus' ? bus(variant) : body === 'truck' ? truck(variant) : car(variant);
  // Parked cars point the way you run; oncoming cars point at you.
  if (type === 'parked') model.rotation.y = Math.PI;
  return model;
}
