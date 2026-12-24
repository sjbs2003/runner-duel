// Textures painted in code on a 2D canvas, so no image files are needed.
import * as THREE from 'three';

function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function speckle(g, w, h, base, shades, count) {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < count; i++) {
    g.fillStyle = shades[i % shades.length];
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}

export const asphalt = () => paint(256, 256, (g, w, h) =>
  speckle(g, w, h, '#50535c', ['#5d606a', '#44464e', '#686b74'], 4000));

export const grass = () => paint(256, 256, (g, w, h) =>
  speckle(g, w, h, '#6fa45a', ['#7fb568', '#5f9350', '#8cc072'], 5000));

export const pavement = () => paint(256, 256, (g, w, h) => {
  speckle(g, w, h, '#c3bfb8', ['#cfcbc4', '#b4b0a9'], 2500);
  g.strokeStyle = '#908c86';
  g.lineWidth = 4;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) g.strokeRect(x * 128, y * 128, 128, 128);
  }
});

/** One floor of a building: a wall with three windows. */
export const facade = (wall, lit) => paint(256, 96, (g, w, h) => {
  speckle(g, w, h, wall, ['rgba(255,255,255,.12)', 'rgba(0,0,0,.08)'], 700);
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.fillRect(0, h - 8, w, 8);
  for (let i = 0; i < 3; i++) {
    const x = 20 + i * 82;
    g.fillStyle = '#f4f1ea';
    g.fillRect(x - 4, 16, 58, 62);
    const glass = g.createLinearGradient(x, 20, x + 50, 74);
    glass.addColorStop(0, i === lit ? '#ffe3a1' : '#a9cbe6');
    glass.addColorStop(1, i === lit ? '#e8a94f' : '#35577a');
    g.fillStyle = glass;
    g.fillRect(x, 20, 50, 54);
    g.fillStyle = '#f4f1ea';
    g.fillRect(x + 23, 20, 4, 54);
  }
});

export const HORIZON = '#cfe6f3';

/** The sky, wrapped all around the scene. It also gives cars their reflections. */
export function sky() {
  const texture = paint(1024, 512, (g, w, h) => {
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, '#3f7fd0');
    fade.addColorStop(0.35, '#7fb6ea');
    fade.addColorStop(0.5, HORIZON);
    fade.addColorStop(0.52, '#8d8a80');
    fade.addColorStop(1, '#55534d');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const x = (i * 263) % w, y = 150 + ((i * 97) % 80);
      for (let j = 0; j < 6; j++) {
        const puff = g.createRadialGradient(x + j * 14, y - (j % 3) * 6, 0, x + j * 14, y - (j % 3) * 6, 22);
        puff.addColorStop(0, 'rgba(255,255,255,.55)');
        puff.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = puff;
        g.fillRect(x + j * 14 - 22, y - 34, 44, 56);
      }
    }
  });
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}
