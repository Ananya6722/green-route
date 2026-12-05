'use strict';

const express = require('express');
const cors = require('cors');

const { pruneWithReport } = require('./prune');
const {
  selectEncoding,
  compressBrotli,
  compressBuffer,
  gzipBaselineSize,
} = require('./compress');
const { optimizeMedia } = require('./media');
const { sendTelemetry } = require('./telemetry');

const PORT = Number(process.env.PORT) || 3000;
const UPSTREAM_URL = (process.env.UPSTREAM_URL || 'http://localhost:4002').replace(/\/+$/, '');
const TELEMETRY_URL = process.env.TELEMETRY_URL || 'http://localhost:3001/api/telemetry';

const MAX_DIFF_BYTES = 200 * 1024;

const EXPOSED_HEADERS = [
  'X-GreenRoute-Mode',
  'X-GreenRoute-Bytes-Original',
  'X-GreenRoute-Bytes-Gzip',
  'X-GreenRoute-Bytes-Optimized',
  'X-GreenRoute-Duration-Ms',
  'X-GreenRoute-Prune-Ms',
];

// In-memory totals reported by GET /__stats.
const stats = {
  requests: 0,
  totalOriginalBytes: 0,
  totalOptimizedBytes: 0,
};

/**
 * Rounds a high-resolution millisecond duration to 2 decimal places.
 */
function roundMs(ms) {
  return Number(ms.toFixed(2));
}

/**
 * Parses comma-separated field names from X-Green-Route-Keep.
 */
function parseKeepFields(headerValue) {
  if (!headerValue || typeof headerValue !== 'string') {
    return [];
  }

  return headerValue
    .split(',')
    .map((field) => field.trim())
    .filter(Boolean);
}

/**
 * Checks whether a Content-Type header represents JSON.
 */
function isJsonContentType(contentType) {
  if (!contentType) {
    return false;
  }
  const lower = contentType.toLowerCase();
  return lower.includes('application/json') || lower.includes('+json');
}

/**
 * Builds headers to forward upstream while forcing plain uncompressed bytes.
 */
function buildUpstreamHeaders(req) {
  const headers = {};
  const skip = new Set(['host', 'connection', 'content-length', 'accept-encoding']);

  for (const [key, value] of Object.entries(req.headers)) {
    if (!skip.has(key.toLowerCase()) && value !== undefined) {
      headers[key] = Array.isArray(value) ? value.join(', ') : value;
    }
  }

  // Always request identity from upstream so we control pruning and compression.
  headers['accept-encoding'] = 'identity';
  return headers;
}

/**
 * Truncates a string so its UTF-8 byte length does not exceed maxBytes.
 */
function truncateUtf8(text, maxBytes) {
  const buf = Buffer.from(text, 'utf8');
  if (buf.length <= maxBytes) {
    return { text, truncated: false };
  }
  return {
    text: buf.subarray(0, maxBytes).toString('utf8'),
    truncated: true,
  };
}

const app = express();
app.disable('etag');
app.disable('x-powered-by');
app.use(cors({ exposedHeaders: EXPOSED_HEADERS }));

/**
 * Health check endpoint.
 */
app.get('/__health', (req, res) => {
  try {
    res.json({
      status: 'ok',
      upstream: UPSTREAM_URL,
      uptime_s: Math.floor(process.uptime()),
    });
  } catch (err) {
    res.status(500).json({ error: 'Health check failed', details: err.message });
  }
});

/**
 * Running totals since process startup.
 */
app.get('/__stats', (req, res) => {
  try {
    const avgReduction = stats.totalOriginalBytes > 0
      ? Number((((stats.totalOriginalBytes - stats.totalOptimizedBytes) / stats.totalOriginalBytes) * 100).toFixed(2))
      : 0;

    res.json({
      requests: stats.requests,
      total_original_bytes: stats.totalOriginalBytes,
      total_optimized_bytes: stats.totalOptimizedBytes,
      average_reduction_pct: avgReduction,
    });
  } catch (err) {
    res.status(500).json({ error: 'Stats error', details: err.message });
  }
});

