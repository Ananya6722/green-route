'use strict';

const TELEMETRY_TIMEOUT_MS = 500;
const WARN_COOLDOWN_MS = 10_000;

let lastWarnTimestamp = 0;

/**
 * Logs a short warning at most once every 10 seconds so a down telemetry
 * service never floods the proxy logs.
 *
 * @param {unknown} error
 */
function logRateLimitedWarning(error) {
  const now = Date.now();
  if (now - lastWarnTimestamp < WARN_COOLDOWN_MS) {
    return;
  }

  lastWarnTimestamp = now;
  const reason = error && error.name === 'AbortError'
    ? 'request timed out after 500ms'
    : (error && error.message) || String(error);

  console.warn(`[green-route] Telemetry unavailable: ${reason}`);
}

/**
 * Sends a single request metric event to TELEMETRY_URL without blocking
 * the HTTP response. All errors are swallowed.
 *
 * @param {string} telemetryUrl
 * @param {object} event
 */
function sendTelemetry(telemetryUrl, event) {
  if (!telemetryUrl) {
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TELEMETRY_TIMEOUT_MS);

  // Allow the process to exit naturally if this timer is the only thing left.
  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  fetch(telemetryUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(event),
    signal: controller.signal,
  })
    .then((res) => {
      // Drain/cancel the response body so the underlying socket can be reused immediately.
      if (res.body && typeof res.body.cancel === 'function') {
        res.body.cancel().catch(() => {});
      }
      if (!res.ok) {
        logRateLimitedWarning(new Error(`HTTP ${res.status}`));
      }
    })
    .catch((err) => {
      logRateLimitedWarning(err);
    })
    .finally(() => {
      clearTimeout(timer);
    });
}

module.exports = {
  sendTelemetry,
};
