import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import api from "../api/client";
import { STATUS_LABEL } from "./OrderStatusBar";
import { etaText } from "../lib/visuals";

export default function ActiveOrderBanner() {
  const { data } = useQuery({
    queryKey: ["orders", "active"],
    queryFn: () => api.get("/orders/mine", { params: { active: 1, limit: 3 } }).then((r) => r.data.orders),
    refetchInterval: 20000,
  });
  if (!data?.length) return null;
  return (
    <div className="mb-6 space-y-2">
      {data.map((o) => (
        <Link
          key={o.id}
          to={`/orders/${o.id}`}
          className="flex items-center gap-3 rounded-2xl bg-stone-900 px-4 py-3 text-white shadow-lg transition hover:bg-stone-800 animate-fade-up"
        >
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-brand-500" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">
              {o.restaurant?.name} {o.group && <span className="ml-1 pill bg-white/15 text-white">Group</span>}
            </div>
            <div className="text-xs text-stone-300">{STATUS_LABEL[o.status]}</div>
          </div>
          {o.eta && o.status !== "DELIVERED" && (
            <span className="text-sm font-bold text-brand-300">
              {etaText(o.eta)}
            </span>
          )}
          <span className="text-sm font-semibold">Track →</span>
        </Link>
      ))}
    </div>
  );
}
