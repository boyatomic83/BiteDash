# BiteDash: The Technical Guide

This guide explains the whole project in plain language: what it is, how every part works, why we picked each tool, the problems we hit while building it and how we solved them, the trade-offs we accepted, and the DevOps ideas behind running it.

Read it top to bottom the first time. After that, use the table of contents to jump around.

---

## Table of contents

1. [What BiteDash is](#1-what-bitedash-is)
2. [The big picture: how the pieces fit](#2-the-big-picture-how-the-pieces-fit)
3. [The tech stack: what, why, and what else we could use](#3-the-tech-stack-what-why-and-what-else-we-could-use)
4. [What happens when you run `npm run dev`](#4-what-happens-when-you-run-npm-run-dev)
5. [The data model](#5-the-data-model)
6. [Authentication and roles](#6-authentication-and-roles)
7. [The life of an order, step by step](#7-the-life-of-an-order-step-by-step)
8. [Real-time updates with socket.io](#8-real-time-updates-with-socketio)
9. [Feature deep dive: group ordering](#9-feature-deep-dive-group-ordering)
10. [Feature deep dive: Smart ETA](#10-feature-deep-dive-smart-eta)
11. [Feature deep dive: natural-language search](#11-feature-deep-dive-natural-language-search)
12. [Drivers, maps and live location](#12-drivers-maps-and-live-location)
13. [The frontend: how the UI is organised](#13-the-frontend-how-the-ui-is-organised)
14. [Problems we faced and how we solved them](#14-problems-we-faced-and-how-we-solved-them)
15. [Security: what we protect and how](#15-security-what-we-protect-and-how)
16. [How we built and verified it](#16-how-we-built-and-verified-it)
17. [DevOps explained simply](#17-devops-explained-simply)
18. [Taking it to production](#18-taking-it-to-production)
19. [Trade-offs and known limitations](#19-trade-offs-and-known-limitations)
20. [Glossary](#20-glossary)

---

## 1. What BiteDash is

BiteDash is a **food delivery app with three kinds of users**:

| Role | What they do |
|---|---|
| **Customer** | Browses restaurants, searches for food, orders alone or with friends, tracks the delivery live |
| **Restaurant owner** | Sees incoming orders on a live board, accepts and cooks them, manages the menu, views stats |
| **Delivery driver** | Goes online, accepts delivery requests, drives to the restaurant and then to the customer, confirms delivery with an OTP |

Beyond the basic order flow, it has three standout features:

1. **Group ordering**: one shared cart that friends join with a link. Everyone adds their own food, and the bill splits itself.
2. **Smart ETA**: the "arriving in 24–29 min" estimate is computed from each kitchen's *real* past prep times, how busy it is right now, and where the driver actually is.
3. **Natural-language search**: you type "spicy veg under 200" and the app understands it as filters (veg, max ₹200, spicy tag).

The goal was a **demo-ready** app: it runs in GitHub Codespaces with zero setup, comes with realistic seeded data, and lets you show all three roles at once in different browser tabs.

---

## 2. The big picture: how the pieces fit

```mermaid
flowchart LR
  subgraph Browser["Your browser (one tab per role)"]
    UI[React app]
  end
  subgraph Vite["Vite dev server : 5173"]
    STATIC[serves the React code]
    PROXY["proxy: /api and /socket.io"]
  end
  subgraph Server["Node.js server : 5000"]
    EX[Express REST API]
    IO[socket.io real-time]
    SVC["services: state machine, ETA, search, assignment"]
  end
  DB[(MongoDB)]
  LLM[(LLM API, optional)]

  UI -- page + JS --> STATIC
  UI -- HTTP /api --> PROXY --> EX
  UI <-. WebSocket .-> PROXY <-.-> IO
  EX --> SVC --> DB
  IO --> DB
  SVC -. search parsing .-> LLM
```

There are three layers:

- **Frontend (client)**: a React app that runs in the browser. It draws the screens and talks to the server.
- **Backend (server)**: a Node.js program built with Express (for normal requests) and socket.io (for live, pushed updates). It holds all the rules: who can do what, prices, the order state machine, ETA maths, and search.
- **Database**: MongoDB stores users, restaurants, menu items, orders and group carts.

**Two kinds of communication** happen between browser and server:

| Kind | Analogy | Used for |
|---|---|---|
| **HTTP request/response** (REST API) | Sending a letter and waiting for a reply | "Place this order", "give me the menu", "accept this delivery" |
| **WebSocket** (socket.io) | An open phone line both sides can talk on | "A new order just arrived", "the driver moved", "your friend added a pizza" |

The rule of thumb: **the browser *asks* using HTTP; the server *tells* using WebSockets.**

---

## 3. The tech stack: what, why, and what else we could use

### 3.1 Runtime and language

| Choice | Why we chose it | Alternatives | Trade-off |
|---|---|---|---|
| **Node.js 22** | One language (JavaScript) for frontend and backend, great at handling many open connections (needed for WebSockets) | Python (FastAPI/Django), Go, Java (Spring) | Node is single-threaded, so heavy CPU work would block it. Our work is mostly waiting on the database and network, which Node handles well. |
| **JavaScript (ES modules)**, no TypeScript | Faster to write for a time-boxed build, no compile step | TypeScript | We lose compile-time type checking. We compensate with **zod** validation at the API boundary, where bad data actually enters. |

### 3.2 Frontend

| Choice | What it does | Why | Alternatives |
|---|---|---|---|
| **React 18** | Builds the UI out of components | Huge ecosystem, everyone knows it | Vue, Svelte, Angular, SolidJS |
| **Vite** | Dev server and bundler | Instant start, fast hot reload, and a built-in **proxy** (key for Codespaces, see §14) | Webpack, Create React App (deprecated), Next.js |
| **React Router** | Maps URLs to pages (`/orders/:id` → Track page) | Standard for single-page React apps | TanStack Router, Next.js file routing |
| **Tailwind CSS v4** | Styling with small utility classes in the markup | Very fast to build a consistent, good-looking UI without writing CSS files | Plain CSS, CSS Modules, styled-components, MUI/Chakra component libraries |
| **TanStack Query** | Fetches, caches and refetches server data | Gives loading/error states, caching and background refetch for free. We also write socket updates straight into its cache. | SWR, Redux Toolkit Query, plain `useEffect` + `fetch` |
| **axios** | HTTP client | Interceptors let us attach the login token to every request in one place | `fetch` |
| **socket.io-client** | WebSocket client | Pairs with the socket.io server, auto-reconnects | Native WebSocket, Pusher, Ably |
| **react-leaflet + Leaflet** | Maps | Free, **key-free** map tiles (Esri street map, OpenStreetMap as fallback) | Google Maps, Mapbox (both need keys and billing) |
| **react-hot-toast** | Little pop-up notifications | Tiny and pretty | react-toastify, sonner |

**Why not Next.js?** Next.js adds server-side rendering, which matters for SEO and first-load speed on public sites. Our app sits behind a login and is highly interactive, so a plain single-page app (SPA) is simpler and enough.

### 3.3 Backend

| Choice | What it does | Why | Alternatives |
|---|---|---|---|
| **Express** | Web framework: routes, middleware | The most widely known Node framework, simple | Fastify (faster), NestJS (more structure), Koa, Hono |
| **socket.io** | Real-time messaging with **rooms** | Rooms map perfectly to our needs (`order:123`, `group:ABC123`). Handles reconnects and fallbacks. | Native `ws`, Server-Sent Events (one-way only), hosted services (Pusher, Ably) |
| **Mongoose** | Talks to MongoDB using schemas/models | Adds structure and validation on top of MongoDB | Native MongoDB driver, Prisma |
| **jsonwebtoken (JWT)** | Login tokens | Stateless: the server doesn't need a session store | Server-side sessions with cookies, OAuth providers, Auth0/Clerk |
| **bcryptjs** | Password hashing | Pure JavaScript, so **no native compilation** (which often breaks in containers) | `bcrypt` (native, faster), argon2 |
| **zod** | Validates request bodies | Clear schemas, readable errors, and we reuse it to validate LLM output | Joi, Yup, express-validator |
| **express-rate-limit** | Limits requests per minute | Protects login and search (search can cost LLM money) | A gateway or proxy (nginx, Cloudflare) |
| **nanoid** | Short random IDs | Group cart codes like `EMRCK7` | uuid (too long to share), crypto |
| **morgan** | Logs each HTTP request | One line per request, easy debugging | pino, winston |
| **dotenv** | Loads `.env` into `process.env` | The standard way to load config | Node's built-in `--env-file` flag |

### 3.4 Database

| Choice | Why | Alternatives | Trade-off |
|---|---|---|---|
| **MongoDB** | Documents fit our data naturally (an order *contains* its items). It has **built-in geospatial queries** (`$near`), which we need for "restaurants within 8 km". | PostgreSQL (+ PostGIS for geo), MySQL | Weaker cross-table guarantees than SQL. We work around it with atomic single-document updates (see driver accept, §12). |
| **mongodb-memory-server** | Starts a real MongoDB *inside* the app process when no database is configured | Docker MongoDB, a free MongoDB Atlas cluster | Data disappears on restart. That's fine (even desirable) for demos because it auto-seeds fresh data. |

### 3.5 LLM (for search)

We call **any OpenAI-compatible API** with plain `fetch`, with no SDK. Groq, OpenAI, Google Gemini (OpenAI-compatible endpoint), Together and local servers like Ollama all speak the same `/chat/completions` format. Changing provider means changing three environment variables, not code.

The app **never depends** on the LLM. If there's no key, or the call fails or is slow, a rule-based parser takes over (§11).

### 3.6 Dev tooling

| Tool | Purpose |
|---|---|
| **concurrently** | Runs the server and the client with one command (`npm run dev`) and labels their output |
| **node --watch** | Restarts the server automatically when you save a file |
| **Dev container** (`.devcontainer/devcontainer.json`) | Describes the exact machine Codespaces should build: Node 22 image, install commands, port forwarding |

---

## 4. What happens when you run `npm run dev`

```mermaid
sequenceDiagram
  participant You
  participant C as concurrently
  participant S as Server (Node :5000)
  participant M as MongoDB
  participant V as Vite (:5173)
  You->>C: npm run dev
  C->>S: node --watch src/index.js
  C->>V: vite
  S->>S: load .env (config/env.js)
  alt MONGO_URI is empty
    S->>M: start in-memory MongoDB
    S->>M: seed demo data (always)
  else MONGO_URI is set
    S->>M: connect to that database
    S->>M: seed only if there are no users yet
  end
  S->>S: start Express + socket.io on :5000
  V->>V: serve React app on :5173, proxy /api + /socket.io to :5000
  You->>V: open http://localhost:5173 (or the Codespaces URL)
```

Step by step:

1. **`concurrently` starts two programs** side by side: the server and the Vite dev server.
2. **The server loads configuration** from the `.env` file at the repo root (`server/src/config/env.js`). If `JWT_SECRET` is missing, it uses a dev fallback so the app still boots.
3. **The server connects to a database** (`server/src/config/db.js`):
   - If `MONGO_URI` is empty, it starts an in-memory MongoDB. The first time, this downloads a MongoDB binary, which takes a few seconds.
   - Otherwise it connects to your MongoDB (for example Atlas).
4. **Seeding**: with the in-memory DB, the seed runs on every boot, so every demo starts clean. With a real DB, it only seeds if the database has no users, so it never wipes your data by surprise. `npm run seed` forces a fresh re-seed.
5. **Express and socket.io start on port 5000.**
6. **Vite starts on port 5173.** It serves the React code and forwards (proxies) any `/api/...` or `/socket.io/...` request to port 5000.
7. **You open port 5173.** That's the only port you ever use.

**What the seed creates** (`server/src/seed/`):
- 3 customers, 6 restaurant owners with one restaurant each, 2 drivers (password `demo1234`)
- 6 restaurants around Koramangala, Bengaluru, each with 8–9 dishes (prices, veg/non-veg, tags)
- About 80 **historical delivered orders** over the last 14 days, each restaurant with its own typical prep time (Sugar Rush ≈ 8 min, Biryani Bhai ≈ 25 min). This history makes Smart ETA meaningful from the very first run.

---

## 5. The data model

```mermaid
erDiagram
  USER ||--o| RESTAURANT : "owns (role=restaurant)"
  RESTAURANT ||--o{ MENUITEM : has
  USER ||--o{ ORDER : "places (customer)"
  USER ||--o{ ORDER : "delivers (driver)"
  RESTAURANT ||--o{ ORDER : receives
  GROUPCART ||--o| ORDER : "becomes"
  USER ||--o{ GROUPCART : "hosts / joins"
```

| Collection | Key fields | Notes |
|---|---|---|
| **User** | name, email, passwordHash, role, location, address, isOnline | Role is `customer`, `restaurant` or `driver`. Location is a GeoJSON point. |
| **Restaurant** | owner, name, cuisine, address, location, isOpen, ratingAvg | Has a **2dsphere index** on `location`, which is what makes "near me" queries fast |
| **MenuItem** | restaurant, name, description, price, isVeg, tags, isAvailable | Has a text index on name + description |
| **Order** | customer, restaurant, driver, items, totals, status, timestamps per status, eta, etaAtPlacement, group, participants, splits, deliveryOtp | The heart of the app (see below) |
| **GroupCart** | code, host, restaurant, members, items, status, order, expiresAt | Lives for 2 hours |

**Design decisions worth noticing:**

- **Orders copy the item name and price.** If a restaurant changes a dish price tomorrow, yesterday's order still shows what you actually paid. This is called *snapshotting* (or denormalising), and it's standard practice for anything financial.
- **One timestamp per status** (`placedAt`, `acceptedAt`, `readyAt`...). This gives us an audit trail, and it's the raw data for Smart ETA (prep time = `readyAt − acceptedAt`).
- **`participants`** lists every customer allowed to see an order: just the customer for solo orders, all members for group orders. One field keeps the permission checks simple.
- **Locations are GeoJSON**: `{ type: "Point", coordinates: [lng, lat] }`. Note the order: **longitude first**. This trips up many developers, so we wrapped it in `toPoint(lat, lng)` and `fromPoint()` helpers.

---

## 6. Authentication and roles

### How login works

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  B->>S: POST /api/auth/login {email, password}
  S->>S: find user, bcrypt.compare(password, passwordHash)
  S-->>B: { token (JWT), user }
  B->>B: save token in sessionStorage
  B->>S: later requests: Authorization: Bearer <token>
  S->>S: verify JWT signature, read {id, role, name}
```

- **Passwords are never stored.** We store a **bcrypt hash**, a one-way scramble. On login we hash the typed password the same way and compare the results.
- **JWT (JSON Web Token)**: after login the server gives the browser a signed token containing `{ id, role, name }`. It's valid for 7 days. On every request the server checks the signature with `JWT_SECRET`. If someone edits the token (for example, changes their role to "restaurant"), the signature no longer matches and the request is rejected.
- **Middleware**:
  - `auth` checks the token and puts the user on `req.user`.
  - `allow("restaurant")` checks the role. For example, only restaurants may manage menus.

### Why `sessionStorage` and not `localStorage`?

`localStorage` is shared by **every tab** of the same site. `sessionStorage` is **per tab**. Because we use sessionStorage, tab 1 can be Asha the customer, tab 2 the restaurant, and tab 3 the driver, all in the same browser. That's essential for demoing a three-sided app on one laptop.

*Trade-off:* closing the tab logs you out. For a real product you'd likely use secure httpOnly cookies (§15).

### Role-based redirects

After login: customers go to `/`, restaurants to `/restaurant`, drivers to `/driver`. The React `ProtectedRoute` component bounces you to the right place if you open a page that isn't for your role. If you're not logged in, it sends you to `/login?next=<where you were going>`, so a friend opening a group link comes back to the group after logging in.

> Important: the frontend checks are only for **user experience**. The **real** security checks happen on the server. Anyone can edit frontend code in their browser, but nobody can edit our server.

---

## 7. The life of an order, step by step

### 7.1 The state machine

An order can only move along these arrows, and only the listed role can move it:

```mermaid
stateDiagram-v2
  [*] --> PLACED: customer checks out
  PLACED --> ACCEPTED: restaurant
  PLACED --> REJECTED: restaurant
  PLACED --> CANCELLED: customer
  ACCEPTED --> PREPARING: restaurant
  PREPARING --> READY: restaurant
  READY --> PICKED_UP: assigned driver
  PICKED_UP --> DELIVERED: driver + correct OTP
```

In code it's a small table (`server/src/services/orderState.js`):

```js
export const transitions = {
  PLACED:    { ACCEPTED: "restaurant", REJECTED: "restaurant", CANCELLED: "customer" },
  ACCEPTED:  { PREPARING: "restaurant" },
  PREPARING: { READY: "restaurant" },
  READY:     { PICKED_UP: "driver" },
  PICKED_UP: { DELIVERED: "driver" },
};
```

**Why a state machine?** Without one, status changes end up as scattered `if` statements and bugs creep in: a driver "delivering" an order nobody cooked, or a customer cancelling food that's already on the road. With one table, the rules are in **one place**, easy to read and impossible to bypass.

**Why one endpoint?** All changes go through `PATCH /api/orders/:id/status`. That single function checks, in order:
1. Does this transition exist? (READY → DELIVERED doesn't.)
2. Does the caller have the right role?
3. Do they **own** this order? (The customer who placed it, the owner of *this* restaurant, or the driver *assigned* to it.)
4. For delivery: is the OTP correct?

It then records the timestamp, recomputes the ETA, sends live updates, and, when the status becomes READY, offers the order to drivers.

### 7.2 A complete order, end to end

```mermaid
sequenceDiagram
  participant Cu as Customer
  participant S as Server
  participant R as Restaurant
  participant D as Driver
  Cu->>S: POST /orders (items, address)
  S->>S: price items from DB, OTP, ETA, etaAtPlacement
  S-->>R: socket order:new (ding + toast)
  R->>S: PATCH status ACCEPTED, then PREPARING, then READY
  S-->>Cu: order:updated + order:eta (live status bar)
  S-->>D: offer:new (to all online drivers)
  D->>S: POST /driver/offers/:id/accept (atomic)
  S-->>D: offer:taken (to the other drivers)
  loop every 2-3 s
    D->>S: socket driver:location
    S-->>Cu: driver:location (marker moves), order:eta (throttled)
  end
  D->>S: PATCH PICKED_UP
  S-->>Cu: OTP card appears
  D->>S: PATCH DELIVERED {otp}
  S-->>Cu: Delivered 🎉
```

### 7.3 "Never trust the client" for prices

When the browser places an order, it sends **only** `menuItemId` and `qty`. The server looks up the real prices in the database (`priceLines()` in `orderController.js`). Even if someone sends `price: 1` from a hacked browser, it's ignored. Our smoke test checks exactly this.

### 7.4 The delivery OTP

Each order gets a random 4-digit code. **Only the customer** sees it (on the tracking page, once the food is picked up). The driver must type it to mark the order delivered. That proves the food reached the right person.

Keeping it secret takes care: order updates are broadcast to rooms that also contain the restaurant and the driver. So `serializeOrder()` **removes the OTP** from every broadcast, and includes it only when a customer on the order fetches the order directly.

---

## 8. Real-time updates with socket.io

### 8.1 Why real-time at all?

Without it, the customer would have to keep pressing refresh to see "Your food is being prepared". With socket.io the server **pushes** the change the moment it happens.

### 8.2 Rooms: who hears what

A **room** is a named channel. The server sends a message to a room, and everyone in it receives it.

| Room | Who's in it | What it carries |
|---|---|---|
| `user:<id>` | Every tab of that user (joined automatically) | Personal updates, like your order list refreshing |
| `restaurant:<id>` | The restaurant owner (joined automatically) | `order:new`, `order:updated` |
| `drivers` | Drivers who are **online** | `offer:new`, `offer:taken` |
| `order:<id>` | Anyone allowed to see that order (checked by the server) | `order:updated`, `order:eta`, `driver:location` |
| `group:<code>` | Members of that group cart (checked by the server) | `group:updated`, `group:ordered` |

**The handshake is authenticated.** The browser connects with `io({ auth: { token } })`, and the server verifies the JWT before accepting the connection. When a browser asks to `join` a room, the server checks permission first. You can't listen in on someone else's order just by guessing its ID.

### 8.3 Making it robust

Real networks drop connections. We added three safety nets:

1. **Auto re-join**: after a reconnect, the client joins its rooms again (`useRoom` hook in `SocketContext.jsx`).
2. **Backup polling**: pages also refetch every 15–30 s with TanStack Query, so a missed event heals itself.
3. **Server is the source of truth**: socket messages update what's on screen, but any page reload fetches fresh data from the API.

### 8.4 How socket events update the UI

TanStack Query keeps a cache of server data, like `["order", "abc123"]`. When a socket event arrives, we write the new data **directly into that cache** (`setQueryData`), and React re-renders. One data store serves both "fetched" and "pushed" data, so the UI never shows two different versions.

---

## 9. Feature deep dive: group ordering

### 9.1 The user flow

1. Asha opens a restaurant and clicks **Start group order**. The server creates a `GroupCart` with a code like `EMRCK7` (6 characters, from an alphabet without confusing characters like 0/O and 1/I).
2. She clicks **Copy invite link** and shares `https://<site>/group/EMRCK7`.
3. Rahul opens the link. If he's not logged in, he logs in and comes back automatically. Opening the page **auto-joins** him (up to 10 people). Asha gets a "Rahul joined" toast.
4. Both see the menu on the left and a **shared cart on the right, grouped by person**, each with a subtotal.
5. Each person can change **only their own items**. Every change is broadcast to the room, so everyone's screen updates instantly.
6. Asha clicks **Lock**. Members can no longer edit, and they see "Asha is checking out". She can unlock if someone needs a change.
7. Asha checks out. The server creates **one order**, computes the **bill split**, and sends `group:ordered`. **Every member's browser jumps to the tracking page**, which shows the split table.

### 9.2 The split rule

> Each person pays for **their own items** plus an **equal share of the delivery fee**, rounded to the rupee. Any rounding leftover goes to the **host**. People who added nothing are left out of the split.

Example: Asha ₹140, Rahul ₹659, delivery ₹30.
- Share of delivery = round(30 / 2) = ₹15 each
- Asha = 140 + 15 = **₹155**, Rahul = 659 + 15 = **₹674**
- Total = 155 + 674 = ₹829 = 799 + 30 ✓ (with 3 people, ₹30/3 is exact; with 7 people, rounding leaves a few rupees, which the host absorbs so the numbers always add up)

### 9.3 Why the lock step?

Without a lock, Rahul could add a dessert at the exact second Asha pays, and the order would differ from what she reviewed. The lock is a simple **"freeze, then commit"** pattern. Databases use the same idea for transactions.

### 9.4 Server-side rules

- Only members can view or edit. Joining is allowed only while the cart is OPEN and has fewer than 10 people.
- Members can edit only their own items (checked against `addedBy` on the server, not just hidden in the UI).
- Only the host can lock, unlock and check out.
- At checkout, prices are **re-read from the menu** (prices may have changed while the cart was open).
- Carts expire 2 hours after creation. Instead of running a background timer, we **check on read**: whenever a cart is loaded, if it's past `expiresAt`, it's marked CANCELLED. This is simpler and needs no job scheduler.
- If the host leaves, the group is cancelled. If a member leaves, their items are removed.

---

## 10. Feature deep dive: Smart ETA

### 10.1 The problem with fake ETAs

Many apps show a fixed "30–40 min". That's wrong for a fast dosa place and wrong for a slow biryani kitchen. We compute the estimate from **real data**.

### 10.2 The inputs

| Input | How we get it |
|---|---|
| **Prep median** | Median of `readyAt − acceptedAt` over the restaurant's last 50 delivered orders. With fewer than 5 orders, we use 15 min. Cached for 5 min per restaurant. |
| **Load penalty** | Number of the restaurant's orders currently ACCEPTED or PREPARING. We add `2 × max(0, count − 3)` minutes, so a busy kitchen is slower. |
| **Travel time** | Straight-line (haversine) distance × **1.3 road factor** ÷ **20 km/h** city speed |
| **Pickup buffer** | 4 min (parking, handover) |
| **Accept wait** | 2 min, only while the order is waiting for the restaurant to accept |

**Why the median and not the average?** One disaster order (a 90-minute delay) would drag an average up for weeks. The median (the middle value) ignores outliers. It's the "typical" order.

**Why 1.3 × straight-line?** Roads aren't straight. A factor of 1.2–1.4 is a common approximation for city grids when you don't want to pay for a routing API.

### 10.3 The formula changes as the order progresses

| Status | Estimate |
|---|---|
| Browsing (no order) | prep + load + pickup buffer + travel(restaurant → you) |
| PLACED | accept wait + the browsing estimate |
| ACCEPTED / PREPARING | max(prep − minutes already cooking, 2) + load + buffer + travel |
| READY | (driver assigned ? travel(driver → restaurant) : 5) + travel(restaurant → you) |
| PICKED_UP | travel(driver's **live** position → you), at least 1 |
| DELIVERED | 0 |

**Worked example** (Asha, Punjab Tadka, 0.5 km away, kitchen not busy):
- prep 15 + load 0 + buffer 4 + travel (0.5 × 1.3 ÷ 20 × 60 ≈ 2) = **21 min**
- Shown as a range: low = 21 × 0.9 ≈ **19**, high = 21 × 1.15 ≈ **24** → "19–24 min"

**Why a range?** A single number promises false precision. A range is honest about uncertainty, and it's skewed upward (−10% / +15%) because arriving early disappoints nobody, while arriving late does.

### 10.4 When it updates

- On **every status change** (in the status endpoint)
- On **driver location updates**, at most once every **15 s** per order (throttled so the server isn't recomputing on every GPS ping)
- Each recompute is saved on the order and pushed as `order:eta`, and the big number on the tracking page animates to the new value

### 10.5 Measuring accuracy

When an order is placed we save `etaAtPlacement`. Later, the restaurant **Stats** page compares it to reality:
- **Accuracy %**: of the last 50 delivered orders, how many arrived within ±5 minutes of the promise
- **Average error**: the typical miss in minutes

That closes the loop: you can *measure* whether the estimate is good, which is the first step to improving it.

### 10.6 Explainability

Every ETA badge has a **"?"** button that shows the breakdown: prep median and how many orders it's based on, kitchen load, buffer, travel distance. Transparency builds trust, and it makes the feature easy to demo.

---

## 11. Feature deep dive: natural-language search

### 11.1 The idea

Users don't think in filters. They think "something spicy, veg, not expensive". The search box turns that sentence into **structured filters**, then runs a normal database query.

```mermaid
flowchart LR
  Q["'spicy veg under 200'"] --> P{LLM key set?}
  P -- yes --> L[LLM parser<br/>4 s timeout]
  P -- no --> R[Rule parser]
  L -- fails / slow / invalid --> R
  L -- ok --> F
  R --> F["filters:<br/>isVeg: true<br/>maxPrice: 200<br/>tags: [spicy]"]
  F --> RUN[runSearch: geo + filters]
  RUN --> X{results?}
  X -- none --> RELAX[drop tags, then keywords]
  RELAX --> RUN
  X -- yes --> OUT[results + ETA + chips]
```

### 11.2 The filter shape

```js
{
  isVeg: true | false | null,
  maxPrice: number | null,
  minPrice: number | null,
  cuisines: [...],   // only from a fixed list of 10
  tags: [...],       // only from a fixed list of 12
  keywords: [...],   // dish words, e.g. "biryani"
  maxEtaMin: number | null,
  sort: "price_asc" | "price_desc" | "rating" | "eta" | null
}
```

A **fixed vocabulary** (`vocab.js`) is the key design decision. The LLM can't invent a tag like "zesty" that no dish has. Anything outside the list is dropped.

### 11.3 Parser 1: the LLM

- We send the query to an OpenAI-compatible `/chat/completions` endpoint with a system prompt containing the schema, both vocab lists, the instruction "Output ONLY JSON", and **3 examples** (few-shot prompting, which makes small models far more reliable).
- `temperature: 0` keeps the output deterministic.
- We request `response_format: json_object`, but since not every provider honours it, we also **pull out the first `{...}` block** from the reply before parsing.
- The result is **validated with zod**. Bad output never reaches the database.
- **4-second timeout** (AbortController). Search should feel instant, and we'd rather use the rules than make the user wait.

### 11.4 Parser 2: the rules (always available)

A set of regular expressions and word lists (`ruleParser.js`):

| Pattern | Becomes |
|---|---|
| under / below / less than / within + number | `maxPrice` |
| above / over / more than + number | `minPrice` |
| "in 20 min", "within 30 minutes" | `maxEtaMin` (checked **first**, so "within 30 min" isn't read as ₹30) |
| fast / quick | `maxEtaMin: 30` |
| non veg / non-veg, or chicken / mutton / fish / egg | `isVeg: false` |
| veg / vegetarian | `isVeg: true` |
| cheap / budget | sort cheapest first |
| best / top rated | sort by rating |
| hot → spicy, protein → high protein, cheese → cheesy... | tags |
| pizza / pasta → italian, noodles → chinese, dosa / idli → south indian | cuisine (and the word is kept as a keyword) |
| leftover meaningful words (stopwords removed) | `keywords` |

**Why keep rules if we have an LLM?**
- Works **without any API key** (a hard requirement: the demo must run anywhere)
- **Free and instant**
- A **fallback** when the LLM is down, slow or returns garbage
- Predictable and testable

**Trade-off:** rules only understand phrasings we anticipated. The LLM handles "something light for a hot day" much better. Together they give the best of both.

### 11.5 Running the query, and relaxation

1. Find **open restaurants within 8 km** (MongoDB `$near` on the 2dsphere index). If cuisines were requested, keep only those.
2. Find menu items in those restaurants that are available and match price, veg and tags (`tags: { $in: [...] }`). Keywords become case-insensitive regex matches on name/description, with simple plural handling ("momos" → "momo").
3. **Relaxation:** if nothing matches, retry without tags, then without keywords, and **tell the user** ("No exact matches, so we loosened the tags filter"). An empty page is the worst search result, but silently showing unrelated food is confusing. Relaxing *and saying so* is the honest middle ground.
4. Attach each restaurant's live ETA, apply `maxEtaMin` and the sort, and return at most 40 items.

### 11.6 Caching and rate limiting

- **Parse cache**: an in-memory Map from normalised query to filters (max 200 entries, oldest dropped first). Repeating "cheap biryani" costs no LLM call.
- **Rate limit**: 20 searches per minute per IP. LLM calls cost money, so this protects your wallet.

### 11.7 Filter chips

The results page shows the parsed filters as **removable chips**: `Veg ×`, `Under ₹200 ×`, `Spicy ×`. Removing one re-runs the search with **explicit filters** (`?filters=<json>`), which skips the parser entirely. Users can see what the app understood and correct it in one click. A badge says **"Understood by AI"** or **"Keyword match"**, so it's clear which parser ran.

---

## 12. Drivers, maps and live location

### 12.1 Going online

The driver taps **Go online**. We take the browser location, but **only if it's within 30 km of the demo city**. Otherwise we use the demo location. (Reason: you're probably not in Bengaluru, and a driver 1,000 km away would never see offers. See §14.)

Going online saves the location, sets `isOnline: true`, and adds all the driver's open sockets to the `drivers` room.

### 12.2 Offers

When a restaurant marks an order READY:
- `offer:new` is sent to the `drivers` room, so a toast and ding appear instantly
- `GET /driver/offers` also lists READY, unassigned orders whose restaurant is within **6 km** of the driver (backup if a socket event is missed)
- Each offer shows the pickup distance, trip distance and earnings (₹30 + ₹8/km)

### 12.3 The race condition, and the atomic claim

Two drivers tap **Accept** at the same moment. Who gets it?

The naive approach is buggy:
```js
const order = await Order.findById(id);      // both drivers read "no driver"
if (!order.driver) { order.driver = me; await order.save(); }  // both write, last one wins
```
Both drivers see "no driver", both save, and both think they got the job.

Our approach is a **single atomic operation**:
```js
Order.findOneAndUpdate(
  { _id: id, status: "READY", driver: null },  // condition
  { driver: me },                              // change
  { new: true }
)
```
MongoDB checks the condition and writes in **one indivisible step**. The first driver matches and wins. For the second driver, `driver` is no longer null, nothing matches, they get `null` back, and we return **409 "Already taken"**. Then `offer:taken` removes the card from every other driver's screen.

This is the classic **compare-and-set** pattern, the standard fix for "two people grab the last item" problems.

### 12.4 Live location

- The driver page sends `driver:location { orderId, lat, lng }` over the socket.
- The server checks the sender is the **assigned driver**, then forwards the position to the `order:<id>` room, so the customer's map marker moves.
- **Throttling**: the location is saved to the database at most every 10 s, and the ETA is recomputed at most every 15 s. Without throttling, a driver sending GPS every second would cause a database write and an ETA recalculation every second.

Two ways to move:
- **Live GPS** toggle: `navigator.geolocation.watchPosition`, sending at most every ~3 s
- **Simulate drive** toggle (for demos): moves the driver in 20 steps, 2 s apart, from their current point to the restaurant (before pickup) or the customer (after)

### 12.5 Maps

Leaflet with key-free tiles: Esri's World Street Map first, and OpenStreetMap automatically if Esri tiles keep failing. Markers are emoji pins (🍳 restaurant, 🏠 customer, 🛵 driver), with a dashed route line. The map auto-zooms to fit the points. The driver marker has a CSS transition, so it **glides** between updates instead of jumping.

---

## 13. The frontend: how the UI is organised

```
client/src
  main.jsx            wires up providers: Query, Router, Auth, Socket, Cart, Toaster
  App.jsx             all routes + role protection
  api/client.js       axios with the token attached
  context/
    AuthContext       who's logged in (sessionStorage)
    SocketContext     one socket per tab + useSocketEvent / useRoom hooks
    CartContext       solo cart (sessionStorage, one restaurant at a time)
  hooks/
    useOrder          fetch an order + keep it live via sockets
    useMyRestaurant   owner's restaurant + open/close toggle
  components/         Navbar, EtaBadge, LiveMap, OrderStatusBar, FilterChips, ...
  pages/              customer/, restaurant/, driver/, auth/
  lib/                visuals (emoji/gradients), location, beep, time helpers
```

**Design choices:**
- **No image assets.** Dishes and restaurants use emoji on cuisine-coloured gradients. It looks good, loads instantly and never breaks.
- **Orange accent, cards, soft shadows**, using Tailwind theme tokens (`brand-500`...), so the palette lives in one place (`index.css`).
- **Every list has loading, empty and error states.** Skeleton shimmer while loading, friendly empty messages ("No requests right now"), and toasts for errors.
- **Mobile-first.** Layouts stack on narrow screens, and the navbar collapses its logo text.
- **The new-order beep** is generated with the Web Audio API (two sine tones), so no sound file is needed.
- **The one-tap demo login** buttons on the login page make demos fast.

---

## 14. Problems we faced and how we solved them

These are the real issues from building this project, with the reasoning behind each fix.

### 14.1 "Codespaces gives each port its own URL, and the browser blocks cross-origin calls"
**Problem:** In Codespaces, port 5173 and port 5000 get different public URLs. A frontend on one calling an API on the other is a **cross-origin** request. You'd need CORS configuration, two forwarded ports, and WebSocket upgrades on both, and it breaks easily.
**Solution:** A **single origin**. The browser only talks to Vite on 5173, and Vite's **proxy** forwards `/api` and `/socket.io` (including WebSocket upgrades, `ws: true`) to Express on 5000 inside the container.
**Why:** One URL, no CORS, one port to forward. The axios base URL is just `/api`, and socket.io connects to "same origin".

### 14.2 "Vite refuses requests from the Codespaces URL"
**Problem:** Newer Vite versions block unknown hostnames (a security feature against DNS-rebinding attacks), so `*.app.github.dev` got "Blocked request".
**Solution:** `allowedHosts: [".app.github.dev", "localhost"]` and `host: true` (listen on all network interfaces, not just localhost).

### 14.3 "The demo must work without a database account"
**Problem:** Asking reviewers to create a MongoDB Atlas account kills a demo.
**Solution:** If `MONGO_URI` is empty, start **mongodb-memory-server** (a real MongoDB process managed by the app) and auto-seed.
**Trade-off:** Data resets on every restart. For demos that's a feature: every run starts clean.

### 14.4 "Demoing three roles needs three browsers"
**Problem:** With `localStorage`, logging in as the restaurant in tab 2 logs tab 1 out of the customer account.
**Solution:** Store the token in **`sessionStorage`** (per tab).

### 14.5 "Smart ETA would be meaningless on a fresh database"
**Problem:** No history means no prep median, so every restaurant shows the 15-minute default.
**Solution:** Seed about **80 historical delivered orders** with per-restaurant prep profiles (fast dosa place, slow biryani place), realistic timestamps and `etaAtPlacement` values. The stats page and ETAs look real from minute one.
**Small fix along the way:** the first version assigned history days in order, which left gaps in the 7-day chart. We switched to random days so the chart looks natural.

### 14.6 "Your real location isn't Bengaluru"
**Problem:** The demo restaurants are in Bengaluru. A browser in another city asking for "restaurants within 8 km" gets nothing, and a driver would see no offers.
**Solution:** Customers default to their **saved address** (in the demo city), with an optional "Use my location" button. Drivers use real GPS **only if within 30 km** of the demo city, otherwise the demo default, with a toast explaining why.

### 14.7 "Two drivers accept the same order"
**Problem:** The classic race condition (§12.3).
**Solution:** One atomic `findOneAndUpdate` with the condition `driver: null`. The loser gets 409. The smoke test checks this.

### 14.8 "The OTP could leak to the driver"
**Problem:** The order room includes the driver. Broadcasting the full order would show them the OTP they're supposed to ask for.
**Solution:** `serializeOrder()` strips `deliveryOtp` unless the viewer is a customer on the order. Socket broadcasts never contain it, and the client keeps the OTP from its own direct fetch when merging socket updates.

### 14.9 "Never trust prices from the browser"
**Problem:** A modified browser could send `price: 1`.
**Solution:** The client sends only IDs and quantities, and the server prices everything from the database. Group checkout re-prices too.

### 14.10 "Tailwind v4 refused our component classes"
**Problem:** We defined `.btn`, `.card` and so on in `@layer components` and used `@apply btn` inside other classes. Tailwind v4 failed with *"Cannot apply unknown utility class `btn`"*.
**Why:** In v4, `@apply` only knows **utilities**, and plain CSS classes aren't registered as utilities anymore.
**Solution:** Declare them with v4's `@utility` directive (`@utility btn-primary { ... }`), which makes them first-class utilities that can be applied, combined with `hover:` and so on.

### 14.11 "The '?' ETA explanation box was invisible"
**Problem:** Restaurant cards use `overflow: hidden` (for rounded image corners), which **clipped** the popover. Our first fix revealed a second issue: clicking scrolls the page slightly, and our "close on scroll" listener closed the box immediately.
**Solution:** Render the popover in a **React portal** (attached to `document.body`) with `position: fixed`, computed from the button's on-screen position. It flips above the button if there's no room below, and **follows** the button on scroll instead of closing. Clicks inside it are stopped from bubbling, so they don't trigger the card's link behind it.

### 14.12 "Browsers block sound until the user interacts"
**Problem:** Autoplay policies block audio, so the restaurant's new-order beep could be silent.
**Solution:** Create and "unlock" the AudioContext on the first click or keypress anywhere, then generate tones with the Web Audio API (no sound file needed).

### 14.13 "Joining a group room failed for brand-new members"
**Problem:** If the client asked to join `group:ABC` *before* `GET /group/ABC` had added them as a member, the server's permission check rightly refused.
**Solution:** The client joins the socket room **only after** the API confirms membership (`useRoom(member ? "group:CODE" : null)`). Group codes are also normalised to uppercase on both sides.

### 14.14 "The LLM is slow, sometimes down, and sometimes returns junk"
**Problem:** External APIs fail, and a model may wrap JSON in prose or invent tags.
**Solution:** A 4 s timeout, extracting the `{...}` block, zod validation, vocab filtering, falling back to the rule parser on *any* failure, and caching parses. Search never breaks because of the LLM.

### 14.15 "Every user looks like the same IP behind the proxy"
**Problem:** Behind Vite's proxy, Express sees every request as coming from `127.0.0.1`, so one rate-limit bucket would be shared by everyone.
**Solution:** The proxy sends `X-Forwarded-For` (`xfwd: true`), and Express uses it (`trust proxy`).
**Caveat:** In production, only trust headers from *your own* proxy (§15).

### 14.16 "Driver GPS floods the server"
**Problem:** Position updates every 1–3 s would mean constant database writes and ETA recomputes.
**Solution:** Throttle on the server: save at most every 10 s, recompute the ETA at most every 15 s. Forwarding the position to the map stays instant, because that's cheap.

### 14.17 Small polish problems
- ETA ranges like "3–3 min" now show as "3 min".
- Names like "Ravi (Driver)" produced the avatar initials "R(". Initials now use letters only.
- The map re-fits its zoom when the order status changes, so the driver stays in view.
- The driver marker glides with a CSS transition, but only the driver marker, so zooming the map doesn't make other markers lag.
- The mobile navbar overflowed, so the logo text now hides on small screens.

### 14.18 "The map doesn't load"
**Problem:** Maps showed blank in some setups even though they worked locally. The public OpenStreetMap tile servers are volunteer-run, with a strict usage policy. They can throttle or block traffic from shared developer domains like `*.app.github.dev`, and they no longer recommend the `a/b/c` subdomains we first used.
**What we tried:** CARTO's basemap CDN, but it now answers with an "API KEY REQUIRED" image. Since that's a valid image, the browser doesn't report an error. That's a good lesson: **a 200 response isn't the same as working**. We caught it only by looking at a screenshot.
**Solution:** Esri's key-free World Street Map as the main source, an **automatic fallback** to OpenStreetMap after repeated tile errors, a visible notice if every source fails (markers and live positions keep working), and `invalidateSize()` on resize to prevent Leaflet's classic grey-map bug.

---

## 15. Security: what we protect and how

| Threat | Protection |
|---|---|
| Stolen passwords from the database | bcrypt hashes, never plain text |
| Forged identity or role | JWT signed with `JWT_SECRET`, verified on every request and on the socket handshake |
| Users acting on others' orders | Ownership checks in the status endpoint and every group route |
| Eavesdropping on others' live updates | Server-side permission checks before joining `order:` and `group:` rooms |
| Price tampering | Server-side pricing from the database |
| Malformed or malicious input | zod validation on every request body. Mongoose casts IDs. |
| Brute-force login and search abuse (and LLM cost) | express-rate-limit on auth routes and search |
| Two drivers claiming one order | Atomic compare-and-set update |
| Secrets in git | `.env` is in `.gitignore`. Only `.env.example` (no secrets) is committed. |

**What a production version should add:** HTTPS everywhere, httpOnly secure cookies (safer than storing tokens in JS-readable storage), refresh tokens with short-lived access tokens, a strong random `JWT_SECRET` from a secrets manager, a strict CORS allow-list, security headers (helmet), stricter trust-proxy settings, audit logs, and a real payment gateway.

---

## 16. How we built and verified it

We built it in **phases**, each ending with a check and a git commit:

| Phase | What | How we checked it |
|---|---|---|
| 0. Scaffold | Folders, devcontainer, Vite proxy, Express + socket.io, in-memory DB | `GET /api/health` through the proxy |
| 1. Data + auth | Models, seed, JWT, roles, login UI | Logged in as each role, landed on three dashboards |
| 2. Browse + cart | Geo restaurants, menu, cart, checkout, menu manager | Placed an order and confirmed prices were copied server-side |
| 3. Order flow | State machine, live board, tracking | Moved PLACED → READY while a headless browser watched the customer page update with no refresh |
| 4. Drivers + maps | Offers, atomic accept, simulate drive, Leaflet | Full flow to DELIVERED; measured the driver marker's position changing over time; second accept got 409; wrong OTP rejected |
| 5. Smart ETA | eta.js, browse ETAs, live ETA, stats | ETA changed with status (21 → 7 → 3 min) and with driver movement |
| 6. Group ordering | Group cart, sockets, lock, splits | Two browser contexts built one cart live; both landed on tracking with a correct split |
| 7. NL search | Rules, LLM, relaxation, chips | Same query with the LLM key and without (rules) |
| 8. Polish + docs | Empty/loading states, smoke test, README | `npm run smoke` passes on a fresh boot |

**Testing tools:**
- **curl** for quick API checks
- **Playwright** (headless Chrome) scripts for screenshots and multi-tab, real-time checks. These were temporary and not part of the repo.
- **`npm run smoke`** (`server/scripts/smoke.js`), the permanent API smoke test: 20 steps covering login, ETA, ordering, illegal transitions, the atomic accept, wrong and right OTP, group join/permissions/split, search and stats. It prints PASS/FAIL per step and exits non-zero on failure, so it can run in CI.

**Commits** follow the **Conventional Commits** style: `feat: ...`, `chore: ...`, `fix: ...`. That gives a readable history and enables automatic changelogs.

---

## 17. DevOps explained simply

DevOps is everything around the code that gets it **built, run, shipped, kept alive and improved**. Here are the ideas this project touches, explained plainly.

### 17.1 Environments
- **Development (dev)**: your machine or Codespace, with hot reload and verbose logs.
- **Staging**: a production copy for final testing.
- **Production (prod)**: what real users hit.
The same code behaves differently through **configuration**, not code changes.

### 17.2 Environment variables and `.env`
Settings like `PORT`, `JWT_SECRET`, `MONGO_URI` and `LLM_API_KEY` live **outside the code**. Locally they sit in `.env` (git-ignored). In production they're set in the hosting dashboard or a **secrets manager**. This follows the **Twelve-Factor App** principle "store config in the environment", which lets you deploy one build everywhere and keeps secrets out of git.

### 17.3 Secrets
Passwords, API keys and signing keys. Rules: never commit them, rotate them if leaked, give each environment its own, and grant least privilege. `.env.example` documents *which* variables exist without their values.

### 17.4 Containers, dev containers and Codespaces
- A **container** packages an app with its exact OS libraries and runtime, so it "works on my machine" *and* on yours. Docker is the common tool.
- A **dev container** is a container for *developing*. `.devcontainer/devcontainer.json` says: use the Node 22 image, run the install commands, forward port 5173.
- **GitHub Codespaces** runs that dev container in the cloud and gives you VS Code in a browser. Result: **zero local setup**. Anyone can open the repo and run it in a minute.

### 17.5 Ports and port forwarding
A **port** is a numbered door on a machine (5173 for Vite, 5000 for Express). Codespaces runs on a remote VM, so it **forwards** a port to a public HTTPS URL (`https://<name>-5173.app.github.dev`). We forward only 5173 and let Vite proxy the rest.

### 17.6 Proxy and reverse proxy
- A **reverse proxy** receives requests and forwards them to the right backend service. Vite does this in dev. In production, **nginx**, **Caddy**, a cloud **load balancer** or Cloudflare would do it.
- Benefits: one public address, HTTPS handled in one place, hidden internal services, and routing (`/api` → backend, everything else → static files).

### 17.7 CORS (Cross-Origin Resource Sharing)
Browsers block a page from `site-A` reading responses from `site-B` unless site B explicitly allows it. "Same origin" means the same scheme + host + port. Our proxy makes everything same-origin, so CORS never comes up.

### 17.8 Hot reload, HMR and `--watch`
- **HMR (Hot Module Replacement)**: Vite swaps changed React modules in the running page without a full reload, keeping state.
- **`node --watch`** restarts the server when a file changes.
These shorten the **feedback loop**, the time from "I changed code" to "I see the result".

### 17.9 Build vs dev
- **Dev**: unbundled, fast to start, debuggable.
- **Build** (`vite build`): bundles, **minifies** (shrinks) and **tree-shakes** (removes unused code) into static files in `dist/`, ready to serve from any web server or CDN.

### 17.10 Database seeding and idempotency
**Seeding** fills a database with starting data. Our seed is **idempotent**: running it twice gives the same result (it drops and recreates), so it's safe to run anytime. Idempotency is a core DevOps value. Deploy scripts, migrations and retries should all be safe to repeat.

### 17.11 Health checks
`GET /api/health` returns `{ ok: true }`. Load balancers, container orchestrators (Kubernetes) and uptime monitors call it to decide whether the app is alive and should get traffic, or should be restarted.

### 17.12 Logging, monitoring and observability
- **Logs**: what happened (morgan prints each request: method, path, status, time).
- **Metrics**: numbers over time (requests/sec, error rate, p95 latency, ETA accuracy%).
- **Traces**: one request's path through many services.
- **Alerts**: page someone when metrics cross thresholds.
Tools: Grafana, Prometheus, Datadog, Sentry (errors), OpenTelemetry (a standard for all three signals). Our ETA accuracy stat is a small example of a **business metric**.

### 17.13 Rate limiting
Caps how often a client can call an endpoint (20 searches/min). It protects against abuse, brute-force attempts and runaway costs. In larger systems it's done at the gateway or CDN, often with a shared store (Redis) so all servers share the counts.

### 17.14 Testing pyramid
- **Unit tests**: one function alone (for example `computeSplits`).
- **Integration tests**: several parts together (API + DB).
- **End-to-end (E2E) tests**: a real browser clicking through (Playwright, Cypress).
- **Smoke tests**: a *quick* check that the critical paths work at all. Ours runs the whole order lifecycle in seconds. It's the first test you run after a deploy.

### 17.15 CI/CD
- **CI (Continuous Integration)**: on every push or pull request, a robot (GitHub Actions, GitLab CI) installs dependencies, builds, and runs tests. Bad code is caught before merging.
- **CD (Continuous Delivery/Deployment)**: after CI passes, automatically deploy to staging or production.

A minimal pipeline for this repo would be: install → `vite build` → start server with an in-memory DB → `npm run smoke` → deploy.

### 17.16 Version control and commit conventions
Git records every change. **Conventional Commits** (`feat:`, `fix:`, `chore:`, `docs:`) make history readable and let tools generate changelogs and version numbers automatically (**semantic versioning**: MAJOR.MINOR.PATCH).

### 17.17 Scaling: vertical vs horizontal
- **Vertical**: a bigger machine. Simple, but it has a ceiling.
- **Horizontal**: more machines behind a **load balancer**. That needs the app to be **stateless** (any server can handle any request).

Our REST API is stateless thanks to JWT. Three things are **in memory** and would need changes to scale horizontally:
1. **socket.io rooms**: an event emitted on server A doesn't reach a user connected to server B. Fix: the **socket.io Redis adapter** (or a managed pub/sub) to share events, plus **sticky sessions** at the load balancer.
2. **Caches** (prep median, search parses): per server. Fix: Redis, or accept per-server caches.
3. **Rate-limit counters**: per server. Fix: a Redis store.
(Redis was deliberately left out of this project to keep setup at zero.)

### 17.18 Stateless vs stateful
- **Stateless** services keep nothing between requests (easy to scale and replace).
- **Stateful** ones hold data (databases, socket connections). Keep state in purpose-built systems (MongoDB, Redis) and keep app servers stateless.

### 17.19 Background jobs and queues
Slow or scheduled work (emails, expiring carts, retrying payments) is often pushed to a **queue** (BullMQ, RabbitMQ, SQS) and handled by **workers**. We avoided queues on purpose: cart expiry is "checked on read", and driver offers are pushed directly.

### 17.20 CDN
A **Content Delivery Network** caches static files (the built React app, images) on servers near users worldwide. Pages load faster and your origin server sees less load. Examples: Cloudflare, CloudFront, Vercel/Netlify edge.

### 17.21 Managed services
Instead of running everything yourself: **MongoDB Atlas** (database), **Render/Railway/Fly.io** (Node server), **Vercel/Netlify** (static frontend), **Groq/OpenAI** (LLM). You trade some control and cost for much less operational work.

---

## 18. Taking it to production

A sensible, low-ops setup:

```mermaid
flowchart LR
  U[Users] --> CDN[CDN / static host<br/>Vercel or Netlify<br/>built React app]
  U --> LB[HTTPS load balancer]
  LB --> N1[Node server 1]
  LB --> N2[Node server 2]
  N1 & N2 <--> RS[(Redis<br/>socket.io adapter, rate limits, caches)]
  N1 & N2 --> DB[(MongoDB Atlas)]
  N1 & N2 --> LLM[(LLM API)]
```

Checklist:
1. `vite build` and host `dist/` on a static host or CDN, routing `/api` and `/socket.io` to the backend (or serve `dist/` from Express).
2. Run the Node server on Render, Railway, Fly.io or a container platform, with `NODE_ENV=production`, a strong `JWT_SECRET` and Atlas `MONGO_URI`.
3. **HTTPS only.** Lock CORS to your domain.
4. With more than one server instance: socket.io Redis adapter + sticky sessions, and a Redis-backed rate limiter.
5. Add helmet security headers, structured logging (pino), error tracking (Sentry) and uptime checks on `/api/health`.
6. CI pipeline: build + smoke test on every pull request, auto-deploy `main`.
7. Back up the database. Use proper migrations if schemas change.
8. Replace the mock payment with a real gateway (Razorpay, Stripe), with server-side verification and webhooks.

---

## 19. Trade-offs and known limitations

| Decision | What we gained | What we gave up |
|---|---|---|
| JavaScript, not TypeScript | Speed of building | Compile-time type safety (partly covered by zod) |
| In-memory DB fallback | Zero-setup demos | Data resets on restart |
| sessionStorage tokens | Multi-role demo in one browser | Logged out when the tab closes; JS can read the token (cookies are safer) |
| One 7-day JWT, no refresh tokens | Simplicity | Can't revoke a token before it expires |
| Straight-line × 1.3 travel | No routing API, free, instant | Less accurate than real road routing (OSRM, Google Directions) |
| Median prep from the last 50 orders | Robust and simple | Ignores time-of-day and day-of-week patterns (a future model could use them) |
| Rule parser + optional LLM | Works offline, cheap, resilient | Rules only cover expected phrasings |
| Fixed vocab for tags/cuisines | Safe, predictable filters | New concepts need a code change |
| socket.io in-process rooms | No Redis needed | Single server only, unless you add the Redis adapter |
| In-memory caches | Fast, simple | Per-process; lost on restart |
| "Check on read" cart expiry | No job scheduler | Expired carts aren't cleaned up until someone opens them |
| Emoji visuals instead of photos | No asset pipeline, always loads | Less realistic than real food photography |
| Mock payments | Fast demo | Not a real money flow |
| Simulated driver movement | Demo-able anywhere | Straight-line movement, not along roads |

**Ideas for the future:** real routing for travel time, ETA models using time-of-day, ratings and reviews, push notifications, real payments, driver batching (several orders per trip), proper unit/E2E test suites, an admin panel, and multi-city support.

---

## 20. Glossary

| Term | Meaning |
|---|---|
| **API** | A defined way for programs to talk. Here, the HTTP endpoints under `/api`. |
| **REST** | A style of API using URLs for resources and HTTP verbs (GET read, POST create, PATCH update, DELETE remove). |
| **Endpoint** | One URL + method, for example `PATCH /api/orders/:id/status`. |
| **Middleware** | A function that runs before your route handler: auth checks, validation, logging. |
| **JWT** | A signed token proving who you are, sent with every request. |
| **Hashing (bcrypt)** | A one-way scramble of a password. You can check a password against it, but not reverse it. |
| **WebSocket** | A long-lived two-way connection for instant server → browser messages. |
| **socket.io room** | A named group of connections that receive the same broadcasts. |
| **State machine** | A fixed set of states and allowed moves between them. |
| **Atomic operation** | A change that happens all at once or not at all, which prevents race conditions. |
| **Race condition** | A bug where the result depends on which of two simultaneous actions finishes first. |
| **Compare-and-set** | "Update only if the value is still what I expect", the fix for races. |
| **Geospatial index (2dsphere)** | A database index that makes "near this point" queries fast. |
| **GeoJSON** | A standard format for map data. Points are `[longitude, latitude]`. |
| **Haversine** | A formula for the distance between two points on a sphere (Earth). |
| **Median** | The middle value of a sorted list. Unlike the average, it isn't skewed by outliers. |
| **Throttling** | Limiting how often something runs (for example, ETA recompute at most every 15 s). |
| **Rate limiting** | Limiting how many requests a client can make in a time window. |
| **Cache** | A fast store of recently computed results, to avoid recomputing. |
| **LLM** | Large language model. Here, used only to turn a sentence into JSON filters. |
| **Few-shot prompting** | Giving the model a few input → output examples in the prompt. |
| **Fallback** | A backup path used when the main one fails (the rule parser when the LLM fails). |
| **zod schema** | A description of valid data, used to check and clean input. |
| **SPA** | Single-page application: one HTML page; JavaScript swaps screens. |
| **Proxy / reverse proxy** | A middleman that forwards requests to the right server. |
| **CORS** | Browser rules about calling a different origin (scheme + host + port). |
| **Origin** | Scheme + host + port, for example `https://example.com:443`. |
| **HMR** | Hot Module Replacement: live code updates in the browser during development. |
| **Seed** | Initial demo data loaded into the database. |
| **Idempotent** | Safe to run repeatedly with the same result. |
| **Dev container** | A container definition for a ready-to-code environment. |
| **Codespaces** | GitHub's cloud dev environments built from dev containers. |
| **CI/CD** | Automatically test (CI) and deploy (CD) on every change. |
| **Smoke test** | A fast check that the most important flows work at all. |
| **Load balancer** | Spreads traffic across several servers. |
| **Sticky sessions** | The load balancer keeps sending a client to the same server (needed for WebSockets across servers). |
| **Horizontal scaling** | Adding more servers, rather than a bigger one. |
| **CDN** | A worldwide network caching static files near users. |
| **Snapshot / denormalise** | Copying data (like price) into a record so later changes don't alter history. |
| **OTP** | One-time password. Here, a 4-digit delivery confirmation code. |
| **Portal (React)** | Rendering a component into a different place in the page (for example `document.body`) so parent containers can't clip it. |
