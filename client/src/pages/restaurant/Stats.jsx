import { useQuery } from "@tanstack/react-query";
import api from "../../api/client";
import { useSocketEvent } from "../../context/SocketContext";
import { rupee } from "../../lib/visuals";
import OpenToggle from "../../components/OpenToggle";
import BarChart from "../../components/BarChart";
import { PageSpinner } from "../../components/Spinner";

function Tile({ label, value, sub, accent = "text-ink" }) {
  return (
    <div className="card p-5">
      <div className="text-xs font-semibold uppercase tracking-wide text-stone-400">{label}</div>
      <div className={`mt-1 text-3xl font-extrabold tracking-tight ${accent}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-stone-500">{sub}</div>}
    </div>
  );
}

export default function Stats() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ["stats"], queryFn: () => api.get("/restaurants/mine/stats").then((r) => r.data) });
  useSocketEvent("order:updated", (o) => o.status === "DELIVERED" && refetch());
  useSocketEvent("order:new", () => refetch());

  if (isLoading) return <PageSpinner />;
  const { restaurant, today, active, topItems, daily, prepMedian, prepSamples, etaAccuracy } = data;
  const maxQty = Math.max(1, ...topItems.map((t) => t.qty));
  const acc = etaAccuracy.withinPct;

  return (
    <div className="page">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-violet-600">{restaurant.name}</p>
          <h1 className="h1">Stats</h1>
        </div>
        <OpenToggle />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Orders today" value={today.orders} sub={`${active} active right now`} />
        <Tile label="Revenue today" value={rupee(today.revenue)} sub="Item total, excl. delivery" />
        <Tile label="Median prep time" value={`${prepMedian} min`} sub={prepSamples >= 5 ? `From your last ${prepSamples} delivered orders` : "Default until 5 orders are delivered"} />
        <Tile
          label="ETA accuracy"
          value={acc == null ? "—" : `${acc}%`}
          accent={acc == null ? "text-ink" : acc >= 70 ? "text-emerald-600" : acc >= 50 ? "text-amber-600" : "text-red-600"}
          sub={etaAccuracy.samples ? `Within ±5 min · avg error ${etaAccuracy.avgErrorMin} min (${etaAccuracy.samples} orders)` : "No delivered orders yet"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <h2 className="font-bold">Orders, last 7 days</h2>
          <p className="text-xs text-stone-500">Hover a bar for revenue</p>
          <div className="mt-4">
            <BarChart data={daily} />
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-bold">Best sellers</h2>
          <p className="text-xs text-stone-500">Last 14 days, by quantity</p>
          {topItems.length === 0 ? (
            <p className="mt-6 text-sm text-stone-400">No orders yet.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {topItems.map((t, i) => (
                <li key={t.name}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold">
                      <span className="mr-2 text-stone-400">{i + 1}</span>
                      {t.name}
                    </span>
                    <span className="text-stone-500">
                      {t.qty} sold · {rupee(t.revenue)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-stone-100">
                    <div className="h-2 rounded-full bg-brand-400" style={{ width: `${(t.qty / maxQty) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="font-bold">⏱️ How Smart ETA works for your kitchen</h2>
        <div className="mt-3 grid gap-3 text-sm text-stone-600 sm:grid-cols-2 lg:grid-cols-4">
          <p><b className="text-ink">Prep time</b> is the median of accepted → ready across your last 50 delivered orders ({prepMedian} min now).</p>
          <p><b className="text-ink">Kitchen load</b> adds 2 min per order beyond 3 that are accepted or cooking.</p>
          <p><b className="text-ink">Travel</b> is straight-line distance × 1.3 road factor at 20 km/h, using the rider's live GPS once assigned.</p>
          <p><b className="text-ink">Accuracy</b> compares each order's ETA at placement with its actual delivery time.</p>
        </div>
      </section>
    </div>
  );
}
