import { escapeHtml, fmt, fmt1, showState } from './common.js';

export const CAMION_MC = 25;

export const DIRECTII = {
  alba: 'Alba', arad: 'Arad', arges: 'Argeș', bacau: 'Bacău', bihor: 'Bihor',
  'bistrita-nasaud': 'Bistrița-Năsăud', botosani: 'Botoșani', braila: 'Brăila', brasov: 'Brașov',
  buzau: 'Buzău', calarasi: 'Călărași', 'caras-severin': 'Caraș-Severin', cluj: 'Cluj',
  constanta: 'Constanța', covasna: 'Covasna', dambovita: 'Dâmbovița', dolj: 'Dolj', galati: 'Galați',
  giurgiu: 'Giurgiu', gorj: 'Gorj', harghita: 'Harghita', hunedoara: 'Hunedoara', ialomita: 'Ialomița',
  iasi: 'Iași', ilfov: 'Ilfov', maramures: 'Maramureș', mehedinti: 'Mehedinți', mures: 'Mureș',
  neamt: 'Neamț', olt: 'Olt', prahova: 'Prahova', salaj: 'Sălaj', 'satu-mare': 'Satu Mare',
  sibiu: 'Sibiu', suceava: 'Suceava', teleorman: 'Teleorman', timis: 'Timiș', tulcea: 'Tulcea',
  valcea: 'Vâlcea', vaslui: 'Vaslui', vrancea: 'Vrancea', bucuresti: 'București',
};

export const numeDirectie = (cheie) => DIRECTII[cheie] ?? (cheie ? cheie.replace(/-/g, ' ') : 'Fără direcție');

export function mc(value) {
  if (value >= 9.95e5) return `${fmt1(value / 1e6)} mil. m³`;
  if (value >= 1e4) return `${fmt(Math.round(value / 1000))} mii m³`;
  return `${fmt(value)} m³`;
}

export function camioane(volum) {
  const n = Math.max(1, Math.round(volum / CAMION_MC));
  return n === 1 ? 'un camion' : `${fmt(n)} de camioane`;
}

let tip;
function tooltip() {
  if (tip) return tip;
  tip = document.createElement('div');
  tip.className = 'viz-tip';
  tip.setAttribute('role', 'tooltip');
  document.body.append(tip);
  return tip;
}

function showTip(target, x, y) {
  const el = tooltip();
  el.innerHTML = target.dataset.tip;
  el.classList.add('is-on');
  const box = el.getBoundingClientRect();
  const left = Math.min(window.innerWidth - box.width - 8, Math.max(8, x - box.width / 2));
  const top = y - box.height - 14 < 8 ? y + 18 : y - box.height - 14;
  el.style.transform = `translate(${left}px, ${top}px)`;
}

function hideTip() {
  tip?.classList.remove('is-on');
}

export function bindTips(root) {
  root.addEventListener('pointermove', (event) => {
    const target = event.target.closest('[data-tip]');
    if (target) showTip(target, event.clientX, event.clientY);
    else hideTip();
  });
  root.addEventListener('pointerleave', hideTip);
  root.addEventListener('focusin', (event) => {
    const target = event.target.closest('[data-tip]');
    if (!target) return;
    const r = target.getBoundingClientRect();
    showTip(target, r.left + r.width / 2, r.top);
  });
  root.addEventListener('focusout', hideTip);
}

const vede = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('is-in');
    vede.unobserve(entry.target);
  }
}, { rootMargin: '0px 0px -12% 0px' });

