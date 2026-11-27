export default function VegDot({ isVeg, className = "" }) {
  const c = isVeg ? "border-emerald-600 bg-emerald-600" : "border-red-600 bg-red-600";
  return (
    <span
      title={isVeg ? "Veg" : "Non-veg"}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] bg-white ${c.split(" ")[0]} ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${c.split(" ")[1]}`} />
    </span>
  );
}
