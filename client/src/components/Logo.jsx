export default function Logo({ light = false, compact = false }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-md ${light ? "bg-white text-brand-500 shadow-black/10" : "bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-brand-500/30"}`}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2z" />
        </svg>
      </span>
      <span className={`text-xl font-extrabold tracking-tight ${compact ? "hidden sm:inline" : ""} ${light ? "text-white" : "text-ink"}`}>
        Bite<span className={light ? "text-brand-100" : "text-brand-500"}>Dash</span>
      </span>
    </span>
  );
}
