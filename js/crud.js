const FLIGHT_STATUSES = ["À l'heure", 'Embarquement', 'Retardé', 'Décollé'];

export const ENTITY_CONFIGS = {
  airports: {
    key: 'airports', title: 'Aéroports', subtitle: 'Référentiel des aéroports ONDA',
    idPrefix: 'AP', csvFilename: 'onda_aeroports.csv', uniqueFields: ['iata'],
    defaultSort: { field: 'iata', direction: 'asc' },
    columns: [
      { key: 'iata', label: 'IATA' }, { key: 'name', label: 'Aéroport' },
      { key: 'city', label: 'Ville' }, { key: 'terminals', label: 'Terminaux' },
      { key: 'status', label: 'Statut', type: 'badge' }
    ],
    filters: [
      { field: 'status', allLabel: 'Tous les statuts', options: ['Actif', 'Fermé'] },
      { field: 'city', allLabel: 'Toutes les villes', from: 'airports', value: 'city', label: 'city' }
    ],
    fields: [
      { name: 'iata', label: 'Code IATA', type: 'text', required: true, uppercase: true, codeType: 'airport' },
      { name: 'name', label: 'Nom', type: 'text', required: true },
      { name: 'city', label: 'Ville', type: 'text', required: true },
      { name: 'terminals', label: 'Terminaux (séparés par des virgules)', type: 'terminals', required: true },
      { name: 'status', label: 'Statut', type: 'select', options: ['Actif', 'Fermé'], required: true }
    ]
  },
  airlines: {
    key: 'airlines', title: 'Compagnies aériennes', subtitle: 'Compagnies et aéroports hubs',
    idPrefix: 'AL', csvFilename: 'onda_compagnies.csv', uniqueFields: ['iata'],
    defaultSort: { field: 'name', direction: 'asc' },
    columns: [
      { key: 'iata', label: 'IATA' }, { key: 'name', label: 'Compagnie' },
      { key: 'hubAirportId', label: 'Aéroport hub', reference: { source: 'airports', fields: ['iata', 'name'] } },
      { key: 'fleetSize', label: 'Flotte', format: function (v) { return Number(v) + ' avions'; } },
      { key: 'status', label: 'Statut', type: 'badge' }
    ],
    filters: [
      { field: 'hubAirportId', allLabel: 'Tous les hubs', from: 'airports', value: 'id', labelFields: ['iata', 'name'] },
      { field: 'status', allLabel: 'Tous les statuts', options: ['Active', 'Suspendue'] }
    ],
    fields: [
      { name: 'iata', label: 'Code IATA', type: 'text', required: true, uppercase: true, codeType: 'airline' },
      { name: 'name', label: 'Nom', type: 'text', required: true },
      { name: 'hubAirportId', label: 'Aéroport hub', type: 'reference', source: 'airports', fields: ['iata', 'name'], activeStatus: 'Actif', quickCreate: 'airports', required: true },
      { name: 'fleetSize', label: 'Taille de la flotte', type: 'number', min: 1, max: 2000, required: true },
      { name: 'status', label: 'Statut', type: 'select', options: ['Active', 'Suspendue'], required: true }
    ]
  },
  gates: {
    key: 'gates', title: "Portes d'embarquement",
    subtitle: '« Occupée » est calculé à partir des vols non décollés.',
    idPrefix: 'GT', csvFilename: 'onda_portes.csv', uniqueFields: ['code'],
    defaultSort: { field: 'code', direction: 'asc' },
    columns: [
      { key: 'code', label: 'Porte' },
      { key: 'airportId', label: 'Aéroport', reference: { source: 'airports', fields: ['iata', 'name'] } },
      { key: 'terminal', label: 'Terminal' },
      { key: 'capacity', label: 'Capacité', format: function (v) { return Number(v) + ' pax'; } },
      { key: 'status', label: 'Occupation', type: 'badge' }
    ],
    filters: [
      { field: 'airportId', allLabel: 'Tous les aéroports', from: 'airports', value: 'id', labelFields: ['iata', 'name'] },
      { field: 'status', allLabel: 'Tous les statuts', options: ['Disponible', 'Occupée', 'Maintenance'] }
    ],
    fields: [
      { name: 'code', label: 'Code porte', type: 'text', required: true, uppercase: true },
      { name: 'airportId', label: 'Aéroport', type: 'reference', source: 'airports', fields: ['iata', 'name'], activeStatus: 'Actif', quickCreate: 'airports', required: true },
      { name: 'terminal', label: 'Terminal', type: 'terminal', formField: 'airportId', helperText: 'Aéroport modifié : choisissez un terminal de cet aéroport.', required: true },
      { name: 'capacity', label: 'Capacité', type: 'number', min: 30, max: 1000, required: true },
      { name: 'status', label: 'Disponibilité hors affectation', type: 'select', options: ['Disponible', 'Maintenance'], required: true }
    ]
  },
  aircraft: {
    key: 'aircraft', title: 'Aéronefs', subtitle: 'Flotte rattachée aux compagnies et bases',
    idPrefix: 'AC', csvFilename: 'onda_aeronefs.csv', uniqueFields: ['registration'],
    defaultSort: { field: 'registration', direction: 'asc' },
    columns: [
      { key: 'registration', label: 'Immatriculation' }, { key: 'model', label: 'Modèle' },
      { key: 'airlineId', label: 'Compagnie', reference: { source: 'airlines', fields: ['iata', 'name'] } },
      { key: 'baseAirportId', label: 'Base', reference: { source: 'airports', fields: ['iata', 'name'] } },
      { key: 'seats', label: 'Sièges' }, { key: 'status', label: 'Statut', type: 'badge' }
    ],
    filters: [
      { field: 'baseAirportId', allLabel: 'Toutes les bases', from: 'airports', value: 'id', labelFields: ['iata', 'name'] },
      { field: 'status', allLabel: 'Tous les statuts', options: ['En service', 'Maintenance', 'Immobilisé'] }
    ],
    fields: [
      { name: 'registration', label: 'Immatriculation', type: 'text', required: true, uppercase: true },
      { name: 'model', label: 'Modèle', type: 'text', required: true },
      { name: 'airlineId', label: 'Compagnie', type: 'reference', source: 'airlines', fields: ['iata', 'name'], activeStatus: 'Active', quickCreate: 'airlines', required: true },
      { name: 'baseAirportId', label: 'Aéroport de base', type: 'reference', source: 'airports', fields: ['iata', 'name'], activeStatus: 'Actif', quickCreate: 'airports', required: true },
      { name: 'seats', label: 'Nombre de sièges', type: 'number', min: 20, max: 900, required: true },
      { name: 'status', label: 'Statut', type: 'select', options: ['En service', 'Maintenance', 'Immobilisé'], required: true }
    ]
  },
  flights: {
    key: 'flights', title: 'Vols', subtitle: 'Vols, affectations et état opérationnel',
    idPrefix: 'FL', csvFilename: 'onda_vols.csv', uniqueFields: ['flightCode'], quickStatus: true,
    defaultSort: { field: 'flightCode', direction: 'asc' },
    columns: [
      { key: 'flightCode', label: 'Vol' },
      { key: 'airlineId', label: 'Compagnie', reference: { source: 'airlines', fields: ['iata', 'name'] } },
      { key: 'airportId', label: 'Aéroport', reference: { source: 'airports', fields: ['iata', 'name'] } },
      { key: 'destination', label: 'Destination' },
      { key: 'aircraftId', label: 'Aéronef', reference: { source: 'aircraft', fields: ['registration', 'model'] } },
      { key: 'gateId', label: 'Porte', reference: { source: 'gates', fields: ['code'] } },
      { key: 'delayMin', label: 'Retard', format: function (v) { return Number(v || 0) + ' min'; } }
    ],
    filters: [
      { field: 'airportId', allLabel: 'Tous les aéroports', from: 'airports', value: 'id', labelFields: ['iata', 'name'] },
      { field: 'status', allLabel: 'Tous les statuts', options: FLIGHT_STATUSES }
    ],
    fields: [
      { name: 'flightCode', label: 'Code du vol', type: 'text', required: true, uppercase: true },
      { name: 'airlineId', label: 'Compagnie', type: 'reference', source: 'airlines', fields: ['iata', 'name'], activeStatus: 'Active', quickCreate: 'airlines', required: true },
      { name: 'aircraftId', label: 'Aéronef · modèle · sièges', type: 'reference', source: 'aircraft', fields: ['registration', 'model', 'seats'], separator: ' · ', filterBy: 'airlineId', formField: 'airlineId', activeStatus: 'En service', quickCreate: 'aircraft', clearOnInvalidControllerChange: true, helperText: 'Compagnie modifiée : choisissez un aéronef en service de cette compagnie.', required: true },
      { name: 'airportId', label: 'Aéroport de départ', type: 'reference', source: 'airports', fields: ['iata', 'name'], activeStatus: 'Actif', quickCreate: 'airports', required: true },
      { name: 'gateId', label: 'Porte (facultative)', type: 'reference', source: 'gates', fields: ['code', 'terminal'], separator: ' · ', filterBy: 'airportId', formField: 'airportId', availableGate: true, allowEmpty: true, quickCreate: 'gates', clearOnInvalidControllerChange: true, helperText: 'Aéroport modifié : la porte a été réinitialisée. Choisissez une porte disponible ou laissez « Aucune (à affecter) ».', required: false },
      { name: 'destination', label: 'Destination (code IATA)', type: 'text', required: true, uppercase: true },
      { name: 'delayMin', label: 'Retard (minutes)', type: 'number', min: 0, max: 1440, required: true },
      { name: 'status', label: 'Statut', type: 'select', options: FLIGHT_STATUSES, required: true }
    ]
  },
  incidents: {
    key: 'incidents', title: 'Incidents', subtitle: 'Causes et suivi des incidents associés aux vols',
    idPrefix: 'INC', csvFilename: 'onda_incidents.csv', uniqueFields: [], quickStatus: true,
    defaultSort: { field: 'id', direction: 'desc' },
    columns: [
      { key: 'id', label: 'Référence' },
      { key: 'flightId', label: 'Vol / aéroport', reference: { source: 'flights', fields: ['flightCode', 'airportId'] } },
      { key: 'cause', label: 'Cause' },
      { key: 'description', label: 'Détail', format: function (v) { return v || '—'; } }
    ],
    filters: [
      { field: 'cause', allLabel: 'Toutes les causes', options: ['Météo', 'Technique', 'Sûreté', 'Rotation'] },
      { field: 'status', allLabel: 'Tous les statuts', options: ['Ouvert', 'Résolu'] }
    ],
    fields: [
      { name: 'flightId', label: 'Vol concerné', type: 'reference', source: 'flights', fields: ['flightCode', 'airportId'], quickCreate: 'flights', required: true },
      { name: 'cause', label: 'Cause', type: 'select', options: ['Météo', 'Technique', 'Sûreté', 'Rotation'], required: true },
      { name: 'description', label: 'Description', type: 'text', required: false },
      { name: 'status', label: 'Statut', type: 'select', options: ['Ouvert', 'Résolu'], required: true }
    ]
  }
};

