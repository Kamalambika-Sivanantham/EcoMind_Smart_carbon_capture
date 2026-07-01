let gaugeChart, historyChart;
const accent = "#34d97a", track = "#1d2a24";

function initCharts() {
  gaugeChart = new Chart(document.getElementById('gaugeChart'), {
    type: 'doughnut',
    data: { datasets: [{ data: [65, 35], backgroundColor: [accent, track], borderWidth: 0, circumference: 270, rotation: 225 }] },
    options: { cutout: '78%', plugins: { legend: { display: false }, tooltip: { enabled: false } } }
  });
  historyChart = new Chart(document.getElementById('historyChart'), {
    type: 'line',
    data: {
      labels: [], datasets: [{
        data: [], borderColor: accent, backgroundColor: 'rgba(52,217,122,0.15)',
        fill: true, tension: .4, pointRadius: 3, pointBackgroundColor: accent
      }]
    },
    options: {
      plugins: { legend: { display: false } }, scales: {
        y: { grid: { color: track }, ticks: { color: '#7c9388' } },
        x: { grid: { display: false }, ticks: { color: '#7c9388' } }
      }
    }
  });
}

function statusBadge(ppm) {
  if (ppm <= 700) return '<span class="badge good">Good</span>';
  if (ppm <= 1000) return '<span class="badge warning">Moderate</span>';
  return '<span class="badge critical">High</span>';
}

async function loadCO2() {
  try {
    const [live, overview, history] = await Promise.all([
      fetchJSON('/api/live'),
      fetchJSON('/api/co2-overview'),
      fetchJSON('/api/history/7days'),
    ]);

    setText('last-updated', 'Just Now');
    setText('kpi-co2', live.co2_ppm + ' ppm');
    setText('kpi-co2-status', '● ' + live.co2_status);
    setText('kpi-co2-delta', (live.co2_change_pct <= 0 ? '↓ ' : '↑ ') + Math.abs(live.co2_change_pct) + '% vs yesterday');
    setText('kpi-range', overview.safe_range.min + ' – ' + overview.safe_range.max + ' ppm');
    setText('kpi-eff', overview.system_efficiency_pct + ' %');

    const ppm = overview.co2_ppm;
    const pct = Math.min(100, (ppm / 1500) * 100);
    gaugeChart.data.datasets[0].data = [pct, 100 - pct];
    gaugeChart.update();
    setText('gauge-num', ppm);
    setText('gauge-status', '● ' + overview.status);
    setText('o-captured', overview.co2_captured_today_kg + ' kg');
    setText('o-reduction', overview.estimated_co2_reduction_kg + ' kg');
    setText('o-emitted', overview.co2_emitted_today_kg + ' kg');
    setText('o-net', overview.net_co2_reduction_kg + ' kg');
    setText('o-saved', overview.carbon_saved_kg + ' kg');
    setText('o-trees', overview.trees_equivalent);
    setText('o-range', overview.safe_range.min + ' – ' + overview.safe_range.max + ' ppm');

    historyChart.data.labels = history.map(x => x.date);
    historyChart.data.datasets[0].data = history.map(x => x.co2_ppm);
    historyChart.update();

    document.getElementById('co2-table').innerHTML = history.map(x => `
      <tr><td>${x.date}</td><td>${x.co2_ppm} ppm</td><td>${statusBadge(x.co2_ppm)}</td></tr>
    `).join('');
  } catch (e) {
    console.error('Could not reach backend at', API_BASE, e);
  }
}

initCharts();
loadCO2();
setInterval(loadCO2, 5000);
