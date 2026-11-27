# BiteDash — Spec

A 3-sided food delivery app (customer, restaurant, delivery partner) built with React + Express + MongoDB. It has three standout features: **group ordering**, **smart ETA**, and **natural-language search**.

This spec is written for an AI coding agent. Build it **phase by phase** (section 14), verify each phase, commit, and move on. Prefer simple, working code over clever code.

---

## 1. Goals and non-goals

**Goals**
- Full order lifecycle working end to end across 3 roles, with real-time updates
- Group ordering with a shared live cart and a per-person bill split
- Smart ETA computed from real historical data and live driver location
- Natural-language search ("spicy veg under 200") with an LLM and a rule-based fallback
- Runs in **GitHub Codespaces** with zero local setup, including without a database account
- Demo-ready: seeded data, demo accounts, a driver movement simulator

**Non-goals (do NOT build — they cost time)**
- No real payment gateway. Offer "Cash on delivery" and "Pay online (mock)", which just marks the order paid.
- No TypeScript, no Redis, no job queues, no microservices, no Docker requirement
- No refresh tokens. A single JWT (7 days) is enough.
- No big test suite. One API smoke script (section 13) is enough.
- No email or SMS. In-app toasts only.
- No admin panel

---

## 2. Tech stack (fixed — don't substitute)

| Layer | Choice |
|---|---|
| Runtime | Node 22+, JavaScript (ES modules, `"type": "module"`) |
| Frontend | React 18+ with Vite, React Router, Tailwind CSS (v4 via `@tailwindcss/vite`), axios, @tanstack/react-query, socket.io-client, react-leaflet + leaflet (OpenStreetMap tiles, no key), react-hot-toast |
| Backend | Express, Mongoose, socket.io, jsonwebtoken, **bcryptjs** (pure JS, no native build), zod, express-rate-limit, nanoid, morgan, cors, dotenv |
| Database | MongoDB. If `MONGO_URI` is empty, start **mongodb-memory-server** automatically and auto-seed it on boot. |
| LLM | Any **OpenAI-compatible** chat completions endpoint called with plain `fetch` (no SDK). Configured by env. Optional. |
| Dev tooling | `concurrently` at the root to run client and server together |

---

## 3. Repo structure

```
/
├── package.json              # root: "dev" runs client+server via concurrently; "seed"; "smoke"
├── .devcontainer/devcontainer.json
├── .claude/settings.json     # attribution off (see section 15)
├── .env.example
├── README.md
├── server/
│   ├── package.json
│   └── src/
│       ├── index.js           # express + socket.io bootstrap, DB connect (memory fallback)
│       ├── config/db.js
│       ├── models/            # User, Restaurant, MenuItem, Order, GroupCart
│       ├── routes/            # auth, restaurants, menu, orders, group, search, driver
│       ├── controllers/
│       ├── middleware/        # auth.js, allow.js, validate.js (zod), errorHandler.js
│       ├── services/
│       │   ├── orderState.js  # state machine
│       │   ├── eta.js         # smart ETA
│       │   ├── search/        # llmParser.js, ruleParser.js, vocab.js, runSearch.js
│       │   └── assignment.js  # driver assignment
│       ├── socket/index.js    # auth handshake, rooms, events
│       ├── utils/geo.js       # haversine
│       └── seed/seed.js
└── client/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx, App.jsx
        ├── api/client.js      # axios instance, attaches token
        ├── context/           # AuthContext, CartContext, SocketContext
        ├── components/        # Navbar, ProtectedRoute, OrderStatusBar, EtaBadge, LiveMap, FilterChips, ...
        └── pages/
            ├── auth/          # Login, Register
            ├── customer/      # Home, Search, Restaurant, Cart, Checkout, Track, Orders, GroupCart
            ├── restaurant/    # OrdersBoard, MenuManager, Stats
            └── driver/        # Available, ActiveDelivery
```

---

## 4. Environment variables (`.env.example`)

