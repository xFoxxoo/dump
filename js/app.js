import { loadInitialData, resetInitialData, saveData } from './storage.js';
import { getActiveUser, authenticateUser, isValidEmail, logoutUser } from './auth.js';
import {
  ENTITY_CONFIGS,
  getBadgeClass,
  getGateStatus,
  filterAndSortRecords,
  paginateRecords,
  generateNextId,
  validateEntityForm,
  getReferenceOptions,
  exportRecordsToCsv
} from './crud.js';
import { renderDashboard } from './dashboard.js';

const QUICK_FIELDS = {
  airports: ['iata', 'name', 'city', 'terminals'],
  airlines: ['iata', 'name', 'hubAirportId', 'fleetSize'],
  aircraft: ['registration', 'model', 'airlineId', 'baseAirportId', 'seats'],
  gates: ['code', 'terminal', 'capacity'],
  flights: ['flightCode', 'airlineId', 'aircraftId', 'airportId', 'gateId', 'destination']
};
const DEFAULT_STATUS = {
  airports: 'Actif',
  airlines: 'Active',
  aircraft: 'En service',
  gates: 'Disponible',
  flights: "À l'heure"
};
const QUICK_LABELS = {
  airports: 'Nouvel aéroport',
  airlines: 'Nouvelle compagnie',
  aircraft: 'Nouvel aéronef',
  gates: 'Nouvelle porte',
  flights: 'Nouveau vol rapide'
};
const STATUS_CLASS = {
  "À l'heure": 'status-on-time',
  Embarquement: 'status-boarding',
  Retardé: 'status-delayed',
  Décollé: 'status-departed',
  Ouvert: 'status-open',
  Résolu: 'status-resolved'
};

const appData = {
  data: null,
  currentRoute: 'dashboard',
  crud: {
    entityKey: 'flights',
    search: '',
    filters: {},
    sort: { field: 'flightCode', direction: 'asc' },
    page: 1,
    pageSize: 10
  },
  editingId: null,
  deletingId: null,
  quickTarget: null,
  formHelpers: {},
  quickFormHelpers: {}
};

function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function showAppAlert(message, success) {
  const alert = document.getElementById('app-alert');
  alert.textContent = message;
  alert.className = success ? 'alert alert-success' : 'alert alert-error';
}

function isAdmin() {
  const user = getActiveUser();
  return Boolean(user && user.role === 'ADMIN');
}

function requireAdmin() {
  if (isAdmin()) return true;
  showAppAlert('Mode lecture seule : cette action est réservée à l’administrateur.', false);
  return false;
}

function dashboardAirport() {
  const filter = document.getElementById('dashboard-airport-filter');
  return filter ? filter.value : 'ALL';
}

function refreshViews() {
  if (!appData.data) return;
  renderDashboard(appData.data, dashboardAirport());
  if (appData.currentRoute !== 'dashboard') renderTable();
}

function persistData(nextData) {
  try {
    saveData(nextData);
    appData.data = nextData;
    document.getElementById('app-alert').classList.add('hidden');
    refreshViews();
    return true;
  } catch (error) {
    showAppAlert('Enregistrement impossible : ' + error.message, false);
    return false;
  }
}

function setSidebarOpen(isOpen) {
  document.getElementById('sidebar').classList.toggle('open', isOpen);
  document.getElementById('sidebar-backdrop').classList.toggle('hidden', !isOpen);
}

function updateAuthView() {
  const user = getActiveUser();
  const loggedIn = Boolean(user);
  document.getElementById('login-view').classList.toggle('hidden', loggedIn);
  document.getElementById('app-shell').classList.toggle('hidden', !loggedIn);
  if (!user) return false;
  document.getElementById('current-user-name').textContent = user.name;
  const reset = document.getElementById('reset-demo-btn');
  reset.disabled = user.role !== 'ADMIN';
  document.getElementById('role-global-notice').classList.toggle('hidden', user.role === 'ADMIN');
  return true;
}

function navigateTo(route) {
  if (route !== 'dashboard' && !ENTITY_CONFIGS[route]) return;
  appData.currentRoute = route;
  setSidebarOpen(false);
  document.querySelectorAll('.nav-link').forEach(function (button) {
    button.classList.toggle('active', button.dataset.route === route);
  });
  document.getElementById('dashboard-view').classList.toggle('hidden', route !== 'dashboard');
  document.getElementById('crud-view').classList.toggle('hidden', route === 'dashboard');
  if (route === 'dashboard') {
    renderDashboard(appData.data, dashboardAirport());
  } else {
    initEntityView(route);
  }
}

function getFilterLabel(record, fields, data) {
  return fields.map(function (field) {
    let value = record[field];
    if (field.endsWith('AirportId')) {
      const airport = data.airports.find(function (item) { return item.id === value; });
      value = airport ? airport.iata : value;
    }
    return value === undefined || value === null ? '' : String(value);
  }).filter(Boolean).join(' · ');
}

