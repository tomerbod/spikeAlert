'use strict';

// ─── Constants ───────────────────────────────────────────────────────────────
const SEVERITY_LABELS  = { 1: 'LOW', 2: 'MEDIUM', 3: 'HIGH', 4: 'CRITICAL' };
const SEVERITY_CLASSES = { 1: 'low', 2: 'medium', 3: 'high', 4: 'critical' };
const SEVERITY_COLORS  = { low: '#22c55e', medium: '#eab308', high: '#f97316', critical: '#ef4444' };
const TYPE_ICONS = { fire: '🔥', medical: '🚑', shooting: '🔫', structural: '🏗️', flood: '🌊', other: '⚠️' };

const TOKEN = 'spikealert';
const DASH_HEADERS = { 'Authorization': `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };

// ─── State ───────────────────────────────────────────────────────────────────
let incidents = {};      // call_id → report
let incidentOrder = [];  // call_ids newest-first
let activationState = { active: false, message: '', activated_at: null };
let selectedId = null;
let eventSource = null;
let reconnectDelay = 1000;
let currentView = 'list';

// Map state
let leafletMap = null;
let markerClusterGroup = null;
let markers = {};        // call_id → L.marker
let radiusCircle = null;
let radiusCenter = null;
let radiusMeters = 2000;

// ─── Utility ─────────────────────────────────────────────────────────────────
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formatAge(isoStr) {
  if (!isoStr) return '';
  const diff = Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

function sevClass(report) {
  return SEVERITY_CLASSES[report.severity] || 'low';
}

// Haversine distance in meters
function haversineM([lat1, lon1], [lat2, lon2]) {
  const R = 6371000;
  const φ1 = lat1 * Math.PI / 180, φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(Δφ/2)**2 + Math.cos(φ1)*Math.cos(φ2)*Math.sin(Δλ/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function showToast(msg, color) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.style.background = color || '#ef4444';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

// ─── SSE ─────────────────────────────────────────────────────────────────────
function connectSSE() {
  if (eventSource) eventSource.close();
  eventSource = new EventSource('/events');

  eventSource.onopen = () => {
    setConnStatus(true);
    reconnectDelay = 1000;
    document.getElementById('live-dot').style.display = '';
  };

  eventSource.onmessage = (e) => {
    try { handleEvent(JSON.parse(e.data)); } catch (err) { console.warn('SSE parse error', err); }
  };

  eventSource.onerror = () => {
    setConnStatus(false);
    eventSource.close();
    setTimeout(connectSSE, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 30000);
  };
}

function setConnStatus(connected) {
  const dot = document.getElementById('status-dot');
  const status = document.getElementById('conn-status');
  dot.className = 'status-dot' + (connected ? '' : ' inactive');
  status.className = 'connection-status ' + (connected ? 'connected' : 'disconnected');
  status.textContent = connected ? 'LIVE' : 'Reconnecting...';
}

// ─── Event handling ───────────────────────────────────────────────────────────
function handleEvent(msg) {
  switch (msg.type) {
    case 'incident_created':  addOrUpdateIncident(msg.data, true); break;
    case 'incident_updated':  addOrUpdateIncident(msg.data, false); break;
    case 'activation_changed': updateActivation(msg.data); break;
  }
}

function addOrUpdateIncident(report, isNew) {
  const id = report.call_id;
  const existed = !!incidents[id];
  incidents[id] = report;

  if (!existed) incidentOrder.unshift(id);

  if (isNew && !existed) {
    renderNewCard(report);
    if (report.severity === 4) {
      showToast(`🚨 CRITICAL: ${report.location?.raw_text || 'Unknown location'}`, '#ef4444');
    }
  } else {
    const el = document.getElementById('card-' + id);
    if (el) el.replaceWith(buildCard(report, false));
    else renderNewCard(report);
  }

  addMapMarker(report);

  if (selectedId === id) renderDetail(report);
  updateStats();
}

// ─── List view ───────────────────────────────────────────────────────────────
function renderNewCard(report) {
  const list = document.getElementById('incident-list');
  const empty = list.querySelector('.empty-state');
  if (empty) empty.remove();

  const card = buildCard(report, true);
  list.insertBefore(card, list.firstChild);
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function buildCard(report, flash) {
  const sc = sevClass(report);
  const hazards = (report.immediate_hazards || []).slice(0, 3);
  const hasCoords = report.latitude != null && report.longitude != null;

  const div = document.createElement('div');
  div.className = `incident-card ${sc}${flash ? ' new-flash' : ''}${report.call_id === selectedId ? ' selected' : ''}`;
  div.id = 'card-' + report.call_id;
  div.innerHTML = `
    <div class="card-row">
      <span class="severity-badge ${sc}">${SEVERITY_LABELS[report.severity] || 'UNKNOWN'}</span>
      <span class="incident-type">${TYPE_ICONS[report.incident_type] || '⚠️'} ${report.incident_type}</span>
      <span class="card-time">${formatAge(report.timestamp)}</span>
    </div>
    <div class="card-location">${escHtml(report.location?.raw_text || 'Unknown location')}</div>
    <div class="card-summary">${escHtml(report.summary || '')}</div>
    ${report.injuries_estimated ? `<div class="card-injuries">⚕ ${report.injuries_estimated} injured</div>` : ''}
    ${hazards.length ? `<div class="card-hazards">${hazards.map(h => `<span class="hazard-tag">${escHtml(h)}</span>`).join('')}</div>` : ''}
    ${hasCoords ? `<div style="font-size:11px;color:var(--text-muted);margin-top:4px">📍 ${report.latitude.toFixed(4)}, ${report.longitude.toFixed(4)}</div>` : ''}
  `;
  div.onclick = () => selectIncident(report.call_id);
  return div;
}

// ─── Detail panel ────────────────────────────────────────────────────────────
function selectIncident(id) {
  if (selectedId) {
    const prev = document.getElementById('card-' + selectedId);
    if (prev) prev.classList.remove('selected');
  }
  selectedId = id;
  const card = document.getElementById('card-' + id);
  if (card) card.classList.add('selected');

  const report = incidents[id];
  if (report) {
    renderDetail(report);
    if (currentView === 'map' && markers[id]) {
      leafletMap.panTo(markers[id].getLatLng());
    }
  }
}

function renderDetail(report) {
  if (!report) return;
  document.getElementById('detail-placeholder').style.display = 'none';
  const el = document.getElementById('detail-content');
  el.style.display = 'block';

  const sc = sevClass(report);
  const conf = Math.round((report.extraction_confidence || 0) * 100);
  const ts = report.timestamp ? new Date(report.timestamp).toLocaleString() : '—';
  const hazards = (report.immediate_hazards || []).join(', ') || '—';
  const hasCoords = report.latitude != null && report.longitude != null;

  el.innerHTML = `
    <div class="detail-title">${escHtml(report.location?.raw_text || 'Unknown')}</div>
    <div class="detail-row"><span class="detail-key">Severity</span><span class="detail-val"><span class="severity-badge ${sc}">${SEVERITY_LABELS[report.severity] || '?'}</span></span></div>
    <div class="detail-row"><span class="detail-key">Type</span><span class="detail-val">${TYPE_ICONS[report.incident_type] || ''} ${report.incident_type}</span></div>
    <div class="detail-row"><span class="detail-key">Injuries</span><span class="detail-val">${report.injuries_estimated ?? '—'}</span></div>
    <div class="detail-row"><span class="detail-key">Hazards</span><span class="detail-val">${escHtml(hazards)}</span></div>
    <div class="detail-row"><span class="detail-key">Language</span><span class="detail-val">${escHtml(report.language || '—')}</span></div>
    <div class="detail-row"><span class="detail-key">Caller</span><span class="detail-val">${escHtml(report.caller_phone || '—')}</span></div>
    <div class="detail-row"><span class="detail-key">Time</span><span class="detail-val">${ts}</span></div>
    ${hasCoords ? `<div class="detail-row"><span class="detail-key">Coords</span><span class="detail-val">${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}</span></div>` : ''}
    <div class="detail-row">
      <span class="detail-key">AI Confidence</span>
      <span class="detail-val">${conf}%<div class="conf-bar"><div class="conf-fill${conf < 50 ? ' low' : ''}" style="width:${conf}%"></div></div></span>
    </div>
    <div class="detail-section">
      <div class="detail-section-title">Summary</div>
      <div style="font-size:13px;line-height:1.5">${escHtml(report.summary || '—')}</div>
    </div>
    ${report.raw_transcript ? `
    <div class="detail-section">
      <div class="detail-section-title">Transcript</div>
      <div class="transcript-box">${escHtml(report.raw_transcript)}</div>
    </div>` : ''}
    ${hasCoords ? `
    <div class="detail-section" style="margin-top:10px">
      <button onclick="switchView('map');setTimeout(()=>{if(leafletMap&&markers['${report.call_id}'])leafletMap.panTo(markers['${report.call_id}'].getLatLng())},100)"
        style="font-size:11px;padding:4px 10px;background:var(--surface2);border:1px solid var(--border);color:var(--text);border-radius:4px;cursor:pointer">
        🗺 Show on map
      </button>
    </div>` : ''}
  `;
}

function showClusterPanel(ids) {
  if (selectedId) {
    const prev = document.getElementById('card-' + selectedId);
    if (prev) prev.classList.remove('selected');
    selectedId = null;
  }
  document.getElementById('detail-placeholder').style.display = 'none';
  const el = document.getElementById('detail-content');
  el.style.display = 'block';

  const sorted = ids
    .map(id => incidents[id])
    .filter(Boolean)
    .sort((a, b) => b.severity - a.severity);

  el.innerHTML = `
    <div class="detail-title" style="margin-bottom:10px">📍 ${sorted.length} Incidents in Area</div>
    ${sorted.map(inc => {
      const sc = sevClass(inc);
      return `<div class="cluster-row" onclick="selectIncident('${inc.call_id}')">
        <span class="severity-badge ${sc}">${SEVERITY_LABELS[inc.severity]}</span>
        <span class="cluster-location">${escHtml(inc.location?.raw_text || 'Unknown')}</span>
        <span style="font-size:11px;color:var(--text-muted);flex-shrink:0">${TYPE_ICONS[inc.incident_type] || '⚠️'}</span>
      </div>`;
    }).join('')}
  `;
}

// ─── Stats ───────────────────────────────────────────────────────────────────
function updateStats() {
  const all = Object.values(incidents);
  document.getElementById('stat-total').textContent = all.length;
  document.getElementById('stat-critical').textContent = all.filter(r => r.severity === 4).length;
  document.getElementById('stat-high').textContent = all.filter(r => r.severity === 3).length;
  document.getElementById('stat-review').textContent = all.filter(r => (r.extraction_confidence || 1) < 0.5).length;
  document.getElementById('call-count').textContent = all.length;
}

// ─── Activation ──────────────────────────────────────────────────────────────
function updateActivation(state) {
  activationState = state;
  const btn = document.getElementById('activate-btn');
  const banner = document.getElementById('activation-banner');
  if (state.active) {
    btn.textContent = '✅ CRISIS MODE ON — Click to deactivate';
    btn.className = 'active';
    banner.style.display = 'block';
    banner.textContent = `🚨 CRISIS MODE ACTIVE${state.message ? ' — ' + state.message : ''}`;
  } else {
    btn.textContent = '🚨 ACTIVATE CRISIS MODE';
    btn.className = 'inactive';
    banner.style.display = 'none';
  }
}

document.getElementById('activate-btn').onclick = async () => {
  const newActive = !activationState.active;
  const message = newActive ? (prompt('Activation message (optional):') || '') : '';
  try {
    const r = await fetch('/api/activation', {
      method: 'POST',
      headers: DASH_HEADERS,
      body: JSON.stringify({ active: newActive, message }),
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
  } catch (err) {
    alert('Failed to update activation: ' + err.message);
  }
};

// ─── Map ─────────────────────────────────────────────────────────────────────
function _makeMarkerIcon(sc, severity) {
  const size = severity === 4 ? 18 : severity === 3 ? 14 : 11;
  const color = SEVERITY_COLORS[sc];
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid rgba(255,255,255,0.75);box-shadow:0 1px 4px rgba(0,0,0,0.6)"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function initMap() {
  if (leafletMap) return;

  leafletMap = L.map('leaflet-map', {
    center: [32.0853, 34.7818],
    zoom: 13,
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(leafletMap);

  // Cluster group — colored by worst severity, shows count
  markerClusterGroup = L.markerClusterGroup({
    spiderfyOnMaxZoom: false,
    showCoverageOnHover: false,
    zoomToBoundsOnClick: false,
    iconCreateFunction(cluster) {
      const children = cluster.getAllChildMarkers();
      const maxSev = Math.max(...children.map(m => m.options.severity || 1));
      const sc = SEVERITY_CLASSES[maxSev] || 'low';
      const color = SEVERITY_COLORS[sc];
      const count = cluster.getChildCount();
      const size = count >= 10 ? 46 : 38;
      const fs = count >= 10 ? 13 : 15;
      return L.divIcon({
        className: '',
        html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${fs}px;color:#fff;border:3px solid rgba(255,255,255,0.3);box-shadow:0 2px 8px rgba(0,0,0,0.55)">${count}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });
    },
  });

  markerClusterGroup.on('clusterclick', (e) => {
    const ids = e.layer.getAllChildMarkers().map(m => m.options.callId);
    showClusterPanel(ids);
  });

  leafletMap.addLayer(markerClusterGroup);

  leafletMap.on('click', (e) => {
    radiusCenter = [e.latlng.lat, e.latlng.lng];
    updateRadiusVisual();
    updateRadiusStats();
  });

  document.getElementById('radius-select').addEventListener('change', (e) => {
    radiusMeters = parseInt(e.target.value, 10);
    updateRadiusVisual();
    updateRadiusStats();
  });

  document.getElementById('radius-clear').addEventListener('click', () => {
    radiusCenter = null;
    if (radiusCircle) { leafletMap.removeLayer(radiusCircle); radiusCircle = null; }
    document.getElementById('radius-stats').innerHTML = 'Click map to measure';
  });

  // Seed existing incidents
  Object.values(incidents).forEach(addMapMarker);
}

function addMapMarker(report) {
  if (!leafletMap || !markerClusterGroup) return;
  if (report.latitude == null || report.longitude == null) return;

  if (markers[report.call_id]) {
    markerClusterGroup.removeLayer(markers[report.call_id]);
  }

  const sc = sevClass(report);
  const m = L.marker([report.latitude, report.longitude], {
    icon: _makeMarkerIcon(sc, report.severity),
    callId: report.call_id,
    severity: report.severity,
  });

  m.bindTooltip(
    `<strong>${TYPE_ICONS[report.incident_type] || '⚠️'} ${escHtml(report.location?.raw_text || 'Unknown')}</strong><br>` +
    `${SEVERITY_LABELS[report.severity]} — ${formatAge(report.timestamp)}`,
    { direction: 'top', offset: [0, -8] }
  );

  m.on('click', () => selectIncident(report.call_id));
  markerClusterGroup.addLayer(m);
  markers[report.call_id] = m;

  if (radiusCenter) updateRadiusStats();
}

function updateRadiusVisual() {
  if (!leafletMap || !radiusCenter) return;
  if (radiusCircle) leafletMap.removeLayer(radiusCircle);
  radiusCircle = L.circle(radiusCenter, {
    radius: radiusMeters,
    color: '#3b82f6',
    fillColor: '#3b82f6',
    fillOpacity: 0.08,
    weight: 2,
    dashArray: '6 4',
  }).addTo(leafletMap);
}

function updateRadiusStats() {
  if (!radiusCenter) return;
  const all = Object.values(incidents).filter(r => r.latitude != null);
  const inside = all.filter(r => haversineM(radiusCenter, [r.latitude, r.longitude]) <= radiusMeters);

  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  inside.forEach(r => { counts[sevClass(r)]++; });

  const label = radiusMeters >= 1000 ? `${(radiusMeters/1000).toFixed(1)} km` : `${radiusMeters} m`;

  document.getElementById('radius-stats').innerHTML = inside.length === 0
    ? `<strong>0</strong> incidents within ${label}`
    : `<strong>${inside.length}</strong> incident${inside.length > 1 ? 's' : ''} within ${label}<br>` +
      (counts.critical ? `<span style="color:#ef4444">● ${counts.critical} critical</span><br>` : '') +
      (counts.high     ? `<span style="color:#f97316">● ${counts.high} high</span><br>` : '') +
      (counts.medium   ? `<span style="color:#eab308">● ${counts.medium} medium</span><br>` : '') +
      (counts.low      ? `<span style="color:#22c55e">● ${counts.low} low</span>` : '');
}

// ─── View toggle ─────────────────────────────────────────────────────────────
function switchView(view) {
  currentView = view;
  const feedPanel   = document.getElementById('feed-panel');
  const mapPanel    = document.getElementById('map-panel');
  const radiusPanel = document.getElementById('radius-panel');
  const listBtn     = document.getElementById('view-list-btn');
  const mapBtn      = document.getElementById('view-map-btn');

  if (view === 'map') {
    feedPanel.style.display   = 'none';
    mapPanel.style.display    = 'flex';
    radiusPanel.style.display = 'block';
    listBtn.classList.remove('active');
    mapBtn.classList.add('active');
    initMap();
    setTimeout(() => leafletMap && leafletMap.invalidateSize(), 100);
  } else {
    feedPanel.style.display   = 'flex';
    mapPanel.style.display    = 'none';
    radiusPanel.style.display = 'none';
    listBtn.classList.add('active');
    mapBtn.classList.remove('active');
  }
}

document.getElementById('view-list-btn').addEventListener('click', () => switchView('list'));
document.getElementById('view-map-btn').addEventListener('click', () => switchView('map'));

// ─── Boot ────────────────────────────────────────────────────────────────────
connectSSE();
