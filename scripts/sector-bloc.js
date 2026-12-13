import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const DEM_URL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Datele de relief nu s-au putut încărca.'));
    image.src = url;
  });
}

async function mosaic(zoom, bounds) {
  const n = 2 ** zoom;
  const tx0 = Math.floor(bounds.x0 * n);
  const tx1 = Math.floor(bounds.x1 * n);
  const ty0 = Math.floor(bounds.y0 * n);
  const ty1 = Math.floor(bounds.y1 * n);
  const canvas = document.createElement('canvas');
  canvas.width = (tx1 - tx0 + 1) * 256;
  canvas.height = (ty1 - ty0 + 1) * 256;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const jobs = [];
  for (let tx = tx0; tx <= tx1; tx += 1) {
    for (let ty = ty0; ty <= ty1; ty += 1) {
      jobs.push(loadImage(DEM_URL(zoom, tx, ty)).then((image) => {
        context.drawImage(image, (tx - tx0) * 256, (ty - ty0) * 256, 256, 256);
      }));
    }
  }
  await Promise.all(jobs);
  return { canvas, context, toPixel: (mx, my) => [(mx * n - tx0) * 256, (my * n - ty0) * 256] };
}

const RAMP = [
  [0, '#d6dca4'], [150, '#c9d593'], [300, '#b2c982'], [500, '#8db56f'], [800, '#5f9659'],
  [1200, '#467f4c'], [1600, '#5f7e52'], [1850, '#8f9473'], [2100, '#aaa494'], [2350, '#d8d5ce'], [2600, '#f4f4f1'],
].map(([h, c]) => [h, new THREE.Color(c)]);

function colorFor(elevation, target) {
  if (elevation <= RAMP[0][0]) return target.copy(RAMP[0][1]);
  for (let i = 1; i < RAMP.length; i += 1) {
    if (elevation <= RAMP[i][0]) {
      const t = (elevation - RAMP[i - 1][0]) / (RAMP[i][0] - RAMP[i - 1][0]);
      return target.copy(RAMP[i - 1][1]).lerp(RAMP[i][1], t);
    }
  }
  return target.copy(RAMP[RAMP.length - 1][1]);
}

function strataTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  const bands = ['#7a4f2f', '#b06f3f', '#c98a55', '#a5643b', '#d6a26c', '#9b5c37', '#c07d4a', '#e0b483', '#8e5434', '#b9794a', '#cf965f', '#a86a40'];
  let y = 0;
  let index = 0;
  while (y < canvas.height) {
    const height = 18 + ((index * 37) % 40);
    context.fillStyle = bands[index % bands.length];
    context.fillRect(0, y, canvas.width, height);
    y += height;
    index += 1;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function makeTruck(scale) {
  const truck = new THREE.Group();
  const m = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(12, 0.8, 2.6), m('#2b2f2c'));
  chassis.position.y = 1.2;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.8, 2.6), m('#d63a2f'));
  cab.position.set(4.6, 3, 0);
  const load = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 8, 8).rotateZ(Math.PI / 2), m('#a77a52'));
  load.position.set(-1.6, 2.8, 0);
  truck.add(chassis, cab, load);
  truck.scale.setScalar(scale);
  return truck;
}

function makeDepot(scale) {
  const group = new THREE.Group();
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(8, 8, 26, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#c9cdc6', roughness: 0.5, metalness: 0.3, flatShading: true }),
  );
  const slab = new THREE.Mesh(new THREE.BoxGeometry(32, 1, 20), new THREE.MeshStandardMaterial({ color: '#d9dad5' }));
  slab.position.y = 0.5;
  const pile = new THREE.Mesh(new THREE.BoxGeometry(10, 3, 8), new THREE.MeshStandardMaterial({ color: '#a77a52', flatShading: true }));
  pile.position.set(-6, 2, 0);
  group.add(slab, roof, pile);
  group.scale.setScalar(scale);
  return group;
}

