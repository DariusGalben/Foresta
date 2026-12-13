const bazaAPI = "https://zebrahack.iqnox.tech/api/v1";
let cheie = "";
const memorie = new Map();

export function seteazaCheia(valoare) {
  cheie = valoare.trim();
  memorie.clear();
}

export function folosesteAPI() {
  return cheie.length > 0;
}

async function descarca(url) {
  const control = new AbortController();
  const limita = setTimeout(() => control.abort(), 20000);

  try {
    const raspuns = await fetch(url, {
      headers: { "X-App-Key": cheie },
      signal: control.signal,
      redirect: "error"
    });
    if (raspuns.status === 401 || raspuns.status === 403) {
      throw new Error("Verifică Data API key.");
    }
    if (raspuns.status === 429) {
      const pauza = raspuns.headers.get("Retry-After");
      throw new Error("Prea multe cereri. Reîncearcă după " +
        (pauza && /^\d+$/.test(pauza) ? pauza + " s." : "o pauză."));
    }
    if (!raspuns.ok) {
      const detalii = await raspuns.json().catch(() => null);
      throw new Error(detalii?.eroare?.mesaj || "Eroare HTTP " + raspuns.status);
    }
    return await raspuns.json();
  } catch (eroare) {
    if (eroare.name === "AbortError") throw new Error("Cererea a depășit 20 de secunde.");
    throw eroare;
  } finally {
    clearTimeout(limita);
  }
}

export async function cereDate(cale, filtre = {}, memoreaza = false) {
  if (!folosesteAPI()) throw new Error("Lipsește Data API key din api.js.");
  if (!cale.startsWith("/")) throw new Error("Calea trebuie să înceapă cu /.");

  const url = new URL(bazaAPI + cale);
  for (const [nume, valoare] of Object.entries(filtre)) {
    if (valoare != null && valoare !== "") url.searchParams.set(nume, valoare);
  }
  if (!memoreaza) return descarca(url);

  const id = url.href;
  if (memorie.has(id)) return memorie.get(id);
  const cerere = descarca(url);
  memorie.set(id, cerere);
  try {
    return await cerere;
  } catch (eroare) {
    if (memorie.get(id) === cerere) memorie.delete(id);
    throw eroare;
  }
}
