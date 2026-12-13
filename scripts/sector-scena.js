import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const COLORS = {
  crowns: ['#3d6a48', '#4a7a52', '#56875a', '#35603f'],
  leafy: ['#6f9a4c', '#7fa653', '#5d8c45', '#93ad57', '#b9a24a'],
  autumn: ['#c98b3a', '#b5652e', '#d8a64a', '#9c7a3a'],
  grass: ['#6f9256', '#7a9c5e', '#64884f', '#83a165'],
  water: '#4f8fa6',
  shore: '#c9b98f',
  rock: '#9a9c94',
  trunk: '#6b5440',
  stump: '#8a6e52',
  log: '#9a7350',
  logEnd: '#d8b98f',
  chassis: '#2b2f2c',
  wheel: '#1d1f1e',
  roof: '#c9cdc6',
  rib: '#8d918b',
  slab: '#d9dad5',
  zone: '#d63a2f',
};

export const CULORI_CAMIOANE = [
  { nume: 'roșu', hex: '#d63a2f' },
  { nume: 'albastru', hex: '#2f6fd6' },
  { nume: 'galben', hex: '#e3a21a' },
  { nume: 'alb', hex: '#eceee8' },
  { nume: 'verde', hex: '#3f9a5b' },
  { nume: 'mov', hex: '#8a4fd0' },
];

export const VOLUM_TRANSPORT = 25;

