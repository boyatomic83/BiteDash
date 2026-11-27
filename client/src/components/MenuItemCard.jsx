import VegDot from "./VegDot";
import { dishEmoji, softGradient, rupee } from "../lib/visuals";

export function Stepper({ qty, onInc, onDec, disabled, small }) {
  return (
    <div className={`inline-flex items-center rounded-xl bg-brand-500 font-bold text-white shadow-sm shadow-brand-500/30 ${small ? "text-xs" : "text-sm"}`}>
      <button type="button" disabled={disabled} onClick={onDec} className={`${small ? "px-2 py-1" : "px-3 py-1.5"} rounded-l-xl hover:bg-brand-600 disabled:opacity-50`}>
        −
      </button>
      <span key={qty} className="min-w-5 animate-pop text-center">
        {qty}
      </span>
      <button type="button" disabled={disabled} onClick={onInc} className={`${small ? "px-2 py-1" : "px-3 py-1.5"} rounded-r-xl hover:bg-brand-600 disabled:opacity-50`}>
        +
      </button>
    </div>
  );
}

export default function MenuItemCard({ item, cuisine, qty = 0, onAdd, onInc, onDec, disabled, compact = false }) {
  return (
    <div className="card flex gap-4 p-3.5 transition hover:shadow-md">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <VegDot isVeg={item.isVeg} />
          {item.tags?.includes("spicy") && <span className="text-xs">🌶️</span>}
        </div>
        <h4 className="mt-1 font-bold leading-snug">{item.name}</h4>
        <div className="mt-0.5 font-semibold text-stone-800">{rupee(item.price)}</div>
        {!compact && item.description && <p className="mt-1 line-clamp-2 text-sm text-stone-500">{item.description}</p>}
        {!compact && item.tags?.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {item.tags.map((t) => (
              <span key={t} className="pill bg-stone-100 px-2 text-[11px] font-medium capitalize text-stone-600">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-center">
        <div
          className={`flex items-center justify-center rounded-2xl ${compact ? "h-20 w-20 text-4xl" : "h-24 w-24 text-5xl sm:h-28 sm:w-28"}`}
          style={softGradient(cuisine)}
        >
          {dishEmoji(item.name, cuisine)}
        </div>
        <div className="-mt-4">
          {qty > 0 ? (
            <Stepper qty={qty} onInc={onInc} onDec={onDec} disabled={disabled} />
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={onAdd}
              className="rounded-xl bg-white px-5 py-1.5 text-sm font-extrabold text-brand-600 shadow-md ring-1 ring-stone-200 transition hover:bg-brand-50 disabled:opacity-50"
            >
              ADD
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
