let trendChart, ecoBarChart;
const accent = "#34d97a", blue = "#4fa8e8", orange = "#f5a623", track = "#1d2a24";

function initCharts() {
  trendChart = new Chart(document.getElementById('trendChart'), {
    type: 'bar',
    data: { labels: [], datasets: [{ data: [], backgroundColor: accent, borderRadius: 6 }] },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        y: { grid: { color: track }, ticks: { color: '#7c9388' } },
        x: { grid: { display: false }, ticks: { color: '#7c9388' } }
      }
    }
  });
  ecoBarChart = new Chart(document.getElementById('ecoBarChart'), {
    type: 'bar',
    data: {
      labels: ['Air Quality', 'Energy Efficiency', 'CO₂ Reduction', 'Sustainability'],
      datasets: [{ data: [0, 0, 0, 0], backgroundColor: [accent, blue, orange, accent], borderRadius: 6 }]
    },
    options: {
      indexAxis: 'y',
      plugins: { legend: { display: false } },
      scales: {
        x: { min: 0, max: 100, grid: { color: track }, ticks: { color: '#7c9388' } },
        y: { grid: { display: false }, ticks: { color: '#7c9388' } }
      }
    }
  });
}

function changeStr(curr, delta, unit) {
  const arrow = delta <= 0 ? '↓' : '↑';
  return `${arrow} ${Math.abs(delta)}${unit}`;
}

async function loadAnalytics() {
  try {
    const [ecoScore, overview, history, live] = await Promise.all([
      fetchJSON('/api/eco-score'),
      fetchJSON('/api/co2-overview'),
      fetchJSON('/api/history/7days'),
      fetchJSON('/api/live'),
    ]);

    setText('last-updated', 'Just Now');
    setText('kpi-eco', ecoScore.overall);
    setText('kpi-eff', overview.system_efficiency_pct);
    setText('kpi-net', overview.net_co2_reduction_kg + ' kg');

    trendChart.data.labels = history.map(x => x.date);
    trendChart.data.datasets[0].data = history.map(x => x.co2_ppm);
    trendChart.update();

    ecoBarChart.data.datasets[0].data = [
      ecoScore.air_quality, ecoScore.energy_efficiency, ecoScore.co2_reduction, ecoScore.sustainability
    ];
    ecoBarChart.update();

    document.getElementById('metrics-table').innerHTML = `
      <tr><td>☁️ CO₂ Level</td><td>${live.co2_ppm} ppm</td><td>${changeStr(live.co2_ppm, live.co2_change_pct, '%')}</td></tr>
      <tr><td>🌡️ Temperature</td><td>${live.temperature_c} °C</td><td>${changeStr(live.temperature_c, live.temperature_change_c, '°C')}</td></tr>
      <tr><td>💧 Humidity</td><td>${live.humidity_pct} %</td><td>${changeStr(live.humidity_pct, live.humidity_change_pct, '%')}</td></tr>
      <tr><td>🌿 Air Quality Index</td><td>${live.aqi}</td><td>${changeStr(live.aqi, live.aqi_change, '')}</td></tr>
    `;
  } catch (e) {
    console.error('Could not reach backend at', API_BASE, e);
  }
}

initCharts();
loadAnalytics();
setInterval(loadAnalytics, 5000);
