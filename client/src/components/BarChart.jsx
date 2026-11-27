import { useState } from "react";
import { rupee } from "../lib/visuals";

// Single-series bar chart (orders per day) with a hover tooltip. Title names the series, so no legend.
export default function BarChart({ data }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...data.map((d) => d.orders));
  const label = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short" });
  return (
    <div>
      <div className="relative flex h-44 items-end gap-2 border-b border-stone-200 pt-6">
        {data.map((d, i) => (
          <div
            key={d.date}
            className="relative flex h-full flex-1 cursor-default items-end justify-center"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            {hover === i && (
              <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg">
                {new Date(d.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}: {d.orders} orders · {rupee(d.revenue)}
              </div>
            )}
            <div
              className={`w-full max-w-10 rounded-t-[4px] transition-all duration-500 ${hover === i ? "bg-brand-600" : "bg-brand-400"}`}
              style={{ height: `${Math.max(2, (d.orders / max) * 100)}%` }}
            />
            {i === data.length - 1 && d.orders > 0 && (
              <span className="absolute text-xs font-bold text-stone-700" style={{ bottom: `calc(${(d.orders / max) * 100}% + 4px)` }}>
                {d.orders}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {data.map((d, i) => (
          <div key={d.date} className={`flex-1 text-center text-xs ${i === data.length - 1 ? "font-bold text-stone-700" : "text-stone-400"}`}>
            {i === data.length - 1 ? "Today" : label(d.date)}
          </div>
        ))}
      </div>
    </div>
  );
}
