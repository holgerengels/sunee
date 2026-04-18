const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '../../config/settings.json');

let config = {};

try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    config = JSON.parse(raw);
} catch (err) {
    console.warn('Could not load config/settings.json, using defaults:', err.message);
}

// Defaults
const settings = {
    database: {
        url: config.database?.url || 'mongodb://localhost:27017/sunee',
    },
    solaredge: {
        ip: config.solaredge?.ip || '192.168.178.23',
        port: config.solaredge?.port || 1502,
        unitId: config.solaredge?.unitId || 1,
    },
    shelly3em: {
        ip: config.shelly3em?.ip || '',
    },
    ecoflow: {
        accessKey: config.ecoflow?.accessKey || '',
        secretKey: config.ecoflow?.secretKey || '',
        serialNumber: config.ecoflow?.serialNumber || '',
    },
    polling: {
        intervalSeconds: config.polling?.intervalSeconds || 5,
    },
};

module.exports = settings;
