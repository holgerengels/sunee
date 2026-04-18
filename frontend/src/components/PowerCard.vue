<template>
  <div class="power-card" :class="variant">
    <div class="card-header">
      <div class="card-title">
        <div class="card-icon" :class="variant">
          <span>{{ icon }}</span>
        </div>
        <span class="card-label">{{ label }}</span>
      </div>
      <StatusBadge :connected="connected" :status="statusText" />
    </div>

    <div v-if="connected">
      <div class="card-value">
        {{ formatValue(value) }}<span class="unit">{{ unit }}</span>
      </div>
      <div class="card-detail-grid" v-if="$slots.details">
        <slot name="details" />
      </div>
    </div>

    <div v-else class="disconnected-overlay">
      <div class="icon">⚡</div>
      <div class="message">Keine Verbindung</div>
    </div>
  </div>
</template>

<script setup>
import StatusBadge from './StatusBadge.vue'

const props = defineProps({
    label: { type: String, required: true },
    icon: { type: String, default: '⚡' },
    variant: { type: String, default: 'solar' },
    value: { type: Number, default: 0 },
    unit: { type: String, default: 'W' },
    connected: { type: Boolean, default: false },
    statusText: { type: String, default: '' },
})

function formatValue(val) {
    if (Math.abs(val) >= 1000) {
        return (val / 1000).toFixed(2)
    }
    return val.toFixed(1)
}
</script>
