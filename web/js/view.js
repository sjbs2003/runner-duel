// Drawing only. It reads the run and never changes it.
import * as THREE from 'three';
import { rowsBetween, gapTo, isBig, padsBetween, gemsBetween } from './track.js';
import { createPad, animatePad } from './models/pad.js';
import { isSliding, tangleAmount } from './run.js';
import { LANE_WIDTH, GEM_CATCH, GEM_CATCH_CAR } from './config.js';
import { QUALITY, pixelRatioFor } from './quality.js';
import { createRunner } from './models/runner.js';
import { createObstacle } from './models/obstacles.js';
import { createScenery } from './models/scenery.js';
import { sky, HORIZON } from './models/textures.js';

const GEM_PULL_METRES = 3;   // how far ahead a gem starts sliding towards you

const laneX = lane => (lane - 1) * LANE_WIDTH;

export function createView() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  let quality = 'high';   // set properly by setQuality below
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = scene.environment = sky();
  scene.environmentIntensity = 0.55;
  scene.fog = new THREE.Fog(HORIZON, 45, 95);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x6b5f4a, 0.9));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.6);
  sun.position.set(6, 14, 6);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 30, bottom: -12 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 200);
  const scroll = createScenery(scene);

  let runner = null, ghost = null, shownSuits = null;
  function setSuits(color, rivalColor) {
    if (`${color},${rivalColor}` === shownSuits) return;
    shownSuits = `${color},${rivalColor}`;
    if (runner) scene.remove(runner.object);
    runner = createRunner(color);
    scene.add(runner.object);

    // The rival is see-through, so it never blocks your view.
    if (ghost) scene.remove(ghost.object);
    ghost = createRunner(rivalColor);
    ghost.object.traverse(part => {
      if (!part.isMesh) return;
      part.material = part.material.clone();
      part.material.transparent = true;
      part.material.opacity = 0.45;
      part.castShadow = false;
    });
    scene.add(ghost.object);
  }

  function drawRival(run, rival) {
    ghost.object.visible = !!rival && run.distance - rival.distance < 5;
    if (!ghost.object.visible) return;
    ghost.object.position.set(laneX(rival.x), 0, run.distance - rival.distance);
    ghost.pose({
      phase: rival.distance * 1.1 + 1.5, y: rival.y, sliding: rival.sliding,
      lean: 0, fallen: rival.fallen,
    });
  }

  // Obstacle models currently on screen, keyed by seed, row and lane.
  const shown = new Map();

  function resize() {
    // CSS fixes the canvas to the screen; here we only match its pixels to that size.
    const { clientWidth, clientHeight } = renderer.domElement;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    // A tall phone screen needs a wider lens so all three lanes fit.
    camera.fov = camera.aspect < 1 ? 62 + (1 - camera.aspect) * 26 : 62;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  /** Graphics setting: draw resolution and shadows. (How often to draw is decided by the caller.) */
  function setQuality(name) {
    quality = name;
    const q = QUALITY[name];
    renderer.setPixelRatio(pixelRatioFor(name, devicePixelRatio));
    sun.castShadow = q.shadows;
    if (q.shadows && sun.shadow.mapSize.x !== q.shadowSize) {
      sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;                // rebuilt at the new size on the next frame
    }
    resize();
  }
  setQuality(quality);

  // See-through copies of materials, so you can watch yourself under a bus or truck.
  const faded = new Map();
  function setFaded(model, on) {
    if (!!model.userData.faded === on) return;
    model.userData.faded = on;
    model.traverse(part => {
      if (!part.isMesh) return;
      part.userData.solid ??= part.material;
      if (on && !faded.has(part.userData.solid)) {
        const copy = part.userData.solid.clone();
        Object.assign(copy, { transparent: true, opacity: 0.35, depthWrite: false });
        faded.set(part.userData.solid, copy);
      }
      part.material = on ? faded.get(part.userData.solid) : part.userData.solid;
    });
  }

  function syncObstacles(run) {
    const wanted = new Set();
    for (const row of rowsBetween(run.seed, run.distance - 12, run.distance + 90)) {
      for (const obstacle of row.obstacles) {
        const { lane, type, body } = obstacle;
        const key = `${run.seed}:${row.index}:${lane}`;
        wanted.add(key);
        if (!shown.has(key)) {
          const model = createObstacle(type, row.index + lane, body);
          model.position.x = laneX(lane);
          scene.add(model);
          shown.set(key, model);
        }
        const model = shown.get(key), gap = gapTo(row, type, run.distance);
        model.position.z = -gap;
        // Fade a bus or truck while you slide under it, and while it passes behind you.
        const inTheWay = (isSliding(run) && Math.abs(gap) < 9) || (gap < 0 && gap > -16);
        setFaded(model, isBig(obstacle) && lane === Math.round(run.x) && inTheWay);
      }
    }
    for (const [key, model] of shown) {
      if (!wanted.has(key)) { scene.remove(model); shown.delete(key); }
    }
  }

  // Speed-up pads on screen, keyed by seed and gap number. A pad you took disappears.
  const pads = new Map();
  function syncPads(run, time) {
    const wanted = new Set();
    for (const pad of padsBetween(run.seed, run.distance - 12, run.distance + 90)) {
      if (run.padsTaken.has(pad.index)) continue;
      const key = `${run.seed}:${pad.index}`;
      wanted.add(key);
      if (!pads.has(key)) {
        const model = createPad(pad.kind);
        model.position.x = laneX(pad.lane);
        scene.add(model);
        pads.set(key, model);
      }
      const model = pads.get(key);
      model.position.z = run.distance - pad.distance;
      animatePad(model, time);
    }
    for (const [key, model] of pads) {
      if (!wanted.has(key)) { scene.remove(model); pads.delete(key); }
    }
  }

  // GameHawk gems: the app's own diamond picture, made solid. The picture (assets/gem.png) is on the
  // front and back of a thick slab cut to the gem's outline, with a green edge, so it spins like a real
  // gem and you see the same facets as in the app. One shape is shared by every gem on the road.
  const GEM_W = 312, GEM_H = 378;                       // the picture's size in pixels
  const gemOutline = [[158, 5], [206, 52], [278, 112], [306, 192], [278, 270], [208, 325],
    [158, 378], [108, 330], [38, 270], [10, 192], [38, 112], [108, 52]];
  const gemScale = 1.15 / GEM_H;                         // 1.15 metres tall
  const gemShape = new THREE.ExtrudeGeometry(
    new THREE.Shape(gemOutline.map(([x, y]) => new THREE.Vector2((x - GEM_W / 2) * 1.03 * gemScale, (GEM_H / 2 - y) * 1.03 * gemScale))),
    { depth: 0.16, bevelEnabled: false });
  gemShape.translate(0, 0, -0.08);
  {
    // The picture goes on the two flat faces (group 0): map each corner to its place in the picture.
    const [faces] = gemShape.groups, pos = gemShape.attributes.position, uv = gemShape.attributes.uv;
    for (let i = faces.start; i < faces.start + faces.count; i++) {
      uv.setXY(i, pos.getX(i) / (GEM_W * gemScale) + 0.5, pos.getY(i) / (GEM_H * gemScale) + 0.5);
    }
  }
  const gemTexture = new THREE.TextureLoader().load('assets/gem.png');
  gemTexture.colorSpace = THREE.SRGBColorSpace;
  gemTexture.anisotropy = 4;
  const gemMaterial = [
    new THREE.MeshBasicMaterial({ map: gemTexture, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false }),
    new THREE.MeshStandardMaterial({ color: 0x0c7a3f, emissive: 0x053d1f, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.5 }),
  ];
  // A soft green glow behind each gem (always facing you), so it catches the eye from far off.
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 64;
  {
    const ctx = haloCanvas.getContext('2d'), glow = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    glow.addColorStop(0, 'rgba(80, 255, 150, 0.65)');
    glow.addColorStop(1, 'rgba(80, 255, 150, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  }
  const haloMaterial = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(haloCanvas), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  });
  const GEM_HEIGHT = { car: 1.1, barrier: 0.65, bush: 1.9, sky: 3.5 };   // metres above the road
  const gems = new Map();
  function syncGems(run, time) {
    const wanted = new Set();
    for (const gem of gemsBetween(run.seed, run.distance - 12, run.distance + 80)) {
      const key = `${run.seed}:${gem.index}:${gem.k}`;
      if (run.gemsTaken.has(`${gem.index}:${gem.k}`)) continue;
      wanted.add(key);
      if (!gems.has(key)) {
        const spinner = new THREE.Mesh(gemShape, gemMaterial);
        spinner.scale.setScalar(1.25);
        const halo = new THREE.Sprite(haloMaterial);
        halo.scale.setScalar(2.6);
        const gemObject = new THREE.Group();
        gemObject.add(halo, spinner);
        gemObject.userData.spinner = spinner;
        gemObject.position.x = laneX(gem.lane);
        scene.add(gemObject);
        gems.set(key, gemObject);
      }
      const gemObject = gems.get(key), spinner = gemObject.userData.spinner;
      gemObject.position.z = run.distance - gem.distance;
      // Close to a gem and inside its grab range, it slides over to meet you, so it is clearly yours to take.
      const reach = gem.type === 'car' ? GEM_CATCH_CAR : GEM_CATCH, ahead = gem.distance - run.distance;
      const off = run.x - gem.lane, near = Math.abs(off) < reach && ahead > 0 && ahead < GEM_PULL_METRES;
      const pull = near ? 1 - ahead / GEM_PULL_METRES : 0;
      gemObject.position.x = laneX(gem.lane + off * pull * pull * (3 - 2 * pull));
      gemObject.position.y = GEM_HEIGHT[gem.type] + 0.12 * Math.sin(time / 250 + gem.index);
      spinner.rotation.y = time / 500 + gem.index * 0.7;   // slow spin; each gem a little out of step
      spinner.rotation.z = 0.12 * Math.sin(time / 700 + gem.index);   // a gentle wobble
    }
    for (const [key, gemObject] of gems) {
      if (!wanted.has(key)) { scene.remove(gemObject); gems.delete(key); }
    }
  }

  function draw(run, fallen, rival) {
    drawRival(run, rival);
    syncObstacles(run);
    syncPads(run, performance.now());
    syncGems(run, performance.now());
    scroll(run.distance);

    const x = laneX(run.x);
    runner.object.position.x = x;
    runner.object.position.z = fallen * 0.8;   // knocked backwards
    runner.pose({
      phase: run.distance * 1.5, y: run.y, sliding: isSliding(run), tangle: tangleAmount(run),
      lean: run.lane - run.x, fallen,
    });

    const tall = Math.max(0, 1 - camera.aspect);
    camera.position.set(x * 0.6, 3.9 + tall * 1.6, 6 + tall * 3.5);
    camera.lookAt(x * 0.6, 1.2, -6);
    renderer.render(scene, camera);
  }

  return { draw, setSuits, setQuality };
}
