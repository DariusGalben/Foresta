import * as maplibregl from 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.20.0/dist/maplibre-gl.mjs';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { createSectorScene, planSector, sectorFeatures, seedDin } from './sector-scena.js';
import { createTerrainBlock } from './sector-bloc.js';
import { api } from './date.js';
import { scoruriJudete, zoneAfectate, traseeJudet, traseeInZona, depoziteDinTrasee } from './presiune.js';
import {
  initNav, showState, fmt, fmt1, escapeHtml, baseMapStyle, onThemeChange, rememberBaseStyle, swapBaseStyle,
} from './common.js';

initNav();

const ROMANIA = [[20.2, 43.6], [29.75, 48.3]];
const SECTOR_VIEW = { zoom: 15.75, pitch: 58, bearing: -15 };
const BLOCK_HALF = 6000;
const BLOCK_OFFSET = [1500, -1000];
const BLOCK_VIEW = { zoom: 10.85, pitch: 56, bearing: -22 };
const VOLUM_CAMION = 25;

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const body = document.body;
const stateBox = document.querySelector('#map-state');
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

let scores = new Map();
let countyGeo = null;
let currentCounty = null;
let currentZone = null;
let countyRoutes = [];
let zoneMarkers = [];

let origin = maplibregl.MercatorCoordinate.fromLngLat([24.9, 45.38], 0);
let meter = origin.meterInMercatorCoordinateUnits();
const toLngLat = ([x, z], base = origin) => {
  const lngLat = new maplibregl.MercatorCoordinate(base.x + x * meter, base.y + z * meter, 0).toLngLat();
  return [lngLat.lng, lngLat.lat];
};
const toLocal = ([lon, lat], base) => {
  const m = maplibregl.MercatorCoordinate.fromLngLat([lon, lat], 0);
  return [(m.x - base.x) / meter, (m.y - base.y) / meter];
};

const rotateX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
const localMatrix = (base) => new THREE.Matrix4()
  .makeTranslation(base.x, base.y, 0)
  .scale(new THREE.Vector3(meter, -meter, meter))
  .multiply(rotateX);
let modelMatrix = localMatrix(origin);
let blockOrigin = origin;
let blockMatrix = modelMatrix;

let map;
try {
  map = new maplibregl.Map({
    container: 'map',
    style: baseMapStyle(),
    bounds: ROMANIA,
    fitBoundsOptions: { padding: 40 },
    maxPitch: 75,
    attributionControl: { compact: true },
    canvasContextAttributes: { antialias: true },
  });
} catch (error) {
  showState(stateBox, 'error', 'Browserul nu poate afișa harta 3D (WebGL indisponibil).');
  throw error;
}
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
showState(stateBox, 'loading', 'Se încarcă harta…');
map.on('error', (event) => console.error(event?.error ?? event));

const labels = { depot: document.querySelector('#label-depot'), truck: document.querySelector('#label-truck') };
const metrics = {
  trees: document.querySelector('#m-trees'),
  volume: document.querySelector('#m-volume'),
  real: document.querySelector('#m-real'),
  trucks: document.querySelector('#m-camioane'),
};
const truckList = document.querySelector('#sector-camioane');
let depotLabels = [];
let sector = null;
let sectorKey = null;
let realDepots = [];

function bump(element, text) {
  element.textContent = text;
  element.classList.remove('is-bumped');
  void element.offsetWidth;
  element.classList.add('is-bumped');
}

function onDelivered(total, depotIndex, value) {
  metrics.volume.textContent = `${fmt(total)} m³`;
  const label = depotLabels[depotIndex];
  if (label) bump(label.querySelector('.float-label__value'), `${fmt(value)} m³`);
}

function makeDepotLabels() {
  depotLabels.forEach((label) => label.remove());
  depotLabels = sector.plan.depots.map((depot, i) => {
    const label = labels.depot.cloneNode(true);
    label.removeAttribute('id');
    label.querySelector('.float-label__value').removeAttribute('id');
    label.querySelector('.float-label__value').textContent = `${fmt(sector.initial.depozite[i])} m³`;
    const dots = sector.trucks.filter((t) => t.depozit === i)
      .map((t) => `<i style="background:${t.culoare.hex}"></i>`).join('');
    label.querySelector('.float-label__caption').innerHTML = `<span class="float-label__dots">${dots}</span>depozitul ${i + 1}`;
    labels.depot.after(label);
    return label;
  });
}