function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export function seedDin(...parts) {
  let h = 2166136261;
  for (const ch of parts.join('|')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pointInPolygon([px, pz], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function distanceToPolyline([px, pz], line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i += 1) {
    const [ax, az] = line[i];
    const [bx, bz] = line[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(px - (ax + t * dx), pz - (az + t * dz)));
  }
  return best;
}

const easeInOut = (t) => t * t * (3 - 2 * t);
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function curveOf(points) {
  return new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
}

export function planSector({ seed, depozite = [], volum = null }) {
  const random = seededRandom(seed);
  const zone = { x: (random() - 0.5) * 70, z: (random() - 0.5) * 70, radius: 52 + random() * 34 };
  const ring = [];
  const wobble = 0.22 + random() * 0.2;
  for (let i = 0; i < 30; i += 1) {
    const angle = (i / 30) * Math.PI * 2;
    const r = zone.radius * (1 - wobble / 2 + random() * wobble);
    ring.push([zone.x + Math.cos(angle) * r, zone.z + Math.sin(angle) * r]);
  }
  ring.push(ring[0]);

  let directii = depozite
    .filter((d) => Number.isFinite(d.unghi))
    .sort((a, b) => b.n - a.n)
    .reduce((acc, d) => {
      if (acc.length < 4 && acc.every((a) => angleGap(a.unghi, d.unghi) > 0.7)) acc.push({ unghi: d.unghi, n: d.n, real: true });
      return acc;
    }, []);
  const tinta = Math.max(2, Math.min(4, directii.length || 2 + Math.floor(random() * 3)));
  let incercari = 0;
  while (directii.length < tinta && incercari < 200) {
    incercari += 1;
    const unghi = random() * Math.PI * 2;
    if (directii.every((d) => angleGap(d.unghi, unghi) > 1.05)) directii.push({ unghi, n: 1 + Math.floor(random() * 3), real: false });
  }
  const totalN = directii.reduce((s, d) => s + d.n, 0);

  const depots = directii.map((d, i) => {
    const dist = 215 + random() * 105 - i * 12;
    const x = zone.x + Math.cos(d.unghi) * dist;
    const z = zone.z + Math.sin(d.unghi) * dist;
    const weight = d.n / totalN;
    return {
      x, z, unghi: d.unghi, real: d.real, weight,
      length: 38 + weight * 36 + random() * 8,
      width: 24 + random() * 8,
      arch: 11 + weight * 6 + random() * 2,
    };
  });

  const meanAngle = Math.atan2(
    depots.reduce((s, d) => s + Math.sin(d.unghi) * d.weight, 0),
    depots.reduce((s, d) => s + Math.cos(d.unghi) * d.weight, 0),
  );
  const landing = [zone.x + Math.cos(meanAngle) * zone.radius * 0.35, zone.z + Math.sin(meanAngle) * zone.radius * 0.35];

  const roads = depots.map((d) => {
    const dx = Math.cos(d.unghi);
    const dz = Math.sin(d.unghi);
    const end = [d.x - dx * (d.length / 2 + 9), d.z - dz * (d.length / 2 + 9)];
    const exit = [zone.x + dx * (zone.radius + 14), zone.z + dz * (zone.radius + 14)];
    const start = [zone.x + dx * zone.radius * 0.32 - dz * 6, zone.z + dz * zone.radius * 0.32 + dx * 6];
    const pts = [start, exit];
    const segs = 3 + Math.floor(random() * 2);
    for (let k = 1; k < segs; k += 1) {
      const t = k / segs;
      const bend = (random() - 0.5) * 90 * Math.sin(Math.PI * t);
      pts.push([exit[0] + (end[0] - exit[0]) * t - dz * bend, exit[1] + (end[1] - exit[1]) * t + dx * bend]);
    }
    pts.push(end);
    return pts;
  });

  const forest = { x: zone.x + (random() - 0.5) * 40, z: zone.z + (random() - 0.5) * 40, rx: 220 + random() * 80, rz: 170 + random() * 70 };

  let lake = null;
  let stream = null;
  if (random() < 0.7) {
    let best = 0;
    let bestGap = -1;
    for (let k = 0; k < 24; k += 1) {
      const a = (k / 24) * Math.PI * 2;
      const gap = Math.min(...depots.map((d) => angleGap(a, d.unghi)));
      if (gap > bestGap) { bestGap = gap; best = a; }
    }
    const dist = zone.radius + 70 + random() * 60;
    const candidate = {
      x: zone.x + Math.cos(best) * dist, z: zone.z + Math.sin(best) * dist,
      rx: 30 + random() * 26, rz: 20 + random() * 14,
    };
    const clear = roads.every((road) => distanceToPolyline([candidate.x, candidate.z], road) > Math.max(candidate.rx, candidate.rz) + 18);
    if (clear) {
      lake = candidate;
      const out = [];
      let sx = lake.x + Math.cos(best) * (lake.rx + 4);
      let sz = lake.z + Math.sin(best) * (lake.rz + 4);
      let heading = best;
      for (let k = 0; k < 6; k += 1) {
        out.push([sx, sz]);
        heading += (random() - 0.5) * 0.8;
        sx += Math.cos(heading) * 26;
        sz += Math.sin(heading) * 26;
      }
      if (roads.every((road) => out.every((p) => distanceToPolyline(p, road) > 12))) stream = out;
    }
  }

  const conifer = 0.35 + random() * 0.5;
  const autumn = random() < 0.35;
  const delivered0 = volum
    ? Math.max(VOLUM_TRANSPORT * 3, Math.round(volum * (0.12 + random() * 0.33)))
    : VOLUM_TRANSPORT * (5 + Math.floor(random() * 30));
  const cutFraction = 0.2 + random() * 0.45;
  const extraTrucks = depots.length < 3 ? 1 : 0;

  return { seed, zone, ring, depots, roads, landing, forest, lake, stream, conifer, autumn, delivered0, cutFraction, extraTrucks };
}

export function sectorFeatures(plan, toLngLat) {
  const ellipse = ({ x, z, rx, rz }, steps = 64) => Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2;
    return toLngLat([x + Math.cos(angle) * rx, z + Math.sin(angle) * rz]);
  });
  return {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { kind: 'padure' }, geometry: { type: 'Polygon', coordinates: [ellipse(plan.forest)] } },
      { type: 'Feature', properties: { kind: 'za' }, geometry: { type: 'Polygon', coordinates: [plan.ring.map((p) => toLngLat(p))] } },
      ...plan.roads.map((road) => ({
        type: 'Feature', properties: { kind: 'drum' },
        geometry: { type: 'LineString', coordinates: curveOf(road).getSpacedPoints(80).map((p) => toLngLat([p.x, p.z])) },
      })),
    ],
  };
}

