const METHODS = [
  { id: "COD", emoji: "💵", title: "Cash on delivery", text: "Pay the rider when your food arrives" },
  { id: "MOCK_ONLINE", emoji: "💳", title: "Pay online", text: "Mock payment, instantly marked paid" },
];

export default function PaymentPicker({ value, onChange, stacked = false }) {
  return (
    <div className={`grid gap-3 ${stacked ? "" : "sm:grid-cols-2"}`}>
      {METHODS.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onChange(m.id)}
          className={`flex items-start gap-3 rounded-2xl p-4 text-left ring-1 transition ${
            value === m.id ? "bg-brand-50 ring-2 ring-brand-400" : "bg-white ring-stone-200 hover:ring-stone-300"
          }`}
        >
          <span className="text-2xl">{m.emoji}</span>
          <span>
            <span className="block font-bold">{m.title}</span>
            <span className="block text-xs text-stone-500">{m.text}</span>
          </span>
          <span className={`ml-auto mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${value === m.id ? "border-[5px] border-brand-500" : "border-stone-300"}`} />
        </button>
      ))}
    </div>
  );
}
