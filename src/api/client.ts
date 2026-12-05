const base = import.meta.env.VITE_API_BASE ?? 'https://guna-backend.onrender.com'

async function req<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    let detail = res.statusText
    try {
      const j = await res.json()
      if (j.detail) detail = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail)
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export type StatsSummary = {
  contractors: number
  tenders: number
  bids: number
}

export type TenderRow = {
  tender_id: string
  state_code: string
  description: string
  official_id: number
  created_at: string | null
}

export type OfficialRow = {
  official_id: number
  name: string
  department: string
  state_code: string
}

export type ContractorByGstin = {
  companyid: string
  gstin: string
  projectscompleted: number
  state_code: string | null
  complaints: string[]
}

export type DisplayMetricItem = {
  rating: number
  label: string
  desc: string
}

export type DisplayMetrics = {
  FIN: DisplayMetricItem
  OTP: DisplayMetricItem
  DLY: DisplayMetricItem
  COV: DisplayMetricItem
  GRV: DisplayMetricItem
  Confidence: DisplayMetricItem
}

export type GunaScore =
  | { GUNA_Score: 'NEW' }
  | {
      CompanyID: string
      FIN: number
      OTP: number
      DLY: number
      COV: number
      GRV: number
      GUNA_Score: number
      Normalized_GUNA_Score: number
      Confidence: number
      display_metrics: DisplayMetrics
    }

export type FinalTableResult = {
  TenderID?: string
  Total_Bidders?: number
  Results?: FinalRow[]
  error?: string
}

export type FinalRow = {
  rank: number | null
  companyid: string
  gstin: string
  norm_guna_score: number | string
  bid: number
  quality_pct: number
  value_pct: number
  confidence: number
  risk_adj_score: number
  display_metrics?: DisplayMetrics | null
  filtered?: boolean
  filter_reason?: string | null
}

export type GrievanceRow = {
  id: number
  company_id: string
  tender_id: string
  issue_text: string
  status: string
  created_at: string | null
}

export type ContractorMasterRow = {
  companyid: string
  gstin: string
  projectscompleted: number | null
}

export type StateRow = {
  state_no: string
  state_name: string
}

export const api = {
  stats: () => req<StatsSummary>('/stats/summary'),
  states: () => req<StateRow[]>('/states'),
  tenders: () => req<TenderRow[]>('/tenders'),
  officials: () => req<OfficialRow[]>('/officials'),
  contractorMaster: (companyId: string) =>
    req<ContractorMasterRow | null>(`/contractor/${encodeURIComponent(companyId)}/master`),
  contractorByGstin: (gstin: string) =>
    req<ContractorByGstin>(`/contractor/by-gstin/${encodeURIComponent(gstin)}`),
  gunaScore: (companyId: string) =>
    req<GunaScore>(`/contractor/${encodeURIComponent(companyId)}/guna_score`),
  finalTable: (tenderId: string) =>
    req<FinalTableResult>(
      `/tender/${encodeURIComponent(tenderId)}/final_table`
    ),
  createOfficial: (name: string, department: string, stateCode: string) =>
    req<OfficialRow>(
      `/official/create?name=${encodeURIComponent(name)}&department=${encodeURIComponent(department)}&state_code=${encodeURIComponent(stateCode)}`,
      { method: 'POST' }
    ),
  createTender: (officialId: number, description: string) =>
    req<TenderRow | { error: string }>(
      `/tender/create/${officialId}?description=${encodeURIComponent(description)}`,
      { method: 'POST' }
    ),
  bidders: (tenderId: string) =>
    req<{ companyid: string; bid_value: number }[]>(
      `/tender/${encodeURIComponent(tenderId)}/bidders`
    ),
  submitBid: (tenderId: string, companyId: string, bidValue: number) =>
    req<{ message?: string; error?: string }>(
      `/tender/${encodeURIComponent(tenderId)}/bid/${encodeURIComponent(companyId)}?bid_value=${bidValue}`,
      { method: 'POST' }
    ),
  myBids: (companyId: string) =>
    req<
      {
        tender_id: string
        bid_value: number
        description: string | null
        state_code: string | null
      }[]
    >(`/contractor/${encodeURIComponent(companyId)}/bids`),
  grievances: () => req<GrievanceRow[]>('/grievances'),
  createGrievance: (body: {
    company_id: string
    tender_id: string
    issue_text: string
  }) =>
    req<{ id: number }>('/grievances', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  resolveGrievance: (id: number) =>
    req<{ id: number; status: string }>(`/grievances/${id}/resolve`, {
      method: 'PATCH',
    }),
  officialLogin: (password: string) =>
    req<{ ok: boolean }>('/api/auth/official', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
}
