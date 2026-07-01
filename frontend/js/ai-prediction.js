let predChart;
const orange = "#f5a623";
let history = [];

function initCharts() {
  predChart = new Chart(document.getElementById('predChart'), {
    type: 'line',
    data: {
      labels: Array(15).fill(''), datasets: [{
        data: Array(15).fill(0), borderColor: orange,
        backgroundColor: 'rgba(245,166,35,0.15)', fill: true, tension: .4, pointRadius: 0
      }]
    },
    options: { plugins: { legend: { display: false } }, scales: { x: { display: false }, y: { display: false } } }
  });
}

async function loadPrediction() {
  try {
    const [prediction, live] = await Promise.all([
      fetchJSON('/api/prediction'),
      fetchJSON('/api/live'),
    ]);

    setText('last-updated', 'Just Now');
    setText('pred-num', prediction.predicted_ppm + ' ppm');
    setText('pred-status', '● ' + prediction.status);
    setText('pred-trend', (prediction.trend_pct >= 0 ? '↑ ' : '↓ ') + Math.abs(prediction.trend_pct) + '% expected');
    setText('pred-conf', prediction.confidence + '%');
    setText('cur-co2', live.co2_ppm + ' ppm');
    setText('pred-co2-dup', prediction.predicted_ppm + ' ppm');

    const trail = predChart.data.datasets[0].data.slice(1);
    trail.push(prediction.predicted_ppm);
    predChart.data.datasets[0].data = trail;
    predChart.update();

    history.unshift({ time: new Date().toLocaleTimeString(), val: prediction.predicted_ppm });
    history = history.slice(0, 10);
    document.getElementById('pred-table').innerHTML = history.map(h => `
      <tr><td>${h.time}</td><td>${h.val} ppm</td></tr>
    `).join('');
  } catch (e) {
    console.error('Could not reach backend at', API_BASE, e);
  }
}

initCharts();
loadPrediction();
setInterval(loadPrediction, 5000);
