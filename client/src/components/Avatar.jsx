import { avatarColor, initials } from "../lib/visuals";

export default function Avatar({ name, id, size = "h-8 w-8 text-xs" }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ring-2 ring-white ${size}`}
      style={{ backgroundColor: avatarColor(id || name) }}
      title={name}
    >
      {initials(name)}
    </span>
  );
}
