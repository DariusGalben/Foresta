import { api } from './date.js';
import { initNav, fmt, fmt1, escapeHtml, FEL_TAIERE } from './common.js';
import { bare, perechi, incarca, mc, camioane } from './grafice.js';

initNav();

const $ = (id) => document.getElementById(id);
const stat = (grupare, extra = {}) => api('/apv-2026/statistici', { grupare, ...extra });

const TIPURI = [
  { strat: 'paduri-virgine', nume: 'Păduri virgine', scurt: 'Păduri virgine', regula: 'rosu', regulaText: 'Nu se taie nimic',
    text: 'Păduri în care omul nu a intervenit de sute de ani. Sunt pe lista națională a pădurilor virgine și nu se taie deloc.' },
  { strat: 'unesco', nume: 'Păduri de fag UNESCO', scurt: 'UNESCO', regula: 'rosu', regulaText: 'Nu se taie în zona centrală',
    text: 'Păduri vechi de fag, patrimoniu al întregii lumi. În zona centrală nu se taie nimic; în jurul ei se taie doar cu grijă.' },
  { strat: 'zonare-parcuri', nume: 'Zonele din parcuri', scurt: 'Zone din parcuri', regula: 'rosu', regulaText: 'Nu se taie în zonele stricte',
    text: 'Fiecare parc e împărțit în zone. În zona de protecție integrală sau strictă nu se taie nimic. În celelalte se taie după planul parcului.' },
  { strat: 'arii-protejate', nume: 'Parcuri și rezervații', scurt: 'Parcuri și rezervații', regula: 'galben', regulaText: 'Depinde de zonă',
    text: 'Parcuri naționale, parcuri naturale și rezervații ocrotite prin lege. Ce se poate tăia depinde de zona din parc.' },
  { strat: 'zone-conservare', nume: 'Zone de conservare specială', scurt: 'Conservare specială', regula: 'galben', regulaText: 'Doar după plan',
    text: 'Bucăți de pădure păstrate cu grijă. Se face doar ce scrie în planul de management, cu acordul administratorului.' },
  { strat: 'natura2000', nume: 'Situri Natura 2000', scurt: 'Natura 2000', regula: 'galben', regulaText: 'Se taie cu reguli',
    text: 'Locuri importante pentru plante și animale rare din toată Europa. Se poate tăia, dar după un plan, ca să nu fie afectate speciile.' },
];
const DUPA_STRAT = Object.fromEntries(TIPURI.map((t) => [t.strat, t]));

function reguli() {
  $('reguli').innerHTML = TIPURI.map((t) => `<li>
      <div><b>${escapeHtml(t.nume)}</b><span class="regula"><i class="viz--${t.regula}"></i>${escapeHtml(t.regulaText)}</span></div>
      <p>${escapeHtml(t.text)}</p>
    </li>`).join('');
}

async function peTipuri() {
  const d = await stat('strat_zona');
  const n2000 = d.date.find((r) => r.strat_zona === 'natura2000');
  $('t-tipuri').innerHTML = `<b>Pe scurt</b>Cel mai mult lemn se taie în siturile Natura 2000: ${mc(n2000.volum_in_zona_mc)}, cam ${camioane(n2000.volum_in_zona_mc)}. Acolo tăierea e permisă, dar cu reguli. În pădurile virgine și în zonele stricte ale parcurilor nu ar trebui să se taie nimic, și totuși apar câteva tăieri.`;
  bare($('g-tipuri'), {
    rows: d.date.map((r) => {
      const t = DUPA_STRAT[r.strat_zona];
      return {
        name: t?.nume ?? r.strat_zona,
        sub: `${fmt(r.nr_apv)} de tăieri, ${fmt(Math.round(r.suprafata_in_zona_ha))} ha`,
        value: r.volum_in_zona_mc,
        tip: `<b>${t?.nume ?? r.strat_zona}</b>${mc(r.volum_in_zona_mc)} de lemn în zonă<br>${fmt(r.nr_apv)} de tăieri ating zona<br>${fmt1(r.suprafata_in_zona_ha)} ha tăiate în zonă`,
      };
    }),
    tableHead: ['Tipul de zonă', 'Tăieri', 'Lemn în zonă (m³)', 'Suprafață în zonă (ha)'],
    tableRows: d.date.map((r) => [DUPA_STRAT[r.strat_zona]?.nume ?? r.strat_zona, fmt(r.nr_apv), fmt(r.volum_in_zona_mc), fmt1(r.suprafata_in_zona_ha)]),
  });
}

export const strict = (z) => (z.strat === 'zonare-parcuri' && /integral|strict/i.test(z.denumire))
  || z.strat === 'paduri-virgine'
  || (z.strat === 'unesco' && /central/i.test(z.denumire));

const DINTRE = {
  natura2000: 'siturile Natura 2000',
  'arii-protejate': 'parcurile și rezervațiile',
  'zonare-parcuri': 'zonele din parcuri',
  'zone-conservare': 'zonele de conservare specială',
  unesco: 'pădurile de fag UNESCO',
  'paduri-virgine': 'pădurile virgine',
};

