import { Link } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { cuisineStyle, dishEmoji, rupee, softGradient } from "../../lib/visuals";
import { Stepper } from "../../components/MenuItemCard";
import VegDot from "../../components/VegDot";
import EmptyState from "../../components/EmptyState";
import BillSummary from "../../components/BillSummary";

export default function Cart() {
  const { cart, setQty, clear, subtotal } = useCart();

  if (!cart.items.length) {
    return (
      <div className="page max-w-2xl">
        <EmptyState
          emoji="🛒"
          title="Your cart is empty"
          text="Find something delicious, or try a search like “spicy veg under 200”."
          action={<Link to="/" className="btn-primary">Browse restaurants</Link>}
        />
      </div>
    );
  }

  const cuisine = cart.restaurant.cuisine;
  return (
    <div className="page max-w-2xl">
      <h1 className="h1">Your cart</h1>
      <div className="card mt-6 overflow-hidden">
        <Link to={`/r/${cart.restaurant.id}`} className="flex items-center gap-3 border-b border-stone-100 p-4 hover:bg-stone-50">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl" style={softGradient(cuisine)}>
            {cuisineStyle(cuisine).emoji}
          </span>
          <div>
            <div className="font-bold">{cart.restaurant.name}</div>
            <div className="text-xs font-semibold text-brand-600">Add more items →</div>
          </div>
        </Link>
        <ul className="divide-y divide-stone-100">
          {cart.items.map((i) => (
            <li key={i.menuItemId} className="flex items-center gap-3 p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl" style={softGradient(cuisine)}>
                {dishEmoji(i.name, cuisine)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <VegDot isVeg={i.isVeg} />
                  <span className="truncate font-semibold">{i.name}</span>
                </div>
                <div className="text-sm text-stone-500">{rupee(i.price)} each</div>
              </div>
              <Stepper small qty={i.qty} onInc={() => setQty(i.menuItemId, i.qty + 1)} onDec={() => setQty(i.menuItemId, i.qty - 1)} />
              <div className="w-16 text-right font-bold">{rupee(i.price * i.qty)}</div>
            </li>
          ))}
        </ul>
        <div className="bg-stone-50/70 p-4">
          <BillSummary subtotal={subtotal} />
        </div>
      </div>
      <div className="mt-5 flex gap-3">
        <button className="btn-ghost" onClick={clear}>
          Clear cart
        </button>
        <Link to="/checkout" className="btn-primary flex-1 py-3">
          Proceed to checkout · {rupee(subtotal + 30)}
        </Link>
      </div>
    </div>
  );
}
