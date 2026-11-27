import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api, { errMsg } from "../../api/client";
import { TAGS } from "../../lib/vocab";
import { dishEmoji, rupee, softGradient } from "../../lib/visuals";
import VegDot from "../../components/VegDot";
import EmptyState from "../../components/EmptyState";
import { PageSpinner } from "../../components/Spinner";
import ConfirmDialog from "../../components/ConfirmDialog";

const BLANK = { name: "", description: "", price: "", isVeg: true, tags: [], isAvailable: true };

export default function MenuManager() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null); // item or BLANK
  const [deleting, setDeleting] = useState(null);
  const { data, isLoading } = useQuery({ queryKey: ["myRestaurant"], queryFn: () => api.get("/restaurants/mine").then((r) => r.data) });

  const refresh = () => qc.invalidateQueries({ queryKey: ["myRestaurant"] });

  const toggle = async (item) => {
    try {
      await api.patch(`/menu/${item._id}`, { isAvailable: !item.isAvailable });
      refresh();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  if (isLoading) return <PageSpinner />;
  const { restaurant, menu } = data;
  const available = menu.filter((m) => m.isAvailable).length;

  return (
    <div className="page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-violet-600">{restaurant.name}</p>
          <h1 className="h1">Menu</h1>
          <p className="text-sm text-stone-500">
            {menu.length} items · {available} available
          </p>
        </div>
        <button className="btn-primary" onClick={() => setEditing(BLANK)}>
          + Add item
        </button>
      </div>

      {menu.length === 0 ? (
        <div className="mt-6">
          <EmptyState emoji="📋" title="No menu items yet" text="Add your first dish to start taking orders." action={<button className="btn-primary" onClick={() => setEditing(BLANK)}>Add item</button>} />
        </div>
      ) : (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-stone-100 text-left text-xs uppercase tracking-wide text-stone-400">
                <th className="px-4 py-3 font-semibold">Item</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Tags</th>
                <th className="px-4 py-3 font-semibold">Available</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {menu.map((m) => (
                <tr key={m._id} className={`transition hover:bg-stone-50/70 ${m.isAvailable ? "" : "opacity-50"}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl" style={softGradient(restaurant.cuisine)}>
                        {dishEmoji(m.name, restaurant.cuisine)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-semibold">
                          <VegDot isVeg={m.isVeg} /> {m.name}
                        </div>
                        <div className="max-w-xs truncate text-xs text-stone-500">{m.description}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold">{rupee(m.price)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {m.tags.map((t) => (
                        <span key={t} className="pill bg-stone-100 text-[11px] font-medium capitalize text-stone-600">
                          {t}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Switch on={m.isAvailable} onClick={() => toggle(m)} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <button className="btn-ghost btn-sm" onClick={() => setEditing(m)}>
                        Edit
                      </button>
                      <button className="btn-danger btn-sm" onClick={() => setDeleting(m)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && <ItemForm item={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.name}?`}
        text="This removes it from your menu permanently. Past orders keep their copy."
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          try {
            await api.delete(`/menu/${deleting._id}`);
            toast.success("Item deleted");
            refresh();
          } catch (err) {
            toast.error(errMsg(err));
          }
          setDeleting(null);
        }}
      />
    </div>
  );
}

export function Switch({ on, onClick, color = "bg-emerald-500" }) {
  return (
    <button type="button" onClick={onClick} className={`relative h-6 w-11 rounded-full transition ${on ? color : "bg-stone-300"}`} aria-pressed={on}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

function ItemForm({ item, onClose, onSaved }) {
  const [f, setF] = useState({ ...BLANK, ...item, price: item.price ?? "" });
  const [busy, setBusy] = useState(false);
  const isNew = !item._id;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = { name: f.name, description: f.description, price: Number(f.price), isVeg: f.isVeg, tags: f.tags, isAvailable: f.isAvailable };
    try {
      if (isNew) await api.post("/menu", body);
      else await api.patch(`/menu/${item._id}`, body);
      toast.success(isNew ? "Item added" : "Item updated");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleTag = (t) => setF({ ...f, tags: f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t] });

  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-stone-900/40 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <form onSubmit={save} className="card max-h-[90vh] w-full max-w-lg animate-fade-up overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-extrabold">{isNew ? "Add menu item" : `Edit ${item.name}`}</h3>
        <div className="mt-5 space-y-4">
          <div>
            <label className="label">Name</label>
            <input className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Price (₹)</label>
              <input className="input" type="number" min={1} required value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
            </div>
            <div>
              <label className="label">Type</label>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
                {[true, false].map((v) => (
                  <button
                    type="button"
                    key={String(v)}
                    onClick={() => setF({ ...f, isVeg: v })}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-sm font-semibold transition ${f.isVeg === v ? "bg-white shadow-sm" : "text-stone-500"}`}
                  >
                    <VegDot isVeg={v} /> {v ? "Veg" : "Non-veg"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div>
            <label className="label">Tags</label>
            <div className="flex flex-wrap gap-1.5">
              {TAGS.map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => toggleTag(t)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 transition ${
                    f.tags.includes(t) ? "bg-brand-500 text-white ring-brand-500" : "bg-white text-stone-600 ring-stone-200 hover:ring-stone-300"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-3 text-sm font-semibold">
            <Switch on={f.isAvailable} onClick={() => setF({ ...f, isAvailable: !f.isAvailable })} /> Available to order
          </label>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
