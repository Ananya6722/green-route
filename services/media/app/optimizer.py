"""Image validation, adaptive resizing, and WebP transcoding using Pillow."""

import io

from PIL import Image, ImageOps, UnidentifiedImageError

from app.cache import CachedImage
from app.config import (
    DEFAULT_NETWORK_SPEED,
    NETWORK_PROFILES,
    SUPPORTED_INPUT_FORMATS,
    NetworkProfile,
)


class InvalidImageError(ValueError):
    """Raised when uploaded bytes are not a valid PNG or JPEG image."""


class UnsupportedNetworkSpeedError(ValueError):
    """Raised when the Network-Speed header is not 2G, 3G, or 4G."""


def resolve_network_profile(network_speed: str | None) -> NetworkProfile:
    """Map a Network-Speed header string (2G, 3G, 4G) to its transcoding profile."""
    normalized = (network_speed or DEFAULT_NETWORK_SPEED).strip().upper()
    profile = NETWORK_PROFILES.get(normalized)
    if profile is None:
        allowed = ", ".join(NETWORK_PROFILES.keys())
        raise UnsupportedNetworkSpeedError(
            f"Unsupported Network-Speed '{network_speed}'. Allowed values: {allowed}."
        )
    return profile


def compute_percentage_saved(original_size: int, optimized_size: int) -> float:
    """Calculate percentage size reduction relative to original bytes."""
    if original_size <= 0:
        return 0.0
    return round(((original_size - optimized_size) / original_size) * 100, 2)


def _normalize_color_mode(image: Image.Image) -> Image.Image:
    """Convert image to RGB or RGBA so WebP encoding succeeds for all PNG/JPEG modes."""
    if image.mode == "P":
        has_transparency = "transparency" in image.info
        return image.convert("RGBA" if has_transparency else "RGB")
    if image.mode in ("RGBA", "LA"):
        return image.convert("RGBA")
    if image.mode != "RGB":
        return image.convert("RGB")
    return image


def transcode_to_webp(image_bytes: bytes, profile: NetworkProfile) -> CachedImage:
    """Validate PNG/JPEG bytes, resize adaptively, and encode as WebP."""
    if not image_bytes:
        raise InvalidImageError("Uploaded file is empty.")

    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            original_format = (img.format or "").upper()
            if original_format not in SUPPORTED_INPUT_FORMATS:
                raise InvalidImageError(
                    f"Unsupported image format '{original_format or 'unknown'}'. "
                    "Only PNG and JPEG are supported."
                )

            # Respect camera EXIF orientation before resizing.
            transposed = ImageOps.exif_transpose(img)
            converted = _normalize_color_mode(transposed)
            converted.thumbnail(
                (profile.max_width, profile.max_height),
                Image.Resampling.LANCZOS,
            )

            output_buffer = io.BytesIO()
            converted.save(
                output_buffer,
                format="WEBP",
                quality=profile.quality,
                method=4,
            )
            webp_bytes = output_buffer.getvalue()
            width, height = converted.size
    except InvalidImageError:
        raise
    except (UnidentifiedImageError, OSError) as exc:
        raise InvalidImageError("Invalid or corrupted image file.") from exc

    return CachedImage(
        webp_bytes=webp_bytes,
        original_size=len(image_bytes),
        optimized_size=len(webp_bytes),
        width=width,
        height=height,
        original_format=original_format,
        network_speed=profile.name,
        quality=profile.quality,
    )
