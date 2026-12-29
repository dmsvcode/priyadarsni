/* ============================================================================
   NEXHOME — Smart Home Automation System (script.js)
   ----------------------------------------------------------------------------
   Modular vanilla JavaScript organized into clear, readable sections:
     1. Configuration & Default Settings
     2. Lucide Icon Library (inline SVG for crisp, offline-safe rendering)
     3. Storage Helpers (localStorage persistence)
     4. Application State
     5. Notification Manager (Toast feedback)
     6. Confirmation Modal Manager
     7. Activity Logger
     8. Demo Mode Engine (simulated devices & simulated ESP32 connection)
     9. Unified Device Service (routes between Demo Mode & esp32.js)
    10. UI Renderer (dynamic DOM updates across all 4 views)
    11. Event Listeners & Bootstrap
   ============================================================================ */

(function () {
  'use strict';

  /* --------------------------------------------------------------------------
     1. Configuration & Default Settings
     -------------------------------------------------------------------------- */
  const STORAGE_KEYS = Object.freeze({
    settings: 'nexhome.settings.v2',
    demoDevices: 'nexhome.demoDevices.v1',
    activity: 'nexhome.activity.v1',
  });

  const MAX_ACTIVITY_ENTRIES = 100;

  // Note: esp32BaseUrl is intentionally empty — no fake IP is hardcoded.
  const DEFAULT_SETTINGS = Object.freeze({
    homeName: 'My Smart Home',
    theme: 'pastel-cloud',
    operatingMode: 'demo', // 'demo' | 'hardware'
    esp32BaseUrl: '',
    timeoutSec: 5,
    devices: {
      light: {
        name: 'Living Room Light',
        location: 'Living Room',
      },
      fan: {
        name: 'Living Room Fan',
        location: 'Living Room',
      },
    },
  });

  const DEVICE_IDS = ['light', 'fan'];

  const VALID_THEMES = ['pastel-cloud', 'dark-navy', 'midnight-slate', 'clean-light'];
  const VALID_VIEWS = ['dashboard', 'devices', 'activity', 'settings'];

  /* --------------------------------------------------------------------------
     2. Lucide Icon Library (exact 24×24 stroke paths, zero CDN failure risk)
     -------------------------------------------------------------------------- */
  const ICON_PATHS = {
    'layout-dashboard': '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2M9 2v2M20 15h2M20 9h2M15 20v2M9 20v2M2 15h2M2 9h2"/>',
    activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    sliders: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
    layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    wifi: '<path d="M12 20h.01"/><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M5 12.859a10 10 0 0 1 14 0"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/>',
    'wifi-off': '<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',
    lightbulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    fan: '<path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z"/><path d="M12 12v.01"/>',
    'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    'check-circle': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    'alert-circle': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    'alert-triangle': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  };

  function iconSVG(name) {
    const inner = ICON_PATHS[name] || ICON_PATHS.info;
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      inner +
      '</svg>'
    );
  }

  function hydrateIcons(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-icon]').forEach(function (el) {
      el.innerHTML = iconSVG(el.getAttribute('data-icon'));
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatShortTime(iso) {
    if (!iso) return 'Never';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Never';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function formatActivityTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const today = new Date();
    const isSameDay = d.toDateString() === today.toDateString();
    const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (isSameDay) return 'Today, ' + timePart;
    const datePart = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    return datePart + ', ' + timePart;
  }

  function cloneDefaults() {
    return {
      homeName: DEFAULT_SETTINGS.homeName,
      theme: DEFAULT_SETTINGS.theme,
      operatingMode: DEFAULT_SETTINGS.operatingMode,
      esp32BaseUrl: DEFAULT_SETTINGS.esp32BaseUrl,
      timeoutSec: DEFAULT_SETTINGS.timeoutSec,
      devices: {
        light: Object.assign({}, DEFAULT_SETTINGS.devices.light),
        fan: Object.assign({}, DEFAULT_SETTINGS.devices.fan),
      },
    };
  }

  /* --------------------------------------------------------------------------
     3. Storage Helpers (safe localStorage access)
     -------------------------------------------------------------------------- */
  const Storage = {
    read(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
      } catch (_err) {
        return fallback;
      }
    },
    write(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (_err) {
        // Ignore quota / private mode failures cleanly
      }
    },
    remove(key) {
      try {
        localStorage.removeItem(key);
      } catch (_err) {
        // Ignore
      }
    },
  };

  function loadSettings() {
    const base = cloneDefaults();
    const saved = Storage.read(STORAGE_KEYS.settings, null);
    if (!saved || typeof saved !== 'object') return base;

    if (typeof saved.homeName === 'string' && saved.homeName.trim()) {
      base.homeName = saved.homeName.trim().slice(0, 40);
    }
    if (VALID_THEMES.includes(saved.theme)) {
      base.theme = saved.theme;
    }
    if (saved.operatingMode === 'demo' || saved.operatingMode === 'hardware') {
      base.operatingMode = saved.operatingMode;
    }
    if (typeof saved.esp32BaseUrl === 'string') {
      base.esp32BaseUrl = saved.esp32BaseUrl.trim();
    }
    const timeoutNum = Number(saved.timeoutSec);
    if (Number.isFinite(timeoutNum)) {
      base.timeoutSec = Math.min(20, Math.max(2, Math.round(timeoutNum)));
    }
    if (saved.devices && typeof saved.devices === 'object') {
      DEVICE_IDS.forEach(function (id) {
        const entry = saved.devices[id];
        if (!entry || typeof entry !== 'object') return;
        if (typeof entry.name === 'string' && entry.name.trim()) {
          base.devices[id].name = entry.name.trim().slice(0, 40);
        }
        if (typeof entry.location === 'string' && entry.location.trim()) {
          base.devices[id].location = entry.location.trim().slice(0, 40);
        }
      });
    }
    return base;
  }

  function loadDemoDevices() {
    const fallback = {
      light: { state: 'OFF', lastUpdated: null },
      fan: { state: 'OFF', lastUpdated: null },
    };
    const saved = Storage.read(STORAGE_KEYS.demoDevices, null);
    if (!saved || typeof saved !== 'object') return fallback;

    DEVICE_IDS.forEach(function (id) {
      if (saved[id] && (saved[id].state === 'ON' || saved[id].state === 'OFF')) {
        fallback[id] = {
          state: saved[id].state,
          lastUpdated: typeof saved[id].lastUpdated === 'string' ? saved[id].lastUpdated : null,
        };
      }
    });
    return fallback;
  }

  /* --------------------------------------------------------------------------
     4. Application State
     -------------------------------------------------------------------------- */
  const AppState = {
    currentView: 'dashboard',
    deviceFilter: 'all',
    activityFilter: 'all',
    settings: loadSettings(),
    // Live UI device states (separate from demo storage so Hardware Mode never shows fake demo state)
    devices: {
      light: { state: 'OFF', lastUpdated: null, pending: false, error: null },
      fan: { state: 'OFF', lastUpdated: null, pending: false, error: null },
    },
    bulkPending: false,
    connection: {
      status: 'disconnected', // 'connected' | 'connecting' | 'disconnected'
      lastCommunication: null,
      simulated: true,
      errorMessage: null,
    },
    activity: [],
  };

  /* --------------------------------------------------------------------------
     5. Notification Manager (Toast Feedback)
     -------------------------------------------------------------------------- */
  const Notifications = {
    container: null,
    init() {
      this.container = document.getElementById('toast-container');
    },
    show(message, type, durationMs) {
      if (!this.container) return null;
      const kind = type || 'info';
      const toast = document.createElement('div');
      toast.className = 'toast is-' + kind;
      toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');

      const iconHtml =
        kind === 'loading'
          ? '<span class="spinner" aria-hidden="true"></span>'
          : iconSVG(
              kind === 'success'
                ? 'check-circle'
                : kind === 'error'
                  ? 'alert-circle'
                  : kind === 'warning'
                    ? 'alert-triangle'
                    : 'info'
            );

      toast.innerHTML =
        '<span class="toast-icon" aria-hidden="true">' + iconHtml + '</span>' +
        '<div class="toast-body"><div class="toast-msg">' + escapeHtml(message) + '</div></div>' +
        '<button type="button" class="toast-close" aria-label="Dismiss notification">' + iconSVG('x') + '</button>';

      const closeBtn = toast.querySelector('.toast-close');
      closeBtn.addEventListener('click', function () {
        Notifications.dismiss(toast);
      });

      // Keep at most 3 visible toasts so viewports stay uncluttered
      while (this.container.children.length >= 3) {
        this.container.removeChild(this.container.firstElementChild);
      }

      this.container.appendChild(toast);

      const ttl =
        typeof durationMs === 'number'
          ? durationMs
          : kind === 'loading'
            ? 0
            : kind === 'error'
              ? 5500
              : 3800;

      if (ttl > 0) {
        setTimeout(function () {
          Notifications.dismiss(toast);
        }, ttl);
      }

      return toast;
    },
    dismiss(toast) {
      if (!toast || !toast.parentNode || toast.classList.contains('is-leaving')) return;
      toast.classList.add('is-leaving');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 200);
    },
  };

  /* --------------------------------------------------------------------------
     6. Accessible Confirmation Modal Manager
     -------------------------------------------------------------------------- */
  const Modal = {
    el: null,
    titleEl: null,
    descEl: null,
    detailEl: null,
    iconWrapEl: null,
    iconEl: null,
    okBtn: null,
    cancelBtn: null,
    resolver: null,
    previousFocus: null,

    init() {
      this.el = document.getElementById('confirm-modal');
      this.titleEl = document.getElementById('confirm-modal-title');
      this.descEl = document.getElementById('confirm-modal-desc');
      this.detailEl = document.getElementById('confirm-modal-detail');
      this.iconWrapEl = document.getElementById('confirm-modal-icon-wrap');
      this.iconEl = document.getElementById('confirm-modal-icon');
      this.okBtn = document.getElementById('confirm-modal-ok');
      this.cancelBtn = document.getElementById('confirm-modal-cancel');

      const self = this;
      this.okBtn.addEventListener('click', function () { self.close(true); });
      this.cancelBtn.addEventListener('click', function () { self.close(false); });
      this.el.addEventListener('click', function (e) {
        if (e.target === self.el) self.close(false);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !self.el.hidden) {
          self.close(false);
        }
      });
    },

    confirm(options) {
      const opts = options || {};
      this.previousFocus = document.activeElement;
      this.titleEl.textContent = opts.title || 'Confirm Action';
      this.descEl.textContent = opts.description || 'Are you sure you want to continue?';

      if (opts.detail) {
        this.detailEl.textContent = opts.detail;
        this.detailEl.hidden = false;
      } else {
        this.detailEl.hidden = true;
      }

      const isDanger = Boolean(opts.danger);
      this.iconWrapEl.classList.toggle('is-danger', isDanger);
      this.iconEl.innerHTML = iconSVG(opts.icon || (isDanger ? 'alert-triangle' : 'power'));

      this.okBtn.textContent = opts.confirmText || 'Confirm';
      this.okBtn.className = isDanger ? 'btn btn-danger' : 'btn btn-primary';
      this.cancelBtn.textContent = opts.cancelText || 'Cancel';

      this.el.hidden = false;
      this.okBtn.focus();

      const self = this;
      return new Promise(function (resolve) {
        self.resolver = resolve;
      });
    },

    close(confirmed) {
      this.el.hidden = true;
      if (this.previousFocus && typeof this.previousFocus.focus === 'function') {
        this.previousFocus.focus();
      }
      if (this.resolver) {
        const done = this.resolver;
        this.resolver = null;
        done(confirmed);
      }
    },
  };

  /* --------------------------------------------------------------------------
     7. Activity Logger (persisted in localStorage, newest first)
     -------------------------------------------------------------------------- */
  const ActivityLog = {
    load() {
      const saved = Storage.read(STORAGE_KEYS.activity, []);
      if (Array.isArray(saved)) {
        AppState.activity = saved.slice(0, MAX_ACTIVITY_ENTRIES);
      } else {
        AppState.activity = [];
      }
    },
    add(entry) {
      const item = {
        id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 7),
        device: entry.device || 'System',
        action: entry.action || '',
        status: entry.status || 'success', // 'success' | 'error' | 'warning' | 'info'
        category: entry.category || (entry.device === 'System' || entry.device === 'ESP32 Controller' ? 'system' : 'device'),
        mode: entry.mode || (AppState.settings.operatingMode === 'demo' ? 'Demo' : 'Hardware'),
        timestamp: new Date().toISOString(),
      };
      AppState.activity.unshift(item);
      if (AppState.activity.length > MAX_ACTIVITY_ENTRIES) {
        AppState.activity.length = MAX_ACTIVITY_ENTRIES;
      }
      Storage.write(STORAGE_KEYS.activity, AppState.activity);
      UI.renderActivity();
    },
    clear() {
      AppState.activity = [];
      Storage.remove(STORAGE_KEYS.activity);
      UI.renderActivity();
    },
  };

  /* --------------------------------------------------------------------------
     8. Demo Mode Engine (clearly simulated — never touches real hardware)
     -------------------------------------------------------------------------- */
  let demoConnectTimer = null;

  const DemoController = {
    persist() {
      Storage.write(STORAGE_KEYS.demoDevices, {
        light: {
          state: AppState.devices.light.state,
          lastUpdated: AppState.devices.light.lastUpdated,
        },
        fan: {
          state: AppState.devices.fan.state,
          lastUpdated: AppState.devices.fan.lastUpdated,
        },
      });
    },
    loadIntoUI() {
      const demo = loadDemoDevices();
      DEVICE_IDS.forEach(function (id) {
        AppState.devices[id] = {
          state: demo[id].state,
          lastUpdated: demo[id].lastUpdated,
          pending: false,
          error: null,
        };
      });
    },
    simulateConnect() {
      if (demoConnectTimer) clearTimeout(demoConnectTimer);
      AppState.connection = {
        status: 'connecting',
        lastCommunication: AppState.connection.lastCommunication,
        simulated: true,
        errorMessage: null,
      };
      UI.renderConnection();
      UI.renderStats();

      return new Promise(function (resolve) {
        demoConnectTimer = setTimeout(function () {
          demoConnectTimer = null;
          if (AppState.settings.operatingMode !== 'demo') {
            resolve({ ok: false, cancelled: true });
            return;
          }
          const now = new Date().toISOString();
          AppState.connection = {
            status: 'connected',
            lastCommunication: now,
            simulated: true,
            errorMessage: null,
          };
          ActivityLog.add({
            device: 'ESP32 Controller',
            action: 'Simulated ESP32 connection established (Demo Mode)',
            status: 'success',
            category: 'system',
            mode: 'Demo',
          });
          Notifications.show('Simulated ESP32 connection established (Demo Mode).', 'success');
          UI.renderAll();
          resolve({ ok: true });
        }, 750);
      });
    },
    simulateDisconnect() {
      if (demoConnectTimer) {
        clearTimeout(demoConnectTimer);
        demoConnectTimer = null;
      }
      AppState.connection = {
        status: 'disconnected',
        lastCommunication: AppState.connection.lastCommunication,
        simulated: true,
        errorMessage: null,
      };
      ActivityLog.add({
        device: 'ESP32 Controller',
        action: 'Simulated ESP32 disconnected (Demo Mode)',
        status: 'warning',
        category: 'system',
        mode: 'Demo',
      });
      Notifications.show('Simulated ESP32 disconnected. Local demo controls remain available.', 'info');
      UI.renderAll();
    },
    setDeviceState(deviceId, targetState) {
      const now = new Date().toISOString();
      AppState.devices[deviceId].state = targetState;
      AppState.devices[deviceId].lastUpdated = now;
      AppState.devices[deviceId].error = null;
      this.persist();
      if (AppState.connection.status === 'connected' && AppState.connection.simulated) {
        AppState.connection.lastCommunication = now;
      }
      return { ok: true, confirmedState: targetState, lastCommunication: now };
    },
  };

  /* --------------------------------------------------------------------------
     9. Unified Device Service (Demo Mode vs Hardware Mode / esp32.js)
     -------------------------------------------------------------------------- */
  const DeviceService = {
    syncESP32Config() {
      if (!window.NexHomeESP32) return;
      window.NexHomeESP32.configure({
        baseUrl: AppState.settings.esp32BaseUrl,
        timeoutMs: AppState.settings.timeoutSec * 1000,
      });
    },

    async connect() {
      if (AppState.settings.operatingMode === 'demo') {
        await DemoController.simulateConnect();
        return;
      }

      this.syncESP32Config();

      if (!window.NexHomeESP32.isConfigured()) {
        const msg = 'No ESP32 IP address configured. Enter your controller address in Settings first.';
        AppState.connection = {
          status: 'disconnected',
          lastCommunication: null,
          simulated: false,
          errorMessage: msg,
        };
        Notifications.show(msg, 'warning', 5000);
        ActivityLog.add({
          device: 'ESP32 Controller',
          action: 'Connection failed — IP address not configured',
          status: 'error',
          category: 'system',
          mode: 'Hardware',
        });
        UI.renderAll();
        return;
      }

      AppState.connection = {
        status: 'connecting',
        lastCommunication: AppState.connection.lastCommunication,
        simulated: false,
        errorMessage: null,
      };
      UI.renderAll();

      const loadingToast = Notifications.show('Connecting to ESP32...', 'loading', 0);
      const res = await window.NexHomeESP32.connectToESP32();
      Notifications.dismiss(loadingToast);

      if (AppState.settings.operatingMode !== 'hardware') return;

      if (res.ok) {
        AppState.connection = {
          status: 'connected',
          lastCommunication: res.lastCommunication,
          simulated: false,
          errorMessage: null,
        };
        DEVICE_IDS.forEach(function (id) {
          if (res.states && (res.states[id] === 'ON' || res.states[id] === 'OFF')) {
            AppState.devices[id].state = res.states[id];
            AppState.devices[id].lastUpdated = res.lastCommunication;
            AppState.devices[id].error = null;
          }
        });
        ActivityLog.add({
          device: 'ESP32 Controller',
          action: 'ESP32 connection established at ' + AppState.settings.esp32BaseUrl,
          status: 'success',
          category: 'system',
          mode: 'Hardware',
        });
        Notifications.show('ESP32 connected successfully via Wi-Fi.', 'success');
      } else {
        AppState.connection = {
          status: 'disconnected',
          lastCommunication: AppState.connection.lastCommunication,
          simulated: false,
          errorMessage: res.error,
        };
        ActivityLog.add({
          device: 'ESP32 Controller',
          action: 'Connection failed — ' + res.error,
          status: 'error',
          category: 'system',
          mode: 'Hardware',
        });
        Notifications.show(res.error || 'Unable to connect to ESP32.', 'error', 6000);
      }

      UI.renderAll();
    },

    disconnect() {
      if (AppState.settings.operatingMode === 'demo') {
        DemoController.simulateDisconnect();
        return;
      }

      if (window.NexHomeESP32) {
        window.NexHomeESP32.disconnectFromESP32();
      }
      AppState.connection = {
        status: 'disconnected',
        lastCommunication: AppState.connection.lastCommunication,
        simulated: false,
        errorMessage: 'Disconnected manually. Hardware commands are unavailable until reconnected.',
      };
      DEVICE_IDS.forEach(function (id) {
        AppState.devices[id].pending = false;
      });
      ActivityLog.add({
        device: 'ESP32 Controller',
        action: 'ESP32 disconnected',
        status: 'warning',
        category: 'system',
        mode: 'Hardware',
      });
      Notifications.show('ESP32 disconnected.', 'info');
      UI.renderAll();
    },

    async refreshStatus() {
      if (AppState.settings.operatingMode !== 'hardware') return;
      this.syncESP32Config();

      const loadingToast = Notifications.show('Refreshing ESP32 device status...', 'loading', 0);
      const res = await window.NexHomeESP32.getDeviceStatus();
      Notifications.dismiss(loadingToast);

      if (res.ok) {
        AppState.connection.status = 'connected';
        AppState.connection.lastCommunication = res.lastCommunication;
        AppState.connection.errorMessage = null;
        DEVICE_IDS.forEach(function (id) {
          if (res.states && (res.states[id] === 'ON' || res.states[id] === 'OFF')) {
            AppState.devices[id].state = res.states[id];
            AppState.devices[id].lastUpdated = res.lastCommunication;
            AppState.devices[id].error = null;
          }
        });
        Notifications.show('Device states synchronized with ESP32.', 'success');
      } else {
        AppState.connection.status = 'disconnected';
        AppState.connection.errorMessage = res.error;
        Notifications.show(res.error || 'Unable to synchronize with ESP32.', 'error', 5500);
        ActivityLog.add({
          device: 'ESP32 Controller',
          action: 'Status sync failed — ' + res.error,
          status: 'error',
          category: 'system',
          mode: 'Hardware',
        });
      }
      UI.renderAll();
    },

    async setDevice(deviceId, targetState, options) {
      const opts = options || {};
      const deviceInfo = AppState.settings.devices[deviceId];
      const deviceLabel = deviceInfo ? deviceInfo.name : deviceId;
      const desired = targetState === 'ON' ? 'ON' : 'OFF';

      // Prevent duplicate concurrent commands for the same device
      if (AppState.devices[deviceId].pending) {
        return { ok: false, error: 'Command already in progress.' };
      }

      // DEMO MODE: Instant simulated update
      if (AppState.settings.operatingMode === 'demo') {
        const res = DemoController.setDeviceState(deviceId, desired);
        if (!opts.silent) {
          ActivityLog.add({
            device: deviceLabel,
            action: deviceLabel + ' switched ' + desired,
            status: 'success',
            mode: 'Demo',
          });
          Notifications.show(deviceLabel + ' turned ' + desired + ' successfully (Demo Mode).', 'success');
        }
        UI.renderAll();
        return res;
      }

      // HARDWARE MODE: Strict confirmed ESP32 communication
      this.syncESP32Config();

      if (AppState.connection.status !== 'connected') {
        const errMsg = !window.NexHomeESP32.isConfigured()
          ? 'ESP32 IP address is not configured. Open Settings first.'
          : 'ESP32 is currently disconnected.';
        AppState.devices[deviceId].error = errMsg + ' Command not sent.';
        if (!opts.silent) {
          ActivityLog.add({
            device: deviceLabel,
            action: 'Failed to switch ' + desired + ' — ' + errMsg,
            status: 'error',
            mode: 'Hardware',
          });
          Notifications.show(errMsg, 'error', 5000);
        }
        UI.renderAll();
        return { ok: false, error: errMsg };
      }

      AppState.devices[deviceId].pending = true;
      AppState.devices[deviceId].error = null;
      UI.renderAll();

      const hwRes =
        deviceId === 'light'
          ? await window.NexHomeESP32.controlLight(desired)
          : await window.NexHomeESP32.controlFan(desired);

      AppState.devices[deviceId].pending = false;

      if (hwRes.lastCommunication) {
        AppState.connection.lastCommunication = hwRes.lastCommunication;
      }

      if (hwRes.ok) {
        // Sync strictly with confirmed ESP32 state
        AppState.devices[deviceId].state = hwRes.confirmedState;
        AppState.devices[deviceId].lastUpdated = hwRes.lastCommunication;
        AppState.devices[deviceId].error = null;
        if (!opts.silent) {
          ActivityLog.add({
            device: deviceLabel,
            action: deviceLabel + ' switched ' + hwRes.confirmedState,
            status: 'success',
            mode: 'Hardware',
          });
          Notifications.show(deviceLabel + ' turned ' + hwRes.confirmedState + ' successfully.', 'success');
        }
      } else {
        // Sync state if ESP32 returned a valid state that differed from requested
        if (hwRes.confirmedState === 'ON' || hwRes.confirmedState === 'OFF') {
          AppState.devices[deviceId].state = hwRes.confirmedState;
          AppState.devices[deviceId].lastUpdated = hwRes.lastCommunication || new Date().toISOString();
        }
        if (!window.NexHomeESP32.getConnectionState().connected) {
          AppState.connection.status = 'disconnected';
          AppState.connection.errorMessage = hwRes.error;
        }
        const message = hwRes.error || 'Unable to communicate with the device.';
        AppState.devices[deviceId].error = message;
        if (!opts.silent) {
          ActivityLog.add({
            device: deviceLabel,
            action: 'Failed to switch ' + desired + ' — ' + message,
            status: 'error',
            mode: 'Hardware',
          });
          Notifications.show(message, 'error', 6000);
        }
      }

      UI.renderAll();
      return hwRes;
    },

    async setAllDevices(targetState) {
      if (AppState.bulkPending) return;
      const desired = targetState === 'ON' ? 'ON' : 'OFF';
      const isDemo = AppState.settings.operatingMode === 'demo';
      const lightName = AppState.settings.devices.light.name;
      const fanName = AppState.settings.devices.fan.name;

      const confirmed = await Modal.confirm({
        title: 'Turn All Devices ' + desired + '?',
        description:
          'This will send an ' + desired + ' command to both ' + lightName + ' and ' + fanName + '.',
        detail: isDemo
          ? 'Demo Mode: Both appliances will update locally as simulated devices.'
          : AppState.connection.status === 'connected'
            ? 'Hardware Mode: Commands will be sent to your ESP32 over Wi-Fi. States update only after confirmation.'
            : 'Hardware Mode Warning: ESP32 is currently disconnected, so hardware commands will fail.',
        confirmText: 'Turn All ' + desired,
        cancelText: 'Cancel',
        icon: desired === 'ON' ? 'sun' : 'power',
      });

      if (!confirmed) return;

      AppState.bulkPending = true;
      UI.renderQuickControls();

      // DEMO MODE
      if (isDemo) {
        DemoController.setDeviceState('light', desired);
        DemoController.setDeviceState('fan', desired);
        AppState.bulkPending = false;
        ActivityLog.add({
          device: 'All Devices',
          action: 'All devices switched ' + desired,
          status: 'success',
          mode: 'Demo',
        });
        Notifications.show('All devices turned ' + desired + ' successfully (Demo Mode).', 'success');
        UI.renderAll();
        return;
      }

      // HARDWARE MODE: check connection honestly before attempting
      if (AppState.connection.status !== 'connected') {
        const msg = !window.NexHomeESP32.isConfigured()
          ? 'ESP32 IP address is not configured. Open Settings to configure it.'
          : 'ESP32 is currently disconnected.';
        AppState.bulkPending = false;
        DEVICE_IDS.forEach(function (id) {
          AppState.devices[id].error = msg;
        });
        ActivityLog.add({
          device: 'All Devices',
          action: 'Failed to switch all ' + desired + ' — ' + msg,
          status: 'error',
          mode: 'Hardware',
        });
        Notifications.show(msg, 'error', 5500);
        UI.renderAll();
        return;
      }

      const loadingToast = Notifications.show('Sending ' + desired + ' command to all devices...', 'loading', 0);

      // Run sequentially so ESP32 handles requests reliably and partial failures are reported accurately
      const lightRes = await this.setDevice('light', desired, { silent: true });
      const fanRes = await this.setDevice('fan', desired, { silent: true });

      Notifications.dismiss(loadingToast);
      AppState.bulkPending = false;

      if (lightRes.ok && fanRes.ok) {
        ActivityLog.add({
          device: 'All Devices',
          action: 'All devices switched ' + desired,
          status: 'success',
          mode: 'Hardware',
        });
        Notifications.show('All devices turned ' + desired + ' successfully.', 'success');
      } else if (lightRes.ok || fanRes.ok) {
        const okName = lightRes.ok ? lightName : fanName;
        const failName = lightRes.ok ? fanName : lightName;
        const failReason = (lightRes.ok ? fanRes.error : lightRes.error) || 'No confirmation received.';
        ActivityLog.add({
          device: okName,
          action: okName + ' switched ' + desired,
          status: 'success',
          mode: 'Hardware',
        });
        ActivityLog.add({
          device: failName,
          action: 'Failed to switch ' + desired + ' — ' + failReason,
          status: 'error',
          mode: 'Hardware',
        });
        Notifications.show(
          'Partial result: ' + okName + ' turned ' + desired + ', but ' + failName + ' could not be controlled.',
          'warning',
          6500
        );
      } else {
        ActivityLog.add({
          device: 'All Devices',
          action: 'Failed to switch all devices ' + desired + ' — ESP32 did not confirm either command.',
          status: 'error',
          mode: 'Hardware',
        });
        Notifications.show(
          'Unable to control ' + lightName + ' and ' + fanName + '. Check ESP32 connection.',
          'error',
          6500
        );
      }

      UI.renderAll();
    },
  };

  /* --------------------------------------------------------------------------
     10. UI Renderer
     -------------------------------------------------------------------------- */
  const UI = {
    clockTimer: null,

    applyTheme(theme) {
      const valid = VALID_THEMES.includes(theme) ? theme : 'pastel-cloud';
      document.documentElement.setAttribute('data-theme', valid);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute(
          'content',
          valid === 'pastel-cloud'
            ? '#F6F3FA'
            : valid === 'clean-light'
              ? '#F4F7FB'
              : valid === 'midnight-slate'
                ? '#0B0D12'
                : '#080E1A'
        );
      }
    },

    getHomeInitials(name) {
      const parts = String(name || 'NH').trim().split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return (parts[0] || 'NH').slice(0, 2).toUpperCase();
    },

    startClock() {
      const timeEl = document.getElementById('live-time');
      const dateEl = document.getElementById('live-date');
      const update = function () {
        const now = new Date();
        if (timeEl) {
          timeEl.textContent = now.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
        }
        if (dateEl) {
          dateEl.textContent = now.toLocaleDateString([], {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          });
        }
      };
      update();
      if (this.clockTimer) clearInterval(this.clockTimer);
      this.clockTimer = setInterval(update, 1000);
    },

    setView(viewName) {
      const next = VALID_VIEWS.includes(viewName) ? viewName : 'dashboard';
      AppState.currentView = next;

      VALID_VIEWS.forEach(function (name) {
        const section = document.getElementById('view-' + name);
        if (section) {
          section.hidden = name !== next;
          section.classList.toggle('is-active', name === next);
        }
      });

      document.querySelectorAll('.nav-link, .mobile-nav-link').forEach(function (btn) {
        const active = btn.getAttribute('data-nav') === next;
        btn.classList.toggle('is-active', active);
        if (active) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });

      // Keep profile popover closed after navigating
      this.toggleProfilePopover(false);

      if (next === 'settings') {
        this.populateSettingsForm();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    toggleProfilePopover(forceOpen) {
      const pop = document.getElementById('profile-popover');
      const btn = document.getElementById('profile-btn');
      if (!pop || !btn) return;
      const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : pop.hidden;
      pop.hidden = !shouldOpen;
      btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    },

    renderHeaderAndProfile() {
      const isDemo = AppState.settings.operatingMode === 'demo';
      const conn = AppState.connection.status;
      const homeName = AppState.settings.homeName;
      const initials = this.getHomeInitials(homeName);

      // Home Name & Initials
      const homeLabel = document.getElementById('dashboard-home-name');
      if (homeLabel) homeLabel.textContent = homeName;
      document.getElementById('avatar-initials').textContent = initials;
      document.getElementById('popover-initials').textContent = initials;
      document.getElementById('popover-home-name').textContent = homeName;
      document.getElementById('popover-mode-desc').textContent = isDemo
        ? 'Demo Mode (Simulated)'
        : 'Hardware Mode (ESP32 Wi-Fi)';

      // Operating Mode Pill
      const modePill = document.getElementById('header-mode-pill');
      const modeLabel = document.getElementById('header-mode-label');
      modePill.classList.toggle('is-demo', isDemo);
      modePill.classList.toggle('is-hardware', !isDemo);
      modeLabel.textContent = isDemo ? 'Demo Mode' : 'Hardware Mode';
      modePill.setAttribute(
        'aria-label',
        'Current operating mode: ' + (isDemo ? 'Demo Mode' : 'Hardware Mode') + '. Click to open Settings.'
      );

      // Header Connection Chip
      const dot = document.getElementById('header-conn-dot');
      const chipText = document.getElementById('header-conn-label');
      dot.className = 'status-pulse-dot is-' + conn;
      if (conn === 'connected') {
        chipText.textContent = isDemo ? 'Simulated' : 'Connected';
      } else if (conn === 'connecting') {
        chipText.textContent = 'Connecting';
      } else {
        chipText.textContent = 'Offline';
      }

      // Popover Status Values
      const activeCount = DEVICE_IDS.filter(function (id) { return AppState.devices[id].state === 'ON'; }).length;
      document.getElementById('popover-active-count').textContent = activeCount + ' / ' + DEVICE_IDS.length;
      document.getElementById('popover-esp-status').textContent =
        conn === 'connected'
          ? isDemo ? 'Connected (Sim)' : 'Connected'
          : conn === 'connecting'
            ? 'Connecting...'
            : 'Disconnected';

      // Devices view mode badge
      const devModeTag = document.getElementById('devices-mode-tag');
      if (devModeTag) {
        devModeTag.textContent = isDemo ? 'Demo Mode' : 'Hardware Mode';
        devModeTag.className = 'tag-pill ' + (isDemo ? '' : 'tag-hardware');
      }
    },

    renderModeBanner() {
      const banner = document.getElementById('mode-banner');
      const iconEl = document.getElementById('mode-banner-icon');
      const titleEl = document.getElementById('mode-banner-title');
      const descEl = document.getElementById('mode-banner-desc');
      const actionBtn = document.getElementById('mode-banner-action');
      if (!banner) return;

      const isDemo = AppState.settings.operatingMode === 'demo';
      const conn = AppState.connection.status;

      if (isDemo) {
        banner.className = 'mode-banner is-demo';
        iconEl.innerHTML = iconSVG('info');
        titleEl.textContent = 'Demo Mode Active';
        descEl.textContent = 'All devices are simulated locally so you can safely test controls. No physical ESP32 is connected.';
        actionBtn.textContent = 'Configure Hardware';
        actionBtn.dataset.action = 'settings';
      } else if (conn === 'connected') {
        banner.className = 'mode-banner is-hardware-on';
        iconEl.innerHTML = iconSVG('wifi');
        titleEl.textContent = 'Hardware Mode — ESP32 Connected';
        descEl.textContent =
          'Communicating with ' + AppState.settings.esp32BaseUrl + ' over Wi-Fi. States update only after hardware confirmation.';
        actionBtn.textContent = 'Sync Status';
        actionBtn.dataset.action = 'sync';
      } else {
        banner.className = 'mode-banner is-hardware-off';
        iconEl.innerHTML = iconSVG('alert-triangle');
        titleEl.textContent = 'Hardware Mode — ESP32 Disconnected';
        descEl.textContent = AppState.settings.esp32BaseUrl
          ? 'Hardware commands are unavailable until your ESP32 responds at ' + AppState.settings.esp32BaseUrl + '.'
          : 'No ESP32 IP address configured yet. Add your controller address in Settings before sending commands.';
        actionBtn.textContent = AppState.settings.esp32BaseUrl ? 'Connect Now' : 'Open Settings';
        actionBtn.dataset.action = AppState.settings.esp32BaseUrl ? 'connect' : 'settings';
      }
    },

    renderStats() {
      const total = DEVICE_IDS.length;
      const onCount = DEVICE_IDS.filter(function (id) { return AppState.devices[id].state === 'ON'; }).length;
      const offCount = total - onCount;
      const isDemo = AppState.settings.operatingMode === 'demo';
      const conn = AppState.connection.status;

      document.getElementById('stat-total').textContent = String(total);
      document.getElementById('stat-on').textContent = String(onCount);
      document.getElementById('stat-off').textContent = String(offCount);

      document.getElementById('stat-on-foot').textContent =
        onCount === 0
          ? 'None currently active'
          : onCount === total
            ? 'All appliances active'
            : onCount + ' appliance running';

      document.getElementById('stat-off-foot').textContent =
        offCount === 0 ? 'All appliances ON' : offCount === total ? 'All in standby' : offCount + ' in standby';

      const espVal = document.getElementById('stat-esp-value');
      const espFoot = document.getElementById('stat-esp-foot');
      const espIcon = document.getElementById('stat-esp-icon');

      if (conn === 'connected') {
        espVal.textContent = 'Connected';
        espFoot.textContent = isDemo ? 'Simulated Wi-Fi' : 'Wi-Fi Active';
        espIcon.className = 'stat-icon stat-icon-connected';
        espIcon.innerHTML = iconSVG('wifi');
      } else if (conn === 'connecting') {
        espVal.textContent = 'Connecting...';
        espFoot.textContent = isDemo ? 'Simulating handshake' : 'Contacting ESP32';
        espIcon.className = 'stat-icon stat-icon-connecting';
        espIcon.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
      } else {
        espVal.textContent = 'Disconnected';
        espFoot.textContent = isDemo ? 'Demo mode (local)' : 'Hardware unavailable';
        espIcon.className = 'stat-icon stat-icon-muted';
        espIcon.innerHTML = iconSVG('wifi-off');
      }
    },

    buildDeviceCardHTML(deviceId) {
      const meta = AppState.settings.devices[deviceId];
      const runtime = AppState.devices[deviceId];
      const isOn = runtime.state === 'ON';
      const isPending = runtime.pending;
      const isDemo = AppState.settings.operatingMode === 'demo';
      const isLight = deviceId === 'light';
      const typeWord = isLight ? 'Light' : 'Fan';
      const iconName = isLight ? 'lightbulb' : 'fan';
      const endpoint = isLight ? 'POST /api/light' : 'POST /api/fan';

      const statusLabel = isPending
        ? 'Waiting for ESP32 confirmation...'
        : typeWord + ' is ' + (isOn ? 'ON' : 'OFF');

      const chipLabel = isPending ? 'Pending' : isDemo ? 'Simulated' : 'Hardware';
      const updatedLabel = runtime.lastUpdated
        ? 'Updated ' + formatShortTime(runtime.lastUpdated)
        : 'Not changed yet';

      const errorHtml = runtime.error
        ? '<div class="device-inline-error" role="alert">' +
            '<span class="icon-xs" aria-hidden="true">' + iconSVG('alert-circle') + '</span>' +
            '<span>' + escapeHtml(runtime.error) + '</span>' +
          '</div>'
        : '';

      return (
        '<article class="device-card' + (isOn ? ' is-on' : '') + '" data-device="' + deviceId + '">' +
          '<div class="device-card-top">' +
            '<div class="device-identity">' +
              '<div class="device-icon-orb" aria-hidden="true">' + iconSVG(iconName) + '</div>' +
              '<div class="device-meta">' +
                '<h3 class="device-name" title="' + escapeHtml(meta.name) + '">' + escapeHtml(meta.name) + '</h3>' +
                '<div class="device-location">' +
                  '<span class="icon-xs" aria-hidden="true">' + iconSVG('map-pin') + '</span>' +
                  '<span>' + escapeHtml(meta.location) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="toggle-switch" role="switch" ' +
              'aria-checked="' + (isOn ? 'true' : 'false') + '" ' +
              'aria-label="Toggle ' + escapeHtml(meta.name) + ' ' + (isOn ? 'OFF' : 'ON') + '" ' +
              'title="Toggle ' + escapeHtml(meta.name) + '" ' +
              'data-toggle-device="' + deviceId + '"' + (isPending ? ' disabled' : '') + '>' +
            '</button>' +
          '</div>' +

          '<div class="device-status-row">' +
            '<span class="device-status-text">' +
              (isPending
                ? '<span class="spinner" aria-hidden="true"></span>'
                : '<span class="device-status-dot" aria-hidden="true"></span>') +
              '<span>' + escapeHtml(statusLabel) + '</span>' +
            '</span>' +
            '<span class="device-mode-chip' + (isPending ? ' is-pending' : '') + '">' + chipLabel + '</span>' +
          '</div>' +

          '<div class="device-controls" role="group" aria-label="' + escapeHtml(meta.name) + ' power controls">' +
            '<button type="button" class="ctrl-btn' + (isOn ? ' is-active-on' : '') + '" ' +
              'data-cmd-device="' + deviceId + '" data-cmd-state="ON" ' +
              'aria-pressed="' + (isOn ? 'true' : 'false') + '" ' +
              'aria-label="Turn ' + escapeHtml(meta.name) + ' ON"' +
              (isPending ? ' disabled' : '') + '>' +
              (isPending ? '<span class="spinner" aria-hidden="true"></span>' : '<span class="icon-sm" aria-hidden="true">' + iconSVG('power') + '</span>') +
              '<span>ON</span>' +
            '</button>' +
            '<button type="button" class="ctrl-btn' + (!isOn ? ' is-active-off' : '') + '" ' +
              'data-cmd-device="' + deviceId + '" data-cmd-state="OFF" ' +
              'aria-pressed="' + (!isOn ? 'true' : 'false') + '" ' +
              'aria-label="Turn ' + escapeHtml(meta.name) + ' OFF"' +
              (isPending ? ' disabled' : '') + '>' +
              '<span class="icon-sm" aria-hidden="true">' + iconSVG('moon') + '</span>' +
              '<span>OFF</span>' +
            '</button>' +
          '</div>' +

          errorHtml +

          '<div class="device-card-foot">' +
            '<span class="device-updated">' +
              '<span class="icon-xs" aria-hidden="true">' + iconSVG('clock') + '</span>' +
              '<span>' + escapeHtml(updatedLabel) + '</span>' +
            '</span>' +
            '<span class="device-endpoint-pill" title="Future ESP32 HTTP endpoint">' + endpoint + '</span>' +
          '</div>' +
        '</article>'
      );
    },

    renderDevices() {
      // Dashboard always shows both primary appliances
      const dashGrid = document.getElementById('dashboard-devices-grid');
      if (dashGrid) {
        dashGrid.innerHTML = DEVICE_IDS.map(this.buildDeviceCardHTML, this).join('');
      }

      // Devices view respects the selected filter pill
      const devGrid = document.getElementById('devices-view-grid');
      if (devGrid) {
        const filtered = DEVICE_IDS.filter(function (id) {
          if (AppState.deviceFilter === 'on') return AppState.devices[id].state === 'ON';
          if (AppState.deviceFilter === 'off') return AppState.devices[id].state === 'OFF';
          return true;
        });
        if (filtered.length === 0) {
          devGrid.innerHTML =
            '<div class="panel-card" style="grid-column: 1 / -1;">' +
              '<div class="empty-state">' +
                '<div class="empty-icon" aria-hidden="true">' + iconSVG('layers') + '</div>' +
                '<div class="empty-title">No appliances match this filter</div>' +
                '<div class="empty-desc">Switch back to "All" to view both connected appliances.</div>' +
              '</div>' +
            '</div>';
        } else {
          devGrid.innerHTML = filtered.map(this.buildDeviceCardHTML, this).join('');
        }
      }

      // Endpoint mapping table in Devices view
      const tbody = document.getElementById('device-map-tbody');
      if (tbody) {
        tbody.innerHTML = DEVICE_IDS.map(function (id) {
          const meta = AppState.settings.devices[id];
          const state = AppState.devices[id].state;
          const endpoint = id === 'light' ? 'POST /api/light' : 'POST /api/fan';
          return (
            '<tr>' +
              '<td><strong>' + escapeHtml(meta.name) + '</strong></td>' +
              '<td>' + escapeHtml(meta.location) + '</td>' +
              '<td><code>' + endpoint + '</code></td>' +
              '<td><code>{"state":"' + (state === 'ON' ? 'OFF' : 'ON') + '"}</code></td>' +
              '<td><span class="activity-status-badge ' + (state === 'ON' ? 'is-success' : 'is-info') + '">' + state + '</span></td>' +
            '</tr>'
          );
        }).join('');
      }
    },

    renderConnection() {
      const isDemo = AppState.settings.operatingMode === 'demo';
      const conn = AppState.connection.status;

      const modeBadge = document.getElementById('esp-mode-badge');
      modeBadge.textContent = isDemo ? 'Demo Simulation' : 'Hardware Mode';
      modeBadge.className = 'tag-pill ' + (isDemo ? '' : 'tag-hardware');

      const orb = document.getElementById('conn-orb');
      const ring = document.getElementById('conn-orb-ring');
      const orbIcon = document.getElementById('conn-orb-icon');
      const title = document.getElementById('conn-state-title');
      const desc = document.getElementById('conn-state-desc');

      const connectBtn = document.getElementById('btn-esp-connect');
      const connectLabel = document.getElementById('btn-esp-connect-label');
      const disconnectBtn = document.getElementById('btn-esp-disconnect');
      const refreshBtn = document.getElementById('btn-esp-refresh');

      orb.className = 'conn-orb';
      ring.className = 'conn-orb-ring';

      if (conn === 'connected') {
        orb.classList.add('is-connected');
        ring.classList.add('is-connected');
        orbIcon.innerHTML = iconSVG('wifi');
        title.textContent = isDemo ? 'ESP32 Connected (Simulated)' : 'ESP32 Connected';
        desc.textContent = isDemo
          ? 'Simulated Wi-Fi link active. No physical ESP32 microcontroller is attached.'
          : 'Receiving confirmed HTTP responses over local Wi-Fi from your ESP32 controller.';
        connectBtn.hidden = true;
        disconnectBtn.hidden = false;
        refreshBtn.hidden = isDemo;
      } else if (conn === 'connecting') {
        orb.classList.add('is-connecting');
        ring.classList.add('is-connecting');
        orbIcon.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
        title.textContent = 'Connecting to ESP32...';
        desc.textContent = isDemo
          ? 'Running a simulated handshake in Demo Mode.'
          : 'Checking ' + AppState.settings.esp32BaseUrl + '/api/status with a ' + AppState.settings.timeoutSec + 's timeout.';
        connectBtn.hidden = false;
        connectBtn.disabled = true;
        connectLabel.textContent = 'Connecting...';
        disconnectBtn.hidden = false;
        refreshBtn.hidden = true;
      } else {
        orbIcon.innerHTML = iconSVG('wifi-off');
        title.textContent = 'ESP32 Disconnected';
        desc.textContent = AppState.connection.errorMessage
          ? AppState.connection.errorMessage
          : isDemo
            ? 'Simulated controller is offline. Hardware commands are unavailable, but local Demo Mode controls still work for testing.'
            : 'Hardware commands are unavailable until a connection to the ESP32 controller is established.';
        connectBtn.hidden = false;
        connectBtn.disabled = false;
        connectLabel.textContent = isDemo ? 'Simulate Connect' : 'Connect to ESP32';
        disconnectBtn.hidden = true;
        refreshBtn.hidden = true;
      }

      document.getElementById('conn-type-val').textContent = isDemo ? 'Wi-Fi (Simulated)' : 'Wi-Fi (HTTP)';
      document.getElementById('conn-endpoint-val').textContent = isDemo
        ? 'Local Browser Simulation'
        : AppState.settings.esp32BaseUrl || 'Not configured';
      document.getElementById('conn-last-val').textContent = formatShortTime(AppState.connection.lastCommunication);
      document.getElementById('conn-timeout-val').textContent = AppState.settings.timeoutSec + ' seconds';

      // Settings page test button helper note
      const settingsTestNote = document.getElementById('settings-conn-note');
      const settingsTestBtn = document.getElementById('btn-settings-test-conn');
      if (settingsTestNote && settingsTestBtn) {
        if (isDemo) {
          settingsTestNote.textContent = 'Switch to Hardware Mode to test a live ESP32 connection.';
          settingsTestBtn.disabled = false;
          document.getElementById('btn-settings-test-label').textContent = 'Simulate Connection';
        } else {
          settingsTestNote.textContent = AppState.settings.esp32BaseUrl
            ? 'Tests GET /api/status at ' + AppState.settings.esp32BaseUrl
            : 'Enter an ESP32 IP address and save to test.';
          settingsTestBtn.disabled = conn === 'connecting';
          document.getElementById('btn-settings-test-label').textContent =
            conn === 'connecting' ? 'Connecting...' : 'Test Connection';
        }
      }
    },

    renderQuickControls() {
      const onCount = DEVICE_IDS.filter(function (id) { return AppState.devices[id].state === 'ON'; }).length;
      const summary = document.getElementById('quick-active-summary');
      if (summary) summary.textContent = onCount + ' of ' + DEVICE_IDS.length + ' ON';

      const busy = AppState.bulkPending || AppState.devices.light.pending || AppState.devices.fan.pending;
      ['btn-all-on', 'btn-all-off', 'devices-btn-all-on', 'devices-btn-all-off'].forEach(function (id) {
        const btn = document.getElementById(id);
        if (btn) btn.disabled = busy;
      });
    },

    buildActivityItemHTML(item) {
      const isErr = item.status === 'error';
      const isWarn = item.status === 'warning';
      const isSys = item.category === 'system';
      const iconClass = isErr ? 'is-error' : isWarn ? 'is-warning' : isSys ? 'is-system' : 'is-success';
      const badgeClass = isErr ? 'is-error' : isWarn ? 'is-warning' : item.status === 'info' ? 'is-info' : 'is-success';
      const badgeText = isErr ? 'Failed' : isWarn ? 'Warning' : item.status === 'info' ? 'Info' : 'Success';
      const iconName = isErr ? 'alert-circle' : isWarn ? 'alert-triangle' : isSys ? 'wifi' : 'check-circle';

      return (
        '<div class="activity-item">' +
          '<div class="activity-left">' +
            '<span class="activity-icon ' + iconClass + '" aria-hidden="true">' + iconSVG(iconName) + '</span>' +
            '<div class="activity-body">' +
              '<div class="activity-action">' + escapeHtml(item.action) + '</div>' +
              '<div class="activity-meta">' +
                '<span>' + escapeHtml(item.device) + '</span>' +
                '<span aria-hidden="true">&middot;</span>' +
                '<span>' + escapeHtml(item.mode) + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="activity-right">' +
            '<span class="activity-status-badge ' + badgeClass + '">' + badgeText + '</span>' +
            '<span class="activity-time">' + escapeHtml(formatActivityTime(item.timestamp)) + '</span>' +
          '</div>' +
        '</div>'
      );
    },

    renderActivity() {
      const dashList = document.getElementById('dashboard-activity-list');
      const fullList = document.getElementById('full-activity-list');
      const countLabel = document.getElementById('activity-count-label');
      const clearBtn = document.getElementById('btn-clear-activity');

      if (clearBtn) {
        clearBtn.disabled = AppState.activity.length === 0;
      }

      // Dashboard shows latest 4 entries
      if (dashList) {
        const recent = AppState.activity.slice(0, 4);
        if (recent.length === 0) {
          dashList.innerHTML =
            '<div class="empty-state">' +
              '<div class="empty-icon" aria-hidden="true">' + iconSVG('activity') + '</div>' +
              '<div class="empty-title">No activity yet</div>' +
              '<div class="empty-desc">Switch a light or fan above and every action will appear here in real time.</div>' +
            '</div>';
        } else {
          dashList.innerHTML = recent.map(this.buildActivityItemHTML).join('');
        }
      }

      // Full Activity view applies filter
      if (fullList) {
        const filtered = AppState.activity.filter(function (item) {
          if (AppState.activityFilter === 'success') return item.status === 'success';
          if (AppState.activityFilter === 'error') return item.status === 'error';
          if (AppState.activityFilter === 'system') return item.category === 'system';
          return true;
        });

        if (countLabel) {
          countLabel.textContent = filtered.length + (filtered.length === 1 ? ' entry' : ' entries');
        }

        if (filtered.length === 0) {
          fullList.innerHTML =
            '<div class="empty-state">' +
              '<div class="empty-icon" aria-hidden="true">' + iconSVG('activity') + '</div>' +
              '<div class="empty-title">' +
                (AppState.activity.length === 0 ? 'Activity history is empty' : 'No matching events') +
              '</div>' +
              '<div class="empty-desc">' +
                (AppState.activity.length === 0
                  ? 'Appliance controls and ESP32 connection events will be logged here automatically.'
                  : 'Try selecting a different filter pill above.') +
              '</div>' +
            '</div>';
        } else {
          fullList.innerHTML = filtered.map(this.buildActivityItemHTML).join('');
        }
      }
    },

    populateSettingsForm() {
      const s = AppState.settings;
      document.getElementById('input-home-name').value = s.homeName;
      document.getElementById('input-light-name').value = s.devices.light.name;
      document.getElementById('input-light-location').value = s.devices.light.location;
      document.getElementById('input-fan-name').value = s.devices.fan.name;
      document.getElementById('input-fan-location').value = s.devices.fan.location;
      document.getElementById('input-esp-ip').value = s.esp32BaseUrl;
      document.getElementById('input-esp-timeout').value = String(s.timeoutSec);
      document.getElementById('input-esp-timeout-range').value = String(s.timeoutSec);

      const themeInput = document.querySelector('input[name="theme"][value="' + s.theme + '"]');
      if (themeInput) themeInput.checked = true;

      const modeInput = document.querySelector('input[name="operatingMode"][value="' + s.operatingMode + '"]');
      if (modeInput) modeInput.checked = true;

      const errEl = document.getElementById('esp-ip-error');
      errEl.hidden = true;
      errEl.textContent = '';

      document.getElementById('settings-dirty-note').textContent = 'Settings are saved locally in your browser.';
    },

    renderAll() {
      this.renderHeaderAndProfile();
      this.renderModeBanner();
      this.renderStats();
      this.renderDevices();
      this.renderConnection();
      this.renderQuickControls();
      this.renderActivity();
    },
  };

  /* --------------------------------------------------------------------------
     11. Event Handlers & Bootstrap
     -------------------------------------------------------------------------- */
  function saveSettingsFromForm(event) {
    event.preventDefault();

    const errEl = document.getElementById('esp-ip-error');
    errEl.hidden = true;
    errEl.textContent = '';

    const homeName = document.getElementById('input-home-name').value.trim() || DEFAULT_SETTINGS.homeName;
    const lightName = document.getElementById('input-light-name').value.trim() || DEFAULT_SETTINGS.devices.light.name;
    const lightLoc = document.getElementById('input-light-location').value.trim() || DEFAULT_SETTINGS.devices.light.location;
    const fanName = document.getElementById('input-fan-name').value.trim() || DEFAULT_SETTINGS.devices.fan.name;
    const fanLoc = document.getElementById('input-fan-location').value.trim() || DEFAULT_SETTINGS.devices.fan.location;

    const themeChecked = document.querySelector('input[name="theme"]:checked');
    const modeChecked = document.querySelector('input[name="operatingMode"]:checked');
    const nextTheme = themeChecked && VALID_THEMES.includes(themeChecked.value) ? themeChecked.value : 'pastel-cloud';
    const nextMode = modeChecked && modeChecked.value === 'hardware' ? 'hardware' : 'demo';

    const rawIp = document.getElementById('input-esp-ip').value.trim();
    let normalizedUrl = '';
    if (rawIp) {
      const check = window.NexHomeESP32.normalizeBaseUrl(rawIp);
      if (!check.ok) {
        errEl.textContent = check.error;
        errEl.hidden = false;
        document.getElementById('input-esp-ip').focus();
        Notifications.show(check.error, 'error', 5000);
        return;
      }
      normalizedUrl = check.url;
    }

    const rawTimeout = Number(document.getElementById('input-esp-timeout').value);
    const timeoutSec = Number.isFinite(rawTimeout) ? Math.min(20, Math.max(2, Math.round(rawTimeout))) : 5;

    const prevMode = AppState.settings.operatingMode;
    const prevUrl = AppState.settings.esp32BaseUrl;

    AppState.settings = {
      homeName: homeName,
      theme: nextTheme,
      operatingMode: nextMode,
      esp32BaseUrl: normalizedUrl,
      timeoutSec: timeoutSec,
      devices: {
        light: { name: lightName, location: lightLoc },
        fan: { name: fanName, location: fanLoc },
      },
    };

    Storage.write(STORAGE_KEYS.settings, AppState.settings);
    UI.applyTheme(nextTheme);
    DeviceService.syncESP32Config();

    // Handle operating mode transition honestly (never carry simulated connection into Hardware Mode)
    if (prevMode !== nextMode) {
      if (demoConnectTimer) {
        clearTimeout(demoConnectTimer);
        demoConnectTimer = null;
      }
      if (window.NexHomeESP32) {
        window.NexHomeESP32.disconnectFromESP32();
      }
      if (nextMode === 'hardware') {
        AppState.connection = {
          status: 'disconnected',
          lastCommunication: null,
          simulated: false,
          errorMessage: normalizedUrl
            ? 'Hardware Mode enabled. Click "Connect to ESP32" to verify live Wi-Fi communication.'
            : 'No ESP32 IP address configured. Add your ESP32 address to connect.',
        };
        // Reset displayed states until hardware actually confirms them
        DEVICE_IDS.forEach(function (id) {
          AppState.devices[id] = { state: 'OFF', lastUpdated: null, pending: false, error: null };
        });
        ActivityLog.add({
          device: 'System',
          action: 'Switched to Hardware Mode (awaiting real ESP32 connection)',
          status: 'info',
          category: 'system',
          mode: 'Hardware',
        });
      } else {
        AppState.connection = {
          status: 'disconnected',
          lastCommunication: null,
          simulated: true,
          errorMessage: null,
        };
        DemoController.loadIntoUI();
        ActivityLog.add({
          device: 'System',
          action: 'Switched to Demo Mode (simulated local devices)',
          status: 'info',
          category: 'system',
          mode: 'Demo',
        });
      }
    } else if (nextMode === 'hardware' && prevUrl !== normalizedUrl) {
      AppState.connection = {
        status: 'disconnected',
        lastCommunication: null,
        simulated: false,
        errorMessage: normalizedUrl
          ? 'Controller address updated. Click "Connect to ESP32" to verify.'
          : 'ESP32 IP address cleared. Hardware commands are unavailable.',
      };
    }

    UI.populateSettingsForm();
    UI.renderAll();
    Notifications.show('Settings saved successfully.', 'success');
    document.getElementById('settings-dirty-note').textContent = 'All changes saved.';
  }

  async function restoreDefaultSettings() {
    const confirmed = await Modal.confirm({
      title: 'Restore Default Settings?',
      description: 'This resets your home name, device names, locations, theme, ESP32 address, timeout, and switches back to Demo Mode.',
      detail: 'Your activity log will be preserved unless you clear it separately.',
      confirmText: 'Restore Defaults',
      cancelText: 'Cancel',
      danger: true,
    });

    if (!confirmed) return;

    if (window.NexHomeESP32) window.NexHomeESP32.disconnectFromESP32();
    AppState.settings = cloneDefaults();
    Storage.write(STORAGE_KEYS.settings, AppState.settings);
    UI.applyTheme(AppState.settings.theme);
    DeviceService.syncESP32Config();

    AppState.connection = {
      status: 'disconnected',
      lastCommunication: null,
      simulated: true,
      errorMessage: null,
    };
    DemoController.loadIntoUI();

    ActivityLog.add({
      device: 'System',
      action: 'Settings restored to defaults',
      status: 'info',
      category: 'system',
      mode: 'Demo',
    });

    UI.populateSettingsForm();
    UI.renderAll();
    Notifications.show('Default settings restored.', 'info');
  }

  function wireEvents() {
    // Primary Navigation (header, mobile bar, links, popover)
    document.addEventListener('click', function (e) {
      const navTarget = e.target.closest('[data-nav]');
      if (navTarget) {
        e.preventDefault();
        UI.setView(navTarget.getAttribute('data-nav'));
        return;
      }

      // Close profile popover when clicking outside
      const pop = document.getElementById('profile-popover');
      if (pop && !pop.hidden && !e.target.closest('.profile-wrap')) {
        UI.toggleProfilePopover(false);
      }

      // Device ON/OFF button commands (delegated across Dashboard & Devices views)
      const cmdBtn = e.target.closest('[data-cmd-device]');
      if (cmdBtn) {
        const deviceId = cmdBtn.getAttribute('data-cmd-device');
        const state = cmdBtn.getAttribute('data-cmd-state');
        DeviceService.setDevice(deviceId, state);
        return;
      }

      // Accessible toggle switch
      const toggleBtn = e.target.closest('[data-toggle-device]');
      if (toggleBtn) {
        const deviceId = toggleBtn.getAttribute('data-toggle-device');
        const nextState = AppState.devices[deviceId].state === 'ON' ? 'OFF' : 'ON';
        DeviceService.setDevice(deviceId, nextState);
      }
    });

    // Header shortcuts
    document.getElementById('header-mode-pill').addEventListener('click', function () {
      UI.setView('settings');
    });
    document.getElementById('header-conn-chip').addEventListener('click', function () {
      UI.setView('dashboard');
      const panel = document.getElementById('esp32-panel');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    document.getElementById('profile-btn').addEventListener('click', function () {
      UI.toggleProfilePopover();
    });

    // Mode Banner Action
    document.getElementById('mode-banner-action').addEventListener('click', function (e) {
      const act = e.currentTarget.dataset.action;
      if (act === 'connect') DeviceService.connect();
      else if (act === 'sync') DeviceService.refreshStatus();
      else UI.setView('settings');
    });

    // ESP32 Panel Buttons
    document.getElementById('btn-esp-connect').addEventListener('click', function () {
      DeviceService.connect();
    });
    document.getElementById('btn-esp-disconnect').addEventListener('click', function () {
      DeviceService.disconnect();
    });
    document.getElementById('btn-esp-refresh').addEventListener('click', function () {
      DeviceService.refreshStatus();
    });

    // Quick Controls (Dashboard + Devices view)
    ['btn-all-on', 'devices-btn-all-on'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () {
        DeviceService.setAllDevices('ON');
      });
    });
    ['btn-all-off', 'devices-btn-all-off'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () {
        DeviceService.setAllDevices('OFF');
      });
    });

    // Device Filters
    document.querySelectorAll('[data-device-filter]').forEach(function (pill) {
      pill.addEventListener('click', function () {
        AppState.deviceFilter = pill.getAttribute('data-device-filter');
        document.querySelectorAll('[data-device-filter]').forEach(function (p) {
          p.classList.toggle('is-active', p === pill);
        });
        UI.renderDevices();
      });
    });

    // Activity Filters
    document.querySelectorAll('[data-activity-filter]').forEach(function (pill) {
      pill.addEventListener('click', function () {
        AppState.activityFilter = pill.getAttribute('data-activity-filter');
        document.querySelectorAll('[data-activity-filter]').forEach(function (p) {
          p.classList.toggle('is-active', p === pill);
        });
        UI.renderActivity();
      });
    });

    // Clear Activity History
    document.getElementById('btn-clear-activity').addEventListener('click', async function () {
      if (AppState.activity.length === 0) return;
      const confirmed = await Modal.confirm({
        title: 'Clear Activity History?',
        description: 'All ' + AppState.activity.length + ' logged events will be permanently removed from this browser.',
        confirmText: 'Clear History',
        cancelText: 'Keep Logs',
        danger: true,
        icon: 'trash',
      });
      if (confirmed) {
        ActivityLog.clear();
        Notifications.show('Activity history cleared.', 'info');
      }
    });

    // Settings Form Events
    const form = document.getElementById('settings-form');
    form.addEventListener('submit', saveSettingsFromForm);

    form.addEventListener('input', function () {
      document.getElementById('settings-dirty-note').textContent = 'You have unsaved changes.';
    });

    // Live theme preview when clicking a swatch
    document.querySelectorAll('input[name="theme"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        UI.applyTheme(radio.value);
      });
    });

    // Sync timeout range slider & numeric input
    const rangeInput = document.getElementById('input-esp-timeout-range');
    const numInput = document.getElementById('input-esp-timeout');
    rangeInput.addEventListener('input', function () {
      numInput.value = rangeInput.value;
    });
    numInput.addEventListener('input', function () {
      const val = Math.min(20, Math.max(2, Number(numInput.value) || 5));
      rangeInput.value = String(val);
    });

    document.getElementById('btn-settings-cancel').addEventListener('click', function () {
      UI.applyTheme(AppState.settings.theme);
      UI.populateSettingsForm();
      Notifications.show('Unsaved changes discarded.', 'info');
    });

    document.getElementById('btn-restore-defaults').addEventListener('click', restoreDefaultSettings);

    document.getElementById('btn-settings-test-conn').addEventListener('click', function () {
      if (AppState.settings.operatingMode === 'demo') {
        DemoController.simulateConnect();
        return;
      }
      // Validate unsaved IP before testing
      const rawIp = document.getElementById('input-esp-ip').value.trim();
      const errEl = document.getElementById('esp-ip-error');
      const check = window.NexHomeESP32.normalizeBaseUrl(rawIp);
      if (!check.ok) {
        errEl.textContent = check.error;
        errEl.hidden = false;
        Notifications.show(check.error, 'warning', 5000);
        return;
      }
      errEl.hidden = true;
      AppState.settings.esp32BaseUrl = check.url;
      AppState.settings.timeoutSec = Math.min(20, Math.max(2, Number(numInput.value) || 5));
      Storage.write(STORAGE_KEYS.settings, AppState.settings);
      DeviceService.connect();
    });

    // Escape closes profile popover
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        UI.toggleProfilePopover(false);
      }
    });
  }

  function init() {
    hydrateIcons(document);
    Notifications.init();
    Modal.init();
    ActivityLog.load();
    UI.applyTheme(AppState.settings.theme);
    DeviceService.syncESP32Config();

    if (AppState.settings.operatingMode === 'demo') {
      AppState.connection = {
        status: 'disconnected',
        lastCommunication: null,
        simulated: true,
        errorMessage: null,
      };
      DemoController.loadIntoUI();
    } else {
      AppState.connection = {
        status: 'disconnected',
        lastCommunication: null,
        simulated: false,
        errorMessage: AppState.settings.esp32BaseUrl
          ? 'Hardware Mode active. Click "Connect to ESP32" to verify live Wi-Fi communication.'
          : 'No ESP32 IP address configured. Open Settings to configure your controller.',
      };
    }

    UI.startClock();
    UI.populateSettingsForm();
    UI.renderAll();
    wireEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