function populateFilters(config) {
  config.filters.forEach(function (filter, index) {
    const select = document.getElementById('crud-filter-' + (index + 1));
    const oldValue = appData.crud.filters[filter.field] || 'ALL';
    const options = filter.from
      ? appData.data[filter.from].map(function (record) {
        return {
          value: record[filter.value],
          label: filter.labelFields
            ? getFilterLabel(record, filter.labelFields, appData.data)
            : String(record[filter.label] || '')
        };
      })
      : (filter.options || []).map(function (value) { return { value: value, label: value }; });
    const unique = new Map();
    options.forEach(function (option) {
      if (option.value !== undefined && option.value !== null && String(option.value) !== '') {
        unique.set(String(option.value), option.label);
      }
    });
    select.innerHTML = '<option value="ALL">' + escapeHtml(filter.allLabel) + '</option>';
    unique.forEach(function (label, value) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      select.appendChild(option);
    });
    select.value = unique.has(oldValue) ? oldValue : 'ALL';
    appData.crud.filters[filter.field] = select.value;
  });
  for (let i = config.filters.length; i < 2; i++) {
    const select = document.getElementById('crud-filter-' + (i + 1));
    select.innerHTML = '<option value="ALL">—</option>';
    select.disabled = true;
  }
  config.filters.forEach(function (_, index) {
    document.getElementById('crud-filter-' + (index + 1)).disabled = false;
  });
}

function initEntityView(entityKey) {
  const config = ENTITY_CONFIGS[entityKey];
  appData.crud.entityKey = entityKey;
  appData.crud.search = '';
  appData.crud.filters = {};
  appData.crud.sort = Object.assign({}, config.defaultSort);
  appData.crud.page = 1;
  document.getElementById('crud-title').textContent = config.title;
  document.getElementById('crud-subtitle').textContent = config.subtitle;
  document.getElementById('crud-search').value = '';
  document.getElementById('crud-page-size').value = String(appData.crud.pageSize);
  document.getElementById('crud-role-notice').classList.toggle('hidden', isAdmin());
  document.getElementById('open-create-btn').disabled = !isAdmin();
  populateFilters(config);
  renderTable();
}

function getRelatedRecord(record, key) {
  const sources = {
    airportId: 'airports',
    hubAirportId: 'airports',
    baseAirportId: 'airports',
    airlineId: 'airlines',
    aircraftId: 'aircraft',
    gateId: 'gates',
    flightId: 'flights'
  };
  const source = sources[key];
  return source ? (appData.data[source] || []).find(function (item) {
    return item.id === record[key];
  }) : null;
}

function getRelatedLabel(record, fieldNames) {
  return fieldNames.map(function (field) {
    if (field === 'seats') return record.seats === undefined ? '' : record.seats + ' sièges';
    const related = getRelatedRecord(record, field);
    if (related) {
      if (field === 'airportId' || field === 'hubAirportId' || field === 'baseAirportId') {
        return related.iata || related.name;
      }
      if (field === 'airlineId') return related.iata + ' · ' + related.name;
      if (field === 'aircraftId') return related.registration + ' · ' + related.model;
      if (field === 'gateId') return related.code;
      if (field === 'flightId') return related.flightCode + ' · ' + getRelatedLabel(related, ['airportId']);
    }
    return record[field] === undefined || record[field] === null ? '' : String(record[field]);
  }).filter(Boolean).join(' · ');
}

function getColumnValue(entityKey, item, column) {
  if (column.reference) {
    if (!item[column.key]) return column.key === 'gateId' ? 'À affecter' : '—';
    const related = (appData.data[column.reference.source] || []).find(function (record) {
      return record.id === item[column.key];
    });
    return related ? getRelatedLabel(related, column.reference.fields) : 'Référence introuvable';
  }
  if (entityKey === 'gates' && column.key === 'status') return getGateStatus(item, appData.data);
  const value = item[column.key];
  return Array.isArray(value) ? value.join(', ') : (value === undefined || value === null ? '' : value);
}

function getFilteredRecords() {
  const key = appData.crud.entityKey;
  const config = ENTITY_CONFIGS[key];
  const records = (appData.data[key] || []).map(function (item) {
    const related = config.columns.filter(function (column) { return column.reference; })
      .map(function (column) { return getColumnValue(key, item, column); }).join(' ');
    const output = Object.assign({}, item, { _relatedSearch: related });
    if (key === 'gates') output.status = getGateStatus(item, appData.data);
    return output;
  });
  return filterAndSortRecords(records, config, appData.crud);
}

function getStatusField(config) {
  return config.fields.find(function (field) { return field.name === 'status'; });
}

