import { defineStore } from 'pinia'
import api from '../axios.js'

export const useInverterStore = defineStore('inverter', {
    state: () => ({
        connected: false,
        data: null,
        history: [],
        loading: false,
        error: null,
    }),

    getters: {
        acPower: (state) => state.data?.ac_power ?? 0,
        dcPower: (state) => state.data?.dc_power ?? 0,
        acVoltage: (state) => state.data?.ac_voltage ?? 0,
        acCurrent: (state) => state.data?.ac_current ?? 0,
        acFrequency: (state) => state.data?.ac_frequency ?? 0,
        acEnergyKwh: (state) => (state.data?.ac_energy_wh ?? 0) / 1000,
        dcVoltage: (state) => state.data?.dc_voltage ?? 0,
        dcCurrent: (state) => state.data?.dc_current ?? 0,
        temperature: (state) => state.data?.temperature ?? 0,
        statusText: (state) => state.data?.statusText ?? 'Unbekannt',
        status: (state) => state.data?.status ?? 0,
    },

    actions: {
        async fetchCurrent() {
            try {
                const { data } = await api.get('/inverter/current')
                this.connected = data.connected
                this.data = data.data
                this.error = null
            } catch (err) {
                this.error = err.message
                this.connected = false
            }
        },

        async fetchHistory(from, to) {
            this.loading = true
            try {
                const params = {}
                if (from) params.from = from.toISOString()
                if (to) params.to = to.toISOString()
                const { data } = await api.get('/inverter/history', { params })
                this.history = data
            } catch (err) {
                this.error = err.message
            } finally {
                this.loading = false
            }
        },
    },
})
