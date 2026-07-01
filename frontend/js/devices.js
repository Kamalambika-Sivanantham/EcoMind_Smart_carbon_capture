async function loadDevices() {
  try {
    const devices = await fetchJSON('/api/devices');
    setText('last-updated', 'Just Now');

    const online = devices.filter(d => d.status === 'Active' || d.status === 'Connected').length;
    setText('kpi-online', online);
    setText('kpi-total', devices.length);
    setText('kpi-sensor-val', devices[0]?.detail || '--');
    setText('kpi-calibration', devices.find(d => d.icon === 'calibrate')?.status || '--');

    document.getElementById('device-table').innerHTML = devices.map(dev => `
      <tr>
        <td>${ICONS[dev.icon] || '•'} ${dev.name}</td>
        <td><span class="status-tag ${dev.status === 'Active' ? 'active' : dev.status === 'Connected' ? 'connected' : ''}">${dev.status}</span></td>
        <td>${dev.detail || '—'}</td>
      </tr>`).join('');
  } catch (e) {
    console.error('Could not reach backend at', API_BASE, e);
  }
}

document.getElementById('refresh-btn').addEventListener('click', loadDevices);

loadDevices();
setInterval(loadDevices, 5000);
