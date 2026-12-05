import { useEffect, useRef, type ReactNode } from 'react'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="guna-page-header">
      <div className="guna-page-header-main">
        {eyebrow && <span className="guna-eyebrow">{eyebrow}</span>}
        <h1 className="guna-page-title">{title}</h1>
        {description && <p className="guna-page-desc">{description}</p>}
      </div>
      {actions && <div className="guna-page-actions">{actions}</div>}
    </header>
  )
}

export type TabOption<T extends string> = {
  id: T
  label: string
  badge?: number | string
}

export function SegmentedTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel = 'Section navigation',
}: {
  tabs: TabOption<T>[]
  active: T
  onChange: (id: T) => void
  ariaLabel?: string
}) {
  return (
    <div className="guna-tabs" role="tablist" aria-label={ariaLabel}>
      {tabs.map((t) => {
        const isSelected = t.id === active
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            className={isSelected ? 'guna-tab is-active' : 'guna-tab'}
            onClick={() => onChange(t.id)}
          >
            <span>{t.label}</span>
            {t.badge !== undefined && <span className="guna-tab-count">{t.badge}</span>}
          </button>
        )
      })}
    </div>
  )
}

export type BadgeTone = 'success' | 'warning' | 'error' | 'neutral' | 'navy' | 'saffron'

export function StatusBadge({
  tone = 'neutral',
  children,
}: {
  tone?: BadgeTone
  children: ReactNode
}) {
  return <span className={`guna-badge guna-badge--${tone}`}>{children}</span>
}

export function AlertBanner({
  tone = 'info',
  title,
  children,
  onDismiss,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error'
  title?: string
  children: ReactNode
  onDismiss?: () => void
}) {
  return (
    <div className={`guna-alert guna-alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div className="guna-alert-body">
        {title && <strong className="guna-alert-title">{title}</strong>}
        <div className="guna-alert-text">{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          className="guna-icon-btn"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          ×
        </button>
      )}
    </div>
  )
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="guna-skeleton-stack" role="status" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="guna-skeleton-row" />
      ))}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="guna-empty-state">
      <div className="guna-empty-indicator" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M7 9h10M7 13h6" />
        </svg>
      </div>
      <h3 className="guna-empty-title">{title}</h3>
      <p className="guna-empty-desc">{description}</p>
      {action && <div className="guna-empty-action">{action}</div>}
    </div>
  )
}

export function ModalDialog({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  const modalRef = useRef<HTMLDivElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return

    previousFocusRef.current = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

    const focusTimer = window.setTimeout(() => {
      const first = modalRef.current?.querySelector<HTMLElement>(focusableSelector)
      first?.focus()
    }, 10)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key === 'Tab' && modalRef.current) {
        const nodes = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(focusableSelector)
        )
        if (nodes.length === 0) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      previousFocusRef.current?.focus()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="guna-modal-backdrop" onClick={onClose} role="presentation">
      <div
        ref={modalRef}
        className="guna-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="guna-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="guna-modal-head">
          <div>
            <h2 id="guna-modal-title" className="guna-modal-title">
              {title}
            </h2>
            {subtitle && <p className="guna-modal-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="guna-icon-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>
        <div className="guna-modal-body">{children}</div>
        {footer && <div className="guna-modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (next: number) => void
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize) return null

  const start = (page - 1) * pageSize + 1
  const end = Math.min(total, page * pageSize)

  return (
    <div className="guna-pagination">
      <span className="guna-pagination-meta">
        Showing <strong>{start}</strong>–<strong>{end}</strong> of <strong>{total}</strong>
      </span>
      <div className="guna-pagination-controls">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <span className="guna-pagination-page">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  )
}

export function ScoreBar({
  code,
  label,
  score,
  description,
}: {
  code?: string
  label: string
  score: number
  description?: string
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score * 10) / 10))
  const barColor =
    clamped >= 75
      ? 'var(--success)'
      : clamped >= 50
        ? 'var(--warning)'
        : 'var(--error)'

  return (
    <div className="guna-score-card">
      <div className="guna-score-head">
        <div className="guna-score-title-wrap">
          {code && <span className="guna-mono-tag">{code}</span>}
          <span className="guna-score-label">{label}</span>
        </div>
        <span className="guna-score-val">
          <strong>{clamped}</strong>
          <span className="guna-score-max">/100</span>
        </span>
      </div>
      <div className="guna-score-track" aria-hidden="true">
        <div
          className="guna-score-fill"
          style={{ width: `${clamped}%`, backgroundColor: barColor }}
        />
      </div>
      {description && <p className="guna-score-desc">{description}</p>}
    </div>
  )
}
