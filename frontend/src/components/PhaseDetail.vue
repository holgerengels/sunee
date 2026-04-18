<template>
  <div class="phase-grid">
    <div class="phase-card" v-for="(phase, index) in phases" :key="index">
      <div class="phase-name">Phase {{ index + 1 }}</div>
      <div class="phase-power">{{ phase.power.toFixed(1) }} <span class="unit">W</span></div>
      <div class="phase-details">
        <span>{{ phase.voltage.toFixed(1) }} V</span>
        <span>{{ phase.current.toFixed(2) }} A</span>
        <span>PF {{ phase.pf.toFixed(2) }}</span>
        <span>{{ (phase.total / 1000).toFixed(1) }} kWh</span>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
    phases: {
        type: Array,
        default: () => [],
    },
})
</script>