function relatedLabel(record, fields, data) {
  return fields.map(function (field) {
    let value = record[field];
    if (field.endsWith('AirportId')) {
      const airport = data.airports.find(function (item) { return item.id === value; });
      value = airport ? airport.iata : value;
    }
    if (field === 'seats') return value === undefined ? '' : value + ' sièges';
    return value === undefined || value === null ? '' : String(value);
  }).filter(Boolean).join(' · ');
}

export function getReferenceOptions(field, data, formValues, editingId) {
  const records = Array.isArray(data[field.source]) ? data[field.source] : [];
  return records.filter(function (record) {
    const selected = Boolean(editingId && record.id === formValues[field.name]);
    if (field.filterBy && record[field.filterBy] !== formValues[field.formField]) return false;
    if (field.activeStatus && record.status !== field.activeStatus && !selected) return false;
    if (field.availableGate) {
      if (record.status !== 'Disponible') return false;
      const inUse = data.flights.some(function (flight) {
        return flight.id !== editingId && flight.status !== 'Décollé' && flight.gateId === record.id;
      });
      if (inUse && !selected) return false;
    }
    return true;
  }).map(function (record) {
    return { value: record.id, label: relatedLabel(record, field.fields || [], data) };
  });
}

export function getBadgeClass(value) {
  const status = String(value || '').toLowerCase();
  if (status.includes('maintenance') || status.includes('fermé') || status.includes('suspendue') ||
      status.includes('immobilisé') || status.includes('occupée')) return 'badge red';
  if (status.includes('disponible') || status.includes('actif') || status.includes('active') ||
      status.includes('en service') || status.includes('résolu') || status.includes('décollé') ||
      status.includes("à l'heure")) return 'badge green';
  if (status.includes('embarquement')) return 'badge blue';
  if (status.includes('retard') || status.includes('ouvert')) return 'badge orange';
  return 'badge';
}