function buildSector() {
  const zone = currentZone ?? {};
  const key = `${zone.lon}|${zone.lat}|${zone.nume}|${realDepots.length}`;
  if (sector && sectorKey === key) return;
  sector?.dispose();
  sectorKey = key;
  const plan = planSector({
    seed: seedDin(zone.nume ?? '', (zone.lon ?? 0).toFixed(4), (zone.lat ?? 0).toFixed(4)),
    depozite: realDepots,
    volum: zone.volum,
  });
  sector = createSectorScene(plan, {
    onTreeCut: (count) => { metrics.trees.textContent = fmt(count); },
    onDelivered,
  });
  metrics.trees.textContent = fmt(sector.initial.treesCut);
  metrics.volume.textContent = `${fmt(sector.initial.delivered)} m³`;
  makeDepotLabels();
  labels.truck.textContent = `Camionul ${sector.trucks[0].culoare.nume}`;
  const reale = plan.depots.filter((d) => d.real).length;
  truckList.innerHTML = sector.trucks.map((t, i) => `<li><i style="background:${t.culoare.hex}"></i>Camionul ${t.culoare.nume}${i === 0 ? ' (urmărit)' : ''}, spre depozitul ${t.depozit + 1}</li>`).join('');
  document.querySelector('#sector-depozite-nota').textContent = reale
    ? `${reale} din ${plan.depots.length} depozite sunt puse în direcția în care merg camioanele reale din zonă (date GPS). Distanțele sunt micșorate ca să încapă în imagine.`
    : 'În apropiere nu sunt trasee GPS cu depozit, așa că direcțiile depozitelor sunt alese de simulare.';
  map.getSource('sector')?.setData(sectorGeo());
}

const camera = new THREE.Camera();
const blockCamera = new THREE.Camera();
const clock = new THREE.Clock();
const projected = new THREE.Vector3();
const blockScene = new THREE.Scene();
blockScene.add(new THREE.HemisphereLight('#ffffff', '#8d7a66', 1.7));
const blockSun = new THREE.DirectionalLight('#fff4e2', 2.4);
blockSun.position.set(-0.5, 0.8, -0.3);
blockScene.add(blockSun);
let block = null;
let blockOpacity = 0;
let blockTarget = 0;
let blockRequest = 0;
const blockZa = document.querySelector('#bloc-za');

function placeLabel(element, point, cam) {
  projected.copy(point).applyMatrix4(cam.projectionMatrix);
  const canvas = map.getCanvas();
  const visible = projected.z < 1 && Math.abs(projected.x) < 1.1 && Math.abs(projected.y) < 1.1;
  element.classList.toggle('is-visible', visible);
  if (!visible) return;
  const x = ((projected.x + 1) / 2) * canvas.clientWidth;
  const y = ((1 - projected.y) / 2) * canvas.clientHeight;
  element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
}

