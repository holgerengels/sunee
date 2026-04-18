<template>
  <div class="energy-flow">
    <svg viewBox="0 0 700 300" xmlns="http://www.w3.org/2000/svg">
      <!-- Solar Panel -->
      <g transform="translate(80, 60)">
        <rect x="-40" y="-30" width="80" height="60" rx="8" fill="rgba(251, 191, 36, 0.15)" stroke="#fbbf24" stroke-width="1.5"/>
        <text x="0" y="-38" text-anchor="middle" fill="#fbbf24" font-size="11" font-weight="600">SOLAR</text>
        <text x="0" y="6" text-anchor="middle" fill="#f1f5f9" font-size="16" font-weight="700">{{ formatPower(solarPower) }}</text>
        <text x="0" y="22" text-anchor="middle" fill="#94a3b8" font-size="10">{{ solarPower >= 1000 ? 'kW' : 'W' }}</text>
      </g>

      <!-- Arrow Solar → House -->
      <line x1="120" y1="60" x2="295" y2="100" stroke="#fbbf24" stroke-width="2" :stroke-dasharray="solarPower > 0 ? '6 4' : 'none'" :opacity="solarPower > 0 ? 1 : 0.2">
        <animate v-if="solarPower > 0" attributeName="stroke-dashoffset" from="20" to="0" dur="1s" repeatCount="indefinite"/>
      </line>

      <!-- House / Consumption -->
      <g transform="translate(350, 100)">
        <rect x="-55" y="-35" width="110" height="70" rx="10" fill="rgba(167, 139, 250, 0.15)" stroke="#a78bfa" stroke-width="1.5"/>
        <text x="0" y="-42" text-anchor="middle" fill="#a78bfa" font-size="11" font-weight="600">VERBRAUCH</text>
        <text x="0" y="6" text-anchor="middle" fill="#f1f5f9" font-size="16" font-weight="700">{{ formatPower(homePower) }}</text>
        <text x="0" y="22" text-anchor="middle" fill="#94a3b8" font-size="10">{{ homePower >= 1000 ? 'kW' : 'W' }}</text>
      </g>

      <!-- Grid -->
      <g transform="translate(620, 60)">
        <rect x="-40" y="-30" width="80" height="60" rx="8" fill="rgba(59, 130, 246, 0.15)" stroke="#3b82f6" stroke-width="1.5"/>
        <text x="0" y="-38" text-anchor="middle" fill="#3b82f6" font-size="11" font-weight="600">NETZ</text>
        <text x="0" y="6" text-anchor="middle" fill="#f1f5f9" font-size="16" font-weight="700">{{ formatPower(Math.abs(gridPower)) }}</text>
        <text x="0" y="22" text-anchor="middle" fill="#94a3b8" font-size="10">{{ gridPower >= 0 ? 'Bezug' : 'Einsp.' }}</text>
      </g>

      <!-- Arrow House → Grid / Grid → House -->
      <line x1="405" y1="100" x2="580" y2="60" stroke="#3b82f6" stroke-width="2" :stroke-dasharray="gridPower !== 0 ? '6 4' : 'none'" :opacity="gridPower !== 0 ? 1 : 0.2">
        <animate v-if="gridPower !== 0" attributeName="stroke-dashoffset" :from="gridPower >= 0 ? '0' : '20'" :to="gridPower >= 0 ? '20' : '0'" dur="1s" repeatCount="indefinite"/>
      </line>

      <!-- EcoFlow Battery Output Flow to House -->
      <line x1="350" y1="195" x2="350" y2="135" stroke="#22c55e" stroke-width="2" :stroke-dasharray="ecoflowGridOutput !== 0 ? '6 4' : 'none'" :opacity="ecoflowGridOutput !== 0 ? 1 : 0.2">
        <animate v-if="ecoflowGridOutput !== 0" attributeName="stroke-dashoffset" :from="ecoflowGridOutput < 0 ? '20' : '0'" :to="ecoflowGridOutput < 0 ? '0' : '20'" dur="1s" repeatCount="indefinite"/>
      </line>

      <!-- EcoFlow Battery & Output -->
      <g transform="translate(350, 230)">
        <rect x="-55" y="-35" width="110" height="70" rx="8" fill="rgba(34, 197, 94, 0.15)" stroke="#22c55e" stroke-width="1.5"/>
        <text x="0" y="-42" text-anchor="middle" fill="#22c55e" font-size="11" font-weight="600">ECOFLOW BATTERIE</text>
        <text x="0" y="6" text-anchor="middle" fill="#f1f5f9" font-size="16" font-weight="700">{{ formatPower(ecoflowGridOutput) }} {{ Math.abs(ecoflowGridOutput) >= 1000 ? 'kW' : 'W' }}</text>
        <text x="0" y="22" text-anchor="middle" fill="#94a3b8" font-size="10">{{ batterySOC }}% Kapazität</text>
      </g>
    </svg>
  </div>
</template>

<script setup>
const props = defineProps({
    solarPower: { type: Number, default: 0 },
    gridPower: { type: Number, default: 0 },
    homePower: { type: Number, default: 0 },
    batterySOC: { type: Number, default: 0 },
    ecoflowGridOutput: { type: Number, default: 0 }
})

function formatPower(val) {
    if (Math.abs(val) >= 1000) {
        return (val / 1000).toFixed(2)
    }
    return val.toFixed(0)
}
</script>
