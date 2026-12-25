import { X } from 'lucide-react'

export default function Modal({ title, onClose, children, footer, width = 'max-w-lg' }) {
  return (
    <div className="no-print fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
      <div className={`flex max-h-[95dvh] min-w-0 w-full flex-col ${width} rounded-xl bg-white shadow-xl`}>
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h3 className="min-w-0 break-words font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded p-1 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 max-h-[70vh] overflow-auto p-5">{children}</div>
        {footer && <div className="flex gap-2 border-t px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}
