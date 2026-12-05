
function validateTelemetry(data) {
    const errors = [];

    if (!data.vehicleId || typeof data.vehicleId !== "string") {
        errors.push("Valid vehicleId is required");
    }

    if (
        typeof data.latitude !== "number" ||
        data.latitude < -90 ||
        data.latitude > 90
    ) {
        errors.push("Valid latitude is required");
    }

    if (
        typeof data.longitude !== "number" ||
        data.longitude < -180 ||
        data.longitude > 180
    ) {
        errors.push("Valid longitude is required");
    }

    if (
        typeof data.speed !== "number" ||
        !Number.isFinite(data.speed) ||
        data.speed < 0
    ) {
        errors.push("Valid non-negative speed is required");
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

module.exports = { validateTelemetry };
