import { api } from './date.js';
import { initNav, fmt, fmt1, FEL_TAIERE } from './common.js';
import { bare, parti, coloane, cifre, incarca, mc, camioane, numeDirectie } from './grafice.js';

initNav();

const $ = (id) => document.getElementById(id);
const stat = (grupare, extra = {}) => api('/apv-2026/statistici', { grupare, ...extra });

const FEL_SIMPLU = {
  progresive: 'Pădurea se taie în câteva etape, ca puieții să crească la umbra copacilor rămași.',
  accidentale: 'Copaci doborâți de vânt sau zăpadă, ori uscați, care trebuie scoși.',
  rarituri: 'Se scot o parte din copaci, ca ceilalți să aibă loc să crească.',
  afara_ff: 'Copaci din afara pădurii: pășuni, livezi, margini de drum.',
  conservare: 'Tăieri mici în păduri bătrâne, ca să le ajute să se refacă.',
  rase: 'Se taie tot, dintr-o dată, pe toată suprafața.',
  crang: 'Se taie copacii, iar pădurea crește la loc din cioate.',
  neamenajat: 'Pădure fără plan de gospodărire, de obicei a proprietarilor mici.',
  succesive: 'Se taie tot, dar în 2–3 etape, la câțiva ani distanță.',
  gradinarite: 'Se scot copaci aleși, unul câte unul; pădurea rămâne mereu întreagă.',
  altele: 'Alte lucrări.',
  curatiri: 'Se scot copacii tineri, strâmbi sau bolnavi.',
  igiena: 'Se strâng copacii uscați sau bolnavi.',
  pomi_craciun: 'Brazi de Crăciun.',
};

const PROPRIETARI = {
  OCOL: ['Statul', 'pădurile administrate de Romsilva'],
  UAT: ['Primăriile și județele', 'pădurile comunale'],
  PF: ['Oameni obișnuiți', 'persoane fizice'],
  ASOCIATIE_OBSTE: ['Obștile', 'pădurile deținute în comun de un sat'],
  PJ: ['Firmele', 'persoane juridice'],
  CULT: ['Bisericile', 'parohii și mănăstiri'],
};

const LUNI = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const LUNI_LUNG = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

async function sus() {
  const { acoperire: a } = await stat('localizare');
  cifre($('cifre-mari'), [
    { valoare: fmt(a.nr_apv), eticheta: 'acte de tăiere pentru 2026', explicatie: 'Fiecare act e o bucată de pădure unde s-au marcat copaci de tăiat.' },
    { valoare: mc(a.volum_mc), eticheta: 'lemn de tăiat', explicatie: 'Un metru cub e cam cât un cub de lemn cu latura de un metru.' },
    { valoare: fmt(Math.round(a.volum_mc / 25)), eticheta: 'camioane pline', explicatie: 'Dacă un camion duce cam 25 m³, atât ar fi nevoie ca să ducă tot lemnul.' },
  ]);
}

async function loc() {
  const d = await stat('localizare');
  const v = Object.fromEntries(d.date.map((r) => [r.localizare, r.volum_mc]));
  const total = d.acoperire.volum_mc;
  $('t-loc').innerHTML = `<b>Pe scurt</b>Doar pentru ${fmt(Math.round((v.ua / total) * 100))}% din lemn știm exact pădurea în care se taie. Pentru restul știm doar ocolul silvic, o zonă mare cât câteva comune, sau nu știm deloc.`;
  parti($('g-loc'), {
    parts: [
      { name: 'Știm pădurea exactă', value: v.ua, culoare: 'verde', sub: 'Pădurile statului, cu contur pe hartă.' },
      { name: 'Știm doar ocolul silvic', value: v.ocol, culoare: 'galben', sub: 'Apar pe hartă ca un singur punct pe ocol.' },
      { name: 'Nu știm unde', value: v.fara, culoare: 'gri', sub: 'Actul nu spune locul.' },
    ],
  });
}

async function protejat() {
  const { acoperire: a } = await stat('localizare');
  const share = Math.round((a.volum_in_zone_protejate_mc / a.volum_localizat_mc) * 100);
  $('t-protejat').innerHTML = `<b>Pe scurt</b>Din lemnul pe care îl putem pune pe hartă, aproape ${fmt(share)} din fiecare 100 de metri cubi se taie într-o zonă protejată: parc național, sit Natura 2000, pădure virgină sau rezervație.`;
  parti($('g-protejat'), {
    parts: [
      { name: 'În zone protejate', value: a.volum_in_zone_protejate_mc, culoare: 'rosu', sub: `Cam ${camioane(a.volum_in_zone_protejate_mc)}.` },
      { name: 'În afara zonelor protejate', value: a.volum_localizat_mc - a.volum_in_zone_protejate_mc, culoare: 'verde' },
    ],
  });
}

