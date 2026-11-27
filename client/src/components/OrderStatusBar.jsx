export const STEPS = ["PLACED", "ACCEPTED", "PREPARING", "READY", "PICKED_UP", "DELIVERED"];

export const STATUS_LABEL = {
  PLACED: "Waiting for the restaurant to accept",
  ACCEPTED: "Order accepted",
  PREPARING: "Being prepared in the kitchen",
  READY: "Ready, waiting for pickup",
  PICKED_UP: "On the way to you",
  DELIVERED: "Delivered. Enjoy!",
  REJECTED: "Rejected by the restaurant",
  CANCELLED: "Cancelled",
};

const SHORT = { PLACED: "Placed", ACCEPTED: "Accepted", PREPARING: "Preparing", READY: "Ready", PICKED_UP: "On the way", DELIVERED: "Delivered" };
const ICON = { PLACED: "🧾", ACCEPTED: "👍", PREPARING: "👩‍🍳", READY: "🛍️", PICKED_UP: "🛵", DELIVERED: "🎉" };

export const STATUS_PILL = {
  PLACED: "bg-amber-50 text-amber-700",
  ACCEPTED: "bg-sky-50 text-sky-700",
  PREPARING: "bg-violet-50 text-violet-700",
  READY: "bg-indigo-50 text-indigo-700",
  PICKED_UP: "bg-brand-50 text-brand-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
  CANCELLED: "bg-stone-100 text-stone-600",
};

export function StatusPill({ status }) {
  return <span className={`pill ${STATUS_PILL[status]}`}>{SHORT[status] || status.toLowerCase()}</span>;
}

export default function OrderStatusBar({ order }) {
  const idx = STEPS.indexOf(order.status);
  if (idx < 0) {
    return (
      <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{STATUS_LABEL[order.status]}</div>
    );
  }
  return (
    <div className="relative">
      <div className="absolute left-[8%] right-[8%] top-5 h-1 rounded-full bg-stone-200">
        <div
          className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all duration-700"
          style={{ width: `${(idx / (STEPS.length - 1)) * 100}%` }}
        />
      </div>
      <ol className="relative grid grid-cols-6">
        {STEPS.map((s, i) => {
          const done = i < idx;
          const current = i === idx;
          return (
            <li key={s} className="flex flex-col items-center text-center">
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full text-lg transition-all duration-500 ${
                  current
                    ? "scale-110 bg-brand-500 shadow-lg shadow-brand-500/40 ring-4 ring-brand-100"
                    : done
                      ? "bg-brand-500"
                      : "bg-white ring-2 ring-stone-200 grayscale"
                }`}
              >
                {done ? <span className="text-sm font-bold text-white">✓</span> : ICON[s]}
              </span>
              <span className={`mt-2 text-[11px] font-semibold sm:text-xs ${current ? "text-brand-700" : done ? "text-stone-700" : "text-stone-400"}`}>
                {SHORT[s]}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
