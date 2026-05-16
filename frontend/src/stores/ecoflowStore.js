import { defineStore } from 'pinia'
import api from '../axios.js'

export const useEcoflowStore = defineStore('ecoflow', {
    state: () => ({
        connected: false,
        data: null,
        error: null,
        message: null,
    }),

    getters: {
        pvInput: (state) => Array.isArray(state.data) ? state.data.reduce((acc, dev) => acc + (dev.dc_power || 0), 0) : 0,
        batterySOC: (state) => {
            if (!Array.isArray(state.data) || state.data.length === 0) return 0;
            // Get the maximum SOC among devices, or average if preferred. Max works well if there's only one.
            return Math.max(...state.data.map(dev => dev.status_vendor || 0));
        },
        batteryPower: (state) => {
            if (!Array.isArray(state.data)) return 0;
            // Vorzeichen umkehren: -dev.battery_power
            return state.data.reduce((acc, dev) => acc - (dev.battery_power || 0), 0);
        },
        gridOutput: (state) => 0,
        homePower: (state) => 0,
        acOutput: (state) => Array.isArray(state.data) ? state.data.reduce((acc, dev) => acc + (dev.ac_power || 0), 0) : 0,
    },

    actions: {
        async fetchCurrent() {
            try {
                const { data } = await api.get('/ecoflow/current')
                this.connected = data.connected
                this.data = data.data
                this.message = data.message || null
                this.error = null
            } catch (err) {
                this.error = err.message
                this.connected = false
            }
        },
    },
})