function tabel(head, rows) {
  return `<details class="viz-table">
    <summary>Vezi cifrele în tabel</summary>
    <div class="viz-table__scroll"><table>
      <thead><tr>${head.map((h, i) => `<th scope="col"${i ? ' class="num"' : ''}>${escapeHtml(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td class="num">${escapeHtml(c)}</td>` : `<th scope="row">${escapeHtml(c)}</th>`)).join('')}</tr>`).join('')}</tbody>
    </table></div>
  </details>`;
}

export function bare(container, { rows, format = mc, culoare = 'verde', tableHead, tableRows, eticheta }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  container.innerHTML = `<figure class="viz" aria-label="${escapeHtml(eticheta ?? '')}">
    <ol class="viz-bars">${rows.map((r, i) => `
      <li class="viz-bar" tabindex="0" style="--i:${i}" data-tip="${escapeHtml(r.tip ?? `<b>${escapeHtml(r.name)}</b>${format(r.value)}`)}">
        <span class="viz-bar__name">${escapeHtml(r.name)}${r.sub ? `<small>${escapeHtml(r.sub)}</small>` : ''}</span>
        <span class="viz-bar__track"><span class="viz-bar__fill viz--${r.culoare ?? culoare}" style="--w:${(r.value / max) * 100}%"></span></span>
        <span class="viz-bar__value">${format(r.value)}</span>
      </li>`).join('')}
    </ol>
    ${tableHead ? tabel(tableHead, tableRows) : ''}
  </figure>`;
  bindTips(container);
  vede.observe(container.querySelector('.viz'));
}

export function perechi(container, { rows, serii, format, tableHead, tableRows }) {
  const max = Math.max(...rows.flatMap((r) => r.values), 1);
  container.innerHTML = `<figure class="viz">
    <ul class="viz-legend">${serii.map((s) => `<li><i class="viz--${s.culoare}"></i>${escapeHtml(s.nume)}</li>`).join('')}</ul>
    <ol class="viz-bars viz-bars--perechi">${rows.map((r, i) => `
      <li class="viz-bar" tabindex="0" style="--i:${i}" data-tip="${escapeHtml(`<b>${escapeHtml(r.name)}</b>${serii.map((s, k) => `${escapeHtml(s.nume)}: ${format(r.values[k])}`).join('<br>')}`)}">
        <span class="viz-bar__name">${escapeHtml(r.name)}${r.sub ? `<small>${escapeHtml(r.sub)}</small>` : ''}</span>
        <span class="viz-bar__stack">${serii.map((s, k) => `
          <span class="viz-bar__row"><span class="viz-bar__track"><span class="viz-bar__fill viz--${s.culoare}" style="--w:${(r.values[k] / max) * 100}%"></span></span>
          <span class="viz-bar__value">${format(r.values[k])}</span></span>`).join('')}
        </span>
      </li>`).join('')}
    </ol>
    ${tableHead ? tabel(tableHead, tableRows) : ''}
  </figure>`;
  bindTips(container);
  vede.observe(container.querySelector('.viz'));
}

export function parti(container, { parts, total, format = mc, eticheta }) {
  const sum = total ?? parts.reduce((s, p) => s + p.value, 0);
  container.innerHTML = `<figure class="viz">
    <div class="viz-split" role="img" aria-label="${escapeHtml(eticheta ?? parts.map((p) => `${p.name}: ${fmt(Math.round((p.value / sum) * 100))}%`).join(', '))}">
      ${parts.map((p, i) => {
        const share = (p.value / sum) * 100;
        return `<span class="viz-split__part viz--${p.culoare}" tabindex="0" style="--w:${share}%; --i:${i}"
          data-tip="${escapeHtml(`<b>${escapeHtml(p.name)}</b>${format(p.value)}, adică ${fmt(Math.round(share))}%`)}"><b>${fmt(Math.round(share))}%</b></span>`;
      }).join('')}
    </div>
    <ul class="viz-legend viz-legend--split">${parts.map((p) => `<li><i class="viz--${p.culoare}"></i><span><b>${escapeHtml(p.name)}</b> ${format(p.value)}${p.sub ? `<small>${escapeHtml(p.sub)}</small>` : ''}</span></li>`).join('')}</ul>
  </figure>`;
  bindTips(container);
  const viz = container.querySelector('.viz');
  vede.observe(viz);
  requestAnimationFrame(() => {
    for (const part of viz.querySelectorAll('.viz-split__part')) {
      const label = part.querySelector('b');
      if (label.scrollWidth + 14 > part.clientWidth) label.hidden = true;
    }
  });
}

function pasRotund(max) {
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
  return { step, top: Math.ceil(max / step) * step };
}

export function coloane(container, { rows, format = mc, axa = (v) => fmt(v), tableHead, tableRows }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const { step, top } = pasRotund(max);
  const ticks = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  container.innerHTML = `<figure class="viz">
    <div class="viz-cols" style="--n:${rows.length}">
      <div class="viz-cols__grid" aria-hidden="true">${ticks.map((t) => `<span style="--y:${(t / top) * 100}%"><em>${axa(t)}</em></span>`).join('')}</div>
      <ol class="viz-cols__plot">${rows.map((r, i) => `
        <li tabindex="0" style="--h:${(r.value / top) * 100}%; --i:${i}" data-tip="${escapeHtml(`<b>${escapeHtml(r.lung ?? r.name)}</b>${format(r.value)}`)}">
          <span class="viz-cols__bar${r.accent ? ' viz--rosu' : ' viz--verde'}"></span>
          <span class="viz-cols__x">${r.eticheta ?? ''}</span>
        </li>`).join('')}
      </ol>
    </div>
    ${tableHead ? tabel(tableHead, tableRows) : ''}
  </figure>`;
  bindTips(container);
  vede.observe(container.querySelector('.viz'));
}

export function cifre(container, items) {
  container.innerHTML = items.map((c) => `<div class="cifra">
      <span class="cifra__valoare">${escapeHtml(c.valoare)}</span>
      <span class="cifra__eticheta">${escapeHtml(c.eticheta)}</span>
      ${c.explicatie ? `<p>${escapeHtml(c.explicatie)}</p>` : ''}
    </div>`).join('');
}

export async function incarca(container, mesaj, fn) {
  showState(container, 'loading', mesaj);
  try {
    await fn();
  } catch (error) {
    showState(container, 'error', error.message, () => incarca(container, mesaj, fn));
  }
}
