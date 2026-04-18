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
                // (Using absolute power values where possible, mapping to our model)
                // powGetSysGrid: negative means outputting, positive means charging from grid.
                // We invert it so output/discharge is positive.
                const acPowerOut = (quota.powGetSysGrid || 0) * -1;
                const pvPowerSum = quota.powGetPvSum || 0;
                const gridPower = quota.gridConnectionPower || 0;

                const data = {
                    timestamp: new Date(),
                    ac_power: acPowerOut, // Stream output to home
                    dc_power: pvPowerSum, // Stream solar generation
                    ac_power_apparent: gridPower, // The hidden SmartMeter grid flow value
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
