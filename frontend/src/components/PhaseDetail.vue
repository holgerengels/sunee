<template>
  <div class="phase-grid">
    <div class="phase-card" v-for="(phase, index) in phases" :key="index">
      <div class="phase-name">Phase {{ index + 1 }}</div>
      <div class="phase-power">{{ (phase.power || 0).toFixed(1) }} <span class="unit">W</span></div>
      <div class="phase-details">
        <span>{{ (phase.voltage || 0).toFixed(1) }} V</span>
        <span>{{ (phase.current || 0).toFixed(2) }} A</span>
        <span>PF {{ (phase.pf || 0).toFixed(2) }}</span>
        <span>{{ ((phase.total || 0) / 1000).toFixed(1) }} kWh</span>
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
