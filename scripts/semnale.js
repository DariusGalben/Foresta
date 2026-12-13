import { api } from './date.js';
import { initNav, fmt, fmt1, escapeHtml, FEL_TAIERE } from './common.js';
import { bare, incarca, mc, camioane, numeDirectie } from './grafice.js';

initNav();

const $ = (id) => document.getElementById(id);

const SEMNALE = {
  strict: {
    titlu: 'Tăieri în zone unde nu se taie nimic',
    tag: 'Zonă fără tăieri', culoare: 'rosu',
    ce: 'Conturul tăierii intră, măcar puțin, într-o zonă unde regula spune că nu se taie deloc: o pădure virgină, zona centrală a unei păduri UNESCO sau zona strictă a unui parc.',
    deCe: 'Poate fi o greșeală de hartă, când contururile se suprapun cu câțiva metri. Sau poate fi o tăiere care nu ar trebui să existe. Doar cineva care merge la fața locului poate spune care e adevărul.',
  },
  rase: {
    titlu: 'Tăieri rase în zone protejate',
    tag: 'Se taie tot', culoare: 'rosu',
    filtre: { in_zona: 'oricare', fel_taiere: 'rase' },
    ce: 'Într-o zonă protejată se taie toți copacii de pe o bucată de pădure, dintr-o dată.',
    deCe: 'După o tăiere rasă, animalele și plantele rare își pierd casa pentru zeci de ani, iar ploile pot spăla pământul de pe versant.',
  },
  panta: {
    titlu: 'Tăieri pe pante abrupte, în zone protejate',
    tag: 'Pantă abruptă', culoare: 'galben',
    filtre: { in_zona: 'oricare', panta_min: 35 },
    ce: 'Tăieri pe pante de cel puțin 35 de grade, cam cât un acoperiș foarte înclinat, într-o zonă protejată.',
    deCe: 'Pe o pantă mare, rădăcinile copacilor țin pământul. Fără ele, ploaia îl spală și pot apărea alunecări de teren și viituri.',
  },
  accidentale: {
    titlu: 'Multe „produse accidentale” în zone protejate',
    tag: 'Copaci căzuți', culoare: 'galben',
    filtre: { in_zona: 'oricare', fel_taiere: 'accidentale' },
    ce: 'Tăieri justificate prin copaci doborâți de vânt sau zăpadă, ori uscați, într-o zonă protejată.',
    deCe: 'Pentru copacii căzuți regulile sunt mai ușoare și aprobarea vine repede. Când e vorba de mult lemn, merită verificat că pe teren chiar sunt copaci căzuți.',
  },
};

function linkHarta(apv) {
  return apv.localizare === 'ua' ? `<a href="./harta.html?apv=${encodeURIComponent(apv.apv_id)}">Vezi pe hartă</a>` : '';
}

function tabelApv(container, list, { extraHead, extra }) {
  container.innerHTML = `<div class="viz-table__scroll lista-apv"><table>
    <thead><tr><th scope="col">Tăierea</th><th scope="col">Județul</th><th scope="col">${escapeHtml(extraHead)}</th><th scope="col" class="num">Lemn</th><th scope="col"><span class="visually-hidden">Hartă</span></th></tr></thead>
    <tbody>${list.map((a) => `<tr>
      <th scope="row">${escapeHtml(a.apv_id)}<small>${escapeHtml(a.ocol?.denumire ?? '')}</small></th>
      <td>${escapeHtml(a.directie?.denumire ?? 'Ocol privat')}</td>
      <td>${extra(a)}</td>
      <td class="num">${fmt(a.volum_mc)} m³</td>
      <td>${linkHarta(a)}</td>
    </tr>`).join('')}</tbody>
  </table></div>`;
}

function cutie(cheie, nr, volum) {
  const s = SEMNALE[cheie];
  return `<a class="semnal-card" href="#s-${cheie}">
    <span class="semnal-card__tag"><i class="viz--${s.culoare}"></i>${escapeHtml(s.tag)}</span>
    <span class="semnal-card__nr">${fmt(nr)}</span>
    <span>${nr === 1 ? 'tăiere' : 'tăieri'}, ${mc(volum)}</span>
  </a>`;
}

function deCe(cheie) {
  const s = SEMNALE[cheie];
  $(`d-${cheie}`).innerHTML = `<div><b>Ce înseamnă</b>${escapeHtml(s.ce)}</div><div><b>De ce contează</b>${escapeHtml(s.deCe)}</div>`;
}

const strictZ = (z) => (z.strat === 'zonare-parcuri' && /integral|strict/i.test(z.denumire))
  || z.strat === 'paduri-virgine'
  || (z.strat === 'unesco' && /central/i.test(z.denumire));

