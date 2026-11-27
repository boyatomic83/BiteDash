import { useState } from "react";
import { useAuth } from "../context/AuthContext";

export const DEMO_LOCATION = { lat: 12.9352, lng: 77.6245, label: "Koramangala, Bengaluru (demo)" };
const KEY = "bitedash_location";

// Customer location: saved choice → account address → demo center. "Use my location" asks the browser.
export function useMyLocation() {
  const { user } = useAuth();
  const [loc, setLoc] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY));
      if (saved) return saved;
    } catch {
      /* ignore */
    }
    if (user?.location) return { ...user.location, label: user.address || "Saved address" };
    return DEMO_LOCATION;
  });
  const [locating, setLocating] = useState(false);

  const save = (l) => {
    sessionStorage.setItem(KEY, JSON.stringify(l));
    setLoc(l);
  };

  const useBrowser = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(false);
      setLocating(true);
      navigator.geolocation.getCurrentPosition(
        (p) => {
          setLocating(false);
          save({ lat: p.coords.latitude, lng: p.coords.longitude, label: "Current location" });
          resolve(true);
        },
        () => {
          setLocating(false);
          resolve(false);
        },
        { timeout: 8000 }
      );
    });

  const reset = () => {
    sessionStorage.removeItem(KEY);
    setLoc(user?.location ? { ...user.location, label: user.address || "Saved address" } : DEMO_LOCATION);
  };

  return { loc, locating, useBrowser, reset, useDemo: () => save(DEMO_LOCATION) };
}
