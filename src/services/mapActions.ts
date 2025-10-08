import { useMapStore } from '@/stores/mapStore'
import { lookupByOsm } from '@/services/nominatim'

type OsmItem = {
  osm_type: string
  osm_id: number
  lat: number
  lon: number
}

export async function onCardClick(item: OsmItem) {
  const store = useMapStore()
  const key = `${item.lat.toFixed(5)}|${item.lon.toFixed(5)}`
  const cached = store.getCached(key)

  if (cached && cached.polygon_geojson) {
    store.selectSettlement({ ...cached })
    return
  }

  const resp = await lookupByOsm(item.osm_type, item.osm_id)
  store.cacheSettlement(key, resp)
  store.selectSettlement(resp)
}
