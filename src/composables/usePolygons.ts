import { computed } from 'vue';
import * as turf from '@turf/turf';
import { POLYGONS } from '@/data/polygons';
import { usePolygonsStore } from '@/store/usePolygonsStore';
import { reverseGeocode, bulkReverseWithThrottle } from '@/services/nominatim';

export function usePolygons() {
  const store = usePolygonsStore();

  // Завантажити локальні полігони у стор
  function initPolygons() {
    // перетворити в GeoJSON-обʼєкти, додати id
    const geos = POLYGONS.map(p => ({
      id: p.id,
      properties: p.properties || {},
      geometry: p.geometry
    }));
    store.setPolygons(geos);
  }

  // Обчислити центри для всіх полігонів
  function computeCenters() {
    return store.polygons.map(poly => {
      const fc = turf.feature(poly.geometry, poly.properties);
      const c = turf.centroid(fc);
      const [lon, lat] = c.geometry.coordinates;
      return { id: poly.id, lat, lon };
    });
  }

  // Запитати Nominatim для центрів з кешем і throttle
  async function fetchSettlementsForAll(onProgress?: (i:number)=>void) {
    const centers = computeCenters();
    await bulkReverseWithThrottle(centers.map(c=>({lat:c.lat,lon:c.lon})), (i, resp) => {
      const key = `${centers[i].lat.toFixed(5)}|${centers[i].lon.toFixed(5)}`;
      store.cacheSettlement(key, resp);
      if (onProgress) onProgress(i);
    });
  }

  return {
    initPolygons,
    computeCenters,
    fetchSettlementsForAll,
  };
}