const sceneLayer = {
  id: 'scena-3d',
  type: 'custom',
  renderingMode: '3d',
  onAdd(mapInstance, gl) {
    this.renderer = new THREE.WebGLRenderer({ canvas: mapInstance.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
  },
  render(gl, args) {
    const mode = body.dataset.mode;
    const dt = Math.min(clock.getDelta(), 0.05);
    const inSector = mode === 'sector' && sector;
    if (sector) sector.root.visible = Boolean(inSector);
    if (inSector) sector.update(dt);

    const mainMatrix = new THREE.Matrix4().fromArray(args.defaultProjectionData.mainMatrix);
    camera.projectionMatrix = mainMatrix.clone().multiply(modelMatrix);
    blockCamera.projectionMatrix = mainMatrix.clone().multiply(blockMatrix);
    this.renderer.resetState();

    let fading = false;
    if (block && blockOpacity !== blockTarget) {
      const next = blockOpacity + (blockTarget - blockOpacity) * Math.min(1, dt * 5);
      blockOpacity = Math.abs(blockTarget - next) < 0.02 ? blockTarget : next;
      block.setOpacity(blockOpacity);
      fading = true;
    }
    if (block && blockOpacity > 0.01) {
      block.update(dt);
      this.renderer.render(blockScene, blockCamera);
    }
    if (inSector) this.renderer.render(sector.scene, camera);

    if (mode === 'bloc' && block && blockOpacity > 0.6) placeLabel(blockZa, block.zaAnchor, blockCamera);
    else blockZa.classList.remove('is-visible');

    if (inSector) {
      depotLabels.forEach((label, i) => placeLabel(label, sector.anchors.depots[i], camera));
      if (sector.anchors.truckOnRoad()) placeLabel(labels.truck, sector.anchors.truck(), camera);
      else labels.truck.classList.remove('is-visible');
    }
    if (inSector || fading || mode === 'bloc') map.triggerRepaint();
  },
};

const LEVEL_COLORS = () => ({ ridicat: css('--accent'), mediu: css('--amber'), scazut: css('--forest') });

function countyFillColor() {
  const c = LEVEL_COLORS();
  return ['match', ['coalesce', ['feature-state', 'nivel'], 'necunoscut'],
    'ridicat', c.ridicat, 'mediu', c.mediu, 'scazut', c.scazut, css('--outside')];
}

function countyLineColor() {
  return ['case', ['boolean', ['feature-state', 'selectat'], false], css('--ink'), css('--surface')];
}

function addLayers() {
  const before = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
  map.addSource('judete', { type: 'geojson', data: countyGeo ?? { type: 'FeatureCollection', features: [] }, promoteId: 'denumire' });
  map.addLayer({
    id: 'judete-fill', type: 'fill', source: 'judete',
    paint: {
      'fill-color': countyFillColor(),
      'fill-opacity': ['case',
        ['boolean', ['feature-state', 'selectat'], false], 0.06,
        ['boolean', ['feature-state', 'hover'], false], 0.62, 0.42],
      'fill-opacity-transition': { duration: 400 },
    },
  }, before);
  map.addLayer({
    id: 'judete-line', type: 'line', source: 'judete',
    paint: { 'line-color': countyLineColor(), 'line-width': ['case', ['boolean', ['feature-state', 'selectat'], false], 2, 0.8] },
  }, before);

  map.addSource('trasee', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'trasee-line', type: 'line', source: 'trasee',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': css('--ink-soft'), 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 1.4, 12, 3.5], 'line-opacity': 0.75 },
  }, before);
  map.addSource('depozite', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'depozite-circle', type: 'circle', source: 'depozite',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['get', 'n'], 1, 5, 10, 10],
      'circle-color': '#8d8f8a',
      'circle-stroke-color': css('--surface'),
      'circle-stroke-width': 2,
    },
  });
  map.addSource('camioane', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'camioane-circle', type: 'circle', source: 'camioane',
    paint: { 'circle-radius': 4.5, 'circle-color': css('--ink'), 'circle-stroke-color': css('--surface'), 'circle-stroke-width': 1.5 },
  });

  map.addSource('sector', { type: 'geojson', data: sectorGeo() });
  map.addLayer({
    id: 'sector-padure', type: 'fill', source: 'sector', filter: ['==', ['get', 'kind'], 'padure'],
    paint: { 'fill-color': '#7fa877', 'fill-opacity': 0.55 },
  }, before);
  map.addLayer({
    id: 'sector-za', type: 'fill', source: 'sector', filter: ['==', ['get', 'kind'], 'za'],
    paint: { 'fill-color': '#b89a74', 'fill-opacity': 0.75 },
  }, before);
  map.addLayer({
    id: 'sector-drum', type: 'line', source: 'sector', filter: ['==', ['get', 'kind'], 'drum'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#d8ccb4', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 13, 1.5, 17, 14, 19, 56] },
  }, before);
  map.addLayer(sceneLayer);
}

function sectorGeo() {
  return sector ? sectorFeatures(sector.plan, (p) => toLngLat(p)) : { type: 'FeatureCollection', features: [] };
}

const GROUPS = {
  judete: ['judete-fill', 'judete-line'],
  trasee: ['trasee-line', 'depozite-circle', 'camioane-circle'],
  sector: ['sector-padure', 'sector-za', 'sector-drum'],
};