async function fel() {
  const d = await stat('fel_taiere');
  const rows = d.date.filter((r) => r.volum_mc >= 1000);
  const top = rows[0];
  $('t-fel').innerHTML = `<b>Pe scurt</b>Cel mai mult lemn vine din ${(FEL_TAIERE[top.fel_taiere] ?? top.fel_taiere).toLowerCase()}. Tăierile rase, unde se taie tot dintr-o dată, sunt puține ca număr, dar fiecare e mare.`;
  bare($('g-fel'), {
    rows: rows.map((r) => ({
      name: FEL_TAIERE[r.fel_taiere] ?? r.fel_taiere,
      sub: FEL_SIMPLU[r.fel_taiere],
      value: r.volum_mc,
      culoare: r.fel_taiere === 'rase' ? 'rosu' : 'verde',
      tip: `<b>${FEL_TAIERE[r.fel_taiere] ?? r.fel_taiere}</b>${mc(r.volum_mc)} în ${fmt(r.nr_apv)} de acte`,
    })),
    tableHead: ['Felul tăierii', 'Acte', 'Lemn (m³)'],
    tableRows: d.date.map((r) => [FEL_TAIERE[r.fel_taiere] ?? r.fel_taiere, fmt(r.nr_apv), fmt(r.volum_mc)]),
  });
}

async function specii() {
  const d = await stat('specie');
  const top = d.date.slice(0, 10);
  const rest = d.date.slice(10).reduce((s, r) => s + r.volum_mc, 0);
  const total = d.date.reduce((s, r) => s + r.volum_mc, 0);
  $('t-specii').innerHTML = `<b>Pe scurt</b>Fagul și molidul sunt cam ${fmt(Math.round(((top[0].volum_mc + top[1].volum_mc) / total) * 100))}% din tot lemnul. Sunt copacii cei mai des întâlniți în munții noștri.`;
  bare($('g-specii'), {
    rows: [
      ...top.map((r) => ({ name: r.specie.replace(' (L)', ' (lăstar)').replace(' (S)', ' (sămânță)'), value: r.volum_mc })),
      { name: 'Alte specii', sub: `${fmt(d.date.length - 10)} de specii mai rare`, value: rest, culoare: 'gri' },
    ],
    tableHead: ['Specia', 'Acte', 'Lemn (m³)'],
    tableRows: d.date.map((r) => [r.specie, fmt(r.nr_apv), fmt(r.volum_mc)]),
  });
  $('n-specii').textContent = `Specia e cunoscută doar pentru ${fmt1(d.acoperire.procent_volum_cu_specii)}% din lemn. „Lăstar” înseamnă copac crescut din cioată, „sămânță” copac crescut din sămânță.`;
}

async function judete() {
  const d = await stat('directie');
  const rows = d.date.filter((r) => r.directie);
  const privat = d.date.find((r) => !r.directie);
  $('t-judete').innerHTML = `<b>Pe scurt</b>Cel mai mult lemn se taie în ${numeDirectie(rows[0].directie)}, ${numeDirectie(rows[1].directie)} și ${numeDirectie(rows[2].directie)}, județe cu munți și păduri mari de fag și molid. Primele trei sunt colorate cu roșu.`;
  bare($('g-judete'), {
    rows: rows.slice(0, 15).map((r, i) => ({ name: numeDirectie(r.directie), value: r.volum_mc, culoare: i < 3 ? 'rosu' : 'verde', tip: `<b>${numeDirectie(r.directie)}</b>${mc(r.volum_mc)} în ${fmt(r.nr_apv)} de acte` })),
    tableHead: ['Județul', 'Acte', 'Lemn (m³)'],
    tableRows: rows.map((r) => [numeDirectie(r.directie), fmt(r.nr_apv), fmt(r.volum_mc)]),
  });
  $('n-judete').textContent = `Sunt cele 15 județe cu cel mai mult lemn; în tabel le găsești pe toate. Pe lângă ele, ocoalele private (care nu țin de un județ) mai au ${mc(privat.volum_mc)} în ${fmt(privat.nr_apv)} de acte.`;
}

