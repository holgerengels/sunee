<template>
  <div class="dashboard-wrapper">
    <!-- Energy Flow Diagram -->
    <EnergyFlow
      :solarPower="inverterStore.acPower"
      :gridPower="smartmeterStore.totalPower"
      :homePower="computedHomePower"
      :ecoflowGridOutput="ecoflowStore.batteryPower"
      :batterySOC="ecoflowStore.batterySOC"
    />

    <!-- Inverter Section -->
    <section class="dashboard-section">
      <div class="section-title">☀️ Wechselrichter – SolarEdge</div>
      <div class="dashboard-grid">
        <PowerCard
          label="AC Leistung"
          icon="⚡"
          variant="solar"
          :value="inverterStore.acPower"
          :unit="inverterStore.acPower >= 1000 ? 'kW' : 'W'"
          :connected="inverterStore.connected"
          :statusText="inverterStore.statusText"
        </PowerCard>

        <PowerCard
          label="DC Leistung (Panel)"
          icon="🔆"
          variant="solar"
          :value="inverterStore.dcPower"
          :unit="inverterStore.dcPower >= 1000 ? 'kW' : 'W'"
          :connected="inverterStore.connected"
          :statusText="inverterStore.statusText"
        </PowerCard>
      </div>
    </section>

    <!-- Smartmeter Section -->
    <section class="dashboard-section">
      <div class="section-title">📊 Smartmeter – Shelly 3EM</div>
      <div class="dashboard-grid">
        <PowerCard
          label="Netz gesamt"
          icon="🔌"
          variant="grid"
          :value="smartmeterStore.totalPower"
          :unit="Math.abs(smartmeterStore.totalPower) >= 1000 ? 'kW' : 'W'"
          :connected="smartmeterStore.connected"
          :statusText="smartmeterStore.connected ? (smartmeterStore.totalPower >= 0 ? 'Bezug' : 'Einspeisung') : 'Nicht konfiguriert'"
        >
          <template v-if="smartmeterStore.connected" #details>
            <div class="card-single-detail">
              <span>Status</span>
              <strong>{{ smartmeterStore.totalPower >= 0 ? 'Bezug' : 'Einspeisung' }}</strong>
            </div>
          </template>
        </PowerCard>
      </div>
    </section>

    <!-- EcoFlow Section -->
    <section class="dashboard-section">
      <div class="section-title">🔋 EcoFlow Stream</div>
      <div class="dashboard-grid">
        <PowerCard
          label="Speicher"
          icon="🔋"
          variant="battery"
          :value="ecoflowStore.batteryPower"
          :unit="Math.abs(ecoflowStore.batteryPower) >= 1000 ? 'kW' : 'W'"
          :connected="ecoflowStore.connected"
          :statusText="ecoflowStore.connected ? (ecoflowStore.batteryPower > 0 ? 'Entladen (Liefern)' : (ecoflowStore.batteryPower < 0 ? 'Laden' : 'Standby')) : 'Nicht konfiguriert'"
        >
          <template v-if="ecoflowStore.connected" #details>
            <div class="card-single-detail">
              <span>Ladezustand</span>
              <strong>{{ ecoflowStore.batterySOC }} %</strong>
            </div>
          </template>
        </PowerCard>
      </div>
    </section>
    <!-- Raw Data Debug Section -->
    <section class="dashboard-section debug-section">
      <div class="section-title">🐛 Raw Data (Debug)</div>
      <div class="dashboard-grid debug-grid">
        <div class="debug-card">
          <h4>SolarEdge Inverter</h4>
          <pre v-if="inverterStore.error" class="error">{{ inverterStore.error }}</pre>
          <pre v-else>{{ inverterStore.data ? JSON.stringify(inverterStore.data, null, 2) : 'No data' }}</pre>
        </div>
        <div class="debug-card">
          <h4>Shelly 3EM</h4>
          <pre v-if="smartmeterStore.error" class="error">{{ smartmeterStore.error }}</pre>
          <pre v-else>{{ smartmeterStore.data ? JSON.stringify(smartmeterStore.data, null, 2) : 'No data' }}</pre>
        </div>
        <div class="debug-card">
          <h4>EcoFlow</h4>
          <pre v-if="ecoflowStore.error" class="error">{{ ecoflowStore.error }}</pre>
          <pre v-else>{{ ecoflowStore.data ? JSON.stringify(ecoflowStore.data, null, 2) : 'No data' }}</pre>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.debug-section {
  margin-top: 2rem;
  opacity: 0.8;
}
.debug-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1rem;
}
.debug-card {
  background: var(--bg-card, #1e293b);
  border-radius: 12px;
  padding: 1rem;
  border: 1px solid var(--border-color, #334155);
}
.debug-card h4 {
  margin: 0 0 0.5rem 0;
  color: var(--text-muted, #94a3b8);
  font-size: 0.9rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.debug-card pre {
  margin: 0;
  padding: 0.5rem;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  font-size: 0.8rem;
  color: #a78bfa;
  overflow-x: auto;
  white-space: pre-wrap;
  word-wrap: break-word;
}
</style>

<script setup>
import { onMounted, onUnmounted, computed } from 'vue'
import { useInverterStore } from '../stores/inverterStore.js'
import { useSmartmeterStore } from '../stores/smartmeterStore.js'
import { useEcoflowStore } from '../stores/ecoflowStore.js'
import PowerCard from '../components/PowerCard.vue'
import PhaseDetail from '../components/PhaseDetail.vue'
import EnergyFlow from '../components/EnergyFlow.vue'

const inverterStore = useInverterStore()
const smartmeterStore = useSmartmeterStore()
const ecoflowStore = useEcoflowStore()

const computedHomePower = computed(() => {
    // Verbrauch = Solar (Inverter) + Speicher (Entladen ist positiv, Laden negativ) + Netzbezug (Bezug ist positiv)
    return inverterStore.acPower + ecoflowStore.batteryPower + smartmeterStore.totalPower
})

let refreshInterval = null

function fetchAll() {
    inverterStore.fetchCurrent()
    smartmeterStore.fetchCurrent()
    ecoflowStore.fetchCurrent()
}

onMounted(() => {
    fetchAll()
    refreshInterval = setInterval(fetchAll, 5000)
})

onUnmounted(() => {
    if (refreshInterval) clearInterval(refreshInterval)
})
</script>
