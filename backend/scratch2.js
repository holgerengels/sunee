const ecoFlowService = require('./src/services/ecoflow');
const mongoose = require('mongoose');

async function run() {
    await mongoose.connect('mongodb://admin:password@localhost:27017/sunee?authSource=admin');
    const devices = await ecoFlowService.getDevices();
    console.log("Devices:", devices);
    for (const dev of devices) {
        const quota = await ecoFlowService.getDeviceQuota(dev.sn);
        console.log(`\nQuota for ${dev.sn}:`, JSON.stringify(quota, null, 2));
    }
    await mongoose.disconnect();
}
run().catch(console.error);
