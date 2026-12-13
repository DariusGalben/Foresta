import { API_BASE, API_KEY } from './config.js';

const cache = new Map();

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function apiUrl(path, params = {}) {
  const url = new URL(API_BASE + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  }
  return url;
}

async function fetchWithRetry(url, attempt = 0) {
  let response;
  try {
    response = await fetch(url, { headers: { 'X-App-Key': API_KEY } });
  } catch {
    throw new ApiError('Nu ne-am putut conecta la serverul de date. Verificați conexiunea la internet.', 0);
  }

  if (response.status === 429 && attempt < 4) {
    await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
    return fetchWithRetry(url, attempt + 1);
  }
  if (!response.ok) {
    let message = `Serverul de date a răspuns cu eroarea ${response.status}.`;
    try {
      const body = await response.json();
      if (body?.eroare?.mesaj) message = body.eroare.mesaj;
    } catch {}
    throw new ApiError(message, response.status);
  }
  return response.json();
}

export function api(path, params = {}) {
  const url = apiUrl(path, params);
  const key = url.toString();
  if (!cache.has(key)) {
    const request = fetchWithRetry(url);
    cache.set(key, request);
    request.catch(() => cache.delete(key));
  }
  return cache.get(key);
}

export function tilesUrl(strat) {
  return `${API_BASE}/tiles/${strat}/{z}/{x}/{y}.pbf?app_key=${API_KEY}`;
}

export function loadApvPoints() {
  return api('/apv-2026/geo', { forma: 'punct', limita: 30000 });
}

export function loadNationalStats(grupare = 'strat_zona') {
  return api('/apv-2026/statistici', { grupare });
}
