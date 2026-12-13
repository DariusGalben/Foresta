import * as maplibregl from 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.20.0/dist/maplibre-gl.mjs';
import { api, tilesUrl, loadApvPoints } from './date.js';
import {
  initNav, showState, fmt, fmt1, fmtM3, pct, escapeHtml, FEL_TAIERE, STRATURI, NIVEL,
  baseMapStyle, onThemeChange, rememberBaseStyle, swapBaseStyle,
} from './common.js';

initNav();

const COLORS = {
  strict: '#d63a2f',
  mark: '#c98a1b',
  outside: '#9aa29d',
  natura: '#2a7f8e',
  arii: '#6d5ba8',
  virgine: '#0e4d2c',
  unesco: '#a07c12',
  conservare: '#c2185b',
};

const PROTECTED_LAYERS = [
  { id: 'natura2000', label: 'Natura 2000', color: COLORS.natura, visible: true },
  { id: 'zonare-parcuri', label: 'Zonarea parcurilor', color: COLORS.strict, visible: true },
  { id: 'paduri-virgine', label: 'Păduri virgine', color: COLORS.virgine, visible: true },
  { id: 'unesco', label: 'Păduri de fag UNESCO', color: COLORS.unesco, visible: false },
  { id: 'arii-protejate', label: 'Parcuri și rezervații', color: COLORS.arii, visible: false },
  { id: 'zone-conservare', label: 'Zone de conservare specială', color: COLORS.conservare, visible: false },
];

const ZONARE_COLOR = [
  'match', ['get', 'tip'],
  'Zona de protecție integrală', '#b3122e',
  'Zona de protecție strictă', '#d4452f',
  'Zona de conservare durabilă', '#e39b2d',
  'Zona de conservare durabilă-primul rând de parcele limitrofe', '#e39b2d',
  'Zona de management durabil', '#cdb54a',
  'Zona de dezvoltare durabilă', '#8fb07a',
  '#9aa7a0',
];

const state = {
  zona: 'toate',
  fel: new Set(),
  specie: '',
  volMin: 0,
};

let allFeatures = [];
let strictZonesById = new Map();
let map;
let firstSymbolId;

const summaryEl = document.querySelector('#summary');
const mapStateEl = document.querySelector('#map-state');
const sheet = document.querySelector('#fisa');
const sheetContent = document.querySelector('#fisa-continut');

