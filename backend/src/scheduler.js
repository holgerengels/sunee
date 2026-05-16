const cron = require('node-cron');
const modbusService = require('./services/modbus');
const ecoFlowService = require('./services/ecoflow');
const Reading = require('./models/Reading');
const config = require('./config');

let isInverterPolling = false;
let isEcoFlowPolling = false;

// We will cache the devices list since it doesn't change often
let ecoFlowDevices = [];

/**
 * Poll the SolarEdge inverter and store the reading in MongoDB
 */
async function pollInverter() {
    if (isInverterPolling) return;

    isInverterPolling = true;
    try {
        const data = await modbusService.readInverterData();
        if (data) {
            const reading = new Reading(data);
            await reading.save();
        }
    } catch (err) {
        console.error('Inverter polling error:', err.message);
    } finally {
        isInverterPolling = false;
    }
}

/**
 * Poll EcoFlow devices and store the reading
 */
async function pollEcoFlow() {
    if (isEcoFlowPolling) return;

    isEcoFlowPolling = true;
    try {
        if (ecoFlowDevices.length === 0) {
            const devices = await ecoFlowService.getDevices();
            if (devices && devices.length > 0) {
                ecoFlowDevices = devices;
                console.log(`Discovered ${devices.length} EcoFlow device(s)`);
            }
        }

        for (const device of ecoFlowDevices) {
            const quota = await ecoFlowService.getDeviceQuota(device.sn);
            if (quota) {
                const acPowerOut = quota.powGetSysLoad || 0; // AC power to directly connected devices
                const pvPowerSum = 0; // Delta Pro powGetPvSum is actually AC input power, not solar PV!
                const gridPower = quota.powGetSysGrid || 0; // House grid (EcoFlow Smart Meter reading)
                const batteryPower = quota.powGetBpCms || 0; // TRUE Battery power!

                const data = {
                    timestamp: new Date(),
                    ac_power: acPowerOut,
                    dc_power: pvPowerSum,
                    ac_power_apparent: gridPower,
                    battery_power: batteryPower,
                    status: device.online,
                    status_vendor: quota.cmsBattSoc || 0, // Battery SOC if available
                    source: `ecoflow_${device.sn}`
                };

                const reading = new Reading(data);
                await reading.save();
            }
        }
    } catch (err) {
        console.error('EcoFlow polling error:', err.message);
    } finally {
        isEcoFlowPolling = false;
    }
}

/**
 * Start the scheduled polling
 */
function startScheduler() {
    const seconds = config.polling.intervalSeconds || 5;
    console.log(`Starting Modbus poller (every ${seconds}s)`);

    const cronExprInverter = `*/${seconds} * * * * *`;
    cron.schedule(cronExprInverter, pollInverter);

    // Poll EcoFlow every 10 seconds to avoid hitting API rate limits too hard
    const cronExprEcoFlow = `*/10 * * * * *`;
    cron.schedule(cronExprEcoFlow, pollEcoFlow);

    // Initial connection attempt
    modbusService.connect().catch(err => {
        console.warn('Initial Modbus connection failed:', err.message);
    });
}

module.exports = { startScheduler };
