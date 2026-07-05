export default function ErrorBanner({ message, onClose }) {
  return (
    <div className="border border-rose-500/30 bg-rose-950/20 text-rose-300 rounded-xl p-4 flex items-center gap-2 relative">
      <svg className="h-5 w-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 2a10 10 0 110 20 10 10 0 010-20z" />
      </svg>
      <span className="text-sm font-medium">{message}</span>
      {onClose && (
        <button onClick={onClose} className="absolute top-2 right-2 text-rose-400 hover:text-rose-200">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