function renderTable() {
  const key = appData.crud.entityKey;
  const config = ENTITY_CONFIGS[key];
  populateFilters(config);
  const statusField = config.quickStatus ? getStatusField(config) : null;
  const paged = paginateRecords(getFilteredRecords(), appData.crud.page, appData.crud.pageSize);
  appData.crud.page = paged.currentPage;

  let headings = '<tr>';
  config.columns.forEach(function (column) {
    const arrow = appData.crud.sort.field === column.key
      ? (appData.crud.sort.direction === 'asc' ? ' ▲' : ' ▼') : '';
    headings += '<th data-sort="' + escapeHtml(column.key) + '">' +
      escapeHtml(column.label + arrow) + '</th>';
  });
  if (statusField) headings += '<th>Changement rapide</th>';
  headings += '<th>Actions</th></tr>';
  document.getElementById('crud-thead').innerHTML = headings;

  const tbody = document.getElementById('crud-tbody');
  if (!paged.items.length) {
    tbody.innerHTML = '<tr><td colspan="' + (config.columns.length + 1 + (statusField ? 1 : 0)) +
      '" class="empty-row">Aucun enregistrement trouvé.</td></tr>';
  } else {
    tbody.innerHTML = paged.items.map(function (item) {
      let html = '<tr>';
      config.columns.forEach(function (column) {
        const raw = getColumnValue(key, item, column);
        const value = column.format ? column.format(raw) : raw;
        html += '<td>' + (column.type === 'badge'
          ? '<span class="' + getBadgeClass(raw) + '">' + escapeHtml(value) + '</span>'
          : escapeHtml(value)) + '</td>';
      });
      if (statusField) {
        html += '<td><div class="quick-status-group" role="group" aria-label="Changement rapide pour ' +
          escapeHtml(item.flightCode || item.id) + '">';
        statusField.options.forEach(function (status) {
          const current = item.status === status;
          html += '<button type="button" class="quick-status-btn ' + (STATUS_CLASS[status] || '') +
            (current ? ' is-current' : '') + '" data-action="quick-status" data-id="' +
            escapeHtml(item.id) + '" data-status="' + escapeHtml(status) + '" aria-pressed="' +
            current + '" aria-label="' + escapeHtml(item.flightCode || item.id) + ' : ' +
            escapeHtml(status) + '"' + (current || !isAdmin() ? ' disabled' : '') + '>' +
            escapeHtml(status) + '</button>';
        });
        html += '</div></td>';
      }
      html += '<td><div class="action-btns">' +
        '<button type="button" class="icon-btn" title="Détails" data-action="view" data-id="' +
        escapeHtml(item.id) + '"><i class="fa-solid fa-eye"></i></button>' +
        '<button type="button" class="icon-btn" title="Modifier" data-action="edit" data-id="' +
        escapeHtml(item.id) + '"' + (isAdmin() ? '' : ' disabled') +
        '><i class="fa-solid fa-pen"></i></button>' +
        '<button type="button" class="icon-btn" title="Supprimer" data-action="delete" data-id="' +
        escapeHtml(item.id) + '"' + (isAdmin() ? '' : ' disabled') +
        '><i class="fa-solid fa-trash"></i></button></div></td></tr>';
      return html;
    }).join('');
  }

  document.getElementById('pagination-info').textContent =
    'Affichage ' + (paged.totalItems ? paged.startIndex + 1 : 0) +
    '–' + paged.endIndex + ' sur ' + paged.totalItems;
  document.getElementById('page-indicator').textContent =
    'Page ' + paged.currentPage + ' / ' + paged.totalPages;
  document.getElementById('prev-page-btn').disabled = paged.currentPage <= 1;
  document.getElementById('next-page-btn').disabled = paged.currentPage >= paged.totalPages;
}

function getDeleteBlockMessage(entityKey, item) {
  const relations = {
    airports: [
      ['airlines', 'hubAirportId', 'compagnie(s) utilisent cet aéroport comme hub'],
      ['gates', 'airportId', 'porte(s) sont situées dans cet aéroport'],
      ['aircraft', 'baseAirportId', 'aéronef(s) sont basés dans cet aéroport'],
      ['flights', 'airportId', 'vol(s) partent de cet aéroport']
    ],
    airlines: [
      ['aircraft', 'airlineId', 'aéronef(s) appartiennent à cette compagnie'],
      ['flights', 'airlineId', 'vol(s) utilisent cette compagnie']
    ],
    aircraft: [['flights', 'aircraftId', 'vol(s) utilisent cet aéronef']],
    gates: [['flights', 'gateId', 'vol(s) utilisent cette porte']],
    flights: [['incidents', 'flightId', 'incident(s) sont associés à ce vol']]
  };
  const reasons = (relations[entityKey] || []).map(function (relation) {
    const count = appData.data[relation[0]].filter(function (record) {
      return record[relation[1]] === item.id;
    }).length;
    return count ? count + ' ' + relation[2] : '';
  }).filter(Boolean);
  return reasons.length
    ? 'Suppression refusée : ' + reasons.join(' ; ') + '. Réaffectez ou supprimez ces références.'
    : '';
}

function getFormValues(config, prefix, initial) {
  const values = Object.assign({}, initial || {});
  config.fields.forEach(function (field) {
    const input = document.getElementById(prefix + field.name);
    if (!input) return;
    if (field.type === 'number') values[field.name] = input.value === '' ? '' : Number(input.value);
    else if (field.type === 'terminals') {
      values[field.name] = input.value.split(',').map(function (terminal) {
        return terminal.trim().toUpperCase();
      }).filter(Boolean);
    } else values[field.name] = input.value.trim();
    if (field.uppercase && typeof values[field.name] === 'string') {
      values[field.name] = values[field.name].toUpperCase();
    }
  });
  return values;
}

function getTerminalOptions(field, values) {
  const airport = appData.data.airports.find(function (item) {
    return item.id === values[field.formField];
  });
  return airport ? airport.terminals : [];
}

function getDefaultValues(config, item, quickTarget) {
  const values = {};
  const editingId = quickTarget ? null : appData.editingId;
  config.fields.forEach(function (field) {
    let value = item && item[field.name] !== undefined ? item[field.name] : '';
    if (!item && field.name === 'status') value = DEFAULT_STATUS[config.key] || field.options[0];
    if (!item && field.type === 'number') value = field.name === 'delayMin' ? 0 : field.min;
    if (field.type === 'terminals') value = Array.isArray(value) ? value.join(', ') : value;
    if (field.type === 'reference' && quickTarget) {
      const mainValues = getFormValues(ENTITY_CONFIGS[appData.crud.entityKey], 'field-');
      if (config.key === 'aircraft' && field.name === 'airlineId' && mainValues.airlineId) value = mainValues.airlineId;
      if (config.key === 'aircraft' && field.name === 'baseAirportId' && mainValues.airportId) value = mainValues.airportId;
      if (config.key === 'gates' && field.name === 'airportId' && mainValues.airportId) value = mainValues.airportId;
      if (config.key === 'airlines' && field.name === 'hubAirportId' && mainValues.airportId) value = mainValues.airportId;
    }
    values[field.name] = String(value === undefined || value === null ? '' : value);
  });

  config.fields.forEach(function (field) {
    if (field.type !== 'reference' || values[field.name]) return;
    const options = getReferenceOptions(field, appData.data, values, editingId);
    if (field.required && options.length) values[field.name] = options[0].value;
  });
  return values;
}

