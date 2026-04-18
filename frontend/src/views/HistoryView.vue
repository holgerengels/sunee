<template>
  <div>
    <div class="section-title">📈 Verlauf – Wechselrichter</div>

    <div class="history-controls">
      <select v-model="timeRange" @change="loadHistory">
        <option value="1h">Letzte Stunde</option>
        <option value="6h">Letzte 6 Stunden</option>
        <option value="24h">Letzte 24 Stunden</option>
        <option value="7d">Letzte 7 Tage</option>
        <option value="30d">Letzte 30 Tage</option>
      </select>
      <wa-button variant="default" size="small" @click="loadHistory">
        Aktualisieren
      </wa-button>
    </div>

    <div class="chart-container">
      <wa-spinner v-if="inverterStore.loading" style="margin: auto; display: block;"></wa-spinner>
      <canvas v-else ref="chartCanvas" class="chart-canvas"></canvas>
      <div v-if="!inverterStore.loading && inverterStore.history.length === 0" class="disconnected-overlay">
        <div class="icon">📊</div>
        <div class="message">Keine Daten im gewählten Zeitraum</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, nextTick } from 'vue'
import { useInverterStore } from '../stores/inverterStore.js'
import { format } from 'date-fns'

const inverterStore = useInverterStore()
const timeRange = ref('24h')
const chartCanvas = ref(null)

function getTimeRange() {
    const now = new Date()
    const ranges = {
        '1h': 60 * 60 * 1000,
        '6h': 6 * 60 * 60 * 1000,
        '24h': 24 * 60 * 60 * 1000,
        '7d': 7 * 24 * 60 * 60 * 1000,
        '30d': 30 * 24 * 60 * 60 * 1000,
    }
    const from = new Date(now.getTime() - (ranges[timeRange.value] || ranges['24h']))
    return { from, to: now }
}

async function loadHistory() {
    const { from, to } = getTimeRange()
    await inverterStore.fetchHistory(from, to)
    await nextTick()
    drawChart()
}

function drawChart() {
    const canvas = chartCanvas.value
    if (!canvas) return

    const data = [...inverterStore.history].reverse()
    if (data.length === 0) return

    const ctx = canvas.getContext('2d')
    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()

    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.scale(dpr, dpr)

    const W = rect.width
    const H = rect.height
    const padding = { top: 20, right: 20, bottom: 40, left: 60 }
    const chartW = W - padding.left - padding.right
    const chartH = H - padding.top - padding.bottom

    // Clear
    ctx.clearRect(0, 0, W, H)

    // Get data ranges
    const powers = data.map(d => d.ac_power || 0)
    const times = data.map(d => new Date(d.timestamp).getTime())
    const maxPower = Math.max(...powers, 100)
    const minTime = Math.min(...times)
    const maxTime = Math.max(...times)
    const timeSpan = maxTime - minTime || 1

    // Draw grid
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 0.5
    const gridLines = 5
    for (let i = 0; i <= gridLines; i++) {
        const y = padding.top + (chartH / gridLines) * i
        ctx.beginPath()
        ctx.moveTo(padding.left, y)
        ctx.lineTo(W - padding.right, y)
        ctx.stroke()

        // Y axis labels
        const val = maxPower - (maxPower / gridLines) * i
        ctx.fillStyle = '#64748b'
        ctx.font = '11px Inter, sans-serif'
        ctx.textAlign = 'right'
        ctx.fillText(val >= 1000 ? (val / 1000).toFixed(1) + ' kW' : val.toFixed(0) + ' W', padding.left - 8, y + 4)
    }

    // Draw AC power line
    ctx.beginPath()
    ctx.strokeStyle = '#fbbf24'
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'

    for (let i = 0; i < data.length; i++) {
        const x = padding.left + ((times[i] - minTime) / timeSpan) * chartW
        const y = padding.top + chartH - (powers[i] / maxPower) * chartH

        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
    }
    ctx.stroke()

    // Fill gradient under line
    const gradient = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartH)
    gradient.addColorStop(0, 'rgba(251, 191, 36, 0.3)')
    gradient.addColorStop(1, 'rgba(251, 191, 36, 0.0)')

    ctx.lineTo(padding.left + ((times[times.length - 1] - minTime) / timeSpan) * chartW, padding.top + chartH)
    ctx.lineTo(padding.left + ((times[0] - minTime) / timeSpan) * chartW, padding.top + chartH)
    ctx.closePath()
    ctx.fillStyle = gradient
    ctx.fill()

    // X axis time labels
    ctx.fillStyle = '#64748b'
    ctx.font = '11px Inter, sans-serif'
    ctx.textAlign = 'center'
    const labelCount = Math.min(6, data.length)
    for (let i = 0; i < labelCount; i++) {
        const idx = Math.floor((data.length - 1) * (i / (labelCount - 1)))
        const x = padding.left + ((times[idx] - minTime) / timeSpan) * chartW
        const date = new Date(times[idx])
        const label = timeRange.value === '1h' || timeRange.value === '6h'
            ? format(date, 'HH:mm')
            : format(date, 'dd.MM HH:mm')
        ctx.fillText(label, x, H - 10)
    }
}

onMounted(() => {
    loadHistory()
})

watch(timeRange, loadHistory)
</script>
