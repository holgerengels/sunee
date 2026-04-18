const { RestClient } = require('@ecoflow-api/rest-client');
const config = require('../config');

class EcoFlowService {
    constructor() {
        this.client = null;
    }

    _getClient() {
        if (!this.client) {
            const { accessKey, secretKey } = config.ecoflow;
            if (!accessKey || !secretKey) {
                console.warn("EcoFlow API keys not fully configured in settings.json");
                return null;
            }
            this.client = new RestClient({
                accessKey,
                secretKey,
                host: 'https://api-e.ecoflow.com'
            });
        }
        return this.client;
    }

    async getDevices() {
        const client = this._getClient();
        if (!client) return [];

        try {
            const res = await client.getDevicesPlain();
            return res.data || [];
        } catch (err) {
            console.error("Failed to query EcoFlow API (devices):", err.message);
            return [];
        }
    }

    async getDeviceQuota(sn) {
        const client = this._getClient();
        if (!client) return null;

        try {
            const res = await client.getDevicePropertiesPlain(sn);
            return res.data || null;
        } catch (err) {
            console.error(`Failed to query EcoFlow API for sn ${sn}:`, err.message);
            return null;
        }
    }
}

const ecoFlowService = new EcoFlowService();
module.exports = ecoFlowService;
