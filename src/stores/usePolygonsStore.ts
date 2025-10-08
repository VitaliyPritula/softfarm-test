import { defineStore } from 'pinia';
import { ref } from 'vue';

export const usePolygonsStore = defineStore('polygons', () => {
  const polygons = ref([]); // масив полігонів (GeoJSON-like)
  const settlements = ref<Record<string, any>>({}); // кеш: key -> Nominatim response
  const selectedSettlement = ref(null);
  const loading = ref(false);

  function setPolygons(data) {
    polygons.value = data;
  }
  function cacheSettlement(key, data) {
    settlements.value[key] = data;
  }
  function getCached(key) {
    return settlements.value[key];
  }
  function selectSettlement(obj) {
    selectedSettlement.value = obj;
  }
  function clearSelection() {
    selectedSettlement.value = null;
  }

  return {
    polygons,
    settlements,
    selectedSettlement,
    loading,
    setPolygons,
    cacheSettlement,
    getCached,
    selectSettlement,
    clearSelection
  };
});