async function strict() {
  const grupuri = await Promise.all(['zonare-parcuri', 'paduri-virgine', 'unesco']
    .map((in_zona) => api('/apv-2026/statistici', { grupare: 'zona', in_zona })));
  const zone = [...new Map(grupuri.flatMap((g) => g.date).filter(strictZ).map((z) => [z.zona, z])).values()];
  const liste = await Promise.all(zone.map((z) => api('/apv-2026', { zona: z.zona, limita: 1000 }).then((r) => ({ z, items: r.date }))));
  const dupaApv = new Map();
  for (const { z, items } of liste) {
    for (const a of items) {
      const intrare = dupaApv.get(a.apv_id) ?? { apv: a, zone: [] };
      intrare.zone.push(z.denumire.trim() || z.zona);
      dupaApv.set(a.apv_id, intrare);
    }
  }
  const toate = [...dupaApv.values()].sort((x, y) => y.apv.volum_mc - x.apv.volum_mc);
  const volum = toate.reduce((s, x) => s + x.apv.volum_mc, 0);
  const inZona = zone.reduce((s, z) => s + z.volum_in_zona_mc, 0);
  $('t-strict').innerHTML = `<b>Pe scurt</b>Am găsit ${fmt(toate.length)} tăieri care ating ${fmt(zone.length)} zone unde nu se taie nimic. Partea din ele care cade chiar în zona strictă e mică, ${mc(inZona)}, dar regula spune zero.`;
  bare($('g-strict'), {
    rows: zone.sort((a, b) => b.volum_in_zona_mc - a.volum_in_zona_mc).slice(0, 10).map((z) => ({
      name: z.denumire.trim() || z.zona,
      sub: `${z.zona}, ${fmt(z.nr_apv)} ${z.nr_apv === 1 ? 'tăiere' : 'tăieri'}`,
      value: z.volum_in_zona_mc,
      culoare: 'rosu',
      tip: `<b>${escapeHtml(z.denumire.trim() || z.zona)}</b>${mc(z.volum_in_zona_mc)} tăiați chiar în zona strictă<br>${fmt1(z.suprafata_in_zona_ha)} ha`,
    })),
    format: (v) => `${fmt(v)} m³`,
  });
  tabelApv($('l-strict'), toate.map((x) => ({ ...x.apv, _zone: x.zone })), {
    extraHead: 'Zona fără tăieri',
    extra: (a) => escapeHtml([...new Set(a._zone)].join(', ')),
  });
  return { nr: toate.length, volum };
}

async function semnal(cheie) {
  const s = SEMNALE[cheie];
  const [stat, unde, lista] = await Promise.all([
    api('/apv-2026/statistici', { grupare: 'localizare', ...s.filtre }),
    api('/apv-2026/statistici', { grupare: 'directie', ...s.filtre }),
    api('/apv-2026', { ...s.filtre, sort: '-volum', limita: 10 }),
  ]);
  const a = stat.acoperire;
  const judete = unde.date.filter((r) => r.directie).slice(0, 8);
  $(`t-${cheie}`).innerHTML = `<b>Pe scurt</b>Sunt ${fmt(a.nr_apv)} de tăieri de acest fel, cu ${mc(a.volum_mc)} de lemn, cam ${camioane(a.volum_mc)}. Cele mai multe sunt în ${numeDirectie(judete[0]?.directie)}${judete[1] ? ` și ${numeDirectie(judete[1].directie)}` : ''}.`;
  bare($(`g-${cheie}`), {
    rows: judete.map((r) => ({
      name: numeDirectie(r.directie),
      value: r.volum_mc,
      culoare: s.culoare === 'rosu' ? 'rosu' : 'verde',
      tip: `<b>${numeDirectie(r.directie)}</b>${mc(r.volum_mc)} în ${fmt(r.nr_apv)} de tăieri`,
    })),
    tableHead: ['Județul', 'Tăieri', 'Lemn (m³)'],
    tableRows: unde.date.filter((r) => r.directie).map((r) => [numeDirectie(r.directie), fmt(r.nr_apv), fmt(r.volum_mc)]),
  });
  tabelApv($(`l-${cheie}`), lista.date, {
    extraHead: cheie === 'rase' || cheie === 'accidentale' ? 'Cât e în zona protejată' : 'Felul tăierii',
    extra: (x) => (cheie === 'panta'
      ? escapeHtml(FEL_TAIERE[x.fel_taiere?.grupa?.cod] ?? x.fel_taiere?.eticheta ?? '')
      : `${fmt(Math.round(x.zone_protejate?.procent ?? 0))}% din suprafață`),
  });
  return { nr: a.nr_apv, volum: a.volum_mc };
}

async function main() {
  for (const cheie of Object.keys(SEMNALE)) deCe(cheie);
  const rezultate = {};
  const sarcini = Object.keys(SEMNALE).map((cheie) => incarca($(`g-${cheie}`), 'Se caută tăierile…', async () => {
    rezultate[cheie] = cheie === 'strict' ? await strict() : await semnal(cheie);
  }));
  await Promise.all(sarcini);
  $('carduri').innerHTML = Object.keys(SEMNALE).filter((c) => rezultate[c]).map((c) => cutie(c, rezultate[c].nr, rezultate[c].volum)).join('');
}

main();
