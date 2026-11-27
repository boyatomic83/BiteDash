import Avatar from "./Avatar";
import { rupee } from "../lib/visuals";

export default function SplitTable({ order }) {
  if (!order.splits?.length) return null;
  const itemsBy = (uid) => order.items.filter((i) => String(i.addedBy) === String(uid));
  return (
    <div className="card p-5">
      <h3 className="font-bold">👥 Bill split</h3>
      <p className="text-xs text-stone-500">Each person pays for their own items plus an equal share of the delivery fee.</p>
      <ul className="mt-4 divide-y divide-stone-100">
        {order.splits.map((s) => (
          <li key={String(s.user)} className="flex items-center gap-3 py-2.5">
            <Avatar name={s.name} id={String(s.user)} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{s.name}</div>
              <div className="truncate text-xs text-stone-500">
                {itemsBy(s.user)
                  .map((i) => `${i.qty}× ${i.name}`)
                  .join(", ")}
              </div>
            </div>
            <div className="font-extrabold">{rupee(s.amount)}</div>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex justify-between border-t border-dashed border-stone-200 pt-3 text-sm font-bold">
        <span>Total</span>
        <span>{rupee(order.total)}</span>
      </div>
    </div>
  );
}
