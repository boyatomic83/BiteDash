import { rupee } from "../lib/visuals";

export default function BillSummary({ subtotal, deliveryFee = 30 }) {
  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between text-stone-600">
        <span>Item total</span>
        <span>{rupee(subtotal)}</span>
      </div>
      <div className="flex justify-between text-stone-600">
        <span>Delivery fee</span>
        <span>{rupee(deliveryFee)}</span>
      </div>
      <div className="flex justify-between border-t border-dashed border-stone-200 pt-2 text-base font-extrabold">
        <span>To pay</span>
        <span>{rupee(subtotal + deliveryFee)}</span>
      </div>
    </div>
  );
}
