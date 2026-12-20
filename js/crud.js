// Configuration des données opérationnelles
export const ENTITY_CONFIGS = {
  flights: {
    key: 'flights',
    title: 'Vols',
    subtitle: 'Liste des vols programmés',
    idPrefix: 'FL',
    csvFilename: 'onda_vols.csv',
    uniqueFields: ['flightCode'],
    defaultSort: { field: 'flightCode', direction: 'asc' },
    columns: [
      { key: 'flightCode', label: 'Vol' },
      { key: 'airlineId', label: 'Compagnie', reference: { source: 'airlines', fields: ['name'] } },
      { key: 'airport', label: 'Aéroport' },
      { key: 'destination', label: 'Destination' },
      { key: 'gateId', label: 'Porte', reference: { source: 'gates', fields: ['code'] } },
      { key: 'delayMin', label: 'Retard', format: function (v) { return (Number(v) || 0) + ' min'; } },
      { key: 'seats', label: 'Sièges', format: function (v) { return Number(v) || 0; } },
      { key: 'status', label: 'Statut', type: 'badge' }
    ],
    filters: [
      { selectId: 'crud-filter-1', field: 'airport', allLabel: 'Tous les aéroports', options: ['CMN', 'RAK', 'AGA'] },
      { selectId: 'crud-filter-2', field: 'status', allLabel: 'Tous les statuts', options: ["À l'heure", 'Embarquement', 'Retardé', 'Décollé'] }
    ],
    fields: [
      { name: 'flightCode', label: 'Code du vol', type: 'text', placeholder: 'Ex: AT204', required: true },
      { name: 'airlineId', label: 'Compagnie', type: 'reference', source: 'airlines', fields: ['iata', 'name'], separator: ' · ', activeOnly: true, required: true },
      { name: 'airport', label: 'Aéroport', type: 'select', options: ['CMN', 'RAK', 'AGA'], required: true },
      { name: 'destination', label: 'Destination', type: 'text', placeholder: 'Ex: CDG', required: true },
      { name: 'gateId', label: 'Porte disponible', type: 'reference', source: 'gates', fields: ['code'], filterBy: 'airport', formField: 'airport', availableOnly: true, required: true },
      { name: 'delayMin', label: 'Retard (min)', type: 'number', min: 0, max: 1440, required: true },
      { name: 'seats', label: 'Sièges', type: 'number', min: 20, max: 900, required: true },
      { name: 'status', label: 'Statut', type: 'select', options: ["À l'heure", 'Embarquement', 'Retardé', 'Décollé'], required: true }
    ]
  },

  gates: {
    key: 'gates',
    title: "Portes d'embarquement",
    subtitle: 'L’occupation est calculée selon les vols à traiter ; la maintenance est gérée ici.',
    idPrefix: 'GT',
    csvFilename: 'onda_portes.csv',
    uniqueFields: ['code'],
    defaultSort: { field: 'code', direction: 'asc' },
    columns: [
      { key: 'code', label: 'Porte' },
      { key: 'airport', label: 'Aéroport' },
      { key: 'terminal', label: 'Terminal' },
      { key: 'capacity', label: 'Capacité', format: function (v) { return (Number(v) || 0) + ' pax'; } },
      { key: 'status', label: 'Disponibilité actuelle', type: 'badge' }
    ],
    filters: [
      { selectId: 'crud-filter-1', field: 'airport', allLabel: 'Tous les aéroports', options: ['CMN', 'RAK', 'AGA'] },
      { selectId: 'crud-filter-2', field: 'status', allLabel: 'Tous les statuts', options: ['Disponible', 'Occupée', 'Maintenance'] }
    ],
    fields: [
      { name: 'code', label: 'Code porte', type: 'text', placeholder: 'Ex: B14', required: true },
      { name: 'airport', label: 'Aéroport', type: 'select', options: ['CMN', 'RAK', 'AGA'], required: true },
      { name: 'terminal', label: 'Terminal', type: 'select', options: ['T1', 'T2'], required: true },
      { name: 'capacity', label: 'Capacité', type: 'number', min: 30, max: 1000, required: true },
      { name: 'status', label: 'Statut hors affectation', type: 'select', options: ['Disponible', 'Maintenance'], required: true }
    ]
  },

  aircraft: {
    key: 'aircraft',
    title: 'Aéronefs',
    subtitle: 'Suivi de la flotte et des appareils',
    idPrefix: 'AC',
    csvFilename: 'onda_aeronefs.csv',
    uniqueFields: ['registration'],
    defaultSort: { field: 'registration', direction: 'asc' },
    columns: [
      { key: 'registration', label: 'Immatriculation' },
      { key: 'model', label: 'Modèle' },
      { key: 'airport', label: 'Base' },
      { key: 'seats', label: 'Sièges', format: function (v) { return Number(v) || 0; } },
      { key: 'status', label: 'Statut', type: 'badge' }
    ],
    filters: [
      { selectId: 'crud-filter-1', field: 'airport', allLabel: 'Tous les aéroports', options: ['CMN', 'RAK', 'AGA'] },
      { selectId: 'crud-filter-2', field: 'status', allLabel: 'Tous les statuts', options: ['En service', 'Maintenance', 'Immobilisé'] }
    ],
    fields: [
      { name: 'registration', label: 'Immatriculation', type: 'text', placeholder: 'Ex: CN-RGH', required: true },
      { name: 'model', label: 'Modèle', type: 'text', placeholder: 'Ex: Boeing 737-800', required: true },
      { name: 'airport', label: 'Aéroport', type: 'select', options: ['CMN', 'RAK', 'AGA'], required: true },
      { name: 'seats', label: 'Sièges', type: 'number', min: 20, max: 900, required: true },
      { name: 'status', label: 'Statut', type: 'select', options: ['En service', 'Maintenance', 'Immobilisé'], required: true }
    ]
  },

  airlines: {
    key: 'airlines',
    title: 'Compagnies aériennes',
    subtitle: 'Compagnies partenaires des aéroports ONDA',
    idPrefix: 'AL',
    csvFilename: 'onda_compagnies.csv',
    uniqueFields: ['iata', 'name'],
    defaultSort: { field: 'name', direction: 'asc' },
    columns: [
      { key: 'iata', label: 'Code IATA' },
      { key: 'name', label: 'Compagnie' },
      { key: 'hub', label: 'Hub' },
      { key: 'fleetSize', label: 'Flotte', format: function (v) { return (Number(v) || 0) + ' avions'; } },
      { key: 'status', label: 'Statut', type: 'badge' }
    ],
    filters: [
      { selectId: 'crud-filter-1', field: 'hub', allLabel: 'Tous les hubs', options: ['CMN', 'RAK', 'AGA'] },
      { selectId: 'crud-filter-2', field: 'status', allLabel: 'Tous les statuts', options: ['Active', 'Suspendue'] }
    ],
    fields: [
      { name: 'iata', label: 'Code IATA', type: 'text', placeholder: 'Ex: AT', required: true },
      { name: 'name', label: 'Nom', type: 'text', placeholder: 'Ex: Royal Air Maroc', required: true },
      { name: 'hub', label: 'Hub', type: 'select', options: ['CMN', 'RAK', 'AGA'], required: true },
      { name: 'fleetSize', label: 'Nombre d’avions', type: 'number', min: 1, max: 2000, required: true },
      { name: 'status', label: 'Statut', type: 'select', options: ['Active', 'Suspendue'], required: true }
    ]
  },

  crews: {
    key: 'crews',
    title: 'Équipes au sol',
    subtitle: 'Unités opérationnelles par zone et créneau de travail',
    idPrefix: 'CR',
    csvFilename: 'onda_equipes_sol.csv',
    uniqueFields: ['code'],
    defaultSort: { field: 'code', direction: 'asc' },
    columns: [
      { key: 'code', label: 'Code' },
      { key: 'zone', label: 'Zone' },
      { key: 'airport', label: 'Aéroport' },
      { key: 'shift', label: 'Créneau de travail' },
      { key: 'status', label: 'Disponibilité', type: 'badge' }
    ],
    filters: [
      { selectId: 'crud-filter-1', field: 'airport', allLabel: 'Tous les aéroports', options: ['CMN', 'RAK', 'AGA'] },
      { selectId: 'crud-filter-2', field: 'status', allLabel: 'Toutes les disponibilités', options: ['Disponible', 'En intervention', 'Indisponible'] }
    ],
    fields: [
      { name: 'code', label: 'Code équipe', type: 'text', placeholder: 'Ex: SOL-CMN-01', required: true },
      { name: 'zone', label: 'Zone', type: 'text', placeholder: 'Ex: T1 Est', required: true },
      { name: 'airport', label: 'Aéroport', type: 'select', options: ['CMN', 'RAK', 'AGA'], required: true },
      { name: 'shift', label: 'Créneau de travail', type: 'select', options: ['Matin', 'Après-midi', 'Nuit'], required: true },
      { name: 'status', label: 'Disponibilité de l’équipe', type: 'select', options: ['Disponible', 'En intervention', 'Indisponible'], required: true }
    ]
  },

  incidents: {
    key: 'incidents',
    title: 'Incidents',
    subtitle: 'Cause et résolution des incidents liés à un vol. Son statut et son retard restent dans Vols.',
    idPrefix: 'INC',
    csvFilename: 'onda_incidents.csv',
    uniqueFields: [],
    defaultSort: { field: 'id', direction: 'desc' },
    columns: [
      { key: 'id', label: 'Réf.' },
      { key: 'flightId', label: 'Vol / aéroport', reference: { source: 'flights', fields: ['flightCode', 'airport'], separator: ' · ' } },
      { key: 'cause', label: 'Cause' },
      { key: 'description', label: 'Détail', format: function (v) { return v || '—'; } },
      { key: 'status', label: 'Statut', type: 'badge' }
    ],
    filters: [
      { selectId: 'crud-filter-1', field: 'cause', allLabel: 'Toutes les causes', options: ['Météo', 'Technique', 'Sûreté', 'Rotation'] },
      { selectId: 'crud-filter-2', field: 'status', allLabel: 'Tous les statuts', options: ['Ouvert', 'Résolu'] }
    ],
    fields: [
      { name: 'flightId', label: 'Vol concerné', type: 'reference', source: 'flights', fields: ['flightCode', 'airport'], separator: ' · ', required: true },
      { name: 'cause', label: 'Cause', type: 'select', options: ['Météo', 'Technique', 'Sûreté', 'Rotation'], required: true },
      { name: 'description', label: 'Détail (facultatif)', type: 'text', placeholder: 'Expliquez brièvement ce qui s’est passé' },
      { name: 'status', label: 'Statut', type: 'select', options: ['Ouvert', 'Résolu'], required: true }
    ]
  }
};

