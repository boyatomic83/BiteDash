# BiteDash

A three-sided food delivery app (customer, restaurant, delivery partner) built with React, Express, MongoDB and socket.io. The full order lifecycle runs end to end with real-time updates, and three features go beyond a basic clone:

- **👥 Group ordering**: a shared live cart that friends join with a link, with the bill split per person.
- **⏱️ Smart ETA**: delivery estimates computed from each kitchen's real prep-time history, current load and the rider's live GPS.
- **✨ Natural-language search**: type "spicy veg under 200" or "something sweet in 20 min". An LLM parses the query when a key is configured, and a rule-based parser handles it otherwise.

> Screenshots: _add yours here_ (`docs/home.png`, `docs/group.png`, `docs/track.png`)

---

## Quick start

### GitHub Codespaces (zero setup)

1. Open the repo in a Codespace. The devcontainer installs everything.
2. Run:
   ```bash
   npm run dev
   ```
3. Port **5173** opens automatically. That's the whole app: Vite proxies `/api` and `/socket.io` to Express on port 5000, so there's only one port to forward and no CORS setup.

With `MONGO_URI` empty, the server starts an **in-memory MongoDB** and seeds demo data on every boot. No database account needed.

### Local

```bash
npm install
npm --prefix server install
npm --prefix client install
cp .env.example .env      # optional: fill in MONGO_URI and LLM settings
npm run dev               # http://localhost:5173
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Runs the server (`node --watch`) and the Vite client together |
| `npm run seed` | Drops and re-seeds the database at `MONGO_URI` (the in-memory DB seeds itself) |
| `npm run smoke` | API smoke test against a running server: full order lifecycle, group checkout, search |

### Environment (`.env` at the repo root)

| Variable | Notes |
|---|---|
| `PORT` | Express port, default `5000` |
| `JWT_SECRET` | Secret for signing JWTs |
| `MONGO_URI` | Leave empty for in-memory MongoDB. If set and the database has no users yet, it's seeded on first boot. |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | Optional. Any OpenAI-compatible chat completions API (Groq, Gemini's OpenAI endpoint, OpenAI, etc). Without them, search uses the rule parser. |

---

## Demo accounts

All passwords are **`demo1234`**. The login page also has one-tap demo buttons.

| Role | Accounts |
|---|---|
| Customers | `asha@demo.com`, `rahul@demo.com`, `priya@demo.com` |
| Restaurant owners | `owner1@demo.com` (Punjab Tadka), `owner2` (Udupi Express, fast kitchen), `owner3` (Wok This Way), `owner4` (Napoli Slice), `owner5` (Biryani Bhai, slow kitchen), `owner6` (Sugar Rush) |
| Drivers | `driver1@demo.com`, `driver2@demo.com` |

Logins are stored in `sessionStorage`, so **each browser tab can be a different user**. Open three or four tabs and run every role side by side.

The seed adds 6 restaurants around Koramangala, Bengaluru, 8–9 dishes each, and about 80 delivered orders from the last 14 days, so Smart ETA and the stats page are meaningful on first run.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (one tab per role)"]
    C[Customer UI]
    R[Restaurant UI]
    D[Driver UI]
  end
  subgraph Vite["Vite dev server :5173"]
    P["proxy /api + /socket.io"]
  end
  subgraph Server["Express + socket.io :5000"]
    API[REST routes + zod validation]
    SM[Order state machine]
    ETA[Smart ETA service]
    S[Search: LLM parser / rule parser]
    IO[socket.io rooms]
  end
  DB[(MongoDB or in-memory MongoDB)]
  LLM[(OpenAI-compatible API, optional)]

  C & R & D --> P --> API
  C & R & D <-.websocket.-> P <-.-> IO
  API --> SM --> ETA
  API --> S --> LLM
  API --> DB
  IO --> DB
```

**Repo layout**

```
server/src
  index.js               express + socket.io boot, DB connect, auto-seed
  models/                User, Restaurant, MenuItem, Order, GroupCart
  routes/ controllers/   auth, restaurants, menu, orders, group, search, driver
  services/
    orderState.js        allowed transitions and which role may make them
    eta.js               Smart ETA
    assignment.js        driver offers
    search/              vocab, ruleParser, llmParser, runSearch
  socket/index.js        JWT handshake, rooms, driver location relay
  seed/                  demo data
client/src
  pages/customer         Home, Search, Restaurant, Cart, Checkout, Track, Orders, GroupCart
  pages/restaurant       OrdersBoard, MenuManager, Stats
  pages/driver           Available, ActiveDelivery
```

**Order lifecycle**

```mermaid
stateDiagram-v2
  [*] --> PLACED
  PLACED --> ACCEPTED: restaurant
  PLACED --> REJECTED: restaurant
  PLACED --> CANCELLED: customer
  ACCEPTED --> PREPARING: restaurant
  PREPARING --> READY: restaurant
  READY --> PICKED_UP: assigned driver
  PICKED_UP --> DELIVERED: driver + customer OTP
```

One endpoint, `PATCH /api/orders/:id/status`, handles every move. It checks that the transition exists, that the caller has the right role, and that they own the order (customer, restaurant owner or assigned driver). Delivery requires the customer's 4-digit OTP. Every change recomputes the ETA and is pushed over socket.io.

**Real-time rooms**: `user:<id>`, `restaurant:<id>`, `drivers` (online drivers), `order:<id>` and `group:<code>`. Joining an order or group room is permission-checked on the server.

---

## How the standout features work

### 👥 Group ordering

