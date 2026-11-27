import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";

const pin = (emoji, bg, pulse = false) =>
  L.divIcon({
    className: pulse ? "driver-marker" : "",
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center">
      ${pulse ? `<span style="position:absolute;inset:0;border-radius:9999px;background:${bg};opacity:.35;animation:ping 1.4s cubic-bezier(0,0,.2,1) infinite"></span>` : ""}
      <span style="position:relative;width:38px;height:38px;border-radius:9999px;background:${bg};border:3px solid white;box-shadow:0 4px 14px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;font-size:20px">${emoji}</span>
    </div>`,
  });

const ICONS = {
  restaurant: pin("🍳", "#f97316"),
  home: pin("🏠", "#0ea5e9"),
  driver: pin("🛵", "#10b981", true),
};

// Tile providers, tried in order (both key-free). Esri's CDN doesn't throttle shared dev domains
// like *.app.github.dev the way the volunteer-run OSM tile servers can; OSM is the fallback.
const TILES = [
  {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    subdomains: "",
    attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
  },
  {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    subdomains: "",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
];

// Switches to the next provider if tiles keep failing; reports when nothing works.
function Tiles({ onAllFailed, onLoaded }) {
  const [idx, setIdx] = useState(0);
  const errors = useRef(0);
  const t = TILES[idx];
  return (
    <TileLayer
      key={idx}
      url={t.url}
      subdomains={t.subdomains || "abc"}
      maxZoom={19}
      attribution={t.attribution}
      eventHandlers={{
        tileload: () => {
          errors.current = 0;
          onLoaded();
        },
        tileerror: () => {
          errors.current += 1;
          if (errors.current < 4) return;
          errors.current = 0;
          if (idx < TILES.length - 1) setIdx(idx + 1);
          else onAllFailed();
        },
      }}
    />
  );
}

// Leaflet measures its container once; re-measure when the layout changes (prevents grey/partial maps).
function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const fix = () => map.invalidateSize();
    const timers = [100, 400, 1000].map((ms) => setTimeout(fix, ms));
    const ro = new ResizeObserver(fix);
    ro.observe(el);
    return () => {
      timers.forEach(clearTimeout);
      ro.disconnect();
    };
  }, [map]);
  return null;
}

function FitBounds({ points }) {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join("|");
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 15);
    else map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [50, 50], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

// restaurant/customer/driver: { lat, lng } or null. Driver marker moves smoothly as props change.
export default function LiveMap({ restaurant, customer, driver, className = "h-80", fitOnDriver = false, fitKey = "" }) {
  const fitPoints = useMemo(
    () => [restaurant, customer, fitOnDriver ? null : driver].filter(Boolean),
    // Only refit on first appearance of the driver, not every move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [restaurant?.lat, customer?.lat, fitOnDriver, !!driver, fitKey]
  );
  const center = restaurant || customer || driver || { lat: 12.9352, lng: 77.6245 };
  const [tileState, setTileState] = useState("loading"); // loading | ok | failed

  return (
    <div className={`relative overflow-hidden rounded-2xl ring-1 ring-stone-200 ${className}`}>
      <style>{"@keyframes ping{75%,100%{transform:scale(1.8);opacity:0}} .driver-marker{transition:transform 1.8s linear}"}</style>
      <MapContainer center={[center.lat, center.lng]} zoom={14} scrollWheelZoom={false} className="h-full w-full bg-stone-100">
        <Tiles onLoaded={() => tileState !== "ok" && setTileState("ok")} onAllFailed={() => setTileState("failed")} />
        <AutoResize />
        {restaurant && customer && (
          <Polyline positions={[[restaurant.lat, restaurant.lng], [customer.lat, customer.lng]]} pathOptions={{ color: "#f97316", weight: 4, dashArray: "8 10", opacity: 0.8 }} />
        )}
        {restaurant && (
          <Marker position={[restaurant.lat, restaurant.lng]} icon={ICONS.restaurant}>
            <Tooltip direction="top" offset={[0, -18]}>Restaurant</Tooltip>
          </Marker>
        )}
        {customer && (
          <Marker position={[customer.lat, customer.lng]} icon={ICONS.home}>
            <Tooltip direction="top" offset={[0, -18]}>Delivery address</Tooltip>
          </Marker>
        )}
        {driver && (
          <Marker position={[driver.lat, driver.lng]} icon={ICONS.driver} zIndexOffset={1000}>
            <Tooltip direction="top" offset={[0, -18]}>Rider</Tooltip>
          </Marker>
        )}
        <FitBounds points={fitPoints} />
      </MapContainer>
      {tileState === "failed" && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-[500] rounded-xl bg-white/95 px-3 py-2 text-xs font-semibold text-stone-600 shadow">
          Map tiles couldn't load on this network. Live positions still update.
        </div>
      )}
    </div>
  );
}
