const DEFAULTS = {
  apiBase: "http://localhost:8000",
  roomName: "Class 101",
  notifCritical: true,
  notifDevices: true,
  notifSummary: false,
};

function loadSettingsForm() {
  document.getElementById('api-base').value = localStorage.getItem('ecomind_api_base') || DEFAULTS.apiBase;
  document.getElementById('room-name').value = localStorage.getItem('ecomind_room_name') || DEFAULTS.roomName;
  document.getElementById('notif-critical').checked = (localStorage.getItem('ecomind_notif_critical') ?? 'true') === 'true';
  document.getElementById('notif-devices').checked = (localStorage.getItem('ecomind_notif_devices') ?? 'true') === 'true';
  document.getElementById('notif-summary').checked = (localStorage.getItem('ecomind_notif_summary') ?? 'false') === 'true';
}

async function loadSafeRange() {
  try {
    const overview = await fetchJSON('/api/co2-overview');
    setText('range-min', overview.safe_range.min + ' ppm');
    setText('range-max', overview.safe_range.max + ' ppm');
    document.getElementById('conn-status').innerHTML = `<span style="color:var(--accent);">✔ Connected to backend at ${API_BASE}</span>`;
  } catch (e) {
    document.getElementById('conn-status').innerHTML = `<span style="color:var(--red);">✖ Could not reach backend at ${API_BASE}</span>`;
  }
}

document.getElementById('save-btn').addEventListener('click', () => {
  localStorage.setItem('ecomind_api_base', document.getElementById('api-base').value.trim() || DEFAULTS.apiBase);
  localStorage.setItem('ecomind_room_name', document.getElementById('room-name').value.trim() || DEFAULTS.roomName);
  localStorage.setItem('ecomind_notif_critical', document.getElementById('notif-critical').checked);
  localStorage.setItem('ecomind_notif_devices', document.getElementById('notif-devices').checked);
  localStorage.setItem('ecomind_notif_summary', document.getElementById('notif-summary').checked);

  const banner = document.getElementById('save-banner');
  banner.classList.add('show');
  setTimeout(() => banner.classList.remove('show'), 2500);

  // Reload so the new API base takes effect across the app (common.js reads it on load).
  setTimeout(() => location.reload(), 600);
});

document.getElementById('reset-btn').addEventListener('click', () => {
  localStorage.removeItem('ecomind_api_base');
  localStorage.removeItem('ecomind_room_name');
  localStorage.removeItem('ecomind_notif_critical');
  localStorage.removeItem('ecomind_notif_devices');
  localStorage.removeItem('ecomind_notif_summary');
  loadSettingsForm();
});

loadSettingsForm();
loadSafeRange();