export function getGateStatus(gate, data) {
  if (gate.status === 'Maintenance') return 'Maintenance';
  return data.flights.some(function (flight) {
    return flight.gateId === gate.id && flight.status !== 'Décollé';
  }) ? 'Occupée' : 'Disponible';
}

export function filterAndSortRecords(records, config, state) {
  const query = String(state.search || '').trim().toLocaleLowerCase();
  const filtered = records.filter(function (item) {
    const matchesFilters = config.filters.every(function (filter) {
      const selected = state.filters[filter.field];
      return !selected || selected === 'ALL' || String(item[filter.field] || '') === selected;
    });
    if (!matchesFilters) return false;
    if (!query) return true;
    return Object.values(item).some(function (value) {
      return String(value === undefined || value === null ? '' : value)
        .toLocaleLowerCase().includes(query);
    });
  });
  const sort = state.sort || config.defaultSort;
  const direction = sort.direction === 'desc' ? -1 : 1;
  filtered.sort(function (a, b) {
    const left = a[sort.field];
    const right = b[sort.field];
    if (typeof left === 'number' && typeof right === 'number') return (left - right) * direction;
    return String(left || '').localeCompare(String(right || ''), 'fr') * direction;
  });
  return filtered;
}

export function paginateRecords(records, page, pageSize) {
  const totalItems = records.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  return {
    items: records.slice(startIndex, endIndex), currentPage, totalPages,
    totalItems, startIndex, endIndex
  };
}

