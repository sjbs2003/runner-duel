// A speed pad. Green arrows point the way you run (faster), red arrows point back at you (slower).
// Glowing arrows light up one after another, on a soft glow on the road. The materials ignore
// fog, so the pad stays bright in the distance.
import * as THREE from 'three';
import { material, box, group } from './shapes.js';

// Red is a darker colour than green, so on the grey road it needs to be pushed brighter (an orange-red,
// and a stronger glow) for a red pad to stand out as much as a green one.
const COLORS = { boost: 0x35ff6a, slow: 0xff5a3c };
const ROAD_GLOW = { boost: 0.4, slow: 0.7 };
const ARROW_COLORS = { boost: 0x35ff6a, slow: 0xfff0e8 };   // the red pad's arrows are bright, so they show up on its red glow

// The soft road glow adds to what is behind it; the arrows are plain,
// so their colour stays strong on the grey road instead of washing out.
const glowing = (color, opacity, additive = true) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false,
  blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
});

export function createPad(kind) {
  const color = COLORS[kind], tilt = kind === 'boost' ? Math.PI / 4 : -Math.PI / 4;
  const g = group(box(1.9, 0.05, 2.6, material(0x10161c, 0.5, 0.3), 0, 0.025, 0));

  // A soft glow on the road.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3), glowing(color, ROAD_GLOW[kind]));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.06;
  g.add(floor);

  // Three arrows from the far end to the near end; each has its own material to animate.
  const arrows = [-0.8, 0, 0.8].map(z => {
    const mat = glowing(ARROW_COLORS[kind], 1, false);
    const left = box(0.85, 0.07, 0.16, mat, -0.3, 0.1, z);
    const right = box(0.85, 0.07, 0.16, mat, 0.3, 0.1, z);
    left.rotation.y = tilt;
    right.rotation.y = -tilt;
    g.add(left, right);
    return mat;
  });

  g.traverse(part => { part.castShadow = false; });
  g.userData = { kind, arrows };
  return g;
}

/** Lights the arrows in turn, in the direction they point. `time` is in milliseconds. */
export function animatePad(pad, time) {
  const { kind, arrows } = pad.userData;
  const t = (time / 380) % 3;
  arrows.forEach((mat, i) => {
    // Index 0 is the far arrow (-z). Green sweeps forward (near to far), red sweeps back (far to near).
    const order = kind === 'boost' ? arrows.length - 1 - i : i;
    const behind = (((t - order) % 3) + 3) % 3;
    mat.opacity = 0.22 + 0.78 * Math.max(0, 1 - behind / 1.6);
  });
}
