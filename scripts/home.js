import { loadNationalStats } from './date.js';
import { initNav, showState, fmt, fmtMil, pct, escapeHtml } from './common.js';

initNav();

async function renderFacts() {
  const box = document.querySelector('#facts');
  try {
    const { acoperire } = await loadNationalStats('strat_zona');
    const shareProtected = pct(acoperire.volum_in_zone_protejate_mc, acoperire.volum_localizat_mc);
    const values = [
      fmt(acoperire.nr_apv),
      `${fmtMil(acoperire.volum_mc)} m³`,
      `${Math.round(shareProtected)}%`,
    ];
    box.querySelectorAll('.fact__value').forEach((el, index) => { el.textContent = values[index]; });
  } catch (error) {
    showState(box, 'error', `Cifrele naționale nu s-au putut încărca: ${error.message}`, renderFacts);
  }
}

async function renderCoverage() {
  const box = document.querySelector('#coverage');
  showState(box, 'loading', 'Se calculează ce parte din tăieri are loc cunoscut…');
  try {
    const { date, acoperire } = await loadNationalStats('localizare');
    const byKey = Object.fromEntries(date.map((row) => [row.localizare, row]));
    const segments = [
      { key: 'ua', label: 'Contur exact, se poate verifica' },
      { key: 'ocol', label: 'Doar ocolul silvic' },
      { key: 'fara', label: 'Fără loc cunoscut' },
    ].map((segment) => {
      const row = byKey[segment.key] ?? { volum_mc: 0, nr_apv: 0 };
      return { ...segment, share: pct(row.volum_mc, acoperire.volum_mc), count: row.nr_apv };
    });

    box.innerHTML = `
      <div class="coverage__bar" role="img" aria-label="${segments.map((s) => `${escapeHtml(s.label)}: ${Math.round(s.share)}% din volum`).join('; ')}">
        ${segments.map((s) => `<span class="coverage__seg coverage__seg--${s.key}" style="width:${s.share}%"></span>`).join('')}
      </div>
      <ul class="coverage__legend">
        ${segments.map((s) => `
          <li><i class="coverage__seg--${s.key}" aria-hidden="true"></i>
            <span>${escapeHtml(s.label)}, ${fmt(s.count)} APV-uri</span>
            <b>${Math.round(s.share)}% din volum</b></li>`).join('')}
      </ul>`;
  } catch (error) {
    showState(box, 'error', error.message, renderCoverage);
  }
}

renderFacts();
renderCoverage();

const deschidere = document.querySelector('.deschidere');
if (deschidere) {
  const porneste = () => deschidere.classList.add('porneste');
  Promise.race([
    document.fonts.load('250px "Great Vibes"', 'Foresta'),
    new Promise((resolve) => { setTimeout(resolve, 1500); }),
  ]).then(porneste, porneste);

  const antet = document.querySelector('.site-header');
  new IntersectionObserver(([intrare]) => {
    antet.classList.toggle('peste-poza', intrare.intersectionRatio > 0.12);
  }, { threshold: [0, 0.12, 0.5] }).observe(deschidere);
}