export function createSectorScene(plan, { onTreeCut, onDelivered } = {}) {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  scene.add(root);

  scene.add(new THREE.HemisphereLight('#ffffff', '#b8c2b3', 2.1));
  const sun = new THREE.DirectionalLight('#fff6e8', 2.4);
  sun.position.set(-0.6, 1, 0.45);
  scene.add(sun);

  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({
    color, roughness: 0.85, metalness: 0.02, flatShading: true, ...extra,
  });

  const random = seededRandom(plan.seed ^ 0x9e3779b9);
  const { zone, ring: zoneRing, forest, lake, stream, depots, roads } = plan;
  const roadCurves = roads.map(curveOf);
  const roadLines = roadCurves.map((c) => c.getSpacedPoints(60).map((p) => [p.x, p.z]));
  const nearRoad = (p, d) => roadLines.some((line) => distanceToPolyline(p, line) < d);
  const inLake = ([x, z], pad) => lake && ((x - lake.x) / (lake.rx + pad)) ** 2 + ((z - lake.z) / (lake.rz + pad)) ** 2 < 1;

  const treeSpots = [];
  let attempts = 0;
  while (treeSpots.length < 1600 && attempts < 45000) {
    attempts += 1;
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random());
    const x = forest.x + Math.cos(angle) * forest.rx * radius;
    const z = forest.z + Math.sin(angle) * forest.rz * radius;
    if (nearRoad([x, z], 14)) continue;
    if (depots.some((d) => Math.hypot(x - d.x, z - d.z) < d.length * 0.9 + 12)) continue;
    if (inLake([x, z], 9)) continue;
    if (stream && distanceToPolyline([x, z], stream) < 7) continue;
    const inZone = pointInPolygon([x, z], zoneRing);
    if (inZone && random() < 0.3) continue;
    const nearLake = lake && Math.hypot(x - lake.x, z - lake.z) < 130;
    const leafy = !inZone && random() > plan.conifer - (nearLake ? 0.25 : 0);
    treeSpots.push({
      x, z, inZone, leafy,
      height: leafy ? 7 + random() * 4 : 11 + random() * 7,
      radius: leafy ? 3.6 + random() * 1.8 : 3 + random() * 1.6,
      tilt: random(),
      sway: random() * Math.PI * 2,
    });
  }

  const crownGeometry = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(0.45, 0.5),
    new THREE.Vector2(0.74, 0.46), new THREE.Vector2(0, 1),
  ], 7);
  const trunkGeometry = new THREE.CylinderGeometry(0.35, 0.5, 1, 6).translate(0, 0.5, 0);
  const leafyGeometry = new THREE.IcosahedronGeometry(0.62, 1).translate(0, 0.55, 0);
  const crowns = new THREE.InstancedMesh(crownGeometry, material('#ffffff'), treeSpots.length);
  const leafyCrowns = new THREE.InstancedMesh(leafyGeometry, material('#ffffff'), treeSpots.length);
  const trunks = new THREE.InstancedMesh(trunkGeometry, material(COLORS.trunk), treeSpots.length);
  const stumps = new THREE.InstancedMesh(trunkGeometry, material(COLORS.stump), treeSpots.length);
  root.add(leafyCrowns, crowns, trunks, stumps);

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const color = new THREE.Color();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const swayQuaternion = new THREE.Quaternion();
  const swayAxis = new THREE.Vector3(0.8, 0, 0.6).normalize();

  function placeTree(index, fallAngle = 0, fallAxis = new THREE.Vector3(1, 0, 0), sway = 0) {
    const tree = treeSpots[index];
    quaternion.setFromAxisAngle(fallAxis, fallAngle);
    if (sway) quaternion.multiply(swayQuaternion.setFromAxisAngle(swayAxis, sway));
    const trunkHeight = 3.2;
    matrix.compose(new THREE.Vector3(tree.x, 0, tree.z), quaternion, new THREE.Vector3(1, trunkHeight, 1));
    trunks.setMatrixAt(index, matrix);
    const offset = new THREE.Vector3(0, trunkHeight - 0.5, 0).applyQuaternion(quaternion);
    matrix.compose(
      new THREE.Vector3(tree.x + offset.x, offset.y, tree.z + offset.z),
      quaternion,
      new THREE.Vector3(tree.radius, tree.height, tree.radius),
    );
    (tree.leafy ? leafyCrowns : crowns).setMatrixAt(index, matrix);
  }

  const leafyPalette = plan.autumn ? [...COLORS.leafy, ...COLORS.autumn] : COLORS.leafy;
  treeSpots.forEach((tree, index) => {
    placeTree(index);
    (tree.leafy ? crowns : leafyCrowns).setMatrixAt(index, hidden);
    crowns.setColorAt(index, color.set(COLORS.crowns[Math.floor(tree.tilt * COLORS.crowns.length)]));
    leafyCrowns.setColorAt(index, color.set(leafyPalette[Math.floor(tree.tilt * leafyPalette.length)]));
    stumps.setMatrixAt(index, hidden);
  });
  crowns.instanceColor.needsUpdate = true;
  leafyCrowns.instanceColor.needsUpdate = true;

  const groundGeometry = new THREE.CircleGeometry(1, 120).rotateX(-Math.PI / 2).scale(480, 1, 480).translate(zone.x, 0.05, zone.z);
  const groundColors = [];
  const groundPositions = groundGeometry.attributes.position;
  const phase = random() * 10;
  for (let i = 0; i < groundPositions.count; i += 1) {
    const gx = groundPositions.getX(i);
    const gz = groundPositions.getZ(i);
    const noise = Math.sin(gx * 0.045 + phase) * Math.cos(gz * 0.06) + Math.sin((gx + gz) * 0.021 - phase);
    color.set(COLORS.grass[Math.abs(Math.floor(noise * 2.2)) % COLORS.grass.length]);
    groundColors.push(color.r, color.g, color.b);
  }
  groundGeometry.setAttribute('color', new THREE.Float32BufferAttribute(groundColors, 3));
  root.add(new THREE.Mesh(groundGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));

  const clearing = new THREE.Mesh(
    new THREE.ShapeGeometry(new THREE.Shape(zoneRing.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2),
    material('#a88c66'),
  );
  clearing.position.y = 0.12;
  root.add(clearing);

  function ribbon(points, width, y) {
    const positions = [];
    points.forEach((point, index) => {
      const next = points[Math.min(index + 1, points.length - 1)];
      const prev = points[Math.max(index - 1, 0)];
      const dir = new THREE.Vector3().subVectors(next, prev).normalize();
      const w = typeof width === 'function' ? width(index) : width;
      positions.push(point.x - dir.z * w, y, point.z + dir.x * w, point.x + dir.z * w, y, point.z - dir.x * w);
    });
    const index = [];
    for (let i = 0; i < points.length - 1; i += 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }

  const roadMaterial = new THREE.MeshStandardMaterial({ color: '#d8ccb4', roughness: 1, side: THREE.DoubleSide });
  roadCurves.forEach((curve, i) => root.add(new THREE.Mesh(ribbon(curve.getSpacedPoints(110), 4, 0.2 + i * 0.01), roadMaterial)));

  const waterMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.water, roughness: 0.15, metalness: 0.25, flatShading: true, transparent: true, opacity: 0.92,
  });
  let waterSurface = null;
  let waterPositions = null;
  const waterInside = [];
  if (lake) {
    const shore = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(lake.rx + 7, 1, lake.rz + 7), material(COLORS.shore));
    shore.position.set(lake.x, 0.12, lake.z);
    root.add(shore);
    waterSurface = new THREE.Mesh(new THREE.PlaneGeometry(lake.rx * 2, lake.rz * 2, 40, 26).rotateX(-Math.PI / 2), waterMaterial);
    waterPositions = waterSurface.geometry.attributes.position;
    for (let i = 0; i < waterPositions.count; i += 1) {
      const inside = (waterPositions.getX(i) / lake.rx) ** 2 + (waterPositions.getZ(i) / lake.rz) ** 2 <= 1;
      waterInside.push(inside);
      if (!inside) waterPositions.setY(i, -2);
    }
    waterSurface.position.set(lake.x, 0.35, lake.z);
    root.add(waterSurface);
  }
  if (stream) {
    const points = curveOf(stream).getSpacedPoints(60);
    root.add(new THREE.Mesh(ribbon(points, (i) => 2.6 - i * 0.012, 0.3), waterMaterial));
  }

  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), material(COLORS.rock), 46);
  for (let i = 0; i < rocks.count; i += 1) {
    const onShore = lake && i < 22;
    const angle = random() * Math.PI * 2;
    let x = forest.x + (random() * 2 - 1) * forest.rx * 0.85;
    let z = forest.z + (random() * 2 - 1) * forest.rz * 0.8;
    if (onShore) {
      x = lake.x + Math.cos(angle) * (lake.rx + 5 + random() * 6);
      z = lake.z + Math.sin(angle) * (lake.rz + 5 + random() * 6);
    }
    const s = nearRoad([x, z], 8) ? 0 : (onShore ? 0.8 + random() * 1.6 : 1 + random() * 2.2);
    matrix.compose(new THREE.Vector3(x, s * 0.3, z), quaternion.setFromAxisAngle(swayAxis, random() * 3), new THREE.Vector3(s, s * 0.7, s * 1.2));
    rocks.setMatrixAt(i, matrix);
  }
  root.add(rocks);

  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1.4, 4).translate(0, 0.7, 0), material('#8fae62'), 900);
  for (let i = 0; i < tufts.count; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random());
    const x = forest.x + Math.cos(angle) * forest.rx * radius;
    const z = forest.z + Math.sin(angle) * forest.rz * radius;
    const s = nearRoad([x, z], 7) || inLake([x, z], 8) ? 0 : 0.7 + random() * 0.9;
    matrix.compose(new THREE.Vector3(x, 0, z), quaternion.identity(), new THREE.Vector3(s, s, s));
    tufts.setMatrixAt(i, matrix);
  }
  root.add(tufts);
  quaternion.identity();

  let windTime = 0;
  const falling = [];
  function updateWind(dt) {
    windTime += dt;
    const fallingSet = new Set(falling.map((item) => item.index));
    treeSpots.forEach((tree, index) => {
      if (tree.cut || fallingSet.has(index)) return;
      const gust = 0.5 + 0.5 * Math.sin(windTime * 0.35);
      placeTree(index, 0, undefined, Math.sin(windTime * 1.6 + tree.sway) * (0.025 + gust * 0.03));
    });
    crowns.instanceMatrix.needsUpdate = true;
    leafyCrowns.instanceMatrix.needsUpdate = true;
    trunks.instanceMatrix.needsUpdate = true;
    if (!waterSurface) return;
    for (let i = 0; i < waterPositions.count; i += 1) {
      if (!waterInside[i]) continue;
      const wx = waterPositions.getX(i);
      const wz = waterPositions.getZ(i);
      waterPositions.setY(i, Math.sin(wx * 0.25 + windTime * 1.8) * 0.18 + Math.cos(wz * 0.3 + windTime * 1.3) * 0.14);
    }
    waterPositions.needsUpdate = true;
    waterSurface.geometry.computeVertexNormals();
  }

  const cuttable = treeSpots
    .map((tree, index) => ({ tree, index }))
    .filter(({ tree }) => tree.inZone)
    .sort((a, b) => Math.hypot(a.tree.x - plan.landing[0], a.tree.z - plan.landing[1])
      - Math.hypot(b.tree.x - plan.landing[0], b.tree.z - plan.landing[1]));
  let nextCut = 0;
  let treesCut = 0;

  function cutTree() {
    if (nextCut >= cuttable.length) return;
    const { tree, index } = cuttable[nextCut];
    nextCut += 1;
    const axis = new THREE.Vector3(Math.cos(tree.tilt * 6.28), 0, Math.sin(tree.tilt * 6.28)).normalize();
    falling.push({ index, tree, axis, time: 0 });
  }

  const fenceHeight = 6;
  const fencePositions = [];
  for (let i = 0; i < zoneRing.length - 1; i += 1) {
    const [ax, az] = zoneRing[i];
    const [bx, bz] = zoneRing[i + 1];
    fencePositions.push(ax, 0, az, bx, 0, bz, bx, fenceHeight, bz, ax, 0, az, bx, fenceHeight, bz, ax, fenceHeight, az);
  }
  const fenceGeometry = new THREE.BufferGeometry();
  fenceGeometry.setAttribute('position', new THREE.Float32BufferAttribute(fencePositions, 3));
  root.add(new THREE.Mesh(fenceGeometry, new THREE.MeshBasicMaterial({
    color: COLORS.zone, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
  })));
  root.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(zoneRing.map(([x, z]) => new THREE.Vector3(x, fenceHeight, z))),
    new THREE.LineBasicMaterial({ color: COLORS.zone }),
  ));

  const logRadius = 0.5;
  const logGeometry = new THREE.CylinderGeometry(logRadius, logRadius, 10, 10).rotateZ(Math.PI / 2);
  const logMaterialArray = [material(COLORS.log), material(COLORS.logEnd), material(COLORS.logEnd)];
  const roofMaterial = material(COLORS.roof, {
    transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, metalness: 0.3, roughness: 0.5,
  });
  const ribMaterial = material(COLORS.rib, { metalness: 0.4 });
  const slabMaterial = material(COLORS.slab);

  const deposits = depots.map((d, depotIndex) => {
    const group = new THREE.Group();
    group.position.set(d.x, 0, d.z);
    group.rotation.y = Math.atan2(-Math.sin(d.unghi), Math.cos(d.unghi));
    root.add(group);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(d.length + 6, 0.4, d.width + 4), slabMaterial);
    slab.position.y = 0.2;
    group.add(slab);
    const roofGeometry = new THREE.CylinderGeometry(d.arch, d.arch, d.length, 28, 1, true, 0, Math.PI).rotateZ(Math.PI / 2);
    const roof = new THREE.Mesh(roofGeometry, roofMaterial);
    roof.position.y = 0.4;
    group.add(roof);
    const ribGeometry = new THREE.TorusGeometry(d.arch, 0.28, 5, 28, Math.PI).rotateY(Math.PI / 2);
    const ribs = Math.max(4, Math.round(d.length / 9));
    for (let i = 0; i <= ribs; i += 1) {
      const rib = new THREE.Mesh(ribGeometry, ribMaterial);
      rib.position.set(-d.length / 2 + (i * d.length) / ribs, 0.4, 0);
      group.add(rib);
    }
    const slots = [];
    const piles = Math.max(2, Math.floor((d.length - 6) / 13));
    for (let p = 0; p < piles; p += 1) {
      const offsetX = (p - (piles - 1) / 2) * 13;
      const rows = Math.floor(Math.min(10, d.arch * 0.75));
      for (let layer = 0; layer < 6; layer += 1) {
        const count = rows - layer;
        for (let i = 0; i < count; i += 1) {
          slots.push(new THREE.Vector3(offsetX, 0.4 + logRadius + layer * logRadius * 1.74, (i - (count - 1) / 2) * logRadius * 2.02));
        }
      }
    }
    const logs = slots.map(() => {
      const mesh = new THREE.Mesh(logGeometry, logMaterialArray);
      mesh.visible = false;
      group.add(mesh);
      return mesh;
    });
    const delivered = Math.round(plan.delivered0 * d.weight);
    const deposit = { index: depotIndex, group, slots, logs, drops: [], filled: 0, resetTimer: -1, delivered };
    const startFill = Math.min(slots.length - 4, Math.round((delivered / VOLUM_TRANSPORT) * 3));
    for (let i = 0; i < startFill; i += 1) {
      logs[i].visible = true;
      logs[i].position.copy(slots[i]);
      deposit.filled += 1;
    }
    return deposit;
  });

  function dropLog(deposit) {
    if (deposit.filled >= deposit.slots.length) return;
    const mesh = deposit.logs[deposit.filled];
    const target = deposit.slots[deposit.filled];
    deposit.filled += 1;
    mesh.visible = true;
    mesh.position.set(target.x, target.y + 11, target.z);
    mesh.scale.setScalar(0.01);
    mesh.rotation.set(0, (random() - 0.5) * 0.5, (random() - 0.5) * 0.3);
    deposit.drops.push({ mesh, target, velocity: 0, time: 0, bounced: false });
  }

  function updateDrops(deposit, dt) {
    const { drops, logs } = deposit;
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const drop = drops[i];
      drop.time += dt;
      drop.mesh.scale.setScalar(easeInOut(Math.min(1, drop.time / 0.25)));
      drop.velocity -= 32 * dt;
      drop.mesh.position.y += drop.velocity * dt;
      const settle = Math.min(1, drop.time / 0.9);
      drop.mesh.rotation.y *= 1 - settle * 0.2;
      drop.mesh.rotation.z *= 1 - settle * 0.2;
      if (drop.mesh.position.y <= drop.target.y) {
        drop.mesh.position.y = drop.target.y;
        if (!drop.bounced && Math.abs(drop.velocity) > 3) {
          drop.velocity = -drop.velocity * 0.22;
          drop.bounced = true;
        } else {
          drop.mesh.rotation.set(0, 0, 0);
          drop.mesh.scale.setScalar(1);
          drops.splice(i, 1);
        }
      }
    }
    if (deposit.filled >= deposit.slots.length && !drops.length && deposit.resetTimer < 0) deposit.resetTimer = 0;
    if (deposit.resetTimer >= 0) {
      deposit.resetTimer += dt;
      const sink = Math.min(1, Math.max(0, (deposit.resetTimer - 3) / 1.2));
      logs.forEach((mesh) => { mesh.scale.set(1, 1 - sink, 1 - sink); });
      if (sink >= 1) {
        logs.forEach((mesh) => { mesh.visible = false; mesh.scale.setScalar(1); });
        deposit.filled = 0;
        deposit.resetTimer = -1;
      }
    }
  }

  const wheelGeometry = new THREE.CylinderGeometry(0.62, 0.62, 0.5, 14).rotateX(Math.PI / 2);
  const cargoGeometry = new THREE.CylinderGeometry(0.42, 0.42, 7.6, 9).rotateZ(Math.PI / 2);
  const chassisMaterial = material(COLORS.chassis);
  const wheelMaterial = material(COLORS.wheel);
  const glassMaterial = material('#27313a', { roughness: 0.3, metalness: 0.4 });
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18, depthWrite: false });

  function buildTruck(cabColor) {
    const truck = new THREE.Group();
    root.add(truck);
    const body = new THREE.Group();
    body.scale.setScalar(1.8);
    truck.add(body);
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(12, 0.7, 2.5), chassisMaterial);
    chassis.position.set(0, 1.25, 0);
    body.add(chassis);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 2.5), material(cabColor));
    cab.position.set(4.9, 2.95, 0);
    body.add(cab);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 2.1), glassMaterial);
    windshield.position.set(6.22, 3.45, 0);
    body.add(windshield);
    const wheels = [];
    for (const x of [4.6, -1.6, -3.4, -4.9]) {
      for (const side of [-1.15, 1.15]) {
        const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
        wheel.position.set(x, 0.62, side);
        body.add(wheel);
        wheels.push(wheel);
      }
    }
    for (const x of [-5.3, -3, -0.7, 1.6]) {
      for (const side of [-1.2, 1.2]) {
        const stake = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.1, 0.15), chassisMaterial);
        stake.position.set(x, 2.6, side);
        body.add(stake);
      }
    }
    const cargo = [[-0.85, 0], [0, 0], [0.85, 0], [-0.42, 1], [0.42, 1], [0, 2]].map(([zOffset, layer]) => {
      const piece = new THREE.Mesh(cargoGeometry, logMaterialArray);
      piece.position.set(-1.85, 2.05 + layer * 0.74, zOffset);
      body.add(piece);
      return piece;
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.6).rotateX(-Math.PI / 2), shadowMaterial);
    shadow.position.y = 0.05;
    body.add(shadow);
    return { truck, wheels, cargo };
  }

  const routesForTrucks = depots.map((_, i) => i);
  for (let k = 0; k < plan.extraTrucks; k += 1) routesForTrucks.push(0);

  const trucks = routesForTrucks.map((depotIndex, i) => {
    const parts = buildTruck(CULORI_CAMIOANE[i % CULORI_CAMIOANE.length].hex);
    const curve = roadCurves[depotIndex];
    const length = curve.getLength();
    const travel = Math.max(10, Math.min(24, length / (15 + random() * 6)));
    const phases = [
      { name: 'loading', duration: 3.5 + random() * 2.5 },
      { name: 'to-depot', duration: travel },
      { name: 'unloading', duration: 3 + random() },
      { name: 'to-forest', duration: travel * (0.85 + random() * 0.2) },
    ];
    const t = {
      ...parts, depotIndex, curve, length, phases,
      color: CULORI_CAMIOANE[i % CULORI_CAMIOANE.length],
      phaseIndex: i === 0 ? 1 : Math.floor(random() * 4),
      phaseTime: 0, heading: null, targetHeading: 0, wheelTurn: 0, lastU: 0,
      events: { cuts: 0, drops: 0 },
      side: i === 0 ? 0 : (i % 2 ? 1 : -1) * 2.2,
    };
    t.phaseTime = random() * t.phases[t.phaseIndex].duration * 0.8;
    return t;
  });

  function setCargo(t, fraction) {
    const visible = Math.round(fraction * t.cargo.length);
    t.cargo.forEach((piece, index) => { piece.visible = index < visible; });
  }

  function placeTruck(t, u, reverse) {
    const point = t.curve.getPointAt(u);
    const tangent = t.curve.getTangentAt(u);
    if (reverse) tangent.negate();
    t.truck.position.set(point.x - tangent.z * t.side, 0, point.z + tangent.x * t.side);
    t.targetHeading = Math.atan2(-tangent.z, tangent.x);
  }

  function steer(t, dt) {
    if (t.heading === null) t.heading = t.targetHeading;
    const delta = Math.atan2(Math.sin(t.targetHeading - t.heading), Math.cos(t.targetHeading - t.heading));
    t.heading += delta * Math.min(1, dt * 3.2);
    t.truck.rotation.y = t.heading;
  }

  const totalDelivered = () => deposits.reduce((s, d) => s + d.delivered, 0);

  function updateTruck(t, dt) {
    t.phaseTime += dt;
    const phaseNow = t.phases[t.phaseIndex];
    const k = Math.min(1, t.phaseTime / phaseNow.duration);
    if (phaseNow.name === 'loading') {
      placeTruck(t, 0, false);
      const target = Math.floor(k * 3);
      while (t.events.cuts < target) { cutTree(); t.events.cuts += 1; }
      setCargo(t, k);
    } else if (phaseNow.name === 'unloading') {
      placeTruck(t, 1, false);
      const target = Math.floor(k * 9);
      while (t.events.drops < target) { dropLog(deposits[t.depotIndex]); t.events.drops += 1; }
      setCargo(t, 1 - k);
    } else {
      const reverse = phaseNow.name === 'to-forest';
      const eased = easeInOut(k);
      const u = reverse ? 1 - eased : eased;
      placeTruck(t, u, reverse);
      setCargo(t, reverse ? 0 : 1);
      t.wheelTurn += (Math.abs(u - t.lastU) * t.length) / 0.62;
      t.lastU = u;
    }
    steer(t, dt);
    t.wheels.forEach((wheel) => { wheel.rotation.z = -t.wheelTurn; });
    if (k >= 1) {
      if (phaseNow.name === 'unloading') {
        deposits[t.depotIndex].delivered += VOLUM_TRANSPORT;
        onDelivered?.(totalDelivered(), t.depotIndex, deposits[t.depotIndex].delivered);
      }
      t.phaseIndex = (t.phaseIndex + 1) % t.phases.length;
      t.phaseTime = 0;
      t.events.cuts = 0;
      t.events.drops = 0;
      t.lastU = t.phases[t.phaseIndex].name === 'to-forest' ? 1 : 0;
    }
  }

  function updateFalling(dt) {
    for (let i = falling.length - 1; i >= 0; i -= 1) {
      const item = falling[i];
      item.time += dt;
      const k = Math.min(1, item.time / 1.4);
      placeTree(item.index, (k * k) * (Math.PI / 2 - 0.08), item.axis);
      if (k >= 1) {
        item.tree.cut = true;
        crowns.setMatrixAt(item.index, hidden);
        leafyCrowns.setMatrixAt(item.index, hidden);
        trunks.setMatrixAt(item.index, hidden);
        matrix.compose(new THREE.Vector3(item.tree.x, 0, item.tree.z), new THREE.Quaternion(), new THREE.Vector3(1.1, 0.7, 1.1));
        stumps.setMatrixAt(item.index, matrix);
        stumps.instanceMatrix.needsUpdate = true;
        falling.splice(i, 1);
        treesCut += 1;
        onTreeCut?.(treesCut);
      }
    }
    if (falling.length) {
      crowns.instanceMatrix.needsUpdate = true;
      trunks.instanceMatrix.needsUpdate = true;
    }
  }

  for (let i = 0; i < Math.floor(cuttable.length * plan.cutFraction); i += 1) {
    const { tree, index } = cuttable[nextCut];
    nextCut += 1;
    tree.cut = true;
    crowns.setMatrixAt(index, hidden);
    leafyCrowns.setMatrixAt(index, hidden);
    trunks.setMatrixAt(index, hidden);
    matrix.compose(new THREE.Vector3(tree.x, 0, tree.z), new THREE.Quaternion(), new THREE.Vector3(1.1, 0.7, 1.1));
    stumps.setMatrixAt(index, matrix);
  }
  treesCut = nextCut;

  trucks.forEach((t) => {
    const p = t.phases[t.phaseIndex].name;
    if (p === 'loading') { placeTruck(t, 0, false); setCargo(t, 0); }
    else if (p === 'unloading') { placeTruck(t, 1, false); setCargo(t, 1); }
    else { placeTruck(t, p === 'to-forest' ? 1 : 0, p === 'to-forest'); setCargo(t, p === 'to-forest' ? 0 : 1); }
    t.lastU = p === 'to-forest' ? 1 : 0;
    steer(t, 0);
  });

  const onRoad = (t) => t.phases[t.phaseIndex].name === 'to-depot' || t.phases[t.phaseIndex].name === 'to-forest';

  return {
    scene,
    root,
    plan,
    trucks: trucks.map((t) => ({ culoare: t.color, depozit: t.depotIndex })),
    initial: { treesCut, delivered: totalDelivered(), depozite: deposits.map((d) => d.delivered) },
    anchors: {
      depots: depots.map((d) => new THREE.Vector3(d.x, d.arch + 12, d.z)),
      truck: (i = 0) => new THREE.Vector3(trucks[i].truck.position.x, 9, trucks[i].truck.position.z),
      truckPosition: (i = 0) => [trucks[i].truck.position.x, trucks[i].truck.position.z],
      truckOnRoad: (i = 0) => onRoad(trucks[i]),
      center: () => {
        const xs = [zone.x, ...depots.map((d) => d.x)];
        const zs = [zone.z, ...depots.map((d) => d.z)];
        return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
      },
      spread: () => Math.max(...depots.map((d) => Math.hypot(d.x - zone.x, d.z - zone.z))),
    },
    update(dt) {
      const step = Math.min(dt, 0.05);
      trucks.forEach((t) => updateTruck(t, step));
      updateWind(step);
      updateFalling(step);
      deposits.forEach((d) => updateDrops(d, step));
    },
    dispose() {
      scene.traverse((object) => {
        object.geometry?.dispose();
        const mats = Array.isArray(object.material) ? object.material : [object.material];
        mats.forEach((m) => m?.dispose?.());
      });
    },
  };
}
