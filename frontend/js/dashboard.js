let gaugeChart, historyChart, predChart, ecoChart;
const accent = "#34d97a", orange = "#f5a623", track = "#1d2a24";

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
  predChart = new Chart(document.getElementById('predChart'), {
    type: 'line',
    data: {
      labels: Array(10).fill(''), datasets: [{
        data: Array(10).fill(0), borderColor: orange,
        backgroundColor: 'rgba(245,166,35,0.15)', fill: true, tension: .4, pointRadius: 0
      }]
    },
    options: { plugins: { legend: { display: false } }, scales: { x: { display: false }, y: { display: false } } }
  });
  ecoChart = new Chart(document.getElementById('ecoChart'), {
    type: 'doughnut',
    data: { datasets: [{ data: [89, 11], backgroundColor: [accent, track], borderWidth: 0 }] },
    options: { cutout: '78%', plugins: { legend: { display: false }, tooltip: { enabled: false } } }
  });
}

function render(d) {
  // KPI cards
  setText('kpi-co2', d.live.co2_ppm + ' ppm');
  setText('kpi-co2-status', '● ' + d.live.co2_status);
  setText('kpi-co2-delta', (d.live.co2_change_pct <= 0 ? '↓ ' : '↑ ') + Math.abs(d.live.co2_change_pct) + '% vs yesterday');
  setText('kpi-temp', d.live.temperature_c + ' °C');
  setText('kpi-temp-delta', (d.live.temperature_change_c <= 0 ? '↓ ' : '↑ ') + Math.abs(d.live.temperature_change_c) + '°C vs yesterday');
  setText('kpi-hum', d.live.humidity_pct + ' %');
  setText('kpi-hum-delta', (d.live.humidity_change_pct <= 0 ? '↓ ' : '↑ ') + Math.abs(d.live.humidity_change_pct) + '% vs yesterday');
  setText('kpi-aqi', d.live.aqi);
  setText('kpi-aqi-status', '● ' + d.live.aqi_status);
  setText('kpi-aqi-delta', (d.live.aqi_change <= 0 ? '↓ ' : '↑ ') + Math.abs(d.live.aqi_change) + ' vs yesterday');
  setText('last-updated', 'Just Now');

  // Gauge / overview
  const ppm = d.co2_overview.co2_ppm;
  const pct = Math.min(100, (ppm / 1500) * 100);
  gaugeChart.data.datasets[0].data = [pct, 100 - pct];
  gaugeChart.update();
  setText('gauge-num', ppm);
  setText('gauge-status', '● ' + d.co2_overview.status);
  setText('o-captured', d.co2_overview.co2_captured_today_kg + ' kg');
  setText('o-reduction', d.co2_overview.estimated_co2_reduction_kg + ' kg');
  setText('o-emitted', d.co2_overview.co2_emitted_today_kg + ' kg');
  setText('o-net', d.co2_overview.net_co2_reduction_kg + ' kg');
  setText('o-eff', d.co2_overview.system_efficiency_pct + ' %');
  setText('o-saved', d.co2_overview.carbon_saved_kg + ' kg');
  setText('o-range', d.co2_overview.safe_range.min + ' – ' + d.co2_overview.safe_range.max + ' ppm');

  // 7-day chart
  historyChart.data.labels = d.history_7days.map(x => x.date);
  historyChart.data.datasets[0].data = d.history_7days.map(x => x.co2_ppm);
  historyChart.update();

  // Devices
  document.getElementById('device-list').innerHTML = d.devices.map(dev => `
    <div class="device-row">
      <div class="name">${ICONS[dev.icon] || '•'} ${dev.name}</div>
      <div style="text-align:right;">
        <span class="status-tag ${dev.status === 'Active' ? 'active' : dev.status === 'Connected' ? 'connected' : ''}">${dev.status}</span>
        ${dev.detail ? `<div style="color:var(--muted);font-size:11px;margin-top:2px;">${dev.detail}</div>` : ''}
      </div>
    </div>`).join('');

  // Prediction
  setText('pred-num', d.prediction.predicted_ppm + ' ppm');
  setText('pred-status', '● ' + d.prediction.status);
  setText('pred-trend', (d.prediction.trend_pct >= 0 ? '↑ ' : '↓ ') + Math.abs(d.prediction.trend_pct) + '% expected');
  setText('pred-conf', d.prediction.confidence + '%');
  const trail = predChart.data.datasets[0].data.slice(1);
  trail.push(d.prediction.predicted_ppm);
  predChart.data.datasets[0].data = trail;
  predChart.update();

  // Alerts
  document.getElementById('alert-list').innerHTML = d.alerts.slice(0, 4).map(a => `
    <div class="alert-row">
      <span class="dot-icon" style="background:${LEVEL_COLOR[a.level] || accent}; margin-top:4px;"></span>
      <div style="flex:1;margin-left:8px;">
        <div class="title" style="color:${LEVEL_COLOR[a.level] || accent};">${a.title}</div>
        <div class="msg">${a.message}</div>
      </div>
      <div class="time">${timeAgo(a.timestamp)}</div>
    </div>`).join('');

  // Eco score
  ecoChart.data.datasets[0].data = [d.eco_score.overall, 100 - d.eco_score.overall];
  ecoChart.update();
  setText('eco-num', d.eco_score.overall);
  setText('eco-air', d.eco_score.air_quality + '/100');
  setText('eco-energy', d.eco_score.energy_efficiency + '/100');
  setText('eco-co2', d.eco_score.co2_reduction + '/100');
  setText('eco-sus', d.eco_score.sustainability + '/100');

  // Summary strip
  setText('sum-saved', d.co2_overview.carbon_saved_kg + ' kg');
  setText('sum-trees', d.co2_overview.trees_equivalent);
}

async function fetchDashboard() {
  try {
    const data = await fetchJSON('/api/dashboard');
    render(data);
  } catch (e) {
    console.error('Could not reach backend at', API_BASE, e);
  }
}

initCharts();
fetchDashboard();
setInterval(fetchDashboard, 5000); // poll every 5s; swap for the /ws/live WebSocket for push updates
