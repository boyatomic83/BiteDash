import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api, { errMsg } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useRoom, useSocketEvent } from "../../context/SocketContext";
import { useMyLocation } from "../../lib/location";
import { cuisineStyle, gradient, rupee } from "../../lib/visuals";
import MenuItemCard, { Stepper } from "../../components/MenuItemCard";
import Avatar from "../../components/Avatar";
import VegDot from "../../components/VegDot";
import EmptyState from "../../components/EmptyState";
import PaymentPicker from "../../components/PaymentPicker";
import ConfirmDialog from "../../components/ConfirmDialog";
import { PageSpinner } from "../../components/Spinner";

export default function GroupCart() {
  const { code: rawCode } = useParams();
  const code = rawCode.toUpperCase();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const key = ["group", code];
  const cartRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const { data: group, isLoading, error } = useQuery({
    queryKey: key,
    queryFn: () => api.get(`/group/${code}`).then((r) => r.data.group),
    retry: false,
  });
  const { data: menuData } = useQuery({
    queryKey: ["restaurant", group?.restaurant.id, "menu"],
    queryFn: () => api.get(`/restaurants/${group.restaurant.id}`).then((r) => r.data),
    enabled: !!group?.restaurant.id,
  });

  const member = group?.members.some((m) => m.user === user.id);
  useRoom(member ? `group:${code}` : null);

  useSocketEvent("group:updated", (g) => {
    if (g.code !== code) return;
    const prev = qc.getQueryData(key);
    qc.setQueryData(key, g);
    if (prev && g.members.length > prev.members.length) {
      const joined = g.members.find((m) => !prev.members.some((p) => p.user === m.user));
      if (joined && joined.user !== user.id) toast(`${joined.name} joined the group`, { icon: "👋" });
    }
    if (prev?.status === "OPEN" && g.status === "LOCKED" && g.host !== user.id) toast("The host locked the cart for checkout", { icon: "🔒" });
    if (prev?.status === "LOCKED" && g.status === "OPEN" && g.host !== user.id) toast("Cart unlocked, you can edit again", { icon: "🔓" });
    if (g.status === "CANCELLED" && prev?.status !== "CANCELLED") toast("The host cancelled this group order", { icon: "🚫" });
  });
  useSocketEvent("group:ordered", ({ orderId }) => {
    toast.success("Group order placed! Taking you to tracking…");
    navigate(`/orders/${orderId}`);
  });

  useEffect(() => {
    if (group?.status === "ORDERED" && group.order) navigate(`/orders/${group.order}`, { replace: true });
  }, [group?.status, group?.order, navigate]);

  const isHost = group?.host === user.id;
  const editable = group?.status === "OPEN";

  const people = useMemo(() => {
    if (!group) return [];
    return group.members
      .map((m) => {
        const items = group.items.filter((i) => i.addedBy === m.user);
        return { ...m, items, subtotal: items.reduce((s, i) => s + i.price * i.qty, 0) };
      })
      .sort((a, b) => (a.user === user.id ? -1 : b.user === user.id ? 1 : 0));
  }, [group, user.id]);

  const mutate = async (fn) => {
    try {
      const { data } = await fn();
      if (data?.group) qc.setQueryData(key, data.group);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  if (isLoading) return <PageSpinner />;
  if (error || !group) {
    return (
      <div className="page max-w-xl">
        <EmptyState emoji="🔗" title="Can't open this group cart" text={errMsg(error)} action={<Link to="/" className="btn-primary">Back home</Link>} />
      </div>
    );
  }
  if (group.status === "CANCELLED") {
    return (
      <div className="page max-w-xl">
        <EmptyState emoji="🚫" title="This group order was cancelled" text="The host cancelled it or it expired after 2 hours." action={<Link to="/" className="btn-primary">Back home</Link>} />
      </div>
    );
  }

  const myItem = (menuItemId) => group.items.find((i) => i.menuItem === menuItemId && i.addedBy === user.id);
  const link = `${window.location.origin}/group/${code}`;
  const myCount = group.items.filter((i) => i.addedBy === user.id).reduce((s, i) => s + i.qty, 0);
  const totalCount = group.items.reduce((s, i) => s + i.qty, 0);
  const cuisine = group.restaurant.cuisine;
  const hostName = group.members.find((m) => m.user === group.host)?.name;

  return (
    <div className="pb-24">
      <section className="relative overflow-hidden" style={gradient(cuisine)}>
        <span className="pointer-events-none absolute -bottom-8 right-6 select-none text-[160px] leading-none opacity-20">👥</span>
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-8 text-white sm:px-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-white/85">
            <span className="pill bg-white/20 text-white">👥 Group order</span>
            <span>Code {code}</span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {cuisineStyle(cuisine).emoji} {group.restaurant.name}
          </h1>
          <p className="mt-1 text-white/85">Hosted by {isHost ? "you" : hostName} · everyone adds their own food, the bill splits itself</p>
        </div>
      </section>

      <div className="mx-auto -mt-10 max-w-6xl px-4 sm:px-6">
        <div className="card relative flex flex-wrap items-center gap-4 p-4">
          <div className="flex -space-x-2">
            {group.members.map((m) => (
              <Avatar key={m.user} name={m.name} id={m.user} size="h-10 w-10 text-sm" />
            ))}
          </div>
          <div className="text-sm">
            <div className="font-bold">
              {group.members.length} {group.members.length === 1 ? "person" : "people"} in this group
            </div>
            <div className="text-stone-500">Up to 10 friends can join with the link</div>
          </div>
          <div className="ml-auto flex w-full items-center gap-2 sm:w-auto">
            <code className="min-w-0 flex-1 truncate rounded-xl bg-stone-100 px-3 py-2.5 text-xs text-stone-600 sm:max-w-64">{link}</code>
            <button
              className="btn-primary shrink-0"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  toast.success("Invite link copied!");
                } catch {
                  toast.error("Couldn't copy. Select the link and copy it manually.");
                }
              }}
            >
              🔗 Copy invite link
            </button>
          </div>
        </div>

        {group.status === "LOCKED" && (
          <div className={`mt-4 flex animate-fade-up items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold ${isHost ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200" : "bg-stone-900 text-white"}`}>
            <span className="text-xl">🔒</span>
            {isHost ? "Cart locked. Members can't make changes while you check out." : `${hostName} is checking out. The cart is locked.`}
            {isHost && (
              <button className="btn-ghost btn-sm ml-auto" onClick={() => mutate(() => api.post(`/group/${code}/unlock`))}>
                Unlock
              </button>
            )}
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_400px]">
          <div>
            <h2 className="mb-3 text-xl font-extrabold tracking-tight">Menu</h2>
            {!menuData ? (
              <div className="grid gap-3 md:grid-cols-2">
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-32" />)}
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {menuData.menu.map((m) => {
                  const mine = myItem(m._id);
                  return (
                    <MenuItemCard
                      key={m._id}
                      item={m}
                      cuisine={cuisine}
                      compact
                      qty={mine?.qty || 0}
                      disabled={!editable}
                      onAdd={() => mutate(() => api.post(`/group/${code}/items`, { menuItemId: m._id, qty: 1 }))}
                      onInc={() => mutate(() => api.patch(`/group/${code}/items/${mine._id}`, { qty: mine.qty + 1 }))}
                      onDec={() => mutate(() => api.patch(`/group/${code}/items/${mine._id}`, { qty: mine.qty - 1 }))}
                    />
                  );
                })}
              </div>
            )}
          </div>

          <aside ref={cartRef} className="lg:sticky lg:top-24 lg:self-start">
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-stone-100 p-4">
                <h2 className="font-extrabold">Shared cart</h2>
                <span className="pill bg-emerald-50 text-emerald-700">● Live</span>
              </div>
              <div className="max-h-[50vh] divide-y divide-stone-100 overflow-y-auto">
                {people.map((p) => (
                  <div key={p.user} className="p-4">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={p.name} id={p.user} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold">
                          {p.name}
                          {p.user === user.id && <span className="ml-1 font-semibold text-stone-400">(you)</span>}
                          {p.user === group.host && <span className="ml-1" title="Host">👑</span>}
                        </div>
                      </div>
                      <span className="text-sm font-extrabold">{rupee(p.subtotal)}</span>
                    </div>
                    {p.items.length === 0 ? (
                      <p className="ml-10 mt-1 text-xs text-stone-400">{p.user === user.id ? "Add something from the menu" : "Still deciding…"}</p>
                    ) : (
                      <ul className="ml-10 mt-2 space-y-2">
                        {p.items.map((i) => (
                          <li key={i._id} className="flex animate-fade-up items-center gap-2 text-sm">
                            <VegDot isVeg={i.isVeg !== false} />
                            <span className="min-w-0 flex-1 truncate">{i.name}</span>
                            {p.user === user.id && editable ? (
                              <Stepper
                                small
                                qty={i.qty}
                                onInc={() => mutate(() => api.patch(`/group/${code}/items/${i._id}`, { qty: i.qty + 1 }))}
                                onDec={() => mutate(() => api.patch(`/group/${code}/items/${i._id}`, { qty: i.qty - 1 }))}
                              />
                            ) : (
                              <span className="text-xs font-bold text-stone-500">×{i.qty}</span>
                            )}
                            <span className="w-14 text-right font-semibold">{rupee(i.price * i.qty)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
              <div className="space-y-1.5 bg-stone-50 p-4 text-sm">
                <div className="flex justify-between text-stone-600">
                  <span>Items ({totalCount})</span>
                  <span>{rupee(group.subtotal)}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Delivery fee (split equally)</span>
                  <span>{rupee(group.deliveryFee)}</span>
                </div>
                <div className="flex justify-between border-t border-dashed border-stone-200 pt-2 text-base font-extrabold">
                  <span>Total</span>
                  <span>{rupee(group.subtotal + group.deliveryFee)}</span>
                </div>
              </div>
            </div>

            {isHost ? (
              <HostPanel group={group} code={code} busy={busy} setBusy={setBusy} mutate={mutate} onCancel={() => setConfirmLeave(true)} />
            ) : (
              <div className="mt-4 text-center">
                <p className="text-xs text-stone-500">{hostName} will place the order for everyone.</p>
                <button className="mt-2 text-xs font-semibold text-red-600 hover:underline" onClick={() => setConfirmLeave(true)}>
                  Leave group
                </button>
              </div>
            )}
          </aside>
        </div>
      </div>

      {totalCount > 0 && (
        <button
          onClick={() => cartRef.current?.scrollIntoView({ behavior: "smooth" })}
          className="fixed inset-x-4 bottom-4 z-[900] rounded-2xl bg-stone-900 py-3.5 font-bold text-white shadow-2xl lg:hidden"
        >
          View shared cart · {totalCount} items · {rupee(group.subtotal)}
        </button>
      )}

      <ConfirmDialog
        open={confirmLeave}
        title={isHost ? "Cancel this group order?" : "Leave this group?"}
        text={isHost ? "Everyone's items will be discarded." : "Your items will be removed from the shared cart."}
        confirmLabel={isHost ? "Cancel group" : "Leave"}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={async () => {
          setConfirmLeave(false);
          try {
            await api.delete(`/group/${code}/members/me`);
            navigate("/");
          } catch (err) {
            toast.error(errMsg(err));
          }
        }}
      />
    </div>
  );
}

function HostPanel({ group, code, busy, setBusy, mutate, onCancel }) {
  const { user } = useAuth();
  const { loc } = useMyLocation();
  const navigate = useNavigate();
  const [address, setAddress] = useState(user.address || "");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const empty = group.items.length === 0;

  const checkout = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post(`/group/${code}/checkout`, { address, lat: loc.lat, lng: loc.lng, paymentMethod });
      navigate(`/orders/${data.order.id}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (group.status === "OPEN") {
    return (
      <div className="mt-4 space-y-2">
        <button className="btn-dark w-full py-3" disabled={empty} onClick={() => mutate(() => api.post(`/group/${code}/lock`))}>
          🔒 Lock cart & check out
        </button>
        <p className="text-center text-xs text-stone-500">{empty ? "Add at least one item to check out." : "Locking stops edits while you pay."}</p>
        <button className="mx-auto block text-xs font-semibold text-red-600 hover:underline" onClick={onCancel}>
          Cancel group order
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={checkout} className="card mt-4 animate-fade-up space-y-4 p-4">
      <div>
        <label className="label">Deliver to</label>
        <textarea className="input" rows={2} required minLength={3} value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <PaymentPicker stacked value={paymentMethod} onChange={setPaymentMethod} />
      <button className="btn-primary w-full py-3" disabled={busy || empty}>
        {busy ? "Placing…" : `Place group order · ${rupee(group.subtotal + group.deliveryFee)}`}
      </button>
    </form>
  );
}