function setVisible(ids, visible) {
  ids.forEach((id) => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none'); });
}

const cards = {
  tara: document.querySelector('.card--intro'),
  judet: document.querySelector('#judet-panel'),
  bloc: document.querySelector('#bloc-panel'),
  sector: document.querySelector('#sector-panel'),
};
const mapElement = document.querySelector('#map');

function setMode(mode) {
  body.dataset.mode = mode;
  Object.entries(cards).forEach(([key, card]) => { card.hidden = key !== mode; });
  const floating = mode === 'bloc';

  setVisible(map.__baseIds ? [...map.__baseIds.layers] : [], !floating);
  setVisible(GROUPS.judete, mode === 'tara' || mode === 'judet');
  setVisible(GROUPS.trasee, mode === 'judet');
  setVisible(GROUPS.sector, mode === 'sector');
  mapElement.classList.toggle('is-sky', floating);
  blockTarget = floating ? 1 : 0;
  zoneMarkers.forEach((marker) => marker.getElement().classList.toggle('is-hidden', mode !== 'judet'));
  if (mode !== 'sector') {
    labels.depot.classList.remove('is-visible');
    depotLabels.forEach((label) => label.classList.remove('is-visible'));
    labels.truck.classList.remove('is-visible');
  }
  if (mode === 'judet') startTrucks();
  else stopTrucks();
  map.triggerRepaint();
}

let programmaticMove = false;
function fly(options, then) {
  stopCamera();
  programmaticMove = true;
  map.flyTo({ essential: true, ...options, duration: reduceMotion ? 0 : options.duration });
  map.once('moveend', () => {
    programmaticMove = false;
    then?.();
  });
}

function fitZoom(zoom) {
  return window.innerWidth <= 760 ? zoom - 0.9 : zoom;
}

function sidePadding() {
  return window.innerWidth > 760
    ? { left: 380, right: 40, top: 40, bottom: 40 }
    : { left: 10, right: 10, top: 10, bottom: 320 };
}

async function loadCountry() {
  countyGeo = await api('/straturi/judete', { zoom: 6 });
  map.getSource('judete')?.setData(countyGeo);
  showState(stateBox, 'loading', 'Se calculează presiunea pe județe…');
  scores = await scoruriJudete();
  for (const [judet, row] of scores) map.setFeatureState({ source: 'judete', id: judet }, { nivel: row.nivel });
  stateBox.innerHTML = '';
  renderRanking();
}

function renderRanking() {
  const list = document.querySelector('#ranking');
  const top = [...scores.values()].filter((row) => Number.isFinite(row.scor)).sort((a, b) => b.scor - a.scor).slice(0, 5);
  list.innerHTML = top.map((row) => `
    <li><button type="button" data-judet="${escapeHtml(row.judet)}">
      <i class="dot dot--${row.nivel}" aria-hidden="true"></i><span>${escapeHtml(row.judet)}</span><b>${fmt1(row.scor)}</b>
    </button></li>`).join('');
  list.querySelectorAll('button').forEach((button) => button.addEventListener('click', () => goCounty(button.dataset.judet)));
}

function goCountry() {
  if (currentCounty) map.setFeatureState({ source: 'judete', id: currentCounty.judet }, { selectat: false });
  currentCounty = null;
  setMode('tara');
  fly({
    center: [25, 45.95],
    zoom: map.cameraForBounds(ROMANIA, { padding: 40 })?.zoom ?? 6,
    pitch: 0, bearing: 0, padding: { left: 0, right: 0, top: 0, bottom: 0 }, duration: 2200,
  });
}

function boundsOf(geometry) {
  const bounds = new maplibregl.LngLatBounds();
  const walk = (coords) => (typeof coords[0] === 'number' ? bounds.extend(coords) : coords.forEach(walk));
  walk(geometry.coordinates);
  return bounds;
}

async function goCounty(judet, { move = true } = {}) {
  const row = scores.get(judet);
  if (!row) return;
  if (currentCounty) map.setFeatureState({ source: 'judete', id: currentCounty.judet }, { selectat: false });
  currentCounty = row;
  map.setFeatureState({ source: 'judete', id: judet }, { selectat: true });
  setMode('judet');
  renderCountyCard(row);
  const feature = countyGeo?.features.find((f) => f.properties.denumire === judet);
  if (move && feature) {
    const view = map.cameraForBounds(boundsOf(feature.geometry), { padding: sidePadding() });
    fly({ center: view.center, zoom: view.zoom, pitch: 35, bearing: 0, duration: 2400 });
  }

  const list = document.querySelector('#zone-list');
  showState(list, 'loading', 'Se caută zonele afectate…');
  zoneMarkers.forEach((marker) => marker.remove());
  zoneMarkers = [];
  map.getSource('trasee').setData({ type: 'FeatureCollection', features: [] });
  map.getSource('depozite').setData({ type: 'FeatureCollection', features: [] });
  truckPaths = [];

  const [zones, routes] = await Promise.allSettled([zoneAfectate(row.directie), traseeJudet(judet)]);
  if (currentCounty !== row) return;

  if (routes.status === 'fulfilled') {
    countyRoutes = routes.value;
    map.getSource('trasee').setData({ type: 'FeatureCollection', features: countyRoutes });
    map.getSource('depozite').setData({
      type: 'FeatureCollection',
      features: depoziteDinTrasee(countyRoutes).map((d) => ({
        type: 'Feature', properties: { id: d.id, n: d.n }, geometry: { type: 'Point', coordinates: [d.lon, d.lat] },
      })),
    });
    prepareTrucks();
  }
  renderCountyMetrics(row, routes.status === 'fulfilled' ? countyRoutes.length : null);

  if (zones.status === 'rejected' || !zones.value.length) {
    showState(list, zones.status === 'rejected' ? 'error' : 'empty',
      zones.status === 'rejected'
        ? `Zonele nu s-au putut încărca: ${zones.reason.message}`
        : 'Nu există tăieri localizate în zone protejate în acest județ.');
    return;
  }
  const zonesList = zones.value.map((zone) => ({ ...zone, judet }));
  list.innerHTML = zonesList.map((zone, index) => `
    <li><button type="button" data-index="${index}">
      <i class="dot dot--${zone.nivel}" aria-hidden="true"></i><span>${escapeHtml(zone.nume)}</span><b>${fmt(zone.volum)} m³</b>
    </button></li>`).join('');
  list.querySelectorAll('button').forEach((button) => button.addEventListener('click', () => goBlock(zonesList[button.dataset.index])));
  zoneMarkers = zonesList.map(makeZoneMarker);
  if (body.dataset.mode !== 'judet') zoneMarkers.forEach((marker) => marker.getElement().classList.add('is-hidden'));
}

function renderCountyCard(row) {
  document.querySelector('#judet-title').textContent = row.judet;
  const label = { ridicat: 'presiune mare', mediu: 'presiune medie', scazut: 'presiune mică', necunoscut: 'date insuficiente' }[row.nivel];
  document.querySelector('#judet-score').innerHTML = Number.isFinite(row.scor)
    ? `<strong>${fmt1(row.scor)}</strong><span>din 100</span><span class="chip-level chip-level--${row.nivel}">${label}</span>`
    : `<span class="chip-level chip-level--scazut">${label}</span>`;
  renderCountyMetrics(row, null);
}

function renderCountyMetrics(row, nrTrasee) {
  const value = (v) => (Number.isFinite(v) ? `${fmt1(v)}%` : 'lipsă');
  document.querySelector('#judet-metrics').innerHTML = `
    <div><dt>Lemn tăiat în zone protejate</dt><dd>${value(row.C)}</dd></div>
    <div><dt>Lemn vândut din zone protejate</dt><dd>${value(row.E)}</dd></div>
    <div><dt>Camioane prin zone protejate</dt><dd>${value(row.F)}</dd></div>
    ${nrTrasee !== null ? `<div><dt>Trasee GPS din pădure (eșantion)</dt><dd>${fmt(nrTrasee)}</dd></div>` : ''}`;
}

function makeZoneMarker(zone) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = `za-marker za-marker--${zone.nivel}`;
  element.setAttribute('aria-label', `${zone.nume}, ${fmt(zone.volum)} m³. Deschide zona în 3D`);
  element.innerHTML = `<span class="za-marker__pulse" aria-hidden="true"></span><span class="za-marker__dot">ZA</span><span class="za-marker__name">${escapeHtml(zone.nume)}</span>`;
  element.addEventListener('click', () => goBlock(zone));
  return new maplibregl.Marker({ element }).setLngLat([zone.lon, zone.lat]).addTo(map);
}