export async function createTerrainBlock({
  origin, meter, half = 6000, exaggeration = 1.6, za = [0, 0], zaColor = '#d63a2f', routes = [], depots = [], segments = 128,
}) {
  const bounds = {
    x0: origin.x - half * meter, x1: origin.x + half * meter,
    y0: origin.y - half * meter, y1: origin.y + half * meter,
  };
  const dem = await mosaic(12, bounds);

  const pixels = dem.context.getImageData(0, 0, dem.canvas.width, dem.canvas.height).data;
  const width = dem.canvas.width;
  const height = dem.canvas.height;
  const elevationAtPixel = (px, py) => {
    const x = Math.max(0, Math.min(width - 1, Math.round(px)));
    const y = Math.max(0, Math.min(height - 1, Math.round(py)));
    const i = (y * width + x) * 4;
    return pixels[i] * 256 + pixels[i + 1] + pixels[i + 2] / 256 - 32768;
  };
  const elevationAt = (x, z) => {
    const [px, py] = dem.toPixel(origin.x + x * meter, origin.y + z * meter);
    let sum = 0;
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) sum += elevationAtPixel(px + dx * 1.5, py + dy * 1.5);
    return Math.max(0, sum / 9);
  };

  const grid = segments + 1;
  const raw = new Float32Array(grid * grid);
  let minElevation = Infinity;
  let maxElevation = -Infinity;
  for (let row = 0; row < grid; row += 1) {
    for (let col = 0; col < grid; col += 1) {
      const value = elevationAt(-half + (col / segments) * half * 2, -half + (row / segments) * half * 2);
      raw[row * grid + col] = value;
      minElevation = Math.min(minElevation, value);
      maxElevation = Math.max(maxElevation, value);
    }
  }
  const floor = 500;
  const toHeight = (value) => floor + (value - minElevation) * exaggeration;
  const gridHeight = (col, row) => toHeight(raw[row * grid + col]);
  const surface = (x, z) => {
    const col = Math.max(0, Math.min(segments, Math.round(((x + half) / (half * 2)) * segments)));
    const row = Math.max(0, Math.min(segments, Math.round(((z + half) / (half * 2)) * segments)));
    return gridHeight(col, row);
  };
  const rawAt = (x, z) => {
    const col = Math.max(0, Math.min(segments, Math.round(((x + half) / (half * 2)) * segments)));
    const row = Math.max(0, Math.min(segments, Math.round(((z + half) / (half * 2)) * segments)));
    return raw[row * grid + col];
  };

  const group = new THREE.Group();

  const terrainGeometry = new THREE.PlaneGeometry(half * 2, half * 2, segments, segments).rotateX(-Math.PI / 2);
  const positions = terrainGeometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i += 1) {
    const col = i % grid;
    const row = Math.floor(i / grid);
    positions.setY(i, gridHeight(col, row));
    colorFor(raw[row * grid + col], color);
    colors.set([color.r, color.g, color.b], i * 3);
  }
  terrainGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeometry.computeVertexNormals();
  group.add(new THREE.Mesh(terrainGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })));

  const random = seededRandom(Math.round(origin.x * 1e7) % 100000 + 7);
  const treeSpots = [];
  for (let i = 0; i < 9000 && treeSpots.length < 2600; i += 1) {
    const x = (random() * 2 - 1) * half * 0.97;
    const z = (random() * 2 - 1) * half * 0.97;
    const elevation = rawAt(x, z);

    const chance = elevation < 250 ? 0.05 : elevation < 500 ? 0.25 : elevation < 1700 ? 0.9 : elevation < 1900 ? 0.25 : 0;
    if (random() < chance) treeSpots.push([x, z]);
  }
  const treeGeometry = new THREE.ConeGeometry(38, 120, 5).translate(0, 60, 0);
  const trees = new THREE.InstancedMesh(treeGeometry, new THREE.MeshStandardMaterial({ color: '#2f6a42', flatShading: true }), treeSpots.length);
  const matrix = new THREE.Matrix4();
  treeSpots.forEach(([x, z], index) => {
    const s = 0.7 + random() * 0.6;
    matrix.makeScale(s, s, s).setPosition(x, surface(x, z) - 5, z);
    trees.setMatrixAt(index, matrix);
  });
  group.add(trees);

  const depth = -700;
  const wallTop = toHeight(maxElevation);
  const wallMaterial = new THREE.MeshStandardMaterial({ map: strataTexture(), roughness: 1, side: THREE.DoubleSide });
  const edges = [(k) => [k, 0], (k) => [segments, k], (k) => [segments - k, segments], (k) => [0, segments - k]];
  for (const edge of edges) {
    const vertices = [];
    const uvs = [];
    const indices = [];
    for (let k = 0; k <= segments; k += 1) {
      const [col, row] = edge(k);
      const x = -half + (col / segments) * half * 2;
      const z = -half + (row / segments) * half * 2;
      const top = gridHeight(col, row);
      vertices.push(x, top, z, x, depth, z);
      uvs.push((k / segments) * 4, (top - depth) / (wallTop - depth), (k / segments) * 4, 0);
      if (k < segments) indices.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, wallMaterial));
  }
  const bottom = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5e3d26' }));
  bottom.position.y = depth;
  group.add(bottom);

  const truckScale = half / 260;
  const movers = [];
  routes.forEach((segment, index) => {
    const points = [];

    for (let i = 0; i < segment.length - 1; i += 1) {
      const [ax, az] = segment[i];
      const [bx, bz] = segment[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 120));
      for (let s = 0; s < steps; s += 1) {
        const x = ax + ((bx - ax) * s) / steps;
        const z = az + ((bz - az) * s) / steps;
        points.push(new THREE.Vector3(x, surface(x, z) + 22, z));
      }
    }
    const [lx, lz] = segment[segment.length - 1];
    points.push(new THREE.Vector3(lx, surface(lx, lz) + 22, lz));
    if (points.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.2);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.min(600, points.length * 2), 18, 4, false),
      new THREE.MeshBasicMaterial({ color: '#f1e6cf' }),
    );
    group.add(tube);
    if (index < 4) {
      const truck = makeTruck(truckScale);
      group.add(truck);
      const length = curve.getLength();
      movers.push({ truck, curve, length, t: (index * 0.27) % 1, speed: 1 / Math.max(8, length / 450) });
    }
  });

  depots.forEach(({ x, z }) => {
    const depot = makeDepot(truckScale * 0.9);
    depot.position.set(x, surface(x, z), z);
    group.add(depot);
  });

  const ringPoints = [];
  const ringRadius = half * 0.085;
  for (let i = 0; i <= 96; i += 1) {
    const angle = (i / 96) * Math.PI * 2;
    const r = ringRadius * (1 + 0.12 * Math.sin(angle * 3) + 0.06 * Math.cos(angle * 5));
    const x = za[0] + Math.cos(angle) * r;
    const z = za[1] + Math.sin(angle) * r;
    ringPoints.push(new THREE.Vector3(x, surface(x, z) + 30, z));
  }
  const accent = new THREE.MeshBasicMaterial({ color: zaColor });
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ringPoints, true), 240, half / 210, 6, true), accent));
  const zaGround = new THREE.Vector3(za[0], surface(za[0], za[1]), za[1]);
  const pinHeight = half * 0.15;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(half / 420, half / 420, pinHeight, 8), accent);
  pin.position.set(zaGround.x, zaGround.y + pinHeight / 2, zaGround.z);
  group.add(pin);

  const materials = [];
  group.traverse((object) => { if (object.material) materials.push(object.material); });
  const heading = new THREE.Vector3();

  return {
    group,
    zaAnchor: new THREE.Vector3(zaGround.x, zaGround.y + pinHeight, zaGround.z),
    elevationRange: [Math.round(minElevation), Math.round(maxElevation)],
    elevationAtZa: Math.round(rawAt(za[0], za[1])),
    update(dt) {
      for (const mover of movers) {
        mover.t = (mover.t + dt * mover.speed) % 1;
        mover.truck.position.copy(mover.curve.getPointAt(mover.t));
        mover.curve.getTangentAt(mover.t, heading);
        mover.truck.rotation.y = Math.atan2(-heading.z, heading.x);
      }
    },
    setOpacity(value) {
      materials.forEach((material) => {
        material.transparent = value < 1;
        material.opacity = value;
        material.depthWrite = value >= 1;
      });
      group.visible = value > 0.01;
    },
    dispose() {
      group.traverse((object) => {
        object.geometry?.dispose();
        if (object.material) [].concat(object.material).forEach((material) => { material.map?.dispose(); material.dispose(); });
      });
    },
  };
}