1. On a restaurant page, the customer clicks **Start group order**. The server creates a `GroupCart` with a 6-character code, and the host lands on `/group/:code`.
2. **Copy invite link** shares `<origin>/group/:code`. Friends who aren't logged in are sent to login and then back to the group. Opening the link auto-joins them (max 10 people).
3. Everyone sees the menu and a **live shared cart grouped by person**, each with a subtotal. Members can only change their own items, and every change is broadcast as `group:updated`.
4. The host **locks** the cart (members see "Host is checking out"), then checks out. The server re-prices every line from the menu and creates one order that keeps who added what.
5. **Split rule**: each person pays for their own items plus an equal share of the ₹30 delivery fee, rounded to the rupee. Any rounding remainder goes to the host. Members with no items aren't in the split.
6. `group:ordered` sends **every member** to the tracking page, which shows the split table. All members can track the order live.

Carts expire 2 hours after creation (checked on read).

### ⏱️ Smart ETA

`server/src/services/eta.js` estimates from real data:

| Input | How |
|---|---|
| Prep time | Median of `readyAt − acceptedAt` over the restaurant's last 50 delivered orders (15 min if fewer than 5). Cached for 5 minutes. |
| Kitchen load | +2 min for every order beyond 3 that's currently accepted or preparing |
| Travel | Haversine distance × 1.3 road factor at 20 km/h |
| Buffers | 4 min pickup buffer, 2 min while waiting for the restaurant to accept |

The formula changes with the order's status. While cooking it uses the prep time still remaining; once a driver is assigned it uses their live position (driver → restaurant → customer); after pickup it's driver → customer. The UI shows a range (−10% / +15%), like "Arriving in 24–29 min", and a **"?"** popover explains the breakdown.

The ETA is recomputed on every status change and on driver location updates (throttled to once every 15 s), then pushed as `order:eta`. Each order stores `etaAtPlacement`, and the restaurant **Stats** page reports **ETA accuracy**: the share of the last 50 deliveries that arrived within ±5 minutes of the promise, plus the average error.

The seed gives each kitchen a different prep profile (Sugar Rush ≈ 8 min, Biryani Bhai ≈ 25 min), so the estimates visibly differ.

### ✨ Natural-language search

`GET /api/search?q=...` (rate-limited to 20/min per IP):

1. **Parse** the query into filters: `isVeg`, `minPrice`, `maxPrice`, `cuisines`, `tags`, `keywords`, `maxEtaMin`, `sort`.
   - **LLM parser**: if `LLM_API_KEY` is set, calls `{LLM_BASE_URL}/chat/completions` with plain `fetch`, a schema, both vocab lists and few-shot examples. It times out after 4 s. The output is validated with zod and anything outside the vocab is dropped.
   - **Rule parser** (always available, used as the fallback): price phrases ("under 200", "above 300"), veg/non-veg (including words like chicken, egg, fish), time ("in 20 min", "fast"), sort words ("cheap", "best"), vocab terms and synonyms ("hot" → spicy, "pizza" → italian, "dosa" → south indian). Leftover meaningful words become dish keywords.
   - Parses are cached per normalized query (200 entries).
2. **Run** it: nearby open restaurants (8 km), filtered by cuisine, then menu items by price/veg/tags/keywords. If nothing matches, it retries without tags, then without keywords, and reports what it relaxed. Each result gets its restaurant's live ETA. `maxEtaMin` and `sort` apply last, up to 40 results.
3. **UI**: removable **filter chips** ("Veg ×", "Under ₹200 ×", "Spicy ×"). Removing one re-runs the search with explicit filters (`?filters=<json>`, which skips parsing). A badge shows **"Understood by AI"** or **"Keyword match"**.

---

## 3-minute demo script

Open four tabs at the app URL and log in with the one-tap buttons:

| Tab | Login |
|---|---|
| 1 | `asha` (customer, host) |
| 2 | `rahul` (customer, friend) |
| 3 | `owner4` (Napoli Slice) |
| 4 | `driver1` |

**1. Natural-language search (~40 s)**: In tab 1, type `spicy veg under 200`. Point out the "Understood by AI" / "Keyword match" badge and the chips. Remove **Spicy ×** and watch the results widen. Try `something sweet in 20 min`.

**2. Smart ETA (~30 s)**: Back on Home, compare cards. Sugar Rush shows a much shorter range than Biryani Bhai. Click **?** on a card to show prep median, kitchen load and travel.

**3. Group ordering (~60 s)**: Tab 1 opens Napoli Slice → **Start group order** → **Copy invite link**. Paste it in tab 2: Rahul joins and a toast appears for Asha. Both add dishes and the shared cart updates live per person. Asha clicks **Lock cart & check out** (Rahul sees the lock banner), then **Place group order**. Both tabs jump to tracking with the **bill split**.

**4. Live order flow (~50 s)**: Tab 3 hears a ding and shows a new card with a **Group** badge. Click Accept → Start preparing → Mark ready, and the customer tabs update with no refresh while the ETA changes. In tab 4, **Go online**, accept the offer, and turn on **Simulate drive**. The 🛵 marker moves on the customers' maps and the ETA counts down. Click **Picked up**, simulate again, then enter the OTP from Asha's tab to **deliver**.

Finish on tab 3 → **Stats** for prep median and ETA accuracy.

---

## Tech stack

React 18, Vite, React Router, Tailwind CSS v4, TanStack Query, axios, socket.io-client, react-leaflet (key-free Esri street tiles, OpenStreetMap fallback), react-hot-toast · Express, Mongoose, socket.io, jsonwebtoken, bcryptjs, zod, express-rate-limit, nanoid, morgan · MongoDB / mongodb-memory-server.

Payments are mocked: "Cash on delivery" or "Pay online (mock)", which marks the order paid.
