import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { createTerrainBlock } from './sector-bloc.js';
import { traseeInZona } from './presiune.js';

const canvas = document.querySelector('#hero-canvas');
const CENTER = [24.9, 45.38];
const HALF = 6000;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function mercator([lon, lat]) {
  const phi = (lat * Math.PI) / 180;
  return {
    x: (lon + 180) / 360,
    y: (1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2,
  };
}

async function start() {
  if (!canvas) return;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    canvas.closest('figure')?.remove();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8d7a66', 1.7));
  const sun = new THREE.DirectionalLight('#fff4e2', 2.4);
  sun.position.set(-0.5, 0.8, -0.3);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(32, 1, 100, 100000);
  const pivot = new THREE.Group();
  scene.add(pivot);

  const origin = mercator(CENTER);
  const meter = 1 / (40075016.686 * Math.cos((CENTER[1] * Math.PI) / 180));
  const toLocal = ([lon, lat]) => {
    const m = mercator([lon, lat]);
    return [(m.x - origin.x) / meter, (m.y - origin.y) / meter];
  };

  const sw = [CENTER[0] - 0.08, CENTER[1] - 0.055];
  const ne = [CENTER[0] + 0.08, CENTER[1] + 0.055];
  const routes = await traseeInZona([sw[0], sw[1], ne[0], ne[1]], 15).catch(() => []);
  const segments = routes.map((route) => route.geometry.coordinates.map(toLocal)
    .filter(([x, z]) => Math.abs(x) < HALF * 0.97 && Math.abs(z) < HALF * 0.97))
    .filter((segment) => segment.length > 1);

  const block = await createTerrainBlock({
    origin, meter, half: HALF, za: [-1500, 1000], routes: segments, segments: 110,
  });
  block.group.position.y = -1400;
  pivot.add(block.group);

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    const distance = camera.aspect < 1.2 ? 26000 : 22000;
    camera.position.set(0, distance * 0.62, distance);
    camera.lookAt(0, -900, 0);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = true;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);

  const clock = new THREE.Clock();
  pivot.rotation.y = -0.5;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    if (!reduceMotion) pivot.rotation.y += dt * 0.06;
    block.update(dt);
    renderer.render(scene, camera);
  });
}

start().catch((error) => console.error(error));
