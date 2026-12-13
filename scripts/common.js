const numberFormat = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 1 });

export const fmt = (value) => numberFormat.format(value ?? 0);
export const fmt1 = (value) => decimalFormat.format(value ?? 0);
export const fmtM3 = (value) => `${fmt(value)} m³`;

export function fmtMil(value) {
  return `${decimalFormat.format(value / 1e6)} mil.`;
}

export function pct(part, total) {
  if (!total) return 0;
  return Math.min(100, (part / total) * 100);
}

export function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
}

export function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function baseMapStyle() {
  return currentTheme() === 'dark'
    ? 'https://tiles.openfreemap.org/styles/dark'
    : 'https://tiles.openfreemap.org/styles/positron';
}

export function onThemeChange(callback) {
  window.addEventListener('temachange', () => callback(currentTheme()));
}

function initTheme() {
  const button = document.querySelector('.theme-toggle');
  if (!button) return;
  const sync = () => {
    const dark = currentTheme() === 'dark';
    button.setAttribute('aria-pressed', String(dark));
    button.setAttribute('aria-label', dark ? 'Temă deschisă' : 'Temă închisă');
  };
  sync();
  button.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('foresta-tema', next); } catch {}
      sync();
      window.dispatchEvent(new Event('temachange'));
    };

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !reduce) document.startViewTransition(apply);
    else apply();
  });
}

export function swapBaseStyle(map, url) {
  if (!map.__baseIds) return;
  const { layers: baseLayers, sources: baseSources } = map.__baseIds;
  map.setStyle(url, {
    transformStyle: (previous, next) => {
      const ownSources = Object.fromEntries(Object.entries(previous.sources).filter(([id]) => !baseSources.has(id)));
      const ownLayers = previous.layers.filter((layer) => !baseLayers.has(layer.id));
      const firstSymbol = next.layers.findIndex((layer) => layer.type === 'symbol');
      const layers = [...next.layers];

      const below = ownLayers.filter((layer) => layer.type === 'fill' || layer.type === 'line' || layer.type === 'raster');
      const above = ownLayers.filter((layer) => !below.includes(layer));
      layers.splice(firstSymbol < 0 ? layers.length : firstSymbol, 0, ...below);
      layers.push(...above);
      map.__baseIds = { layers: new Set(next.layers.map((l) => l.id)), sources: new Set(Object.keys(next.sources)) };
      return { ...next, sources: { ...next.sources, ...ownSources }, layers };
    },
  });
}

export function rememberBaseStyle(map) {
  const style = map.getStyle();
  map.__baseIds = { layers: new Set(style.layers.map((l) => l.id)), sources: new Set(Object.keys(style.sources)) };
}

export const POZA = (id, w = 600) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;

const MENIU = {
  index: { text: 'Ce este Foresta și de unde vin datele', poza: '1661267806268-aef18605842e' },
  harta: { text: 'Fiecare tăiere din 2026, lângă zonele protejate', poza: '1652048342021-b36a04ce7ca9' },
  sector: { text: 'Presiunea pe județe, zone afectate și camioane', poza: '1627671023546-1961cc129daa' },
  arii: { text: 'Ariile protejate cu cele mai multe tăieri', poza: '1773916543957-d370611ac764' },
  semnale: { text: 'Tăieri care merită verificate', poza: '1770663590075-1b5df7fc7513' },
  statistici: { text: 'Cifrele pe județe, specii și feluri de tăiere', poza: '1626197849364-664e6b759261' },
};

