// ---------------------------------------------------------------------------
// EcoMind — shared frontend helpers
// Point this at your running backend (see backend/main.py). Defaults to localhost:8000.
// ---------------------------------------------------------------------------
const API_BASE = localStorage.getItem('ecomind_api_base') || "http://localhost:8000";

const ICONS = { cloud: '☁️', wifi: '📶', log: '📋', calibrate: '🛠️' };
const LEVEL_COLOR = { good: '#34d97a', warning: '#f5a623', critical: '#e6584f' };

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function timeAgo(ts) {
  const diffMin = Math.round((Date.now() - new Date(ts).getTime()) / 60000);
  if (diffMin <= 0) return 'Just Now';
  if (diffMin < 60) return diffMin + ' min ago';
  return Math.round(diffMin / 60) + ' hr ago';
}

async function fetchJSON(path) {
  const res = await fetch(API_BASE + path);
  if (!res.ok) throw new Error('Request failed: ' + path);
  return res.json();
}

// Keeps the sidebar "System Status" block (present on every page) in sync.
async function refreshSystemStatus() {
  try {
    const devices = await fetchJSON('/api/devices');
    setText('m-sensor', devices[0]?.status || 'Active');
    setText('m-wifi', devices[1]?.status || 'Connected');
    setText('m-log', devices[2]?.status || 'Active');
  } catch (e) {
    console.error('Could not reach backend at', API_BASE, e);
  }
}

refreshSystemStatus();
setInterval(refreshSystemStatus, 5000);
