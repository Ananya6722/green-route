"""Configuration presets for adaptive transcoding and caching."""

from dataclasses import dataclass


@dataclass(frozen=True)
class NetworkProfile:
    """Target WebP compression and dimension limits for a network tier."""

    name: str
    quality: int
    max_width: int
    max_height: int


NETWORK_PROFILES: dict[str, NetworkProfile] = {
    "2G": NetworkProfile(name="2G", quality=35, max_width=480, max_height=480),
    "3G": NetworkProfile(name="3G", quality=60, max_width=800, max_height=800),
    "4G": NetworkProfile(name="4G", quality=82, max_width=1280, max_height=1280),
}

DEFAULT_NETWORK_SPEED = "4G"
SUPPORTED_INPUT_FORMATS = {"PNG", "JPEG"}
MAX_UPLOAD_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB prototype safety limit
LRU_CACHE_CAPACITY = 64
