import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api, { errMsg } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useSocketEvent } from "../../context/SocketContext";
import { getDriverStartPosition, savePos } from "../../lib/driverLocation";
import { beep } from "../../lib/beep";
import { cuisineStyle, rupee, softGradient } from "../../lib/visuals";
import { timeAgo, shortId } from "../../lib/time";
import EmptyState from "../../components/EmptyState";
import { Spinner } from "../../components/Spinner";

export default function Available() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [toggling, setToggling] = useState(false);
  const [accepting, setAccepting] = useState(null);

  const offersQ = useQuery({ queryKey: ["offers"], queryFn: () => api.get("/driver/offers").then((r) => r.data), refetchInterval: 15000 });
  const ordersQ = useQuery({ queryKey: ["driverOrders"], queryFn: () => api.get("/orders/mine").then((r) => r.data.orders) });

  const isOnline = offersQ.data?.isOnline;
  const offers = offersQ.data?.offers || [];
  const active = ordersQ.data?.find((o) => ["READY", "PICKED_UP"].includes(o.status));
  const done = (ordersQ.data || []).filter((o) => o.status === "DELIVERED");
  const today = done.filter((o) => new Date(o.deliveredAt).toDateString() === new Date().toDateString());

  useSocketEvent("offer:new", (offer) => {
    if (!isOnline) return;
    beep();
    toast(`New delivery from ${offer.restaurant.name} · ${rupee(offer.fee)}`, { icon: "🛵" });
    offersQ.refetch();
  });
  useSocketEvent("offer:taken", ({ orderId }) => {
    qc.setQueryData(["offers"], (prev) => (prev ? { ...prev, offers: prev.offers.filter((o) => o.orderId !== orderId) } : prev));
  });

  const toggle = async () => {
    setToggling(true);
    try {
      if (!isOnline) {
        const { pos, source } = await getDriverStartPosition(user.location);
        if (source === "far") toast("You're far from the demo city, using the demo location", { icon: "📍" });
        savePos(pos);
        await api.post("/driver/online", { isOnline: true, ...pos });
        toast.success("You're online");
      } else {
        await api.post("/driver/online", { isOnline: false });
        toast("You're offline", { icon: "😴" });
      }
      await offersQ.refetch();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setToggling(false);
    }
  };

  const accept = async (offer) => {
    setAccepting(offer.orderId);
    try {
      const { data } = await api.post(`/driver/offers/${offer.orderId}/accept`);
      toast.success("Delivery accepted!");
      navigate(`/driver/delivery/${data.order.id}`);
    } catch (err) {
      toast.error(errMsg(err));
      offersQ.refetch();
    } finally {
      setAccepting(null);
    }
  };

  return (
    <div className="page max-w-3xl">
      <section className={`relative overflow-hidden rounded-3xl p-6 text-white shadow-xl transition-colors duration-500 ${isOnline ? "bg-gradient-to-br from-emerald-500 to-teal-600" : "bg-gradient-to-br from-stone-700 to-stone-900"}`}>
        <span className="pointer-events-none absolute -right-6 -top-4 select-none text-[130px] leading-none opacity-20">🛵</span>
        <p className="font-semibold text-white/80">Hi {user.name.split(" ")[0]}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{isOnline ? "You're online" : "You're offline"}</h1>
        <p className="mt-1 text-white/80">{isOnline ? "New delivery requests within 6 km show up instantly." : "Go online to start receiving delivery requests."}</p>
        <button onClick={toggle} disabled={toggling || offersQ.isLoading} className="relative mt-5 inline-flex items-center gap-3 rounded-2xl bg-white px-5 py-3 font-bold text-stone-900 shadow-lg transition hover:scale-[1.02] disabled:opacity-60">
          <span className={`h-3 w-3 rounded-full ${isOnline ? "bg-emerald-500" : "bg-stone-400"}`} />
          {toggling ? "Updating…" : isOnline ? "Go offline" : "Go online"}
        </button>
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:max-w-sm">
          <div className="rounded-2xl bg-white/15 p-3 backdrop-blur">
            <div className="text-xs font-semibold text-white/75">Today</div>
            <div className="text-xl font-extrabold">{today.length} trips</div>
          </div>
          <div className="rounded-2xl bg-white/15 p-3 backdrop-blur">
            <div className="text-xs font-semibold text-white/75">All time</div>
            <div className="text-xl font-extrabold">{done.length} trips</div>
          </div>
        </div>
      </section>

      {active && (
        <Link to={`/driver/delivery/${active.id}`} className="mt-5 flex animate-fade-up items-center gap-3 rounded-2xl bg-brand-500 p-4 text-white shadow-lg shadow-brand-500/30 transition hover:bg-brand-600">
          <span className="text-2xl">📦</span>
          <div className="flex-1">
            <div className="font-bold">Active delivery {shortId(active.id)}</div>
            <div className="text-sm text-white/85">{active.status === "READY" ? `Pick up from ${active.restaurant.name}` : `Deliver to ${active.deliveryAddress}`}</div>
          </div>
          <span className="font-bold">Continue →</span>
        </Link>
      )}

      <div className="mb-3 mt-8 flex items-center justify-between">
        <h2 className="text-xl font-extrabold tracking-tight">Delivery requests</h2>
        {isOnline && (
          <span className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            Listening
          </span>
        )}
      </div>

      {offersQ.isLoading ? (
        <div className="flex justify-center py-10"><Spinner className="h-7 w-7" /></div>
      ) : !isOnline ? (
        <EmptyState emoji="😴" title="You're offline" text="Go online to see orders that are ready for pickup nearby." />
      ) : offers.length === 0 ? (
        <EmptyState emoji="📭" title="No requests right now" text="When a nearby restaurant marks an order ready, it pops up here with a ding." />
      ) : (
        <div className="space-y-3">
          {offers.map((o) => (
            <article key={o.orderId} className="card animate-fade-up p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl" style={softGradient(o.restaurant.cuisine)}>
                  {cuisineStyle(o.restaurant.cuisine).emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{o.restaurant.name}</span>
                    {o.isGroup && <span className="pill bg-violet-50 text-violet-700">👥 Group</span>}
                  </div>
                  <div className="text-xs text-stone-500">{o.restaurant.address}</div>
                  <div className="mt-1 truncate text-sm text-stone-600">→ {o.deliveryAddress}</div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-extrabold text-emerald-600">{rupee(o.fee)}</div>
                  <div className="text-xs text-stone-400">earning</div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-stone-600">
                <span className="pill bg-stone-100">📍 {o.distanceKm} km to pickup</span>
                <span className="pill bg-stone-100">🛣️ {o.tripKm} km trip</span>
                <span className="pill bg-stone-100">📦 {o.itemCount} items</span>
                <span className="pill bg-stone-100">⏱️ ready {timeAgo(o.readyAt)}</span>
                <button className="btn-primary ml-auto" disabled={!!accepting || !!active} onClick={() => accept(o)}>
                  {accepting === o.orderId ? "Accepting…" : active ? "Finish current first" : "Accept"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