/**
 * Diff inspector endpoint for the dashboard.
 * Fetches a path from upstream, runs pruning, and reports byte savings.
 */
app.get('/__diff', async (req, res) => {
  try {
    const targetPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';
    if (!targetPath || !targetPath.startsWith('/')) {
      return res.status(400).json({
        error: 'Query parameter "path" is required and must start with "/" (e.g. /__diff?path=/api/records)',
      });
    }

    let upstreamRes;
    try {
      upstreamRes = await fetch(`${UPSTREAM_URL}${targetPath}`, {
        method: 'GET',
        headers: { 'accept-encoding': 'identity' },
      });
    } catch (err) {
      return res.status(502).json({
        error: 'Upstream unreachable',
        upstream: UPSTREAM_URL,
        details: err.message,
      });
    }

    const rawBuffer = Buffer.from(await upstreamRes.arrayBuffer());
    const rawText = rawBuffer.toString('utf8');

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return res.status(502).json({
        error: 'Upstream response is not valid JSON',
        status: upstreamRes.status,
      });
    }

    const keepFields = parseKeepFields(req.get('X-Green-Route-Keep'));
    const acceptsWebp = (req.get('accept') || '').toLowerCase().includes('image/webp');

    const { pruned, removedPaths } = pruneWithReport(parsed, keepFields);
    const mediaOptimized = await optimizeMedia(pruned, { acceptsWebp });

    const prunedText = JSON.stringify(mediaOptimized);
    const prunedBuffer = Buffer.from(prunedText, 'utf8');
    const brotliBuffer = await compressBrotli(prunedBuffer);

    const rawLimit = truncateUtf8(rawText, MAX_DIFF_BYTES);
    const prunedLimit = truncateUtf8(prunedText, MAX_DIFF_BYTES);
    const isTruncated = rawLimit.truncated || prunedLimit.truncated;

    const payload = {
      raw: rawLimit.truncated ? rawLimit.text : parsed,
      pruned: prunedLimit.truncated ? prunedLimit.text : mediaOptimized,
      removedPaths,
      stats: {
        original_bytes: rawBuffer.length,
        gzip_bytes: gzipBaselineSize(rawBuffer),
        pruned_bytes: prunedBuffer.length,
        optimized_bytes_brotli: brotliBuffer.length,
      },
    };

    if (isTruncated) {
      payload.truncated = true;
    }

    return res.json(payload);
  } catch (err) {
    return res.status(500).json({ error: 'Diff computation failed', details: err.message });
  }
});

/**
 * Catch-all GET proxy route.
 */