export function getReferenceOptions(field, data, formValues, editingId) {
  const records = Array.isArray(data[field.source]) ? data[field.source] : [];
  return records.filter(function (record) {
    if (field.filterBy && record[field.filterBy] !== formValues[field.formField]) return false;
    if (field.activeOnly && record.status !== 'Active' && record.id !== formValues[field.name]) return false;
    if (field.availableOnly) {
      if (record.status !== 'Disponible' && record.id !== formValues[field.name]) return false;
      const alreadyAssigned = (data.flights || []).some(function (flight) {
        return flight.id !== editingId &&
          flight.status !== 'Décollé' &&
          flight.gateId === record.id;
      });
      if (alreadyAssigned && record.id !== formValues[field.name]) return false;
    }
    return true;
  }).map(function (record) {
    const label = (field.fields || []).map(function (name) {
      return String(record[name] === undefined || record[name] === null ? '' : record[name]);
    }).filter(Boolean).join(field.separator || ' ');
    return { value: record.id, label: label };
  });
}

export function getBadgeClass(value) {
  const v = String(value || '').toLowerCase();
  if (
    v.indexOf('occupée') !== -1 ||
    v.indexOf('indisponible') !== -1 ||
    v.indexOf('immobilisé') !== -1 ||
    v.indexOf('suspendue') !== -1
  ) {
    return 'badge red';
  }
  if (
    v.indexOf("à l'heure") !== -1 ||
    v.indexOf('disponible') !== -1 ||
    v.indexOf('en service') !== -1 ||
    v.indexOf('active') !== -1 ||
    v.indexOf('résolu') !== -1 ||
    v.indexOf('décollé') !== -1
  ) {
    return 'badge green';
  }
  if (v.indexOf('embarquement') !== -1 || v.indexOf('en intervention') !== -1) {
    return 'badge blue';
  }
  if (v.indexOf('retard') !== -1 || v.indexOf('maintenance') !== -1 || v.indexOf('ouvert') !== -1) {
    return 'badge orange';
  }
  return 'badge';
}

