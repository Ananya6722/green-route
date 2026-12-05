"""FastAPI application for Adaptive Media Transcoding & Edge Caching."""

import base64
import hashlib
from pathlib import Path
import time
from typing import Literal

from fastapi import FastAPI, File, Header, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
import uvicorn

from app.cache import ImageLRUCache
from app.config import (
    DEFAULT_NETWORK_SPEED,
    LRU_CACHE_CAPACITY,
    MAX_UPLOAD_SIZE_BYTES,
    NETWORK_PROFILES,
)
from app.optimizer import (
    InvalidImageError,
    UnsupportedNetworkSpeedError,
    compute_percentage_saved,
    resolve_network_profile,
    transcode_to_webp,
)

STATIC_DIR = Path(__file__).resolve().parent / "static"

app = FastAPI(
    title="MediaOptimizer — Adaptive Transcoding & Edge Caching Engine",
    description=(
        "Converts uploaded PNG/JPEG images to adaptive WebP based on the "
        "Network-Speed header (2G, 3G, 4G) with in-memory LRU caching."
    ),
    version="1.0.0",
)

image_cache = ImageLRUCache(capacity=LRU_CACHE_CAPACITY)


@app.get("/", include_in_schema=False)
def serve_test_ui() -> FileResponse:
    """Serve the browser-based API testing interface."""
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/health", tags=["System"])
def health_check() -> dict[str, str]:
    """Verify that the service is running."""
    return {"status": "ok", "service": "MediaOptimizer"}


@app.get("/profiles", tags=["Configuration"])
def list_network_profiles() -> dict[str, dict[str, int | str]]:
    """Return configured quality and dimension caps for 2G, 3G, and 4G."""
    return {
        name: {
            "quality": profile.quality,
            "max_width": profile.max_width,
            "max_height": profile.max_height,
        }
        for name, profile in NETWORK_PROFILES.items()
    }


@app.post("/optimize", tags=["Optimization"])
async def optimize_image(
    file: UploadFile = File(..., description="PNG or JPEG image to optimize."),
    network_speed: str = Header(
        default=DEFAULT_NETWORK_SPEED,
        alias="Network-Speed",
        description="Client network tier: 2G, 3G, or 4G.",
    ),
    response_format: Literal["webp", "json"] = Query(
        default="webp",
        alias="format",
        description="Return raw WebP bytes with metric headers ('webp') or JSON ('json').",
    ),
) -> Response:
    """Transcode a PNG/JPEG image to adaptive WebP using Network-Speed and LRU cache."""
    start_time = time.perf_counter()

    try:
        profile = resolve_network_profile(network_speed)
    except UnsupportedNetworkSpeedError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    raw_bytes = await file.read()
    if len(raw_bytes) > MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds {MAX_UPLOAD_SIZE_BYTES // (1024 * 1024)} MB limit.",
        )

    image_hash = hashlib.sha256(raw_bytes).hexdigest()
    cache_key = (image_hash, profile.name)

    cached_result = image_cache.get(cache_key)
    cache_hit = cached_result is not None

    if cached_result is None:
        try:
            cached_result = transcode_to_webp(raw_bytes, profile)
        except InvalidImageError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        image_cache.put(cache_key, cached_result)

    processing_time_ms = round((time.perf_counter() - start_time) * 1000, 3)
    percentage_saved = compute_percentage_saved(
        cached_result.original_size, cached_result.optimized_size
    )

    if response_format == "json":
        return JSONResponse(
            content={
                "original_size_bytes": cached_result.original_size,
                "optimized_size_bytes": cached_result.optimized_size,
                "percentage_saved": percentage_saved,
                "processing_time_ms": processing_time_ms,
                "cache_hit": cache_hit,
                "network_speed": cached_result.network_speed,
                "quality": cached_result.quality,
                "original_format": cached_result.original_format,
                "output_format": "WEBP",
                "dimensions": {
                    "width": cached_result.width,
                    "height": cached_result.height,
                },
                "image_base64": base64.b64encode(cached_result.webp_bytes).decode(
                    "ascii"
                ),
            }
        )

    headers = {
        "X-Original-Size": str(cached_result.original_size),
        "X-Optimized-Size": str(cached_result.optimized_size),
        "X-Percentage-Saved": str(percentage_saved),
        "X-Processing-Time-Ms": str(processing_time_ms),
        "X-Cache-Hit": "true" if cache_hit else "false",
        "X-Network-Speed": cached_result.network_speed,
        "X-WebP-Quality": str(cached_result.quality),
        "X-Output-Dimensions": f"{cached_result.width}x{cached_result.height}",
    }
    return Response(
        content=cached_result.webp_bytes,
        media_type="image/webp",
        headers=headers,
    )


@app.get("/cache/stats", tags=["Cache"])
def get_cache_stats() -> dict[str, int | float]:
    """Return current in-memory LRU cache statistics."""
    return image_cache.stats()


@app.delete("/cache", tags=["Cache"])
def clear_cache() -> dict[str, int]:
    """Clear all entries from the in-memory LRU cache."""
    cleared = image_cache.clear()
    return {"cleared_entries": cleared}


if __name__ == "__main__":
    uvicorn.run("app.main:app", host="127.0.0.1", port=3002, reload=False)
