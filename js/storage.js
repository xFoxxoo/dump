// Clés utilisées dans localStorage
const STORAGE_KEY = 'onda_backoffice_data';
const SESSION_KEY = 'onda_backoffice_session';
const DATA_VERSION = 2;

const ENTITY_KEYS = ['flights', 'gates', 'aircraft', 'airlines', 'crews', 'incidents'];

function mergeReferenceRecords(records, defaults, key, prefix) {
  const merged = records.slice();
  const usedIds = new Set(merged.map(function (record) { return record.id; }));
  (defaults || []).forEach(function (record) {
    const value = String(record[key] || '').trim().toLowerCase();
    const exists = merged.some(function (current) {
      return String(current[key] || '').trim().toLowerCase() === value;
    });
    if (!value || exists) return;

    let id = record.id;
    if (usedIds.has(id)) {
      let nextNumber = 1;
      while (usedIds.has(prefix + '-' + String(nextNumber).padStart(2, '0'))) {
        nextNumber++;
      }
      id = prefix + '-' + String(nextNumber).padStart(2, '0');
    }
    const mergedRecord = Object.assign({}, record, { id: id });
    merged.push(mergedRecord);
    usedIds.add(id);
  });
  return merged;
}

function normalizeData(data, seedData) {
  const airlines = mergeReferenceRecords(data.airlines || [], seedData && seedData.airlines, 'iata', 'AL');
  const gates = mergeReferenceRecords(data.gates || [], seedData && seedData.gates, 'code', 'GT');
  const airlinesByName = new Map(airlines.map(function (airline) {
    return [String(airline.name || '').trim().toLowerCase(), airline.id];
  }));
  const gatesByCode = new Map(gates.map(function (gate) {
    return [String(gate.code || '').trim().toLowerCase(), gate.id];
  }));
  const flights = data.flights.map(function (flight) {
    const normalized = Object.assign({}, flight, {
      airlineId: flight.airlineId || airlinesByName.get(String(flight.airline || '').trim().toLowerCase()) || '',
      gateId: flight.gateId || gatesByCode.get(String(flight.gate || '').trim().toLowerCase()) || ''
    });
    delete normalized.airline;
    delete normalized.gate;
    return normalized;
  });
  const flightsByCode = new Map(flights.map(function (flight) {
    return [String(flight.flightCode || '').trim().toLowerCase(), flight.id];
  }));
  const occupiedGateIds = new Set(flights.filter(function (flight) {
    return flight.status !== 'Décollé' && flight.gateId;
  }).map(function (flight) { return flight.gateId; }));

  return Object.assign({}, data, {
    airlines: airlines,
    flights: flights,
    gates: gates.map(function (gate) {
      return Object.assign({}, gate, {
        status: gate.status === 'Occupée' ||
          (gate.status === 'Maintenance' && occupiedGateIds.has(gate.id))
          ? 'Disponible'
          : gate.status
      });
    }),
    incidents: data.incidents.map(function (incident) {
      const normalized = Object.assign({}, incident, {
        flightId: incident.flightId ||
          flightsByCode.get(String(incident.flightCode || '').trim().toLowerCase()) || '',
        description: incident.description || ''
      });
      delete normalized.flightCode;
      delete normalized.airport;
      delete normalized.delayMin;
      return normalized;
    })
  });
}

function mergeSeedRecords(existing, defaults, prefix, identityFields, mapRecord, references) {
  const records = existing.slice();
  const idMap = new Map();
  let generatedId = 1;

  (defaults || []).forEach(function (seedRecord) {
    const matches = records.find(function (record) {
      return identityFields.every(function (field) {
        return String(record[field] || '').trim().toLowerCase() ===
          String(seedRecord[field] || '').trim().toLowerCase();
      });
    });
    if (matches) {
      idMap.set(seedRecord.id, matches.id);
      return;
    }

    let id = seedRecord.id;
    if (records.some(function (record) { return record.id === id; })) {
      do {
        id = 'DEMO-' + prefix + '-' + String(generatedId++).padStart(3, '0');
      } while (records.some(function (record) { return record.id === id; }));
    }
    const record = mapRecord
      ? mapRecord(seedRecord, references || idMap)
      : Object.assign({}, seedRecord);
    record.id = id;
    records.push(record);
    idMap.set(seedRecord.id, id);
  });

  return { records: records, idMap: idMap };
}

function mergeSeedData(data, seedData) {
  const airlines = mergeSeedRecords(data.airlines, seedData.airlines, 'AL', ['iata']);
  const gates = mergeSeedRecords(data.gates, seedData.gates, 'GT', ['code']);
  const aircraft = mergeSeedRecords(data.aircraft, seedData.aircraft, 'AC', ['registration']);
  const crews = mergeSeedRecords(data.crews, seedData.crews, 'CR', ['code']);
  const flights = mergeSeedRecords(
    data.flights,
    seedData.flights,
    'FL',
    ['flightCode'],
    function (flight, idMaps) {
      return Object.assign({}, flight, {
        airlineId: idMaps.airlines.get(flight.airlineId) || flight.airlineId,
        gateId: idMaps.gates.get(flight.gateId) || flight.gateId
      });
    },
    { airlines: airlines.idMap, gates: gates.idMap }
  );
  const incidents = mergeSeedRecords(
    data.incidents,
    seedData.incidents,
    'INC',
    ['id', 'flightId', 'cause'],
    function (incident, idMaps) {
      return Object.assign({}, incident, {
        flightId: idMaps.flights.get(incident.flightId) || incident.flightId,
        description: incident.description || ''
      });
    },
    { flights: flights.idMap }
  );

  return Object.assign({}, data, {
    schemaVersion: DATA_VERSION,
    airlines: airlines.records,
    gates: gates.records,
    aircraft: aircraft.records,
    crews: crews.records,
    flights: flights.records,
    incidents: incidents.records
  });
}

async function loadSeedData() {
  const response = await fetch('./data/seed-data.json');
  if (!response.ok) {
    throw new Error('Impossible de charger seed-data.json (HTTP ' + response.status + ').');
  }
  const data = await response.json();
  if (!data || !ENTITY_KEYS.every(function (key) { return Array.isArray(data[key]); })) {
    throw new Error('Le fichier seed-data.json ne contient pas les six listes attendues.');
  }
  return data;
}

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
      const needsMigration = Number(data.schemaVersion || 0) < DATA_VERSION ||
        data.flights.some(function (flight) {
          return !flight.airlineId || !flight.gateId;
        }) ||
        data.incidents.some(function (incident) {
          return !incident.flightId;
        }) ||
        data.gates.some(function (gate) {
          return gate.status === 'Occupée';
        });
      const seedData = needsMigration ? await loadSeedData() : null;
      let normalized = normalizeData(data, seedData);
      if (needsMigration) normalized = mergeSeedData(normalized, seedData);
      if (JSON.stringify(data) !== JSON.stringify(normalized)) saveData(normalized);
      return normalized;
    }
    localStorage.removeItem(STORAGE_KEY);
  }

  const loadedData = await loadSeedData();
  const data = normalizeData(loadedData);
  data.schemaVersion = DATA_VERSION;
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
