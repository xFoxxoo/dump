const charts = {};
const FLIGHT_STATUSES = ["À l'heure", 'Embarquement', 'Retardé', 'Décollé'];
const INCIDENT_CAUSES = ['Météo', 'Technique', 'Sûreté', 'Rotation'];
function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function withOpacity(hexColor, opacity) {
  const red = parseInt(hexColor.slice(1, 3), 16);
  const green = parseInt(hexColor.slice(3, 5), 16);
  const blue = parseInt(hexColor.slice(5, 7), 16);
  return 'rgba(' + red + ', ' + green + ', ' + blue + ', ' + opacity + ')';
}

function getThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    green: styles.getPropertyValue('--green').trim(),
    primary: styles.getPropertyValue('--primary').trim(),
    secondary: styles.getPropertyValue('--palette-mid-blue').trim(),
    orange: styles.getPropertyValue('--orange').trim(),
    red: styles.getPropertyValue('--red').trim(),
    gray: styles.getPropertyValue('--text-muted').trim(),
    statusBlue: styles.getPropertyValue('--status-blue').trim(),
    text: styles.getPropertyValue('--text').trim(),
    border: styles.getPropertyValue('--border').trim()
  };
}

function airportLabel(airport) {
  return airport.iata + ' · ' + airport.city;
}

function isGateOccupied(gate, flights) {
  return gate.status !== 'Maintenance' && flights.some(function (flight) {
    return flight.gateId === gate.id && flight.status !== 'Décollé';
  });
}

function upsertChart(id, config) {
  const canvas = document.getElementById(id);
  if (!canvas || typeof Chart === 'undefined') return;
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart(canvas.getContext('2d'), config);
}

function chartOptions(indexAxis) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: indexAxis || 'x',
    plugins: { legend: { position: 'bottom' } },
    scales: {
      x: { beginAtZero: true },
      y: { beginAtZero: true }
    }
  };
}

