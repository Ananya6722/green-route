"""Thread-safe in-memory LRU cache for transcoded WebP images."""

from collections import OrderedDict
from dataclasses import dataclass
from threading import Lock


@dataclass(frozen=True)
class CachedImage:
    """Cached representation of an optimized WebP image and its metadata."""

    webp_bytes: bytes
    original_size: int
    optimized_size: int
    width: int
    height: int
    original_format: str
    network_speed: str
    quality: int


class ImageLRUCache:
    """Fixed-capacity in-memory LRU cache backed by OrderedDict."""

    def __init__(self, capacity: int = 64) -> None:
        if capacity <= 0:
            raise ValueError("Cache capacity must be a positive integer.")
        self.capacity = capacity
        self._store: OrderedDict[tuple[str, str], CachedImage] = OrderedDict()
        self._lock = Lock()
        self._hits = 0
        self._misses = 0

    def get(self, key: tuple[str, str]) -> CachedImage | None:
        """Retrieve a cached entry and mark it as most recently used."""
        with self._lock:
            value = self._store.get(key)
            if value is None:
                self._misses += 1
                return None
            self._store.move_to_end(key)
            self._hits += 1
            return value

    def put(self, key: tuple[str, str], value: CachedImage) -> None:
        """Insert or update an entry, evicting the least recently used if full."""
        with self._lock:
            if key in self._store:
                self._store.move_to_end(key)
            self._store[key] = value
            if len(self._store) > self.capacity:
                self._store.popitem(last=False)

    def clear(self) -> int:
        """Remove all cached entries and return how many were cleared."""
        with self._lock:
            cleared = len(self._store)
            self._store.clear()
            self._hits = 0
            self._misses = 0
            return cleared

    def stats(self) -> dict[str, int | float]:
        """Return current cache utilization and hit/miss counters."""
        with self._lock:
            total = self._hits + self._misses
            hit_rate = round((self._hits / total) * 100, 2) if total > 0 else 0.0
            return {
                "capacity": self.capacity,
                "entries": len(self._store),
                "hits": self._hits,
                "misses": self._misses,
                "hit_rate_percent": hit_rate,
            }
