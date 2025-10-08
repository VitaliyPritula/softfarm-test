const BASE = 'https://nominatim.openstreetmap.org';

function sleep(ms: number) {
  return new Promise(res => setTimeout(res, ms));
}

// Обов'язково встанови свої заголовки User-Agent/Referer
const defaultHeaders = {
  'Accept': 'application/json',
  // Nominatim чутливий до UA, краще використовувати дійсний email або домен:
  'User-Agent': 'VitaliiPrytula-TestTask/1.0 (your-email@example.com)',
  'Referer': 'http://your-domain.example'
};

export async function reverseGeocode(lat: number, lon: number) {
  // повертає JSON з polygon_geojson якщо доступний
  const url = `${BASE}/reverse?format=jsonv2&lat=${lat}&lon=${lon}&polygon_geojson=1&addressdetails=1`;
  const res = await fetch(url, { headers: defaultHeaders });
  if (!res.ok) throw new Error('Nominatim reverse failed');
  return res.json();
}

// Для детальної інформації/контурів краще використовувати lookup
// osmType: 'relation'|'way'|'node'
export async function lookupByOsm(osmType: string, osmId: number) {
  // osm_id param: R12345, W123, N123
  const prefix = osmType[0].toUpperCase(); // r -> R, w->W, n->N
  const osmParam = `${prefix}${osmId}`;
  const url = `${BASE}/lookup?format=geojson&osm_ids=${osmParam}&polygon_geojson=1&addressdetails=1`;
  const res = await fetch(url, { headers: defaultHeaders });
  if (!res.ok) throw new Error('Nominatim lookup failed');
  return res.json();
}

// При масовому запиті — викликати reverseGeocode з паузою ~1100 ms
export async function bulkReverseWithThrottle(points: Array<{lat:number,lon:number}>, onEach?: (i:number, resp:any)=>void) {
  const out = [];
  for (let i=0;i<points.length;i++) {
    const p = points[i];
    try {
      const r = await reverseGeocode(p.lat, p.lon);
      out.push(r);
      if (onEach) onEach(i, r);
    } catch (e) {
      out.push(null);
    }
    // Пауза щоб не перевищити ліміт
    await sleep(1100);
  }
  return out;
}
