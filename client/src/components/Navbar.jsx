import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import Logo from "./Logo";
import Avatar from "./Avatar";

const LINKS = {
  customer: [
    { to: "/", label: "Home", end: true },
    { to: "/orders", label: "My orders" },
  ],
  restaurant: [
    { to: "/restaurant", label: "Orders", end: true },
    { to: "/restaurant/menu", label: "Menu" },
    { to: "/restaurant/stats", label: "Stats" },
  ],
  driver: [{ to: "/driver", label: "Deliveries", end: true }],
};

const ROLE_BADGE = {
  customer: "bg-sky-50 text-sky-700",
  restaurant: "bg-violet-50 text-violet-700",
  driver: "bg-emerald-50 text-emerald-700",
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const links = user ? LINKS[user.role] : [];

  return (
    <header className="sticky top-0 z-[1000] border-b border-stone-200/70 bg-white/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <Link to="/" className="shrink-0">
          <Logo compact />
        </Link>

        <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  isActive ? "bg-brand-50 text-brand-700" : "text-stone-500 hover:text-stone-900"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        {user ? (
          <div className="flex items-center gap-2 sm:gap-3">
            {user.role === "customer" && (
              <Link
                to="/cart"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl text-stone-600 transition hover:bg-stone-100"
                aria-label="Cart"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6h15l-1.5 9h-12z" strokeLinejoin="round" />
                  <path d="M6 6 5 3H2" strokeLinecap="round" />
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="18" cy="20" r="1.5" />
                </svg>
                {count > 0 && (
                  <span
                    key={count}
                    className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 animate-pop items-center justify-center rounded-full bg-brand-500 px-1 text-[11px] font-bold text-white"
                  >
                    {count}
                  </span>
                )}
              </Link>
            )}
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar name={user.name} id={user.id} />
              <div className="leading-tight">
                <div className="max-w-[9rem] truncate text-sm font-semibold">{user.name}</div>
                <span className={`pill px-1.5 py-0 text-[10px] capitalize ${ROLE_BADGE[user.role]}`}>{user.role}</span>
              </div>
            </div>
            <button
              className="btn-ghost btn-sm"
              onClick={() => {
                logout();
                navigate("/login");
              }}
            >
              Log out
            </button>
          </div>
        ) : (
          <Link to="/login" className="btn-primary btn-sm">
            Log in
          </Link>
        )}
      </div>
    </header>
  );
}
