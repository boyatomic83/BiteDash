import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api, { errMsg } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useMyLocation } from "../../lib/location";
import { rupee } from "../../lib/visuals";
import BillSummary from "../../components/BillSummary";
import PaymentPicker from "../../components/PaymentPicker";

export default function Checkout() {
  const { user } = useAuth();
  const { cart, clear, subtotal, count } = useCart();
  const { loc } = useMyLocation();
  const navigate = useNavigate();
  const [address, setAddress] = useState(user?.address || "");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [busy, setBusy] = useState(false);

  if (!cart.items.length) return <Navigate to="/cart" replace />;

  const place = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/orders", {
        restaurantId: cart.restaurant.id,
        items: cart.items.map((i) => ({ menuItemId: i.menuItemId, qty: i.qty })),
        address,
        lat: loc.lat,
        lng: loc.lng,
        paymentMethod,
      });
      clear();
      toast.success("Order placed! 🎉");
      navigate(`/orders/${data.order.id}`, { replace: true });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={place} className="page grid max-w-5xl gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <div>
          <Link to="/cart" className="text-sm font-semibold text-stone-500 hover:text-stone-800">
            ← Back to cart
          </Link>
          <h1 className="h1 mt-2">Checkout</h1>
        </div>
        <section className="card p-5">
          <h2 className="mb-3 font-bold">📍 Delivery address</h2>
          <textarea className="input min-h-20" required minLength={3} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Flat, building, street, area" />
          <p className="mt-2 text-xs text-stone-500">
            Pin: {loc.label} ({loc.lat.toFixed(4)}, {loc.lng.toFixed(4)})
          </p>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-bold">Payment</h2>
          <PaymentPicker value={paymentMethod} onChange={setPaymentMethod} />
        </section>
      </div>
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="card p-5">
          <h2 className="font-bold">{cart.restaurant.name}</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {cart.items.map((i) => (
              <li key={i.menuItemId} className="flex justify-between gap-2">
                <span className="text-stone-600">
                  {i.qty} × {i.name}
                </span>
                <span className="font-semibold">{rupee(i.qty * i.price)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-stone-100 pt-4">
            <BillSummary subtotal={subtotal} />
          </div>
          <button className="btn-primary mt-5 w-full py-3" disabled={busy}>
            {busy ? "Placing order…" : `Place order · ${count} item${count > 1 ? "s" : ""}`}
          </button>
        </div>
      </aside>
    </form>
  );
}