async function proprietari() {
  const d = await stat('tip_proprietar');
  const pf = d.date.find((r) => r.tip_proprietar === 'PF');
  const ocol = d.date.find((r) => r.tip_proprietar === 'OCOL');
  $('t-proprietari').innerHTML = `<b>Pe scurt</b>Cam ${fmt(Math.round((ocol.volum_mc / d.acoperire.volum_mc) * 100))}% din lemn vine din pădurile statului. Oamenii obișnuiți au cele mai multe acte (${fmt(pf.nr_apv)}), dar fiecare e mic: în medie ${fmt(Math.round(pf.volum_mc / pf.nr_apv))} m³, față de ${fmt(Math.round(ocol.volum_mc / ocol.nr_apv))} m³ la stat.`;
  bare($('g-proprietari'), {
    rows: d.date.map((r) => {
      const [nume, sub] = PROPRIETARI[r.tip_proprietar] ?? [r.tip_proprietar, ''];
      return { name: nume, sub, value: r.volum_mc, tip: `<b>${nume}</b>${mc(r.volum_mc)} în ${fmt(r.nr_apv)} de acte, în medie ${fmt(Math.round(r.volum_mc / r.nr_apv))} m³ pe act` };
    }),
    tableHead: ['Proprietar', 'Acte', 'Lemn (m³)', 'Media pe act (m³)'],
    tableRows: d.date.map((r) => [(PROPRIETARI[r.tip_proprietar] ?? [r.tip_proprietar])[0], fmt(r.nr_apv), fmt(r.volum_mc), fmt(Math.round(r.volum_mc / r.nr_apv))]),
  });
}

async function luni() {
  const d = await stat('luna');
  const rows = d.date.filter((r) => r.luna >= '2025-01');
  const vechi = d.date.filter((r) => r.luna < '2025-01').reduce((s, r) => s + r.volum_mc, 0);
  const varf = rows.reduce((m, r) => (r.volum_mc > m.volum_mc ? r : m), rows[0]);
  const [vy, vm] = varf.luna.split('-').map(Number);
  $('t-luni').innerHTML = `<b>Pe scurt</b>Actele pentru 2026 au început să fie semnate încă din vara lui 2025 și au continuat tot anul. Luna cu cel mai mult lemn aprobat a fost ${LUNI_LUNG[vm - 1]} ${vy}, colorată cu roșu.`;
  coloane($('g-luni'), {
    rows: rows.map((r) => {
      const [y, m] = r.luna.split('-').map(Number);
      return {
        value: r.volum_mc,
        lung: `${LUNI_LUNG[m - 1]} ${y}`,
        eticheta: m === 1 || m === 7 ? `${LUNI[m - 1]} ${String(y).slice(2)}` : '',
        accent: r.luna === varf.luna,
      };
    }),
    axa: (v) => (v ? `${fmt1(v / 1e6)} mil.` : '0'),
    tableHead: ['Luna', 'Acte', 'Lemn (m³)'],
    tableRows: rows.map((r) => {
      const [y, m] = r.luna.split('-').map(Number);
      return [`${LUNI_LUNG[m - 1]} ${y}`, fmt(r.nr_apv), fmt(r.volum_mc)];
    }),
  });
  $('n-luni').textContent = `Fiecare coloană e o lună, iar înălțimea arată cât lemn s-a aprobat atunci (în milioane de m³). Mai sunt ${mc(vechi)} din acte semnate înainte de 2025.`;
}

async function dupa() {
  const [p, t] = await Promise.all([
    api('/partizi/statistici', { grupare: 'tip_vanzare' }),
    api('/trasee/statistici', { grupare: 'total' }),
  ]);
  const nr = p.date.reduce((s, r) => s + r.nr_partizi, 0);
  const vol = p.date.reduce((s, r) => s + r.volum_mc, 0);
  const pret = p.date.reduce((s, r) => s + r.pret_mediu_lei_mc * r.volum_mc, 0) / vol;
  const tr = t.date[0];
  cifre($('cifre-dupa'), [
    { valoare: fmt(nr), eticheta: 'loturi vândute de Romsilva', explicatie: `Lemnul statului se vinde la licitație în loturi numite partizi: ${mc(vol)} în total.` },
    { valoare: `${fmt(Math.round(pret))} lei`, eticheta: 'prețul mediu pe m³', explicatie: 'Cât plătește în medie firma care câștigă licitația, pentru un metru cub.' },
    { valoare: fmt(tr.nr_trasee), eticheta: 'drumuri de camion urmărite', explicatie: `Un eșantion din noiembrie 2026, cu GPS: ${fmt(tr.km)} km, în medie ${fmt1(tr.lungime_mediana_km)} km pe drum.` },
  ]);
}

const pasi = [
  ['cifre-mari', 'Se încarcă cifrele…', sus],
  ['g-loc', 'Se încarcă…', loc],
  ['g-protejat', 'Se încarcă…', protejat],
  ['g-fel', 'Se încarcă felurile de tăiere…', fel],
  ['g-specii', 'Se încarcă speciile…', specii],
  ['g-judete', 'Se încarcă județele…', judete],
  ['g-proprietari', 'Se încarcă proprietarii…', proprietari],
  ['g-luni', 'Se încarcă lunile…', luni],
  ['cifre-dupa', 'Se încarcă vânzările și transportul…', dupa],
];
for (const [id, mesaj, fn] of pasi) incarca($(id), mesaj, fn);