function renderFormFields(container, config, values, prefix, quickAllowed) {
  let html = '';
  const helperState = prefix === 'quick-field-' ? appData.quickFormHelpers : appData.formHelpers;
  const editingId = prefix === 'field-' ? appData.editingId : null;
  config.fields.forEach(function (field) {
    const value = values[field.name] === undefined ? '' : values[field.name];
    const valueText = Array.isArray(value) ? value.join(', ') : String(value);
    html += '<div class="form-group">';
    html += '<label for="' + prefix + field.name + '">' + escapeHtml(field.label) + '</label>';
    if (field.type === 'reference') {
      const options = getReferenceOptions(field, appData.data, values, editingId);
      html += '<div class="reference-control"><select id="' + prefix + field.name + '" name="' +
        field.name + '"' + (field.required ? ' required' : '') + '>';
      if (field.allowEmpty) {
        html += '<option value="">Aucune (à affecter)</option>';
      } else {
        html += '<option value="">Sélectionner...</option>';
      }
      options.forEach(function (option) {
        html += '<option value="' + escapeHtml(option.value) + '"' +
          (String(value) === option.value ? ' selected' : '') + '>' +
          escapeHtml(option.label) + '</option>';
      });
      html += '</select>';
      if (quickAllowed && field.quickCreate) {
        html += '<button type="button" class="quick-create-trigger" data-action="open-quick-create" ' +
          'data-field="' + escapeHtml(field.name) + '" data-target="' + escapeHtml(field.quickCreate) +
          '" aria-label="' + escapeHtml(QUICK_LABELS[field.quickCreate]) + '" title="' +
          escapeHtml(QUICK_LABELS[field.quickCreate]) + '" ' +
          (isAdmin() ? '' : ' disabled') + '>+</button>';
      }
      html += '</div>';
    } else if (field.type === 'select' || field.type === 'terminal') {
      const options = field.type === 'terminal'
        ? getTerminalOptions(field, values)
        : field.options;
      html += '<select id="' + prefix + field.name + '" name="' + field.name + '"' +
        (field.required ? ' required' : '') + '><option value="">Sélectionner...</option>';
      options.forEach(function (option) {
        html += '<option value="' + escapeHtml(option) + '"' +
          (String(value) === String(option) ? ' selected' : '') + '>' +
          escapeHtml(option) + '</option>';
      });
      html += '</select>';
    } else {
      const inputType = field.type === 'number' ? 'number' : 'text';
      html += '<input type="' + inputType + '" id="' + prefix + field.name + '" name="' +
        field.name + '" value="' + escapeHtml(valueText) + '"' +
        (field.min !== undefined ? ' min="' + field.min + '"' : '') +
        (field.max !== undefined ? ' max="' + field.max + '"' : '') +
        (field.type === 'number' ? ' step="1"' : '') +
        (field.required ? ' required' : '') + ' />';
    }
    const helperVisible = helperState[field.name];
    if (field.helperText) {
      html += '<small class="field-help' + (helperVisible ? '' : ' hidden') + '" id="' +
        prefix + 'help-' + field.name + '" role="status">' + escapeHtml(field.helperText) + '</small>';
    }
    html += '<small class="field-error" id="' + prefix + 'err-' + field.name + '"></small></div>';
  });
  container.innerHTML = html;
}

function renderMainForm(values) {
  const config = ENTITY_CONFIGS[appData.crud.entityKey];
  renderFormFields(document.getElementById('entity-form-fields'), config, values, 'field-', true);
}

function openFormModal(item) {
  if (!isAdmin()) {
    requireAdmin();
    return;
  }
  const config = ENTITY_CONFIGS[appData.crud.entityKey];
  appData.editingId = item ? item.id : null;
  appData.formHelpers = {};
  document.getElementById('form-modal-title').textContent =
    (item ? 'Modifier · ' : 'Créer · ') + config.title;
  renderMainForm(getDefaultValues(config, item, false));
  document.getElementById('form-modal').classList.remove('hidden');
}

function closeFormModal() {
  document.getElementById('form-modal').classList.add('hidden');
  closeQuickCreateModal();
  appData.editingId = null;
  appData.formHelpers = {};
}

function openDetailModal(item) {
  const key = appData.crud.entityKey;
  const config = ENTITY_CONFIGS[key];
  const entries = config.columns.map(function (column) {
    const raw = getColumnValue(key, item, column);
    return [column.label, column.format ? column.format(raw) : (raw || '—')];
  });
  if (getStatusField(config) && !config.columns.some(function (column) { return column.key === 'status'; })) {
    entries.push(['Statut', item.status]);
  }
  document.getElementById('detail-modal-title').textContent = 'Détails · ' + item.id;
  document.getElementById('detail-modal-body').innerHTML = entries.map(function (entry) {
    return '<div class="detail-item"><span>' + escapeHtml(entry[0]) +
      '</span><strong>' + escapeHtml(entry[1]) + '</strong></div>';
  }).join('');
  document.getElementById('detail-modal').classList.remove('hidden');
}

function closeDetailModal() {
  document.getElementById('detail-modal').classList.add('hidden');
}

function openDeleteModal(item) {
  appData.deletingId = item.id;
  document.getElementById('delete-confirm-text').textContent =
    'Voulez-vous vraiment supprimer « ' + item.id + ' » ?';
  document.getElementById('delete-modal').classList.remove('hidden');
}

