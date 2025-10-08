import { defineStore } from 'pinia'

export interface Polygon {
  id: number
  name: string
  coordinates: [number, number][][]
}

export interface Place {
  id: number
  name: string
  boundingbox?: string[]
  polygon?: [number, number][][]
  [key: string]: any
}

export const useMapStore = defineStore('map', {
  state: () => ({
    polygons: [] as Polygon[],
    places: [] as Place[],
    selectedPlace: null as Place | null,
    searchQuery: '' as string,  // додано для сайдбару
  }),
  actions: {
    setPolygons(polygons: Polygon[]) { this.polygons = polygons },
    setPlaces(places: Place[]) { this.places = places },
    setSelectedPlace(place: Place | null) { this.selectedPlace = place },
    setSearchQuery(query: string) { this.searchQuery = query },

    async fetchPlaceForPolygon(polygon: Polygon) {
      const existing = this.places.find((p) => p.id === polygon.id)
      if (existing) return existing

      try {
        const [lat, lon] = polygon.center!
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`
        const res = await fetch(url)
        const data = await res.json()

        const place: Place = {
          id: polygon.id,
          name: data.name || 'Unknown',
          boundingbox: data.boundingbox,
          ...data,
        }

        this.places.push(place)
        return place
      } catch (err) {
        console.error('Nominatim fetch error:', err)
        return null
      }
    },
  },
  getters: {
    filteredPlaces: (state) =>
      state.places.filter(p =>
        p.name.toLowerCase().includes(state.searchQuery.toLowerCase())
      )
  }
})