let truckPaths = [];
let truckFrame = 0;
let truckStart = 0;
function prepareTrucks() {
  truckPaths = countyRoutes.map((route, index) => {
    const coords = route.geometry.coordinates;
    const cumulative = [0];
    for (let i = 1; i < coords.length; i += 1) {
      cumulative.push(cumulative[i - 1] + Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]));
    }
    return { coords, cumulative, total: cumulative[cumulative.length - 1], phase: (index * 0.137) % 1 };
  }).filter((path) => path.total > 0);
}

function truckPosition(path, t) {
  const target = t * path.total;
  let i = 1;
  while (i < path.cumulative.length - 1 && path.cumulative[i] < target) i += 1;
  const a = path.coords[i - 1];
  const b = path.coords[i];
  const k = (target - path.cumulative[i - 1]) / (path.cumulative[i] - path.cumulative[i - 1] || 1);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

function truckStep(time) {
  if (!truckStart) truckStart = time;
  const seconds = (time - truckStart) / 1000;
  map.getSource('camioane')?.setData({
    type: 'FeatureCollection',
    features: truckPaths.map((path) => ({
      type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: truckPosition(path, (seconds / 40 + path.phase) % 1) },
    })),
  });
  truckFrame = requestAnimationFrame(truckStep);
}

function startTrucks() {
  if (truckFrame || reduceMotion) return;
  truckStart = 0;
  truckFrame = requestAnimationFrame(truckStep);
}

