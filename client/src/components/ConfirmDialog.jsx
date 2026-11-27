export default function ConfirmDialog({ open, title, text, confirmLabel = "Confirm", onConfirm, onCancel, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-stone-900/40 p-4 backdrop-blur-sm sm:items-center" onClick={onCancel}>
      <div className="card w-full max-w-md animate-fade-up p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-extrabold">{title}</h3>
        {text && <p className="mt-2 text-sm text-stone-500">{text}</p>}
        {children}
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn-primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
