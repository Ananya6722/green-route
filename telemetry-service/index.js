
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { validateTelemetry } = require("./engine/validator");

const app = express();

app.use(cors());
app.use(express.json());

// Welcome route
app.get("/", (req, res) => {
    res.json({
        message: "Green Route Telemetry Service is running!"
    });
});

// Health check
app.get("/health", (req, res) => {
    res.json({
        status: "OK",
        service: "telemetry-service"
    });
});

// Receive and validate telemetry
app.post("/telemetry", (req, res) => {
    const telemetryData = req.body;

    if (
        !telemetryData ||
        typeof telemetryData !== "object" ||
        Array.isArray(telemetryData)
    ) {
        return res.status(400).json({
            error: "A valid JSON object is required"
        });
    }

    const validation = validateTelemetry(telemetryData);

    if (!validation.valid) {
        return res.status(400).json({
            message: "Telemetry validation failed",
            errors: validation.errors
        });
    }

    console.log("Valid telemetry received:", telemetryData);

    res.status(201).json({
        message: "Telemetry received successfully",
        data: telemetryData,
        receivedAt: new Date().toISOString()
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Telemetry service running on port ${PORT}`);
});
