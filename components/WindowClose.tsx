export default function WindowClose({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <button type="button" className="window-close" aria-label={label} title={label}
      onPointerDown={event => event.stopPropagation()} onClick={onClose}>
      <svg width="9" height="9" viewBox="0 0 8 8" aria-hidden>
        <path d="M1 1l6 6M7 1L1 7" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </button>
  )
}
