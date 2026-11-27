import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useMyLocation } from "../../lib/location";
import SearchBar from "../../components/SearchBar";
import RestaurantCard from "../../components/RestaurantCard";
import EmptyState from "../../components/EmptyState";
import ActiveOrderBanner from "../../components/ActiveOrderBanner";

const QUICK = [
  ["🌶️", "Spicy veg under 200"],
  ["🍰", "Something sweet"],
  ["🍛", "Cheap biryani"],
  ["🥞", "South indian breakfast"],
  ["🍕", "Cheesy pizza"],
  ["💪", "High protein"],
];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function Home() {
  const { user } = useAuth();
  const { loc, locating, useBrowser, reset } = useMyLocation();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["restaurants", loc.lat, loc.lng],
    queryFn: () => api.get("/restaurants", { params: { lat: loc.lat, lng: loc.lng } }).then((r) => r.data),
  });
  const restaurants = data?.restaurants || [];
  const open = restaurants.filter((r) => r.isOpen).length;

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-500 via-orange-500 to-rose-500">
        <div className="pointer-events-none absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" />
        <div className="pointer-events-none absolute -right-10 -top-10 hidden select-none text-[220px] leading-none opacity-20 md:block">🍜</div>
        <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pt-14">
          <p className="font-semibold text-white/80">
            {greeting()}, {user?.name?.split(" ")[0]} 👋
          </p>
          <h1 className="mt-1 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            What are you craving today?
          </h1>
          <p className="mt-2 max-w-xl text-white/85">Describe it like you'd tell a friend. We'll figure out the rest.</p>
          <div className="mt-6 max-w-2xl">
            <SearchBar large />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {QUICK.map(([e, q]) => (
              <Link
                key={q}
                to={`/search?q=${encodeURIComponent(q.toLowerCase())}`}
                className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
              >
                {e} {q}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="page -mt-6">
        <div className="card relative mb-6 flex flex-wrap items-center gap-3 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-lg">📍</span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase tracking-wide text-stone-400">Delivering to</div>
            <div className="truncate text-sm font-semibold">{loc.label}</div>
          </div>
          <button
            className="btn-ghost btn-sm"
            disabled={locating}
            onClick={async () => {
              const ok = await useBrowser();
              if (!ok) toast.error("Couldn't get your location, using the demo location");
            }}
          >
            {locating ? "Locating…" : "Use my location"}
          </button>
          {loc.label === "Current location" && (
            <button className="btn-soft btn-sm" onClick={reset}>
              Back to saved address
            </button>
          )}
        </div>

        <ActiveOrderBanner />

        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Restaurants near you</h2>
            {!isLoading && <p className="text-sm text-stone-500">{open} open now · ETAs based on each kitchen's real prep times</p>}
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card overflow-hidden">
                <div className="skeleton h-40 rounded-none" />
                <div className="space-y-2 p-4">
                  <div className="skeleton h-5 w-2/3" />
                  <div className="skeleton h-4 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <EmptyState emoji="😵" title="Couldn't load restaurants" action={<button className="btn-primary" onClick={() => refetch()}>Try again</button>} />
        ) : restaurants.length === 0 ? (
          <EmptyState
            emoji="🗺️"
            title="No restaurants nearby"
            text="We deliver around Koramangala, Bengaluru for this demo."
            action={<button className="btn-primary" onClick={reset}>Use demo location</button>}
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((r, i) => (
              <RestaurantCard key={r.id} r={r} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
