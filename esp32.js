/* ============================================================================
   NEXHOME — ESP32 Wi-Fi Hardware Communication Module (esp32.js)
   ----------------------------------------------------------------------------
   PURPOSE:
   Isolates all future HTTP communication with a physical ESP32 microcontroller
   from the UI and Demo Mode logic.

   NO FAKE HARDWARE RESPONSES:
   Every function in this module performs real HTTP fetch requests against the
   configured ESP32 base URL. No IP address is hardcoded. When the ESP32 is
   unconfigured, unreachable, times out, or returns invalid data, functions
   return honest failure objects so the UI never displays false success.

   EXPECTED ESP32 FIRMWARE API CONTRACT:
     GET  /api/status
          Response JSON: { "light": "ON" | "OFF", "fan": "ON" | "OFF" }

     POST /api/light
          Request JSON:  { "state": "ON" | "OFF" }
          Response JSON: { "device": "light", "state": "ON" | "OFF" }
          (Also accepts { "light": "ON" | "OFF" } for convenience.)

     POST /api/fan
          Request JSON:  { "state": "ON" | "OFF" }
          Response JSON: { "device": "fan", "state": "ON" | "OFF" }
          (Also accepts { "fan": "ON" | "OFF" } for convenience.)

   REQUIRED CORS CONFIGURATION ON THE ESP32:
     Because browsers block cross-origin requests by default, the ESP32 web
     server must include these headers on GET, POST, and OPTIONS responses:
       Access-Control-Allow-Origin: *        (or your dashboard's exact origin)
       Access-Control-Allow-Methods: GET, POST, OPTIONS
       Access-Control-Allow-Headers: Content-Type
     Handle HTTP OPTIONS preflight requests with status 204 (No Content).

   MIXED-CONTENT NOTE:
     If you host this dashboard on https://, browsers block plain http:// calls
     to a local ESP32 IP. Serve the dashboard over http:// (or localhost) on
     the same LAN, or enable TLS on your ESP32 / reverse proxy.
   ============================================================================ */

