const express = require('express');
const axios = require('axios');
const router = express.Router();
const modbusService = require('./services/modbus');
const Reading = require('./models/Reading');
const config = require('./config');

// =========================================================================
// Shelly 3EM Compatible API
// These endpoints mimic the Shelly 3EM Gen1 API so that the EcoFlow Stream
// can use this as a "virtual Shelly 3EM" smartmeter.
// =========================================================================

/**
 * GET /api/shelly/status
 * Returns data in exact Shelly 3EM /status format
 */
router.get('/shelly/status', (req, res) => {
    const data = modbusService.getLastData();

    if (!data) {
        // Return valid but zeroed response when no data available
        return res.json(buildShellyStatus(null));
    }

    res.json(buildShellyStatus(data));
});

/**
 * GET /api/shelly/emeter/:index
 * Returns data in exact Shelly 3EM /emeter/{index} format
 */
router.get('/shelly/emeter/:index', (req, res) => {
    const index = parseInt(req.params.index);
    if (index < 0 || index > 2) {
        return res.status(400).json({ error: 'Invalid emeter index (0-2)' });
    }

    const data = modbusService.getLastData();
    res.json(buildShellyEmeter(data, index));
});

/**
 * GET /api/shelly/shelly
 * Returns device info in Shelly format (for discovery)
 */
router.get('/shelly/shelly', (req, res) => {
    res.json({
        type: 'SHEM-3',
        mac: '000000000000',
        auth: false,
        fw: '20230913-114244/v1.14.0-gcb84623',
        discoverable: true,
        longid: 1,
        num_outputs: 1,
        num_meters: 3,
        num_emeters: 3,
    });
});

/**
 * Build Shelly 3EM /status response from inverter data
 * The power value represents the AC power output of the inverter.
 * Phase 0 carries the total power, phases 1 and 2 are zero
 * (since the inverter reports aggregate values, not per-phase).
 */
function buildShellyStatus(data) {
    const emeter0 = buildShellyEmeter(data, 0);
    const emeter1 = buildShellyEmeter(data, 1);
    const emeter2 = buildShellyEmeter(data, 2);

    return {
        relays: [{
            ison: false,
            has_timer: false,
            timer_started: 0,
            timer_duration: 0,
            timer_remaining: 0,
            overpower: false,
            is_valid: true,
            source: 'http',
        }],
        emeters: [emeter0, emeter1, emeter2],
        total_power: data ? Math.round(data.ac_power * 100) / 100 : 0,
        fs_mounted: true,
    };
}

/**
 * Build a single emeter entry in Shelly 3EM format
 */
function buildShellyEmeter(data, index) {
    if (!data || index !== 0) {
        return {
            power: 0,
            pf: 0,
            current: 0,
            voltage: 0,
            is_valid: data ? true : false,
            total: 0,
            total_returned: 0,
        };
    }

    // Phase 0 carries the inverter data
    return {
        power: Math.round(data.ac_power * 100) / 100,
        pf: Math.round((data.ac_power_factor || 0) * 100) / 100,
        current: Math.round(data.ac_current * 100) / 100,
        voltage: Math.round(data.ac_voltage * 100) / 100,
        is_valid: true,
        total: Math.round(data.ac_energy_wh * 100) / 100,
        total_returned: 0,
    };
}

// =========================================================================
// Data API for Frontend
// =========================================================================

/**
 * GET /api/inverter/current
 * Returns current inverter readings from Modbus (in-memory)
 */
router.get('/inverter/current', (req, res) => {
    const data = modbusService.getLastData();
    if (!data) {
        return res.json({ connected: false, data: null });
    }

    res.json({
        connected: true,
        data: {
            ...data,
            statusText: modbusService.getStatusText(data.status),
        },
    });
});

/**
 * GET /api/inverter/history?from=&to=&limit=
 * Returns historical inverter readings from MongoDB
 */