function stopTrucks() {
  cancelAnimationFrame(truckFrame);
  truckFrame = 0;
}

function clipRoutes(routes, base, half) {
  const segments = [];
  for (const route of routes) {
    let current = [];
    for (const coord of route.geometry.coordinates) {
      const [x, z] = toLocal(coord, base);
      if (Math.abs(x) < half * 0.98 && Math.abs(z) < half * 0.98) current.push([x, z]);
      else {
        if (current.length > 1) segments.push(current);
        current = [];
      }
    }
    if (current.length > 1) segments.push(current);
  }
  return segments.sort((a, b) => b.length - a.length).slice(0, 12);
}

async function goBlock(zone, { move = true } = {}) {
  if (!zone) return;
  currentZone = zone;
  const request = ++blockRequest;
  origin = maplibregl.MercatorCoordinate.fromLngLat([zone.lon, zone.lat], 0);
  meter = origin.meterInMercatorCoordinateUnits();
  modelMatrix = localMatrix(origin);
  blockOrigin = new maplibregl.MercatorCoordinate(origin.x + BLOCK_OFFSET[0] * meter, origin.y + BLOCK_OFFSET[1] * meter, 0);
  blockMatrix = localMatrix(blockOrigin);
  realDepots = [];
  sectorKey = null;

  stopCamera();
  setMode('bloc');
  const color = zone.nivel === 'mediu' ? css('--amber') : css('--accent');
  blockZa.classList.toggle('za-marker--mediu', zone.nivel === 'mediu');
  document.querySelector('#bloc-title').textContent = zone.nume;
  document.querySelector('#bloc-text').textContent = `${zone.judet ? `Județul ${zone.judet}. ` : ''}Relief real, colorat după altitudine, pe 12 × 12 km. Cercul marchează zona afectată: apasă pe marcaj ca să intri în sector.`;
  document.querySelector('#bloc-volum').textContent = zone.volum ? `${fmt(zone.volum)} m³` : 'necunoscut';
  document.querySelector('#bloc-altitudine').textContent = '…';
  document.querySelector('#bloc-trasee').textContent = '…';
  document.querySelector('#bloc-leave').textContent = zone.judet && scores.has(zone.judet) ? 'Înapoi la județ' : 'Toată țara';
  metrics.real.textContent = zone.volum ? `${fmt(zone.volum)} m³` : 'necunoscut';
  metrics.trucks.textContent = zone.volum ? fmt(Math.ceil(zone.volum / VOLUM_CAMION)) : 'necunoscut';
  document.querySelector('#sector-title').textContent = zone.nume;

  if (move) {
    fly({
      center: toLngLat([0, 0], blockOrigin), ...BLOCK_VIEW, zoom: fitZoom(BLOCK_VIEW.zoom), padding: sidePadding(), duration: 3200, curve: 1.5,
    }, () => { if (body.dataset.mode === 'bloc') startCamera('orbit'); });
  }

  if (block) {
    blockScene.remove(block.group);
    block.dispose();
    block = null;
    blockOpacity = 0;
  }
  showState(stateBox, 'loading', 'Se încarcă relieful și traseele…');
  try {
    const sw = toLngLat([-BLOCK_HALF, BLOCK_HALF], blockOrigin);
    const ne = toLngLat([BLOCK_HALF, -BLOCK_HALF], blockOrigin);
    const routes = await traseeInZona([sw[0], sw[1], ne[0], ne[1]]).catch(() => []);
    if (request !== blockRequest) return;
    realDepots = depoziteDinTrasee(routes).map((d) => {
      const [x, z] = toLocal([d.lon, d.lat], origin);
      return { unghi: Math.atan2(z, x), n: d.n, dist: Math.hypot(x, z) };
    }).filter((d) => d.dist > 300);
    const depots = depoziteDinTrasee(routes)
      .map((d) => toLocal([d.lon, d.lat], blockOrigin))
      .filter(([x, z]) => Math.abs(x) < BLOCK_HALF * 0.95 && Math.abs(z) < BLOCK_HALF * 0.95)
      .map(([x, z]) => ({ x, z }));
    const result = await createTerrainBlock({
      origin: blockOrigin,
      meter,
      half: BLOCK_HALF,
      za: [-BLOCK_OFFSET[0], -BLOCK_OFFSET[1]],
      zaColor: color,
      routes: clipRoutes(routes, blockOrigin, BLOCK_HALF),
      depots,
    });
    if (request !== blockRequest) { result.dispose(); return; }
    block = result;
    block.setOpacity(0);
    blockScene.add(block.group);
    const [low, high] = block.elevationRange;
    document.querySelector('#bloc-altitudine').textContent = `${fmt(low)}–${fmt(high)} m`;
    document.querySelector('#bloc-trasee').textContent = fmt(routes.length);
    stateBox.innerHTML = '';
    map.triggerRepaint();
  } catch (error) {
    showState(stateBox, 'error', `Relieful nu s-a putut încărca: ${error.message}`);
  }
}

