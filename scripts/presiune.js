import { seteazaCheia, cereDate } from './api.js';
import { listaJudete, analizaJudet } from './analiza.js';
import { API_KEY } from './config.js';
import { api } from './date.js';

seteazaCheia(API_KEY);

const STORAGE_KEY = 'foresta-presiune-v1';

async function inParalel(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      try {
        results[index] = await worker(items[index]);
      } catch (error) {
        results[index] = { error };
      }
    }
  }
  await Promise.all(Array.from({ length: limit }, run));
  return results;
}

export async function scoruriJudete() {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) return new Map(JSON.parse(saved));
  } catch {}

  const judete = await listaJudete();
  const analize = await inParalel(judete, 6, (judet) => analizaJudet(judet));
  const rows = analize
    .filter((rezultat) => rezultat && !rezultat.error)
    .map(({ judet, directie, C, E, F, scor }) => ({ judet, directie, C, E, F, scor }));

  const scores = rows.map((row) => row.scor).filter(Number.isFinite).sort((a, b) => a - b);
  const high = scores[Math.floor(scores.length * 0.67)] ?? Infinity;
  const mid = scores[Math.floor(scores.length * 0.34)] ?? Infinity;
  const map = new Map(rows.map((row) => {
    const nivel = !Number.isFinite(row.scor) ? 'necunoscut' : row.scor >= high ? 'ridicat' : row.scor >= mid ? 'mediu' : 'scazut';
    return [row.judet, { ...row, nivel }];
  }));
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...map])); } catch {}
  return map;
}

export async function zoneAfectate(directie, max = 7) {
  const { date } = await api('/apv-2026/statistici', { grupare: 'zona', directie });
  const zone = date
    .filter((row) => row.volum_in_zona_mc >= 300)
    .sort((a, b) => b.volum_in_zona_mc - a.volum_in_zona_mc)
    .slice(0, max);
  if (!zone.length) return [];
  const top = zone[0].volum_in_zona_mc;

  const located = await inParalel(zone, 4, async (row) => {
    const geo = await api('/apv-2026/geo', { forma: 'punct', directie, zona: row.zona, limita: 400 });
    const points = geo.features ?? [];
    if (!points.length) return null;
    const biggest = points.reduce((best, f) => (f.properties.volum_mc > best.properties.volum_mc ? f : best));
    return {
      cod: row.zona,
      nume: row.denumire || row.zona,
      strat: row.strat,
      volum: row.volum_in_zona_mc,
      nrApv: row.nr_apv,
      lon: biggest.geometry.coordinates[0],
      lat: biggest.geometry.coordinates[1],
      apv: biggest.properties.apv_id,
      nivel: row.volum_in_zona_mc >= top * 0.4 ? 'ridicat' : 'mediu',
    };
  });
  return located.filter((zona) => zona && !zona.error);
}

export async function traseeJudet(judet, limita = 80) {
  const geo = await cereDate('/trasee', { judet, tip_provenienta: 'apv', limita, zoom: 10 }, true);
  return (geo.features ?? []).filter((f) => f.geometry?.type === 'LineString' && f.geometry.coordinates.length > 1);
}

export async function traseeInZona(bbox, limita = 25) {
  const geo = await cereDate('/trasee', { bbox: bbox.map((v) => v.toFixed(4)).join(','), limita, zoom: 12 }, true);
  return (geo.features ?? []).filter((f) => f.geometry?.type === 'LineString' && f.geometry.coordinates.length > 1);
}

export function depoziteDinTrasee(trasee) {
  const groups = new Map();
  for (const f of trasee) {
    const id = f.properties.depozit_destinatie_id;
    if (!id) continue;
    const coords = f.geometry.coordinates;
    const declarat = f.properties.rol_punct === 'destinatie' ? f.properties.punct_declarat : null;
    const end = declarat ?? (f.properties.ordine === 'inversata' ? coords[0] : coords[coords.length - 1]);
    const group = groups.get(id) ?? { id, lon: 0, lat: 0, n: 0 };
    group.lon += end[0];
    group.lat += end[1];
    group.n += 1;
    groups.set(id, group);
  }
  return [...groups.values()].map((g) => ({ id: g.id, lon: g.lon / g.n, lat: g.lat / g.n, n: g.n }));
}