router.get('/inverter/history', async (req, res) => {
    try {
        const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 24 * 60 * 60 * 1000);
        const to = req.query.to ? new Date(req.query.to) : new Date();
        const limit = Math.min(parseInt(req.query.limit) || 1000, 10000);

        const readings = await Reading.find({
            source: 'inverter',
            timestamp: { $gte: from, $lte: to },
        })
            .sort({ timestamp: -1 })
            .limit(limit)
            .lean();

        res.json(readings);
    } catch (err) {
        console.error('History query error:', err.message);
        res.status(500).json({ error: 'Failed to fetch history' });
    }
});

/**
 * GET /api/smartmeter/current
 * Proxy to the real Shelly 3EM OR use EcoFlow SmartMeter data as fallback
 */
router.get('/smartmeter/current', async (req, res) => {
    let gridPower = 0;
    let connected = false;

    // Check if we have the hidden EcoFlow grid connection value in DB first
    try {
        const twoMinsAgo = new Date(Date.now() - 2 * 60 * 1000);
        const latestReading = await Reading.findOne({ 
            source: { $regex: '^ecoflow_' }, 
            ac_power_apparent: { $ne: 0 },
            timestamp: { $gte: twoMinsAgo }
        }).sort({ timestamp: -1 });
        if (latestReading && latestReading.ac_power_apparent !== undefined) {
            gridPower = latestReading.ac_power_apparent;
            connected = true;
        }
    } catch (err) {
        console.error('Error fetching EcoFlow grid proxy data:', err.message);
    }

    if (!connected && config.shelly3em.ip) {
        try {
            const response = await axios.get(`http://${config.shelly3em.ip}/status`, { timeout: 3000 });
            return res.json({ connected: true, data: response.data });
        } catch (err) {
            console.error('Shelly 3EM proxy error:', err.message);
        }
    }

    if (connected) {
        return res.json({
            connected: true,
            data: {
                total_power: gridPower,
                emeters: [
                    { power: gridPower / 3, voltage: 230 },
                    { power: gridPower / 3, voltage: 230 },
                    { power: gridPower / 3, voltage: 230 }
                ]
            },
            message: 'Via EcoFlow Cloud'
        });
    }

    res.json({
        connected: false,
        data: null,
        message: 'Cannot reach Shelly 3EM or EcoFlow',
    });
});

/**
 * GET /api/ecoflow/current
 * EcoFlow Stream data (reads latest from MongoDB)
 */
router.get('/ecoflow/current', async (req, res) => {
    if (!config.ecoflow.accessKey) {
        return res.json({
            connected: false,
            data: null,
            message: 'EcoFlow API not configured',
        });
    }

    try {
        // Aggregate the latest reading for each ecoflow source
        const latestReadings = await Reading.aggregate([
            { $match: { source: { $regex: '^ecoflow_' } } },
            { $sort: { timestamp: -1 } },
            { 
                $group: { 
                    _id: '$source', 
                    latest: { $first: '$$ROOT' } 
                } 
            }
        ]);

        if (latestReadings.length === 0) {
            return res.json({
                connected: false,
                data: null,
                message: 'No EcoFlow data recorded yet',
            });
        }

        const data = latestReadings.map(doc => doc.latest);

        res.json({
            connected: true,
            data,
        });
    } catch (err) {
        console.error('EcoFlow current data error:', err.message);
        res.status(500).json({ error: 'Failed to fetch EcoFlow data' });
    }
});

/**
 * GET /api/status
 * Overall system status
 */
router.get('/status', (req, res) => {
    const inverterData = modbusService.getLastData();
    res.json({
        inverter: {
            connected: !!inverterData,
            lastUpdate: inverterData?.timestamp || null,
        },
        shelly3em: {
            configured: !!config.shelly3em.ip,
        },
        ecoflow: {
            configured: !!config.ecoflow.accessKey,
        },
    });
});

module.exports = router;
