// Small helpers for building models out of basic shapes.
// Geometries and materials are reused, so new obstacles cost almost nothing.
import * as THREE from 'three';

const cache = new Map();
function cached(key, create) {
  if (!cache.has(key)) cache.set(key, create());
  return cache.get(key);
}

export const material = (color, roughness = 0.8, metalness = 0) =>
  cached(`m${color},${roughness},${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
export const glow = color => cached(`g${color}`, () => new THREE.MeshBasicMaterial({ color }));

export function mesh(geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export const box = (w, h, d, mat, x, y, z) =>
  mesh(cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat, x, y, z);
export const ball = (r, mat, x, y, z) =>
  mesh(cached(`s${r}`, () => new THREE.SphereGeometry(r, 24, 18)), mat, x, y, z);
export const capsule = (r, length, mat, x, y, z) =>
  mesh(cached(`c${r},${length}`, () => new THREE.CapsuleGeometry(r, length, 6, 16)), mat, x, y, z);
export const cylinder = (r, h, mat, x, y, z) =>
  mesh(cached(`y${r},${h}`, () => new THREE.CylinderGeometry(r, r, h, 24)), mat, x, y, z);
export const cone = (r, h, mat, x, y, z) =>
  mesh(cached(`n${r},${h}`, () => new THREE.ConeGeometry(r, h, 8)), mat, x, y, z);

/** A smooth rounded form from [radius, height] pairs, listed bottom to top. */
export const lathe = (profile, mat, x, y, z) =>
  mesh(cached(`l${profile}`, () => new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 24)), mat, x, y, z);

export function group(...children) {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
}
