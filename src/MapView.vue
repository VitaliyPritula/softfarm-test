<script setup lang="ts">
import { ref, onMounted, nextTick, watch, computed } from 'vue'
import { LMap, LTileLayer, LPolygon, LMarker, LPopup } from '@vue-leaflet/vue-leaflet'
import 'leaflet/dist/leaflet.css'
import * as turf from '@turf/turf'
import { polygons as rawPolygons } from '@/services/polygons'
import { useMapStore } from '@/services/useMapStore'
import type { LMap as LMapType } from '@vue-leaflet/vue-leaflet'

const mapStore = useMapStore()
const mapRef = ref<LMapType | null>(null)
const searchQuery = ref('')
const selectedPlacePolygon = ref<[number, number][][]>([])

// Обробка полігонів: [lat, lng] для Leaflet та центр
const processedPolygons = rawPolygons.map((polygon) => {
  const coordinates = [polygon.polygon.map((p) => [p.lat, p.lng])]
  const turfCoords = [polygon.polygon.map((p) => [p.lng, p.lat])]
  const turfPolygon = turf.polygon(turfCoords)
  const centerCoords = turf.center(turfPolygon).geometry.coordinates
  return {
    id: polygon.id,
    name: polygon.name,
    coordinates,
    center: [centerCoords[1], centerCoords[0]] as [number, number],
  }
})
mapStore.setPolygons(processedPolygons)

// Фільтрація населений пунктів по пошуку
const filteredPlaces = computed(() => {
  if (!searchQuery.value) return mapStore.places
  return mapStore.places.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.value.toLowerCase()),
  )
})

// Вибрані полігони для маркерів
const polygonsToShow = computed(() =>
  mapStore.selectedPlace ? [mapStore.selectedPlace] : mapStore.polygons,
)

// Збір всіх координат для fitBounds
function getAllPolygonCoordinates(): [number, number][] {
  const allCoords: [number, number][] = []
  mapStore.polygons.forEach((polygon) =>
    polygon.coordinates.forEach((ring) => ring.forEach((coord) => allCoords.push(coord))),
  )
  return allCoords
}

// Після монтовання фокус на всі полігони та завантаження даних
onMounted(async () => {
  await nextTick()
  const map = mapRef.value?.mapObject
  if (map) {
    const allCoords = getAllPolygonCoordinates()
    if (allCoords.length > 0) map.fitBounds(allCoords)
  }

  // Завантажуємо населені пункти для всіх полігонів
  for (const polygon of mapStore.polygons) {
    const place = await mapStore.fetchPlaceForPolygon(polygon)
    // Якщо вже вибрано, встановлюємо контур
    if (place && place.id === mapStore.selectedPlace?.id && place.polygon) {
      selectedPlacePolygon.value = place.polygon
    }
  }
})

// Watch для фокусування на вибраному пункті та завантаження контуру
watch(
  () => mapStore.selectedPlace,
  async (place) => {
    const map = mapRef.value?.mapObject
    if (!map) return

    if (!place) {
      selectedPlacePolygon.value = []
      const allCoords = getAllPolygonCoordinates()
      if (allCoords.length) map.fitBounds(allCoords)
      return
    }

    // Завжди одразу центр і масштаб
    if (place.center) {
      map.setView(place.center, 14)
    }

    // Далі можна підвантажити полігон для червоного контуру
    if (!place.polygon) {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=geojson&polygon_geojson=1&q=${encodeURIComponent(place.name)}`
        const res = await fetch(url)
        const data = await res.json()
        if (data.features?.[0]?.geometry?.coordinates) {
          const geo = data.features[0].geometry
          if (geo.type === 'Polygon') {
            selectedPlacePolygon.value = geo.coordinates.map(ring =>
              ring.map(([lng, lat]) => [lat, lng])
            )
          } else if (geo.type === 'MultiPolygon') {
            selectedPlacePolygon.value = geo.coordinates.map(polygon =>
              polygon.map(ring => ring.map(([lng, lat]) => [lat, lng]))
            )
          }
        }
      } catch (err) {
        console.error('Error fetching place polygon:', err)
      }
    } else {
      selectedPlacePolygon.value = place.polygon.map(ring =>
        ring.map(([lat, lng]) => [lat, lng])
      )
    }
  },
  { immediate: true }
)


// Кнопка "Назад"
function resetSelection() {
  mapStore.setSelectedPlace(null)
}

const zoom = ref(6)
const center = ref<[number, number]>([49, 32])
</script>

<template>
  <div class="app" style="display: flex; height: 100vh">
    <!-- Сайдбар -->
    <div
      class="sidebar"
      style="width: 300px; padding: 1rem; border-right: 1px solid #ccc; overflow-y: auto"
    >
      <input
        v-model="searchQuery"
        placeholder="Пошук населеного пункту"
        style="width: 100%; margin-bottom: 1rem; padding: 0.5rem"
      />
      <button @click="resetSelection()" style="margin-top: 1rem; padding: 0.5rem">Назад</button>
      <ul v-if="!mapStore.selectedPlace">
        <li
          v-for="place in filteredPlaces"
          :key="place.id"
          @click="mapStore.setSelectedPlace(place)"
          style="cursor: pointer; padding: 0.25rem 0"
        >
          {{ place.name }}
        </li>
      </ul>
      <div v-else>
        <h3>{{ mapStore.selectedPlace.name }}</h3>
        <p
          v-for="(value, key) in mapStore.selectedPlace"
          :key="key"
          v-if="typeof value !== 'object'"
        >
          {{ key }}: {{ value }}
        </p>
      </div>
    </div>

    <!-- Карта -->
    <LMap ref="mapRef" style="flex: 1; width: 100%" :zoom="zoom" :center="center">
      <LTileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="© OpenStreetMap contributors"
      />

      <!-- Полігони -->
      <LPolygon
        v-for="polygon in processedPolygons"
        :key="polygon.id"
        :lat-lngs="polygon.coordinates"
        color="#3388ff"
      />

      <!-- Контур вибраного населеного пункту -->
      <LPolygon v-if="selectedPlacePolygon.length" :lat-lngs="selectedPlacePolygon" color="red" />

      <!-- Маркери центрів / вибраний пункт -->
      <LMarker
        v-for="polygon in polygonsToShow"
        :key="'center-' + polygon.id"
        :lat-lng="polygon.center"
      >
        <LPopup>{{ polygon.name }}</LPopup>
      </LMarker>
    </LMap>
  </div>
</template>