app.get('*', async (req, res) => {
  const startMs = performance.now();

  try {
    const headerOff = (req.get('X-Green-Route') || '').trim().toUpperCase() === 'OFF';
    const queryOff = String(req.query.gr || '').trim().toLowerCase() === 'off';
    const isOff = headerOff || queryOff;
    const keepFields = parseKeepFields(req.get('X-Green-Route-Keep'));

    let upstreamRes;
    try {
      upstreamRes = await fetch(`${UPSTREAM_URL}${req.originalUrl}`, {
        method: 'GET',
        headers: buildUpstreamHeaders(req),
      });
    } catch (err) {
      return res.status(502).json({
        error: 'Upstream unreachable',
        upstream: UPSTREAM_URL,
        details: err.message,
      });
    }

    const rawBuffer = Buffer.from(await upstreamRes.arrayBuffer());
    const contentType = upstreamRes.headers.get('content-type');
    const originalBytes = rawBuffer.length;
    const isJson = isJsonContentType(contentType);

    let mode = 'on';
    let outputBuffer = rawBuffer;
    let gzipBytes = originalBytes;
    let prunedBytes = originalBytes;
    let optimizedBytes = originalBytes;
    let pruneMs = 0;

    if (isOff) {
      // Mode OFF: return raw upstream bytes untouched, still compute baseline gzip for JSON.
      mode = 'off';
      if (isJson && originalBytes > 0) {
        gzipBytes = gzipBaselineSize(rawBuffer);
      }
    } else if (!isJson) {
      // Non-JSON responses (images, HTML, etc.) pass through untouched.
      mode = 'passthrough';
    } else {
      // Mode ON + JSON: parse, prune, optimize media, and compress.
      let parsed;
      let validJson = true;

      try {
        parsed = JSON.parse(rawBuffer.toString('utf8'));
      } catch {
        // Never crash on malformed JSON; pass raw bytes through unchanged.
        validJson = false;
      }

      if (validJson) {
        const pruneStartMs = performance.now();
        const { pruned } = pruneWithReport(parsed, keepFields);
        pruneMs = roundMs(performance.now() - pruneStartMs);

        const acceptsWebp = (req.get('accept') || '').toLowerCase().includes('image/webp');
        const mediaOptimized = await optimizeMedia(pruned, { acceptsWebp });

        const prunedString = JSON.stringify(mediaOptimized);
        const prunedBuffer = Buffer.from(prunedString, 'utf8');
        prunedBytes = prunedBuffer.length;

        const chosenEncoding = selectEncoding(req.get('accept-encoding'));
        const compressed = await compressBuffer(prunedBuffer, chosenEncoding);

        outputBuffer = compressed.buffer;
        optimizedBytes = outputBuffer.length;
        gzipBytes = gzipBaselineSize(rawBuffer);

        res.setHeader('Vary', 'Accept-Encoding');
        if (compressed.encoding !== 'identity') {
          res.setHeader('Content-Encoding', compressed.encoding);
        }
      }
    }

    const durationMs = roundMs(performance.now() - startMs);

    if (contentType) {
      res.setHeader('Content-Type', contentType);
    }
    res.setHeader('X-GreenRoute-Mode', mode);
    res.setHeader('X-GreenRoute-Bytes-Original', String(originalBytes));
    res.setHeader('X-GreenRoute-Bytes-Gzip', String(gzipBytes));
    res.setHeader('X-GreenRoute-Bytes-Optimized', String(optimizedBytes));
    res.setHeader('X-GreenRoute-Duration-Ms', String(durationMs));
    res.setHeader('X-GreenRoute-Prune-Ms', String(pruneMs));

    stats.requests += 1;
    stats.totalOriginalBytes += originalBytes;
    stats.totalOptimizedBytes += optimizedBytes;

    // Fire-and-forget telemetry event (never awaited).
    sendTelemetry(TELEMETRY_URL, {
      ts: new Date().toISOString(),
      route: req.path,
      mode,
      original_bytes: originalBytes,
      gzip_bytes: gzipBytes,
      pruned_bytes: prunedBytes,
      optimized_bytes: optimizedBytes,
      duration_ms: durationMs,
      prune_ms: pruneMs,
      keep_fields: keepFields,
    });

    if (upstreamRes.status === 204 || upstreamRes.status === 304) {
      return res.status(upstreamRes.status).end();
    }

    return res.status(upstreamRes.status).send(outputBuffer);
  } catch (err) {
    return res.status(500).json({
      error: 'Proxy internal error',
      details: err.message,
    });
  }
});

// Express fallback error handler.
app.use((err, req, res, next) => {
  void next;
  console.error('[green-route] Unhandled express error:', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Unexpected proxy error' });
  }
});

// Keep the proxy alive on unexpected async/sync errors.
process.on('unhandledRejection', (reason) => {
  console.error('[green-route] Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[green-route] Uncaught exception:', err);
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`[green-route] Proxy listening on http://localhost:${PORT}`);
    console.log(`[green-route] Upstream:  ${UPSTREAM_URL}`);
    console.log(`[green-route] Telemetry: ${TELEMETRY_URL}`);
  });
}

module.exports = { app };
