# Green-Route Core Proxy Engine

A zero-code Node.js reverse proxy that shrinks JSON API responses by pruning redundant fields (`null`, empty strings/arrays/objects, and `_debug`/`_trace`/`_internal` keys) and applying Brotli (quality 5) or gzip compression based on the client's `Accept-Encoding` header.

---

## Install & Run

```bash
cd services/proxy
npm install
npm start
```

For auto-restart during development (Node 18+):

```bash
npm run dev
```

Run unit tests:

```bash
npm test
```

### Running Standalone (Without the Mock API)

If the team's mock API server (port `4002`) is not ready yet, start the built-in fake upstream in a separate terminal. It serves `GET /api/records` with ~1 MB of bloated JSON (`null`s, empty arrays, empty strings, and `_debug`/`_trace`/`_internal` keys):

```bash
cd services/proxy
npm run fake-upstream
```

Then start the proxy in another terminal:

```bash
npm start
```

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Port the proxy server listens on |
| `UPSTREAM_URL` | `http://localhost:4002` | Base URL of the upstream API server |
| `TELEMETRY_URL` | `http://localhost:3001/api/telemetry` | Endpoint receiving fire-and-forget JSON metrics |

---

## Request Controls

- **Bypass mode (`off`)**: Send header `X-Green-Route: OFF` or query parameter `?gr=off` to pass upstream bytes through untouched (still records metrics with `mode: "off"`).
- **Keep fields**: Send header `X-Green-Route-Keep: field_a,field_b` to preserve specific keys even when they are `null` or empty.

---

## Response Headers

Every proxied response includes these `X-GreenRoute-*` headers (exposed via CORS):

| Header | Description |
| --- | --- |
| `X-GreenRoute-Mode` | Active mode: `on`, `off`, or `passthrough` |
| `X-GreenRoute-Bytes-Original` | Raw upstream body size in bytes |
| `X-GreenRoute-Bytes-Gzip` | Baseline size of the original raw body gzipped at level 6 |
| `X-GreenRoute-Bytes-Optimized` | Final wire size in bytes sent to the client |
| `X-GreenRoute-Duration-Ms` | Total proxy processing time in milliseconds |
| `X-GreenRoute-Prune-Ms` | Time spent pruning JSON in milliseconds |

---

## Extra Endpoints

| Endpoint | Description |
| --- | --- |
| `GET /__health` | Returns `{ status: "ok", upstream, uptime_s }` |
| `GET /__diff?path=/api/records` | Fetches an upstream path and returns `{ raw, pruned, removedPaths, stats }` (honors `X-Green-Route-Keep`; truncates `raw`/`pruned` at 200 KB with `truncated: true`) |
| `GET /__stats` | Returns in-memory totals since startup (`requests`, `total_original_bytes`, `total_optimized_bytes`, `average_reduction_pct`) |

---

## Example `curl` Commands

Pruned + Brotli-compressed response:

```bash
curl -s -D - http://localhost:3000/api/records -o /dev/null -H "Accept-Encoding: br"
```

Bypass optimization (`X-Green-Route: OFF`):

```bash
curl -s -D - http://localhost:3000/api/records -o /dev/null -H "X-Green-Route: OFF"
```

Inspect JSON diff and byte savings:

```bash
curl -s http://localhost:3000/__diff?path=/api/records
```