export function filterAndSortRecords(records, config, state) {
  const query = String(state.search || '').trim().toLowerCase();
  const filtered = [];

  for (let i = 0; i < records.length; i++) {
    const item = records[i];
    let keep = true;

    for (let j = 0; j < config.filters.length; j++) {
      const f = config.filters[j];
      const selected = state.filters[f.field];
      if (selected && selected !== 'ALL' && String(item[f.field]) !== selected) {
        keep = false;
        break;
      }
    }

    if (keep && query) {
      let match = false;
      const values = Object.values(item);
      for (let k = 0; k < values.length; k++) {
        if (String(values[k] || '').toLowerCase().indexOf(query) !== -1) {
          match = true;
          break;
        }
      }
      keep = match;
    }

    if (keep) {
      filtered.push(item);
    }
  }

  const sortInfo = state.sort || config.defaultSort;
  const field = sortInfo.field;
  const factor = sortInfo.direction === 'desc' ? -1 : 1;

  filtered.sort(function (a, b) {
    const valA = a[field];
    const valB = b[field];
    if (typeof valA === 'number' && typeof valB === 'number') {
      return (valA - valB) * factor;
    }
    return String(valA || '').localeCompare(String(valB || ''), 'fr') * factor;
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
    items: records.slice(startIndex, endIndex),
    currentPage: currentPage,
    totalPages: totalPages,
    totalItems: totalItems,
    startIndex: startIndex,
    endIndex: endIndex
  };
}

export function generateNextId(records, prefix) {
  let maxNum = 0;
  let padding = 0;
  for (let i = 0; i < records.length; i++) {
    const id = String(records[i].id || '');
    const match = id.match(new RegExp('^' + prefix + '-(\\d+)$'));
    if (!match) continue;
    const num = Number(match[1]);
    padding = Math.max(padding, match[1].length);
    if (Number.isInteger(num) && num > maxNum) {
      maxNum = num;
    }
  }
  let nextNum = maxNum + 1;
  let nextId = prefix + '-' + String(nextNum).padStart(padding, '0');
  while (records.some(function (record) { return record.id === nextId; })) {
    nextNum++;
    nextId = prefix + '-' + String(nextNum).padStart(padding, '0');
  }
  return nextId;
}

export function validateEntityForm(config, formData, records, editingId, data) {
  const errors = {};
  const existingRecords = Array.isArray(records) ? records : [];

  for (let i = 0; i < config.fields.length; i++) {
    const field = config.fields[i];
    const raw = formData[field.name];
    const text = raw === undefined || raw === null ? '' : String(raw).trim();

    if (field.required && text === '') {
      errors[field.name] = 'Ce champ est obligatoire.';
      continue;
    }

    if (field.type === 'number') {
      const num = Number(raw);
      if (text === '' || isNaN(num)) {
        errors[field.name] = 'Veuillez entrer un nombre valide.';
      } else if (!Number.isFinite(num) || !Number.isInteger(num)) {
        errors[field.name] = 'Veuillez entrer un nombre entier valide.';
      } else if (field.min !== undefined && num < field.min) {
        errors[field.name] = 'Minimum autorisé : ' + field.min + '.';
      } else if (field.max !== undefined && num > field.max) {
        errors[field.name] = 'Maximum autorisé : ' + field.max + '.';
      }
    } else if (field.type === 'select' && !field.options.includes(text)) {
      errors[field.name] = 'Veuillez sélectionner une valeur valide.';
    } else if (field.type === 'reference' &&
        !getReferenceOptions(field, data || {}, formData, editingId).some(function (option) {
          return option.value === text;
        })) {
      errors[field.name] = 'Veuillez sélectionner une référence valide.';
    }
  }

  for (const fieldName of config.uniqueFields || []) {
    const value = String(formData[fieldName] || '').trim().toLocaleLowerCase();
    if (value && existingRecords.some(function (record) {
      return record.id !== editingId &&
        String(record[fieldName] || '').trim().toLocaleLowerCase() === value;
    })) {
      errors[fieldName] = 'Cette valeur existe déjà.';
    }
  }

  if (config.key === 'gates' && editingId && data) {
    const assignedFlights = (data.flights || []).filter(function (flight) {
      return flight.gateId === editingId;
    });
    if (assignedFlights.some(function (flight) { return flight.airport !== formData.airport; })) {
      errors.airport = 'Cette porte est déjà associée à un vol dans un autre aéroport.';
    }
    if (formData.status === 'Maintenance' &&
        assignedFlights.some(function (flight) { return flight.status !== 'Décollé'; })) {
      errors.status = 'Réaffectez les vols à traiter avant de mettre cette porte en maintenance.';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors: errors
  };
}

export function exportRecordsToCsv(records, config) {
  const headers = ['id'];
  for (let i = 0; i < config.columns.length; i++) {
    if (config.columns[i].key !== 'id') {
      headers.push(config.columns[i].key);
    }
  }

  function escapeCsv(val) {
    let text = val === undefined || val === null ? '' : String(val);
    if (/^[\s]*[=+\-@]/.test(text)) {
      text = "'" + text;
    }
    return '"' + text.split('"').join('""') + '"';
  }

  const lines = [headers.map(escapeCsv).join(',')];
  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    const cells = headers.map(function (key) {
      return escapeCsv(row[key]);
    });
    lines.push(cells.join(','));
  }

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = config.csvFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}
