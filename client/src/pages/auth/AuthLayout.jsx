import Logo from "../../components/Logo";

const FLOATERS = ["🍕", "🍛", "🥟", "🍜", "🧁", "🥞", "🍔", "🍰"];

export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-500 via-orange-500 to-rose-500 p-12 text-white lg:flex lg:flex-col">
        <Logo light />
        <div className="relative z-10 mt-auto max-w-md">
          <h2 className="text-5xl font-extrabold leading-[1.05] tracking-tight">
            Food for the whole crew, right on time.
          </h2>
          <p className="mt-5 text-lg text-white/85">
            Order together with a shared cart, track a real ETA, and just ask for what you're craving.
          </p>
          <div className="mt-8 flex flex-wrap gap-2 text-sm font-semibold">
            {["👥 Group ordering", "⏱️ Smart ETA", "✨ Natural-language search"].map((t) => (
              <span key={t} className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="pointer-events-none absolute inset-0 select-none">
          {FLOATERS.map((e, i) => (
            <span
              key={i}
              className="absolute text-6xl opacity-25"
              style={{ top: `${8 + ((i * 37) % 60)}%`, left: `${10 + ((i * 53) % 80)}%`, transform: `rotate(${i * 25 - 60}deg)` }}
            >
              {e}
            </span>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
