import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import api, { errMsg } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { useOrder } from "../../hooks/useOrder";
import { getSavedPos, savePos } from "../../lib/driverLocation";
import { DEMO_LOCATION } from "../../lib/location";
import { rupee } from "../../lib/visuals";
import { shortId } from "../../lib/time";
import LiveMap from "../../components/LiveMap";
import EtaBadge from "../../components/EtaBadge";
import EmptyState from "../../components/EmptyState";
import { PageSpinner } from "../../components/Spinner";
import { Switch } from "../restaurant/MenuManager";

const STEPS = 20;
const STEP_MS = 2000;

export default function ActiveDelivery() {
  const { id } = useParams();
  const { user } = useAuth();
  const socket = useSocket();
  const { data: order, isLoading, refetch } = useOrder(id);
  const [pos, setPos] = useState(() => getSavedPos() || user.location || DEMO_LOCATION);
  const [simulating, setSimulating] = useState(false);
  const [gps, setGps] = useState(false);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const posRef = useRef(pos);
  posRef.current = pos;

  const live = order && ["READY", "PICKED_UP"].includes(order.status);
  const target = order ? (order.status === "READY" ? order.restaurant.position : order.deliveryPosition) : null;

  const report = (p) => {
    setPos(p);
    savePos(p);
    socket?.emit("driver:location", { orderId: id, lat: p.lat, lng: p.lng });
  };
  const reportRef = useRef(report);
  reportRef.current = report;

  // Send our starting position once so the customer sees the rider immediately.
  useEffect(() => {
    if (socket && live) reportRef.current(posRef.current);
  }, [socket, live, order?.status]);

  // Simulated drive: ~20 steps, 2 s apart, from the current point to the current target.
  useEffect(() => {
    if (!simulating || !target || !live) return;
    const start = { ...posRef.current };
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      const f = i / STEPS;
      reportRef.current({ lat: start.lat + (target.lat - start.lat) * f, lng: start.lng + (target.lng - start.lng) * f });
      if (i >= STEPS) {
        clearInterval(t);
        setSimulating(false);
        toast.success(order.status === "READY" ? "Arrived at the restaurant" : "Arrived at the customer");
      }
    }, STEP_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulating, target?.lat, target?.lng, live]);

  // Real GPS (optional): watchPosition, throttled to one emit every ~3 s.
  useEffect(() => {
    if (!gps || !live || !navigator.geolocation) return;
    let last = 0;
    const w = navigator.geolocation.watchPosition(
      (p) => {
        if (Date.now() - last < 3000) return;
        last = Date.now();
        reportRef.current({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => {
        toast.error("Location permission denied");
        setGps(false);
      },
      { enableHighAccuracy: true }
    );
    return () => navigator.geolocation.clearWatch(w);
  }, [gps, live]);

  const setStatus = async (status, extra = {}) => {
    setBusy(true);
    try {
      await api.patch(`/orders/${id}/status`, { status, ...extra });
      setSimulating(false);
      await refetch();
      toast.success(status === "PICKED_UP" ? "Picked up! Head to the customer" : "Delivered! Great job 🎉");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <PageSpinner />;
  if (!order) return <div className="page"><EmptyState emoji="🤷" title="Delivery not found" action={<Link to="/driver" className="btn-primary">Back</Link>} /></div>;

  if (order.status === "DELIVERED") {
    return (
      <div className="page max-w-lg">
        <div className="card animate-fade-up p-8 text-center">
          <div className="text-6xl">🎉</div>
          <h1 className="mt-4 text-2xl font-extrabold">Delivery complete!</h1>
          <p className="mt-1 text-stone-500">Order {shortId(order.id)} delivered to {order.customer?.name}.</p>
          <Link to="/driver" className="btn-primary mt-6">
            Find next delivery
          </Link>
        </div>
      </div>
    );
  }

  const pickup = order.status === "READY";
  return (
    <div className="page">
      <Link to="/driver" className="text-sm font-semibold text-stone-500 hover:text-stone-800">
        ← Deliveries
      </Link>
      <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="order-2 lg:order-1">
          <LiveMap className="h-[360px] lg:h-[560px]" restaurant={order.restaurant.position} customer={order.deliveryPosition} driver={pos} />
        </div>
        <div className="order-1 space-y-4 lg:order-2">
          <section className="card p-5">
            <div className="flex items-center gap-2">
              <span className={`pill ${pickup ? "bg-indigo-50 text-indigo-700" : "bg-brand-50 text-brand-700"}`}>{pickup ? "Step 1 · Pick up" : "Step 2 · Drop off"}</span>
              <span className="text-xs text-stone-400">{shortId(order.id)}</span>
              {order.group && <span className="pill bg-violet-50 text-violet-700">👥 Group</span>}
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight">{pickup ? order.restaurant.name : order.customer?.name}</h1>
            <p className="text-sm text-stone-500">{pickup ? order.restaurant.address : order.deliveryAddress}</p>
            {order.eta && <EtaBadge eta={order.eta} prefix="Customer ETA · " className="mt-3" />}

            <div className="mt-5 space-y-3 rounded-2xl bg-stone-50 p-4">
              <label className="flex items-center justify-between gap-3 text-sm font-semibold">
                <span>
                  🧭 Simulate drive
                  <span className="block text-xs font-normal text-stone-500">Moves you to the {pickup ? "restaurant" : "customer"} in ~40 s</span>
                </span>
                <Switch on={simulating} onClick={() => setSimulating((v) => !v)} color="bg-brand-500" />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm font-semibold">
                <span>
                  📡 Live GPS
                  <span className="block text-xs font-normal text-stone-500">Share this device's real location</span>
                </span>
                <Switch on={gps} onClick={() => setGps((v) => !v)} />
              </label>
            </div>

            {pickup ? (
              <button className="btn-primary mt-5 w-full py-3" disabled={busy} onClick={() => setStatus("PICKED_UP")}>
                📦 Picked up
              </button>
            ) : (
              <form
                className="mt-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  setStatus("DELIVERED", { otp });
                }}
              >
                <label className="label">Customer's 4-digit OTP</label>
                <div className="flex gap-2">
                  <input
                    className="input text-center text-2xl font-extrabold tracking-[0.5em]"
                    inputMode="numeric"
                    maxLength={4}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="····"
                  />
                  <button className="btn-primary px-6" disabled={busy || otp.length !== 4}>
                    Delivered
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="card p-5">
            <h2 className="font-bold">Order items</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {order.items.map((i, idx) => (
                <li key={idx} className="flex justify-between">
                  <span className="text-stone-600">
                    {i.qty} × {i.name}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-stone-100 pt-3 text-sm">
              <span className="text-stone-500">{order.paymentMethod === "COD" && !order.isPaid ? "Collect cash" : "Prepaid"}</span>
              <span className="font-extrabold">{rupee(order.total)}</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