function createMap() {
  const params = new URLSearchParams(location.search);
  map = new maplibregl.Map({
    container: 'map',
    style: baseMapStyle(),
    center: [25, 45.9],
    zoom: 6,
    minZoom: 5,
    maxZoom: 16,
    attributionControl: { compact: true },
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

  onThemeChange(() => swapBaseStyle(map, baseMapStyle()));
  map.on('load', async () => {
    rememberBaseStyle(map);
    firstSymbolId = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
    addSatellite();
    addProtectedLayers();
    addApvLayers();
    bindMapEvents();
    const apvId = params.get('apv');
    if (apvId) openFisa(apvId, { fly: true });
    else fitRomania();
    loadData();
  });
}

function fitRomania() {
  const wide = window.matchMedia('(min-width: 761px)').matches;
  const padding = wide
    ? { top: 30, bottom: 30, left: 340, right: 40 }
    : { top: 20, bottom: 110, left: 10, right: 10 };
  map.fitBounds([[20.2, 43.6], [29.8, 48.3]], { padding, duration: 0 });
}

function addSatellite() {
  map.addSource('satelit', {
    type: 'raster',
    tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg'],
    tileSize: 256,
    maxzoom: 15,
    attribution: 'Sentinel-2 cloudless 2020 de <a href="https://s2maps.eu" target="_blank" rel="noopener">EOX IT Services GmbH</a> (date Copernicus Sentinel modificate)',
  });
  map.addLayer({
    id: 'satelit', type: 'raster', source: 'satelit', layout: { visibility: 'none' },
  }, firstSymbolId);
}

function addProtectedLayers() {
  for (const layer of PROTECTED_LAYERS) {
    map.addSource(layer.id, { type: 'vector', tiles: [tilesUrl(layer.id)], maxzoom: 14 });
    const color = layer.id === 'zonare-parcuri' ? ZONARE_COLOR : layer.color;
    const visibility = layer.visible ? 'visible' : 'none';
    map.addLayer({
      id: `${layer.id}-fill`,
      type: 'fill',
      source: layer.id,
      'source-layer': layer.id,
      layout: { visibility },
      paint: { 'fill-color': color, 'fill-opacity': layer.id === 'paduri-virgine' ? 0.35 : 0.08 },
    }, firstSymbolId);
    map.addLayer({
      id: `${layer.id}-line`,
      type: 'line',
      source: layer.id,
      'source-layer': layer.id,
      layout: { visibility },
      paint: {
        'line-color': color,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 12, 1.6],
        'line-dasharray': layer.id === 'unesco' ? [2, 1.5] : [1, 0],
      },
    }, firstSymbolId);
  }
}

function addApvLayers() {
  map.addSource('apv-contur', { type: 'vector', tiles: [tilesUrl('apv-2026')], maxzoom: 14 });
  map.addLayer({
    id: 'apv-contur',
    type: 'line',
    source: 'apv-contur',
    'source-layer': 'apv-2026',
    minzoom: 11,
    paint: { 'line-color': '#13261f', 'line-width': 1, 'line-opacity': 0.55 },
  }, firstSymbolId);

  map.addSource('apv', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'apv-puncte',
    type: 'circle',
    source: 'apv',
    layout: {
      'circle-sort-key': ['match', ['get', 'nivel'], 'strict', 3, 'protejat', 2, 1],
    },
    paint: {
      'circle-color': ['match', ['get', 'nivel'], 'strict', COLORS.strict, 'protejat', COLORS.mark, COLORS.outside],
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        5, ['interpolate', ['linear'], ['get', 'volum_mc'], 0, 1.3, 5000, 3.2],
        10, ['interpolate', ['linear'], ['get', 'volum_mc'], 0, 3, 5000, 8],
        14, ['interpolate', ['linear'], ['get', 'volum_mc'], 0, 6, 5000, 16],
      ],
      'circle-opacity': ['match', ['get', 'nivel'], 'liber', 0.45, 0.9],
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 6, 0, 9, 1],
    },
  });

  map.addSource('selectat', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'selectat-fill', type: 'fill', source: 'selectat',
    paint: { 'fill-color': COLORS.strict, 'fill-opacity': 0.18 },
  });
  map.addLayer({
    id: 'selectat-line', type: 'line', source: 'selectat',
    paint: { 'line-color': '#1c1f1d', 'line-width': 2 },
  });
}

function bindMapEvents() {
  const hover = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });

  map.on('mouseenter', 'apv-puncte', () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'apv-puncte', () => {
    map.getCanvas().style.cursor = '';
    hover.remove();
  });
  map.on('mousemove', 'apv-puncte', (event) => {
    const p = event.features[0].properties;
    hover.setLngLat(event.lngLat).setHTML(
      `<div class="popup"><h3>${escapeHtml(p.apv_id)}</h3>
       <ul><li>${fmtM3(p.volum_mc)}, ${escapeHtml(FEL_TAIERE[p.fel_taiere] ?? p.fel_taiere)}</li>
       <li><span>Apasă pentru fișa completă</span></li></ul></div>`,
    ).addTo(map);
  });

  map.on('click', (event) => {
    const hit = map.queryRenderedFeatures(event.point, { layers: ['apv-puncte'] })[0];
    if (hit) {
      hover.remove();
      openFisa(hit.properties.apv_id);
    } else {
      showZonesAtPoint(event.lngLat);
    }
  });
}

async function loadData() {
  showState(mapStateEl, 'loading', 'Se încarcă cele 25.573 de tăieri localizate…');
  try {
    const geo = await loadApvPoints();
    allFeatures = geo.features.map((feature) => {
      feature.properties.nivel = feature.properties.zone_protejate?.length ? 'protejat' : 'liber';
      return feature;
    });
    buildFilterControls();
    applyFilters();
    mapStateEl.innerHTML = '';
    loadStrictZones();
  } catch (error) {
    showState(mapStateEl, 'error', error.message, loadData);
  }
}

