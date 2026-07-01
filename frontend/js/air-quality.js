let aqiChart;
const accent = "#34d97a", orange = "#f5a623", red = "#e6584f", track = "#1d2a24";

function initCharts() {
  aqiChart = new Chart(document.getElementById('aqiChart'), {
    type: 'doughnut',
    data: { datasets: [{ data: [42, 458], backgroundColor: [accent, track], borderWidth: 0, circumference: 270, rotation: 225 }] },
    options: { cutout: '78%', plugins: { legend: { display: false }, tooltip: { enabled: false } } }
  });
}

function aqiColor(aqi) {
  if (aqi <= 50) return accent;
  if (aqi <= 100) return orange;
  return red;
}

async function loadAirQuality() {
  try {
    const live = await fetchJSON('/api/live');

    setText('last-updated', 'Just Now');
    setText('kpi-aqi', live.aqi);
    setText('kpi-aqi-status', '● ' + live.aqi_status);
    setText('kpi-aqi-delta', (live.aqi_change <= 0 ? '↓ ' : '↑ ') + Math.abs(live.aqi_change) + ' vs yesterday');
    setText('kpi-temp', live.temperature_c + ' °C');
    setText('kpi-temp-delta', (live.temperature_change_c <= 0 ? '↓ ' : '↑ ') + Math.abs(live.temperature_change_c) + '°C vs yesterday');
    setText('kpi-hum', live.humidity_pct + ' %');
    setText('kpi-hum-delta', (live.humidity_change_pct <= 0 ? '↓ ' : '↑ ') + Math.abs(live.humidity_change_pct) + '% vs yesterday');

    const color = aqiColor(live.aqi);
    aqiChart.data.datasets[0].data = [live.aqi, Math.max(0, 500 - live.aqi)];
    aqiChart.data.datasets[0].backgroundColor = [color, track];
    aqiChart.update();
    setText('aqi-num', live.aqi);
    setText('aqi-note', live.aqi_status === 'Good' ? '🌿 Air is clean and healthy.' : 'Consider increasing ventilation.');

    setText('t-current', live.temperature_c + ' °C');
    setText('t-change', (live.temperature_change_c <= 0 ? '↓ ' : '↑ ') + Math.abs(live.temperature_change_c) + ' °C');
    setText('h-current', live.humidity_pct + ' %');
    setText('h-change', (live.humidity_change_pct <= 0 ? '↓ ' : '↑ ') + Math.abs(live.humidity_change_pct) + ' %');
  } catch (e) {
    console.error('Could not reach backend at', API_BASE, e);
  }
}

initCharts();
loadAirQuality();
setInterval(loadAirQuality, 5000);