```
PORT=5000
JWT_SECRET=change-me
MONGO_URI=                     # empty = in-memory MongoDB, auto-seeded on every boot

# Optional: natural-language search via any OpenAI-compatible API.
# If LLM_API_KEY is empty, search uses the rule-based parser only.
LLM_API_KEY=
LLM_BASE_URL=                  # e.g. https://api.groq.com/openai/v1  or  https://generativelanguage.googleapis.com/v1beta/openai
LLM_MODEL=                     # a model name your provider offers
```

The server loads `.env` from the repo root.

---

## 5. Data models

**User**
- `name`, `email` (unique), `passwordHash`
- `role`: `"customer" | "restaurant" | "driver"`
- `location`: GeoJSON Point (drivers: last known; customers: default address)
- `address`: string (customers)
- `isOnline`: boolean (drivers)

**Restaurant**
- `owner` → User, `name`, `cuisine` (string, from vocab), `address`, `image` (URL or placeholder)
- `location`: GeoJSON Point, **2dsphere index**
- `isOpen`: boolean
- `ratingAvg`: number (seeded)

**MenuItem**
- `restaurant` → Restaurant, `name`, `description`, `price` (₹, integer), `image`
- `isVeg`: boolean
- `tags`: string[] from a fixed vocab (section 10.3)
- `isAvailable`: boolean
- Text index on `name` + `description`

**Order**
- `customer` → User, `restaurant` → Restaurant, `driver` → User | null
- `items`: `[{ menuItem, name, price, qty, addedBy (User) }]`. **Copy** name and price at order time.
- `subtotal`, `deliveryFee` (flat ₹30), `total`
- `status`: see section 7
- `paymentMethod`: `"COD" | "MOCK_ONLINE"`, `isPaid`
- `deliveryAddress`, `deliveryLocation` (GeoJSON Point)
- Timestamps per status: `placedAt`, `acceptedAt`, `preparingAt`, `readyAt`, `pickedUpAt`, `deliveredAt`, `cancelledAt`
- `eta`: `{ minutes, low, high, updatedAt }` (latest)
- `etaAtPlacement`: minutes (for the accuracy stat)
- `group` → GroupCart | null
- `splits`: `[{ user, name, amount }]` (group orders only)
- `deliveryOtp`: 4-digit string, shown to the customer only

**GroupCart**
- `code`: 6-char nanoid (unique), `host` → User, `restaurant` → Restaurant
- `members`: `[{ user, name, joinedAt }]`, max 10
- `items`: `[{ _id, menuItem, name, price, qty, addedBy, addedByName }]`
- `status`: `"OPEN" | "LOCKED" | "ORDERED" | "CANCELLED"`
- `order` → Order | null
- `expiresAt`: 2 hours after creation

---

## 6. Auth and roles

- `POST /api/auth/register` `{ name, email, password, role }`. For a restaurant role, also create a Restaurant (name, cuisine, address, lat, lng).
- `POST /api/auth/login` → `{ token, user }`. JWT payload: `{ id, role, name }`.
- `GET /api/auth/me`
- Middleware: `auth` (verifies the Bearer token) and `allow(...roles)`.
- **The client stores the token in `sessionStorage`, not localStorage**, so each browser tab can be logged in as a different role. This is essential for demoing 3 roles at once.
- React `ProtectedRoute` checks the role. After login, redirect by role: `/` (customer), `/restaurant`, `/driver`.

---

## 7. Order state machine

```
PLACED → ACCEPTED → PREPARING → READY → PICKED_UP → DELIVERED
PLACED → REJECTED          (restaurant)
PLACED → CANCELLED         (customer, only while PLACED)
```

`server/src/services/orderState.js`:

```js
export const transitions = {
  PLACED:    { ACCEPTED: "restaurant", REJECTED: "restaurant", CANCELLED: "customer" },
  ACCEPTED:  { PREPARING: "restaurant" },
  PREPARING: { READY: "restaurant" },
  READY:     { PICKED_UP: "driver" },
  PICKED_UP: { DELIVERED: "driver" },
};
```