async function loadStrictZones() {
  try {
    const groups = await Promise.all([
      api('/apv-2026/statistici', { grupare: 'zona', in_zona: 'zonare-parcuri' }),
      api('/apv-2026/statistici', { grupare: 'zona', in_zona: 'paduri-virgine' }),
      api('/apv-2026/statistici', { grupare: 'zona', in_zona: 'unesco' }),
    ]);
    const strictZones = groups.flatMap((group) => group.date).filter((zone) => (
      (zone.strat === 'zonare-parcuri' && /integral|strict/i.test(zone.denumire))
      || zone.strat === 'paduri-virgine'
      || (zone.strat === 'unesco' && /central/i.test(zone.denumire))
    ));
    const unique = [...new Map(strictZones.map((zone) => [zone.zona, zone])).values()];
    const lists = await Promise.all(unique.map((zone) => api('/apv-2026', { zona: zone.zona, limita: 1000 })
      .then((result) => ({ zone, items: result.date }))));

    strictZonesById = new Map();
    for (const { zone, items } of lists) {
      for (const item of items) {
        const zones = strictZonesById.get(item.apv_id) ?? [];
        zones.push(zone.denumire);
        strictZonesById.set(item.apv_id, zones);
      }
    }
    for (const feature of allFeatures) {
      if (strictZonesById.has(feature.properties.apv_id)) feature.properties.nivel = 'strict';
    }
    applyFilters();
  } catch {
  }
}

function buildFilterControls() {
  const felCounts = new Map();
  const specieCounts = new Map();
  for (const { properties: p } of allFeatures) {
    felCounts.set(p.fel_taiere, (felCounts.get(p.fel_taiere) ?? 0) + 1);
    if (p.specie_principala) specieCounts.set(p.specie_principala, (specieCounts.get(p.specie_principala) ?? 0) + 1);
  }

  const chips = document.querySelector('#fel-chips');
  chips.innerHTML = '';
  [...felCounts.entries()].sort((a, b) => b[1] - a[1]).forEach(([cod, count]) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.setAttribute('aria-pressed', 'false');
    chip.innerHTML = `${escapeHtml(FEL_TAIERE[cod] ?? cod)} <small>${fmt(count)}</small>`;
    chip.addEventListener('click', () => {
      const active = state.fel.has(cod);
      if (active) state.fel.delete(cod);
      else state.fel.add(cod);
      chip.setAttribute('aria-pressed', String(!active));
      applyFilters();
    });
    chips.append(chip);
  });

  const specieSelect = document.querySelector('#f-specie');
  [...specieCounts.entries()].sort((a, b) => b[1] - a[1]).forEach(([specie, count]) => {
    const option = document.createElement('option');
    option.value = specie;
    option.textContent = `${specie} (${fmt(count)})`;
    specieSelect.append(option);
  });
  specieSelect.addEventListener('change', () => { state.specie = specieSelect.value; applyFilters(); });

  document.querySelector('#f-volum').addEventListener('change', (event) => {
    state.volMin = Number(event.target.value);
    applyFilters();
  });

  document.querySelectorAll('input[name="zona"]').forEach((input) => {
    input.addEventListener('change', () => { state.zona = input.value; applyFilters(); });
  });

  document.querySelectorAll('input[name="fundal"]').forEach((input) => {
    input.addEventListener('change', () => {
      map.setLayoutProperty('satelit', 'visibility', input.value === 'satelit' ? 'visible' : 'none');
    });
  });

  const layerList = document.querySelector('#layer-list');
  layerList.innerHTML = '';
  for (const layer of PROTECTED_LAYERS) {
    const item = document.createElement('li');
    item.innerHTML = `<label><input type="checkbox" ${layer.visible ? 'checked' : ''} />
      <i class="layer-swatch" style="color:${layer.color}" aria-hidden="true"></i>${escapeHtml(layer.label)}</label>`;
    item.querySelector('input').addEventListener('change', (event) => {
      const visibility = event.target.checked ? 'visible' : 'none';
      map.setLayoutProperty(`${layer.id}-fill`, 'visibility', visibility);
      map.setLayoutProperty(`${layer.id}-line`, 'visibility', visibility);
    });
    layerList.append(item);
  }
}

