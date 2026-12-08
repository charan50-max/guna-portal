import { useState, type MouseEvent } from 'react'
import { useToast } from './toastStore'

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      /* fallback below */
    }
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

export function CopyableId({
  value,
  label = 'ID',
  variant = 'tag',
}: {
  value: string
  label?: string
  variant?: 'tag' | 'plain'
}) {
  const { showToast } = useToast()
  const [copied, setCopied] = useState(false)

  async function handleCopy(e: MouseEvent<HTMLButtonElement>) {
    e.stopPropagation()
    const ok = await copyText(value)
    if (ok) {
      setCopied(true)
      showToast(`${label} copied!`, 'success')
      window.setTimeout(() => setCopied(false), 1800)
    } else {
      showToast(`Unable to copy ${label}.`, 'error')
    }
  }

  return (
    <button
      type="button"
      onClick={(e) => void handleCopy(e)}
      className={`guna-copy-id ${variant === 'tag' ? 'guna-mono-tag' : 'mono'} ${copied ? 'is-copied' : ''}`}
      aria-label={`Copy ${label} ${value}`}
      title={`Click to copy ${label}`}
    >
      <span>{value}</span>
      <span className="guna-copy-icon" aria-hidden="true">
        {copied ? (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="9" y="9" width="13" height="13" rx="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
        )}
      </span>
    </button>
  )
}

export function CopyableTenderId({
  tenderId,
  variant = 'tag',
}: {
  tenderId: string
  variant?: 'tag' | 'plain'
}) {
  return <CopyableId value={tenderId} label="Tender ID" variant={variant} />
}