function closeDeleteModal() {
  document.getElementById('delete-modal').classList.add('hidden');
  appData.deletingId = null;
}

function setReferenceValue(fieldName, value) {
  const config = ENTITY_CONFIGS[appData.crud.entityKey];
  const values = getFormValues(config, 'field-');
  values[fieldName] = value;
  config.fields.filter(function (field) {
    return field.formField === fieldName;
  }).forEach(function (field) {
    const stillValid = field.type === 'reference'
      ? getReferenceOptions(field, appData.data, values, appData.editingId)
        .some(function (option) { return option.value === values[field.name]; })
      : getTerminalOptions(field, values).includes(values[field.name]);
    if (values[field.name] && !stillValid) {
      values[field.name] = '';
      appData.formHelpers[field.name] = true;
    }
  });
  renderMainForm(values);
}

function getQuickContextValues(target) {
  const parentConfig = ENTITY_CONFIGS[appData.crud.entityKey];
  const parentValues = getFormValues(parentConfig, 'field-');
  const context = {};
  if (target === 'aircraft') {
    context.airlineId = parentValues.airlineId || '';
    context.baseAirportId = parentValues.airportId || '';
  } else if (target === 'gates') {
    context.airportId = parentValues.airportId || '';
  } else if (target === 'airlines') {
    context.hubAirportId = parentValues.airportId || '';
  }
  return context;
}

function openQuickCreateModal(fieldName, target) {
  if (!requireAdmin()) return;
  if (!QUICK_FIELDS[target]) return;
  appData.quickTarget = { fieldName: fieldName, entityKey: target };
  appData.quickFormHelpers = {};
  const config = ENTITY_CONFIGS[target];
  const quickConfig = getQuickConfig(target);
  const values = getDefaultValues(quickConfig, null, true);
  Object.assign(values, getQuickContextValues(target));
  quickConfig.fields.forEach(function (field) {
    if (field.type === 'reference' && !values[field.name]) {
      const options = getReferenceOptions(field, appData.data, values, null);
      if (options.length && field.required) values[field.name] = options[0].value;
    }
  });
  document.getElementById('quick-create-modal-title').textContent =
    'Nouveau ' + config.title.toLocaleLowerCase();
  renderFormFields(document.getElementById('quick-create-fields'), quickConfig, values, 'quick-field-', false);
  const gateOptions = document.getElementById('quick-airport-gate-options');
  gateOptions.classList.toggle('hidden', target !== 'airports');
  document.getElementById('quick-airport-create-gate').checked = false;
  document.getElementById('quick-airport-gate-fields').classList.add('hidden');
  document.querySelectorAll('#quick-airport-gate-fields input, #quick-airport-gate-fields select')
    .forEach(function (input) { input.disabled = true; });
  document.getElementById('quick-airport-gate-code').value = '';
  document.getElementById('quick-airport-gate-terminal').innerHTML = '<option value="">Sélectionner...</option>';
  document.getElementById('quick-airport-gate-capacity').value = '180';
  document.getElementById('quick-create-error').textContent = '';
  document.getElementById('quick-create-error').classList.add('hidden');
  document.getElementById('quick-create-modal').classList.remove('hidden');
}

function closeQuickCreateModal() {
  document.getElementById('quick-create-modal').classList.add('hidden');
  appData.quickTarget = null;
  appData.quickFormHelpers = {};
}

function showFormErrors(config, errors, prefix) {
  Object.keys(errors).forEach(function (name) {
    const input = document.getElementById(prefix + name);
    const error = document.getElementById(prefix + 'err-' + name);
    if (input) input.classList.add('input-invalid');
    if (error) error.textContent = errors[name];
  });
}

function clearFormErrors(config, prefix) {
  config.fields.forEach(function (field) {
    const input = document.getElementById(prefix + field.name);
    const error = document.getElementById(prefix + 'err-' + field.name);
    if (input) input.classList.remove('input-invalid');
    if (error) error.textContent = '';
  });
}

function getQuickGateData(airport) {
  const code = document.getElementById('quick-airport-gate-code').value.trim().toUpperCase();
  const terminal = document.getElementById('quick-airport-gate-terminal').value;
  const capacity = Number(document.getElementById('quick-airport-gate-capacity').value);
  const errors = {};
  if (!code) errors.code = 'Le code de porte est obligatoire.';
  if (appData.data.gates.some(function (gate) { return gate.code.toLowerCase() === code.toLowerCase(); })) {
    errors.code = 'Ce code de porte existe déjà.';
  }
  if (!airport.terminals.includes(terminal)) errors.terminal = 'Choisissez un terminal de cet aéroport.';
  if (!Number.isInteger(capacity) || capacity < 30 || capacity > 1000) {
    errors.capacity = 'La capacité doit être un entier entre 30 et 1000.';
  }
  if (Object.keys(errors).length) return { errors: errors };
  return {
    record: {
      id: generateNextId(appData.data.gates, ENTITY_CONFIGS.gates.idPrefix),
      code: code,
      airportId: airport.id,
      terminal: terminal,
      capacity: capacity,
      status: 'Disponible'
    }
  };
}

