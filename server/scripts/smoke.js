// API smoke test. Run against a running server: `npm run smoke`
// Override the target with SMOKE_URL (default http://localhost:5000/api).
const BASE = (process.env.SMOKE_URL || "http://localhost:5000/api").replace(/\/$/, "");
let failures = 0;

async function call(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`${method} ${path} -> ${res.status} ${data.message || ""}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function step(name, fn) {
  try {
    const note = await fn();
    console.log(`PASS  ${name}${note ? `  (${note})` : ""}`);
    return true;
  } catch (err) {
    failures++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
    return false;
  }
}

const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const login = (email) => call("POST", "/auth/login", null, { email, password: "demo1234" });

const ctx = {};
console.log(`Smoke test against ${BASE}\n`);

await step("health", async () => assert((await call("GET", "/health")).ok, "health not ok"));

await step("log in as customer, restaurant owner and driver", async () => {
  ctx.asha = await login("asha@demo.com");
  ctx.rahul = await login("rahul@demo.com");
  ctx.owner = await login("owner1@demo.com");
  ctx.driver = await login("driver1@demo.com");
  ctx.driver2 = await login("driver2@demo.com");
  assert(ctx.owner.user.role === "restaurant" && ctx.driver.user.role === "driver", "wrong roles");
});

await step("nearby restaurants include an ETA", async () => {
  const { restaurants } = await call("GET", "/restaurants?lat=12.9352&lng=77.6245");
  assert(restaurants.length >= 6, "expected 6 restaurants");
  assert(restaurants.every((r) => r.eta?.low > 0), "missing eta");
  return `${restaurants.length} restaurants`;
});

await step("load owner's restaurant and menu", async () => {
  const mine = await call("GET", "/restaurants/mine", ctx.owner.token);
  await call("PATCH", "/restaurants/mine", ctx.owner.token, { isOpen: true });
  ctx.restaurant = mine.restaurant;
  ctx.menu = mine.menu.filter((m) => m.isAvailable);
  assert(ctx.menu.length >= 2, "menu too small");
  return ctx.restaurant.name;
});

await step("customer places order (server prices the items)", async () => {
  const item = ctx.menu[0];
  const { order } = await call("POST", "/orders", ctx.asha.token, {
    restaurantId: ctx.restaurant.id,
    items: [{ menuItemId: item._id, qty: 2, price: 1 }],
    address: "12, 4th Cross, Koramangala",
    lat: 12.9365,
    lng: 77.623,
    paymentMethod: "COD",
  });
  assert(order.status === "PLACED", "not PLACED");
  assert(order.subtotal === item.price * 2, "price not taken from the menu");
  assert(order.deliveryOtp?.length === 4, "customer should see OTP");
  assert(order.etaAtPlacement > 0, "missing etaAtPlacement");
  ctx.order = order;
  return `total ₹${order.total}, ETA ${order.eta.low}-${order.eta.high} min`;
});

for (const status of ["ACCEPTED", "PREPARING", "READY"]) {
  await step(`restaurant moves order to ${status}`, async () => {
    const { order } = await call("PATCH", `/orders/${ctx.order.id}/status`, ctx.owner.token, { status });
    assert(order.status === status, `expected ${status}`);
    return `ETA ${order.eta.low}-${order.eta.high} min`;
  });
}

await step("customer cannot skip the state machine", async () => {
  try {
    await call("PATCH", `/orders/${ctx.order.id}/status`, ctx.asha.token, { status: "DELIVERED" });
  } catch (err) {
    assert(err.status >= 400 && err.status < 500, "expected 4xx");
    return "rejected";
  }
  throw new Error("illegal transition was allowed");
});

await step("driver goes online and sees the offer", async () => {
  for (const d of [ctx.driver, ctx.driver2]) await call("POST", "/driver/online", d.token, { isOnline: true, lat: 12.933, lng: 77.622 });
  const { offers } = await call("GET", "/driver/offers", ctx.driver.token);
  assert(offers.some((o) => o.orderId === ctx.order.id), "offer not listed");
  return `${offers.length} offer(s)`;
});

await step("driver accepts (atomic claim; second driver gets 409)", async () => {
  let winner = ctx.driver;
  try {
    await call("POST", `/driver/offers/${ctx.order.id}/accept`, ctx.driver.token);
  } catch (err) {
    if (err.status !== 409) throw err;
    winner = ctx.driver2; // driver1 busy from an earlier run
    await call("POST", `/driver/offers/${ctx.order.id}/accept`, ctx.driver2.token);
  }
  ctx.winner = winner;
  const loser = winner === ctx.driver ? ctx.driver2 : ctx.driver;
  try {
    await call("POST", `/driver/offers/${ctx.order.id}/accept`, loser.token);
    throw new Error("second accept succeeded");
  } catch (err) {
    assert(err.status === 409, `expected 409, got ${err.status}`);
  }
  return winner.user.name;
});

await step("driver picks up", async () => {
  const { order } = await call("PATCH", `/orders/${ctx.order.id}/status`, ctx.winner.token, { status: "PICKED_UP" });
  assert(order.status === "PICKED_UP", "not picked up");
  assert(!order.deliveryOtp, "driver must not see the OTP");
});

await step("wrong OTP is rejected", async () => {
  try {
    await call("PATCH", `/orders/${ctx.order.id}/status`, ctx.winner.token, { status: "DELIVERED", otp: ctx.order.deliveryOtp === "0000" ? "1111" : "0000" });
  } catch (err) {
    assert(err.status === 400, "expected 400");
    return "rejected";
  }
  throw new Error("wrong OTP accepted");
});

await step("driver delivers with the customer's OTP", async () => {
  const { order } = await call("PATCH", `/orders/${ctx.order.id}/status`, ctx.winner.token, { status: "DELIVERED", otp: ctx.order.deliveryOtp });
  assert(order.status === "DELIVERED" && order.deliveredAt, "not delivered");
  assert(order.isPaid, "COD should be marked paid on delivery");
});

await step("host creates a group cart", async () => {
  const { code } = await call("POST", "/group", ctx.asha.token, { restaurantId: ctx.restaurant.id });
  assert(/^[A-Z0-9]{6}$/.test(code), "bad code");
  ctx.code = code;
  return code;
});

await step("friend joins via the link and both add items", async () => {
  const { group } = await call("GET", `/group/${ctx.code}`, ctx.rahul.token);
  assert(group.members.length === 2, "friend did not join");
  await call("POST", `/group/${ctx.code}/items`, ctx.asha.token, { menuItemId: ctx.menu[0]._id, qty: 1 });
  const { group: g2 } = await call("POST", `/group/${ctx.code}/items`, ctx.rahul.token, { menuItemId: ctx.menu[1]._id, qty: 2 });
  assert(g2.items.length === 2, "expected 2 lines");
  ctx.group = g2;
  return `subtotal ₹${g2.subtotal}`;
});

await step("members cannot edit each other's items", async () => {
  const hostLine = ctx.group.items.find((i) => i.addedBy === ctx.asha.user.id);
  try {
    await call("DELETE", `/group/${ctx.code}/items/${hostLine._id}`, ctx.rahul.token);
  } catch (err) {
    assert(err.status === 403, "expected 403");
    return "blocked";
  }
  throw new Error("friend removed the host's item");
});

await step("host locks and checks out; bill splits per person", async () => {
  await call("POST", `/group/${ctx.code}/lock`, ctx.asha.token);
  const { order } = await call("POST", `/group/${ctx.code}/checkout`, ctx.asha.token, {
    address: "12, 4th Cross, Koramangala",
    lat: 12.9365,
    lng: 77.623,
    paymentMethod: "MOCK_ONLINE",
  });
  assert(order.group, "order not linked to group");
  assert(order.splits.length === 2, "expected 2 splits");
  const sum = order.splits.reduce((s, x) => s + x.amount, 0);
  assert(sum === order.total, `splits ${sum} != total ${order.total}`);
  const friendView = await call("GET", `/orders/${order.id}`, ctx.rahul.token);
  assert(friendView.order.id === order.id, "friend cannot view group order");
  return order.splits.map((s) => `${s.name} ₹${s.amount}`).join(", ");
});

await step('search "spicy veg under 200"', async () => {
  const data = await call("GET", `/search?q=${encodeURIComponent("spicy veg under 200")}&lat=12.9352&lng=77.6245`);
  assert(data.parsed.isVeg === true && data.parsed.maxPrice === 200, "parse wrong");
  assert(data.results.length > 0, "no results");
  assert(data.results.every((r) => r.isVeg && r.price <= 200), "results violate filters");
  return `${data.source}, ${data.results.length} results`;
});

await step("restaurant stats include prep median and ETA accuracy", async () => {
  const s = await call("GET", "/restaurants/mine/stats", ctx.owner.token);
  assert(s.prepMedian > 0 && s.etaAccuracy.samples > 0, "stats missing");
  return `prep ${s.prepMedian} min, accuracy ${s.etaAccuracy.withinPct}%`;
});

console.log(failures ? `\n${failures} step(s) FAILED` : "\nAll steps passed");
process.exit(failures ? 1 : 0);
