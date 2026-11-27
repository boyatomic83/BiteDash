import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import api from "../../api/client";
import { useSocketEvent } from "../../context/SocketContext";
import { StatusPill } from "../../components/OrderStatusBar";
import EmptyState from "../../components/EmptyState";
import { cuisineStyle, rupee, softGradient } from "../../lib/visuals";
import { timeAgo, shortId } from "../../lib/time";

export default function Orders() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ["orders", "mine"], queryFn: () => api.get("/orders/mine").then((r) => r.data.orders) });
  useSocketEvent("order:updated", () => refetch());

  return (
    <div className="page max-w-3xl">
      <h1 className="h1">My orders</h1>
      <div className="mt-6 space-y-3">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-24" />)
        ) : !data?.length ? (
          <EmptyState emoji="🧾" title="No orders yet" text="Your order history will show up here." action={<Link to="/" className="btn-primary">Order something</Link>} />
        ) : (
          data.map((o, i) => (
            <Link key={o.id} to={`/orders/${o.id}`} className="card flex animate-fade-up items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-lg" style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl" style={softGradient(o.restaurant?.cuisine)}>
                {cuisineStyle(o.restaurant?.cuisine).emoji}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{o.restaurant?.name}</span>
                  <StatusPill status={o.status} />
                  {o.group && <span className="pill bg-violet-50 text-violet-700">👥 Group</span>}
                </div>
                <div className="mt-0.5 truncate text-sm text-stone-500">{o.items.map((it) => `${it.qty}× ${it.name}`).join(", ")}</div>
                <div className="mt-0.5 text-xs text-stone-400">
                  {shortId(o.id)} · {timeAgo(o.placedAt)}
                </div>
              </div>
              <div className="text-right font-extrabold">{rupee(o.total)}</div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
