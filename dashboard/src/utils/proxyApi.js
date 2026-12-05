export const PROXY_BASE_URL = 'http://localhost:3000';

/**
 * Formats a byte count into a readable B / KB / MB string.
 */
export function formatBytes(bytes) {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
    return '— KB';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Splits a byte count into { value, unit } for KPI card display.
 */
export function splitBytesUnit(bytes) {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
    return { value: null, unit: 'KB / MB' };
  }
  if (bytes < 1024) {
    return { value: String(bytes), unit: 'B' };
  }
  if (bytes < 1024 * 1024) {
    return { value: (bytes / 1024).toFixed(1), unit: 'KB' };
  }
  return { value: (bytes / (1024 * 1024)).toFixed(2), unit: 'MB' };
}

function parseOptionalNumber(headerValue) {
  if (headerValue === null || headerValue === undefined || headerValue === '') {
    return null;
  }
  const num = Number(headerValue);
  return Number.isFinite(num) ? num : null;
}

/**
 * Checks whether the Green-Route proxy is reachable at /__health.
 */
export async function checkProxyHealth(signal) {
  try {
    const res = await fetch(`${PROXY_BASE_URL}/__health`, { signal });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Fetches /api/records from the Green-Route proxy (ON or ?gr=off),
 * measures request duration via performance.now(), and reads proxy headers.
 */
export async function fetchProxyRecords({ raw = false } = {}) {
  const endpoint = raw ? '/api/records?gr=off' : '/api/records';
  const url = `${PROXY_BASE_URL}${endpoint}`;

  const startMs = performance.now();
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(
      `Cannot reach Green-Route proxy at ${PROXY_BASE_URL}. Make sure the proxy service is running on port 3000.`
    );
  }

  const bodyText = await response.text();
  const clientDurationMs = Number((performance.now() - startMs).toFixed(2));

  if (!response.ok) {
    let detail = `Proxy returned HTTP ${response.status}`;
    try {
      const parsedError = JSON.parse(bodyText);
      if (parsedError?.error) {
        detail = parsedError.details
          ? `${parsedError.error}: ${parsedError.details}`
          : parsedError.error;
      }
    } catch {
      // Non-JSON error response; keep status detail.
    }
    throw new Error(detail);
  }

  const mode = response.headers.get('X-GreenRoute-Mode');
  const headerOriginal = parseOptionalNumber(
    response.headers.get('X-GreenRoute-Bytes-Original')
  );
  const headerOptimized = parseOptionalNumber(
    response.headers.get('X-GreenRoute-Bytes-Optimized')
  );
  const proxyDurationMs = parseOptionalNumber(
    response.headers.get('X-GreenRoute-Duration-Ms')
  );
  const pruneMs = parseOptionalNumber(
    response.headers.get('X-GreenRoute-Prune-Ms')
  );

  const fallbackBytes = new Blob([bodyText]).size;
  const originalBytes = headerOriginal ?? fallbackBytes;
  const optimizedBytes = headerOptimized ?? fallbackBytes;

  return {
    endpoint,
    mode: mode || (raw ? 'off' : 'on'),
    originalBytes,
    optimizedBytes,
    clientDurationMs,
    proxyDurationMs,
    pruneMs,
    receivedAt: new Date().toLocaleTimeString(),
  };
}
