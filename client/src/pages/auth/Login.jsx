import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth, homeFor } from "../../context/AuthContext";
import { errMsg } from "../../api/client";
import AuthLayout from "./AuthLayout";

const DEMO = [
  { group: "Customers", color: "bg-sky-50 text-sky-700 ring-sky-100", accounts: ["asha", "rahul", "priya"] },
  { group: "Restaurants", color: "bg-violet-50 text-violet-700 ring-violet-100", accounts: ["owner1", "owner2", "owner3", "owner4", "owner5", "owner6"] },
  { group: "Drivers", color: "bg-emerald-50 text-emerald-700 ring-emerald-100", accounts: ["driver1", "driver2"] },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const doLogin = async (e, p) => {
    setBusy(true);
    try {
      const user = await login(e, p);
      toast.success(`Welcome back, ${user.name.split(" ")[0]}!`);
      const next = params.get("next");
      navigate(next && next.startsWith("/") && user.role === "customer" ? next : homeFor(user.role), { replace: true });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="text-3xl font-extrabold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-stone-500">Log in to keep the food coming.</p>

      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          doLogin(email, password);
        }}
      >
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </div>
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy ? "Logging in…" : "Log in"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-stone-500">
        New here?{" "}
        <Link className="font-semibold text-brand-600 hover:underline" to={`/register${params.get("next") ? `?next=${encodeURIComponent(params.get("next"))}` : ""}`}>
          Create an account
        </Link>
      </p>

      <div className="mt-8 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-bold">One-tap demo login</span>
          <span className="text-xs text-stone-400">password: demo1234</span>
        </div>
        <div className="space-y-2.5">
          {DEMO.map((g) => (
            <div key={g.group} className="flex flex-wrap items-center gap-1.5">
              <span className="w-24 text-xs font-semibold text-stone-500">{g.group}</span>
              {g.accounts.map((a) => (
                <button
                  key={a}
                  type="button"
                  disabled={busy}
                  onClick={() => doLogin(`${a}@demo.com`, "demo1234")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize ring-1 transition hover:brightness-95 ${g.color}`}
                >
                  {a}
                </button>
              ))}
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-stone-400">Tip: each browser tab keeps its own login, so you can run all three roles side by side.</p>
      </div>
    </AuthLayout>
  );
}
