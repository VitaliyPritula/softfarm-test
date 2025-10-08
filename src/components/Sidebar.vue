<script setup lang="ts">
import { ref, computed } from 'vue'
import { useMapStore } from '@/services/useMapStore'

const mapStore = useMapStore()
const query = ref('')

const filteredPlaces = computed(() => {
  return mapStore.places.filter((p) =>
    p.name.toLowerCase().includes(mapStore.searchQuery.toLowerCase()),
  )
})

function selectPlace(place: Place) {
  mapStore.setSelectedPlace(place)
}

</script>

<template>
  <div class="sidebar p-2">
    <input
      type="text"
      v-model="mapStore.searchQuery"
      placeholder="Пошук населених пунктів..."
      class="border p-1 w-full mb-2"
    />

    <div v-if="!mapStore.selectedPlace">
      <div
        v-for="place in filteredPlaces"
        :key="place.id"
        class="place-card border p-2 mb-1 cursor-pointer hover:bg-gray-100"
        @click="selectPlace(place)"
      >
        <h4>{{ place.name }}</h4>
      </div>
    </div>

    <div v-else>
      <h3 class="font-bold text-lg mb-2">{{ mapStore.selectedPlace.name }}</h3>
      <p v-if="mapStore.selectedPlace.display_name">
        Full name: {{ mapStore.selectedPlace.display_name }}
      </p>
      <p v-if="mapStore.selectedPlace.type">Type: {{ mapStore.selectedPlace.type }}</p>
      <p v-if="mapStore.selectedPlace.category">Category: {{ mapStore.selectedPlace.category }}</p>
      <p v-if="mapStore.selectedPlace.osm_id">OSM ID: {{ mapStore.selectedPlace.osm_id }}</p>
      <button class="mt-2 px-3 py-1 border rounded" @click="mapStore.setSelectedPlace(null)">
        Назад
      </button>
    </div>
  </div>
</template>
