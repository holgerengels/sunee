import { defineStore } from 'pinia'
import api from '../axios.js'

export const useSmartmeterStore = defineStore('smartmeter', {
    state: () => ({
        connected: false,
        data: null,
        error: null,
    }),

    getters: {
        totalPower: (state) => state.data?.total_power ?? 0,
        emeters: (state) => state.data?.emeters ?? [],
        phase(state) {
            return (index) => state.data?.emeters?.[index] ?? null
        },
    },

    actions: {
        async fetchCurrent() {
            try {
                const { data } = await api.get('/smartmeter/current')
                this.connected = data.connected
                this.data = data.data
                this.error = null
            } catch (err) {
                this.error = err.message
                this.connected = false
            }
        },
    },
})
