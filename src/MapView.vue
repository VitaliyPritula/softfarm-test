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
const loading = ref(false)

const selectedPlacePolygon = ref<[number, number][][][]>([])

function colorForIndex(i: number) {
  const hue = (i * 47) % 360
  return `hsl(${hue} 70% 50%)`
}

const processedPolygons = rawPolygons.map((polygon, idx) => {
  const coordinates = [polygon.polygon.map((p) => [p.lat, p.lng])]
  const turfCoords = [polygon.polygon.map((p) => [p.lng, p.lat])]
  const turfPolygon = turf.polygon(turfCoords)
  const centerCoords = turf.center(turfPolygon).geometry.coordinates
  return {
    id: polygon.id,
    name: polygon.name,
    coordinates,
    center: [centerCoords[1], centerCoords[0]] as [number, number],
    color: colorForIndex(idx),
  }
})
mapStore.setPolygons(processedPolygons)

const filteredPlaces = computed(() => {
  if (!searchQuery.value) return mapStore.places
  return mapStore.places.filter((p) =>
    (p.name || '').toLowerCase().includes(searchQuery.value.toLowerCase())
  )
})

const polygonsToShow = computed(() =>
  mapStore.selectedPlace ? [mapStore.selectedPlace] : mapStore.polygons
)

function getAllPolygonCoordinates(): [number, number][] {
  const allCoords: [number, number][] = []
  mapStore.polygons.forEach((polygon) =>
    polygon.coordinates.forEach((ring) => ring.forEach((coord) => allCoords.push(coord)))
  )
  return allCoords
}

async function fetchPlacePolygon(place: any) {
  try {
    loading.value = true
    let geo = null
    if (place.osm_type && place.osm_id) {
      const prefix = `${place.osm_type[0].toUpperCase()}${place.osm_id}`
      const url = `https://nominatim.openstreetmap.org/lookup?osm_ids=${encodeURIComponent(prefix)}&format=geojson&polygon_geojson=1`
      const res = await fetch(url)
      if (res.ok) {
        const data = await res.json()
        geo = data.features?.[0]?.geometry
      }
    }

    if (!geo) {
      const url2 = `https://nominatim.openstreetmap.org/search?format=geojson&polygon_geojson=1&q=${encodeURIComponent(place.display_name || place.name || '')}`
      const res2 = await fetch(url2)
      if (res2.ok) {
        const data2 = await res2.json()
        geo = data2.features?.[0]?.geometry
      }
    }
    return geo
  } catch (err) {
    console.error('fetchPlacePolygon error', err)
  } finally {
    loading.value = false
  }
  return null
}

function geojsonToLatLngArrays(geo: any): [number, number][][][] {
  if (!geo) return []
  if (geo.type === 'Polygon')
    return [geo.coordinates.map((ring: number[][]) => ring.map(([lng, lat]) => [lat, lng]))]
  if (geo.type === 'MultiPolygon')
    return geo.coordinates.map((poly: number[][][]) =>
      poly.map((ring: number[][]) => ring.map(([lng, lat]) => [lat, lng]))
    )
  return []
}

onMounted(async () => {
  await nextTick()
  const map = mapRef.value?.mapObject
  if (map) {
    const allCoords = getAllPolygonCoordinates()
    if (allCoords.length > 0) map.fitBounds(allCoords)
  }

  for (const polygon of mapStore.polygons) {
    await mapStore.fetchPlaceForPolygon(polygon)
  }
})

watch(
  () => mapStore.selectedPlace,
  async (place) => {
    const map = mapRef.value?.mapObject
    if (!map) return

    selectedPlacePolygon.value = []

    if (!place) {
      const allCoords = getAllPolygonCoordinates()
      if (allCoords.length) map.fitBounds(allCoords)
      return
    }

    if (place.center) map.setView(place.center, 14)

    if (!place.polygon) {
      const geo = await fetchPlacePolygon(place)
      const polys = geo ? geojsonToLatLngArrays(geo) : []
      if (polys.length) {
        selectedPlacePolygon.value = polys
        const idx = mapStore.places.findIndex((p) => p.id === place.id)
        if (idx !== -1) {
          const updated = [...mapStore.places]
          updated[idx] = { ...updated[idx], polygon: polys }
          mapStore.setPlaces(updated)
          if (mapStore.selectedPlace?.id === updated[idx].id)
            mapStore.setSelectedPlace(updated[idx])
        }
      }
    } else {
      selectedPlacePolygon.value = Array.isArray(place.polygon[0][0][0])
        ? (place.polygon as [number, number][][][])
        : [place.polygon as [number, number][][]]
    }

    if (selectedPlacePolygon.value.length) {
      const bounds: [number, number][] = []
      selectedPlacePolygon.value.forEach((poly) =>
        poly.forEach((ring) => ring.forEach((pt) => bounds.push(pt)))
      )
      if (bounds.length) map.fitBounds(bounds)
    }
  },
  { immediate: true }
)

function resetSelection() {
  mapStore.setSelectedPlace(null)
}

const zoom = ref(6)
const center = ref<[number, number]>([49, 32])
</script>

<template>
  <div class="app" style="display: flex; height: 100vh">
    <div class="sidebar" style="width: 300px; padding: 1rem; border-right: 1px solid #ccc; overflow-y: auto">
      <input
        v-model="searchQuery"
        placeholder="Пошук населеного пункту"
        style="width: 100%; margin-bottom: 1rem; padding: 0.5rem"
      />
      <button @click="resetSelection()" style="margin-top: 1rem; padding: 0.5rem">Назад</button>

      <div v-if="loading" style="padding: 1rem; color: gray">Завантаження контуру...</div>

      <ul v-if="!mapStore.selectedPlace && !loading">
        <li
          v-for="place in filteredPlaces"
          :key="place.id"
          @click="mapStore.setSelectedPlace(place)"
          style="cursor: pointer; padding: 0.25rem 0"
        >
          {{ place.name }}
        </li>
      </ul>

      <div v-else-if="mapStore.selectedPlace && !loading">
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

    <LMap ref="mapRef" style="flex: 1; width: 100%" :zoom="zoom" :center="center">
      <LTileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="© OpenStreetMap contributors"
      />

      <LPolygon
        v-for="polygon in processedPolygons"
        :key="polygon.id"
        :lat-lngs="polygon.coordinates"
        :color="polygon.color"
        :fill-color="polygon.color"
        :fill-opacity="0.4"
      />

      <LPolygon
        v-for="(poly, i) in selectedPlacePolygon"
        :key="'sel-poly-' + i"
        :lat-lngs="poly"
        color="red"
        :fill-color="'rgba(255,0,0,0.15)'"
      />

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
