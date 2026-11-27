import { useMyRestaurant } from "../hooks/useMyRestaurant";

export default function OpenToggle() {
  const { restaurant, toggleOpen } = useMyRestaurant();
  if (!restaurant) return null;
  const on = restaurant.isOpen;
  return (
    <button
      onClick={toggleOpen}
      className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-bold ring-1 transition ${
        on ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-stone-100 text-stone-600 ring-stone-200"
      }`}
    >
      <span className={`relative h-5 w-9 rounded-full transition ${on ? "bg-emerald-500" : "bg-stone-300"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
      {on ? "Open for orders" : "Closed"}
    </button>
  );
}
