'use strict';

const http = require('http');

const PORT = Number(process.env.FAKE_UPSTREAM_PORT) || 4002;
const RECORD_COUNT = 2100;

/**
 * Generates ~1 MB of realistic bloated JSON so the proxy can be tested
 * standalone without waiting for the mock API service.
 */
function buildBloatedPayload() {
  const records = [];

  for (let i = 0; i < RECORD_COUNT; i += 1) {
    records.push({
      id: i + 1,
      name: `Customer Record #${i + 1}`,
      active: i % 2 === 0,
      retry_count: 0,
      middle_name: null,
      nickname: '',
      notes: '   ',
      legacy_flags: [],
      extra_meta: {},
      contact_info: {
        email: `user${i + 1}@example.local`,
        secondary_phone: null,
        fax: '',
        billing_address: {
          line2: null,
          apartment: '  ',
          nested_empty: {},
        },
      },
      items: [
        { sku: `SKU-${i + 1}`, qty: 1, discount: null },
        { temp_note: null, unused: '' },
      ],
      tags: ['alpha', null, '', 0, false],
      _debug_sql_ms: 14.2,
      _trace_id: `trace-0000-${i + 1}`,
      _internal_shard: 'shard-a',
    });
  }

  return Buffer.from(JSON.stringify({ status: 'ok', count: records.length, records }), 'utf8');
}

const cachedRecordsBuffer = buildBloatedPayload();

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/records') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Content-Length': cachedRecordsBuffer.length,
    });
    res.end(cachedRecordsBuffer);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/health') {
    const body = Buffer.from(JSON.stringify({ status: 'ok' }), 'utf8');
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Content-Length': body.length,
    });
    res.end(body);
    return;
  }

  const notFound = Buffer.from(JSON.stringify({ error: 'Not found' }), 'utf8');
  res.writeHead(404, {
    'Content-Type': 'application/json',
    'Content-Length': notFound.length,
  });
  res.end(notFound);
});

server.listen(PORT, () => {
  const mb = (cachedRecordsBuffer.length / (1024 * 1024)).toFixed(2);
  console.log(`[fake-upstream] Listening on http://localhost:${PORT}`);
  console.log(`[fake-upstream] Serving /api/records (${cachedRecordsBuffer.length} bytes / ~${mb} MB)`);
});