function goSector() {
  buildSector();
  setMode('sector');
  showView('ansamblu', { duration: 3600 });
}

const viewButtons = [...document.querySelectorAll('[data-view]')];
let cameraMode = null;
let cameraFrame = 0;
let lastFrameTime = 0;
let currentView = 'ansamblu';

function stopCamera() {
  cameraMode = null;
  cancelAnimationFrame(cameraFrame);
}

function cameraStep(time) {
  if (!cameraMode) return;
  const dt = lastFrameTime ? Math.min(50, time - lastFrameTime) : 16;
  lastFrameTime = time;
  if (cameraMode === 'orbit') {
    map.setBearing(map.getBearing() + dt * 0.0035);
  } else if (cameraMode === 'follow') {
    const target = toLngLat(sector.anchors.truckPosition());
    const center = map.getCenter();
    const k = Math.min(1, dt / 220);
    map.jumpTo({
      center: [center.lng + (target[0] - center.lng) * k, center.lat + (target[1] - center.lat) * k],
      bearing: map.getBearing() + dt * 0.002,
    });
  }
  cameraFrame = requestAnimationFrame(cameraStep);
}

function startCamera(mode) {
  stopCamera();
  if (reduceMotion && mode === 'orbit') return;
  cameraMode = mode;
  lastFrameTime = 0;
  cameraFrame = requestAnimationFrame(cameraStep);
}

function showView(view, { duration = 2200 } = {}) {
  currentView = view;
  viewButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  const options = { duration, padding: sidePadding() };
  if (view === 'ansamblu') {
    const spread = sector.anchors.spread();
    const zoom = SECTOR_VIEW.zoom - Math.max(0, Math.log2(spread / 210));
    fly({ ...options, center: toLngLat(sector.anchors.center()), ...SECTOR_VIEW, zoom: fitZoom(zoom) }, () => {
      if (currentView === 'ansamblu' && body.dataset.mode === 'sector') startCamera('orbit');
    });
  } else if (view === 'camion') {
    fly({ ...options, center: toLngLat(sector.anchors.truckPosition()), zoom: 18.6, pitch: 66, bearing: map.getBearing() }, () => {
      if (currentView === 'camion') startCamera('follow');
    });
  } else if (view === 'depozit') {
    const d = sector.plan.depots[0];
    fly({ ...options, center: toLngLat([d.x, d.z]), zoom: 18.4, pitch: 60, bearing: 20 });
  }
}

['mousedown', 'touchstart', 'wheel'].forEach((type) => {
  map.getCanvasContainer().addEventListener(type, stopCamera, { passive: true });
});
viewButtons.forEach((button) => button.addEventListener('click', () => showView(button.dataset.view)));

blockZa.addEventListener('click', goSector);
document.querySelector('#bloc-enter').addEventListener('click', goSector);
document.querySelector('#bloc-leave').addEventListener('click', () => {
  if (currentZone?.judet && scores.has(currentZone.judet)) goCounty(currentZone.judet);
  else goCountry();
});
document.querySelector('#judet-leave').addEventListener('click', goCountry);
document.querySelector('#leave-sector').addEventListener('click', () => goBlock(currentZone));