export function generateNextId(records, prefix) {
  let max = 0;
  let width = 0;
  records.forEach(function (record) {
    const match = String(record.id || '').match(new RegExp('^' + prefix + '-(\\d+)$'));
    if (!match) return;
    max = Math.max(max, Number(match[1]));
    width = Math.max(width, match[1].length);
  });
  let next = prefix + '-' + String(max + 1).padStart(width || 3, '0');
  while (records.some(function (record) { return record.id === next; })) {
    max++;
    next = prefix + '-' + String(max + 1).padStart(width || 3, '0');
  }
  return next;
}

export function validateEntityForm(config, formData, records, editingId, data) {
  const errors = {};
  const existing = Array.isArray(records) ? records : [];
  config.fields.forEach(function (field) {
    const value = formData[field.name];
    const text = Array.isArray(value) ? value.join(',') : String(value === undefined || value === null ? '' : value).trim();
    if (field.required && !text) {
      errors[field.name] = 'Ce champ est obligatoire.';
      return;
    }
    if (!text) return;
    if (field.type === 'number') {
      const number = Number(value);
      if (!Number.isInteger(number) || number < field.min || number > field.max) {
        errors[field.name] = 'Entrez un entier entre ' + field.min + ' et ' + field.max + '.';
      }
    } else if (field.codeType === 'airport' && !/^[A-Z]{3}$/.test(text)) {
      errors[field.name] = 'Le code IATA d’un aéroport contient trois lettres majuscules.';
    } else if (field.codeType === 'airline' && !/^[A-Z0-9]{2}$/.test(text)) {
      errors[field.name] = 'Le code IATA d’une compagnie contient deux caractères alphanumériques.';
    } else if (field.type === 'select' && !field.options.includes(text)) {
      errors[field.name] = 'Choisissez une valeur valide.';
    } else if (field.type === 'reference' &&
        !getReferenceOptions(field, data, formData, editingId).some(function (option) {
          return option.value === text;
        })) {
      errors[field.name] = 'Choisissez une référence valide.';
    } else if (field.type === 'terminals') {
      if (!Array.isArray(value) || !value.length ||
          value.some(function (terminal) { return !terminal || terminal.length > 12; }) ||
          new Set(value.map(function (terminal) { return terminal.toUpperCase(); })).size !== value.length) {
        errors[field.name] = 'Saisissez des terminaux uniques, séparés par des virgules.';
      }
    } else if (field.type === 'terminal') {
      const airport = data.airports.find(function (item) { return item.id === formData[field.formField]; });
      if (!airport || !airport.terminals.includes(text)) errors[field.name] = 'Choisissez un terminal de cet aéroport.';
    }
  });

  (config.uniqueFields || []).forEach(function (field) {
    const value = String(formData[field] || '').trim().toLocaleLowerCase();
    if (value && existing.some(function (record) {
      return record.id !== editingId && String(record[field] || '').trim().toLocaleLowerCase() === value;
    })) errors[field] = 'Cette valeur existe déjà.';
  });

  if (config.key === 'flights' && data) {
    const plane = data.aircraft.find(function (item) { return item.id === formData.aircraftId; });
    const airline = data.airlines.find(function (item) { return item.id === formData.airlineId; });
    const airport = data.airports.find(function (item) { return item.id === formData.airportId; });
    if (plane && plane.airlineId !== formData.airlineId) errors.aircraftId = 'Cet aéronef appartient à une autre compagnie.';
    if (airline && airline.status !== 'Active' && formData.airlineId !== (existing.find(function (item) { return item.id === editingId; }) || {}).airlineId) {
      errors.airlineId = 'Une nouvelle affectation doit utiliser une compagnie active.';
    }
    if (airport && airport.status !== 'Actif' && formData.airportId !== (existing.find(function (item) { return item.id === editingId; }) || {}).airportId) {
      errors.airportId = 'Une nouvelle affectation doit utiliser un aéroport actif.';
    }
    if (formData.gateId && data.flights.some(function (flight) {
      return flight.id !== editingId && flight.status !== 'Décollé' &&
        flight.gateId === formData.gateId && formData.status !== 'Décollé';
    })) errors.gateId = 'Cette porte est déjà affectée à un autre vol non décollé.';
    if (formData.gateId) {
      const gate = data.gates.find(function (item) { return item.id === formData.gateId; });
      if (gate && gate.airportId !== formData.airportId) errors.gateId = 'La porte doit appartenir à l’aéroport choisi.';
    }
  }

  if (config.key === 'gates' && data) {
    const assigned = data.flights.filter(function (flight) { return flight.gateId === editingId; });
    if (formData.status === 'Maintenance' && assigned.some(function (flight) { return flight.status !== 'Décollé'; })) {
      errors.status = 'Réaffectez les vols non décollés avant la maintenance.';
    }
    if (assigned.length && assigned.some(function (flight) {
      return flight.airportId !== formData.airportId || flight.terminal !== formData.terminal;
    })) errors.airportId = 'La porte est utilisée par un vol : son aéroport et son terminal ne peuvent pas changer.';
  }

  if (config.key === 'airports' && editingId && data) {
    const assignedGates = data.gates.filter(function (gate) { return gate.airportId === editingId; });
    if (assignedGates.some(function (gate) { return !formData.terminals.includes(gate.terminal); })) {
      errors.terminals = 'Un terminal ne peut pas être retiré tant qu’une porte l’utilise.';
    }
    if (formData.status === 'Fermé' && data.flights.some(function (flight) {
      return flight.airportId === editingId && flight.status !== 'Décollé';
    })) errors.status = 'Réaffectez ou terminez les vols avant de fermer cet aéroport.';
  }

  if (config.key === 'airlines' && editingId && data && formData.status === 'Suspendue' &&
      data.flights.some(function (flight) {
        return flight.airlineId === editingId && flight.status !== 'Décollé';
      })) {
    errors.status = 'Terminez ou réaffectez les vols avant de suspendre cette compagnie.';
  }

  if (config.key === 'aircraft' && data) {
    const assigned = data.flights.filter(function (flight) { return flight.aircraftId === editingId; });
    if (formData.status !== 'En service' && assigned.some(function (flight) { return flight.status !== 'Décollé'; })) {
      errors.status = 'Réaffectez les vols non décollés avant de retirer cet aéronef du service.';
    }
    if (assigned.some(function (flight) { return flight.airlineId !== formData.airlineId; })) {
      errors.airlineId = 'Cet aéronef est utilisé par un vol de cette compagnie.';
    }
  }

  return { isValid: Object.keys(errors).length === 0, errors: errors };
}

export function exportRecordsToCsv(records, config) {
  const headers = ['id'].concat(config.columns.filter(function (column) {
    return column.key !== 'id';
  }).map(function (column) { return column.key; }));
  function escapeCsv(value) {
    let text = value === undefined || value === null ? '' : String(value);
    if (/^[\u0000-\u0020\u007f\s]*[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  const lines = [headers.map(escapeCsv).join(',')];
  records.forEach(function (record) {
    lines.push(headers.map(function (field) { return escapeCsv(record[field]); }).join(','));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = config.csvFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}
