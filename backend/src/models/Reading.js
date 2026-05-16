const mongoose = require('mongoose');

const readingSchema = new mongoose.Schema({
    timestamp: {
        type: Date,
        default: Date.now,
        index: true,
    },
    // AC side
    ac_power: { type: Number, default: 0 },           // Watts
    ac_current: { type: Number, default: 0 },          // Amps
    ac_voltage: { type: Number, default: 0 },          // Volts (Phase A-N or avg)
    ac_voltage_ab: { type: Number, default: 0 },       // Volts Phase A-B
    ac_voltage_bc: { type: Number, default: 0 },       // Volts Phase B-C
    ac_voltage_ca: { type: Number, default: 0 },       // Volts Phase C-A
    ac_frequency: { type: Number, default: 0 },        // Hz
    ac_energy_wh: { type: Number, default: 0 },        // Watt-hours (lifetime)
    ac_power_apparent: { type: Number, default: 0 },   // VA
    ac_power_reactive: { type: Number, default: 0 },   // VAR
    ac_power_factor: { type: Number, default: 0 },     // -1 to 1

    // DC side
    dc_power: { type: Number, default: 0 },            // Watts
    dc_voltage: { type: Number, default: 0 },          // Volts
    dc_current: { type: Number, default: 0 },          // Amps

    // Inverter
    temperature: { type: Number, default: 0 },         // °C (heat sink)
    status: { type: Number, default: 0 },              // SolarEdge status code
    status_vendor: { type: Number, default: 0 },       // Vendor-specific status code
    battery_power: { type: Number, default: 0 },       // Battery charge/discharge power

    // Source identifier
    source: { type: String, default: 'inverter' },
});

// Compound index for efficient time-range queries
readingSchema.index({ source: 1, timestamp: -1 });

module.exports = mongoose.model('Reading', readingSchema);
