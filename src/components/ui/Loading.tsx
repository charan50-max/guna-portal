import type { ReactNode } from 'react'

export function LoadingSpinner({
  size = 'sm',
  label,
}: {
  size?: 'sm' | 'md' | 'lg'
  label?: string
}) {
  return (
    <span className={`guna-spinner guna-spinner--${size}`} role="status" aria-label={label ?? 'Loading'}>
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeOpacity="0.22"
        />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="guna-page-loader" role="status" aria-live="polite">
      <LoadingSpinner size="lg" label={label} />
      <span className="guna-page-loader-text">{label}</span>
    </div>
  )
}

export function Skeleton({
  width = '100%',
  height = '0.95rem',
  className = '',
}: {
  width?: string
  height?: string
  className?: string
}) {
  return (
    <span
      className={`guna-skeleton ${className}`.trim()}
      style={{ width, height }}
      aria-hidden="true"
    />
  )
}

export function TableSkeleton({
  headers,
  rows = 5,
  colWidths,
}: {
  headers: string[]
  rows?: number
  colWidths?: string[]
}) {
  return (
    <div className="data-table-wrap" role="status" aria-label="Loading table data">
      <table className="data-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, rIdx) => (
            <tr key={rIdx}>
              {headers.map((h, cIdx) => (
                <td key={h}>
                  <Skeleton
                    width={colWidths?.[cIdx] ?? (cIdx === 0 ? '96px' : cIdx === headers.length - 1 ? '88px' : '78%')}
                    height="0.95rem"
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function CardSkeleton({ items = 4 }: { items?: number }) {
  return (
    <div className="guna-kv-grid" role="status" aria-label="Loading details">
      {Array.from({ length: items }).map((_, idx) => (
        <div key={idx} className="guna-kv-item" style={{ width: '100%' }}>
          <Skeleton width="55%" height="0.72rem" />
          <Skeleton width="80%" height="1.05rem" />
        </div>
      ))}
    </div>
  )
}

export function ButtonLoader({
  loading,
  loadingText,
  children,
}: {
  loading: boolean
  loadingText: string
  children: ReactNode
}) {
  if (!loading) return <>{children}</>
  return (
    <>
      <LoadingSpinner size="sm" label={loadingText} />
      <span>{loadingText}</span>
    </>
  )
}
