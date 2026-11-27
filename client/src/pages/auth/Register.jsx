import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth, homeFor } from "../../context/AuthContext";
import { errMsg } from "../../api/client";
import AuthLayout from "./AuthLayout";

const CUISINES = ["north indian", "south indian", "chinese", "italian", "biryani", "street food", "desserts", "healthy", "fast food", "cafe"];
const ROLES = [
  { id: "customer", emoji: "😋", label: "Hungry" },
  { id: "restaurant", emoji: "👩‍🍳", label: "Restaurant" },
  { id: "driver", emoji: "🛵", label: "Driver" },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "customer", address: "" });
  const [rest, setRest] = useState({ name: "", cuisine: "north indian", address: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...form };
      if (form.role === "restaurant") body.restaurant = rest;
      const user = await register(body);
      toast.success("Account created!");
      const next = params.get("next");
      navigate(next && user.role === "customer" ? next : homeFor(user.role), { replace: true });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="text-3xl font-extrabold tracking-tight">Create your account</h1>
      <p className="mt-1 text-stone-500">Join BiteDash in under a minute.</p>
      <form className="mt-8 space-y-4" onSubmit={submit}>
        <div>
          <label className="label">I am</label>
          <div className="grid grid-cols-3 gap-2">
            {ROLES.map((r) => (
              <button
                type="button"
                key={r.id}
                onClick={() => setForm({ ...form, role: r.id })}
                className={`rounded-xl p-3 text-center text-sm font-semibold ring-1 transition ${
                  form.role === r.id ? "bg-brand-50 text-brand-700 ring-2 ring-brand-400" : "bg-white ring-stone-200 hover:ring-stone-300"
                }`}
              >
                <div className="text-2xl">{r.emoji}</div>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Name</label>
            <input className="input" required value={form.name} onChange={set("name")} />
          </div>
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" required value={form.email} onChange={set("email")} />
          </div>
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" type="password" required minLength={6} value={form.password} onChange={set("password")} placeholder="At least 6 characters" />
        </div>
        {form.role === "customer" && (
          <div>
            <label className="label">Delivery address</label>
            <input className="input" value={form.address} onChange={set("address")} placeholder="Flat, street, area" />
          </div>
        )}
        {form.role === "restaurant" && (
          <div className="space-y-4 rounded-2xl bg-violet-50/60 p-4 ring-1 ring-violet-100">
            <div>
              <label className="label">Restaurant name</label>
              <input className="input" required value={rest.name} onChange={(e) => setRest({ ...rest, name: e.target.value })} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Cuisine</label>
                <select className="input capitalize" value={rest.cuisine} onChange={(e) => setRest({ ...rest, cuisine: e.target.value })}>
                  {CUISINES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Address</label>
                <input className="input" value={rest.address} onChange={(e) => setRest({ ...rest, address: e.target.value })} />
              </div>
            </div>
            <p className="text-xs text-stone-500">Location defaults to Koramangala, Bengaluru for the demo.</p>
          </div>
        )}
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-stone-500">
        Already have an account?{" "}
        <Link className="font-semibold text-brand-600 hover:underline" to="/login">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