function submitQuickCreate() {
  if (!requireAdmin()) return;
  if (!appData.quickTarget) return;
  const target = appData.quickTarget.entityKey;
  const config = ENTITY_CONFIGS[target];
  const quickConfig = getQuickConfig(target);
  clearFormErrors(quickConfig, 'quick-field-');
  document.getElementById('quick-create-error').classList.add('hidden');
  const formData = getFormValues(quickConfig, 'quick-field-');
  const context = getQuickContextValues(target);
  Object.keys(context).forEach(function (name) {
    if (!quickConfig.fields.some(function (field) { return field.name === name; })) {
      formData[name] = context[name];
    }
  });
  Object.assign(formData, { status: DEFAULT_STATUS[target] });
  if (target === 'flights') formData.delayMin = 0;
  const allErrors = validateEntityForm(config, formData, appData.data[target], null, appData.data);
  const errors = {};
  quickConfig.fields.forEach(function (field) {
    if (allErrors.errors[field.name]) errors[field.name] = allErrors.errors[field.name];
  });

  let newGate = null;
  if (target === 'airports' && document.getElementById('quick-airport-create-gate').checked &&
      Object.keys(errors).length === 0) {
    const airportPreview = Object.assign({
      id: 'pending', status: 'Actif'
    }, formData);
    const gateResult = getQuickGateData(airportPreview);
    if (gateResult.errors) {
      Object.assign(errors, {
        'gate-code': gateResult.errors.code || '',
        'gate-terminal': gateResult.errors.terminal || '',
        'gate-capacity': gateResult.errors.capacity || ''
      });
    } else newGate = gateResult.record;
  }
  if (Object.keys(errors).length) {
    const regular = {};
    Object.keys(errors).forEach(function (key) {
      if (!key.startsWith('gate-')) regular[key] = errors[key];
    });
    showFormErrors(quickConfig, regular, 'quick-field-');
    const alert = document.getElementById('quick-create-error');
    alert.textContent = Object.values(errors).filter(Boolean).join(' ');
    alert.classList.remove('hidden');
    return;
  }

  const record = Object.assign({
    id: generateNextId(appData.data[target], config.idPrefix)
  }, formData);
  if (newGate) newGate.airportId = record.id;
  let nextData = Object.assign({}, appData.data, {
    [target]: [record].concat(appData.data[target])
  });
  if (newGate) {
    newGate.id = generateNextId(nextData.gates, ENTITY_CONFIGS.gates.idPrefix);
    nextData = Object.assign({}, nextData, { gates: [newGate].concat(nextData.gates) });
  }
  if (!persistData(nextData)) {
    const alert = document.getElementById('quick-create-error');
    alert.textContent = document.getElementById('app-alert').textContent;
    alert.classList.remove('hidden');
    return;
  }
  const parentField = appData.quickTarget.fieldName;
  closeQuickCreateModal();
  setReferenceValue(parentField, record.id);
  showAppAlert('Nouvel enregistrement créé et disponible dans le formulaire.', true);
}

function updateDependentFields(changedName, prefix, config) {
  if (prefix === 'quick-field-') config = getQuickConfig(appData.quickTarget.entityKey);
  const values = getFormValues(config, prefix);
  const editingId = prefix === 'field-' ? appData.editingId : null;
  config.fields.filter(function (field) {
    return field.formField === changedName;
  }).forEach(function (field) {
    const allowed = field.type === 'reference'
      ? getReferenceOptions(field, appData.data, values, editingId)
        .some(function (option) { return option.value === values[field.name]; })
      : getTerminalOptions(field, values).includes(values[field.name]);
    if (!allowed && values[field.name]) {
      values[field.name] = '';
      const helpers = prefix === 'quick-field-' ? appData.quickFormHelpers : appData.formHelpers;
      helpers[field.name] = true;
    }
  });
  renderFormFields(
    prefix === 'field-' ? document.getElementById('entity-form-fields') : document.getElementById('quick-create-fields'),
    config,
    values,
    prefix,
    prefix === 'field-'
  );
}

function getQuickConfig(entityKey) {
  const config = ENTITY_CONFIGS[entityKey];
  return Object.assign({}, config, {
    fields: config.fields.filter(function (field) {
      return QUICK_FIELDS[entityKey].includes(field.name);
    })
  });
}

function updateQuickStatus(entityKey, item, nextStatus) {
  if (!requireAdmin()) return;
  const statusField = getStatusField(ENTITY_CONFIGS[entityKey]);
  if (!statusField || !statusField.options.includes(nextStatus) || item.status === nextStatus) return;

  if (entityKey === 'flights' && nextStatus !== 'Décollé') {
    const airline = appData.data.airlines.find(function (record) { return record.id === item.airlineId; });
    const airport = appData.data.airports.find(function (record) { return record.id === item.airportId; });
    const aircraft = appData.data.aircraft.find(function (record) { return record.id === item.aircraftId; });
    const gate = item.gateId
      ? appData.data.gates.find(function (record) { return record.id === item.gateId; })
      : null;
    const gateUsed = gate && appData.data.flights.some(function (flight) {
      return flight.id !== item.id && flight.status !== 'Décollé' && flight.gateId === gate.id;
    });
    if (!airline || airline.status !== 'Active' || !airport || airport.status !== 'Actif' ||
        !aircraft || aircraft.status !== 'En service' || aircraft.airlineId !== item.airlineId) {
      showAppAlert('Vérifiez que la compagnie, l’aéroport et l’aéronef sont actifs avant ce changement.', false);
      return;
    }
    if (nextStatus === 'Embarquement' && !gate) {
      showAppAlert('Affectez une porte avant de passer le vol en embarquement.', false);
      return;
    }
    if (gate && (gate.status !== 'Disponible' || gate.airportId !== item.airportId || gateUsed)) {
      showAppAlert('La porte du vol est indisponible. Réaffectez-la avant ce changement.', false);
      return;
    }
  }

  const records = appData.data[entityKey].map(function (record) {
    return record.id === item.id ? Object.assign({}, record, { status: nextStatus }) : record;
  });
  persistData(Object.assign({}, appData.data, { [entityKey]: records }));
}

