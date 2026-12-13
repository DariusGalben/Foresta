import { cereDate } from "./api.js";

function procent(parte, total) {
  if (!Number.isFinite(parte) || !Number.isFinite(total)) return null;
  if (total <= 0 || parte < 0 || parte > total) return null;
  return 100 * parte / total;
}

export function calculeazaScor(C, E, F) {
  if (![C, E, F].every(x => Number.isFinite(x) && x >= 0 && x <= 100)) return null;
  return 0.60 * C + 0.25 * E + 0.15 * F;
}

async function statisticiC(directie) {
  const rezultat = await cereDate("/apv-2026/statistici", {
    grupare: "strat_zona", directie
  }, true);
  const a = rezultat.acoperire;
  if (!a || !Array.isArray(rezultat.date)) throw new Error("Lipsesc statisticile APV.");

  const total = a.nr_apv;
  const localizate = a.nr_apv_localizate;
  const faraContur = Number.isFinite(total) && Number.isFinite(localizate)
    ? total - localizate : null;

  return {
    acoperire: a,
    nrFaraContur: faraContur,
    procentFaraContur: procent(faraContur, total),
    procentCuContur: procent(localizate, total),
    procentVolumLocalizat: procent(a.volum_localizat_mc, a.volum_mc),
    procentVolumProtejat: procent(a.volum_in_zone_protejate_mc, a.volum_localizat_mc),
    zone: rezultat.date
  };
}

export function statisticiNationale() {
  return statisticiC();
}

async function directiiSilvice() {
  const rezultat = await cereDate("/ocoale", { tip: "stat" }, true);
  const directii = new Map();
  for (const ocol of rezultat.date) {
    if (ocol.judet && ocol.directie?.cheie) directii.set(ocol.judet, ocol.directie.cheie);
  }
  return directii;
}

export async function listaJudete() {
  const directii = await directiiSilvice();
  return [...directii.keys()].sort((a, b) => a.localeCompare(b, "ro"));
}

function identificaJudet(directii, nume) {
  const cautat = String(nume).trim();
  for (const [judet, directie] of directii) {
    if (judet.localeCompare(cautat, "ro", { sensitivity: "base" }) === 0 ||
        directie === cautat.toLowerCase()) return { judet, directie };
  }
  throw new Error("Județ necunoscut: " + cautat);
}

async function randJudet(cale, filtre, camp, judet) {
  const raspuns = await cereDate(cale, { grupare: "judet", ...filtre }, true);
  return raspuns.date.find(rand => rand[camp] === judet) ?? null;
}

async function analizeaza({ judet, directie }) {
  const oferta = filtre => randJudet("/partizi/statistici", filtre, "cod", judet);
  const trasee = filtre => randJudet("/trasee/statistici", filtre, "judet", judet);

  const surse = {
    exploatare: statisticiC(directie),
    oferta: oferta({}),
    ofertaZona: oferta({ in_zona: "oricare" }),
    toateTraseele: trasee({}),
    dinPadure: trasee({ tip_provenienta: "apv" }),
    prinZone: trasee({ tip_provenienta: "apv", zona: "oricare" })
  };

  const rezultate = await Promise.allSettled(Object.values(surse));
  const date = {};
  const erori = {};
  for (const [i, nume] of Object.keys(surse).entries()) {
    const rezultat = rezultate[i];
    date[nume] = rezultat.status === "fulfilled" ? rezultat.value : null;
    if (rezultat.status === "rejected") erori[nume] = rezultat.reason.message;
  }

  const C = date.exploatare?.procentVolumProtejat ?? null;
  const E = procent(date.ofertaZona?.volum_mc, date.oferta?.volum_mc);
  const F = procent(date.prinZone?.nr_trasee, date.dinPadure?.nr_trasee);
  return { judet, directie, C, E, F, scor: calculeazaScor(C, E, F), ...date, erori };
}

export async function analizaJudet(nume) {
  const directii = await directiiSilvice();
  return analizeaza(identificaJudet(directii, nume));
}

export async function comparaJudete(primul, alDoilea) {
  const directii = await directiiSilvice();
  const a = identificaJudet(directii, primul);
  const b = identificaJudet(directii, alDoilea);
  if (a.judet === b.judet) throw new Error("Alege două județe diferite.");
  return Promise.all([analizeaza(a), analizeaza(b)]);
}
