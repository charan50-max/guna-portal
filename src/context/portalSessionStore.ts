import { createContext, useContext } from 'react'

export type ContractorSession = {
  companyId: string
  gstin: string
  projectsCompleted: number
  authenticatedAt: string
}

export type OfficialSession = {
  authenticatedAt: string
  expiresAt: number
}

export type SystemNotification = {
  id: string
  role: 'contractor' | 'official' | 'public'
  title: string
  detail: string
  timestamp: string
  read: boolean
  category: 'bid' | 'evaluation' | 'grievance' | 'tender' | 'score'
}

export type AuditEntry = {
  id: string
  actor: string
  action: string
  target: string
  timestamp: string
}

export type PortalSessionContextValue = {
  contractor: ContractorSession | null
  official: OfficialSession | null
  officialExpired: boolean
  notifications: SystemNotification[]
  auditTrail: AuditEntry[]
  signInContractor: (session: ContractorSession) => void
  signOutContractor: () => void
  signInOfficial: () => void
  signOutOfficial: (expired?: boolean) => void
  clearOfficialExpiredFlag: () => void
  pushNotification: (n: Omit<SystemNotification, 'id' | 'timestamp' | 'read'>) => void
  markAllNotificationsRead: () => void
  recordAudit: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void
}

export const PortalSessionContext = createContext<PortalSessionContextValue | null>(null)

export function usePortalSession(): PortalSessionContextValue {
  const ctx = useContext(PortalSessionContext)
  if (!ctx) {
    throw new Error('usePortalSession must be used inside PortalSessionProvider')
  }
  return ctx
}
