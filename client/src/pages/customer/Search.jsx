import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api, { errMsg } from "../../api/client";
import { useCart } from "../../context/CartContext";
import { useMyLocation } from "../../lib/location";
import { dishEmoji, rupee, softGradient, etaText } from "../../lib/visuals";
import SearchBar from "../../components/SearchBar";
import FilterChips from "../../components/FilterChips";
import VegDot from "../../components/VegDot";
import EmptyState from "../../components/EmptyState";
import ConfirmDialog from "../../components/ConfirmDialog";
import { Stepper } from "../../components/MenuItemCard";

const SOURCE = {
  llm: { label: "✨ Understood by AI", cls: "bg-violet-50 text-violet-700 ring-violet-100" },
  rules: { label: "🔤 Keyword match", cls: "bg-sky-50 text-sky-700 ring-sky-100" },
};
const RELAXED = { tags: "tags", keywords: "dish names", cuisines: "cuisine", eta: "delivery time" };

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const f = params.get("f");
  const src = params.get("src");
  const { loc } = useMyLocation();
  const { cart, add, setQty, qtyOf } = useCart();
  const [pending, setPending] = useState(null);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["search", q, f, loc.lat, loc.lng],
    queryFn: () => api.get("/search", { params: { q, lat: loc.lat, lng: loc.lng, ...(f ? { filters: f } : {}) } }).then((r) => r.data),
    enabled: !!q || !!f,
    placeholderData: (prev) => prev,
    staleTime: 60_000,
  });

  const source = SOURCE[src || data?.source] || SOURCE.rules;

  const updateFilters = (next) => {
    setParams({ q, f: JSON.stringify(next), src: src || data?.source || "rules" });
  };

  const rInfo = (r) => ({ id: r.restaurant.id, name: r.restaurant.name, cuisine: r.restaurant.cuisine });
  const toItem = (r) => ({ menuItemId: r.id, name: r.name, price: r.price, isVeg: r.isVeg });
  const onAdd = (r) => {
    if (!add(rInfo(r), toItem(r))) setPending(r);
    else toast.success(`${r.name} added`, { id: "cart-add", duration: 1200 });
  };

  return (
    <div className="page">
      <div className="max-w-3xl">
        <SearchBar initial={q} />
      </div>

      {(q || f) && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-extrabold">
              {f ? "Refined results" : <>Results for “{q}”</>}
            </h1>
            {data && <span className={`pill ring-1 ${source.cls}`}>{source.label}</span>}
            {isFetching && <span className="text-xs text-stone-400">Searching…</span>}
          </div>
          <div className="mt-3">
            {data ? <FilterChips filters={data.parsed} onChange={updateFilters} /> : <div className="skeleton h-8 w-72" />}
          </div>
          {data?.relaxed?.length > 0 && data.results.length > 0 && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
              No exact matches, so we loosened the {data.relaxed.map((r) => RELAXED[r] || r).join(" and ")} filter. Here are the closest picks.
            </p>
          )}
        </div>
      )}

      <div className="mt-6">
        {!q && !f ? (
          <EmptyState emoji="✨" title="Search the way you talk" text="Try “spicy veg under 200”, “something sweet in 20 min” or “cheap biryani”." />
        ) : isError ? (
          <EmptyState emoji="😵" title="Search failed" text={errMsg(error)} />
        ) : !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-36" />)}
          </div>
        ) : data.results.length === 0 ? (
          <EmptyState emoji="🔎" title="Nothing matches all of that" text="Try removing a filter chip above, or search for something else." action={<Link to="/" className="btn-ghost">Browse restaurants</Link>} />
        ) : (
          <>
            <p className="mb-3 text-sm text-stone-500">
              {data.results.length} dish{data.results.length === 1 ? "" : "es"} nearby
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.results.map((r, i) => {
                const qty = cart.restaurant?.id === r.restaurant.id ? qtyOf(r.id) : 0;
                return (
                  <article key={r.id} className="card flex animate-fade-up flex-col p-4" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
                    <div className="flex gap-3">
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-3xl" style={softGradient(r.restaurant.cuisine)}>
                        {dishEmoji(r.name, r.restaurant.cuisine)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <VegDot isVeg={r.isVeg} />
                          <h3 className="truncate font-bold">{r.name}</h3>
                        </div>
                        <Link to={`/r/${r.restaurant.id}`} className="block truncate text-sm text-stone-500 hover:text-brand-600">
                          {r.restaurant.name} · ★ {r.restaurant.ratingAvg.toFixed(1)}
                        </Link>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {r.tags.slice(0, 3).map((t) => (
                            <span key={t} className={`pill px-2 text-[11px] font-medium capitalize ${data.parsed.tags.includes(t) ? "bg-brand-100 text-brand-700" : "bg-stone-100 text-stone-600"}`}>
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <div>
                        <div className="text-lg font-extrabold">{rupee(r.price)}</div>
                        <div className="text-xs font-semibold text-emerald-700">⏱️ {etaText(r.eta)}</div>
                      </div>
                      {qty > 0 ? (
                        <Stepper qty={qty} onInc={() => setQty(r.id, qty + 1)} onDec={() => setQty(r.id, qty - 1)} />
                      ) : (
                        <button className="btn-soft" onClick={() => onAdd(r)}>
                          + Add
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={!!pending}
        title="Start a new cart?"
        text={`Your cart has items from ${cart.restaurant?.name}. Adding this clears it and starts a cart from ${pending?.restaurant.name}.`}
        confirmLabel="Start fresh"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          add(rInfo(pending), toItem(pending), { replace: true });
          toast.success(`${pending.name} added`);
          setPending(null);
        }}
      />
    </div>
  );
}
