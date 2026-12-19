// Clés utilisées dans localStorage
const STORAGE_KEY = 'onda_backoffice_data';
const SESSION_KEY = 'onda_backoffice_session';

// Données minimales si le fichier JSON ne se charge pas
const DEFAULT_DATA = {
  flights: [
    { id: 'FL-101', flightCode: 'AT204', airline: 'Royal Air Maroc', airport: 'CMN', destination: 'CDG', gate: 'B14', delayMin: 5, seats: 168, status: 'Embarquement' }
  ],
  gates: [
    { id: 'GT-01', code: 'B14', airport: 'CMN', terminal: 'T1', capacity: 220, status: 'Occupée' }
  ],
  aircraft: [
    { id: 'AC-01', registration: 'CN-RGH', model: 'Boeing 737-800', airport: 'CMN', seats: 168, status: 'En service' }
  ],
  airlines: [
    { id: 'AL-01', iata: 'AT', name: 'Royal Air Maroc', hub: 'CMN', fleetSize: 54, status: 'Active' }
  ],
  crews: [
    { id: 'CR-01', code: 'SOL-CMN-01', zone: 'T1 Est', airport: 'CMN', shift: 'Matin', status: 'Disponible' }
  ],
  incidents: [
    { id: 'INC-01', flightCode: 'AT512', airport: 'RAK', cause: 'Météo', delayMin: 22, status: 'Ouvert' }
  ]
};

export async function loadInitialData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const data = JSON.parse(saved);
      if (data && typeof data === 'object') {
        for (const key of Object.keys(DEFAULT_DATA)) {
          if (!Array.isArray(data[key])) {
            data[key] = JSON.parse(JSON.stringify(DEFAULT_DATA[key]));
          }
        }
        saveData(data);
        return data;
      }
    } catch (err) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  try {
    const response = await fetch('./data/seed-data.json');
    if (!response.ok) {
      throw new Error('Impossible de charger seed-data.json');
    }
    const data = await response.json();
    saveData(data);
    return data;
  } catch (err) {
    const copy = JSON.parse(JSON.stringify(DEFAULT_DATA));
    saveData(copy);
    return copy;
  }
}

export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    return false;
  }
}

export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const user = JSON.parse(raw);
    if (!user || !user.email || !user.name || !user.role) {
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
