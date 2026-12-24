// Road, pavements, trees, lamps and buildings. They loop to look endless.
import * as THREE from 'three';
import { material, mesh, box, ball, cylinder, group } from './shapes.js';
import { asphalt, grass, pavement, facade } from './textures.js';
import { LANE_WIDTH, LANES } from '../config.js';

const LOOP = 120;     // metres before the roadside repeats
const LENGTH = 240;
const WALLS = ['#c96f54', '#d9a441', '#6f9f8f', '#8f86b5', '#cfc6b4'];

const facades = new Map();
function facadeMaterial(i, floors) {
  const key = `${i % WALLS.length},${floors}`;
  if (!facades.has(key)) {
    const map = facade(WALLS[i % WALLS.length], i % 3);
    map.repeat.set(1, floors);
    facades.set(key, new THREE.MeshStandardMaterial({ map, roughness: 0.85 }));
  }
  return facades.get(key);
}

function building(i) {
  const floors = 3 + ((i * 7) % 4), height = floors * 1.7;
  const roof = material(0x5b5f6b);
  return group(
    box(4, height, 7, facadeMaterial(i, floors), 0, height / 2, 0),
    box(4.4, 0.3, 7.4, roof, 0, height + 0.15, 0),
    box(1.2, 0.7, 1.4, roof, 0, height + 0.6, (i % 3) - 1),
    box(4.3, 0.18, 7.1, material(i % 2 ? 0xb23a48 : 0x2f6f7e), 0, 1.75, 0),   // shop awning
  );
}

function tree() {
  const g = group(cylinder(0.13, 1.7, material(0x6b4a33), 0, 0.85, 0));
  [[0, 2.2, 0, 0.75], [0.45, 1.95, 0.2, 0.5], [-0.45, 2.0, -0.15, 0.55], [0.05, 2.75, 0.05, 0.48]]
    .forEach(([x, y, z, r], i) => g.add(ball(r, material(i % 2 ? 0x4e8f4a : 0x3f7d43, 1), x, y, z)));
  return g;
}

function lamp(side) {
  const metal = material(0x3a3f4b, 0.4, 0.7);
  return group(
    cylinder(0.06, 4.2, metal, 0, 2.1, 0),
    box(0.9, 0.07, 0.07, metal, -side * 0.45, 4.2, 0),
    box(0.35, 0.12, 0.2, material(0xfff1c4, 0.3), -side * 0.9, 4.13, 0),
  );
}

export function createScenery(scene) {
  const road = LANE_WIDTH * LANES + 0.4;
  const textures = [];
  function ground(width, height, x, y, map, tile) {
    map.repeat.set(width / tile, LENGTH / tile);
    textures.push({ map, tile });
    const slab = mesh(new THREE.BoxGeometry(width, height, LENGTH),
      new THREE.MeshStandardMaterial({ map, roughness: 0.95 }), x, y, -100);
    slab.castShadow = false;
    scene.add(slab);
  }
  ground(road, 0.2, 0, -0.1, asphalt(), 4);
  for (const side of [-1, 1]) {
    ground(3, 0.4, side * (road / 2 + 1.5), -0.05, pavement(), 3);
    const kerb = box(0.18, 0.44, LENGTH, material(0xe9e6df), side * (road / 2), -0.04, -100);
    kerb.castShadow = false;
    scene.add(kerb);
  }
  ground(80, 0.2, 0, -0.35, grass(), 6);

  const moving = [];
  const add = (object, x, offset) => {
    object.position.x = x;
    scene.add(object);
    moving.push({ object, offset });
  };
  for (let z = 0; z < LOOP; z += 4) {
    for (const x of [-LANE_WIDTH / 2, LANE_WIDTH / 2]) add(box(0.12, 0.02, 1.8, material(0xf4f4f4)), x, z);
  }
  for (let i = 0; i < 12; i++) {
    for (const side of [-1, 1]) {
      const k = i * 2 + (side > 0 ? 1 : 0);
      add(building(k), side * (road / 2 + 6), i * 10);
      if (i % 2 === 0) add(tree(), side * (road / 2 + 1.9), i * 10 + 3);
      else add(lamp(side), side * (road / 2 + 0.6), i * 10 + 3);
    }
  }

  return distance => {
    for (const { object, offset } of moving) {
      object.position.z = 10 - ((offset - distance) % LOOP + LOOP) % LOOP;
    }
    for (const { map, tile } of textures) map.offset.y = (distance / tile) % 1;
  };
}
