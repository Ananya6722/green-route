# MediaOptimizer — Adaptive Media Transcoding & Edge Caching Engine

Local prototype for **Developer 3** using Python, FastAPI, Uvicorn, and Pillow.

## Features

- **PNG / JPEG → WebP conversion** using Pillow (`app/optimizer.py`)
- **Adaptive resizing & compression** based on the `Network-Speed` header (`2G`, `3G`, `4G`)
  - `2G`: max `480×480`, WebP quality `35`
  - `3G`: max `800×800`, WebP quality `60`
  - `4G` (default): max `1280×1280`, WebP quality `82`
- **Thread-safe in-memory LRU cache** keyed by `(sha256(image_bytes), network_speed)` (`app/cache.py`)
- **Metrics returned** on every request (`original_size`, `optimized_size`, `percentage_saved`, `processing_time_ms`, `cache_hit`)
- **Built-in testing interfaces** at `/` (HTML UI) and `/docs` (Swagger UI)

## 1. Run the Server

With your `venv` activated in `MediaOptimizer`:

```powershell
python -m app.main
```

Or with Uvicorn directly:

```powershell
uvicorn app.main:app --host 127.0.0.1 --port 3002
```

The server runs on **http://localhost:3002**.

## 2. Test Using the Web UI (Fastest Demo)

1. Open **http://localhost:3002/** in your browser.
2. Upload any `.png` or `.jpg`/`.jpeg` image.
3. Choose `2G`, `3G`, or `4G` and click **Optimize Image**.
4. View the original vs. WebP preview and metrics (`Original Size`, `Optimized Size`, `Saved %`, `Processing Time`, `Cache Hit`).
5. Click **Optimize Image** a second time with the same image and network speed to see `Cache Hit: HIT` and faster processing time.

## 3. Test Using Swagger UI

Open **http://localhost:3002/docs**:
- Use **`POST /optimize`**:
  - Click **Try it out**
  - Set `Network-Speed` to `2G`, `3G`, or `4G`
  - Upload a PNG or JPEG file
  - Set `format` to `webp` (returns image + `X-*` metric headers) or `json` (returns JSON metrics + base64 WebP)
- Check **`GET /cache/stats`** to view cache hits, misses, and entry count.
- Use **`DELETE /cache`** to reset the LRU cache between demo runs.

## 4. Test Using `curl.exe` (Windows PowerShell)

### Return WebP file and inspect metric headers (`2G`)

```powershell
curl.exe -i -X POST "http://localhost:3002/optimize" `
  -H "Network-Speed: 2G" `
  -F "file=@sample.jpg" `
  --output optimized_2g.webp
```

### Return JSON metrics directly (`3G`)

```powershell
curl.exe -X POST "http://localhost:3002/optimize?format=json" `
  -H "Network-Speed: 3G" `
  -F "file=@sample.png"
```

### Check LRU cache stats

```powershell
curl.exe http://localhost:3002/cache/stats
```
