import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api, { errMsg } from "../../api/client";
import { useCart } from "../../context/CartContext";
import { useMyLocation } from "../../lib/location";
import { cuisineStyle, gradient, rupee, titleCase } from "../../lib/visuals";
import MenuItemCard from "../../components/MenuItemCard";
import EtaBadge from "../../components/EtaBadge";
import EmptyState from "../../components/EmptyState";
import { PageSpinner } from "../../components/Spinner";
import ConfirmDialog from "../../components/ConfirmDialog";

export default function Restaurant() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { loc } = useMyLocation();
  const { cart, add, setQty, qtyOf, count, subtotal } = useCart();
  const [vegOnly, setVegOnly] = useState(false);
  const [pending, setPending] = useState(null);
  const [starting, setStarting] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["restaurant", id, loc.lat, loc.lng],
    queryFn: () => api.get(`/restaurants/${id}`, { params: { lat: loc.lat, lng: loc.lng } }).then((r) => r.data),
  });

  const menu = useMemo(() => (data?.menu || []).filter((m) => !vegOnly || m.isVeg), [data, vegOnly]);

  if (isLoading) return <PageSpinner />;
  if (isError || !data) return <div className="page"><EmptyState emoji="🤷" title="Restaurant not found" action={<Link to="/" className="btn-primary">Back home</Link>} /></div>;

  const { restaurant } = data;
  const rInfo = { id: restaurant.id, name: restaurant.name, cuisine: restaurant.cuisine };
  const toCartItem = (m) => ({ menuItemId: m._id, name: m.name, price: m.price, isVeg: m.isVeg });

  const onAdd = (m) => {
    if (!add(rInfo, toCartItem(m))) setPending(m);
    else toast.success(`${m.name} added`, { id: "cart-add", duration: 1200 });
  };

  const startGroup = async () => {
    setStarting(true);
    try {
      const { data: g } = await api.post("/group", { restaurantId: restaurant.id });
      navigate(`/group/${g.code}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setStarting(false);
    }
  };

  const cartHere = cart.restaurant?.id === restaurant.id && count > 0;

  return (
    <div className="pb-28">
      <section className="relative overflow-hidden" style={gradient(restaurant.cuisine)}>
        <span className="pointer-events-none absolute -bottom-10 right-4 select-none text-[180px] leading-none opacity-25 sm:right-20">
          {cuisineStyle(restaurant.cuisine).emoji}
        </span>
        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-8 text-white sm:px-6">
          <Link to="/" className="text-sm font-semibold text-white/80 hover:text-white">
            ← All restaurants
          </Link>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">{restaurant.name}</h1>
          <p className="mt-1 text-white/85">
            {titleCase(restaurant.cuisine)} · {restaurant.address}
          </p>
        </div>
      </section>

      <div className="mx-auto -mt-12 max-w-6xl px-4 sm:px-6">
        <div className="card relative flex flex-wrap items-center gap-x-6 gap-y-3 p-4 sm:p-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-stone-400">Rating</div>
            <div className="text-lg font-extrabold">★ {restaurant.ratingAvg.toFixed(1)}</div>
          </div>
          <div className="h-10 w-px bg-stone-200" />
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-400">Delivery time</div>
            <EtaBadge eta={restaurant.eta} />
          </div>
          <div className="h-10 w-px bg-stone-200" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-stone-400">Distance</div>
            <div className="text-lg font-extrabold">{restaurant.eta?.breakdown?.distanceKm} km</div>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <button className="btn-dark" onClick={startGroup} disabled={starting || !restaurant.isOpen}>
              👥 {starting ? "Starting…" : "Start group order"}
            </button>
          </div>
        </div>

        {!restaurant.isOpen && (
          <div className="mt-4 rounded-2xl bg-stone-900 px-4 py-3 text-sm font-semibold text-white">
            This restaurant is closed right now. You can browse the menu, but ordering is paused.
          </div>
        )}

        <div className="mb-4 mt-8 flex items-center justify-between">
          <h2 className="text-xl font-extrabold tracking-tight">Menu</h2>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
            <span className={`relative h-6 w-11 rounded-full transition ${vegOnly ? "bg-emerald-500" : "bg-stone-300"}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${vegOnly ? "left-[22px]" : "left-0.5"}`} />
            </span>
            <input type="checkbox" className="hidden" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} />
            Veg only
          </label>
        </div>

        {menu.length === 0 ? (
          <EmptyState emoji="🥗" title="Nothing here" text="No items match this filter." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {menu.map((m) => {
              const qty = qtyOf(m._id);
              return (
                <MenuItemCard
                  key={m._id}
                  item={m}
                  cuisine={restaurant.cuisine}
                  qty={cart.restaurant?.id === restaurant.id ? qty : 0}
                  disabled={!restaurant.isOpen}
                  onAdd={() => onAdd(m)}
                  onInc={() => setQty(m._id, qty + 1)}
                  onDec={() => setQty(m._id, qty - 1)}
                />
              );
            })}
          </div>
        )}
      </div>

      {cartHere && (
        <div className="fixed inset-x-0 bottom-0 z-[900] px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
          <Link
            to="/cart"
            className="mx-auto flex max-w-2xl animate-fade-up items-center justify-between rounded-2xl bg-brand-500 px-5 py-4 font-bold text-white shadow-2xl shadow-brand-600/40 transition hover:bg-brand-600"
          >
            <span>
              {count} item{count > 1 ? "s" : ""} · {rupee(subtotal)}
            </span>
            <span>View cart →</span>
          </Link>
        </div>
      )}

      <ConfirmDialog
        open={!!pending}
        title="Start a new cart?"
        text={`Your cart has items from ${cart.restaurant?.name}. Adding this will clear it and start a fresh cart from ${restaurant.name}.`}
        confirmLabel="Start fresh"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          add(rInfo, toCartItem(pending), { replace: true });
          toast.success(`${pending.name} added`);
          setPending(null);
        }}
      />
    </div>
  );
}
