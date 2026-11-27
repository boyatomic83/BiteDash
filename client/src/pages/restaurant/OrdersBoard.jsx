import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api, { errMsg } from "../../api/client";
import { useSocketEvent } from "../../context/SocketContext";
import { useMyRestaurant } from "../../hooks/useMyRestaurant";
import { beep } from "../../lib/beep";
import { rupee } from "../../lib/visuals";
import { timeAgo, shortId, clock } from "../../lib/time";
import OpenToggle from "../../components/OpenToggle";

const COLUMNS = [
  { key: "new", title: "New", statuses: ["PLACED"], dot: "bg-amber-400", empty: "New orders appear here with a ding." },
  { key: "prep", title: "Preparing", statuses: ["ACCEPTED", "PREPARING"], dot: "bg-violet-500", empty: "Nothing cooking right now." },
  { key: "ready", title: "Ready", statuses: ["READY"], dot: "bg-indigo-500", empty: "Ready orders wait here for a rider." },
  { key: "out", title: "Out for delivery", statuses: ["PICKED_UP"], dot: "bg-brand-500", empty: "No orders on the road." },
];

const ACTIONS = {
  PLACED: [
    { to: "ACCEPTED", label: "Accept", cls: "btn-primary" },
    { to: "REJECTED", label: "Reject", cls: "btn-danger" },
  ],
  ACCEPTED: [{ to: "PREPARING", label: "Start preparing", cls: "btn-dark" }],
  PREPARING: [{ to: "READY", label: "Mark ready", cls: "btn-primary" }],
};

export default function OrdersBoard() {
  const qc = useQueryClient();
  const { restaurant } = useMyRestaurant();
  const [fresh, setFresh] = useState(() => new Set());
  const key = ["board"];
  const { data: orders = [], isLoading } = useQuery({
    queryKey: key,
    queryFn: () => api.get("/orders/mine", { params: { active: 1, limit: 100 } }).then((r) => r.data.orders),
    refetchInterval: 30000,
  });

  const upsert = (o) =>
    qc.setQueryData(key, (prev = []) => {
      const rest = prev.filter((x) => x.id !== o.id);
      return ["DELIVERED", "REJECTED", "CANCELLED"].includes(o.status) ? rest : [o, ...rest];
    });

  useSocketEvent("order:new", (o) => {
    upsert(o);
    beep();
    setFresh((s) => new Set(s).add(o.id));
    setTimeout(() => setFresh((s) => { const n = new Set(s); n.delete(o.id); return n; }), 8000);
    toast(`New order ${shortId(o.id)} · ${rupee(o.total)}${o.group ? " · group" : ""}`, { icon: "🔔", duration: 5000 });
  });
  useSocketEvent("order:updated", (o) => {
    if (String(o.restaurant?._id) === restaurant?.id) upsert(o);
  });

  const move = async (order, to) => {
    try {
      const { data } = await api.patch(`/orders/${order.id}/status`, { status: to });
      upsert(data.order);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div className="page">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-violet-600">{restaurant?.name || "Your restaurant"}</p>
          <h1 className="h1">Live orders</h1>
          <p className="text-sm text-stone-500">Updates in real time. Keep this tab open to hear new orders.</p>
        </div>
        <OpenToggle />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => col.statuses.includes(o.status));
          return (
            <section key={col.key} className="flex min-h-[200px] flex-col rounded-2xl bg-stone-100/80 p-3">
              <header className="mb-3 flex items-center gap-2 px-1">
                <span className={`h-2.5 w-2.5 rounded-full ${col.dot}`} />
                <h2 className="font-bold">{col.title}</h2>
                <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-bold text-stone-500 ring-1 ring-stone-200">{list.length}</span>
              </header>
              <div className="flex-1 space-y-3">
                {isLoading ? (
                  <div className="skeleton h-32" />
                ) : list.length === 0 ? (
                  <p className="rounded-xl border-2 border-dashed border-stone-200 px-3 py-8 text-center text-xs text-stone-400">{col.empty}</p>
                ) : (
                  list.map((o) => <OrderCard key={o.id} order={o} fresh={fresh.has(o.id)} onMove={move} />)
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function OrderCard({ order, fresh, onMove }) {
  const [busy, setBusy] = useState(false);
  const count = order.items.reduce((s, i) => s + i.qty, 0);
  return (
    <article className={`card animate-fade-up p-3.5 transition ${fresh ? "ring-2 ring-amber-400 shadow-lg shadow-amber-200" : ""}`}>
      <div className="flex items-center gap-2">
        <span className="font-extrabold">{shortId(order.id)}</span>
        {order.group && <span className="pill bg-violet-100 text-violet-700">👥 Group · {order.splits?.length || 0}</span>}
        {order.status === "PREPARING" && <span className="pill bg-violet-50 text-violet-700">Cooking</span>}
        <span className="ml-auto text-xs text-stone-400" title={clock(order.placedAt)}>
          {timeAgo(order.placedAt)}
        </span>
      </div>
      <div className="mt-1 text-xs text-stone-500">
        {order.customer?.name} · {count} item{count > 1 ? "s" : ""} · <span className="font-bold text-stone-700">{rupee(order.total)}</span>
      </div>
      <ul className="mt-2.5 space-y-1 rounded-xl bg-stone-50 p-2.5 text-sm">
        {order.items.map((i, idx) => (
          <li key={idx} className="flex items-center gap-2">
            <span className="w-6 font-bold text-brand-600">{i.qty}×</span>
            <span className="truncate">{i.name}</span>
          </li>
        ))}
      </ul>
      {order.status === "READY" && (
        <div className="mt-2.5 text-xs font-semibold text-indigo-700">
          {order.driver ? `🛵 ${order.driver.name} is on the way` : "⏳ Waiting for a rider to accept"}
        </div>
      )}
      {order.status === "PICKED_UP" && <div className="mt-2.5 text-xs font-semibold text-brand-700">🛵 {order.driver?.name} picked it up</div>}
      {ACTIONS[order.status] && (
        <div className="mt-3 flex gap-2">
          {ACTIONS[order.status].map((a) => (
            <button
              key={a.to}
              disabled={busy}
              className={`${a.cls} btn-sm flex-1`}
              onClick={async () => {
                setBusy(true);
                await onMove(order, a.to);
                setBusy(false);
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