function matches(p) {
  if (state.zona === 'protejate' && p.nivel === 'liber') return false;
  if (state.zona === 'strict' && p.nivel !== 'strict') return false;
  if (state.fel.size && !state.fel.has(p.fel_taiere)) return false;
  if (state.specie && p.specie_principala !== state.specie) return false;
  if (p.volum_mc < state.volMin) return false;
  return true;
}

function applyFilters() {
  const visible = allFeatures.filter((feature) => matches(feature.properties));
  map.getSource('apv')?.setData({ type: 'FeatureCollection', features: visible });

  let volume = 0;
  let protectedCount = 0;
  let strictCount = 0;
  for (const { properties: p } of visible) {
    volume += p.volum_mc;
    if (p.nivel !== 'liber') protectedCount += 1;
    if (p.nivel === 'strict') strictCount += 1;
  }

  if (!visible.length) {
    summaryEl.innerHTML = '<strong>Nicio tăiere</strong>Niciun APV nu corespunde filtrelor. Scoate un filtru ca să vezi din nou punctele.';
    return;
  }
  summaryEl.innerHTML = `<strong>${fmt(visible.length)} tăieri</strong>
    ${fmtM3(volume)}, dintre care ${fmt(protectedCount)} ating zone protejate
    ${strictCount ? `și ${fmt(strictCount)} au regim strict` : ''}`;
}

function sectorLink(lon, lat, judet) {
  const params = new URLSearchParams({ nivel: 'bloc', lon: lon.toFixed(5), lat: lat.toFixed(5) });
  if (judet) params.set('judet', judet);
  return `./sector.html?${params}`;
}

async function showZonesAtPoint(lngLat) {
  const popup = new maplibregl.Popup({ offset: 8, maxWidth: '18rem' })
    .setLngLat(lngLat)
    .setHTML('<div class="popup"><h3>Se verifică locul…</h3></div>')
    .addTo(map);
  try {
    const result = await api('/zone/la-punct', { lat: lngLat.lat.toFixed(5), lon: lngLat.lng.toFixed(5) });
    const judet = result.zone.find((zone) => zone.strat === 'judete');
    const zones = result.zone.filter((zone) => STRATURI[zone.strat]);
    const list = zones.length
      ? zones.map((zone) => `<li>${escapeHtml(zone.denumire)}<span>${escapeHtml(zone.tip ?? STRATURI[zone.strat])}${zone.restrictie ? `, ${escapeHtml(NIVEL[zone.restrictie.nivel]?.short ?? '')}` : ''}</span></li>`).join('')
      : '<li>Locul nu se află în nicio zonă protejată din date.</li>';
    popup.setHTML(`<div class="popup"><h3>${judet ? `Județul ${escapeHtml(judet.denumire)}` : 'Locul ales'}</h3><ul>${list}</ul>
      <a class="popup__link" href="${sectorLink(lngLat.lng, lngLat.lat, judet?.denumire)}">Vezi zona în 3D</a></div>`);
  } catch (error) {
    popup.setHTML(`<div class="popup"><h3>Locul nu s-a putut verifica</h3><ul><li>${escapeHtml(error.message)}</li></ul></div>`);
  }
}

