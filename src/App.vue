<template>

   <div class="flex h-screen relative">
    <aside class="w-80 bg-gray-800 text-white flex-shrink-0 flex flex-col">
      <slot name="sidebar" />
    </aside>
    <!-- Main content (map) -->
    <main class="flex-1 bg-gray-100">
      <MapView />
    </main>
  </div>
</template>

<script setup lang="ts">
import MapView from './MapView.vue'
</script>
