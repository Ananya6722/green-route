# Green-Route: Team Contract

Rules everyone follows. Do not change anything here alone. Post in the group chat first.
Additive changes (new optional fields) are fine. Renames and removals are not.

## 1. Architecture

```
Dashboard (5173) --> Proxy (3000) --> Mock API (4002)
                       |   \--> Media service (3002)  [images -> WebP]
                       \--POST--> Telemetry (3001) --WebSocket--> Dashboard
```

## 2. Ports (fixed)

| Service                      | Port | Owner    | Health check      |
|------------------------------|------|----------|-------------------|
| Proxy                        | 3000 | Member 1 | GET /__health     |
| Telemetry (HTTP + WebSocket) | 3001 | Member 2 | GET /health       |
| Media service                | 3002 | Member 3 | GET /health       |
| Mock API                     | 4002 | Member 3 | GET /__health     |
| Dashboard (Vite)             | 5173 | Member 4 | open in browser   |

Every service reads its port from `PORT`, with the default above.
Every service enables CORS (all origins, methods, headers).
Every service has its own `package.json` with a `start` script (dashboard: `dev`).

## 3. Repo layout and ownership

Edit ONLY your own folder.

```
green-route/
  package.json         Member 1 (root scripts)
  services/proxy/      Member 1   branch: proxy
  services/telemetry/  Member 2   branch: telemetry
  services/mock/       Member 3   branch: mock-media
  services/media/      Member 3   branch: mock-media
  dashboard/           Member 4   branch: dashboard
  scripts/             Member 2 (benchmark.js, emit-fake.js); Member 1 (smoke.sh)
  docs/                Member 4 (slides, pitch); Member 1 (CONTRACT.md, DEMO.md)
```

Git rules:
- Work on your own branch. Commit small and often, and push at least every 30 minutes.
- Never commit `node_modules` or `.env`. Node 18 or higher.
- Never `git push --force`.
- Merge conflict? Stop and message the group. Do not guess.

## 4. Contract A: Mock API (Member 3 provides, Member 1 uses)

- `GET http://localhost:4002/api/records` returns JSON of 4 MB or more, identical on every call.
- Data must look realistic: varied names, IDs and text per record (not repeated blocks).
  It contains nested objects full of `null`, `""`, `[]`, `{}`, and keys starting with
  `_debug`, `_trace` or `_internal`. Some fields (for example `middle_name: null`) are used
  for the keep-header demo.
- Image URLs look like `http://localhost:4002/images/scan-1.jpg`. Images are real files of
  1 MB or more, served at `GET /images/:name`.
- `GET /__health` returns `{"status":"ok"}`.
- All data is synthetic. No real personal information.

## 5. Contract B: Proxy (Member 1 provides, Members 2, 3 and 4 use)

| Request                                  | Behaviour                                         |
|------------------------------------------|---------------------------------------------------|
| `GET :3000/<upstream path>`              | Optimized response (Green-Route ON)               |
| `GET :3000/<path>?gr=off`                | Raw passthrough (use this from the browser)       |
| Header `X-Green-Route: OFF`              | Raw passthrough (curl and scripts)                |
| Header `X-Green-Route-Keep: a,b`         | Fields `a` and `b` are never pruned               |
| `GET :3000/__diff?path=/api/records`     | `{raw, pruned, removedPaths[], stats, truncated?}` |
| `GET :3000/__stats`                      | Running totals since startup                      |
| `GET :3000/__health`                     | `{status:"ok"}`                                   |

`stats` = `{original_bytes, gzip_bytes, pruned_bytes, optimized_bytes_brotli}`.

Response headers on every proxied reply (exposed to browsers through CORS):

- `X-GreenRoute-Mode`: `on`, `off` or `passthrough`
- `X-GreenRoute-Bytes-Original`
- `X-GreenRoute-Bytes-Gzip` (what plain gzip would have sent, for comparison)
- `X-GreenRoute-Bytes-Optimized` (what Green-Route actually sent)
- `X-GreenRoute-Duration-Ms`
- `X-GreenRoute-Prune-Ms`

Notes for the dashboard (Member 4):
- Use `?gr=off` for the raw request. A custom request header triggers a CORS preflight.
- The browser sets `Accept-Encoding` itself and decompresses automatically. Do not try to
  decompress anything. Read wire sizes from the headers, not from the decoded body.
- Measure load time yourself with `performance.now()` around the fetch.
- `/__diff` truncates large payloads. Render only part of the JSON in the diff view.

