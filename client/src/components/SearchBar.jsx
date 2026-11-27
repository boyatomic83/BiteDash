import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const EXAMPLES = ["spicy veg under 200", "something sweet in 20 min", "cheap biryani", "cheesy pizza for sharing", "high protein non veg", "light breakfast under 150"];

export default function SearchBar({ initial = "", large = false }) {
  const [q, setQ] = useState(initial);
  const [i, setI] = useState(0);
  const navigate = useNavigate();

  useEffect(() => setQ(initial), [initial]);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % EXAMPLES.length), 2800);
    return () => clearInterval(t);
  }, []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const query = q.trim() || EXAMPLES[i];
        navigate(`/search?q=${encodeURIComponent(query)}`);
      }}
      className={`flex items-center gap-2 rounded-2xl bg-white p-2 ring-1 ring-stone-200 transition focus-within:ring-2 focus-within:ring-brand-400 ${
        large ? "shadow-xl shadow-brand-900/10" : "shadow-sm"
      }`}
    >
      <span className="pl-2 text-xl">✨</span>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Try "${EXAMPLES[i]}"`}
        className={`min-w-0 flex-1 bg-transparent px-1 font-medium placeholder:text-stone-400 focus:outline-none ${large ? "py-2.5 text-base sm:text-lg" : "py-1.5 text-sm"}`}
      />
      <button className={`btn-primary ${large ? "px-5 py-3" : ""}`}>Search</button>
    </form>
  );
}
