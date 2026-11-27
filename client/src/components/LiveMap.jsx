import { useEffect, useMemo } from "react";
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

  return (
    <div className={`relative overflow-hidden rounded-2xl ring-1 ring-stone-200 ${className}`}>
      <style>{"@keyframes ping{75%,100%{transform:scale(1.8);opacity:0}} .driver-marker{transition:transform 1.8s linear}"}</style>
      <MapContainer center={[center.lat, center.lng]} zoom={14} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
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
    </div>
  );
}
