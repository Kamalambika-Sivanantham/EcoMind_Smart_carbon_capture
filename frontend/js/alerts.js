let allAlerts = [];

function renderAlerts() {
  const filter = document.getElementById('filter-level').value;
  const list = filter === 'all' ? allAlerts : allAlerts.filter(a => a.level === filter);

  const container = document.getElementById('alert-list');
  if (list.length === 0) {
    container.innerHTML = '<div class="empty-state">No alerts match this filter.</div>';
    return;
  }

  container.innerHTML = list.map(a => `
    <div class="alert-row">
      <span class="dot-icon" style="background:${LEVEL_COLOR[a.level] || LEVEL_COLOR.good}; margin-top:4px;"></span>
      <div style="flex:1;margin-left:8px;">
        <div class="title" style="color:${LEVEL_COLOR[a.level] || LEVEL_COLOR.good};">${a.title}</div>
        <div class="msg">${a.message}</div>
      </div>
      <div class="time">${timeAgo(a.timestamp)}</div>
    </div>`).join('');
}

async function loadAlerts() {
  try {
    allAlerts = await fetchJSON('/api/alerts?limit=30');
    setText('last-updated', 'Just Now');
    setText('kpi-total', allAlerts.length);
    setText('kpi-good', allAlerts.filter(a => a.level === 'good').length);
    setText('kpi-critical', allAlerts.filter(a => a.level === 'critical').length);
    renderAlerts();
  } catch (e) {
    console.error('Could not reach backend at', API_BASE, e);
  }
}

document.getElementById('filter-level').addEventListener('change', renderAlerts);

loadAlerts();
setInterval(loadAlerts, 5000);