function renderQuickAirportTerminals() {
  const text = document.getElementById('quick-field-terminals');
  const select = document.getElementById('quick-airport-gate-terminal');
  if (!text || !select) return;
  const selected = select.value;
  const terminals = text.value.split(',').map(function (value) {
    return value.trim().toUpperCase();
  }).filter(Boolean);
  select.innerHTML = '<option value="">Sélectionner...</option>';
  terminals.forEach(function (terminal) {
    const option = document.createElement('option');
    option.value = terminal;
    option.textContent = terminal;
    select.appendChild(option);
  });
  if (terminals.includes(selected)) select.value = selected;
}

function bindEvents() {
  document.getElementById('login-form').addEventListener('submit', function (event) {
    event.preventDefault();
    const email = document.getElementById('login-email');
    const password = document.getElementById('login-password');
    document.getElementById('email-error').textContent = '';
    document.getElementById('password-error').textContent = '';
    document.getElementById('login-alert').classList.add('hidden');
    if (!isValidEmail(email.value)) {
      document.getElementById('email-error').textContent = 'Adresse e-mail invalide.';
      return;
    }
    if (!password.value) {
      document.getElementById('password-error').textContent = 'Mot de passe obligatoire.';
      return;
    }
    const result = authenticateUser(email.value, password.value);
    if (!result.ok) {
      document.getElementById('login-alert').textContent = result.message;
      document.getElementById('login-alert').classList.remove('hidden');
      return;
    }
    updateAuthView();
    navigateTo(appData.currentRoute);
  });

  document.getElementById('logout-btn').addEventListener('click', function () {
    logoutUser();
    closeFormModal();
    closeDetailModal();
    closeDeleteModal();
    updateAuthView();
  });
  document.querySelectorAll('.nav-link').forEach(function (button) {
    button.addEventListener('click', function () { navigateTo(button.dataset.route); });
  });
  document.getElementById('toggle-sidebar-btn').addEventListener('click', function () {
    setSidebarOpen(!document.getElementById('sidebar').classList.contains('open'));
  });
  document.getElementById('close-sidebar-btn').addEventListener('click', function () { setSidebarOpen(false); });
  document.getElementById('sidebar-backdrop').addEventListener('click', function () { setSidebarOpen(false); });
  document.getElementById('dashboard-airport-filter').addEventListener('change', function () {
    renderDashboard(appData.data, this.value);
  });

  document.getElementById('crud-search').addEventListener('input', function () {
    appData.crud.search = this.value;
    appData.crud.page = 1;
    renderTable();
  });
  ['crud-filter-1', 'crud-filter-2'].forEach(function (id, index) {
    document.getElementById(id).addEventListener('change', function () {
      const filter = ENTITY_CONFIGS[appData.crud.entityKey].filters[index];
      if (!filter) return;
      appData.crud.filters[filter.field] = this.value;
      appData.crud.page = 1;
      renderTable();
    });
  });
  document.getElementById('crud-page-size').addEventListener('change', function () {
    appData.crud.pageSize = Number(this.value) || 10;
    appData.crud.page = 1;
    renderTable();
  });
  document.getElementById('crud-thead').addEventListener('click', function (event) {
    const heading = event.target.closest('th[data-sort]');
    if (!heading) return;
    const field = heading.dataset.sort;
    appData.crud.sort = {
      field: field,
      direction: appData.crud.sort.field === field && appData.crud.sort.direction === 'asc' ? 'desc' : 'asc'
    };
    renderTable();
  });
  document.getElementById('prev-page-btn').addEventListener('click', function () {
    appData.crud.page = Math.max(1, appData.crud.page - 1);
    renderTable();
  });
  document.getElementById('next-page-btn').addEventListener('click', function () {
    appData.crud.page++;
    renderTable();
  });

  document.getElementById('crud-tbody').addEventListener('click', function (event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const list = appData.data[appData.crud.entityKey];
    const item = list.find(function (record) { return record.id === button.dataset.id; });
    if (!item) return;
    const action = button.dataset.action;
    if (action === 'view') openDetailModal(item);
    if (action === 'edit') {
      if (!requireAdmin()) return;
      openFormModal(item);
    }
    if (action === 'delete') {
      if (!requireAdmin()) return;
      const message = getDeleteBlockMessage(appData.crud.entityKey, item);
      if (message) showAppAlert(message, false);
      else openDeleteModal(item);
    }
    if (action === 'quick-status') updateQuickStatus(appData.crud.entityKey, item, button.dataset.status);
  });

  document.getElementById('open-create-btn').addEventListener('click', function () {
    if (requireAdmin()) openFormModal(null);
  });
  document.getElementById('export-csv-btn').addEventListener('click', function () {
    exportRecordsToCsv(getFilteredRecords(), ENTITY_CONFIGS[appData.crud.entityKey]);
  });
  document.getElementById('entity-form-fields').addEventListener('change', function (event) {
    const field = event.target.name;
    if (!field) return;
    const config = ENTITY_CONFIGS[appData.crud.entityKey];
    if (config.fields.some(function (item) { return item.formField === field; })) {
      updateDependentFields(field, 'field-', config);
    } else {
      appData.formHelpers[field] = false;
      const help = document.getElementById('field-help-' + field);
      if (help) help.classList.add('hidden');
    }
  });
  document.getElementById('entity-form-fields').addEventListener('click', function (event) {
    const button = event.target.closest('[data-action="open-quick-create"]');
    if (!button) return;
    if (!requireAdmin()) return;
    openQuickCreateModal(button.dataset.field, button.dataset.target);
  });

  document.getElementById('entity-form').addEventListener('submit', function (event) {
    event.preventDefault();
    if (!requireAdmin()) return;
    const key = appData.crud.entityKey;
    const config = ENTITY_CONFIGS[key];
    clearFormErrors(config, 'field-');
    const formData = getFormValues(config, 'field-');
    const validation = validateEntityForm(config, formData, appData.data[key], appData.editingId, appData.data);
    if (!validation.isValid) {
      showFormErrors(config, validation.errors, 'field-');
      return;
    }
    const records = appData.data[key].slice();
    if (appData.editingId) {
      const index = records.findIndex(function (record) { return record.id === appData.editingId; });
      if (index < 0) {
        showAppAlert('La fiche à modifier n’existe plus.', false);
        return;
      }
      records[index] = Object.assign({}, records[index], formData);
    } else {
      records.unshift(Object.assign({ id: generateNextId(records, config.idPrefix) }, formData));
    }
    if (!persistData(Object.assign({}, appData.data, { [key]: records }))) return;
    closeFormModal();
    showAppAlert('Enregistrement effectué.', true);
  });

  document.getElementById('quick-create-fields').addEventListener('change', function (event) {
    const target = appData.quickTarget;
    if (!target) return;
    const config = ENTITY_CONFIGS[target.entityKey];
    const field = event.target.name;
    if (field && config.fields.some(function (item) { return item.formField === field; })) {
      updateDependentFields(field, 'quick-field-', config);
    } else if (field) {
      appData.quickFormHelpers[field] = false;
      const help = document.getElementById('quick-field-help-' + field);
      if (help) help.classList.add('hidden');
    }
    if (event.target.id === 'quick-field-terminals') renderQuickAirportTerminals();
  });
  document.getElementById('quick-airport-create-gate').addEventListener('change', function () {
    document.getElementById('quick-airport-gate-fields').classList.toggle('hidden', !this.checked);
    document.querySelectorAll('#quick-airport-gate-fields input, #quick-airport-gate-fields select')
      .forEach(function (input) { input.disabled = !document.getElementById('quick-airport-create-gate').checked; });
    renderQuickAirportTerminals();
  });
  document.getElementById('quick-create-fields').addEventListener('input', function (event) {
    if (event.target.id === 'quick-field-terminals') renderQuickAirportTerminals();
  });
  document.getElementById('quick-create-form').addEventListener('submit', function (event) {
    event.preventDefault();
    submitQuickCreate();
  });

  document.getElementById('close-form-modal').addEventListener('click', closeFormModal);
  document.getElementById('cancel-form-btn').addEventListener('click', closeFormModal);
  document.getElementById('close-detail-modal').addEventListener('click', closeDetailModal);
  document.getElementById('close-detail-btn').addEventListener('click', closeDetailModal);
  document.getElementById('close-delete-modal').addEventListener('click', closeDeleteModal);
  document.getElementById('cancel-delete-btn').addEventListener('click', closeDeleteModal);
  document.getElementById('confirm-delete-btn').addEventListener('click', function () {
    if (!requireAdmin() || !appData.deletingId) return;
    const key = appData.crud.entityKey;
    const item = appData.data[key].find(function (record) { return record.id === appData.deletingId; });
    if (!item) return closeDeleteModal();
    const message = getDeleteBlockMessage(key, item);
    if (message) {
      closeDeleteModal();
      showAppAlert(message, false);
      return;
    }
    const records = appData.data[key].filter(function (record) { return record.id !== item.id; });
    if (persistData(Object.assign({}, appData.data, { [key]: records }))) {
      closeDeleteModal();
      showAppAlert('Enregistrement supprimé.', true);
    }
  });

  document.getElementById('reset-demo-btn').addEventListener('click', function () {
    if (requireAdmin()) document.getElementById('reset-modal').classList.remove('hidden');
  });
  document.getElementById('close-reset-modal').addEventListener('click', function () {
    document.getElementById('reset-modal').classList.add('hidden');
  });
  document.getElementById('cancel-reset-btn').addEventListener('click', function () {
    document.getElementById('reset-modal').classList.add('hidden');
  });
  document.getElementById('confirm-reset-btn').addEventListener('click', async function () {
    if (!requireAdmin()) return;
    try {
      appData.data = await resetInitialData();
      document.getElementById('reset-modal').classList.add('hidden');
      renderDashboard(appData.data, 'ALL');
      navigateTo(appData.currentRoute);
      showAppAlert('Les données de démonstration sont réinitialisées.', true);
    } catch (error) {
      showAppAlert('Réinitialisation impossible : ' + error.message, false);
    }
  });

  document.getElementById('close-quick-create-modal').addEventListener('click', closeQuickCreateModal);
  document.getElementById('cancel-quick-create-btn').addEventListener('click', closeQuickCreateModal);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      closeFormModal();
      closeDetailModal();
      closeDeleteModal();
      document.getElementById('reset-modal').classList.add('hidden');
      setSidebarOpen(false);
    }
  });
}

async function init() {
  bindEvents();
  try {
    appData.data = await loadInitialData();
    if (updateAuthView()) navigateTo('dashboard');
  } catch (error) {
    const alert = document.getElementById('login-alert');
    alert.textContent = 'Chargement des données impossible : ' + error.message;
    alert.classList.remove('hidden');
    document.querySelector('#login-form button[type="submit"]').disabled = true;
  }
}

document.addEventListener('DOMContentLoaded', init);
