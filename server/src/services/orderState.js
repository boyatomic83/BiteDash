export const transitions = {
  PLACED: { ACCEPTED: "restaurant", REJECTED: "restaurant", CANCELLED: "customer" },
  ACCEPTED: { PREPARING: "restaurant" },
  PREPARING: { READY: "restaurant" },
  READY: { PICKED_UP: "driver" },
  PICKED_UP: { DELIVERED: "driver" },
};

export const timestampField = {
  PLACED: "placedAt",
  ACCEPTED: "acceptedAt",
  PREPARING: "preparingAt",
  READY: "readyAt",
  PICKED_UP: "pickedUpAt",
  DELIVERED: "deliveredAt",
  CANCELLED: "cancelledAt",
  REJECTED: "rejectedAt",
};

// Returns the role allowed to make this move, or null if the move doesn't exist.
export const roleFor = (from, to) => transitions[from]?.[to] || null;
