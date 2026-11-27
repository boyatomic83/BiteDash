import { DEMO_LOCATION } from "./location";

const KEY = "bitedash_driver_pos";
const km = (a, b) => {
  const R = 6371, r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export const getSavedPos = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
};
export const savePos = (p) => sessionStorage.setItem(KEY, JSON.stringify(p));

// Browser location if it's near the demo city; otherwise the demo default (so offers within 6 km exist).
export function getDriverStartPosition(fallback) {
  const demo = fallback || DEMO_LOCATION;
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ pos: demo, source: "demo" });
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
        resolve(km(pos, DEMO_LOCATION) < 30 ? { pos, source: "gps" } : { pos: demo, source: "far" });
      },
      () => resolve({ pos: demo, source: "demo" }),
      { timeout: 5000 }
    );
  });
}
