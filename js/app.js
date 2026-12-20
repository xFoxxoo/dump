import { loadInitialData, resetInitialData, saveData } from './storage.js';
import { getActiveUser, authenticateUser, isValidEmail, logoutUser } from './auth.js';
import {
  ENTITY_CONFIGS,
  getBadgeClass,
  filterAndSortRecords,
  paginateRecords,
  generateNextId,
  validateEntityForm,
  getReferenceOptions,
  exportRecordsToCsv
} from './crud.js';
import { renderDashboard } from './dashboard.js';

// État global de l'application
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
  deletingId: null
};

function escapeHtml(text) {
  return String(text === undefined || text === null ? '' : text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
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

function persistData(nextData) {
  try {
    saveData(nextData);
    appData.data = nextData;
    document.getElementById('app-alert').classList.add('hidden');
    return true;
  } catch (error) {
    showAppAlert('Impossible d’enregistrer les données localement. Vérifiez le stockage du navigateur puis réessayez.', false);
    return false;
  }
}

function setSidebarOpen(isOpen) {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (isOpen) {
    sidebar.classList.add('open');
    backdrop.classList.remove('hidden');
  } else {
    sidebar.classList.remove('open');
    backdrop.classList.add('hidden');
  }
}

function updateAuthView() {
  const user = getActiveUser();
  const loginView = document.getElementById('login-view');
  const appShell = document.getElementById('app-shell');

  if (!user) {
    loginView.classList.remove('hidden');
    appShell.classList.add('hidden');
    return false;
  }

  loginView.classList.add('hidden');
  appShell.classList.remove('hidden');
  document.getElementById('current-user-name').textContent = user.name;
  document.getElementById('reset-demo-btn').classList.toggle('hidden', user.role !== 'ADMIN');
  return true;
}

function navigateTo(route) {
  appData.currentRoute = route;
  setSidebarOpen(false);

  const navButtons = document.querySelectorAll('.nav-link');
  for (let i = 0; i < navButtons.length; i++) {
    if (navButtons[i].dataset.route === route) {
      navButtons[i].classList.add('active');
    } else {
      navButtons[i].classList.remove('active');
    }
  }

  const dashboardView = document.getElementById('dashboard-view');
  const crudView = document.getElementById('crud-view');

  if (route === 'dashboard') {
    dashboardView.classList.remove('hidden');
    crudView.classList.add('hidden');
    renderDashboard(appData.data);
  } else if (ENTITY_CONFIGS[route]) {
    dashboardView.classList.add('hidden');
    crudView.classList.remove('hidden');
    initEntityView(route);
  }
}

function initEntityView(entityKey) {
  const config = ENTITY_CONFIGS[entityKey];
  appData.crud.entityKey = entityKey;
  appData.crud.search = '';
  appData.crud.filters = {};
  appData.crud.sort = {
    field: config.defaultSort.field,
    direction: config.defaultSort.direction
  };
  appData.crud.page = 1;

  document.getElementById('crud-title').textContent = config.title;
  document.getElementById('crud-subtitle').textContent = config.subtitle;
  document.getElementById('crud-search').value = '';
  document.getElementById('crud-page-size').value = String(appData.crud.pageSize);
  const readOnly = !isAdmin();
  document.getElementById('crud-role-notice').classList.toggle('hidden', !readOnly);
  document.getElementById('open-create-btn').disabled = readOnly;

  for (let i = 0; i < config.filters.length; i++) {
    const filterCfg = config.filters[i];
    const select = document.getElementById(filterCfg.selectId);
    if (!select) continue;

    select.innerHTML = '<option value="ALL">' + escapeHtml(filterCfg.allLabel) + '</option>';
    for (let j = 0; j < filterCfg.options.length; j++) {
      const opt = document.createElement('option');
      opt.value = filterCfg.options[j];
      opt.textContent = filterCfg.options[j];
      select.appendChild(opt);
    }
    select.value = 'ALL';
    appData.crud.filters[filterCfg.field] = 'ALL';
  }

  renderTable();
}

function getFilteredRecords() {
  const key = appData.crud.entityKey;
  const config = ENTITY_CONFIGS[key];
  const records = (appData.data[key] || []).map(function (item) {
    const relatedText = config.columns.filter(function (column) {
      return column.reference;
    }).map(function (column) {
      return getColumnValue(key, item, column);
    }).join(' ');
    const record = Object.assign({}, item, { _relatedSearch: relatedText });
    if (key === 'gates') {
      record.status = getColumnValue(key, item, { key: 'status' });
    }
    return record;
  });
  return filterAndSortRecords(records, config, appData.crud);
}

function getColumnValue(entityKey, item, column) {
  if (column.reference) {
    const related = (appData.data[column.reference.source] || []).find(function (record) {
      return record.id === item[column.key];
    });
    if (!related) return 'Référence introuvable';
    return column.reference.fields.map(function (field) {
      return related[field] || '';
    }).filter(Boolean).join(column.reference.separator || ' ');
  }

  if (entityKey === 'gates' && column.key === 'status') {
    if (item.status === 'Maintenance') return 'Maintenance';
    const occupied = (appData.data.flights || []).some(function (flight) {
      return flight.gateId === item.id && flight.status !== 'Décollé';
    });
    return occupied ? 'Occupée' : 'Disponible';
  }

  return item[column.key] === undefined || item[column.key] === null ? '' : item[column.key];
}

function renderReferenceOptions(select, field, formValues) {
  const options = getReferenceOptions(field, appData.data, formValues, appData.editingId);
  const selectedValue = select.value;
  select.innerHTML = '<option value="">Sélectionner...</option>';
  options.forEach(function (option) {
    const element = document.createElement('option');
    element.value = option.value;
    element.textContent = option.label;
    select.appendChild(element);
  });
  select.value = options.some(function (option) { return option.value === selectedValue; })
    ? selectedValue
    : '';
}

function getDeleteBlockMessage(entityKey, item) {
  let count = 0;
  let message = '';
  if (entityKey === 'airlines') {
    count = (appData.data.flights || []).filter(function (flight) {
      return flight.airlineId === item.id;
    }).length;
    message = 'Cette compagnie est utilisée par ' + count + ' vol(s).';
  } else if (entityKey === 'gates') {
    count = (appData.data.flights || []).filter(function (flight) {
      return flight.gateId === item.id;
    }).length;
    message = 'Cette porte est référencée par ' + count + ' vol(s).';
  } else if (entityKey === 'flights') {
    count = (appData.data.incidents || []).filter(function (incident) {
      return incident.flightId === item.id;
    }).length;
    message = 'Ce vol est référencé par ' + count + ' incident(s).';
  }
  return count ? message + ' Supprimez ou réaffectez ces enregistrements avant de supprimer.' : '';
}

function renderTable() {
  const key = appData.crud.entityKey;
  const config = ENTITY_CONFIGS[key];
  const processed = getFilteredRecords();
  const paged = paginateRecords(processed, appData.crud.page, appData.crud.pageSize);
  appData.crud.page = paged.currentPage;

  // En-tête avec indicateur de tri
  const thead = document.getElementById('crud-thead');
  let headerHtml = '<tr>';
  for (let i = 0; i < config.columns.length; i++) {
    const col = config.columns[i];
    let arrow = '';
    if (appData.crud.sort.field === col.key) {
      arrow = appData.crud.sort.direction === 'asc' ? ' ▲' : ' ▼';
    }
    headerHtml += '<th data-sort="' + escapeHtml(col.key) + '">' + escapeHtml(col.label) + arrow + '</th>';
  }
  headerHtml += '<th>Actions</th></tr>';
  thead.innerHTML = headerHtml;

  // Lignes du tableau
  const tbody = document.getElementById('crud-tbody');
  if (paged.items.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="' + (config.columns.length + 1) +
      '" style="text-align:center; color:#5b6777; padding:24px;">Aucun enregistrement trouvé.</td></tr>';
  } else {
    let rowsHtml = '';
    for (let i = 0; i < paged.items.length; i++) {
      const item = paged.items[i];
      rowsHtml += '<tr>';

      for (let j = 0; j < config.columns.length; j++) {
        const col = config.columns[j];
        const raw = getColumnValue(key, item, col);
        if (col.type === 'badge') {
          rowsHtml += '<td><span class="' + getBadgeClass(raw) + '">' + escapeHtml(raw || '') + '</span></td>';
        } else {
          const val = col.format ? col.format(raw) : raw;
          rowsHtml += '<td>' + escapeHtml(val) + '</td>';
        }
      }

      rowsHtml +=
        '<td><div class="action-btns">' +
        '<button type="button" class="icon-btn" title="Voir détails" data-action="view" data-id="' + escapeHtml(item.id) + '">' +
        '<i class="fa-solid fa-eye"></i></button>' +
        '<button type="button" class="icon-btn" title="Modifier" data-action="edit" data-id="' + escapeHtml(item.id) + '"' +
        (isAdmin() ? '' : ' disabled') + '>' +
        '<i class="fa-solid fa-pen"></i></button>' +
        '<button type="button" class="icon-btn" title="Supprimer" data-action="delete" data-id="' + escapeHtml(item.id) + '"' +
        (isAdmin() ? '' : ' disabled') + '>' +
        '<i class="fa-solid fa-trash"></i></button>' +
        '</div></td></tr>';
    }
    tbody.innerHTML = rowsHtml;
  }

  // Pagination
  const startLabel = paged.totalItems === 0 ? 0 : paged.startIndex + 1;
  document.getElementById('pagination-info').textContent =
    'Affichage ' + startLabel + '–' + paged.endIndex + ' sur ' + paged.totalItems;
  document.getElementById('page-indicator').textContent =
    'Page ' + paged.currentPage + ' / ' + paged.totalPages;
  document.getElementById('prev-page-btn').disabled = paged.currentPage <= 1;
  document.getElementById('next-page-btn').disabled = paged.currentPage >= paged.totalPages;
}

function openFormModal(item) {
  const key = appData.crud.entityKey;
  const config = ENTITY_CONFIGS[key];
  appData.editingId = item ? item.id : null;

  document.getElementById('form-modal-title').textContent = item
    ? 'Modifier - ' + config.title
    : 'Ajouter - ' + config.title;

  const container = document.getElementById('entity-form-fields');
  let html = '';
  const formValues = {};

  for (let i = 0; i < config.fields.length; i++) {
    const field = config.fields[i];
    let value = '';
    if (item && item[field.name] !== undefined && item[field.name] !== null) {
      value = item[field.name];
    } else if (field.type === 'number' && field.min !== undefined) {
      value = field.min;
    } else if (field.type === 'select' && field.options.length) {
      value = field.options[0];
    }
    formValues[field.name] = String(value);

    html += '<div class="form-group">';
    html += '<label for="field-' + escapeHtml(field.name) + '">' + escapeHtml(field.label) + '</label>';

    if (field.type === 'reference') {
      const options = getReferenceOptions(field, appData.data, formValues, appData.editingId);
      html += '<select id="field-' + escapeHtml(field.name) + '" name="' + escapeHtml(field.name) + '"' +
        (field.required ? ' required' : '') + '>';
      html += '<option value="">Sélectionner...</option>';
      for (let j = 0; j < options.length; j++) {
        const selected = String(value) === options[j].value ? ' selected' : '';
        html += '<option value="' + escapeHtml(options[j].value) + '"' + selected + '>' +
          escapeHtml(options[j].label) + '</option>';
      }
      html += '</select>';
    } else if (field.type === 'select') {
      html += '<select id="field-' + escapeHtml(field.name) + '" name="' + escapeHtml(field.name) + '"' +
        (field.required ? ' required' : '') + '>';
      for (let j = 0; j < field.options.length; j++) {
        const opt = field.options[j];
        const selected = String(value) === opt ? ' selected' : '';
        html += '<option value="' + escapeHtml(opt) + '"' + selected + '>' + escapeHtml(opt) + '</option>';
      }
      html += '</select>';
    } else {
      const safeVal = escapeHtml(value);
      const minAttr = field.min !== undefined ? ' min="' + field.min + '"' : '';
      const maxAttr = field.max !== undefined ? ' max="' + field.max + '"' : '';
      const stepAttr = field.type === 'number' ? ' step="1"' : '';
      html += '<input type="' + escapeHtml(field.type) + '" id="field-' + escapeHtml(field.name) + '" name="' + escapeHtml(field.name) +
        '" value="' + safeVal + '" placeholder="' + escapeHtml(field.placeholder || '') + '"' +
        minAttr + maxAttr + stepAttr + (field.required ? ' required' : '') + ' />';
    }

    html += '<small class="field-error" id="err-' + escapeHtml(field.name) + '"></small>';
    html += '</div>';
  }

  container.innerHTML = html;
  config.fields.filter(function (field) {
    return field.type === 'reference' && field.formField;
  }).forEach(function (field) {
    const controller = document.getElementById('field-' + field.formField);
    const select = document.getElementById('field-' + field.name);
    controller.addEventListener('change', function () {
      const values = {};
      config.fields.forEach(function (formField) {
        const input = document.getElementById('field-' + formField.name);
        values[formField.name] = input ? input.value : '';
      });
      renderReferenceOptions(select, field, values);
    });
  });
  document.getElementById('form-modal').classList.remove('hidden');
}

function closeFormModal() {
  document.getElementById('form-modal').classList.add('hidden');
  appData.editingId = null;
}

function openDetailModal(item) {
  const key = appData.crud.entityKey;
  const config = ENTITY_CONFIGS[key];
  document.getElementById('detail-modal-title').textContent = 'Détails (' + item.id + ')';

  let html = '<div class="detail-item"><span>Identifiant</span><strong>' + escapeHtml(item.id) + '</strong></div>';
  for (let i = 0; i < config.columns.length; i++) {
    const col = config.columns[i];
    const raw = getColumnValue(key, item, col);
    const val = col.format ? col.format(raw) : (raw || '-');
    html += '<div class="detail-item"><span>' + escapeHtml(col.label) + '</span><strong>' + escapeHtml(val) + '</strong></div>';
  }

  document.getElementById('detail-modal-body').innerHTML = html;
  document.getElementById('detail-modal').classList.remove('hidden');
}

function closeDetailModal() {
  document.getElementById('detail-modal').classList.add('hidden');
}

function openDeleteModal(item) {
  appData.deletingId = item.id;
  document.getElementById('delete-confirm-text').textContent =
    'Voulez-vous vraiment supprimer "' + item.id + '" ?';
  document.getElementById('delete-modal').classList.remove('hidden');
}

function closeDeleteModal() {
  document.getElementById('delete-modal').classList.add('hidden');
  appData.deletingId = null;
}

function bindEvents() {
  // Connexion
  document.getElementById('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const emailInput = document.getElementById('login-email');
    const passInput = document.getElementById('login-password');
    const emailErr = document.getElementById('email-error');
    const passErr = document.getElementById('password-error');
    const alertBox = document.getElementById('login-alert');

    emailErr.textContent = '';
    passErr.textContent = '';
    emailInput.classList.remove('input-invalid');
    passInput.classList.remove('input-invalid');
    alertBox.classList.add('hidden');

    let valid = true;
    if (!isValidEmail(emailInput.value)) {
      emailErr.textContent = 'Adresse e-mail obligatoire et valide.';
      emailInput.classList.add('input-invalid');
      valid = false;
    }
    if (passInput.value.trim() === '') {
      passErr.textContent = 'Mot de passe obligatoire.';
      passInput.classList.add('input-invalid');
      valid = false;
    }
    if (!valid) return;

    const result = authenticateUser(emailInput.value, passInput.value);
    if (!result.ok) {
      alertBox.textContent = result.message;
      alertBox.classList.remove('hidden');
      return;
    }

    updateAuthView();
    navigateTo(appData.currentRoute);
  });

  // Déconnexion
  document.getElementById('logout-btn').addEventListener('click', function () {
    logoutUser();
    closeFormModal();
    closeDetailModal();
    closeDeleteModal();
    updateAuthView();
  });

  // Navigation menu latéral
  const navButtons = document.querySelectorAll('.nav-link');
  for (let i = 0; i < navButtons.length; i++) {
    navButtons[i].addEventListener('click', function () {
      navigateTo(this.dataset.route);
    });
  }

  document.getElementById('toggle-sidebar-btn').addEventListener('click', function () {
    const isOpen = document.getElementById('sidebar').classList.contains('open');
    setSidebarOpen(!isOpen);
  });
  document.getElementById('close-sidebar-btn').addEventListener('click', function () { setSidebarOpen(false); });
  document.getElementById('sidebar-backdrop').addEventListener('click', function () { setSidebarOpen(false); });

  // Recherche, filtres et pagination
  document.getElementById('crud-search').addEventListener('input', function (e) {
    appData.crud.search = e.target.value;
    appData.crud.page = 1;
    renderTable();
  });

  const filterIds = ['crud-filter-1', 'crud-filter-2'];
  filterIds.forEach(function (selectId, index) {
    document.getElementById(selectId).addEventListener('change', function (e) {
      const config = ENTITY_CONFIGS[appData.crud.entityKey];
      const filterCfg = config.filters[index];
      if (filterCfg) {
        appData.crud.filters[filterCfg.field] = e.target.value;
        appData.crud.page = 1;
        renderTable();
      }
    });
  });

  document.getElementById('crud-page-size').addEventListener('change', function (e) {
    appData.crud.pageSize = Number(e.target.value) || 10;
    appData.crud.page = 1;
    renderTable();
  });

  document.getElementById('crud-thead').addEventListener('click', function (e) {
    const th = e.target.closest('th[data-sort]');
    if (!th) return;
    const field = th.dataset.sort;
    if (appData.crud.sort.field === field) {
      appData.crud.sort.direction = appData.crud.sort.direction === 'asc' ? 'desc' : 'asc';
    } else {
      appData.crud.sort = { field: field, direction: 'asc' };
    }
    renderTable();
  });

  document.getElementById('prev-page-btn').addEventListener('click', function () {
    appData.crud.page = Math.max(1, appData.crud.page - 1);
    renderTable();
  });
  document.getElementById('next-page-btn').addEventListener('click', function () {
    appData.crud.page += 1;
    renderTable();
  });

  // Actions sur une ligne (détails, modifier, supprimer)
  document.getElementById('crud-tbody').addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if ((action === 'edit' || action === 'delete') && !requireAdmin()) return;
    const id = btn.dataset.id;
    const list = appData.data[appData.crud.entityKey] || [];

    let item = null;
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        item = list[i];
        break;
      }
    }
    if (!item) return;

    if (action === 'view') openDetailModal(item);
    if (action === 'edit') openFormModal(item);
    if (action === 'delete') {
      const blocked = getDeleteBlockMessage(appData.crud.entityKey, item);
      if (blocked) {
        showAppAlert(blocked, false);
        return;
      }
      openDeleteModal(item);
    }
  });

  // Ajout et export CSV
  document.getElementById('open-create-btn').addEventListener('click', function () {
    if (!requireAdmin()) return;
    openFormModal(null);
  });
  document.getElementById('export-csv-btn').addEventListener('click', function () {
    const config = ENTITY_CONFIGS[appData.crud.entityKey];
    exportRecordsToCsv(getFilteredRecords(), config);
  });

  // Validation et sauvegarde du formulaire
  document.getElementById('entity-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!requireAdmin()) return;
    const key = appData.crud.entityKey;
    const config = ENTITY_CONFIGS[key];
    const formData = {};

    for (let i = 0; i < config.fields.length; i++) {
      const field = config.fields[i];
      const el = document.getElementById('field-' + field.name);
      const errEl = document.getElementById('err-' + field.name);
      el.classList.remove('input-invalid');
      if (errEl) errEl.textContent = '';

      const val = el.value.trim();
      if (field.type === 'number') {
        formData[field.name] = val === '' ? '' : Number(val);
      } else {
        formData[field.name] = val;
      }
    }

    const list = appData.data[key];
    const validation = validateEntityForm(config, formData, list, appData.editingId, appData.data);
    if (!validation.isValid) {
      const fieldNames = Object.keys(validation.errors);
      for (let i = 0; i < fieldNames.length; i++) {
        const name = fieldNames[i];
        const el = document.getElementById('field-' + name);
        const errEl = document.getElementById('err-' + name);
        if (el) el.classList.add('input-invalid');
        if (errEl) errEl.textContent = validation.errors[name];
      }
      return;
    }

    const updatedList = list.slice();
    if (appData.editingId) {
      for (let i = 0; i < updatedList.length; i++) {
        if (updatedList[i].id === appData.editingId) {
          updatedList[i] = Object.assign({}, updatedList[i], formData);
          break;
        }
      }
    } else {
      const newRecord = Object.assign({ id: generateNextId(updatedList, config.idPrefix) }, formData);
      updatedList.unshift(newRecord);
    }

    const nextData = Object.assign({}, appData.data, { [key]: updatedList });
    if (!persistData(nextData)) return;
    closeFormModal();
    renderTable();
    renderDashboard(appData.data);
  });

  // Fermeture des modales
  document.getElementById('close-form-modal').addEventListener('click', closeFormModal);
  document.getElementById('cancel-form-btn').addEventListener('click', closeFormModal);
  document.getElementById('close-detail-modal').addEventListener('click', closeDetailModal);
  document.getElementById('close-detail-btn').addEventListener('click', closeDetailModal);
  document.getElementById('close-delete-modal').addEventListener('click', closeDeleteModal);
  document.getElementById('cancel-delete-btn').addEventListener('click', closeDeleteModal);

  document.getElementById('reset-demo-btn').addEventListener('click', async function () {
    if (!requireAdmin()) return;
    if (!window.confirm('Réinitialiser toutes les données de démonstration ? Cette action est irréversible.')) return;
    try {
      appData.data = await resetInitialData();
      document.getElementById('app-alert').classList.add('hidden');
      navigateTo(appData.currentRoute);
      showAppAlert('Les données de démonstration ont été réinitialisées.', true);
    } catch (error) {
      showAppAlert('Impossible de réinitialiser les données : ' + error.message, false);
    }
  });

  document.getElementById('confirm-delete-btn').addEventListener('click', function () {
    if (!requireAdmin()) return;
    if (!appData.deletingId) return;
    const key = appData.crud.entityKey;
    const list = appData.data[key] || [];
    const updated = list.filter(function (item) { return item.id !== appData.deletingId; });
    const nextData = Object.assign({}, appData.data, { [key]: updated });
    if (!persistData(nextData)) return;
    closeDeleteModal();
    renderTable();
    renderDashboard(appData.data);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeFormModal();
      closeDetailModal();
      closeDeleteModal();
      setSidebarOpen(false);
    }
  });
}

async function init() {
  bindEvents();
  try {
    appData.data = await loadInitialData();
    if (updateAuthView()) {
      navigateTo('dashboard');
    }
  } catch (error) {
    const alertBox = document.getElementById('login-alert');
    alertBox.textContent = 'Erreur au chargement des données : ' + error.message;
    alertBox.classList.remove('hidden');
    document.querySelector('#login-form button[type="submit"]').disabled = true;
  }
}

document.addEventListener('DOMContentLoaded', init);