let zone = [];
let stratAles = 'natura2000';

function deseneazaTop() {
  const t = DUPA_STRAT[stratAles];
  const rows = zone.filter((z) => z.strat === stratAles).sort((a, b) => b.volum_in_zona_mc - a.volum_in_zona_mc);
  for (const button of $('tab-arii').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.strat === stratAles));
  }
  if (!rows.length) {
    $('t-top').innerHTML = '<b>Pe scurt</b>Nu am găsit tăieri în acest tip de zonă.';
    $('g-top').innerHTML = '';
    return;
  }
  const top = rows[0];
  $('t-top').innerHTML = `<b>Pe scurt</b>Dintre ${DINTRE[stratAles]}, cel mai mult lemn se taie în ${escapeHtml(top.denumire.trim() || top.zona)}: ${mc(top.volum_in_zona_mc)}, cam ${camioane(top.volum_in_zona_mc)}, din ${fmt(top.nr_apv)} de tăieri. ${rows.length > 1 ? `În total, ${fmt(rows.length)} de arii de acest fel au tăieri în 2026.` : ''}`;
  bare($('g-top'), {
    rows: rows.slice(0, 12).map((z) => ({
      name: z.denumire.trim() || z.zona,
      sub: `${z.zona}, ${fmt(z.nr_apv)} ${z.nr_apv === 1 ? 'tăiere' : 'de tăieri'}`,
      value: z.volum_in_zona_mc,
      culoare: strict(z) ? 'rosu' : 'verde',
      tip: `<b>${escapeHtml(z.denumire.trim() || z.zona)}</b>${mc(z.volum_in_zona_mc)} de lemn în arie<br>${fmt(z.nr_apv)} de tăieri, ${fmt1(z.suprafata_in_zona_ha)} ha`,
    })),
    tableHead: ['Aria', 'Cod', 'Tăieri', 'Lemn în arie (m³)', 'Suprafață (ha)'],
    tableRows: rows.map((z) => [z.denumire.trim() || z.zona, z.zona, fmt(z.nr_apv), fmt(z.volum_in_zona_mc), fmt1(z.suprafata_in_zona_ha)]),
  });
}

async function topArii() {
  const d = await stat('zona');
  zone = d.date;
  const prezente = new Set(zone.map((z) => z.strat));
  $('tab-arii').innerHTML = ['natura2000', 'arii-protejate', 'zonare-parcuri', 'zone-conservare', 'unesco', 'paduri-virgine']
    .map((strat) => DUPA_STRAT[strat]).filter((t) => prezente.has(t.strat))
    .map((t) => `<button type="button" data-strat="${t.strat}" aria-pressed="false">${escapeHtml(t.scurt)}</button>`).join('');
  $('tab-arii').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    stratAles = button.dataset.strat;
    deseneazaTop();
  });
  deseneazaTop();
}

async function comparatie() {
  const [toate, protejate] = await Promise.all([
    stat('fel_taiere', { localizare: 'ua' }),
    stat('fel_taiere', { in_zona: 'oricare' }),
  ]);
  const totalT = toate.date.reduce((s, r) => s + r.volum_mc, 0);
  const totalP = protejate.date.reduce((s, r) => s + r.volum_mc, 0);
  const inP = Object.fromEntries(protejate.date.map((r) => [r.fel_taiere, r.volum_mc]));
  const rows = toate.date
    .map((r) => ({ fel: r.fel_taiere, toate: (r.volum_mc / totalT) * 100, protejate: ((inP[r.fel_taiere] ?? 0) / totalP) * 100 }))
    .filter((r) => r.toate >= 1 || r.protejate >= 1)
    .sort((a, b) => b.protejate - a.protejate);
  const rase = rows.find((r) => r.fel === 'rase');
  $('t-fel').innerHTML = `<b>Pe scurt</b>Comparăm ce fel de tăieri se fac în zonele protejate cu cele din toate pădurile pe care le vedem pe hartă. Dacă bara roșie e mai lungă decât cea verde, acel fel de tăiere e mai des întâlnit în zonele protejate.${rase ? ` Tăierile rase sunt ${fmt1(rase.protejate)}% din lemnul tăiat în zone protejate.` : ''}`;
  const pc = (v) => `${fmt1(v)}%`;
  perechi($('g-fel'), {
    serii: [
      { nume: 'În zone protejate', culoare: 'rosu' },
      { nume: 'În toate pădurile de pe hartă', culoare: 'verde' },
    ],
    rows: rows.map((r) => ({ name: FEL_TAIERE[r.fel] ?? r.fel, values: [r.protejate, r.toate] })),
    format: pc,
    tableHead: ['Felul tăierii', 'În zone protejate', 'În toate pădurile'],
    tableRows: rows.map((r) => [FEL_TAIERE[r.fel] ?? r.fel, pc(r.protejate), pc(r.toate)]),
  });
}

reguli();
incarca($('g-tipuri'), 'Se încarcă tipurile de zone…', peTipuri);
incarca($('g-top'), 'Se încarcă ariile…', topArii);
incarca($('g-fel'), 'Se încarcă felurile de tăiere…', comparatie);
