async function loadReport() {
  try {
    const d = await fetchJSON('/api/dashboard');

    setText('last-updated', new Date().toLocaleString());
    setText('r-eco', d.eco_score.overall + '/100');
    setText('r-co2', d.live.co2_ppm + ' ppm');
    setText('r-aqi', d.live.aqi);
    setText('r-net', d.co2_overview.net_co2_reduction_kg + ' kg');
    setText('r-trees', d.co2_overview.trees_equivalent);
    setText('r-eff', d.co2_overview.system_efficiency_pct + ' %');

    document.getElementById('r-history').innerHTML = d.history_7days.map(x => `
      <tr><td>${x.date}</td><td>${x.co2_ppm} ppm</td></tr>
    `).join('');

    document.getElementById('r-devices').innerHTML = d.devices.map(dev => `
      <tr><td>${ICONS[dev.icon] || '•'} ${dev.name}</td><td>${dev.status}</td><td>${dev.detail || '—'}</td></tr>
    `).join('');

    document.getElementById('r-alerts').innerHTML = d.alerts.slice(0, 10).map(a => `
      <tr><td>${a.title}</td><td>${a.message}</td><td>${timeAgo(a.timestamp)}</td></tr>
    `).join('');
  } catch (e) {
    console.error('Could not reach backend at', API_BASE, e);
  }
}

document.getElementById('print-btn').addEventListener('click', () => window.print());

loadReport();
setInterval(loadReport, 5000);
