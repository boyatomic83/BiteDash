// Who may see an order: its customer, any group participant, the restaurant owner, or the assigned driver.
// Expects order.restaurant to be populated with `owner` (or an object with owner).
export function isParticipant(order, user) {
  const id = String(user.id);
  if (user.role === "customer") {
    return String(order.customer?._id || order.customer) === id ||
      (order.participants || []).some((p) => String(p?._id || p) === id);
  }
  if (user.role === "restaurant") return String(order.restaurant?.owner) === id;
  if (user.role === "driver") return order.driver && String(order.driver?._id || order.driver) === id;
  return false;
}
