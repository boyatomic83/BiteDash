import { createContext, useContext, useEffect, useState } from "react";

const CartContext = createContext(null);
const KEY = "bitedash_cart";
const EMPTY = { restaurant: null, items: [] };

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(KEY)) || EMPTY;
    } catch {
      return EMPTY;
    }
  });

  useEffect(() => sessionStorage.setItem(KEY, JSON.stringify(cart)), [cart]);

  // Returns false if the item is from a different restaurant (caller decides whether to replace).
  const add = (restaurant, item, { replace = false } = {}) => {
    if (cart.restaurant && cart.restaurant.id !== restaurant.id && !replace) return false;
    setCart((c) => {
      const base = c.restaurant && c.restaurant.id !== restaurant.id ? EMPTY : c;
      const existing = base.items.find((i) => i.menuItemId === item.menuItemId);
      const items = existing
        ? base.items.map((i) => (i.menuItemId === item.menuItemId ? { ...i, qty: i.qty + 1 } : i))
        : [...base.items, { ...item, qty: 1 }];
      return { restaurant, items };
    });
    return true;
  };

  const setQty = (menuItemId, qty) =>
    setCart((c) => {
      const items = c.items.map((i) => (i.menuItemId === menuItemId ? { ...i, qty } : i)).filter((i) => i.qty > 0);
      return items.length ? { ...c, items } : EMPTY;
    });

  const clear = () => setCart(EMPTY);
  const count = cart.items.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.items.reduce((s, i) => s + i.qty * i.price, 0);
  const qtyOf = (menuItemId) => cart.items.find((i) => i.menuItemId === menuItemId)?.qty || 0;

  return (
    <CartContext.Provider value={{ cart, add, setQty, clear, count, subtotal, qtyOf }}>{children}</CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