let hovered = null;
const hoverPopup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, maxWidth: '16rem' });

function bindMapEvents() {
  map.on('mousemove', 'judete-fill', (event) => {
    if (body.dataset.mode !== 'tara') return;
    const judet = event.features[0].properties.denumire;
    if (hovered !== judet) {
      if (hovered) map.setFeatureState({ source: 'judete', id: hovered }, { hover: false });
      hovered = judet;
      map.setFeatureState({ source: 'judete', id: judet }, { hover: true });
    }
    const row = scores.get(judet);
    map.getCanvas().style.cursor = 'pointer';
    hoverPopup.setLngLat(event.lngLat)
      .setHTML(`<div class="popup"><h3>${escapeHtml(judet)}</h3><p>${row && Number.isFinite(row.scor) ? `Scor de presiune ${fmt1(row.scor)} din 100` : 'Date insuficiente'}</p></div>`)
      .addTo(map);
  });
  map.on('mouseleave', 'judete-fill', () => {
    if (hovered) map.setFeatureState({ source: 'judete', id: hovered }, { hover: false });
    hovered = null;
    map.getCanvas().style.cursor = '';
    hoverPopup.remove();
  });
  map.on('click', 'judete-fill', (event) => {
    if (body.dataset.mode !== 'tara') return;
    hoverPopup.remove();
    goCounty(event.features[0].properties.denumire);
  });
  map.on('click', 'depozite-circle', (event) => {
    const { id, n } = event.features[0].properties;
    new maplibregl.Popup({ offset: 8 }).setLngLat(event.lngLat)
      .setHTML(`<div class="popup"><h3>Depozit ${escapeHtml(id)}</h3><p>${fmt(n)} ${n === 1 ? 'traseu ajunge' : 'trasee ajung'} aici în eșantion.</p></div>`)
      .addTo(map);
  });
  map.on('mouseenter', 'depozite-circle', () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'depozite-circle', () => { map.getCanvas().style.cursor = ''; });

  map.on('zoomend', () => {
    if (programmaticMove) return;
    const zoom = map.getZoom();
    const mode = body.dataset.mode;
    if (mode === 'bloc' && zoom >= 14) goSector();
    else if (mode === 'sector' && zoom < 12.5) goBlock(currentZone, { move: false });
  });
}

onThemeChange(() => swapBaseStyle(map, baseMapStyle()));
map.on('style.load', () => {
  if (!map.__baseIds || !map.getLayer('judete-fill')) return;

  if (!map.getLayer('scena-3d')) map.addLayer(sceneLayer);
  map.setPaintProperty('judete-fill', 'fill-color', countyFillColor());
  map.setPaintProperty('judete-line', 'line-color', countyLineColor());
  for (const [judet, row] of scores) map.setFeatureState({ source: 'judete', id: judet }, { nivel: row.nivel });
  if (currentCounty) map.setFeatureState({ source: 'judete', id: currentCounty.judet }, { selectat: true });
  setMode(body.dataset.mode);
});

map.on('load', async () => {
  rememberBaseStyle(map);
  addLayers();
  bindMapEvents();
  setMode('tara');
  stateBox.innerHTML = '';

  const params = new URLSearchParams(location.search);
  const lon = Number(params.get('lon'));
  const lat = Number(params.get('lat'));
  const countryReady = loadCountry().catch((error) => {
    showState(stateBox, 'error', `Presiunea pe județe nu s-a putut calcula: ${error.message}`, () => location.reload());
  });

  if (params.get('lon') && Number.isFinite(lon) && Number.isFinite(lat)) {
    const volum = Number(params.get('volum'));
    await goBlock({
      nume: params.get('apv') ? `Tăierea ${params.get('apv')}` : 'Locul ales pe hartă',
      lon,
      lat,
      volum: Number.isFinite(volum) && volum > 0 ? volum : null,
      nivel: 'ridicat',
      judet: params.get('judet') ?? null,
    });
    await countryReady;
    if (currentZone?.judet && scores.has(currentZone.judet) && body.dataset.mode === 'bloc') {
      document.querySelector('#bloc-leave').textContent = 'Înapoi la județ';
    }
    if (params.get('nivel') === 'sector') goSector();
    return;
  }
  await countryReady;
  const judet = params.get('judet');
  if (judet && scores.has(judet)) goCounty(judet);
});