function closeFisa() {
  sheet.hidden = true;
  map.getSource('selectat').setData({ type: 'FeatureCollection', features: [] });
  const params = new URLSearchParams(location.search);
  params.delete('apv');
  history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}`);
}

function bboxOf(geometry) {
  const bounds = new maplibregl.LngLatBounds();
  const walk = (coords) => {
    if (typeof coords[0] === 'number') bounds.extend(coords);
    else coords.forEach(walk);
  };
  walk(geometry.coordinates);
  return bounds;
}

async function openFisa(apvId, { fly = false } = {}) {
  sheet.hidden = false;
  showState(sheetContent, 'loading', `Se încarcă fișa ${apvId}…`);
  const params = new URLSearchParams(location.search);
  params.set('apv', apvId);
  history.replaceState(null, '', `${location.pathname}?${params}`);

  try {
    const apv = await api(`/apv-2026/${encodeURIComponent(apvId)}`);
    sheetContent.innerHTML = renderFisa(apv);
    sheetContent.querySelector('.icon-btn').addEventListener('click', closeFisa);
    sheetContent.querySelector('.icon-btn').focus({ preventScroll: true });

    if (apv.contur) {
      map.getSource('selectat').setData({ type: 'Feature', geometry: apv.contur, properties: {} });
      const wide = window.matchMedia('(min-width: 761px)').matches;
      const padding = wide ? { top: 80, bottom: 80, left: 340, right: 440 } : { top: 60, bottom: window.innerHeight * 0.8, left: 40, right: 40 };
      if (fly || map.getZoom() < 11) {
        map.fitBounds(bboxOf(apv.contur), { padding, maxZoom: 14.5, duration: 1200 });
      }
    }
  } catch (error) {
    showState(sheetContent, 'error', error.message, () => openFisa(apvId, { fly }));
  }
}

function nivelOf(apv) {
  if (strictZonesById.has(apv.apv_id) || apv.restrictii?.nivel === 'interzis') return 'interzis';
  if (!apv.intersectii?.length) return 'liber';
  return apv.restrictii?.nivel ?? 'conditionat';
}

function sectorLinkForApv(apv) {
  const center = bboxOf(apv.contur).getCenter();
  const params = new URLSearchParams({
    nivel: 'bloc',
    lon: center.lng.toFixed(5),
    lat: center.lat.toFixed(5),
    apv: apv.apv_id,
    volum: Math.round(apv.volum_mc),
  });
  if (apv.directie?.denumire) params.set('judet', apv.directie.denumire);
  return `./sector.html?${params}`;
}

function renderFisa(apv) {
  const nivel = nivelOf(apv);
  const fel = apv.fel_taiere?.grupa?.eticheta ?? apv.fel_taiere?.eticheta ?? 'necunoscut';
  const trucks = Math.max(1, Math.round(apv.volum_mc / 25));
  const species = (apv.specii ?? []).slice().sort((a, b) => b.volum_marcat_mc - a.volum_marcat_mc);
  const maxSpecies = species[0]?.volum_marcat_mc ?? 0;
  const unit = apv.unitati?.[0];

  const verdictText = {
    interzis: 'Conturul tăierii intră într-o zonă unde regula este „fără recoltare de lemn”. Merită verificat.',
    conditionat: 'Tăierea e permisă doar cu respectarea planului de management și, de obicei, cu avizul administratorului zonei.',
    permis: 'Zona protejată permite activități economice, cu respectarea planului de management.',
    liber: 'Conturul tăierii nu atinge nicio zonă protejată din datele disponibile.',
  }[nivel];

  const plain = [
    apv.nr_arbori ? `Aici sunt marcați pentru tăiere ${fmt(apv.nr_arbori)} de arbori` : 'Aici este prevăzută o tăiere',
    apv.specie_principala ? `, mai ales ${apv.specie_principala.toLowerCase()}` : '',
    `, în total ${fmtM3(apv.volum_mc)}, cam ${fmt(trucks)} ${trucks === 1 ? 'camion' : 'de camioane'} de lemn.`,
  ].join('');

  const zones = (apv.intersectii ?? []).map((zone) => {
    const share = Math.min(100, zone.procent ?? 0);
    const level = zone.restrictie?.nivel;
    return `<div class="zone-item">
      <div class="zone-item__top"><span>${escapeHtml(zone.denumire || zone.cod)}</span><span>${fmt1(share)}%</span></div>
      <p class="zone-item__meta">${escapeHtml(zone.strat?.eticheta ?? '')}, ${escapeHtml(zone.tip ?? '')} (${escapeHtml(zone.cod)})</p>
      <div class="meter ${level === 'interzis' ? 'meter--interzis' : ''}" role="img" aria-label="${fmt1(share)}% din suprafața tăierii e în zonă"><span style="width:${share}%"></span></div>
      ${zone.restrictie ? `<p class="zone-item__rule"><b>${escapeHtml(NIVEL[level]?.short ?? '')}.</b> ${escapeHtml(zone.restrictie.text)}</p>` : ''}
    </div>`;
  }).join('');

  const speciesHtml = species.length
    ? `<ul class="bars">${species.slice(0, 6).map((s) => `
        <li><span>${escapeHtml(s.specie)}</span>
          <span class="meter" aria-hidden="true"><span style="width:${pct(s.volum_marcat_mc, maxSpecies)}%"></span></span>
          <b>${fmtM3(s.volum_marcat_mc)}</b></li>`).join('')}</ul>`
    : '<p class="disclaimer">Pentru acest APV nu se cunosc speciile.</p>';

  return `
    <header class="fisa__head">
      <div>
        <h2>${escapeHtml(apv.apv_id)}</h2>
        <p>${escapeHtml(apv.ocol?.denumire ?? '')}, direcția silvică ${escapeHtml(apv.directie?.denumire ?? '')}, u.a. ${escapeHtml(apv.ua ?? '')}</p>
      </div>
      <button class="icon-btn" type="button" aria-label="Închide fișa">×</button>
    </header>
    <div class="fisa__body">
      <div class="verdict verdict--${nivel}">
        <strong>${escapeHtml(NIVEL[nivel]?.label ?? '')}</strong>
        <p>${escapeHtml(verdictText)}</p>
      </div>
      ${apv.contur ? `<a class="btn btn--block" href="${sectorLinkForApv(apv)}">Vezi zona și sectorul în 3D</a>` : ''}
      <p class="plain">${escapeHtml(plain)}</p>
      <dl class="facts">
        <div><dt>Felul tăierii</dt><dd>${escapeHtml(fel)}</dd></div>
        <div><dt>Volum</dt><dd>${fmtM3(apv.volum_mc)}</dd></div>
        <div><dt>Suprafață</dt><dd>${fmt1(apv.suprafata_ha)} ha</dd></div>
        <div><dt>Data APV</dt><dd>${escapeHtml(apv.data_apv ?? '')}</dd></div>
        ${unit ? `<div><dt>Vârsta arborilor</dt><dd>${fmt(unit.varsta_ani)} ani</dd></div>
        <div><dt>Panta terenului</dt><dd>${fmt(unit.panta_grade)}°</dd></div>` : ''}
      </dl>
      <section class="fisa__section">
        <h3>Zone protejate atinse</h3>
        ${zones || '<p class="disclaimer">Conturul nu atinge nicio zonă protejată din date.</p>'}
      </section>
      <section class="fisa__section">
        <h3>Ce specii se taie</h3>
        ${speciesHtml}
      </section>
      <p class="disclaimer">Regulile sunt orientative și nu au valoare juridică. Procentul arată ce parte din conturul tăierii se află în zonă.</p>
    </div>`;
}

function initPanelToggle() {
  const panel = document.querySelector('.panel');
  const handle = document.querySelector('.panel__handle');
  const mobile = window.matchMedia('(max-width: 760px)');
  const sync = () => {
    if (!mobile.matches) {
      panel.classList.remove('is-collapsed');
      handle.setAttribute('aria-expanded', 'true');
    }
  };
  handle.addEventListener('click', () => {
    if (!mobile.matches) return;
    const collapsed = panel.classList.toggle('is-collapsed');
    handle.setAttribute('aria-expanded', String(!collapsed));
  });
  if (mobile.matches) {
    panel.classList.add('is-collapsed');
    handle.setAttribute('aria-expanded', 'false');
  }
  mobile.addEventListener('change', sync);
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !sheet.hidden) closeFisa();
});

initPanelToggle();
createMap();
