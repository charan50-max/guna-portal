const base = import.meta.env.VITE_API_BASE ?? 'https://guna-backend.onrender.com'

const TTL_FAST_MS = 30_000
const TTL_STATIC_MS = 300_000

const responseCache = new Map<string, { expiresAt: number; data: unknown }>()
const inflightRequests = new Map<string, Promise<unknown>>()

function invalidateCache(prefixes: string[]) {
  for (const key of Array.from(responseCache.keys())) {
    if (prefixes.some((p) => key.startsWith(p))) {
      responseCache.delete(key)
    }
  }
}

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

function cachedGet<T>(path: string, ttlMs = TTL_FAST_MS): Promise<T> {
  const now = Date.now()
  const hit = responseCache.get(path)
  if (hit && hit.expiresAt > now) {
    return Promise.resolve(hit.data as T)
  }

  const pending = inflightRequests.get(path)
  if (pending) {
    return pending as Promise<T>
  }

  const promise = req<T>(path)
    .then((data) => {
      responseCache.set(path, { expiresAt: Date.now() + ttlMs, data })
      return data
    })
    .finally(() => {
      inflightRequests.delete(path)
    })

  inflightRequests.set(path, promise)
  return promise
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
  guna_score?: GunaScore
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
  stats: () => cachedGet<StatsSummary>('/stats/summary', TTL_FAST_MS),
  states: () => cachedGet<StateRow[]>('/states', TTL_STATIC_MS),
  tenders: () => cachedGet<TenderRow[]>('/tenders', TTL_FAST_MS),
  officials: () => cachedGet<OfficialRow[]>('/officials', TTL_FAST_MS),
  contractorMaster: (companyId: string) =>
    cachedGet<ContractorMasterRow | null>(
      `/contractor/${encodeURIComponent(companyId)}/master`,
      TTL_STATIC_MS
    ),
  contractorByGstin: (gstin: string) =>
    cachedGet<ContractorByGstin>(
      `/contractor/by-gstin/${encodeURIComponent(gstin)}`,
      TTL_STATIC_MS
    ),
  gunaScore: (companyId: string) =>
    cachedGet<GunaScore>(
      `/contractor/${encodeURIComponent(companyId)}/guna_score`,
      TTL_STATIC_MS
    ),
  finalTable: (tenderId: string) =>
    cachedGet<FinalTableResult>(
      `/tender/${encodeURIComponent(tenderId)}/final_table`,
      TTL_FAST_MS
    ),
  createOfficial: async (name: string, department: string, stateCode: string) => {
    const res = await req<OfficialRow>(
      `/official/create?name=${encodeURIComponent(name)}&department=${encodeURIComponent(department)}&state_code=${encodeURIComponent(stateCode)}`,
      { method: 'POST' }
    )
    invalidateCache(['/officials', '/stats/summary'])
    return res
  },
  createTender: async (officialId: number, description: string) => {
    const res = await req<TenderRow | { error: string }>(
      `/tender/create/${officialId}?description=${encodeURIComponent(description)}`,
      { method: 'POST' }
    )
    invalidateCache(['/tenders', '/stats/summary'])
    return res
  },
  bidders: (tenderId: string) =>
    cachedGet<{ companyid: string; bid_value: number }[]>(
      `/tender/${encodeURIComponent(tenderId)}/bidders`,
      TTL_FAST_MS
    ),
  submitBid: async (tenderId: string, companyId: string, bidValue: number) => {
    const res = await req<{ message?: string; error?: string }>(
      `/tender/${encodeURIComponent(tenderId)}/bid/${encodeURIComponent(companyId)}?bid_value=${bidValue}`,
      { method: 'POST' }
    )
    invalidateCache([
      '/stats/summary',
      `/tender/${encodeURIComponent(tenderId)}/`,
      `/contractor/${encodeURIComponent(companyId)}/bids`,
    ])
    return res
  },
  myBids: (companyId: string) =>
    cachedGet<
      {
        tender_id: string
        bid_value: number
        description: string | null
        state_code: string | null
      }[]
    >(`/contractor/${encodeURIComponent(companyId)}/bids`, TTL_FAST_MS),
  grievances: () => cachedGet<GrievanceRow[]>('/grievances', TTL_FAST_MS),
  createGrievance: async (body: {
    company_id: string
    tender_id: string
    issue_text: string
  }) => {
    const res = await req<{ id: number }>('/grievances', {
      method: 'POST',
      body: JSON.stringify(body),
    })
    invalidateCache(['/grievances'])
    return res
  },
  resolveGrievance: async (id: number) => {
    const res = await req<{ id: number; status: string }>(`/grievances/${id}/resolve`, {
      method: 'PATCH',
    })
    invalidateCache(['/grievances'])
    return res
  },
  officialLogin: (password: string) =>
    req<{ ok: boolean }>('/api/auth/official', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  prefetchCore: () => {
    void cachedGet<TenderRow[]>('/tenders', TTL_FAST_MS).catch(() => undefined)
    void cachedGet<OfficialRow[]>('/officials', TTL_FAST_MS).catch(() => undefined)
  },
}
