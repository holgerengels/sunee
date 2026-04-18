<template>
  <span class="status-badge" :class="statusClass">
    <span class="dot"></span>
    {{ label }}
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
    connected: { type: Boolean, default: false },
    status: { type: String, default: '' },
})

const statusClass = computed(() => {
    if (props.connected) return 'online'
    if (props.status === 'pending' || props.status === 'Nicht konfiguriert') return 'pending'
    return 'offline'
})

const label = computed(() => {
    if (props.connected) return props.status || 'Online'
    if (props.status) return props.status
    return 'Offline'
})
</script>
