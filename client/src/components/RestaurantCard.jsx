import { Link } from "react-router-dom";
import EtaBadge from "./EtaBadge";
import { cuisineStyle, gradient, titleCase } from "../lib/visuals";

export default function RestaurantCard({ r, index = 0 }) {
  const style = cuisineStyle(r.cuisine);
  return (
    <Link
      to={`/r/${r.id}`}
      className={`card group block overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-xl animate-fade-up ${
        r.isOpen ? "" : "opacity-60 grayscale"
      }`}
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <div className="relative h-40 overflow-hidden" style={gradient(r.cuisine)}>
        <span className="absolute -right-4 -top-6 text-[120px] leading-none opacity-20 transition duration-500 group-hover:rotate-12 group-hover:scale-110">
          {style.emoji}
        </span>
        <span className="absolute bottom-3 left-4 text-6xl drop-shadow-lg transition duration-300 group-hover:scale-110">{style.emoji}</span>
        <span className="absolute right-3 top-3 pill bg-white/90 text-stone-800 shadow-sm backdrop-blur">
          ★ {r.ratingAvg.toFixed(1)}
        </span>
        {!r.isOpen && <span className="absolute left-3 top-3 pill bg-stone-900 text-white">Closed</span>}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-bold leading-tight">{r.name}</h3>
        </div>
        <p className="mt-0.5 text-sm text-stone-500">
          {titleCase(r.cuisine)} · {r.eta?.breakdown?.distanceKm ?? "?"} km
        </p>
        <div className="mt-3 flex items-center justify-between">
          <EtaBadge eta={r.eta} />
          <span className="text-xs font-semibold text-stone-400 transition group-hover:text-brand-600">View menu →</span>
        </div>
      </div>
    </Link>
  );
}
