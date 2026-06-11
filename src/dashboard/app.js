// SpikeAlert Dashboard — SSE-driven real-time incident feed
'use strict';

const SEVERITY_LABELS = { 1: 'LOW', 2: 'MEDIUM', 3: 'HIGH', 4: 'CRITICAL' };
const SEVERITY_CLASSES = { 1: 'low', 2: 'medium', 3: 'high', 4: 'critical' };
const TYPE_ICONS = { fire: '🔥', medical: '🚑', shooting: '🔫', structural: '🏗️', flood: '🌊', other: '⚠️' };

let incidents = {}; // call_id → report
let activationState = { active: false, message: '', activated_at: null };
let selectedId = null;
let eventSource = null;
let reconnectDelay = 1000;

// ---------------------------------------------------------------------------
// SSE
// ---------------------------------------------------------------------------
function connectSSE() {
  if (eventSource) eventSource.close();
  eventSource = new EventSource('/events');

  eventSource.onopen = () => {
    setConnStatus(true);
    reconnectDelay = 1000;
    document.getElementById('live-dot').style.display = '';
  };

  eventSource.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data);
      handleEvent(msg);
    } catch (err) {
      console.warn('SSE parse error', err);
    }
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

// ---------------------------------------------------------------------------
// Event handling
// ---------------------------------------------------------------------------
function handleEvent(msg) {
  switch (msg.type) {
    case 'incident_created':
      addOrUpdateIncident(msg.data, true);
      break;
    case 'incident_updated':
      addOrUpdateIncident(msg.data, false);
      break;
    case 'activation_changed':
      updateActivation(msg.data);
      break;
  }
}

function addOrUpdateIncident(report, isNew) {
  const id = report.call_id;
  const existed = !!incidents[id];
  incidents[id] = report;

  if (isNew && !existed) {
    renderNewCard(report);
    if (report.severity === 4) showToast(report);
  } else {
    const el = document.getElementById('card-' + id);
    if (el) {
      const newEl = buildCard(report, false);
      el.replaceWith(newEl);
    } else {
      renderNewCard(report);
    }
  }

  if (selectedId === id) renderDetail(report);
  updateStats();
}

function renderNewCard(report) {
  const list = document.getElementById('incident-list');
  const empty = list.querySelector('.empty-state');
  if (empty) empty.remove();

  const card = buildCard(report, true);
  list.insertBefore(card, list.firstChild);
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  document.getElementById('call-count').textContent = Object.keys(incidents).length;
}

function buildCard(report, flash) {
  const sev = SEVERITY_LABELS[report.severity] || 'UNKNOWN';
  const sevClass = SEVERITY_CLASSES[report.severity] || 'low';
  const typeIcon = TYPE_ICONS[report.incident_type] || '⚠️';
  const ageStr = formatAge(report.timestamp);
  const hazards = (report.immediate_hazards || []).slice(0, 3);

  const div = document.createElement('div');
  div.className = `incident-card ${sevClass}${flash ? ' new-flash' : ''}${report.call_id === selectedId ? ' selected' : ''}`;
  div.id = 'card-' + report.call_id;
  div.innerHTML = `
    <div class="card-row">
      <span class="severity-badge ${sevClass}">${sev}</span>
      <span class="incident-type">${typeIcon} ${report.incident_type}</span>
      <span class="card-time">${ageStr}</span>
    </div>
    <div class="card-location">${escHtml(report.location?.raw_text || 'Unknown location')}</div>
    <div class="card-summary">${escHtml(report.summary || '')}</div>
    ${report.injuries_estimated ? `<div class="card-injuries">⚕ ${report.injuries_estimated} injured</div>` : ''}
    ${hazards.length ? `<div class="card-hazards">${hazards.map(h => `<span class="hazard-tag">${escHtml(h)}</span>`).join('')}</div>` : ''}
  `;
  div.onclick = () => selectIncident(report.call_id);
  return div;
}

// ---------------------------------------------------------------------------
// Detail panel
// ---------------------------------------------------------------------------
function selectIncident(id) {
  if (selectedId) {
    const prev = document.getElementById('card-' + selectedId);
    if (prev) prev.classList.remove('selected');
  }
  selectedId = id;
  const card = document.getElementById('card-' + id);
  if (card) card.classList.add('selected');
  renderDetail(incidents[id]);
}

function renderDetail(report) {
  if (!report) return;
  document.getElementById('detail-placeholder').style.display = 'none';
  const el = document.getElementById('detail-content');
  el.style.display = 'block';

  const sev = SEVERITY_LABELS[report.severity] || '?';
  const sevClass = SEVERITY_CLASSES[report.severity] || 'low';
  const conf = Math.round((report.extraction_confidence || 0) * 100);
  const confClass = conf < 50 ? 'low' : '';
  const ts = report.timestamp ? new Date(report.timestamp).toLocaleString() : '—';
  const hazards = (report.immediate_hazards || []).join(', ') || '—';

  el.innerHTML = `
    <div class="detail-title">${escHtml(report.location?.raw_text || 'Unknown')}</div>
    <div class="detail-row"><span class="detail-key">Severity</span><span class="detail-val"><span class="severity-badge ${sevClass}">${sev}</span></span></div>
    <div class="detail-row"><span class="detail-key">Type</span><span class="detail-val">${TYPE_ICONS[report.incident_type] || ''} ${report.incident_type}</span></div>
    <div class="detail-row"><span class="detail-key">Injuries</span><span class="detail-val">${report.injuries_estimated ?? '—'}</span></div>
    <div class="detail-row"><span class="detail-key">Hazards</span><span class="detail-val">${escHtml(hazards)}</span></div>
    <div class="detail-row"><span class="detail-key">Language</span><span class="detail-val">${escHtml(report.language || '—')}</span></div>
    <div class="detail-row"><span class="detail-key">Caller</span><span class="detail-val">${escHtml(report.caller_phone || '—')}</span></div>
    <div class="detail-row"><span class="detail-key">Time</span><span class="detail-val">${ts}</span></div>
    <div class="detail-row">
      <span class="detail-key">AI Confidence</span>
      <span class="detail-val">${conf}%<div class="conf-bar"><div class="conf-fill ${confClass}" style="width:${conf}%"></div></div></span>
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
  `;
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------
function updateStats() {
  const all = Object.values(incidents);
  document.getElementById('stat-total').textContent = all.length;
  document.getElementById('stat-critical').textContent = all.filter(r => r.severity === 4).length;
  document.getElementById('stat-high').textContent = all.filter(r => r.severity === 3).length;
  document.getElementById('stat-review').textContent = all.filter(r => r.extraction_confidence === 0).length;
  document.getElementById('call-count').textContent = all.length;
}

// ---------------------------------------------------------------------------
// Activation
// ---------------------------------------------------------------------------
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
  const token = localStorage.getItem('dashboard_token') || prompt('Dashboard token:');
  if (!token) return;
  localStorage.setItem('dashboard_token', token);

  const newActive = !activationState.active;
  const message = newActive ? (prompt('Activation message (optional):') || '') : '';
  try {
    const r = await fetch('/api/activation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      body: JSON.stringify({ active: newActive, message }),
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
  } catch (err) {
    alert('Failed to update activation: ' + err.message);
  }
};

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------
function showToast(report) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = `🚨 CRITICAL: ${report.location?.raw_text || 'Unknown location'} — ${report.summary || report.incident_type}`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 6000);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
connectSSE();