- **One endpoint** handles all changes: `PATCH /api/orders/:id/status { status, otp? }`
- Checks: the transition exists, the role matches, and the user owns this order as its customer, its restaurant's owner, or its assigned driver.
- `READY → PICKED_UP` requires `order.driver === req.user.id`
- `PICKED_UP → DELIVERED` requires `otp === order.deliveryOtp`
- On success: set the matching timestamp, recompute the ETA (section 10.2), save, and emit socket events (section 9).
- When the status becomes `READY`, call `assignment.offerToDrivers(order)`.

---

## 8. REST API

All routes are under `/api`. Responses are JSON. Validate bodies with zod. Errors use the shape `{ message }`.

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | /auth/register, /auth/login | public | auth |
| GET | /auth/me | any | current user |
| GET | /restaurants?lat&lng&radiusKm=8 | public | nearby open restaurants (`$near`), each with `etaMinutes` (section 10.2) |
| GET | /restaurants/:id | public | restaurant + available menu |
| GET | /restaurants/mine | restaurant | owner's restaurant |
| PATCH | /restaurants/mine | restaurant | toggle isOpen, edit details |
| GET | /restaurants/mine/stats | restaurant | today's orders/revenue, best sellers, avg prep time, ETA accuracy |
| POST/PATCH/DELETE | /menu, /menu/:id | restaurant | manage own menu items |
| POST | /orders | customer | place a solo order `{ restaurantId, items:[{menuItemId, qty}], address, lat, lng, paymentMethod }`. Server prices the items itself — never trust client prices. |
| GET | /orders/mine | any | customer: own + group orders they're in; restaurant: its orders; driver: assigned orders |
| GET | /orders/:id | participant | single order (OTP included only for the customer) |
| PATCH | /orders/:id/status | per section 7 | move the state |
| POST | /driver/online | driver | `{ isOnline, lat, lng }` |
| GET | /driver/offers | driver | READY orders with no driver within 6 km |
| POST | /driver/offers/:orderId/accept | driver | **atomic** claim (section 10.4) |
| POST | /group | customer | create a group cart `{ restaurantId }` → `{ code }` |
| GET | /group/:code | customer | view (auto-joins if OPEN and fewer than 10 members) |
| POST | /group/:code/items | member | add `{ menuItemId, qty }` |
| PATCH/DELETE | /group/:code/items/:itemId | member | change or remove **own** items only |
| POST | /group/:code/lock, /unlock | host | freeze or unfreeze the cart |
| POST | /group/:code/checkout | host | `{ address, lat, lng, paymentMethod }` → creates the Order |
| DELETE | /group/:code/members/me | member | leave (removes their items) |
| GET | /search?q=&lat=&lng= | public | natural-language search (section 10.3) |

---

## 9. Real-time (socket.io)

- Clients connect with `auth: { token }`. The server verifies the JWT in the handshake middleware and auto-joins `user:<id>`. Restaurant owners also join `restaurant:<restaurantId>`, and online drivers join `drivers`.
- Client emits `join` / `leave` with a room name. The server checks permission before joining `order:<id>` (must be a participant) or `group:<code>` (must be a member).

| Event (server → client) | Room | Payload |
|---|---|---|
| `order:new` | `restaurant:<id>` | order |
| `order:updated` | `order:<id>` and `restaurant:<id>` | order |
| `order:eta` | `order:<id>` | `{ minutes, low, high }` |
| `driver:location` | `order:<id>` | `{ lat, lng }` |
| `offer:new` / `offer:taken` | `drivers` | `{ orderId, restaurant, distanceKm, fee }` / `{ orderId }` |
| `group:updated` | `group:<code>` | full group cart |
| `group:ordered` | `group:<code>` | `{ orderId }`. All members navigate to the tracking page. |

