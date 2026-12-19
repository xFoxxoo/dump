const chartInstances = {};

// Palette simple aux couleurs corporate ONDA
const BLUE = '#0b5394';
const GREEN = '#1e7e4f';
const ORANGE = '#d97706';
const RED = '#c0392b';
const TEAL = '#0e7490';
const SLATE = '#5b6777';
const GRID = '#e5e9f0';

function createChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return;

  if (chartInstances[canvasId]) {
    chartInstances[canvasId].destroy();
  }
  chartInstances[canvasId] = new Chart(canvas.getContext('2d'), config);
}

function countByField(list, field, value) {
  let count = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] && list[i][field] === value) {
      count++;
    }
  }
  return count;
}

function safeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function renderDashboard(data) {
  const source = data && typeof data === 'object' ? data : {};
  const flights = Array.isArray(source.flights) ? source.flights.filter(Boolean) : [];
  const gates = Array.isArray(source.gates) ? source.gates.filter(Boolean) : [];
  const incidents = Array.isArray(source.incidents) ? source.incidents.filter(Boolean) : [];

  // KPI 1 : nombre de vols
  const totalFlights = flights.length;
  let activeFlights = 0;
  let totalDelay = 0;
  for (let i = 0; i < flights.length; i++) {
    if (flights[i].status !== 'Décollé') {
      activeFlights++;
    }
    totalDelay += safeNumber(flights[i].delayMin);
  }

  // KPI 2 : occupation des portes
  const totalGates = gates.length;
  const occupiedGates = countByField(gates, 'status', 'Occupée');
  const gatePercent = totalGates > 0 ? Math.round((occupiedGates / totalGates) * 100) : 0;

  // KPI 3 : incidents ouverts et retard moyen
  const openIncidents = countByField(incidents, 'status', 'Ouvert');
  const avgDelay = totalFlights > 0 ? Math.round(totalDelay / totalFlights) : 0;

  document.getElementById('kpi-total-flights').textContent = totalFlights;
  document.getElementById('kpi-active-flights').textContent = activeFlights + ' actifs';

  document.getElementById('kpi-gate-occupancy').textContent = gatePercent + '%';
  const gateBadge = document.getElementById('kpi-gate-badge');
  gateBadge.textContent = occupiedGates + ' / ' + totalGates + ' portes occupées';
  gateBadge.className = gatePercent >= 85 ? 'badge red' : 'badge blue';

  document.getElementById('kpi-incidents').textContent = openIncidents;
  document.getElementById('kpi-delay-avg').textContent = avgDelay + ' min moy.';

  // Graphique 1 : vols par statut (Donut)
  const statuses = ["À l'heure", 'Embarquement', 'Retardé', 'Décollé'];
  const statusCounts = statuses.map(function (st) {
    return countByField(flights, 'status', st);
  });

  createChart('chart-1', {
    type: 'doughnut',
    data: {
      labels: statuses,
      datasets: [{
        data: statusCounts,
        backgroundColor: [GREEN, BLUE, ORANGE, TEAL],
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: SLATE, boxWidth: 12 } }
      }
    }
  });

  // Graphique 2 : vols et portes par aéroport (Barres)
  const airports = ['CMN', 'RAK', 'AGA'];
  createChart('chart-2', {
    type: 'bar',
    data: {
      labels: airports,
      datasets: [
        {
          label: 'Vols',
          data: airports.map(function (ap) { return countByField(flights, 'airport', ap); }),
          backgroundColor: BLUE
        },
        {
          label: 'Portes',
          data: airports.map(function (ap) { return countByField(gates, 'airport', ap); }),
          backgroundColor: TEAL
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: SLATE }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: SLATE, stepSize: 1 }, grid: { color: GRID } }
      }
    }
  });

  // Graphique 3 : retards par vol (Ligne)
  createChart('chart-3', {
    type: 'line',
    data: {
      labels: flights.map(function (f) { return String(f.flightCode || ''); }),
      datasets: [{
        label: 'Retard (min)',
        data: flights.map(function (f) { return safeNumber(f.delayMin); }),
        borderColor: BLUE,
        backgroundColor: 'rgba(11, 83, 148, 0.12)',
        tension: 0.3,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: SLATE }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: SLATE }, grid: { color: GRID } }
      }
    }
  });

  // Graphique 4 : causes des incidents (Camembert)
  const causes = ['Météo', 'Technique', 'Sûreté', 'Rotation'];
  createChart('chart-4', {
    type: 'pie',
    data: {
      labels: causes,
      datasets: [{
        data: causes.map(function (c) { return countByField(incidents, 'cause', c); }),
        backgroundColor: [TEAL, ORANGE, RED, BLUE],
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: SLATE, boxWidth: 12 } }
      }
    }
  });

  // Graphique 5 : capacité sièges vs retard (Dispersion)
  createChart('chart-5', {
    type: 'scatter',
    data: {
      datasets: [{
        label: 'Vols',
        data: flights.map(function (f) {
          return { x: safeNumber(f.seats), y: safeNumber(f.delayMin) };
        }),
        backgroundColor: GREEN,
        pointRadius: 5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          title: { display: true, text: 'Sièges', color: SLATE },
          ticks: { color: SLATE },
          grid: { color: GRID }
        },
        y: {
          beginAtZero: true,
          title: { display: true, text: 'Retard (min)', color: SLATE },
          ticks: { color: SLATE },
          grid: { color: GRID }
        }
      }
    }
  });

  // Graphique 6 : répartition des durées de retard (Histogramme)
  const tranches = ['0 min', '1–15 min', '16–30 min', '31+ min'];
  const valeurs = [0, 0, 0, 0];
  for (let i = 0; i < flights.length; i++) {
    const d = Math.max(0, safeNumber(flights[i].delayMin));
    if (d === 0) valeurs[0]++;
    else if (d <= 15) valeurs[1]++;
    else if (d <= 30) valeurs[2]++;
    else valeurs[3]++;
  }

  createChart('chart-6', {
    type: 'bar',
    data: {
      labels: tranches,
      datasets: [{
        label: 'Nombre de vols',
        data: valeurs,
        backgroundColor: ORANGE
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: SLATE }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: SLATE, stepSize: 1 }, grid: { color: GRID } }
      }
    }
  });
}
