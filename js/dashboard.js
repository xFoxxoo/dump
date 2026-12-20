const chartInstances = {};
const FLIGHT_STATUSES = ["À l'heure", 'Embarquement', 'Retardé', 'Décollé'];
const AIRPORTS = ['CMN', 'RAK', 'AGA'];
const CHART_COLORS = ['#1e7e4f', '#0b5394', '#d97706', '#0e7490'];

function createChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return;

  if (chartInstances[canvasId]) chartInstances[canvasId].destroy();
  chartInstances[canvasId] = new Chart(canvas.getContext('2d'), config);
}

function countByStatus(records, status) {
  return records.filter(function (record) {
    return record.status === status;
  }).length;
}

function safeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function getAirports(flights, gates) {
  const airports = new Set(AIRPORTS);
  flights.concat(gates).forEach(function (record) {
    if (record.airport) airports.add(record.airport);
  });
  return Array.from(airports).sort();
}

function getGateStatus(gate, flights) {
  if (gate.status === 'Maintenance') return 'Maintenance';
  return flights.some(function (flight) {
    return flight.gateId === gate.id && flight.status !== 'Décollé';
  }) ? 'Occupée' : 'Disponible';
}

function buildDashboardCharts(flights, gates, incidents) {
  const airports = getAirports(flights, gates);

  createChart('chart-flight-status', {
    type: 'doughnut',
    data: {
      labels: FLIGHT_STATUSES,
      datasets: [{
        data: FLIGHT_STATUSES.map(function (status) { return countByStatus(flights, status); }),
        backgroundColor: CHART_COLORS,
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } }
    }
  });

  createChart('chart-flights-airport', {
    type: 'bar',
    data: {
      labels: airports,
      datasets: FLIGHT_STATUSES.map(function (status, index) {
        return {
          label: status,
          data: airports.map(function (airport) {
            return flights.filter(function (flight) {
              return flight.airport === airport && flight.status === status;
            }).length;
          }),
          backgroundColor: CHART_COLORS[index]
        };
      })
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true },
        y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
      }
    }
  });

  const delayBuckets = [
    { label: '0 min', matches: function (delay) { return delay === 0; } },
    { label: '1–15 min', matches: function (delay) { return delay > 0 && delay <= 15; } },
    { label: '16–30 min', matches: function (delay) { return delay > 15 && delay <= 30; } },
    { label: '31+ min', matches: function (delay) { return delay > 30; } }
  ];
  createChart('chart-delay-buckets', {
    type: 'bar',
    data: {
      labels: delayBuckets.map(function (bucket) { return bucket.label; }),
      datasets: [{
        label: 'Nombre de vols',
        data: delayBuckets.map(function (bucket) {
          return flights.filter(function (flight) {
            return bucket.matches(Math.max(0, safeNumber(flight.delayMin)));
          }).length;
        }),
        backgroundColor: '#d97706'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      plugins: { legend: { display: false } }
    }
  });

  const causes = Array.from(new Set(incidents.map(function (incident) {
    return incident.cause;
  }).filter(Boolean))).sort();
  const causeLabels = causes.length ? causes : ['Aucun incident'];
  createChart('chart-incident-causes', {
    type: 'doughnut',
    data: {
      labels: causeLabels,
      datasets: [{
        data: causeLabels.map(function (cause) {
          return incidents.filter(function (incident) { return incident.cause === cause; }).length;
        }),
        backgroundColor: ['#0b5394', '#d97706', '#b42318', '#0e7490'],
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } }
    }
  });

  const flightsById = new Map(flights.map(function (flight) { return [flight.id, flight]; }));
  const incidentStatuses = ['Ouvert', 'Résolu'];
  createChart('chart-incident-status', {
    type: 'bar',
    data: {
      labels: airports,
      datasets: incidentStatuses.map(function (status, index) {
        return {
          label: status,
          data: airports.map(function (airport) {
            return incidents.filter(function (incident) {
              const flight = flightsById.get(incident.flightId);
              return incident.status === status && flight && flight.airport === airport;
            }).length;
          }),
          backgroundColor: index === 0 ? '#d97706' : '#1e7e4f'
        };
      })
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true },
        y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
      }
    }
  });

  const gateStatuses = ['Occupée', 'Disponible', 'Maintenance'];
  const gateColors = ['#0b5394', '#1e7e4f', '#b42318'];
  createChart('chart-gate-status', {
    type: 'bar',
    data: {
      labels: airports,
      datasets: gateStatuses.map(function (status, index) {
        return {
          label: status,
          data: airports.map(function (airport) {
            return gates.filter(function (gate) {
              return gate.airport === airport && getGateStatus(gate, flights) === status;
            }).length;
          }),
          backgroundColor: gateColors[index]
        };
      })
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true },
        y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
      }
    }
  });
}

export function renderDashboard(data) {
  const flights = Array.isArray(data.flights) ? data.flights : [];
  const gates = Array.isArray(data.gates) ? data.gates : [];
  const incidents = Array.isArray(data.incidents) ? data.incidents : [];
  const pendingFlights = flights.filter(function (flight) {
    return flight.status !== 'Décollé';
  });
  const delayedFlights = flights.filter(function (flight) {
    return flight.status === 'Retardé';
  });
  const totalDelay = delayedFlights.reduce(function (total, flight) {
    return total + Math.max(0, safeNumber(flight.delayMin));
  }, 0);
  const availableGates = gates.filter(function (gate) {
    return gate.status === 'Disponible' && getGateStatus(gate, flights) === 'Disponible';
  });

  document.getElementById('kpi-pending-flights').textContent = pendingFlights.length;
  document.getElementById('kpi-delayed-flights').textContent = delayedFlights.length;
  document.getElementById('kpi-delay-average').textContent = delayedFlights.length
    ? 'Moyenne parmi les vols en retard : ' + Math.round(totalDelay / delayedFlights.length) + ' min.'
    : 'Aucun vol en retard.';
  document.getElementById('kpi-open-incidents').textContent = countByStatus(incidents, 'Ouvert');
  document.getElementById('kpi-available-gates').textContent = availableGates.length;

  buildDashboardCharts(flights, gates, incidents);
}