## 6. Contract C: Telemetry input (Member 1 sends, Member 2 receives)

`POST http://localhost:3001/api/telemetry` with `Content-Type: application/json`

```json
{
  "ts": "2026-12-05T16:10:00.000Z",
  "route": "/api/records",
  "mode": "on",
  "original_bytes": 1045555,
  "gzip_bytes": 31129,
  "pruned_bytes": 401962,
  "optimized_bytes": 9508,
  "duration_ms": 251,
  "prune_ms": 38,
  "keep_fields": []
}
```

Respond `204` quickly. The proxy does not wait for a reply and ignores errors.
Validate the body. Bad input must never crash the service.

## 7. Contract D: Telemetry output (Member 2 provides, Member 4 uses)

`ws://localhost:3001`

On connect the server sends one message:

```json
{ "type": "snapshot", "totals": { }, "recent": [ ] }
```

(`recent` is the last 20 metric messages.) Then, for every request, it sends:

```json
{
  "type": "metric",
  "ts": "2026-12-05T16:10:00.000Z",
  "route": "/api/records",
  "mode": "on",
  "original_bytes": 1045555,
  "gzip_bytes": 31129,
  "optimized_bytes": 9508,
  "bytes_saved": 1036047,
  "bytes_saved_vs_gzip": 21621,
  "reduction_pct": 99.09,
  "duration_ms": 251,
  "energy_saved_kwh": 0.000201,
  "energy_split_kwh": {
    "data_centers": 0.0000570,
    "networks": 0.0000611,
    "devices": 0.0000829
  },
  "co2_saved_g": 0.0993,
  "totals": {
    "requests": 12,
    "original_bytes": 0,
    "optimized_bytes": 0,
    "bytes_saved": 0,
    "co2_saved_g": 0
  }
}
```

Also: `GET http://localhost:3001/api/telemetry/state` returns the latest snapshot, and
`GET /health` returns `{"status":"ok"}`.

### Carbon formula (everyone says the same thing to the judges)

```
bytes_saved = original_bytes - optimized_bytes     (0 when mode is off or passthrough)
GB          = bytes_saved / 1e9
energy_kwh  = GB x (0.055 + 0.059 + 0.080)         = GB x 0.194
co2_g       = energy_kwh x 494
```

Energy split = intensity share of each segment: data centers 0.055, networks 0.059,
devices 0.080 (kWh/GB, operational). Grid intensity: 494 gCO2e/kWh (global average).
This is the operational part of the Sustainable Web Design Model (SWDM v4).
Always call the result an ESTIMATE on slides and screens, never "exact".

## 8. Contract E: Media (Member 3 provides, Member 1 calls)

- Member 3 exports `optimizeMedia(json, ctx)` from `services/media/optimize.js`.
  It is async, takes a parsed JSON object and returns a new JSON object.
  It never throws. On any error it returns the input unchanged.
- It rewrites image URLs pointing at the mock origin to
  `http://localhost:3002/img?src=<encoded-url>&w=480&q=60`, only if `ctx.acceptsWebp` is true.
- `GET :3002/img?...` returns `image/webp`, resized, with an in-memory LRU cache (about 50
  entries) and headers `X-Media-Original-Bytes` and `X-Media-Bytes`.
- At integration, Member 1 replaces the stub in `services/proxy/src/media.js` with a re-export
  of this function. Member 3 does not edit the proxy folder.

## 9. Checkpoints

- C1: everyone has read this file and replied "OK" in the chat.
- C2: each service runs alone and passes its own check. Everyone pushes their branch.
- C3: `npm run dev` starts all services and the dashboard shows live numbers from a real
  proxy request.
- C4: benchmark numbers recorded and on the slides, full demo run once with Wi-Fi off,
  fallback screen recording saved.

Cut order if we run late: (1) WebP media service, (2) energy split chart, (3) diff inspector.
Never cut: the proxy, the OFF/ON toggle, real byte counts, the Wi-Fi-off test.

## 10. Numbers policy

- Only put MEASURED numbers on slides. Run `scripts/benchmark.js` and copy its table.
- The old 4.2 MB / 180 KB / 22 s / 1.5 s figures were targets, not measurements. Do not use them.
- Use Chrome DevTools throttling presets (Fast 3G, Slow 3G) and record the results in
  `docs/throttling.md`.
- Always say "on our test payload". Real savings depend on how much empty data an API sends.