<template>
  <header class="app-header">
    <router-link to="/" class="app-logo">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <defs>
          <linearGradient id="sunGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#fbbf24"/>
            <stop offset="100%" style="stop-color:#f59e0b"/>
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="20" fill="url(#sunGrad)"/>
        <g stroke="#fbbf24" stroke-width="3" stroke-linecap="round">
          <line x1="50" y1="15" x2="50" y2="8"/>
          <line x1="50" y1="85" x2="50" y2="92"/>
          <line x1="15" y1="50" x2="8" y2="50"/>
          <line x1="85" y1="50" x2="92" y2="50"/>
          <line x1="25.3" y1="25.3" x2="20.3" y2="20.3"/>
          <line x1="74.7" y1="74.7" x2="79.7" y2="79.7"/>
          <line x1="25.3" y1="74.7" x2="20.3" y2="79.7"/>
          <line x1="74.7" y1="25.3" x2="79.7" y2="20.3"/>
        </g>
      </svg>
      <h1>Sunee</h1>
    </router-link>
    <nav class="app-nav">
      <router-link to="/">Dashboard</router-link>
      <router-link to="/history">Verlauf</router-link>
    </nav>
  </header>
  <main class="app-main">
    <router-view />
  </main>
</template>

<script setup>
</script>
