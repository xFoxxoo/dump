const STORAGE_KEY = 'onda_backoffice_data';
const SESSION_KEY = 'onda_backoffice_session';
const ENTITY_KEYS = ['airports', 'airlines', 'gates', 'aircraft', 'flights', 'incidents'];

function assertUnique(records, field, label) {
  const seen = new Set();
  records.forEach(function (record) {
    const value = String(record[field] || '').trim().toUpperCase();
    if (!value || seen.has(value)) {
      throw new Error(label + ' manquant ou dupliqué : ' + value);
    }
    seen.add(value);
  });
}

export function validateData(data) {
  if (!data || !ENTITY_KEYS.every(function (key) { return Array.isArray(data[key]); })) {
    throw new Error('Les six listes relationnelles sont requises.');
  }

  const airports = new Map(data.airports.map(function (item) { return [item.id, item]; }));
  const airlines = new Map(data.airlines.map(function (item) { return [item.id, item]; }));
  const gates = new Map(data.gates.map(function (item) { return [item.id, item]; }));
  const aircraft = new Map(data.aircraft.map(function (item) { return [item.id, item]; }));
  const flights = new Map(data.flights.map(function (item) { return [item.id, item]; }));

  ENTITY_KEYS.forEach(function (key) { assertUnique(data[key], 'id', 'Identifiant ' + key); });
  assertUnique(data.airports, 'iata', 'Code IATA aéroport');
  assertUnique(data.airlines, 'iata', 'Code IATA compagnie');
  assertUnique(data.aircraft, 'registration', 'Immatriculation');
  assertUnique(data.gates, 'code', 'Code porte');
  assertUnique(data.flights, 'flightCode', 'Code vol');

  data.airlines.forEach(function (airline) {
    if (!airports.has(airline.hubAirportId)) throw new Error('Hub invalide pour ' + airline.iata + '.');
    if (!['Active', 'Suspendue'].includes(airline.status)) throw new Error('Statut invalide pour ' + airline.iata + '.');
  });
  data.airports.forEach(function (airport) {
    if (!Array.isArray(airport.terminals) || !airport.terminals.length ||
        !['Actif', 'Fermé'].includes(airport.status)) {
      throw new Error('Terminaux ou statut invalide pour l’aéroport ' + airport.iata + '.');
    }
    if (new Set(airport.terminals.map(function (terminal) { return terminal.toUpperCase(); })).size !== airport.terminals.length) {
      throw new Error('Un terminal est en double pour l’aéroport ' + airport.iata + '.');
    }
  });
  data.gates.forEach(function (gate) {
    const airport = airports.get(gate.airportId);
    if (!airport || !airport.terminals.includes(gate.terminal)) {
      throw new Error('Aéroport ou terminal invalide pour la porte ' + gate.code + '.');
    }
    if (!['Disponible', 'Maintenance'].includes(gate.status)) {
      throw new Error('Statut invalide pour la porte ' + gate.code + '.');
    }
  });
  data.aircraft.forEach(function (plane) {
    if (!airlines.has(plane.airlineId) || !airports.has(plane.baseAirportId)) {
      throw new Error('Compagnie ou base invalide pour ' + plane.registration + '.');
    }
    if (!['En service', 'Maintenance', 'Immobilisé'].includes(plane.status)) {
      throw new Error('Statut invalide pour ' + plane.registration + '.');
    }
  });

  const assignedGates = new Set();
  data.flights.forEach(function (flight) {
    const airline = airlines.get(flight.airlineId);
    const plane = aircraft.get(flight.aircraftId);
    const airport = airports.get(flight.airportId);
    const gate = flight.gateId ? gates.get(flight.gateId) : null;
    if (!airline || !plane || !airport || plane.airlineId !== flight.airlineId) {
      throw new Error('Référence compagnie, aéronef ou aéroport invalide pour le vol ' + flight.flightCode + '.');
    }
    if (!["À l'heure", 'Embarquement', 'Retardé', 'Décollé'].includes(flight.status)) {
      throw new Error('Statut invalide pour le vol ' + flight.flightCode + '.');
    }
    if (flight.status !== 'Décollé' &&
        (airline.status !== 'Active' || airport.status !== 'Actif' || plane.status !== 'En service')) {
      throw new Error('Un vol non décollé doit utiliser une compagnie, un aéroport et un aéronef actifs.');
    }
    if (flight.gateId && (!gate || gate.airportId !== flight.airportId || gate.status === 'Maintenance')) {
      throw new Error('Porte incompatible pour le vol ' + flight.flightCode + '.');
    }
    if (flight.gateId && flight.status !== 'Décollé') {
      if (assignedGates.has(flight.gateId)) throw new Error('Une porte est affectée à plusieurs vols actifs.');
      assignedGates.add(flight.gateId);
    }
  });
  data.incidents.forEach(function (incident) {
    if (!flights.has(incident.flightId)) throw new Error('Vol invalide pour l’incident ' + incident.id + '.');
    if (!['Ouvert', 'Résolu'].includes(incident.status)) throw new Error('Statut invalide pour l’incident ' + incident.id + '.');
  });

  return data;
}

async function loadSeedData() {
  const response = await fetch('./data/seed-data.json');
  if (!response.ok) {
    throw new Error('Impossible de charger seed-data.json (HTTP ' + response.status + ').');
  }
  const data = await response.json();
  return validateData(data);
}

export async function loadInitialData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const data = JSON.parse(saved);
    const hasCurrentModel = data && ENTITY_KEYS.every(function (key) {
      return Array.isArray(data[key]);
    });
    if (hasCurrentModel) return validateData(data);

    // L'ancien modèle n'est pas migré : il est remplacé par le seed relationnel.
    localStorage.removeItem(STORAGE_KEY);
  }

  const data = await loadSeedData();
  saveData(data);
  return data;
}

export function saveData(data) {
  validateData(data);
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
  } catch (error) {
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