function initPill() {
  const nav = document.querySelector('.nav');
  const pill = nav?.querySelector('.nav-pill');
  if (!pill) return;
  const links = [...nav.querySelectorAll('.nav-list a')];
  const active = links.find((link) => link.getAttribute('aria-current') === 'page');

  const moveTo = (link, instant = false) => {
    if (!link || !link.offsetWidth) { pill.style.opacity = '0'; return; }
    const navBox = nav.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    pill.classList.toggle('is-instant', instant);
    pill.dataset.x = String(box.left - navBox.left);
    pill.style.transform = `translateX(${box.left - navBox.left}px)`;
    pill.style.width = `${box.width}px`;
    pill.style.opacity = '1';
  };

  let start = null;
  try { start = sessionStorage.getItem('foresta-pastila'); sessionStorage.removeItem('foresta-pastila'); } catch {}
  if (start && active) {
    const [x, width] = start.split(',');
    pill.classList.add('is-instant');
    pill.style.transform = `translateX(${x}px)`;
    pill.style.width = width;
    pill.style.opacity = '1';
    requestAnimationFrame(() => requestAnimationFrame(() => moveTo(active)));
  } else {
    moveTo(active, true);
  }

  links.forEach((link) => {
    link.addEventListener('pointerenter', () => moveTo(link));
    link.addEventListener('focus', () => moveTo(link));
  });
  nav.addEventListener('pointerleave', () => moveTo(active));
  window.addEventListener('resize', () => moveTo(active, true));
  document.fonts?.ready.then(() => moveTo(active, true));
}

function initMenu() {
  const toggle = document.querySelector('.nav-toggle');
  const links = [...document.querySelectorAll('.nav-list a')];
  if (!toggle || !links.length) return;
  const menu = document.createElement('nav');
  menu.className = 'menu';
  menu.id = 'meniu';
  menu.setAttribute('aria-label', 'Meniu');
  menu.innerHTML = links.map((link, index) => {
    const key = link.getAttribute('href').replace('./', '').replace('.html', '');
    const info = MENIU[key] ?? { text: '', poza: MENIU.index.poza };
    const current = link.getAttribute('aria-current') === 'page' ? ' aria-current="page"' : '';
    return `<a class="menu__item" href="${link.getAttribute('href')}" style="--i: ${index}"${current}>
      <img src="${POZA(info.poza, 200)}" alt="" loading="lazy" />
      <div><b>${escapeHtml(link.textContent)}</b><span>${escapeHtml(info.text)}</span></div>
    </a>`;
  }).join('');
  document.querySelector('.site-header').after(menu);

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.nav-toggle__text').textContent = open ? 'Închide' : 'Meniu';
    menu.classList.toggle('is-open', open);
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setOpen(false); });
  window.addEventListener('pageshow', () => setOpen(false));
}

export function initNav() {
  initTheme();
  initPill();
  initMenu();
}

export function showState(container, kind, message, onRetry) {
  container.innerHTML = '';
  const box = document.createElement('div');
  box.className = `state state--${kind}`;
  box.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  if (kind === 'loading') {
    const spinner = document.createElement('span');
    spinner.className = 'state__spinner';
    spinner.setAttribute('aria-hidden', 'true');
    box.append(spinner);
  }
  const text = document.createElement('p');
  text.textContent = message;
  box.append(text);
  if (onRetry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--quiet';
    button.textContent = 'Încearcă din nou';
    button.addEventListener('click', onRetry);
    box.append(button);
  }
  container.append(box);
}

export const FEL_TAIERE = {
  progresive: 'Tăieri progresive',
  accidentale: 'Produse accidentale',
  rarituri: 'Rărituri',
  afara_ff: 'În afara fondului forestier',
  conservare: 'Tăieri de conservare',
  rase: 'Tăieri rase',
  crang: 'Crâng',
  neamenajat: 'Pădure fără amenajament',
  succesive: 'Tăieri succesive',
  gradinarite: 'Tăieri cvasigrădinărite',
  altele: 'Altele',
  curatiri: 'Curățiri',
  igiena: 'Tăieri de igienă',
  pomi_craciun: 'Pomi de Crăciun',
};

export const STRATURI = {
  'natura2000': 'Natura 2000',
  'arii-protejate': 'Arii protejate',
  'zonare-parcuri': 'Zonarea parcurilor',
  'zone-conservare': 'Zone de conservare specială',
  'unesco': 'Păduri de fag UNESCO',
  'paduri-virgine': 'Păduri virgine',
};

export const NIVEL = {
  interzis: { label: 'Regim strict: tăierea nu e permisă', short: 'Regim strict' },
  conditionat: { label: 'Zonă protejată: tăieri cu condiții', short: 'Cu condiții' },
  permis: { label: 'Zonă protejată: activități permise', short: 'Permis' },
  liber: { label: 'În afara zonelor protejate', short: 'În afara zonelor' },
};
