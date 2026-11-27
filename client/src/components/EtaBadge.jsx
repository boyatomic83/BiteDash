import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { etaText } from "../lib/visuals";

// Shows "24–29 min" and a "How is this calculated?" popover with the breakdown.
export default function EtaBadge({ eta, size = "md", prefix = "", explain = true, className = "" }) {
  const [pos, setPos] = useState(null); // fixed-position coords while open
  const btnRef = useRef(null);
  const popRef = useRef(null);

  const place = () => {
    const r = btnRef.current.getBoundingClientRect();
    const width = 288;
    const left = Math.min(Math.max(8, r.left - 16), window.innerWidth - width - 8);
    const below = window.innerHeight - r.bottom > 240;
    return below ? { left, top: r.bottom + 8 } : { left, bottom: window.innerHeight - r.top + 8 };
  };

  // Close on outside click; follow the button on scroll/resize.
  useEffect(() => {
    if (!pos) return;
    const close = (e) => {
      if (popRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return;
      setPos(null);
    };
    const follow = () => btnRef.current && setPos(place());
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [!!pos]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => setPos((p) => (p ? null : place()));

  if (!eta) return null;
  const b = eta.breakdown;
  const big = size === "lg";
  return (
    <span className={`relative inline-flex items-center gap-1.5 ${className}`}>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full bg-emerald-50 font-bold text-emerald-700 ring-1 ring-emerald-100 ${
          big ? "px-3.5 py-1.5 text-sm" : "px-2.5 py-0.5 text-xs"
        }`}
      >
        <svg viewBox="0 0 24 24" className={big ? "h-4 w-4" : "h-3.5 w-3.5"} fill="none" stroke="currentColor" strokeWidth="2.5">
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2M9 2h6" strokeLinecap="round" />
        </svg>
        {prefix}
        {eta.minutes === 0 && !eta.high ? "Delivered" : etaText(eta)}
      </span>
      {explain && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggle();
          }}
          ref={btnRef}
          className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-100 text-[11px] font-bold text-stone-500 hover:bg-stone-200"
          aria-label="How is this calculated?"
          title="How is this calculated?"
        >
          ?
        </button>
      )}
      {pos &&
        createPortal(
        <span
          ref={popRef}
          style={{ position: "fixed", ...pos }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="z-[3000] block w-72 animate-fade-up rounded-2xl bg-stone-900 p-4 text-left text-xs font-medium leading-relaxed text-stone-200 shadow-xl">
          <span className="mb-2 block text-sm font-bold text-white">How is this calculated?</span>
          {b ? (
            <span className="block space-y-1">
              <Row label={`Kitchen prep (median of last ${b.prepSamples || "50"} orders)`} value={b.prep} />
              <Row label={`Kitchen load (${b.activeOrders} cooking now)`} value={b.load} />
              <Row label="Pickup buffer" value={b.pickup} />
              <Row label={`Travel (${b.distanceKm} km @ 20 km/h)`} value={b.travel} />
            </span>
          ) : (
            <span className="block">
              Live estimate from this kitchen's real prep-time history, how busy it is right now, and the rider's GPS
              position. It updates on every status change and as the rider moves.
            </span>
          )}
          <span className="mt-2 block text-stone-400">Shown as a range: −10% to +15%.</span>
        </span>,
          document.body
        )}
    </span>
  );
}

function Row({ label, value }) {
  return (
    <span className="flex justify-between gap-3">
      <span>{label}</span>
      <span className="whitespace-nowrap font-bold text-white">{value} min</span>
    </span>
  );
}