| Event (client → server) | Who | Payload |
|---|---|---|
| `driver:location` | assigned driver | `{ orderId, lat, lng }`. The server forwards it to `order:<id>`, saves it on the User at most every 10 s, and recomputes the ETA at most every 15 s. |

Use the `io` instance from controllers via a small `getIO()` helper.

---

## 10. Feature details

### 10.1 Group ordering

**Flow**
1. On a restaurant page, the customer clicks **"Start group order"**. `POST /group` creates the cart, and the host navigates to `/group/:code`.
2. The page shows a **copy-link** button for `<origin>/group/:code`.
3. Friends open the link and log in (redirect back after login). `GET /group/:code` auto-joins them.
4. Everyone sees the restaurant menu on the left and a **live shared cart** on the right, grouped by person ("Rahul — ₹340") with each person's subtotal.
5. Members can only edit or remove their own items. Every change emits `group:updated` to the room.
6. The host clicks **Lock**. Members can no longer edit, and the UI shows a "Host is checking out" banner. The host can unlock.
7. The host checks out. The server creates one Order (`group` set, items keep `addedBy`), computes `splits`, and sets the cart to `ORDERED`. It emits `group:ordered`, and **every member is redirected to the tracking page**.

**Split rule:** each member pays their own items plus an equal share of the delivery fee, rounded to the rupee. Any rounding remainder goes to the host. The tracking page shows the split table.

**Rules:** one restaurant per cart; an empty cart can't check out; a member with no items is excluded from the split; carts expire after 2 hours (check on read); and all group order participants can view the order and receive its socket events.

### 10.2 Smart ETA

`server/src/services/eta.js` exports `estimateForRestaurant(restaurant, customerPoint)` and `estimateForOrder(order)`.

**Inputs**
- `prepMedian`: the median of `(readyAt − acceptedAt)` in minutes over this restaurant's last 50 DELIVERED orders. If there are fewer than 5 such orders, use 15. Cache per restaurant for 5 minutes in memory.
- `loadPenalty`: count of the restaurant's orders currently in ACCEPTED/PREPARING. Add `2 × max(0, count − 3)` minutes.
- `travel(a, b)`: haversine km × 1.3 (road factor) ÷ 20 km/h × 60 → minutes
- `PICKUP_BUFFER` = 4 min, `ACCEPT_WAIT` = 2 min