(function (global) {
  'use strict';

  const ENDPOINTS = Object.freeze({
    status: '/api/status',
    light: '/api/light',
    fan: '/api/fan',
  });

  // Internal module state (never contains a hardcoded IP address)
  const state = {
    baseUrl: '',
    timeoutMs: 5000,
    connected: false,
    lastCommunication: null,
    pendingDevices: {
      light: false,
      fan: false,
    },
    activeControllers: new Set(),
  };

  /**
   * Validates and normalizes a user-supplied ESP32 IP address, hostname, or URL.
   * Rejects empty values and unsupported protocols.
   *
   * @param {string} rawInput - e.g. "192.168.x.x", "nexhome.local", or "http://..."
   * @returns {{ ok: boolean, url: string, error: string | null }}
   */
  function normalizeBaseUrl(rawInput) {
    const trimmed = String(rawInput || '').trim();

    if (!trimmed) {
      return {
        ok: false,
        url: '',
        error: 'No ESP32 IP address or base URL is configured.',
      };
    }

    // Add http:// if the user supplied only an IP address or hostname
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : 'http://' + trimmed;

    try {
      const parsed = new URL(withProtocol);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return {
          ok: false,
          url: '',
          error: 'Only http:// or https:// addresses are supported.',
        };
      }
      if (!parsed.hostname) {
        return {
          ok: false,
          url: '',
          error: 'Please enter a valid IP address or hostname.',
        };
      }
      // Strip trailing slash and any stray path/query so endpoint joining stays clean
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      const normalized = parsed.origin + (cleanPath && cleanPath !== '/' ? cleanPath : '');
      return { ok: true, url: normalized, error: null };
    } catch (_err) {
      return {
        ok: false,
        url: '',
        error: 'Invalid address format. Enter a local IP address or hostname (for example, nexhome.local).',
      };
    }
  }

  /**
   * Updates the ESP32 module configuration.
   * Changing the base URL automatically resets the live connected flag so the
   * app never assumes a new address is connected without checking /api/status.
   *
   * @param {{ baseUrl?: string, timeoutMs?: number }} config
   */
  function configure(config) {
    if (!config || typeof config !== 'object') return getConfig();

    if (Object.prototype.hasOwnProperty.call(config, 'baseUrl')) {
      const raw = String(config.baseUrl || '').trim();
      const nextUrl = raw ? normalizeBaseUrl(raw).url : '';
      if (nextUrl !== state.baseUrl) {
        state.baseUrl = nextUrl;
        state.connected = false;
        state.lastCommunication = null;
      }
    }

    if (Object.prototype.hasOwnProperty.call(config, 'timeoutMs')) {
      const parsed = Number(config.timeoutMs);
      if (Number.isFinite(parsed)) {
        state.timeoutMs = Math.min(20000, Math.max(2000, Math.round(parsed)));
      }
    }

    return getConfig();
  }

  function isConfigured() {
    return Boolean(state.baseUrl);
  }

  function getConfig() {
    return {
      baseUrl: state.baseUrl,
      timeoutMs: state.timeoutMs,
      endpoints: Object.assign({}, ENDPOINTS),
    };
  }

  function getConnectionState() {
    return {
      connected: state.connected,
      lastCommunication: state.lastCommunication,
      baseUrl: state.baseUrl,
    };
  }

  /**
   * Normalizes "ON" / "OFF" values (case-insensitive) from user or firmware.
   * Returns null if unrecognized.
   */
  function parseBinaryState(value) {
    if (typeof value === 'boolean') return value ? 'ON' : 'OFF';
    if (typeof value === 'number') return value === 1 ? 'ON' : value === 0 ? 'OFF' : null;
    if (typeof value === 'string') {
      const upper = value.trim().toUpperCase();
      if (upper === 'ON' || upper === '1' || upper === 'TRUE') return 'ON';
      if (upper === 'OFF' || upper === '0' || upper === 'FALSE') return 'OFF';
    }
    return null;
  }

  /**
   * Builds a clear, user-friendly explanation for fetch/network failures.
   */
  function describeRequestError(err, endpointUrl) {
    if (err && err.name === 'AbortError') {
      const seconds = Math.round(state.timeoutMs / 1000);
      return 'Request timed out after ' + seconds + 's. Check that the ESP32 is powered on and reachable.';
    }

    if (
      typeof window !== 'undefined' &&
      window.location &&
      window.location.protocol === 'https:' &&
      endpointUrl.startsWith('http://')
    ) {
      return 'Browser blocked an HTTP request from an HTTPS page (mixed content). Open this dashboard over http:// or localhost when connecting to a local ESP32.';
    }

    return 'Unable to reach ESP32 at ' + state.baseUrl + '. Verify Wi-Fi connectivity, IP address, and CORS headers on the ESP32 firmware.';
  }

  /**
   * Core HTTP request helper with AbortController timeout and strict JSON validation.
   */
  async function requestJSON(path, options) {
    if (!state.baseUrl) {
      return {
        ok: false,
        data: null,
        error: 'ESP32 IP address is not configured. Open Settings to enter your controller address.',
        code: 'NOT_CONFIGURED',
      };
    }

    const url = state.baseUrl + path;
    const controller = new AbortController();
    state.activeControllers.add(controller);

    const timer = setTimeout(function () {
      controller.abort();
    }, state.timeoutMs);

    try {
      const fetchOptions = Object.assign(
        {
          method: 'GET',
          mode: 'cors',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
          },
        },
        options || {}
      );

      if (fetchOptions.body && !fetchOptions.headers['Content-Type']) {
        fetchOptions.headers = Object.assign({}, fetchOptions.headers, {
          'Content-Type': 'application/json',
        });
      }

      const response = await fetch(url, fetchOptions);

      if (!response.ok) {
        return {
          ok: false,
          data: null,
          error: 'ESP32 returned HTTP ' + response.status + ' (' + (response.statusText || 'Error') + ') for ' + path + '.',
          code: 'HTTP_ERROR',
          status: response.status,
        };
      }

      let data;
      try {
        data = await response.json();
      } catch (_parseErr) {
        return {
          ok: false,
          data: null,
          error: 'ESP32 responded without valid JSON for ' + path + '. Check firmware response formatting.',
          code: 'INVALID_JSON',
        };
      }

      state.lastCommunication = new Date().toISOString();
      return {
        ok: true,
        data: data,
        error: null,
        code: 'OK',
        lastCommunication: state.lastCommunication,
      };
    } catch (err) {
      return {
        ok: false,
        data: null,
        error: describeRequestError(err, url),
        code: err && err.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      };
    } finally {
      clearTimeout(timer);
      state.activeControllers.delete(controller);
    }
  }

  /**
   * Establishes and verifies a connection with the physical ESP32 via GET /api/status.
   * Only marks connected=true if the ESP32 responds with valid device state JSON.
   */
  async function connectToESP32() {
    if (!state.baseUrl) {
      state.connected = false;
      return {
        ok: false,
        connected: false,
        states: null,
        error: 'ESP32 IP address is not configured. Add your ESP32 address in Settings first.',
        code: 'NOT_CONFIGURED',
      };
    }

    const result = await getDeviceStatus();
    if (!result.ok) {
      state.connected = false;
      return {
        ok: false,
        connected: false,
        states: null,
        error: result.error,
        code: result.code,
      };
    }

    state.connected = true;
    return {
      ok: true,
      connected: true,
      states: result.states,
      lastCommunication: result.lastCommunication,
      endpoint: state.baseUrl,
      error: null,
    };
  }

  /**
   * Aborts any in-flight hardware requests and resets connection state.
   */
  function disconnectFromESP32() {
    state.activeControllers.forEach(function (controller) {
      try {
        controller.abort();
      } catch (_err) {
        // Ignore abort errors
      }
    });
    state.activeControllers.clear();
    state.pendingDevices.light = false;
    state.pendingDevices.fan = false;
    state.connected = false;

    return {
      ok: true,
      connected: false,
    };
  }

  /**
   * Fetches the current hardware states of all appliances via GET /api/status.
   */
  async function getDeviceStatus() {
    const res = await requestJSON(ENDPOINTS.status, { method: 'GET' });
    if (!res.ok) {
      state.connected = false;
      return {
        ok: false,
        states: null,
        error: res.error,
        code: res.code,
      };
    }

    const raw = res.data || {};
    const lightState = parseBinaryState(raw.light);
    const fanState = parseBinaryState(raw.fan);

    if (lightState === null && fanState === null) {
      state.connected = false;
      return {
        ok: false,
        states: null,
        error: 'Unexpected /api/status JSON format. Expected {"light":"ON|OFF","fan":"ON|OFF"}.',
        code: 'INVALID_PAYLOAD',
      };
    }

    state.connected = true;
    return {
      ok: true,
      states: {
        light: lightState,
        fan: fanState,
      },
      lastCommunication: res.lastCommunication,
      error: null,
    };
  }

  /**
   * Internal helper to send POST /api/<device> with {"state": "ON" | "OFF"}.
   * Enforces per-device pending lock and returns only firmware-confirmed state.
   */
  async function sendDeviceCommand(deviceId, desiredState) {
    const target = parseBinaryState(desiredState);
    if (!target) {
      return {
        ok: false,
        device: deviceId,
        confirmedState: null,
        error: 'Invalid command state. Expected "ON" or "OFF".',
        code: 'INVALID_STATE',
      };
    }

    if (!state.baseUrl) {
      return {
        ok: false,
        device: deviceId,
        confirmedState: null,
        error: 'ESP32 IP address is not configured. Open Settings to configure your controller.',
        code: 'NOT_CONFIGURED',
      };
    }

    if (!state.connected) {
      return {
        ok: false,
        device: deviceId,
        confirmedState: null,
        error: 'ESP32 is currently disconnected. Connect to the controller before sending commands.',
        code: 'DISCONNECTED',
      };
    }

    if (state.pendingDevices[deviceId]) {
      return {
        ok: false,
        device: deviceId,
        confirmedState: null,
        error: 'A command is already pending for this device. Please wait.',
        code: 'PENDING',
      };
    }

    const endpoint = ENDPOINTS[deviceId];
    state.pendingDevices[deviceId] = true;

    try {
      const res = await requestJSON(endpoint, {
        method: 'POST',
        body: JSON.stringify({ state: target }),
      });

      if (!res.ok) {
        if (res.code === 'NETWORK_ERROR' || res.code === 'TIMEOUT') {
          state.connected = false;
        }
        return {
          ok: false,
          device: deviceId,
          confirmedState: null,
          error: res.error,
          code: res.code,
        };
      }

      const raw = res.data || {};
      const confirmed =
        parseBinaryState(raw.state) !== null
          ? parseBinaryState(raw.state)
          : parseBinaryState(raw[deviceId]);

      if (confirmed === null) {
        return {
          ok: false,
          device: deviceId,
          confirmedState: null,
          error: 'ESP32 did not confirm the resulting state. Expected JSON containing {"state":"ON|OFF"}.',
          code: 'UNCONFIRMED_RESPONSE',
          lastCommunication: res.lastCommunication,
        };
      }

      if (confirmed !== target) {
        return {
          ok: false,
          device: deviceId,
          confirmedState: confirmed,
          error: 'ESP32 reported state ' + confirmed + ' instead of requested ' + target + '.',
          code: 'STATE_MISMATCH',
          lastCommunication: res.lastCommunication,
        };
      }

      return {
        ok: true,
        device: deviceId,
        confirmedState: confirmed,
        lastCommunication: res.lastCommunication,
        error: null,
      };
    } finally {
      state.pendingDevices[deviceId] = false;
    }
  }

  /**
   * Sends an ON/OFF command to the physical Light endpoint.
   * @param {'ON'|'OFF'} desiredState
   */
  function controlLight(desiredState) {
    return sendDeviceCommand('light', desiredState);
  }

  /**
   * Sends an ON/OFF command to the physical Fan endpoint.
   * @param {'ON'|'OFF'} desiredState
   */
  function controlFan(desiredState) {
    return sendDeviceCommand('fan', desiredState);
  }

  /**
   * Controls both appliances sequentially (safer for single-threaded ESP32 web
   * servers) and reports exact per-device outcomes including partial failures.
   *
   * @param {'ON'|'OFF'} desiredState
   */
  async function controlAllDevices(desiredState) {
    const target = parseBinaryState(desiredState);
    if (!target) {
      return {
        ok: false,
        partial: false,
        results: {},
        error: 'Invalid command state. Expected "ON" or "OFF".',
      };
    }

    const lightResult = await controlLight(target);
    const fanResult = await controlFan(target);

    const results = {
      light: lightResult,
      fan: fanResult,
    };

    const succeeded = [lightResult, fanResult].filter(function (r) { return r.ok; }).length;

    return {
      ok: succeeded === 2,
      partial: succeeded === 1,
      noneSucceeded: succeeded === 0,
      results: results,
      targetState: target,
    };
  }

  // Export clean public API on window
  global.NexHomeESP32 = Object.freeze({
    ENDPOINTS: ENDPOINTS,
    normalizeBaseUrl: normalizeBaseUrl,
    configure: configure,
    isConfigured: isConfigured,
    getConfig: getConfig,
    getConnectionState: getConnectionState,
    connectToESP32: connectToESP32,
    disconnectFromESP32: disconnectFromESP32,
    getDeviceStatus: getDeviceStatus,
    controlLight: controlLight,
    controlFan: controlFan,
    controlAllDevices: controlAllDevices,
  });
})(window);
