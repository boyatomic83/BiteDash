import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import api, { errMsg } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useOrder } from "../../hooks/useOrder";
import OrderStatusBar, { STATUS_LABEL } from "../../components/OrderStatusBar";
import EtaBadge from "../../components/EtaBadge";
import LiveMap from "../../components/LiveMap";
import SplitTable from "../../components/SplitTable";
import BillSummary from "../../components/BillSummary";
import EmptyState from "../../components/EmptyState";
import { PageSpinner } from "../../components/Spinner";
import ConfirmDialog from "../../components/ConfirmDialog";
import { rupee, cuisineStyle, softGradient } from "../../lib/visuals";
import { clock, shortId } from "../../lib/time";

const HEADLINE = {
  PLACED: "Order placed!",
  ACCEPTED: "Restaurant accepted your order",
  PREPARING: "Your food is being prepared",
  READY: "Packed and waiting for a rider",
  PICKED_UP: "Your rider is on the way",
  DELIVERED: "Delivered. Enjoy your meal!",
  REJECTED: "Sorry, the restaurant couldn't take this order",
  CANCELLED: "Order cancelled",
};

export default function Track() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: order, isLoading, isError, refetch } = useOrder(id);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (isLoading) return <PageSpinner />;
  if (isError || !order) return <div className="page"><EmptyState emoji="🔍" title="Order not found" action={<Link to="/orders" className="btn-primary">My orders</Link>} /></div>;

  const live = ["PLACED", "ACCEPTED", "PREPARING", "READY", "PICKED_UP"].includes(order.status);
  const isHost = String(order.customer?._id || order.customer) === user.id;

  const cancel = async () => {
    setConfirmCancel(false);
    try {
      await api.patch(`/orders/${order.id}/status`, { status: "CANCELLED" });
      toast.success("Order cancelled");
      refetch();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div className="page">
      <div className="mb-5 flex flex-wrap items-center gap-2 text-sm text-stone-500">
        <Link to="/orders" className="font-semibold hover:text-stone-800">
          ← My orders
        </Link>
        <span>·</span>
        <span>Order {shortId(order.id)}</span>
        {order.group && <span className="pill bg-violet-50 text-violet-700">👥 Group order</span>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <section className="card overflow-visible p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-brand-600">{order.restaurant?.name}</p>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{HEADLINE[order.status]}</h1>
                <p className="mt-1 text-sm text-stone-500">{STATUS_LABEL[order.status]}</p>
              </div>
              {live && order.eta && (
                <div className="text-right">
                  <div className="text-xs font-semibold uppercase tracking-wide text-stone-400">Arriving in</div>
                  <div key={`${order.eta.low}-${order.eta.high}`} className="animate-pop text-3xl font-extrabold tracking-tight text-emerald-600 sm:text-4xl">
                    {order.eta.low === order.eta.high ? order.eta.low : `${order.eta.low}–${order.eta.high}`}
                    <span className="ml-1 text-base font-bold text-stone-400">min</span>
                  </div>
                  <EtaBadge eta={order.eta} prefix="Live · " className="mt-1 justify-end" />
                </div>
              )}
            </div>
            <div className="mt-8">
              <OrderStatusBar order={order} />
            </div>
            {order.status === "PLACED" && isHost && (
              <div className="mt-6 flex justify-end">
                <button className="btn-danger btn-sm" onClick={() => setConfirmCancel(true)}>
                  Cancel order
                </button>
              </div>
            )}
          </section>

          {order.status === "PICKED_UP" && order.deliveryOtp && (
            <section className="animate-fade-up overflow-hidden rounded-2xl bg-gradient-to-br from-stone-900 to-stone-800 p-5 text-white shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-stone-300">Share this code with your rider</div>
                  <div className="text-xs text-stone-400">They need it to complete the delivery.</div>
                </div>
                <div className="flex gap-2">
                  {order.deliveryOtp.split("").map((d, i) => (
                    <span key={i} className="flex h-14 w-12 items-center justify-center rounded-xl bg-white/10 text-3xl font-extrabold ring-1 ring-white/20">
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            </section>
          )}

          {order.driver && live && (
            <section className="card flex items-center gap-4 p-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-2xl">🛵</span>
              <div className="flex-1">
                <div className="font-bold">{order.driver.name}</div>
                <div className="text-xs text-stone-500">{order.status === "READY" ? "Heading to the restaurant" : "Bringing your order"}</div>
              </div>
              <span className="pill bg-emerald-50 text-emerald-700">● Live</span>
            </section>
          )}

          <SplitTable order={order} />

          <section className="card p-5">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl text-xl" style={softGradient(order.restaurant?.cuisine)}>
                {cuisineStyle(order.restaurant?.cuisine).emoji}
              </span>
              <div>
                <div className="font-bold">{order.restaurant?.name}</div>
                <div className="text-xs text-stone-500">Placed at {clock(order.placedAt)}</div>
              </div>
              <span className={`pill ml-auto ${order.isPaid ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                {order.paymentMethod === "COD" ? "Cash on delivery" : "Paid online"}
                {order.paymentMethod === "COD" && order.isPaid ? " · paid" : ""}
              </span>
            </div>
            <ul className="space-y-1.5 text-sm">
              {order.items.map((i, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2">
                  <span className="text-stone-600">
                    {i.qty} × {i.name}
                  </span>
                  <span className="font-semibold">{rupee(i.qty * i.price)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-stone-100 pt-4">
              <BillSummary subtotal={order.subtotal} deliveryFee={order.deliveryFee} />
            </div>
            <p className="mt-4 text-xs text-stone-500">📍 {order.deliveryAddress}</p>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <LiveMap
            className="h-80 lg:h-[520px]"
            restaurant={order.restaurant?.position}
            customer={order.deliveryPosition}
            driver={order.driver && live ? order.driver.position : null}
            fitKey={order.status}
          />
          <div className="mt-3 flex justify-center gap-4 text-xs font-semibold text-stone-500">
            <span>🍳 Restaurant</span>
            <span>🏠 You</span>
            <span>🛵 Rider</span>
          </div>
        </aside>
      </div>

      <ConfirmDialog open={confirmCancel} title="Cancel this order?" text="You can cancel until the restaurant accepts it." confirmLabel="Yes, cancel" onCancel={() => setConfirmCancel(false)} onConfirm={cancel} />
    </div>
  );
}