**By status**
| Status | ETA minutes |
|---|---|
| (browse, no order) | prepMedian + loadPenalty + PICKUP_BUFFER + travel(restaurant, customer) |
| PLACED | ACCEPT_WAIT + same as above |
| ACCEPTED / PREPARING | max(prepMedian − minutesSince(acceptedAt), 2) + loadPenalty + PICKUP_BUFFER + travel(restaurant, customer) |
| READY | (driver assigned ? travel(driver, restaurant) : 5) + travel(restaurant, customer) |
| PICKED_UP | travel(driver's current location, customer), minimum 1 |
| DELIVERED | 0 |

- Display a range: `low = round(minutes × 0.9)`, `high = round(minutes × 1.15)`. The UI shows "Arriving in 24–29 min".
- Recompute on every status change and on driver location updates (throttled), then emit `order:eta`.
- Save `etaAtPlacement` when the order is created.
- **ETA accuracy stat** (restaurant Stats page): over the last 50 delivered orders, the % where the actual time (deliveredAt − placedAt) was within ±5 min of `etaAtPlacement`, plus the average error in minutes.
- Restaurant cards on Home show the browse ETA.
- Include a short "How is this calculated?" tooltip in the UI, so it's demo-able.

### 10.3 Natural-language search

**Endpoint:** `GET /api/search?q=...&lat=&lng=`. Rate limit 20/min per IP.

**Step 1: Parse the query into filters.** Use this zod-validated shape:
```js
{
  isVeg: boolean | null,
  maxPrice: number | null,
  minPrice: number | null,
  cuisines: string[],      // only from CUISINES vocab
  tags: string[],          // only from TAGS vocab
  keywords: string[],      // dish words, e.g. ["biryani"]
  maxEtaMin: number | null,
  sort: "price_asc" | "price_desc" | "rating" | "eta" | null
}
```

`vocab.js`:
- `CUISINES = ["north indian","south indian","chinese","italian","biryani","street food","desserts","healthy","fast food","cafe"]`
- `TAGS = ["spicy","mild","sweet","cheesy","fried","healthy","high protein","light","comfort","quick bite","sharing","breakfast"]`

**LLM parser** (`llmParser.js`). Used if `LLM_API_KEY` is set.
- `POST {LLM_BASE_URL}/chat/completions` with `model`, `temperature: 0`, and a system prompt that gives the schema and both vocab lists, says "Output ONLY JSON", and includes 3 few-shot examples. Request `response_format: { type: "json_object" }`, but tolerate providers that ignore it: extract the first `{...}` block before parsing.
- Timeout after 4 s (AbortController). On any failure (timeout, bad JSON, zod failure), fall back to the rule parser.
- Drop any cuisine or tag not in the vocab.

**Rule parser** (`ruleParser.js`). Always available.
- `under|below|less than|within|<` + number → `maxPrice`; `above|over|more than` + number → `minPrice`
- "veg" or "vegetarian" (but not "non veg"/"non-veg") → `isVeg: true`; "non veg", "chicken", "mutton", "fish", "egg" → `isVeg: false`
- `in N min` / `fast` / `quick` → `maxEtaMin` (N, or 30)
- "cheap" / "budget" → `sort: price_asc`; "best" / "top rated" → `sort: rating`
- Vocab words and simple synonyms (`"hot" → spicy`, `"dessert" → desserts`, `"pizza"/"pasta" → italian`, `"noodles" → chinese`, `"dosa"/"idli" → south indian`)
- Leftover meaningful words (after removing stopwords) → `keywords`

**Step 2: Run the query** (`runSearch.js`)
- Find nearby open restaurants (8 km). If the query has `cuisines`, filter restaurants by cuisine.
- Query MenuItem where `restaurant ∈ those`, `isAvailable`, and the price/isVeg/tags filters apply (`tags: { $in }`). For keywords, use a case-insensitive regex on name/description.
- If the result is empty, retry once dropping `tags`, then dropping `keywords`. Report which filters were relaxed.
- Attach each item's restaurant name and browse ETA. Apply `maxEtaMin` and `sort`. Return at most 40 items.
- Cache the parse result per normalized query string in an in-memory Map (max 200 entries).

**Response**
```js
{ query, parsed, source: "llm" | "rules", relaxed: ["tags"], results: [...] }
```

**UI:** a big search bar on Home with rotating placeholder examples ("spicy veg under 200", "something sweet in 20 min", "cheap biryani"). The results page shows **removable filter chips** built from `parsed` ("Veg ×", "Under ₹200 ×", "Spicy ×"). Removing a chip re-runs the search with explicit filters (`/api/search?filters=<json>` skips parsing). Show a small "Understood by AI" or "Keyword match" label based on `source`.

### 10.4 Driver assignment and live location

- A driver goes online with the browser's location (or the demo default location if denied).
- When an order becomes READY, emit `offer:new` to `drivers`. `GET /driver/offers` also lists them, so polling works as a backup.
- Accept is atomic:
  ```js
  Order.findOneAndUpdate({ _id, status: "READY", driver: null }, { driver: me }, { new: true })
  ```
  `null` → 409 "Already taken". On success, emit `offer:taken` to `drivers` and `order:updated` to the order room.
- **Active delivery page:** restaurant → customer on a Leaflet map, a "Picked up" button, then an OTP input + "Delivered" button.
- Location: `navigator.geolocation.watchPosition` emits `driver:location` every ~3 s.
- **"Simulate drive" toggle** (needed for demos): moves the driver from their current point to the target (restaurant before pickup, customer after) in ~20 steps, 2 s apart, emitting `driver:location` each step.
- **Customer tracking page:** status bar (6 steps), ETA badge, map with restaurant/customer/driver markers (the driver marker moves live), the OTP shown once the order is PICKED_UP, and the split table for group orders.

---

## 11. Frontend pages

**Customer**
- **Home:** search bar, a "Your location" line (browser geolocation → fallback to the demo location in Bengaluru), and restaurant cards (image, cuisine, rating, ETA range, open/closed)
- **Search:** filter chips + item results (item, price, veg dot, restaurant, ETA, add-to-cart)
- **Restaurant:** menu with veg/non-veg markers + add to cart + "Start group order"
- **Cart / Checkout:** solo cart (CartContext persisted to sessionStorage; one restaurant only — warn and replace if adding from another), address, payment method
- **GroupCart** `/group/:code`: section 10.1
- **Track** `/orders/:id`: section 10.4
- **Orders:** history with status pills

**Restaurant** (`/restaurant`)
- **OrdersBoard:** kanban columns New / Preparing / Ready / Out for delivery. Action buttons move the status. A new order plays a short beep (Web Audio API, no asset file) and shows a toast. Show a group badge on group orders.
- **MenuManager:** table with add/edit/toggle availability, including isVeg and tags (multi-select from vocab)
- **Stats:** today's orders and revenue, top 5 items, median prep time, ETA accuracy %, open/close toggle

**Driver** (`/driver`)
- **Available:** online toggle, offers list (live), accept button
- **ActiveDelivery:** section 10.4

**UI style:** clean and mobile-first with Tailwind, an orange accent, and card layouts. Use loading skeletons or spinners, empty states, and toasts for errors. Don't spend long on visuals.

---

## 12. Seed data (`npm run seed`; runs automatically on boot when using in-memory DB)

Center the data near Koramangala, Bengaluru (lat 12.9352, lng 77.6245).

- **6 restaurants**, 0.5–5 km from the center, across different cuisines from the vocab. Each has **8–10 menu items** with realistic ₹ prices (60–450), a mix of veg/non-veg, and 1–3 tags each. Use placeholder images from `https://placehold.co/400x300?text=<Dish>`, or no image with a colored initial tile.
- **Demo accounts** (password `demo1234` for all):
  - Customers: `asha@demo.com`, `rahul@demo.com`, `priya@demo.com` (addresses near the center)
  - Restaurant owners: `owner1@demo.com` … `owner6@demo.com`
  - Drivers: `driver1@demo.com`, `driver2@demo.com`
- **~80 historical DELIVERED orders** spread over the last 14 days, with per-restaurant varied prep times (e.g. one restaurant fast at ~10 min, one slow at ~25 min) and realistic timestamps, plus `etaAtPlacement` values. This is what makes the Smart ETA and Stats pages meaningful on first run.
- Seeding is idempotent: drop and re-create.

Print the demo accounts table to the console after seeding.

---

## 13. Codespaces setup and scripts

**`.devcontainer/devcontainer.json`**
- Image: `mcr.microsoft.com/devcontainers/javascript-node:22`
- `postCreateCommand`: `npm install && npm --prefix server install && npm --prefix client install`
- `forwardPorts`: `[5173]`, with `portsAttributes` 5173 labelled "BiteDash" and `onAutoForward: openBrowser`

**Single-origin setup (important in Codespaces):** the browser only ever talks to Vite on port 5173. Vite proxies the API and sockets to Express on 5000, so there are no CORS issues and no second port to forward.

`client/vite.config.js`:
```js
server: {
  host: true,
  port: 5173,
  allowedHosts: [".app.github.dev", "localhost"],  // Vite blocks unknown hosts otherwise
  proxy: {
    "/api": "http://localhost:5000",
    "/socket.io": { target: "http://localhost:5000", ws: true },
  },
}
```
- The axios baseURL is `/api`. socket.io-client connects with `io({ auth: { token } })` (same origin).
- If HMR fails in Codespaces, add `hmr: { clientPort: 443 }`.

**Root scripts**
- `npm run dev`: concurrently runs server (`node --watch src/index.js`) and client (`vite`)
- `npm run seed`: seeds the DB at `MONGO_URI`
- `npm run smoke`: `server/scripts/smoke.js` runs against a running server. It logs in as the demo customer/owner/driver and goes through: place order → accept → preparing → ready → driver accepts → picked up → delivered (with OTP). It also creates a group cart, has 2 users add items, and checks out. Finally it calls search with "spicy veg under 200". It prints PASS/FAIL per step and exits non-zero on failure.

---

## 14. Build phases

Do these in order. After each phase: run the app, verify the check, then commit (section 15). Don't stop between phases to ask for approval.

| Phase | Build | Check |
|---|---|---|
| 0. Scaffold | Repo structure, devcontainer, root scripts, Vite proxy config, Express + socket.io boot, in-memory DB fallback, `.env.example`, `.claude/settings.json`, `.gitignore` (node_modules, .env, dist) | `npm run dev` serves the React page on 5173 and `GET /api/health` works through the proxy |
| 1. Data + auth | Models, seed script (full section 12 data), register/login/me, role middleware, sessionStorage auth, ProtectedRoute, role redirects, Navbar | Log in as each demo role in 3 tabs and land on 3 different dashboards |
| 2. Browse + cart | Nearby restaurants (geo), restaurant page, solo cart, checkout (COD/mock) → creates PLACED order, menu manager | Customer places an order; it appears in the DB with copied prices |
| 3. Order flow + realtime | State machine, status endpoint, OrdersBoard with live `order:new` + beep, Track page status bar with live updates, OTP | Order moves PLACED → READY with the customer tab updating live and no refresh |
| 4. Drivers + maps | Online toggle, offers, atomic accept, ActiveDelivery, live location + simulate drive, Leaflet maps on Track and ActiveDelivery | Full flow to DELIVERED; the driver marker moves on the customer's map |
| 5. Smart ETA | eta.js, browse ETA on cards, live `order:eta`, etaAtPlacement, Stats page with prep median + ETA accuracy | ETA range changes as status changes and as the simulated driver moves |
| 6. Group ordering | GroupCart model/routes/sockets, GroupCart page, lock/checkout, splits, redirect all members | Two customer tabs build one cart live, the host checks out, both land on Track with the split table |
| 7. NL search | vocab, rule parser, LLM parser with fallback, runSearch with relaxation, Search page with chips | "spicy veg under 200" returns sensible results with the key unset (rules) and with it set (llm) |
| 8. Polish + docs | Empty/loading/error states, smoke script, README (features, screenshots placeholder, architecture diagram in Mermaid, demo accounts, how to run in Codespaces, how Smart ETA/search/group ordering work) | `npm run smoke` passes on a fresh boot |

---

## 15. Git rules

- **No AI attribution anywhere.** No `Co-Authored-By` trailers, no "Generated with" lines, and no mention of Claude or AI in commit messages, PR text, code comments or the README.
- `.claude/settings.json` at the repo root must contain:
  ```json
  { "attribution": { "commit": "", "pr": "" } }
  ```
- Commits use the repo's existing git user (Codespaces sets this to the GitHub account owner). Don't change `git config user.*`.
- One commit per phase minimum, with conventional messages, e.g. `feat: order state machine and live order board`.
- Never commit `.env`.

---

## 16. Definition of done

- Fresh Codespace → `npm run dev` → the app works with seeded data and no other setup
- All 8 phase checks pass, and `npm run smoke` passes
- The three standout features are demo-able in under 3 minutes using 3–4 browser tabs
- The README explains how to run it and how each standout feature works