<template>
  <div class="dashboard-wrapper">
    <!-- Energy Flow Diagram -->
    <EnergyFlow
      :solarPower="inverterStore.acPower"
      :gridPower="smartmeterStore.totalPower"
      :homePower="computedHomePower"
      :ecoflowGridOutput="ecoflowStore.gridOutput"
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
        >
          <template #details>
            <div class="card-detail">
              <span class="label">Spannung</span>
              <span class="value">{{ inverterStore.acVoltage.toFixed(1) }} V</span>
            </div>
            <div class="card-detail">
              <span class="label">Strom</span>
              <span class="value">{{ inverterStore.acCurrent.toFixed(2) }} A</span>
            </div>
            <div class="card-detail">
              <span class="label">Frequenz</span>
              <span class="value">{{ inverterStore.acFrequency.toFixed(1) }} Hz</span>
            </div>
            <div class="card-detail">
              <span class="label">Energie gesamt</span>
              <span class="value">{{ inverterStore.acEnergyKwh.toFixed(1) }} kWh</span>
            </div>
          </template>
        </PowerCard>

        <PowerCard
          label="DC Leistung (Panel)"
          icon="🔆"
          variant="solar"
          :value="inverterStore.dcPower"
          :unit="inverterStore.dcPower >= 1000 ? 'kW' : 'W'"
          :connected="inverterStore.connected"
          :statusText="inverterStore.statusText"
        >
          <template #details>
            <div class="card-detail">
              <span class="label">DC Spannung</span>
              <span class="value">{{ inverterStore.dcVoltage.toFixed(1) }} V</span>
            </div>
            <div class="card-detail">
              <span class="label">DC Strom</span>
              <span class="value">{{ inverterStore.dcCurrent.toFixed(2) }} A</span>
            </div>
            <div class="card-detail">
              <span class="label">Temperatur</span>
              <span class="value">{{ inverterStore.temperature.toFixed(1) }} °C</span>
            </div>
            <div class="card-detail">
              <span class="label">Status</span>
              <span class="value">{{ inverterStore.statusText }}</span>
            </div>
          </template>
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
          <template v-if="smartmeterStore.emeters.length > 0" #details>
            <PhaseDetail :phases="smartmeterStore.emeters" />
          </template>
        </PowerCard>
      </div>
    </section>

    <!-- EcoFlow Section -->
    <section class="dashboard-section">
      <div class="section-title">🔋 EcoFlow Stream</div>
      <div class="dashboard-grid">
        <PowerCard
          label="EcoFlow Batterie"
          icon="🔋"
          variant="battery"
          :value="Math.abs(ecoflowStore.gridOutput)"
          unit="W"
          :connected="ecoflowStore.connected"
          :statusText="ecoflowStore.connected ? (ecoflowStore.gridOutput > 0 ? 'Entladen (Liefern)' : (ecoflowStore.gridOutput < 0 ? 'Laden' : 'Standby')) : 'Nicht konfiguriert'"
        >
          <template v-if="ecoflowStore.connected" #details>
            <div class="card-detail">
              <span class="label">Batterie</span>
              <span class="value">{{ ecoflowStore.batterySOC }} %</span>
            </div>
            <div class="card-detail">
              <span class="label">Leistung</span>
              <span class="value">{{ ecoflowStore.gridOutput > 0 ? 'Liefert' : 'Lädt' }} {{ Math.abs(ecoflowStore.gridOutput).toFixed(0) }} W</span>
            </div>
          </template>
        </PowerCard>
      </div>
    </section>
  </div>
</template>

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
    // Home consumption = grid draw + solar production + battery output
    return smartmeterStore.totalPower + inverterStore.acPower + ecoflowStore.gridOutput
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
