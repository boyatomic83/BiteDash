import { titleCase, rupee } from "../lib/visuals";

const SORT_LABEL = { price_asc: "Cheapest first", price_desc: "Priciest first", rating: "Top rated", eta: "Fastest first" };

// Turns parsed filters into removable chips. Each chip knows how to remove itself.
export function chipsFrom(f) {
  if (!f) return [];
  const chips = [];
  if (f.isVeg === true) chips.push({ key: "veg", label: "🟢 Veg", remove: (x) => ({ ...x, isVeg: null }) });
  if (f.isVeg === false) chips.push({ key: "nonveg", label: "🔴 Non-veg", remove: (x) => ({ ...x, isVeg: null }) });
  if (f.maxPrice != null) chips.push({ key: "max", label: `Under ${rupee(f.maxPrice)}`, remove: (x) => ({ ...x, maxPrice: null }) });
  if (f.minPrice != null) chips.push({ key: "min", label: `Over ${rupee(f.minPrice)}`, remove: (x) => ({ ...x, minPrice: null }) });
  if (f.maxEtaMin != null) chips.push({ key: "eta", label: `⏱️ In ${f.maxEtaMin} min`, remove: (x) => ({ ...x, maxEtaMin: null }) });
  f.cuisines.forEach((c) => chips.push({ key: `c-${c}`, label: `🍽️ ${titleCase(c)}`, remove: (x) => ({ ...x, cuisines: x.cuisines.filter((y) => y !== c) }) }));
  f.tags.forEach((t) => chips.push({ key: `t-${t}`, label: titleCase(t), remove: (x) => ({ ...x, tags: x.tags.filter((y) => y !== t) }) }));
  f.keywords.forEach((k) => chips.push({ key: `k-${k}`, label: `“${k}”`, remove: (x) => ({ ...x, keywords: x.keywords.filter((y) => y !== k) }) }));
  if (f.sort) chips.push({ key: "sort", label: `↕ ${SORT_LABEL[f.sort]}`, remove: (x) => ({ ...x, sort: null }) });
  return chips;
}

export default function FilterChips({ filters, onChange }) {
  const chips = chipsFrom(filters);
  if (!chips.length) return <p className="text-sm text-stone-500">No filters. Showing everything nearby.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {chips.map((c) => (
        <button
          key={c.key}
          onClick={() => onChange(c.remove(filters))}
          className="group inline-flex animate-fade-up items-center gap-1.5 rounded-full bg-white py-1.5 pl-3.5 pr-2 text-sm font-semibold text-stone-700 shadow-sm ring-1 ring-stone-200 transition hover:bg-red-50 hover:text-red-700 hover:ring-red-200"
          title="Remove filter"
        >
          {c.label}
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-100 text-xs text-stone-500 transition group-hover:bg-red-100 group-hover:text-red-600">✕</span>
        </button>
      ))}
    </div>
  );
}
