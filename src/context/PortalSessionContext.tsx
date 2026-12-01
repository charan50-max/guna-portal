import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { registerDynamicStates } from '../utils/format'
import {
  PortalSessionContext,
  type AuditEntry,
  type ContractorSession,
  type OfficialSession,
  type SystemNotification,
} from './portalSessionStore'

const CONTRACTOR_KEY = 'guna_contractor_session_v1'
const NOTIF_KEY = 'guna_notifications_v1'
const AUDIT_KEY = 'guna_audit_trail_v1'
const OFFICIAL_TTL_MS = 45 * 60 * 1000 // 45 minutes

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.sessionStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function PortalSessionProvider({ children }: { children: ReactNode }) {
  const [contractor, setContractor] = useState<ContractorSession | null>(() =>
    readStorage<ContractorSession | null>(CONTRACTOR_KEY, null)
  )
  // Official session is intentionally NOT persisted across page reloads or route switches
  const [official, setOfficial] = useState<OfficialSession | null>(null)
  const [officialExpired, setOfficialExpired] = useState(false)
  const [notifications, setNotifications] = useState<SystemNotification[]>(() =>
    readStorage<SystemNotification[]>(NOTIF_KEY, [])
  )
  const [auditTrail, setAuditTrail] = useState<AuditEntry[]>(() =>
    readStorage<AuditEntry[]>(AUDIT_KEY, [])
  )

  // Sync database states table if backend exposes /states
  useEffect(() => {
    api
      .states()
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          registerDynamicStates(rows)
        }
      })
      .catch(() => {
        /* fallback DB_STATE_MAP in format.ts already contains Supabase states */
      })
  }, [])

  useEffect(() => {
    try {
      if (contractor) {
        window.sessionStorage.setItem(CONTRACTOR_KEY, JSON.stringify(contractor))
      } else {
        window.sessionStorage.removeItem(CONTRACTOR_KEY)
      }
    } catch {
      /* ignore */
    }
  }, [contractor])

  useEffect(() => {
    try {
      window.sessionStorage.setItem(NOTIF_KEY, JSON.stringify(notifications))
    } catch {
      /* ignore */
    }
  }, [notifications])

  useEffect(() => {
    try {
      window.sessionStorage.setItem(AUDIT_KEY, JSON.stringify(auditTrail))
    } catch {
      /* ignore */
    }
  }, [auditTrail])

  useEffect(() => {
    if (!official) return
    const remaining = official.expiresAt - Date.now()
    const timer = window.setTimeout(() => {
      setOfficial(null)
      setOfficialExpired(true)
    }, Math.max(0, remaining))
    return () => window.clearTimeout(timer)
  }, [official])

  const signInContractor = useCallback((session: ContractorSession) => {
    setContractor(session)
  }, [])

  const signOutContractor = useCallback(() => {
    setContractor(null)
  }, [])

  const signInOfficial = useCallback(() => {
    setOfficialExpired(false)
    setOfficial({
      authenticatedAt: new Date().toISOString(),
      expiresAt: Date.now() + OFFICIAL_TTL_MS,
    })
  }, [])

  const signOutOfficial = useCallback((expired = false) => {
    setOfficial(null)
    if (expired) setOfficialExpired(true)
  }, [])

  const clearOfficialExpiredFlag = useCallback(() => {
    setOfficialExpired(false)
  }, [])

  const pushNotification = useCallback(
    (n: Omit<SystemNotification, 'id' | 'timestamp' | 'read'>) => {
      const item: SystemNotification = {
        ...n,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        read: false,
      }
      setNotifications((prev) => [item, ...prev].slice(0, 30))
    },
    []
  )

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }, [])

  const recordAudit = useCallback((entry: Omit<AuditEntry, 'id' | 'timestamp'>) => {
    const item: AuditEntry = {
      ...entry,
      id: `AUD-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
    }
    setAuditTrail((prev) => [item, ...prev].slice(0, 50))
  }, [])

  const value = useMemo(
    () => ({
      contractor,
      official,
      officialExpired,
      notifications,
      auditTrail,
      signInContractor,
      signOutContractor,
      signInOfficial,
      signOutOfficial,
      clearOfficialExpiredFlag,
      pushNotification,
      markAllNotificationsRead,
      recordAudit,
    }),
    [
      contractor,
      official,
      officialExpired,
      notifications,
      auditTrail,
      signInContractor,
      signOutContractor,
      signInOfficial,
      signOutOfficial,
      clearOfficialExpiredFlag,
      pushNotification,
      markAllNotificationsRead,
      recordAudit,
    ]
  )

  return <PortalSessionContext.Provider value={value}>{children}</PortalSessionContext.Provider>
}