function renderCharts(data, airports, flights, incidents, gates) {
  const colors = getThemeColors();
  if (typeof Chart !== 'undefined') {
    Chart.defaults.color = colors.text;
    Chart.defaults.borderColor = colors.border;
    Chart.defaults.font.family = 'Arial, Helvetica, sans-serif';
  }

  const airlineStats = new Map();
  flights.forEach(function (flight) {
    const stats = airlineStats.get(flight.airlineId) || { total: 0, onTime: 0 };
    stats.total++;
    if (number(flight.delayMin) < 15) stats.onTime++;
    airlineStats.set(flight.airlineId, stats);
  });
  const airlines = data.airlines.map(function (airline) {
    const stats = airlineStats.get(airline.id);
    return stats ? {
      label: airline.iata + ' · ' + airline.name,
      otp: Math.round(stats.onTime * 100 / stats.total)
    } : null;
  }).filter(Boolean).sort(function (a, b) { return b.otp - a.otp; });

  upsertChart('chart-airline-otp', {
    type: 'bar',
    data: {
      labels: airlines.map(function (item) { return item.label; }),
      datasets: [{
        label: 'Vols ponctuels (%)',
        data: airlines.map(function (item) { return item.otp; }),
        backgroundColor: colors.primary
      }]
    },
    options: Object.assign(chartOptions('y'), {
      indexAxis: 'y',
      scales: { x: { beginAtZero: true, max: 100, ticks: { callback: function (v) { return v + '%'; } } } },
      plugins: { legend: { display: false } }
    })
  });

  upsertChart('chart-incident-causes', {
    type: 'radar',
    data: {
      labels: INCIDENT_CAUSES,
      datasets: [{
        label: 'Incidents',
        data: INCIDENT_CAUSES.map(function (cause) {
          return incidents.filter(function (incident) { return incident.cause === cause; }).length;
        }),
        backgroundColor: withOpacity(colors.primary, 0.2),
        borderColor: colors.primary,
        pointBackgroundColor: colors.primary
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { r: { beginAtZero: true, ticks: { precision: 0 } } },
      plugins: { legend: { position: 'bottom' } }
    }
  });

  const topFlights = flights.filter(function (flight) { return number(flight.delayMin) > 0; })
    .sort(function (a, b) { return number(b.delayMin) - number(a.delayMin); }).slice(0, 5);
  upsertChart('chart-top-delays', {
    type: 'bar',
    data: {
      labels: topFlights.map(function (flight) { return flight.flightCode; }),
      datasets: [{
        label: 'Retard (minutes)',
        data: topFlights.map(function (flight) { return number(flight.delayMin); }),
        backgroundColor: colors.orange,
        borderColor: colors.orange
      }]
    },
    options: Object.assign(chartOptions('y'), {
      indexAxis: 'y',
      scales: { x: { beginAtZero: true, title: { display: true, text: 'Minutes' } } },
      plugins: { legend: { display: false } }
    })
  });

  const gateStates = ['Disponible', 'Occupée', 'Maintenance'];
  const gateColors = [colors.green, colors.orange, colors.gray];
  upsertChart('chart-gates-airport', {
    type: 'bar',
    data: {
      labels: airports.map(airportLabel),
      datasets: gateStates.map(function (status, index) {
        return {
          label: status,
          data: airports.map(function (airport) {
            return gates.filter(function (gate) {
              if (gate.airportId !== airport.id) return false;
              const actual = gate.status === 'Maintenance'
                ? 'Maintenance'
                : (isGateOccupied(gate, flights) ? 'Occupée' : 'Disponible');
              return actual === status;
            }).length;
          }),
          backgroundColor: gateColors[index],
          borderColor: gateColors[index],
          borderWidth: 1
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

  upsertChart('chart-flight-status', {
    type: 'doughnut',
    data: {
      labels: FLIGHT_STATUSES,
      datasets: [{
        data: FLIGHT_STATUSES.map(function (status) {
          return flights.filter(function (flight) { return flight.status === status; }).length;
        }),
        backgroundColor: [colors.green, colors.statusBlue, colors.orange, colors.gray],
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
  });

  const airportDelay = airports.map(function (airport) {
    const localFlights = flights.filter(function (flight) { return flight.airportId === airport.id; });
    const average = localFlights.length
      ? localFlights.reduce(function (sum, flight) { return sum + number(flight.delayMin); }, 0) / localFlights.length
      : 0;
    return Math.round(average * 10) / 10;
  });
  upsertChart('chart-delay-airport', {
    type: 'bar',
    data: {
      labels: airports.map(airportLabel),
      datasets: [
        { type: 'bar', label: 'Retard moyen (min)', data: airportDelay, backgroundColor: colors.primary, borderColor: colors.primary, borderWidth: 1 },
        { type: 'line', label: 'Cible OTP (15 min)', data: airports.map(function () { return 15; }), borderColor: colors.red, borderDash: [6, 4], borderWidth: 2, pointRadius: 0 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, title: { display: true, text: 'Minutes' } } }
    }
  });
}

export function renderDashboard(data, selectedAirportId) {
  const filter = document.getElementById('dashboard-airport-filter');
  if (filter) {
    const previous = selectedAirportId || filter.value || 'ALL';
    filter.innerHTML = '<option value="ALL">Tous les aéroports</option>';
    data.airports.forEach(function (airport) {
      const option = document.createElement('option');
      option.value = airport.id;
      option.textContent = airport.iata + ' · ' + airport.name;
      filter.appendChild(option);
    });
    filter.value = data.airports.some(function (airport) { return airport.id === previous; }) ? previous : 'ALL';
  }
  const selected = filter ? filter.value : (selectedAirportId || 'ALL');
  const airports = data.airports.filter(function (airport) {
    return selected === 'ALL' || airport.id === selected;
  });
  const airportIds = new Set(airports.map(function (airport) { return airport.id; }));
  const flights = data.flights.filter(function (flight) { return airportIds.has(flight.airportId); });
  const flightIds = new Set(flights.map(function (flight) { return flight.id; }));
  const incidents = data.incidents.filter(function (incident) { return flightIds.has(incident.flightId); });
  const gates = data.gates.filter(function (gate) { return airportIds.has(gate.airportId); });
  const activeFlights = flights.filter(function (flight) { return flight.status !== 'Décollé'; });
  const punctualFlights = flights.filter(function (flight) { return number(flight.delayMin) < 15; }).length;
  const occupiedGates = gates.filter(function (gate) { return isGateOccupied(gate, flights); }).length;
  const operationalGates = gates.filter(function (gate) { return gate.status !== 'Maintenance'; }).length;

  document.getElementById('kpi-active-flights').textContent = activeFlights.length;
  document.getElementById('kpi-otp').textContent = flights.length
    ? Math.round(punctualFlights * 100 / flights.length) + '%'
    : '0%';
  document.getElementById('kpi-gate-occupancy').textContent = operationalGates
    ? Math.round(occupiedGates * 100 / operationalGates) + '%'
    : '0%';
  document.getElementById('kpi-open-incidents').textContent = incidents.filter(function (incident) {
    return incident.status === 'Ouvert';
  }).length;

  renderCharts(data, airports, flights, incidents, gates);
}
