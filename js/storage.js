// Clés utilisées dans localStorage
const STORAGE_KEY = 'onda_backoffice_data';
const SESSION_KEY = 'onda_backoffice_session';

const ENTITY_KEYS = ['flights', 'gates', 'aircraft', 'airlines', 'crews', 'incidents'];

export async function loadInitialData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    let data = null;
    try {
      data = JSON.parse(saved);
    } catch (error) {
      localStorage.removeItem(STORAGE_KEY);
    }
    if (data && typeof data === 'object' &&
        ENTITY_KEYS.every(function (key) { return Array.isArray(data[key]); })) {
      return data;
    }
    localStorage.removeItem(STORAGE_KEY);
  }

  const response = await fetch('./data/seed-data.json');
  if (!response.ok) {
    throw new Error('Impossible de charger seed-data.json (HTTP ' + response.status + ').');
  }
  const data = await response.json();
  if (!data || !ENTITY_KEYS.every(function (key) { return Array.isArray(data[key]); })) {
    throw new Error('Le fichier seed-data.json ne contient pas les six listes attendues.');
  }
  saveData(data);
  return data;
}

export function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export async function resetInitialData() {
  localStorage.removeItem(STORAGE_KEY);
  return loadInitialData();
}

export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const user = JSON.parse(raw);
    if (!user || !user.email || !user.name || !['ADMIN', 'OPERATOR'].includes(user.role)) {
      clearSession();
      return null;
    }
    return user;
  } catch (err) {
    clearSession();
    return null;
  }
}

export function setSession(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}
