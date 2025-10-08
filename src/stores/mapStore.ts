import { defineStore } from 'pinia'
import axios from 'axios'

export interface Polygon {
  id: number
  name: string
  coordinates: [number, number][][]
  center?: [number, number]
}

export interface Place {
  id: number
  name: string
  lat?: number
  lon?: number
  display_name?: string
  osm_type?: string
  boundingbox?: string[]
  polygon?: [number, number][][]
  [key: string]: any
}

export const useMapStore = defineStore('map', {
  state: () => ({
    polygons: [] as Polygon[],
    places: [] as Place[],
    selectedPlace: null as Place | null,
  }),
  actions: {
    setPolygons(polygons: Polygon[]) {
      this.polygons = polygons
    },
    setPlaces(places: Place[]) {
      this.places = places
    },
    setSelectedPlace(place: Place | null) {
      this.selectedPlace = place
    },
    async fetchPlaceForPolygon(polygon: Polygon) {
      // Перевірка кешу
      const cached = this.places.find(p => p.id === polygon.id)
      if (cached) return cached

      try {
        const [lat, lon] = polygon.center!
        const response = await axios.get(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&polygon_geojson=1`
        )
        const place: Place = {
          id: polygon.id,
          name: response.data.name || response.data.display_name,
          ...response.data,
        }
        this.places.push(place)
        return place
      } catch (err) {
        console.error(err)
        return null
      }
    },
  },
})
